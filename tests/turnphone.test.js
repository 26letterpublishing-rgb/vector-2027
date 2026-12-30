import test from "node:test";
import assert from "node:assert/strict";
import { goneWatcher } from "../public/js/ui/turnphone.js";
const run = (over, n, showing) => { let gone = false; for (let i = 0; i < n; i++) gone = over(showing) || gone; return gone; };
test("the sideways-phone graphic goes away after more than 30 seconds in one go", () => {
  const over = goneWatcher();
  assert.equal(run(over, 30, true), false);
  assert.equal(over(true), true);
});
test("turning the phone upright starts the 30 seconds over", () => {
  const over = goneWatcher();
  assert.equal(run(over, 29, true), false);
  over(false);
  assert.equal(run(over, 30, true), false);
});
