// Once-per-fight Class Abilities you set off yourself (Jason, 2026-12-05/06). None of them costs a turn.
//   Wildcard (Chaos Engineer): the Decision meter jumps to 90% at once (while it's filling).
//   Change of Plans (Chaos Engineer): during Preparation, drop the action and choose another, no time lost.
//   Mandela Teleport (Ghost Eyes): swap places with any character in the fight, any distance.
//   Bulk Order (Black Courier): every ally's guns are fully reloaded (a drone drop of ammo; no ammo is used)*.
//   Nullification (Ghost Eyes): armed ahead of time*; the next attack that would damage them does no damage (every
//     hit of it). Set off in engine/combat.js dealDamage.
//   Special Delivery (Black Courier): a drone drops a booby-trapped package on a hex up to 10 away: 8d10 × INT to
//     everyone on it, half to everyone 1 hex away; it can't be Dodged. The hex is a chosen character's*.
// Each is used once per fight (unit.used[id]). combat: an engine/combat.js Combat.
import { CONFIG } from "./config.js";
import { computeDamage, attributeRating } from "./rules.js";
import { hexDistance } from "./hexgrid.js";
import { ownsAbility } from "./abilities.js";
export const SPECIAL_DELIVERY = { dice: 8, sides: 10, range: 10 };

export const FIGHT_ABILITIES = [
  { id: "ce:wildcard", label: "Wildcard", text: "Decision meter to 90%" },
  { id: "ce:change-of-plans", label: "Change of Plans", text: "pick a new action, no time lost" },
  { id: "ge:mandela-teleport", label: "Mandela Teleport", text: "swap places with anyone", target: true },
  { id: "ge:nullification", label: "Nullification", text: "the next attack that would hurt you does nothing" },
  { id: "bc:bulk-order", label: "Bulk Order", text: "every ally's guns reloaded" },
  { id: "bc:special-delivery", label: "Special Delivery", text: "8d10 × INT on their hex, half next to it", target: true },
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
    if (unit.nullArmed && a.id === "ge:nullification") note = "armed";
    if (!used && a.id === "bc:special-delivery") {
      const here = combat.hexOf(unit);
      targets = combat.state.units.filter((u) => u.id !== unit.id && u.pos && !u.defeated && hexDistance(here, combat.hexOf(u)) <= SPECIAL_DELIVERY.range).map((u) => ({ id: u.id, name: u.character.name }));
      if (!targets.length) note = "no one within 10 hexes";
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
  else if (id === "ge:nullification") {
    unit.nullArmed = true;
    combat.log(`${name}: Nullification is ready. The next attack that would hurt ${name} won't.`, { kind: "action", unitId });
  } else if (id === "bc:special-delivery") {
    const target = option.targets.some((t) => t.id === targetId) ? combat.unit(targetId) : null;
    if (!target) return { ok: false, error: "Pick where the package lands." };
    (unit.used ||= {})[id] = true;
    const hex = combat.hexOf(target);
    const results = Array.from({ length: SPECIAL_DELIVERY.dice }, () => 1 + Math.floor(combat.rng() * SPECIAL_DELIVERY.sides));
    const raw = results.reduce((a, b) => a + b, 0);
    combat.log(`${name}: Special Delivery! A drone drops a package on ${target.character.name}'s hex: 8d10 = ${raw}.`, { kind: "action", unitId, detail: [results.join(" + ")] });
    const pf = { kind: "blast", name: "Special Delivery", damageAttr: "INT" };
    for (const u of [...combat.state.units]) {
      if (!u.pos || u.defeated) continue;
      const d = hexDistance(hex, combat.hexOf(u));
      if (d > 1) continue;
      const phase = combat.effectivePhase(u);
      const damage = computeDamage({ raw, strRating: attributeRating(unit.character, "INT"), attr: "INT", critical: false, targetPhase: phase, phaseMult: combat.phaseDamage(unit, u, phase), blast: d ? 0.5 : 1, joker: ownsAbility(unit.character, "joker") });
      const r = combat.dealDamage(unit, u, damage, { results, raw, pf, critical: false, targetPhase: phase, label: d ? "package, 1 hex away" : "package, same hex" });
      if (!u.defeated && r?.reachedHp && ["preparation", "execution"].includes(u.phase) && !u.awaitingResolution && !u.finishedExecution) combat.interrupt(u);
    }
  }
  (unit.used ||= {})[id] = true;
  combat.emit({ type: "fight-ability", unitId, id });
  return { ok: true };
}
