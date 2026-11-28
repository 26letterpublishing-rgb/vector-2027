// Explore Features: John Doe, Jane Doe and OP Johnson in a free-for-all.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

function threeWay({ freeForAll = true } = {}) {
  const board = createBoard({ cols: 8, rows: 4 });
  const fighters = [
    makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 1 }),
    makeDuelFighter({ id: "jane", name: "Jane Doe", team: "pc", rating: 1 }),
    makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 1 }),
  ];
  const combat = new Combat({ board, fighters, rng: () => 0.25, freeForAll });
  combat.place("john", { col: 1, row: 1 });
  combat.place("jane", { col: 2, row: 1 });
  combat.place("op", { col: 1, row: 2 });
  combat.begin();
  return combat;
}

test("free-for-all: a PC can punch the other PC", () => {
  const c = threeWay();
  const punch = c.availableActions("john").find((a) => a.id === "punch");
  assert.ok(punch.targets.includes("jane"));
  assert.ok(punch.targets.includes("op"));
  assert.equal(c.isEnemy(c.unit("john"), c.unit("jane")), true);
});

test("teams: allies are listed after enemies, so the default target is an enemy", () => {
  const c = threeWay({ freeForAll: false });
  const punch = c.availableActions("john").find((a) => a.id === "punch");
  assert.equal(punch.targets[0], "op");
  assert.ok(punch.targets.includes("jane"));
});

test("free-for-all: the fight goes on while two stand, then the survivor wins", () => {
  const c = threeWay();
  let victory = null;
  c.on((e) => { if (e.type === "victory") victory = e.side; });
  c.defeat(c.unit("op"));
  assert.equal(c.state.victory, null, "John and Jane are both PCs, but it's every fighter for themselves");
  c.defeat(c.unit("john"));
  assert.equal(victory, "jane");
});

test("teams: the PCs win together once OP is down", () => {
  const c = threeWay({ freeForAll: false });
  c.defeat(c.unit("op"));
  assert.equal(c.state.victory, "pc");
});

test("free-for-all: PCs still get a Command Window", () => {
  const c = threeWay();
  for (let i = 0; i < 400 && c.state.pending?.type !== "decision"; i += 1) c.advance(0.05);
  const p = c.state.pending;
  assert.equal(p.type, "decision");
  if (c.unit(p.unitId).character.team === "pc") assert.ok(p.commandTotal > 0);
  else assert.equal(p.commandTotal, null);
});
