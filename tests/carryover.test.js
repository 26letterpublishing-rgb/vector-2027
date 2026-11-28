import test from "node:test";
import assert from "node:assert/strict";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

function hurt(character) {
  character.hp = { stability: 3, core: 7 };
  character.exertion.current = 0;
}

function fight(carryOver) {
  const pc = makeDuelFighter({ id: "p", name: "P", team: "pc", rating: 4 });
  hurt(pc);
  const combat = new Combat({ board: createBoard(), fighters: [pc, makeDuelFighter({ id: "n", name: "N", team: "npc", rating: 1 })], carryOver });
  combat.place("p", { col: 1, row: 1 });
  combat.place("n", { col: 6, row: 1 });
  return combat;
}

test("encounters carry HP and Exertion over; the Explore duel starts fresh", () => {
  const encounter = fight(true);
  encounter.begin();
  assert.deepEqual(encounter.unit("p").character.hp, { stability: 3, core: 7 });
  assert.equal(encounter.unit("p").character.exertion.current, 0);
  const duel = fight(false);
  duel.begin();
  assert.equal(duel.unit("p").character.hp.core, 10);
  assert.ok(duel.unit("p").character.exertion.current > 0);
});

test("Reset Combat (a rematch) puts back what the fight started with", () => {
  const combat = fight(true);
  combat.begin();
  const c = combat.unit("p").character;
  c.hp.core = 2;
  combat.reset();
  assert.deepEqual(combat.unit("p").character.hp, { stability: 3, core: 7 });
});

test("a character already down from an earlier fight starts the fight defeated", () => {
  const pc = makeDuelFighter({ id: "p", name: "P", team: "pc", rating: 1 });
  pc.hp = { stability: 0, core: 0 };
  const combat = new Combat({ board: createBoard(), fighters: [pc, makeDuelFighter({ id: "n", name: "N", team: "npc", rating: 1 })], carryOver: true });
  combat.place("p", { col: 1, row: 1 });
  combat.place("n", { col: 6, row: 1 });
  combat.begin();
  assert.equal(combat.unit("p").defeated, true);
});
