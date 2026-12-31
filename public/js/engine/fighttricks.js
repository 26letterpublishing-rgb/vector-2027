// Fight tricks (2026-12-07): five Class / Ghost Eyes Abilities that work in fights. Pure rules: engine/combat.js,
// engine/fightabilities.js and engine/bmweapons.js call these with small hooks.
//   Return to Sender (Black Courier): once per fight, the first grenade or rocket an enemy aims at you goes back:
//     it lands on the thrower's hex instead (a Sticky Bomb sticks to the thrower; a Lock-On rocket loses its lock).
//     Automatic*, like Afterimage: there's no moment to ask the defender.
//   Unobserved (Ghost Eyes): while no enemy can see you (walls, high ground, smoke: combat.sightTo), your next Dodge
//     gets +Null. Banked until that Dodge*. Outside fights (+Null to Stealth and Thievery) the GM runs it.
//   Static Touch (Ghost Eyes): once per fight*, touch an enemy on your hex or next to it: their guns can't fire for
//     Null × 3 s; a Mech stops (its pilot's stopwatch) for Null × 3 s*. Outside fights the GM runs it.
//   Signal Jam (Chaos Engineer): once per fight, for 15 s enemy Lock-On, scopes and Aim bonuses stop working.
//   Wireless Takeover (Drone Shepherd): in a fight, an enemy Mech within 10 hexes*: INT + Technology against the
//     pilot's INT + Technology; a success stops it for 10 s. Once per fight (the Ability is once per scene).
// Unit state (per fight, reset in combat.js freshCombatFields):
//   unit.unobserved      Unobserved is banked: the next Dodge gets +Null
//   unit.signalJamUntil  combat time this unit's Signal Jam ends
import { addThrow, newDiceRun, ownsAbility, checkBonus } from "./abilities.js";
import { attributeRating, rollingDice, corePenalty } from "./rules.js";
import { checkTotal } from "./dice.js";
import { hexDistance, sameHex } from "./hexgrid.js";
import { quickOpposed } from "./huntercombat.js";
import { autoLuck } from "./poolfight.js";

export const FT_RULES = { signalJamSeconds: 15, staticPerNull: 3, touchReach: 1, takeoverRange: 10, takeoverSeconds: 10 };

export const TRICKS = [
  { id: "bc:return-to-sender", label: "Return to Sender", text: "the first grenade or rocket an enemy aims at you lands on the thrower", passive: true },
  { id: "ge:unobserved", label: "Unobserved", text: "while no enemy can see you, your next Dodge gets +Null", passive: true },
  { id: "ge:static-touch", label: "Static Touch", text: "touch an enemy next to you: their guns can't fire (a Mech stops) for Null × 3 s", target: true },
  { id: "ce:signal-jam", label: "Signal Jam", text: "enemy weapons can't lock on, and their scopes and Aim stop working for 15 s" },
  { id: "ds:wireless-takeover", label: "Wireless Takeover", text: "INT + Technology vs the pilot's: their Mech stops for 10 s", target: true },
];
export const TRICK_IDS = TRICKS.map((t) => t.id);

const owns = (u, id) => ownsAbility(u?.character, id);
const live = (combat) => combat.state.units.filter((u) => u.pos && !u.defeated);
// Overwrite (Ghost Eyes, Ghostwalkers only; Jason, 2026-12-08): 1 Reverence, roll Null (its dice, keep 2, Core counts); the
// owner's next hit gets Amp ×(1 + 0.1 per point), multiplied with their other Amps. A miss keeps it*; one at a time*.
export const OVERWRITE_PER_POINT = 0.1;
export function rollOverwrite(combat, unit) {
  const c = unit.character;
  // Null's Die Fusion and Dice Explosions! work on it too*.
  const sides = rollingDice(c, "NUL"), run = newDiceRun(sides, sides.map(() => "NUL"));
  for (let guard = 0; run.pending && guard < 40; guard += 1) addThrow(run, c, run.pending.sides.map((s) => 1 + Math.floor(combat.rng() * s)));
  const results = run.values;
  const r = autoLuck(combat, unit)(checkTotal({ results, corePenalty: corePenalty(c), modifier: checkBonus(c, results, { inFight: true, sevens: run.sevens }) }));
  unit.overwriteAmp = Math.round((1 + OVERWRITE_PER_POINT * r.total) * 100) / 100;
  return { total: r.total, results, amp: unit.overwriteAmp };
}
// The Amp a hit carries from Overwrite (spent by the hit): 1 if none.
export function takeOverwrite(unit) {
  const amp = unit?.overwriteAmp || 1;
  if (unit) unit.overwriteAmp = null;
  return amp;
}
// Fold an Overwrite Amp into a hit's Amp (zap: the computeDamage extras).
export function withOverwrite(zap, amp) {
  if (!(amp > 1)) return zap;
  return Object.assign(zap, { amp: Math.round((zap.amp || 1) * amp * 10000) / 10000, ampName: zap.ampName ? `${zap.ampName} + Overwrite` : "Overwrite" });
}
export const nullOf = (c) => Math.max(1, c?.attributes?.NUL ? attributeRating(c, "NUL") : 1);

