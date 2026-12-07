// Core affects every roll, damage included (Jason, 2026-12-06): "It's applied last", and on every bullet.
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDamage } from "../public/js/engine/rules.js";
import { damagePlan } from "../public/js/ui/damageshow.js";

test("the Core penalty comes off the final damage, after every multiplier", () => {
  const plain = computeDamage({ raw: 8, strRating: 1, critical: true, targetPhase: null });
  const hurt = computeDamage({ raw: 8, strRating: 1, critical: true, targetPhase: null, core: 3 });
  assert.equal(hurt.raw, 8);
  assert.equal(hurt.preCore, plain.applied);
  assert.equal(hurt.applied, plain.applied - 3);
  assert.equal(hurt.core, 3);
});
test("damage never goes below 0 from Core", () => {
  const d = computeDamage({ raw: 2, strRating: 1, critical: false, targetPhase: null, core: 5 });
  assert.equal(d.applied, 0);
});
test("the damage show builds to the damage before Core, then drops it last", () => {
  const plan = damagePlan({ amount: 13, raw: 8, multipliers: [{ key: "str", label: "Strength", value: 2 }], core: { value: 3, before: 16 },
    before: { stability: 3, core: 10 }, after: { stability: 1, core: 10 } });
  assert.equal(plan.steps.at(-1).shown, 16);
  assert.equal(plan.core.final, 13);
  assert.ok(plan.core.at >= plan.steps.at(-1).at);
  assert.ok(plan.ringAt > plan.core.at);
});
