// The Marble (Jason, 2026-12-25; engine/marble.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { MARBLE } from "../public/js/engine/marble.js";
import { lottery } from "../public/js/engine/abilities.js";
import { makeDuelFighter, moveSpeed, travelSeconds } from "../public/js/engine/rules.js";

const who = (over = {}) => Object.assign(makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), over);
const has = [{ id: MARBLE }];

test("1 ball at Athletics 5 and a Vector Score of 80 or more", () => {
  const at = (Athletics, vectorScore, abilities = []) => lottery(who({ skills: { Athletics }, abilities, network: { vectorScore } })).filter((e) => e.id === MARBLE).map((e) => e.balls);
  assert.deepEqual(at(5, 80), [1]);
  assert.deepEqual(at(5, 79), []);
  assert.deepEqual(at(4, 200), []);
  assert.deepEqual(at(6, 200, has), [], "never twice");
});

test("+5 Move Speed, and Hydraulic Legs double it too", () => {
  const plain = moveSpeed(who()), fast = moveSpeed(who({ abilities: has }));
  assert.equal(fast, plain + 5);
  assert.ok(travelSeconds(who({ abilities: has }), 10) < travelSeconds(who(), 10));
  const legs = who({ abilities: has, cybernetics: { "hydraulic-legs": 1 } });
  assert.equal(moveSpeed(legs), fast * 2);
});