// ---------- the buttons (fightabilities.js) ----------
export function trickOptions(combat, unit) {
  const out = [];
  for (const t of TRICKS) {
    if (!owns(unit, t.id)) continue;
    const used = Boolean(unit.used?.[t.id]);
    let note = used ? "used this fight" : null;
    let targets;
    if (t.id === "bc:return-to-sender" && !used) note = "ready";
    if (t.id === "ge:unobserved") note = unit.unobserved ? `next Dodge +${nullOf(unit.character)}` : "while no enemy can see you";
    if (t.id === "ge:static-touch" && !used) {
      const here = combat.hexOf(unit);
      targets = live(combat).filter((u) => combat.isEnemy(unit, u) && hexDistance(here, combat.hexOf(u)) <= FT_RULES.touchReach && (combat.inMech(u) || combat.guns(u).length))
        .map((u) => ({ id: u.id, name: combat.inMech(u) ? `${u.character.name}'s Mech` : u.character.name }));
      if (combat.inMech(unit)) note = "not from inside a Mech";
      else if (!targets.length) note = "no enemy with a gun or a Mech next to you";
    }
    if (t.id === "ds:wireless-takeover" && !used) {
      const here = combat.hexOf(unit);
      targets = live(combat).filter((u) => combat.isEnemy(unit, u) && combat.inMech(u) && hexDistance(here, combat.hexOf(u)) <= FT_RULES.takeoverRange)
        .map((u) => ({ id: u.id, name: `${u.character.name}'s Mech` }));
      if (!targets.length) note = `no enemy Mech within ${FT_RULES.takeoverRange} hexes`;
    }
    out.push({ ...t, enabled: !note, ...(note ? { note } : {}), ...(targets ? { targets } : {}) });
  }
  return out;
}

export function useTrick(combat, unit, option, targetId) {
  const name = unit.character.name;
  const unitId = unit.id;
  const picked = option.targets?.some((t) => t.id === targetId) ? combat.unit(targetId) : null;
  if (option.target && !picked) return { ok: false, error: "Pick who." };
  if (option.id === "ge:static-touch") {
    const seconds = nullOf(unit.character) * FT_RULES.staticPerNull;
    if (combat.inMech(picked)) {
      combat.log(`${name}: Static Touch! ${picked.character.name}'s Mech glitches.`, { kind: "action", unitId });
      combat.stagger(picked, unit, seconds);
    } else {
      picked.empUntil = Math.max(picked.empUntil || 0, combat.state.time + seconds);
      combat.log(`${name}: Static Touch! ${picked.character.name}'s guns glitch: they can't fire for ${seconds}s.`, { kind: "action", unitId });
    }
  } else if (option.id === "ce:signal-jam") {
    unit.signalJamUntil = combat.state.time + FT_RULES.signalJamSeconds;
    combat.log(`${name}: Signal Jam! For ${FT_RULES.signalJamSeconds}s enemy weapons can't lock on, and their scopes and Aim stop working.`, { kind: "action", unitId });
  } else if (option.id === "ds:wireless-takeover") {
    const r = quickOpposed(combat.rng, unit.character, ["INT", "Technology"], picked.character, ["INT", "Technology"], combat);
    combat.snowball(unit, r.critical); combat.snowball(picked, r.criticalDefense);
    combat.log(`${name}: Wireless Takeover on ${picked.character.name}'s Mech! INT + Technology ${r.mine} vs ${r.theirs}: ${r.success ? "the Mech is theirs" : "the pilot keeps control"}.`, { kind: "action", unitId });
    if (r.success) combat.stagger(picked, unit, FT_RULES.takeoverSeconds);
  } else return { ok: false, error: `${option.label} works on its own.` };
  (unit.used ||= {})[option.id] = true;
  combat.emit({ type: "fight-ability", unitId, id: option.id });
  return { ok: true };
}

