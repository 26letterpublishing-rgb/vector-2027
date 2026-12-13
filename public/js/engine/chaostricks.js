// Chaos Engineer late-game fight Abilities (Jason, 2026-12-08). Pure rules: engine/combat.js calls these.
//   Double or Nothing: an action. When its Execution ends, every hit by anyone (allies, enemies, the Chaos Engineer)
//     gets a ×2 multiplier for the rest of the fight. Once per Chaos Engineer; two Chaos Engineers make it ×4.
//   Critical Mass: an action with a 4 s Execution (fixed). During it, every hit by anyone gets Amp ×(1 + d20 × 0.1),
//     a fresh d20 for each hit (1: Amp ×1.1, 20: Amp ×3), and the Chaos Engineer can't take damage.
//     Interrupted, the window ends.
// Both reach every hit that goes through combat.dealDamage (attacks, blasts, Shockwaves, packages, nanites, Drones),
// hits on Drones and map objects, and fire.
// Vector (Jason, 2026-12-13) joins a hit here too: ×(1 + the attacker's Vector Score ÷ 100), on every kind of damage
// they deal. *Not a Called Shot's (no multipliers at all) and not a map object's own blast.
// State: unit.used["double-or-nothing"] = it went off (per fight; it stays on even if they go down).
import { computeDamage } from "./rules.js";
import { vectorMult } from "./abilities.js";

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
export function withChaos(cb, damage, attacker = null) {
  const vec = damage?.called ? 1 : vectorMult(attacker?.character);
  if (!damage?.inputs || (vec === 1 && !chaosActive(cb))) return damage;
  const c = rollChaos(cb);
  const inp = damage.inputs;
  const mults = [...(inp.mults || [])];
  if (vec !== 1) mults.push({ key: "vector", label: "Vector", value: vec });
  if (c.mult !== 1) mults.push({ key: "double", label: c.n > 1 ? `Double or Nothing ×${c.n}` : "Double or Nothing", value: c.mult });
  const next = { ...inp, mults };
  if (c.rolls.length) {
    next.amp = (inp.amp || 1) * c.amp;
    next.ampName = [inp.amp && inp.amp !== 1 ? inp.ampName || "Amp" : null, "Critical Mass"].filter(Boolean).join(" · ");
  }
  massLine(cb, c.rolls);
  return computeDamage(next);
}

// Only Vector's multiplier (map objects caught in a blast, which Double or Nothing doesn't reach).
export function withVector(attacker, damage) {
  const vec = vectorMult(attacker?.character);
  return vec === 1 || !damage?.inputs ? damage : computeDamage({ ...damage.inputs, mults: [...(damage.inputs.mults || []), { key: "vector", label: "Vector", value: vec }] });
}

// Fire: plain damage with no multipliers, so it gets the ×2 (and the Amp scales that ×2).
export function chaosFire(cb, amount, source = null) {
  const vec = vectorMult(source?.character);
  if (vec === 1 && !chaosActive(cb)) return amount;
  const c = rollChaos(cb);
  massLine(cb, c.rolls);
  const amped = (x) => (x > 1 ? x * c.amp : x);
  return Math.floor(amount * amped(c.mult) * amped(vec) + 1e-9);
}

// Critical Mass slows down with use (Jason, 2026-12-08): each earlier use this session adds +0.1 s to its Preparation
// and its Recovery, on top of the time after speed (so speed never shrinks it). The first use is normal. It starts
// over each session; in Explore Features (no sessions) it keeps counting until the page reloads.
// character.criticalMassUses = { session, n }. *A use counts when its Execution (the 4 s window) starts.
export const MASS_PENALTY = 0.1;
const exploreUses = new Map(); // no session known: per character, until the page reloads
const key = (c) => c?.id || c?.name || "";
export function massUses(c, session = null) {
  if (session == null) return exploreUses.get(key(c)) || 0;
  const m = c?.criticalMassUses;
  return m && m.session === session ? m.n : 0;
}
export function markMassUse(c, session = null) {
  const n = massUses(c, session) + 1;
  if (session == null) exploreUses.set(key(c), n);
  else c.criticalMassUses = { session, n };
  return n;
}
// Back from a fight: the roster's count and the fight's (the fight started from the roster's, so the bigger one).
export function mergeMassUses(a, b) {
  if (!a || !b) return b || a;
  if (a.session !== b.session) return (b.session ?? -1) > (a.session ?? -1) ? b : a;
  return { session: a.session, n: Math.max(a.n, b.n) };
}
// Critical Mass's timing with this session's penalty.
export function withMassPenalty(timing, uses) {
  if (!uses) return timing;
  const extra = Math.round(uses * MASS_PENALTY * 1000) / 1000;
  const add = (t) => ({ ...t, seconds: t.seconds + extra, causes: [...(t.causes || []), `used ${uses}× this session +${extra}s`] });
  const preparation = add(timing.preparation), recovery = add(timing.recovery);
  return { ...timing, preparation, recovery, total: timing.total + extra * 2 };
}
