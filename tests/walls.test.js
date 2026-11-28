import test from "node:test";
import assert from "node:assert/strict";
import { createBoard, hexCenter, boardSize } from "../public/js/engine/hexgrid.js";
import { planMove } from "../public/js/engine/terrain.js";
import { segmentsCross, crossings, addWall, addRoom, cutOpening, nearestWall, snapPoint, wallsOf } from "../public/js/engine/walls.js";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

// A straight wall top to bottom at map x, optionally leaving a gap.
function verticalWall(board, x) {
  const { height } = boardSize(board);
  return addWall(board, { x, y: 0 }, { x, y: height });
}

test("segments that cross (or touch) are detected", () => {
  assert.ok(segmentsCross({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 }));
  assert.equal(segmentsCross({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 }), false);
  assert.ok(segmentsCross({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 9 }), "touching counts");
});

test("a straight wall across the arena can't be crossed", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  const x = (hexCenter(board, { col: 3, row: 0 }).x + hexCenter(board, { col: 4, row: 0 }).x) / 2;
  verticalWall(board, x);
  const from = hexCenter(board, { col: 1, row: 1 });
  assert.equal(planMove(board, from, { col: 6, row: 1 }, 1), null);
  assert.ok(planMove(board, from, { col: 2, row: 2 }, 1), "the near side is still open");
});

test("a short wall is walked around", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  const a = hexCenter(board, { col: 1, row: 1 }), b = hexCenter(board, { col: 5, row: 1 });
  const midX = (a.x + b.x) / 2;
  addWall(board, { x: midX, y: a.y - 40 }, { x: midX, y: a.y + 40 });
  const plan = planMove(board, a, { col: 5, row: 1 }, 1);
  assert.ok(plan.routed);
  assert.ok(plan.length > Math.hypot(b.x - a.x, b.y - a.y) / (Math.sqrt(3) * board.radius));
  assert.equal(crossings(board, a, b).blocked, true);
});

test("doors and doorways cut into a wall: a doorway is free, a closed door costs 1.5 s", () => {
  const board = createBoard({ cols: 8, rows: 4 });
  const x = (hexCenter(board, { col: 3, row: 0 }).x + hexCenter(board, { col: 4, row: 0 }).x) / 2;
  const id = verticalWall(board, x);
  const from = hexCenter(board, { col: 2, row: 1 });
  const doorAt = { x, y: hexCenter(board, { col: 3, row: 1 }).y };
  assert.ok(cutOpening(board, id, doorAt, "door", board.radius * 1.3));
  assert.deepEqual(wallsOf(board).map((w) => w.type).sort(), ["door", "wall", "wall"]);
  const plan = planMove(board, from, { col: 5, row: 1 }, 1, { doorHexes: 1 });
  assert.ok(plan, "through the door");
  assert.equal(plan.doors, 1);
  assert.equal(plan.extra, 1);
  // Clicking the door again with the doorway tool turns it into a doorway.
  const door = nearestWall(board, doorAt, 5).wall;
  assert.ok(cutOpening(board, door.id, doorAt, "open", board.radius * 1.3));
  const free = planMove(board, from, { col: 5, row: 1 }, 1, { doorHexes: 1 });
  assert.equal(free.extra, 0);
  assert.equal(free.doors, 0);
});

test("a house in the middle: four connected straight walls, closed until it gets a door", () => {
  const board = createBoard({ cols: 12, rows: 6 });
  const tl = hexCenter(board, { col: 4, row: 1 }), br = hexCenter(board, { col: 7, row: 4 });
  // Walls between hex centres, so the box encloses the hexes inside it.
  const a = { x: tl.x - 20, y: tl.y - 20 }, b = { x: br.x + 20, y: br.y + 20 };
  assert.equal(addRoom(board, a, b), 4);
  const outside = hexCenter(board, { col: 1, row: 1 });
  assert.equal(planMove(board, outside, { col: 5, row: 2 }, 1), null, "walled in");
  assert.ok(planMove(board, outside, { col: 10, row: 5 }, 1), "the rest of the arena is open");
  const left = nearestWall(board, { x: a.x, y: (a.y + b.y) / 2 }, 5).wall;
  cutOpening(board, left.id, { x: a.x, y: (a.y + b.y) / 2 }, "door", board.radius * 1.3);
  const plan = planMove(board, outside, { col: 5, row: 2 }, 1, { doorHexes: 1 });
  assert.ok(plan, "in through the door");
  assert.equal(plan.doors, 1);
});

test("drawing snaps to nearby wall ends, then hex corners", () => {
  const board = createBoard();
  addWall(board, { x: 100, y: 100 }, { x: 200, y: 100 });
  assert.deepEqual(snapPoint(board, { x: 104, y: 97 }, { radius: 10 }), { x: 100, y: 100 });
  assert.deepEqual(snapPoint(board, { x: 300, y: 300 }, { corners: [{ x: 305, y: 302 }], radius: 10 }), { x: 305, y: 302 });
  assert.deepEqual(snapPoint(board, { x: 50, y: 50 }, { corners: [], radius: 10 }), { x: 50, y: 50 });
  // A point whose x/y are getters (like a browser DOMPoint) keeps them when not snapped.
  const getterPoint = Object.create({ get x() { return 70; }, get y() { return 80; } });
  assert.deepEqual(snapPoint(board, getterPoint, { corners: [], radius: 10 }), { x: 70, y: 80 });
});

test("walls block punches; moving through a door opens it; Reset closes it; setup only", () => {
  const board = createBoard();
  const combat = new Combat({ board, fighters: [makeDuelFighter({ id: "p", name: "P", team: "pc", rating: 1 }), makeDuelFighter({ id: "n", name: "N", team: "npc", rating: 1 })], rng: () => 0.5 });
  combat.place("p", { col: 2, row: 1 });
  combat.place("n", { col: 3, row: 1 });
  const canPunch = () => combat.availableActions("p").some((x) => x.id === "punch");
  assert.ok(canPunch());
  const pa = combat.unit("p").pos, pb = combat.unit("n").pos;
  const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2;
  const { height } = boardSize(board);
  const wallId = combat.drawWall({ x: mx, y: 0 }, { x: mx, y: height });
  assert.equal(canPunch(), false, "a wall blocks the punch");
  combat.cutWall(wallId, { x: mx, y: my }, "door");
  assert.equal(canPunch(), false, "a closed door blocks too");
  // Walk through the door.
  combat.place("n", { col: 6, row: 1 });
  combat.begin();
  for (let i = 0; i < 3000 && combat.state.pending?.unitId !== "p"; i += 1) {
    if (combat.state.pending?.type === "decision") combat.hold(combat.state.pending.unitId); else combat.advance(0.1);
  }
  const result = combat.choose("p", { id: "move", dest: hexCenter(board, { col: 4, row: 1 }) });
  assert.ok(result.ok, result.error);
  for (let i = 0; i < 3000 && combat.unit("p").action?.id === "move"; i += 1) {
    if (combat.state.pending?.type === "decision" && combat.state.pending.unitId !== "p") combat.hold(combat.state.pending.unitId); else combat.advance(0.1);
  }
  assert.equal(Object.keys(combat.state.openedDoors).length, 1, "the door opened");
  assert.equal(combat.drawWall({ x: 0, y: 0 }, { x: 50, y: 50 }), null, "no editing mid-fight");
  combat.reset();
  assert.deepEqual(combat.state.openedDoors, {});
  assert.ok(wallsOf(board).some((w) => w.type === "door"), "the GM's door stays, closed");
});