// ---------- Signal Jam ----------
// Is this unit's gear jammed right now (an enemy's Signal Jam is running)?
export function signalJammed(combat, unit) {
  if (!unit) return false;
  const t = combat.state?.time ?? 0;
  return combat.state.units.some((u) => (u.signalJamUntil || 0) > t && combat.isEnemy(u, unit));
}
// gunProfile: Aims give nothing while jammed.
export function jamAims(combat, character, aims) {
  if (!aims) return aims;
  const unit = combat.state.units.find((u) => u.character === character);
  return unit && signalJammed(combat, unit) ? 0 : aims;
}
// guns(): a Scope attachment does nothing while jammed.
export function jamAttachments(combat, unit, list) {
  return Array.isArray(list) && list.includes("scope") && signalJammed(combat, unit) ? list.filter((id) => id !== "scope") : list;
}

// ---------- Unobserved ----------
const unobservedOn = (combat, unit, p) => owns(unit, "ge:unobserved") && unit.unobserved && (combat.defenseOf(p).skill === "Dodge");
// dodgeModifier: +Null on the Dodge while it's banked.
export function unobservedDodge(combat, target, p) {
  return target && unobservedOn(combat, target, p) ? nullOf(target.character) : 0;
}
// The Dodge was rolled: the bonus is spent.
export function spendUnobserved(combat, target, p) {
  if (!target || !unobservedOn(combat, target, p)) return;
  target.unobserved = false;
  combat.log(`${target.character.name}: Unobserved, +${nullOf(target.character)} on that Dodge.`, { kind: "action", unitId: target.id });
}
// Called as combat time moves: bank Unobserved for anyone no enemy can see.
export function tickTricks(combat) {
  for (const unit of live(combat)) {
    if (unit.unobserved || !owns(unit, "ge:unobserved")) continue;
    const enemies = live(combat).filter((u) => combat.isEnemy(u, unit));
    if (!enemies.length || enemies.some((e) => combat.sightTo(e, unit).clear)) continue;
    unit.unobserved = true;
    combat.log(`${unit.character.name} is out of every enemy's sight: next Dodge +${nullOf(unit.character)} (Unobserved).`, { kind: "action", unitId: unit.id });
  }
}

// ---------- Return to Sender ----------
// At the To-Hit of a grenade or rocket: who it's aimed at (their hex, a Sticky Bomb's target, a Lock-On target).
// Sends it back when that's an enemy of the thrower with Return to Sender unused. Changes the pending attack:
// p.targetHex = the thrower's hex, p.returned = { by, from } (launchGrenade / launchRocket / launchVolley /
// bmLaunchSwarm land it there exactly). Returns the unit who sent it, or null.
export function returnToSender(combat, attacker, p, pf) {
  if (!pf || !(pf.kind === "grenade" || pf.rocket) || p.returned) return null;
  const from = combat.hexOf(attacker);
  const aimedAt = (u) => (pf.stickTo ? pf.stickTo === u.id : pf.lockOn ? p.targetId === u.id : Boolean(p.targetHex) && sameHex(p.targetHex, combat.hexOf(u)));
  const by = live(combat).find((u) => combat.isEnemy(attacker, u) && owns(u, "bc:return-to-sender") && !u.used?.["bc:return-to-sender"] && aimedAt(u) && !sameHex(combat.hexOf(u), from));
  if (!by) return null;
  (by.used ||= {})["bc:return-to-sender"] = true;
  p.returned = { by: by.id, from: { ...by.pos } };
  p.targetHex = { col: from.col, row: from.row };
  if (pf.stickTo) pf.stickTo = attacker.id;
  if (pf.lockOn) { delete pf.lockOn; p.targetId = null; }
  const what = pf.kind === "grenade" ? `the ${pf.name || "grenade"}` : pf.volley ? "the rockets" : pf.swarm ? "the swarm" : "the rocket";
  combat.log(`${by.character.name}: Return to Sender! ${what[0].toUpperCase()}${what.slice(1)} turns around and heads for ${attacker.character.name}.`, { kind: "action", unitId: by.id });
  combat.emit({ type: "fight-ability", unitId: by.id, id: "bc:return-to-sender" });
  return by;
}
