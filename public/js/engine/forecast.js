// The INT 18 and INT 20 Insights (Jason, 2026-12-24; engine/insight.js).
//   INT 18  "the rough % chance to hit, fail, crit success, and crit failure before they roll dice"
//   INT 20  "Hits during recovery" / "Hits during execution", with a marker on the target's stopwatch. "If the NPC/Character is able to
//           take an action before the players action would resolve, this information simply wouldn't show."
// Pure rules, no DOM. The modifiers come from the fight's own checks (Combat.attackCheck and defenseCheck), so nothing is worked out twice.
// *Not counted: Exertion on the defense, rerolls and anything else decided after the dice.
import { checkBonus, checkOwners, earlyDecisionPhases, ownsAbility } from "./abilities.js";
import { CONFIG } from "./config.js";
import { DRONE_RULES } from "./drones.js";
import { checkVerdict } from "./dice.js";
import { fameOn, luckSpread, luckyOn } from "./poolballs.js";
import { luckFor } from "./poolfight.js";
import { poolSpread } from "./odds.js";
import { PRACTICE_RULES, isDummy } from "./practice.js";
import { attributeRating, corePenalty, resolveOpposed, rollingDice, skillLevel } from "./rules.js";

const EPS = 1e-6;
const BIG = 1000; // stands in for the dice, to read a check's modifiers off its total
const none = () => ({ hit: 0, crit: 0, miss: 0, critFail: 0 });

// Every modifier of a check (Skill, Core and all): check(results) is the fight's own total for those dice.
const offsetOf = (check, dropHighest = false) => check(dropHighest ? [BIG, BIG] : [BIG]).total - BIG;
const totals = (spread, offset) => [...spread].map(([t, p]) => [t == null ? 0 : Math.max(0, t + offset), p]);

// Against a number: a critical at double it, a critical failure at half of it.
export function againstNumber(rolls, need, fame = false) {
  const out = none();
  for (const [total, p] of rolls) {
    const v = checkVerdict(total, need, fame);
    out[v.success ? "hit" : "miss"] += p;
    if (v.critical === "success") out.crit += p;
    if (v.critical === "fail") out.critFail += p;
  }
  return out;
}

// Both sides' totals against each other. A tie goes by the tie rules (*the ones about single dice left out); a coin flip counts half each way.
function opposed(rolls, dodges, mine, theirs) {
  const out = none();
  for (const [a, pa] of rolls) for (const [d, pd] of dodges) {
    for (const coin of a === d ? [true, false] : [true]) {
      const o = resolveOpposed(mine(a), theirs(d), () => coin);
      const chance = pa * pd * (a === d ? 0.5 : 1);
      out[o.winner === "attacker" ? "hit" : "miss"] += chance;
      if (o.critical) out.crit += chance;
      if (o.criticalFailure) out.critFail += chance;
    }
  }
  return out;
}

function attackRolls(combat, p, exertion) {
  const A = combat.unit(p.attackerId).character;
  const pf = combat.profileOf(p);
  const own = rollingDice(A, pf.toHitAttr), extra = pf.extraDice || [];
  const sides = [...own, ...extra, ...Array(exertion).fill(CONFIG.exertion.dieSides)];
  const owners = checkOwners({ attribute: pf.toHitAttr, count: own.length, extra: extra.length ? { attribute: pf.extraAttr, count: extra.length } : null, exertion });
  const mine = { ...p, typedTotal: null, attack: { ...p.attack, exertion, negateCore: exertion > 0 && corePenalty(A) > 0 } }; // (any Exertion ignores the Core penalty)
  return luckSpread(totals(poolSpread(A, sides, owners), offsetOf((r) => combat.attackCheck(A, mine, r, 0, true))), luckFor(combat, combat.unit(p.attackerId)));
}

