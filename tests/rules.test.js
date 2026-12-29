// Worked examples from Jason's rule documents, checked automatically.
// Run with:  npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { dicePoolForRating, ratingForDice, checkTotal, damageSum } from "../public/js/engine/dice.js";
import {
  phaseSeconds, actionTiming, makeDuelFighter, hpThreshold, exertionMax, decisionSpeed, decisionFillSeconds,
  commandWindowSeconds, moveSpeed, resolveOpposed, strengthMultiplier, computeDamage, applyDamage,
} from "../public/js/engine/rules.js";

const close = (actual, expected, digits = 3) => assert.equal(actual.toFixed(digits), expected.toFixed(digits));

test("dice pools take the cheapest purchase (Naked Combat.txt)", () => {
  assert.deepEqual(dicePoolForRating(1), [4]);
  assert.deepEqual(dicePoolForRating(2), [4, 4]);
  assert.deepEqual(dicePoolForRating(4), [4, 4, 4, 4]);
  assert.deepEqual(dicePoolForRating(5), [6, 4, 4, 4]);
  assert.deepEqual(dicePoolForRating(16), [10, 10, 10, 10]);
  assert.deepEqual([17, 18, 19, 20, 25].map(dicePoolForRating), [[12, 10, 10, 10], [12, 12, 10, 10], [12, 12, 12, 10], [12, 12, 12, 12], [12, 12, 12, 12]]);
  for (let rating = 1; rating <= 20; rating += 1) assert.equal(ratingForDice(dicePoolForRating(rating)), rating);
});

test("attribute checks keep the highest two dice", () => {
  assert.equal(checkTotal({ results: [3, 1, 4, 2], skill: 1, modifier: 2 }).total, 4 + 3 + 1 + 2);
  assert.equal(checkTotal({ results: [3] }).total, 3);
  assert.equal(checkTotal({ results: [2, 1], corePenalty: 2 }).total, 1);
  assert.equal(checkTotal({ results: [1], modifier: -2 }).total, 0, "never below zero");
});

test("Recovery Dodge discards the highest die; an emptied pool totals exactly 0", () => {
  const r = checkTotal({ results: [4, 3, 1], skill: 1, modifier: -2, discardHighest: true });
  assert.deepEqual(r.kept, [3, 1]);
  assert.equal(r.total, 3 + 1 + 1 - 2);
  const single = checkTotal({ results: [4], skill: 1, modifier: -2, discardHighest: true });
  assert.equal(single.total, 0);
  assert.equal(single.emptied, true);
});

test("235-point rule as a share of the phase, 0.1 s minimum (ATB Speed reduction ... .txt)", () => {
  // The approved document: 235 points take 1.99 s off a 2 s phase. Since
  // 2026-11-28 (Jason: "Yes, use percentages") that's 99.5% off any phase.
  // A 2 s phase gives exactly the old numbers: 2 − 1.99 × points / 235.
  for (const [rating, skill] of [[1, 1], [4, 1], [8, 1], [12, 1], [4, 5], [8, 5], [16, 1]]) {
    const points = 13 * (rating - 1) + 10 * (skill - 1);
    close(phaseSeconds(2, rating, skill), Math.max(0.1, 2 - (1.99 * points) / 235));
  }
  // Every phase shrinks by the same share: a 4 s phase stays twice a 2 s one.
  close(phaseSeconds(4, 8, 1), 2 * phaseSeconds(2, 8, 1));
  close(phaseSeconds(3.5, 16, 1), 3.5 * (1 - 0.995 * 195 / 235)); // UltraHeavy Prep at Rating 16
  // At or past 235 points: 99.5% off, then the 0.1 s floor.
  close(phaseSeconds(2, 20, 5), 0.1);
  close(phaseSeconds(30, 20, 5), 0.15);
  const f = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  close(actionTiming(f, "punch").total, 5.0); // Prep 2 + Exec 2 + Recovery 1
});

test("derived stats for the duel fighters", () => {
  const low = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  const high = makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 16 });
  assert.equal(hpThreshold(low), 2, "half the d4 x Rating 1");
  assert.equal(hpThreshold(high), 80, "HTH 16 (d10s): half of 10 x 16 = 80");
  // Jason, 2026-11-29: WIL ÷ 2, rounded down.
  assert.equal(exertionMax(low), 0, "WIL 1: no Exertion yet");
  assert.equal(exertionMax(makeDuelFighter({ id: "w", name: "W", team: "pc", rating: 2 })), 1);
  assert.equal(exertionMax(makeDuelFighter({ id: "w", name: "W", team: "pc", rating: 4 })), 2);
  assert.equal(exertionMax(high), 8, "max Exertion is 8");
  assert.ok(Math.abs(100 / decisionSpeed(low) - 16.7) < 0.05, "Rating 1 fills in about 16.7 s");
  const r8 = makeDuelFighter({ id: "c", name: "C", team: "pc", rating: 8 });
  assert.ok(Math.abs((100 / decisionSpeed(r8)) / (100 / decisionSpeed(high)) - 2) < 0.01, "Rating 8 takes twice as long as Rating 16");
  assert.ok(Math.abs(100 / decisionSpeed(high) - 2.0) < 0.01, "Rating 16 fills in about 2 s");
  assert.equal(commandWindowSeconds(low), 20);
  assert.equal(moveSpeed(low), 2, "ceil(1/2) + Athletics 1");
  assert.equal(moveSpeed(high), 9, "ceil(16/2) + Athletics 1");
});

