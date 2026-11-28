import test from "node:test";
import assert from "node:assert/strict";
import { damagePlan, damageFontSize } from "../public/js/ui/damageshow.js";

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
