import test from "node:test";
import assert from "node:assert/strict";
import { CLAW, clawGrip, clawHolds, clawBalls } from "../public/js/engine/clawmachine.js";

test("the claw: 3 tries, 25%, up or down 5 or 10 points by aim; 10 less on the first try, 10 more on the second, 35 more on the last", () => {
  assert.equal(CLAW.tries, 3);
  const at = (n) => [0, 0.4, 0.7, 1, 3].map((d) => clawGrip(d, n).chance);
  assert.deepEqual(at(1), [0.25, 0.2, 0.15, 0.1, 0.05]);
  assert.deepEqual(at(2), [0.45, 0.4, 0.35, 0.3, 0.25]);
  assert.deepEqual(at(3), [0.7, 0.65, 0.6, 0.55, 0.5]);
  assert.equal(clawHolds(0.7, 1, false, () => 0.149), true);
  assert.equal(clawHolds(0.7, 1, false, () => 0.15), false);
  assert.equal(clawHolds(3, 1, true, () => 0), false);
  assert.deepEqual([1, 2, 3].map((n) => clawGrip(0.7, n, true).chance), [0.1, 0.3, 0.55]); // time ran out: 5 less
  assert.equal(clawGrip(3, 1, true).chance, 0);
});
test("the claw machine holds every Ability of the pool", () => {
  assert.deepEqual(clawBalls([{ id: "a", balls: 2 }, { id: "b", balls: 1 }]), ["a", "a", "b"]);
  const big = clawBalls([{ id: "a", balls: 200 }, { id: "b", balls: 1 }]);
  assert.ok(big.length <= 66 && big.includes("b"));
});
