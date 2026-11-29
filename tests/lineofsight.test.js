// Line of sight (Jason, 2026-11-28): "Hexes that are 2 or more higher than
// the shooter act as walls. Walls also block line of sight."
import test from "node:test";
import assert from "node:assert/strict";
import { createBoard, hexCenter, boardSize } from "../public/js/engine/hexgrid.js";
import { paintHeights, lineOfSight } from "../public/js/engine/terrain.js";
import { addWall } from "../public/js/engine/walls.js";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { placeOrder, deliverDue, wearItem } from "../public/js/engine/shop.js";

const raise = (board, hex, levels) => { for (let i = 0; i < levels; i += 1) paintHeights(board, [hex], +1); };
const at = (board, col, row) => hexCenter(board, { col, row });

test("a hex 2+ levels above the shooter, between them and the target, blocks sight", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  const from = at(board, 1, 1), to = at(board, 5, 1);
  assert.equal(lineOfSight(board, from, to).clear, true, "open ground");
  raise(board, { col: 3, row: 1 }, 1);
  assert.equal(lineOfSight(board, from, to).clear, true, "1 level higher: still visible");
  raise(board, { col: 3, row: 1 }, 1);
  const blocked = lineOfSight(board, from, to);
  assert.equal(blocked.clear, false, "2 levels higher: blocked");
  assert.equal(blocked.reason, "height");
  assert.deepEqual(blocked.hex, { col: 3, row: 1 });
});

test("height is measured from the shooter: high ground sees over it", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  raise(board, { col: 3, row: 1 }, 2);
  raise(board, { col: 1, row: 1 }, 1); // the shooter stands 1 level up
  assert.equal(lineOfSight(board, at(board, 1, 1), at(board, 5, 1)).clear, true, "2 is only 1 above the shooter");
  // Looking back from the low side, the same hill blocks.
  assert.equal(lineOfSight(board, at(board, 5, 1), at(board, 1, 1)).clear, false);
});

test("the shooter's and the target's own hexes never block", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  raise(board, { col: 5, row: 1 }, 4); // the target is up on a tower
  assert.equal(lineOfSight(board, at(board, 1, 1), at(board, 5, 1)).clear, true);
});

test("walls block line of sight", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  const { height } = boardSize(board);
  const x = (at(board, 2, 1).x + at(board, 3, 1).x) / 2;
  addWall(board, { x, y: 0 }, { x, y: height });
  const r = lineOfSight(board, at(board, 1, 1), at(board, 5, 1));
  assert.equal(r.clear, false);
  assert.equal(r.reason, "wall");
});

test("high ground: +1 To-Hit per level above a lower target, guns and punches; none when lower or level", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  raise(board, { col: 1, row: 1 }, 3); // John stands 3 levels up
  raise(board, { col: 2, row: 1 }, 2); // OP's hex, adjacent, 2 up
  raise(board, { col: 5, row: 1 }, 1); // Jane 1 up
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 1 });
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  const jane = makeDuelFighter({ id: "jane", name: "Jane", team: "pc", rating: 1 });
  const combat = new Combat({ board, fighters: [john, op, jane], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.place("jane", { col: 5, row: 1 });
  const J = combat.unit("john"), O = combat.unit("op"), N = combat.unit("jane");
  assert.equal(combat.heightAdvantage(J, N), 2, "3 vs 1");
  assert.equal(combat.heightAdvantage(J, O), 1, "3 vs 2");
  assert.equal(combat.heightAdvantage(N, J), 0, "lower: no bonus (and no penalty)");
  // Punch from 1 level up: Punch +2, high ground +1.
  assert.equal(combat.punchProfile(john, 1).modifier, 2 + 1);
  assert.equal(combat.punchProfile(john, 1).mods.HIGH, 1);
  assert.equal(combat.punchProfile(john, 0).modifier, 2);
});

test("high ground adds to a gun's To-Hit, but not to the Bearkiller's fixed close range", async () => {
  const { WEAPONS } = await import("../public/js/engine/config.js");
  const c = new Combat({ board: createBoard({ cols: 8, rows: 4 }), fighters: [makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 })], rng: () => 0.25 });
  const ch = c.unit("a").character;
  // M2911 ±0, two hands +3, adjacent (no range penalty, point blank +2), high ground +2.
  assert.equal(c.gunProfile(ch, WEAPONS.m2911, { distance: 1, twoHanded: true, high: 2 }).modifier, 0 + 3 + 2 + 2);
  assert.equal(c.gunProfile(ch, WEAPONS.m2911, { distance: 1, twoHanded: true, high: 2 }).mods.HIGH, 2);
  assert.equal(c.gunProfile(ch, WEAPONS.m2911, { distance: 1, twoHanded: true, high: 0 }).mods.HIGH, undefined);
  assert.equal(c.gunProfile(ch, WEAPONS.bearkiller, { distance: 2, high: 3 }).modifier, -1, "fixed −1 at 2 away");
});

test("in a fight: a target behind high ground can't be shot, and the reason is given", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  raise(board, { col: 3, row: 1 }, 2);
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 1 });
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  john.karma = 1000;
  placeOrder(john, [{ id: "m2911", qty: 1 }], 0);
  deliverDue(john, 1e12);
  wearItem(john, "hip-left", john.items[0].uid);
  const combat = new Combat({ board, fighters: [john, op], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 5, row: 1 });
  combat.begin();
  const fire = combat.availableActions("john").find((a) => a.id === "fire");
  assert.equal(fire.enabled, false);
  assert.equal(fire.note, "no line of sight");
  assert.deepEqual(fire.unseen, [{ id: "op", reason: "height" }]);
});
