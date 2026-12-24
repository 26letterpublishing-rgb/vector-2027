// Signal Hunter fight Abilities (Jason, 2026-12-06/07; the Sheet's "Signal Hunter" tab). Pure rules: engine/combat.js
// and engine/fightabilities.js call these. (The phone hacks, Read Receipts and Leaked Script, are engine/signalhunter.js.)
// Unit state they keep (all per fight):
//   unit.attackedBy[attackerId]  attacks that enemy has made on this unit (Habits, Predictive Model)
//   unit.mark                    { by, mult } Mark on this unit: the party's next hit ×2 (critical ×2.5)
//   unit.predicted               the enemy whose first attack on this unit misses (Predictive Model)
//   unit.openingArmed            The Opening: this unit's next hit is a critical
// Claude Code's calls (*):
//   *The quick opposed rolls (Mark, Call Out) roll the Attribute's dice, keep 2, + the Skill; no Exertion. Success:
//    higher than the other side; critical success: at least double.
//   *Call Out's "Poise can ignore it": a target with Poise left spends 1 to ignore the Stagger (as NPCs always do).
//   *Predictive Model: pick the enemy any time in the fight, as long as they haven't attacked you yet.
import { ownsAbility } from "./abilities.js";
import { autoCheck } from "./autocheck.js";
import { fameOn } from "./poolballs.js";
import { autoLuck } from "./poolfight.js";

export const SH_RULES = { habitsMax: 5, mark: 2, markCritical: 2.5, callOut: 2, callOutCritical: 4 };

const owns = (u, id) => ownsAbility(u?.character, id);

// Counts an attack (for Habits and Predictive Model). Called once per attack that reaches a hit-or-miss.
export function noteAttack(attacker, target) {
  if (!attacker || !target || attacker === target) return;
  (target.attackedBy ||= {})[attacker.id] = (target.attackedBy[attacker.id] || 0) + 1;
}

// Habits: +1 Dodge against an enemy per attack they've made on you, up to +5.
export function habitsDodge(target, attackerId) {
  if (!owns(target, "sh:habits") || !attackerId) return 0;
  return Math.min(SH_RULES.habitsMax, target.attackedBy?.[attackerId] || 0);
}

// Counter-Read: the pending Dodge against an attacker who owns it sets the highest die aside.
export function counterReadOn(combat, unit) {
  const p = combat.state?.pending;
  return Boolean(p?.type === "resolution" && unit && p.targetId === unit.id && owns(combat.unit(p.attackerId), "sh:counter-read"));
}

// Predictive Model: this attack is the named enemy's first on the unit, so it misses. Consumes it.
export function predictedMiss(attacker, target) {
  if (!target?.predicted || target.predicted !== attacker?.id || !owns(target, "sh:predictive-model")) return false;
  target.predicted = null;
  return !(target.attackedBy?.[attacker.id] > 0);
}

// The Opening: turn a hit into a critical. Consumes it on the hit.
export function openingCritical(attacker, outcome) {
  if (!attacker?.openingArmed || outcome?.winner !== "attacker") return false;
  attacker.openingArmed = false;
  if (outcome.critical) return false;
  outcome.critical = true;
  return true;
}

// Mark: the multiplier for a hit on this target. Spent by the hit. Only the Marker's own side (allied NPCs too; in a
// free-for-all just the Marker) gets it or uses it up (Jason, 2026-12-23: "Party only").
export function takeMark(target, attacker, combat) {
  const m = target?.mark;
  if (!m) return 1;
  const marker = combat?.unit(m.by);
  if (marker && attacker !== marker && combat.isEnemy(marker, attacker)) return 1;
  target.mark = null;
  return m.mult;
}

// Kill Window: attacking someone Staggered or in Recovery doubles your multipliers (an Amp ×2: every multiplier
// above ×1 on the hit, and the Attribute multiplier, count twice).
export function killWindow(combat, attacker, target, targetPhase) {
  if (!owns(attacker, "sh:kill-window") || !target) return false;
  return targetPhase === "recovery" || (target.staggerUntil != null && target.staggerUntil > (combat.state?.time ?? 0));
}

// A quick opposed roll: one side's Attribute + Skill vs the other's.
// combat (optional): each side's Stims count too.
export function quickOpposed(rng, a, [aAttr, aSkill], b, [bAttr, bSkill], combat = null) {
  const roll = (c, attr, skill) => autoCheck(rng, c, attr, skill, { modifier: combat ? combat.stimRollMod(combat.unit(c.id), null) : 0, luck: combat ? autoLuck(combat, combat.unit(c.id)) : null });
  const mine = roll(a, aAttr, aSkill), theirs = roll(b, bAttr, bSkill);
  const success = mine.total > theirs.total;
  return { mine: mine.total, theirs: theirs.total, success, criticalDefense: !success && (fameOn(b) || theirs.total >= 2 * Math.max(1, mine.total)), critical: success && (fameOn(a) || mine.total >= 2 * Math.max(1, theirs.total)), a: `${aAttr} + ${aSkill}`, b: `${bAttr} + ${bSkill}` };
}
