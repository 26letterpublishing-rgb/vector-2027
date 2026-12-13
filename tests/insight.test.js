import { test } from "node:test";
import assert from "node:assert/strict";
import { insightTier } from "../public/js/engine/insight.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";

const withInt = (rating, visible = true) => ({ insightUnlocked: 9, attributes: { INT: { dice: dicePoolForRating(rating), visible } } });

test("INT 3 to 11 each reach a layer; INT 2 does nothing, nor anything past 11", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16].map((r) => insightTier(withInt(r))), [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9]);
});

test("hidden INT shows values and plain effects only", () => {
  assert.equal(insightTier(withInt(8, false)), 0);
});
