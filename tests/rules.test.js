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
  for (let rating = 1; rating <= 16; rating += 1) assert.equal(ratingForDice(dicePoolForRating(rating)), rating);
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

test("235-point rule with the 0.1 s minimum (formula from ATB Speed reduction ... .txt)", () => {
  // Same reduction formula as the approved document; only the floor changed
  // from 0.01 s to 0.1 s on 2026-11-28. Bases here are the document's original
  // Punch bases (0.3 / 0.5 / 1.0) so the formula itself stays checked.
  const table = [
    // rating, skill, prep, exec, recovery, total
    [4, 1, 0.100, 0.170, 0.670, 0.939], // 0.1 + 0.16974 + 0.66974
    [8, 1, 0.100, 0.100, 0.229, 0.429],
    [12, 1, 0.100, 0.100, 0.100, 0.300],
    [4, 5, 0.100, 0.100, 0.331, 0.531],
    [8, 5, 0.100, 0.100, 0.100, 0.300],
  ];
  for (const [rating, skill, prep, exec, rec, total] of table) {
    close(phaseSeconds(0.3, rating, skill), prep);
    close(phaseSeconds(0.5, rating, skill), exec);
    close(phaseSeconds(1.0, rating, skill), rec);
    close(phaseSeconds(0.3, rating, skill) + phaseSeconds(0.5, rating, skill) + phaseSeconds(1.0, rating, skill), total);
  }
  close(phaseSeconds(3.0, 16, 5), 1.01, 2);
  const f = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  close(actionTiming(f, "punch").total, 5.0); // Prep 2 + Exec 2 + Recovery 1
});

test("derived stats for the duel fighters", () => {
  const low = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  const high = makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 16 });
  assert.equal(hpThreshold(low), 4);
  assert.equal(hpThreshold(high), 160, "HTH 16 makes each mark soak 160");
  assert.equal(exertionMax(low), 1);
  assert.equal(exertionMax(high), 9, "max Exertion is 9");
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
