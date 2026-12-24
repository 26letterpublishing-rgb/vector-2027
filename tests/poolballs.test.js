// Pool balls: 10 Milestone awards without any after one is chosen (Jason, 2026-12-24; engine/poolballs.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyMilestoneChoice } from "../public/js/net/lobby.js";
import { lottery } from "../public/js/engine/abilities.js";
import { POOL_BALLS, isPoolBall } from "../public/js/engine/poolballs.js";
import { applyClawPrize } from "../public/js/engine/clawprize.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

const hero = () => {
  const c = Object.assign(makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), { abilities: ["STR", "DEX", "INT", "WIL"].map((a) => ({ id: `explode:${a}` })), network: { vectorScore: 150 } });
  c.attributes.NUL = { dice: [12, 12, 12, 12], visible: true };
  c.attributes.PER = { ...c.attributes.PER, dice: [10, 10, 10, 10] };
  return c;
};
// (the first three: the rest have their own tests in poolfight.test.js)
const FIRST = ["the-one", "magic-8-ball", "existential-6-ball"];
const pools = (c) => lottery(c).filter((e) => FIRST.includes(e.id) && isPoolBall(e.id)).map((e) => e.id).sort();
const award = (c, n, pick, options = ["the-one", "magic-8-ball", "sprint"], extra = {}) => { c.pendingMilestones = [{ n, options }]; const r = applyMilestoneChoice(c, { n, pick, ...extra }); assert.equal(r.ok, true, r.error); };

test("one chosen: the rest are gone for the next 10 awards, then back", () => {
  const c = hero();
  assert.equal(pools(c).length, 3);
  assert.equal(POOL_BALLS.size, 17);
  award(c, 1, "the-one");
  for (let n = 2; n <= 11; n += 1) { assert.deepEqual(pools(c), [], `award ${n}`); award(c, n, "xp", ["sprint"]); }
  assert.deepEqual(pools(c), ["existential-6-ball", "magic-8-ball"]);
  assert.equal(c.poolWait, undefined);
});

test("a locked pool ball goes too, passing on one starts nothing, and neither does the claw machine", () => {
  const c = hero(); c.abilities.push({ id: "lock-on" });
  award(c, 1, "xp", undefined, { locks: [1] });
  assert.equal(c.lockedAbilities[1], "magic-8-ball");
  assert.equal(pools(c).length, 3);
  award(c, 2, "the-one", undefined, { locks: [1, 2] });
  assert.deepEqual(c.lockedAbilities, { 2: "sprint" });
  const d = hero();
  assert.ok(applyClawPrize(d, "the-one"));
  assert.equal(pools(d).length, 2);
});
