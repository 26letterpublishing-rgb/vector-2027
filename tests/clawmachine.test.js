import test from "node:test";
import assert from "node:assert/strict";
import { CLAW, clawGrip, clawHolds, clawBalls } from "../public/js/engine/clawmachine.js";

test("the claw: 3 tries, 25%, up or down 5 or 10 points by aim", () => {
  assert.equal(CLAW.tries, 3);
  assert.deepEqual([0, 0.4, 0.7, 1, 3].map((d) => clawGrip(d).chance), [0.35, 0.3, 0.25, 0.2, 0.15]);
  assert.equal(clawHolds(0.7, () => 0.249), true);
  assert.equal(clawHolds(0.7, () => 0.25), false);
});
test("the claw machine holds every Ability of the pool", () => {
  assert.deepEqual(clawBalls([{ id: "a", balls: 2 }, { id: "b", balls: 1 }]), ["a", "a", "b"]);
  const big = clawBalls([{ id: "a", balls: 200 }, { id: "b", balls: 1 }]);
  assert.ok(big.length <= 66 && big.includes("b"));
});