// p: the pending attack, or one made up for a target that's only being chosen ({ attackerId, targetId, profile, targetPhase }).
// need: a fixed number instead of a Dodge (an object, a rocket's hex...). later: the target as they'll be when it lands (phaseWhen).
// → { hit, crit, miss, critFail }, each 0 to 1.
export function attackChances(combat, p, { exertion = 0, need = null, later = null } = {}) {
  const attacker = combat.unit(p.attackerId), target = combat.unit(p.targetId);
  const pf = combat.profileOf(p);
  const rolls = attackRolls(combat, p, exertion);
  if (need != null) return againstNumber(rolls, need, fameOn(attacker.character));
  const side = (c, attr, skill, total) => ({ total, isPC: c.team === "pc", attributeRating: attributeRating(c, attr), skillLevel: skillLevel(c, skill), dice: [], cha: attributeRating(c, "CHA"), fame: fameOn(c) });
  const mine = (total) => side(attacker.character, pf.toHitAttr, pf.skill, total);
  // Shoot Drone: its Defense is rolled for it.
  if (p.droneTarget) {
    const isPC = combat.unit(p.droneTarget.ownerId)?.character.team === "pc";
    const dice = DRONE_RULES.checkDice;
    return opposed(rolls, totals(poolSpread(null, dice, dice.map(() => null)), DRONE_RULES.checkBonus), mine, (total) => ({ total, isPC, attributeRating: 0, skillLevel: 0, dice: [], cha: 0, fame: fameOn(combat.unit(p.droneTarget.ownerId)?.character) }));
  }
  if (isDummy(target)) return againstNumber(rolls, PRACTICE_RULES.dummyDodge, fameOn(attacker.character));
  // No Dodge at all: a surprise shot, or someone caught in a hold (Combat.noDodge).
  const held = !pf.wrestle && !pf.rocket && combat.detainPair(target) && !combat.detainPair(target).includes(attacker);
  if (held || (pf.ambush && (!target.filledOnce || pf.ambushAlways) && !combat.inMech(target))) return { ...none(), hit: 1 };
  if (combat.inMech(target) && pf.kind !== "tackle") return againstNumber(rolls, combat.mechDefense(target), fameOn(attacker.character));

  const T = target.character, def = combat.defenseOf(p);
  const theirs = { ...p, typedTotal: null, defense: { exertion: 0 } };
  const drop = combat.dropsHighDie(target, p.targetPhase);
  let offset = offsetOf((r) => combat.defenseCheck(theirs, r, 0, true), drop);
  // Guard Up drops as it goes on: what it's worth when this lands, not now.
  if (later) {
    const then = { ...target, phase: later.phase, elapsed: later.elapsed, action: later.phase === "decision" ? null : target.action };
    offset += combat.guardBonus(then) - combat.guardBonus(target) + combat.phaseDodgeFor(then, later.phase) - combat.phaseDodgeFor(target, later.phase);
  }
  const own = rollingDice(T, def.attribute);
  const dodges = luckSpread(totals(poolSpread(T, own, own.map(() => def.attribute), { dropHighest: drop }), offset), luckFor(combat, target));
  return opposed(rolls, dodges, mine, (total) => side(T, def.attribute, def.skill, total));
}

// A GM check with a Difficulty. dice: the ones the GM sent; skill: its level; inFight: no Agent of Chaos, as in the check itself.
export function checkChances(character, { attr, dice = rollingDice(character, attr), skill = 0, dc }, { exertion = 0, inFight = false } = {}) {
  const own = dice;
  const sides = [...own, ...Array(exertion).fill(CONFIG.exertion.dieSides)];
  const offset = skill + checkBonus(character, [], { inFight, sevens: 0 }) - (exertion > 0 ? Math.min(0, corePenalty(character)) : corePenalty(character));
  return againstNumber(luckSpread(totals(poolSpread(character, sides, checkOwners({ attribute: attr, count: own.length, exertion })), offset), { good: luckyOn(character) }), dc, fameOn(character));
}

// What someone will be doing `seconds` of combat time from now, if nothing interrupts them:
//   { phase, elapsed (seconds into that phase), timing (their action's phases, null once it's over), from and at (seconds into the whole
//     action, or how full the Decision meter is, 0 to 1: now, null if not on that dial yet; and then) }
// null: they get a turn first (or at that same moment), or never act at all.
const ORDER = ["preparation", "execution", "recovery"];
export function phaseWhen(combat, unit, seconds) {
  if (!unit || unit.defeated || !(seconds >= 0)) return null;
  const speed = combat.fillSpeed(unit);
  if (!(speed > 0)) return null; // the Training Dummy
  let left = Math.max(0, seconds - combat.staggerLeft(unit)); // a stopped stopwatch waits first
  const decide = (atb, fresh) => {
    const then = atb + left * speed;
    return then >= CONFIG.atbThreshold - EPS ? null : { phase: "decision", elapsed: left, timing: null, from: fresh ? null : atb / CONFIG.atbThreshold, at: then / CONFIG.atbThreshold };
  };
  if (unit.phase === "decision") return unit.ready || unit.hold ? null : decide(unit.atb || 0, false);
  const a = unit.action, now = ORDER.indexOf(unit.phase);
  if (!a?.timing || now < 0) return null;
  const timing = Object.fromEntries(ORDER.map((ph) => [ph, a.timing[ph] || 0]));
  const done = unit.awaitingResolution || unit.finishedExecution; // their own hit is landing right now
  const before = (i) => ORDER.slice(0, i).reduce((s, ph) => s + timing[ph], 0);
  const elapsedNow = done && unit.phase === "execution" ? timing.execution : Math.min(timing[unit.phase], unit.elapsed || 0);
  const from = before(now) + elapsedNow;
  const early = a.id === "move" ? [] : earlyDecisionPhases(unit.character); // Anticipation
  let filled = unit.preFill || 0;
  for (let i = now; i < ORDER.length; i += 1) {
    const ph = ORDER[i], gone = i === now ? elapsedNow : 0, rest = timing[ph] - gone;
    // The moment their own hit lands still counts as Execution.
    if (left < rest - EPS || (ph === "execution" && rest > EPS && left <= rest + EPS)) return { phase: ph, elapsed: gone + left, timing, from, at: before(i) + gone + left };
    left = Math.max(0, left - rest);
    if (early.includes(ph)) filled += rest * speed;
  }
  // They act again right away after these.
  const c = unit.character;
  if (a.id === "move" || a.rocketFeet || (a.id === "stand" && ownsAbility(c, "kip-up")) || (a.id === "prone" && ownsAbility(c, "hit-the-deck"))) return null;
  return decide(Math.min(CONFIG.atbThreshold, filled), true);
}

// When an attack lands, from its timing: the first shot of several.
export const landsIn = (timing, bursts = 1) => (timing.preparation?.seconds || 0) + (timing.execution?.seconds || 0) / Math.max(1, bursts);
