// Core affects every roll, damage included (Jason, 2026-12-06).
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDamage } from "../public/js/engine/rules.js";

test("the Core penalty comes off the damage dice before the multipliers", () => {
  const plain = computeDamage({ raw: 10, strRating: 1, critical: false, targetPhase: null });
  const hurt = computeDamage({ raw: 10, strRating: 1, critical: false, targetPhase: null, core: 3 });
  assert.equal(hurt.raw, 7);
  assert.equal(hurt.rolled, 10);
  assert.equal(hurt.core, 3);
  assert.equal(hurt.applied, Math.floor(plain.applied * 0.7));
  const crit = computeDamage({ raw: 10, strRating: 1, critical: true, targetPhase: null, core: 3 });
  assert.equal(crit.exact, 7 * crit.crit * crit.str);
});
test("damage never goes below 0 from Core", () => {
  const d = computeDamage({ raw: 2, strRating: 1, critical: false, targetPhase: null, core: 5 });
  assert.equal(d.raw, 0);
  assert.equal(d.applied, 0);
});
