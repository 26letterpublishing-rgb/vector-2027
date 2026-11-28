// Lost Core marks give -1 per mark on To-Hit and Dodge; 1 Exertion ignores it
// for one roll (Jason, 2026-11-28).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

function atToHit({ coreLost = 3, exertion = 2, resilience = 0 } = {}) {
  const board = createBoard({ cols: 8, rows: 4 });
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 4 });
  john.skills.Resilience = resilience;
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 });
  const c = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  c.place("john", { col: 1, row: 1 });
  c.place("op", { col: 2, row: 1 });
  c.begin();
  john.hp.core -= coreLost;
  john.exertion.current = exertion;
  // Jump straight to John's To-Hit choice.
  c.beginResolution({ attackerId: "john", targetId: "op", batchId: 1 });
  assert.equal(c.state.pending.step, "attack-exertion");
  return { c, john };
}

test("without Exertion the lost crosses cost -1 each on To-Hit", () => {
  const { c } = atToHit({ coreLost: 3 });
  c.chooseExertion(0);
  const withPenalty = c.rollPreview([4, 4]);
  assert.equal(c.state.pending.attack.negateCore, false);
  c.submitRoll([4, 4]);
  assert.equal(c.state.pending.attack.check.corePenalty, 3);
  assert.equal(c.state.pending.attack.check.total, withPenalty);
});

test("each level of Resilience cancels 1 point of the penalty, down to 0", () => {
  const two = atToHit({ coreLost: 3, resilience: 1 });
  two.c.chooseExertion(0);
  two.c.submitRoll([4, 4]);
  assert.equal(two.c.state.pending.attack.check.corePenalty, 2);
  const none = atToHit({ coreLost: 2, resilience: 5 });
  none.c.chooseExertion(0);
  none.c.submitRoll([4, 4]);
  assert.equal(none.c.state.pending.attack.check.corePenalty, 0);
});

test("1 Exertion ignores the penalty for that roll", () => {
  const { c, john } = atToHit({ coreLost: 3, exertion: 2 });
  c.chooseExertion(0, { negateCore: true });
  assert.equal(john.exertion.current, 1);
  c.submitRoll([4, 4]);
  assert.equal(c.state.pending.attack.check.corePenalty, 0);
});

test("ignoring the penalty and a Boost share the Exertion pool", () => {
  const { c, john } = atToHit({ coreLost: 2, exertion: 2 });
  c.chooseExertion(5, { negateCore: true }); // wants 5 d12s but only 1 point is left after negating
  assert.equal(c.state.pending.attack.negateCore, true);
  assert.equal(c.state.pending.attack.exertion, 1);
  assert.equal(john.exertion.current, 0);
});

test("no Exertion left: the penalty stays", () => {
  const { c } = atToHit({ coreLost: 2, exertion: 0 });
  c.chooseExertion(0, { negateCore: true });
  assert.equal(c.state.pending.attack.negateCore, false);
});

test("no lost crosses: nothing to negate, no Exertion spent", () => {
  const { c, john } = atToHit({ coreLost: 0, exertion: 2 });
  c.chooseExertion(0, { negateCore: true });
  assert.equal(john.exertion.current, 2);
  assert.equal(c.state.pending.attack.negateCore, false);
});
