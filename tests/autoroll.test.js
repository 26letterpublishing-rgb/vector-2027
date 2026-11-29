// Auto-roll (Jason, 2026-11-29): a roll window is skipped only when there is
// nothing to choose in it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rollWindowHasChoice } from "../public/js/ui/autoroll.js";

test("Exertion to spend, a power-up or the Showstopper slider keep the window", () => {
  const none = { exertion: { current: 0, max: 0 } };
  const some = { exertion: { current: 2, max: 3 } };
  assert.equal(rollWindowHasChoice("tohit", none), false);
  assert.equal(rollWindowHasChoice("tohit", some), true, "Exertion to spend");
  assert.equal(rollWindowHasChoice("defense", none), false);
  assert.equal(rollWindowHasChoice("defense", none, { showstopper: true }), true, "the GM's slider");
  assert.equal(rollWindowHasChoice("damage", some), false, "damage: Exertion only matters with a power-up");
  assert.equal(rollWindowHasChoice("damage", some, { power: true }), true);
  assert.equal(rollWindowHasChoice("damage", none, { power: true }), false, "nothing left to spend");
});
