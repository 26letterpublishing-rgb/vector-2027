import { test } from "node:test";
import assert from "node:assert/strict";
import { insightTier } from "../public/js/engine/insight.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";

const withInt = (rating, visible = true) => ({ attributes: { INT: { dice: dicePoolForRating(rating), visible } } });

test("INT 2, 3 and 4 reveal most; 6 and 8 the technical layers", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 12].map((r) => insightTier(withInt(r))), [0, 1, 2, 3, 3, 4, 4, 5, 5]);
});

test("hidden INT shows values and plain effects only", () => {
  assert.equal(insightTier(withInt(8, false)), 0);
});
