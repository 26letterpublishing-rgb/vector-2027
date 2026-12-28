import test from "node:test";
import assert from "node:assert/strict";
import { PREDICTIONS, ANSWERS, ROUNDS, drawLines } from "../public/js/ui/predictable.js";

test("completely predictable: enough lines for every round, none twice", () => {
  assert.equal(PREDICTIONS.length, 7); assert.equal(ANSWERS.length, 4);
  for (let i = 0; i < 50; i += 1) for (const list of [PREDICTIONS, ANSWERS]) assert.equal(new Set(drawLines(list, ROUNDS)).size, ROUNDS);
});
