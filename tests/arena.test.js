import test from "node:test";
import assert from "node:assert/strict";
import { createBoard, clampArena, arenaLabel, ARENA_PRESETS, inBoard } from "../public/js/engine/hexgrid.js";
import { startingHexes, buildEncounter } from "../public/js/engine/npcs.js";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

test("arena sizes are clamped; Small is the minimum", () => {
  assert.deepEqual(clampArena({ cols: 2, rows: 1 }), { cols: 8, rows: 4 });
  assert.deepEqual(clampArena({ cols: 99, rows: 99 }), { cols: 64, rows: 32 });
  assert.deepEqual(clampArena({ cols: 64, rows: 32 }), { cols: 64, rows: 32 });
  assert.deepEqual(clampArena({ cols: 13.4, rows: 7 }), { cols: 13, rows: 7 });
  assert.equal(arenaLabel({ cols: 16, rows: 8 }), "Large · 16 × 8");
  assert.equal(arenaLabel({ cols: 10, rows: 5 }), "Custom · 10 × 5");
  assert.equal(ARENA_PRESETS[0].cols, 8);
});

test("6 PCs and 6 NPCs all start on the board, PCs left and NPCs right", () => {
  for (const preset of ARENA_PRESETS) {
    const board = createBoard(preset);
    const fighters = [
      ...Array.from({ length: 6 }, (_, i) => ({ id: `pc${i}`, team: "pc" })),
      ...Array.from({ length: 6 }, (_, i) => ({ id: `npc${i}`, team: "npc" })),
    ];
    const hexes = startingHexes(fighters, board);
    for (const f of fighters) assert.ok(inBoard(board, hexes[f.id]), `${f.id} on the ${preset.label} board`);
    const pcCols = fighters.filter((f) => f.team === "pc").map((f) => hexes[f.id].col);
    const npcCols = fighters.filter((f) => f.team === "npc").map((f) => hexes[f.id].col);
    assert.ok(Math.max(...pcCols) < Math.min(...npcCols));
  }
});

test("an encounter carries its arena; the engine can resize it during setup only", () => {
  assert.deepEqual(buildEncounter({ pcs: [], npcs: [], arena: { cols: 16, rows: 8 } }).arena, { cols: 16, rows: 8 });
  assert.deepEqual(buildEncounter({ pcs: [], npcs: [] }).arena, { cols: 8, rows: 4 });
  const board = createBoard();
  const combat = new Combat({ board, fighters: [makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 }), makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 })] });
  assert.deepEqual([combat.state.arena.cols, combat.state.arena.rows], [8, 4]);
  combat.place("a", { col: 0, row: 0 });
  assert.equal(combat.place("b", { col: 20, row: 9 }), false); // off the small board
  assert.ok(combat.setArena({ cols: 24, rows: 12 }));
  assert.deepEqual([combat.state.arena.cols, combat.state.arena.rows], [24, 12]);
  assert.equal(board.cols, 24);
  assert.equal(combat.unit("a").pos, null);
  assert.ok(combat.place("b", { col: 20, row: 9 }));
});
