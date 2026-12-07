// Once-per-fight Class Abilities you set off yourself (Jason, 2026-12-05/06). None of them costs a turn.
//   Wildcard (Chaos Engineer): the Decision meter jumps to 90% at once (while it's filling).
//   Change of Plans (Chaos Engineer): during Preparation, drop the action and choose another, no time lost.
//   Mandela Teleport (Ghost Eyes): swap places with any character in the fight, any distance.
//   Bulk Order (Black Courier): every ally's guns are fully reloaded (a drone drop of ammo; no ammo is used)*.
// Each is used once per fight (unit.used[id]). combat: an engine/combat.js Combat.
import { CONFIG } from "./config.js";

export const FIGHT_ABILITIES = [
  { id: "ce:wildcard", label: "Wildcard", text: "Decision meter to 90%" },
  { id: "ce:change-of-plans", label: "Change of Plans", text: "pick a new action, no time lost" },
  { id: "ge:mandela-teleport", label: "Mandela Teleport", text: "swap places with anyone", target: true },
  { id: "bc:bulk-order", label: "Bulk Order", text: "every ally's guns reloaded" },
];
const owns = (c, id) => (c?.abilities || []).some((a) => (a.id || a.name) === id);

// What this fighter can set off now: [{ id, label, text, enabled, note?, targets? }].
export function fightAbilityOptions(combat, unitId) {
  const unit = combat.unit(unitId);
  if (!unit || unit.defeated || combat.state.status !== "running") return [];
  const out = [];
  for (const a of FIGHT_ABILITIES) {
    if (!owns(unit.character, a.id)) continue;
    const used = Boolean(unit.used?.[a.id]);
    let note = used ? "used this fight" : null;
    let targets;
    if (!used && a.id === "ce:wildcard" && !(unit.phase === "decision" && !unit.ready && !unit.hold && (unit.atb || 0) < CONFIG.atbThreshold * 0.9)) note = "while your Decision meter fills";
    if (!used && a.id === "ce:change-of-plans" && unit.phase !== "preparation") note = "during Preparation";
    if (!used && a.id === "ge:mandela-teleport") {
      targets = combat.state.units.filter((u) => u.id !== unit.id && u.pos && !u.carriedBy).map((u) => ({ id: u.id, name: u.character.name }));
      if (combat.inMech?.(unit) || unit.detainedBy || unit.carriedBy) note = "not while held or in a Mech";
      else if (!targets.length) note = "no one to swap with";
    }
    out.push({ ...a, enabled: !note, ...(note ? { note } : {}), ...(targets ? { targets } : {}) });
  }
  return out;
}

export function useFightAbility(combat, unitId, id, { targetId = null } = {}) {
  const option = fightAbilityOptions(combat, unitId).find((a) => a.id === id);
  if (!option) return { ok: false, error: "You don't have that Ability." };
  if (!option.enabled) return { ok: false, error: `${option.label}: ${option.note}.` };
  const unit = combat.unit(unitId);
  const name = unit.character.name;
  if (id === "ce:wildcard") {
    unit.atb = CONFIG.atbThreshold * 0.9;
    combat.log(`${name}: Wildcard! The Decision meter jumps to 90%.`, { kind: "action", unitId });
  } else if (id === "ce:change-of-plans") {
    combat.toDecision(unit, CONFIG.atbThreshold);
    combat.log(`${name}: Change of Plans! A new action, no time lost.`, { kind: "action", unitId });
  } else if (id === "ge:mandela-teleport") {
    const other = option.targets.some((t) => t.id === targetId) ? combat.unit(targetId) : null;
    if (!other) return { ok: false, error: "Pick who to swap with." };
    const mine = unit.pos, theirs = other.pos;
    if (unit.action?.id === "move") combat.stopMove(unit.id);
    if (other.action?.id === "move") combat.stopMove(other.id);
    unit.pos = { ...theirs };
    other.pos = { ...mine };
    combat.layoutHex(combat.hexOf(unit));
    combat.layoutHex(combat.hexOf(other));
    combat.log(`${name}: Mandela Teleport! ${name} and ${other.character.name} have always been standing where the other was.`, { kind: "action", unitId });
  } else if (id === "bc:bulk-order") {
    let n = 0;
    for (const u of combat.state.units) {
      if (u.defeated || combat.isEnemy(unit, u)) continue;
      for (const g of combat.guns(u)) {
        if (g.weapon.magazine && g.item.mag !== g.weapon.magazine) { g.item.mag = g.weapon.magazine; n += 1; }
      }
    }
    combat.log(`${name}: Bulk Order! A Cart Mart drone drops ammo: ${n} gun${n === 1 ? "" : "s"} reloaded.`, { kind: "action", unitId });
  }
  (unit.used ||= {})[id] = true;
  combat.emit({ type: "fight-ability", unitId, id });
  return { ok: true };
}