test("Decision never fills faster than the 1 second minimum", () => {
  const fast = makeDuelFighter({ id: "f", name: "F", team: "pc", rating: 16 });
  fast.skills.Initiative = 40; // far beyond anything in the duel
  assert.equal(decisionFillSeconds(fast), 1.0);
  assert.equal(decisionSpeed(fast), 100);
});

test("STR multiplier: STR 16 gives x25", () => {
  assert.equal(strengthMultiplier(1), 1);
  close(strengthMultiplier(16), 25);
});

test("damage rounds down once after all multipliers", () => {
  // 3 damage x1.5 (Execution) at STR 1 -> 4.5 -> 4.
  assert.equal(computeDamage({ raw: 3, strRating: 1, critical: false, targetPhase: "execution" }).applied, 4);
  // Critical vs Recovery at STR 16: 40 x 25 x 2 x 2 = 4000 (Naked Combat max).
  assert.equal(computeDamage({ raw: 40, strRating: 16, critical: true, targetPhase: "recovery" }).applied, 4000);
  assert.equal(computeDamage({ raw: 0, strRating: 16, critical: true, targetPhase: "recovery" }).applied, 0);
  assert.equal(damageSum([4, 3]), 7);
});

test("Stability and Core thresholds (Naked Combat.txt, Armor final rules)", () => {
  const full = { stability: 10, core: 10 };
  assert.equal(applyDamage(full, 300, 160).stabilityLost, 2);
  assert.equal(applyDamage(full, 321, 160).stabilityLost, 3);
  // Threshold 4: one hit of 4 erases exactly one; two hits of 2 erase two.
  assert.equal(applyDamage(full, 4, 4).stabilityLost, 1);
  const once = applyDamage(full, 2, 4).hp;
  assert.equal(applyDamage(once, 2, 4).hp.stability, 8);
  // Hidden HTH: 12 damage removes ten circles and two crosses.
  const hidden = applyDamage(full, 12, null);
  assert.deepEqual(hidden.hp, { stability: 0, core: 8 });
  // One remaining circle, Threshold 4, hit of 6: circle absorbs 4, 2 erases a cross.
  const r = applyDamage({ stability: 1, core: 10 }, 6, 4);
  assert.deepEqual(r.hp, { stability: 0, core: 9 });
  // Zero damage erases nothing.
  assert.deepEqual(applyDamage(full, 0, 4).hp, full);
  // Losing the last cross defeats.
  assert.equal(applyDamage({ stability: 0, core: 1 }, 1, 4).defeated, true);
});

test("opposed rolls: criticals and critical failures", () => {
  const side = (total, extra = {}) => ({ total, isPC: false, attributeRating: 1, skillLevel: 1, dice: [], cha: 1, ...extra });
  assert.deepEqual(resolveOpposed(side(10), side(5)), { winner: "attacker", tieStep: null, critical: true, criticalFailure: false });
  assert.equal(resolveOpposed(side(9), side(5)).critical, false);
  assert.deepEqual(resolveOpposed(side(3), side(6)), { winner: "defender", tieStep: null, critical: false, criticalFailure: true });
  assert.equal(resolveOpposed(side(4), side(6)).criticalFailure, false);
});

test("tie order (Missing information.txt section 5)", () => {
  const side = (extra) => ({ total: 0, isPC: false, attributeRating: 1, skillLevel: 1, dice: [], cha: 1, ...extra });
  const zero = resolveOpposed(side({ isPC: true }), side({}));
  assert.equal(zero.winner, "attacker");
  assert.equal(zero.critical, false, "0-0 never crits");
  assert.equal(resolveOpposed(side({}), side({ isPC: true })).winner, "defender", "PC defender wins tie");
  assert.equal(resolveOpposed(side({ attributeRating: 2 }), side({})).winner, "attacker");
  assert.equal(resolveOpposed(side({}), side({ skillLevel: 2 })).winner, "defender");
  assert.equal(resolveOpposed(side({ dice: [6, 4, 2] }), side({ dice: [6, 4] })).winner, "attacker", "6,4,2 beats 6,4");
  assert.equal(resolveOpposed(side({ dice: [5] }), side({ dice: [6] })).winner, "defender");
  assert.equal(resolveOpposed(side({ cha: 3 }), side({})).winner, "attacker");
  assert.equal(resolveOpposed(side({}), side({}), () => false).winner, "defender");
  assert.equal(resolveOpposed(side({}), side({}), () => true).tieStep, "coin flip");
});
