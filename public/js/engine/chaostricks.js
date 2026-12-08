// Chaos Engineer late-game fight Abilities (Jason, 2026-12-08). Pure rules: engine/combat.js calls these.
//   Double or Nothing: an action. When its Execution ends, every hit by anyone (allies, enemies, the Chaos Engineer)
//     gets a ×2 multiplier for the rest of the fight. Once per Chaos Engineer; two Chaos Engineers make it ×4.
//   Critical Mass: an action with a 4 s Execution (fixed). During it, every hit by anyone gets Amp ×(1 + d20 × 0.1),
//     a fresh d20 for each hit (1: Amp ×1.1, 20: Amp ×3), and the Chaos Engineer can't take damage.
//     Interrupted, the window ends.
// Both reach every hit that goes through combat.dealDamage (attacks, blasts, Shockwaves, packages, nanites, Drones),
// hits on Drones and map objects, and fire.
// State: unit.used["double-or-nothing"] = it went off (per fight; it stays on even if they go down).
import { computeDamage } from "./rules.js";

export const CHAOS_RULES = { doubleMult: 2, massDie: 20, massPerPoint: 0.1, massSeconds: 4 };

export const doubleCount = (cb) => cb.state.units.filter((u) => u.used?.["double-or-nothing"] === "on").length;
export const inCriticalMass = (unit) => Boolean(unit && !unit.defeated && unit.action?.id === "critical-mass" && unit.phase === "execution");
const massUnits = (cb) => cb.state.units.filter(inCriticalMass);
export const chaosActive = (cb) => doubleCount(cb) > 0 || massUnits(cb).length > 0;

// This hit's share: the Double or Nothing multiplier and one Critical Mass d20 per Chaos Engineer in the window.
function rollChaos(cb) {
  const n = doubleCount(cb);
  const mult = n ? CHAOS_RULES.doubleMult ** n : 1;
  const rolls = massUnits(cb).map((u) => ({ unit: u, d20: 1 + Math.floor(cb.rng() * CHAOS_RULES.massDie) }));
  const amp = rolls.reduce((p, r) => p * (1 + r.d20 * CHAOS_RULES.massPerPoint), 1);
  return { n, mult, rolls, amp };
}
const massLine = (cb, rolls) => {
  if (!rolls.length) return;
  cb.log(`Critical Mass: ${rolls.map((r) => `${r.unit.character.name} rolls d20 = ${r.d20} (Amp ×${(1 + r.d20 * CHAOS_RULES.massPerPoint).toFixed(1)})`).join(", ")}.`, { kind: "action", unitId: rolls[0].unit.id });
};

// A hit's damage (from computeDamage) with Double or Nothing and Critical Mass added, worked out again from the
// same inputs so the multiplier and the Amp follow every damage rule (bursts, Joker, Core).
export function withChaos(cb, damage) {
  if (!damage?.inputs || !chaosActive(cb)) return damage;
  const c = rollChaos(cb);
  const inp = damage.inputs;
  const mults = [...(inp.mults || [])];
  if (c.mult !== 1) mults.push({ key: "double", label: c.n > 1 ? `Double or Nothing ×${c.n}` : "Double or Nothing", value: c.mult });
  const next = { ...inp, mults };
  if (c.rolls.length) {
    next.amp = (inp.amp || 1) * c.amp;
    next.ampName = [inp.amp && inp.amp !== 1 ? inp.ampName || "Amp" : null, "Critical Mass"].filter(Boolean).join(" · ");
  }
  massLine(cb, c.rolls);
  return computeDamage(next);
}

// Fire: plain damage with no multipliers, so it gets the ×2 (and the Amp scales that ×2).
export function chaosFire(cb, amount) {
  if (!chaosActive(cb)) return amount;
  const c = rollChaos(cb);
  massLine(cb, c.rolls);
  const m = c.mult > 1 ? c.mult * c.amp : c.mult;
  return Math.floor(amount * m + 1e-9);
}
