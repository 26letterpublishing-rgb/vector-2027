import test from "node:test";
import assert from "node:assert/strict";
import { damagePlan, damageFontSize, damageTier, quakeSize } from "../public/js/ui/damageshow.js";
import { computeDamage, damageMultipliers } from "../public/js/engine/rules.js";

test("multipliers slam smallest first; the last shows the applied damage", () => {
  const damage = computeDamage({ raw: 7, strRating: 2, critical: true, targetPhase: "recovery" });
  const mults = damageMultipliers(damage, "recovery");
  assert.deepEqual(mults.map((m) => `${m.key}${m.value}`), ["str1.2", "phase2", "crit2"]);
  assert.equal(mults[1].label, "Recovery");
  const plan = damagePlan({ amount: damage.applied, raw: 7, multipliers: mults, before: { stability: 3, core: 10 }, after: { stability: 0, core: 9 } });
  assert.deepEqual(plan.steps.map((s) => s.shown), [8, 16, damage.applied]);
  for (let i = 1; i < plan.steps.length; i += 1) assert.ok(plan.steps[i].at > plan.steps[i - 1].at);
  assert.ok(plan.steps[0].at > plan.countMs, "a short pause after the dice total");
  assert.ok(plan.marksAt > plan.steps[2].at, "damage is applied after the last slam");
});

test("×1 multipliers are skipped and a plain hit has no slams", () => {
  const damage = computeDamage({ raw: 9, strRating: 1, critical: false, targetPhase: "decision" });
  assert.deepEqual(damageMultipliers(damage, "decision"), []);
  const plain = damagePlan({ amount: 9, raw: 9, multipliers: [], before: { stability: 3, core: 10 }, after: { stability: 0, core: 10 } });
  const old = damagePlan({ amount: 9, before: { stability: 3, core: 10 }, after: { stability: 0, core: 10 } });
  assert.equal(plain.steps.length, 0);
  assert.equal(plain.marksAt, old.marksAt);
});

test("tiers and earthquakes escalate; past a million is its own tier", () => {
  assert.deepEqual([5, 500, 5000, 500000, 5000000].map(damageTier), ["small", "big", "huge", "mythic", "cosmic"]);
  const q = [5, 500, 5000, 500000, 5000000].map(quakeSize);
  for (let i = 1; i < q.length; i += 1) assert.ok(q[i] > q[i - 1], q.join(", "));
});

test("marks break Stability first (from the end), then Core", () => {
  const plan = damagePlan({ amount: 12, before: { stability: 3, core: 10 }, after: { stability: 0, core: 8 } });
  assert.deepEqual(plan.marks.map((m) => `${m.type}${m.index}`), ["S2", "S1", "S0", "C9", "C8"]);
  assert.equal(plan.down, false);
});

test("a knockout is flagged and the show runs longer", () => {
  const ko = damagePlan({ amount: 40, before: { stability: 0, core: 2 }, after: { stability: 0, core: 0 } });
  const hit = damagePlan({ amount: 40, before: { stability: 0, core: 3 }, after: { stability: 0, core: 1 } });
  assert.equal(ko.down, true);
  assert.ok(ko.end > hit.end);
});

test("all 20 marks break inside about a second", () => {
  const plan = damagePlan({ amount: 250000, before: { stability: 10, core: 10 }, after: { stability: 0, core: 0 } });
  assert.equal(plan.marks.length, 20);
  assert.ok(plan.marksEnd - plan.marksAt <= 1400);
  assert.ok(plan.end < 5000, `show lasts ${plan.end} ms`);
});

test("bigger damage shows bigger, but always fits the screen", () => {
  const phone = 375;
  const sizes = [5, 60, 900, 25000, 480000].map((d) => damageFontSize(d, 1400));
  for (let i = 1; i < sizes.length; i += 1) assert.ok(sizes[i] > sizes[i - 1], sizes.join(", "));
  // "480,000" in a heavy font must still fit a phone.
  assert.ok(damageFontSize(480000, phone) * 7 * 0.66 <= phone * 0.9 + 0.01);
  assert.ok(damageFontSize(5, phone) >= 60);
});
