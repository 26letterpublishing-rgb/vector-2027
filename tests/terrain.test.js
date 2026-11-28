import test from "node:test";
import assert from "node:assert/strict";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";
import { climbExtra, paintHeights, planMove, heightOf, neighbors, pointAlong, MAX_LEVEL } from "../public/js/engine/terrain.js";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

test("climbing: free up 1 (and down), +4 for 2, +8 for 3 with Athletics 3, 4 is a wall", () => {
  assert.equal(climbExtra(0, 1, 1), 0);
  assert.equal(climbExtra(4, 0, 1), 0);
  assert.equal(climbExtra(0, 2, 1), 4);
  assert.equal(climbExtra(1, 4, 3), 8);
  assert.equal(climbExtra(0, 3, 2), Infinity);
  assert.equal(climbExtra(0, 4, 9), Infinity);
});

test("painting raises each hex once per stroke, up to level 4, and lowers back to 0", () => {
  const board = createBoard();
  const hex = { col: 2, row: 1 };
  for (let i = 0; i < 6; i += 1) paintHeights(board, [hex, hex], +1);
  assert.equal(heightOf(board, hex), MAX_LEVEL);
  paintHeights(board, [hex], -1);
  assert.equal(heightOf(board, hex), 3);
  for (let i = 0; i < 5; i += 1) paintHeights(board, [hex], -1);
  assert.equal(heightOf(board, hex), 0);
  assert.deepEqual(board.heights, {});
});

test("neighbours are the six touching hexes", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  const c = hexCenter(board, { col: 3, row: 1 });
  for (const n of neighbors(board, { col: 3, row: 1 })) {
    const d = Math.hypot(hexCenter(board, n).x - c.x, hexCenter(board, n).y - c.y) / (Math.sqrt(3) * board.radius);
    assert.ok(Math.abs(d - 1) < 1e-6);
  }
});

test("open ground stays a straight line; a 2-level step costs +4", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  const from = hexCenter(board, { col: 0, row: 1 });
  const flat = planMove(board, from, { col: 1, row: 1 }, 1);
  assert.equal(flat.routed, false);
  assert.equal(flat.extra, 0);
  // Surround the target with a 2-level ring so every way in climbs 2.
  paintHeights(board, [{ col: 1, row: 1 }], +1); paintHeights(board, [{ col: 1, row: 1 }], +1);
  const up = planMove(board, from, { col: 1, row: 1 }, 1);
  assert.equal(up.extra, 4);
  assert.ok(Math.abs(up.total - (up.length + 4)) < 1e-9);
});

test("a wall is walked around; an unreachable hex returns null", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  // A 4-high wall down column 3 except the bottom row.
  for (let r = 0; r < 3; r += 1) for (let i = 0; i < 4; i += 1) paintHeights(board, [{ col: 3, row: r }], +1);
  const from = hexCenter(board, { col: 1, row: 1 });
  const plan = planMove(board, from, { col: 5, row: 1 }, 1);
  assert.ok(plan.routed, "goes around");
  assert.equal(plan.extra, 0);
  assert.ok(plan.points.length > 2);
  // Seal the gap: now there is no way through.
  for (let i = 0; i < 4; i += 1) paintHeights(board, [{ col: 3, row: 3 }], +1);
  assert.equal(planMove(board, from, { col: 5, row: 1 }, 1), null);
  // A 3-level step needs Athletics 3.
  const b2 = createBoard({ cols: 8, rows: 4 });
  for (const c of [0, 1, 2, 3, 4, 5, 6, 7]) for (const r of [0, 1, 2, 3]) if (c >= 4) for (let i = 0; i < 3; i += 1) paintHeights(b2, [{ col: c, row: r }], +1);
  const start = hexCenter(b2, { col: 3, row: 1 });
  assert.equal(planMove(b2, start, { col: 4, row: 1 }, 2), null);
  assert.equal(planMove(b2, start, { col: 4, row: 1 }, 3).extra, 8);
});

test("movement along a route ends at the destination", () => {
  const path = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
  const end = pointAlong(path, [0, 0], 1, 55);
  assert.deepEqual([end.x, end.y], [10, 10]);
  const mid = pointAlong(path, [0, 0], 0.5, 55);
  assert.deepEqual([mid.x, mid.y], [10, 0]);
});

test("punches only reach within 1 level", () => {
  const board = createBoard();
  const combat = new Combat({ board, fighters: [makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 }), makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 })] });
  combat.place("a", { col: 2, row: 1 });
  combat.place("b", { col: 3, row: 1 });
  const canPunch = () => combat.availableActions("a").some((x) => x.id === "punch");
  assert.ok(canPunch());
  combat.paintTerrain([{ col: 3, row: 1 }], +1);
  assert.ok(canPunch(), "1 level apart is fine");
  combat.paintTerrain([{ col: 3, row: 1 }], +1);
  assert.equal(canPunch(), false, "2 levels apart is out of reach");
  assert.equal(combat.state.arena.heights["3,1"], 2);
  assert.ok(combat.flattenTerrain());
  assert.ok(canPunch());
});
