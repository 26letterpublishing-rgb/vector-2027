// Fighters joining or leaving a running fight (Jason, 2026-11-30).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

function fight() {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 2 });
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 2 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.5, carryOver: true });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 5, row: 1 });
  combat.begin();
  for (let t = 0; t < 3; t += 0.05) combat.advance(0.05);
  return combat;
}

test("a fighter joins mid-fight on a hex, with an empty Decision meter, and the fight keeps going", () => {
  const combat = fight();
  const grunt = makeDuelFighter({ id: "grunt", name: "Grunt", team: "npc", rating: 1 });
  assert.equal(combat.join(grunt, { col: 99, row: 99 }).ok, false, "off the map");
  const r = combat.join(grunt, { col: 6, row: 3 });
  assert.equal(r.ok, true);
  const u = combat.unit("grunt");
  assert.ok(u.pos);
  assert.equal(u.atb, 0);
  assert.equal(combat.join(grunt, { col: 6, row: 3 }).ok, false, "not twice");
  for (let t = 0; t < 30; t += 0.05) { combat.advance(0.05); if (combat.state.pending?.type === "decision") break; }
  assert.equal(combat.state.status, "running");
});

test("leaving takes a fighter out of the fight; if a side is gone, the other side wins; they can come back", () => {
  const combat = fight();
  assert.equal(combat.leave("op").ok, true);
  const op = combat.unit("op");
  assert.equal(op.left, true);
  assert.equal(op.pos, null);
  assert.equal(combat.state.victory, "pc", "no NPCs left");
  assert.ok(!combat.state.queue.includes("op"));
  assert.equal(combat.leave("op").ok, false);
  // Back again: the fight is on again.
  assert.equal(combat.join(op.character, { col: 5, row: 2 }).ok, true);
  assert.equal(combat.unit("op").left, undefined);
  assert.equal(combat.state.victory, null);
  for (let t = 0; t < 20; t += 0.05) combat.advance(0.05);
  assert.equal(combat.state.status, "running");
});

test("before Begin Combat, leaving just removes them", () => {
  const board = createBoard({ cols: 8, rows: 5 });
  const a = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  const b = makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 });
  const c = new Combat({ board, fighters: [a, b] });
  assert.equal(c.leave("b").ok, true);
  assert.equal(c.state.units.length, 1);
});

test("physical dice in a fight: one typed number unless the faces matter", () => {
  const board = createBoard({ cols: 8, rows: 5 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 2 });
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.5 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.begin();
  for (let t = 0; t < 30 && combat.state.pending?.unitId !== "john"; t += 0.05) combat.advance(0.05);
  assert.equal(combat.choose("john", { id: "punch" }).ok, true);
  for (let t = 0; t < 30 && combat.state.pending?.type !== "resolution"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "op") combat.choose("op", { id: "hold" });
    combat.advance(0.05);
  }
  const p = combat.state.pending;
  combat.chooseExertion(false);
  assert.equal(p.step, "attack-roll");
  assert.equal(combat.rollNeedsDice(), false, "a plain Punch: the total is enough");
  assert.equal(combat.submitTotal(30), true);
  assert.equal(p.attack.check.total, 30);
  assert.equal(p.attack.check.typed, true);
  // Players work out Explosions and Fusions; Shrapnel asks how many dice exploded.
  john.abilities = [{ id: "explode:DEX", name: "DEX Dice Explosions!" }, { id: "shrapnel", name: "Shrapnel" }];
  assert.equal(combat.state.pending?.type, "resolution");
  assert.equal(combat.rollNeedsDice({ roller: "john", owners: ["DEX"] }), false);
  combat.state.pending.step = "attack-roll";
  assert.deepEqual(combat.rollExtras({ roller: "john", owners: ["DEX"] }).map((e) => e.key), ["exploded"]);
});
