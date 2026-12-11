// Encounter files (Jason, 2026-12-11): export an NPC-only setup, load it later with the party.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard, hexCenter, hexAt } from "../public/js/engine/hexgrid.js";
import { exportEncounter, parseEncounterFile, mergeStartHexes, encounterFileName, encounterSummary } from "../public/js/engine/encounterfile.js";
import { buildEncounter } from "../public/js/engine/npcs.js";

function npcSetup() {
  const board = createBoard({ cols: 12, rows: 6 });
  const a = makeDuelFighter({ id: "npc-a-1", name: "Thug 1", team: "npc", rating: 2 });
  const b = makeDuelFighter({ id: "npc-a-2", name: "Thug 2", team: "npc", rating: 2 });
  const combat = new Combat({ board, fighters: [a, b], rng: () => 0.25, freeForAll: false });
  combat.place("npc-a-1", { col: 9, row: 2 });
  combat.place("npc-a-2", { col: 10, row: 4 });
  combat.paintTerrain([{ col: 5, row: 1 }, { col: 5, row: 2 }], 1);
  combat.paintTerrain([{ col: 5, row: 1 }], 1);
  combat.drawWall(hexCenter(board, { col: 3, row: 0 }), hexCenter(board, { col: 3, row: 3 }));
  combat.placeMapObject("crate", { col: 6, row: 3 });
  combat.placeMapObject("car", { col: 7, row: 0 });
  combat.placeMech({ col: 1, row: 1 }, { color: "Red" });
  return combat;
}

test("an exported encounter reads back with everything in it", () => {
  const file = exportEncounter(npcSetup(), { name: "Dock <ambush>", floor: "plain" });
  assert.equal(file.npcs.length, 2);
  assert.equal(file.mode, "teams");
  const r = parseEncounterFile(JSON.stringify(file));
  assert.ok(r.ok, r.error);
  const e = r.encounter;
  assert.equal(e.name, "Dock ambush");
  assert.deepEqual(e.arena, { cols: 12, rows: 6 });
  assert.deepEqual(e.heights, { "5,1": 2, "5,2": 1 });
  assert.equal(e.walls.length, 1);
  assert.deepEqual(e.objects.map((o) => o.type).sort(), ["car", "crate"]);
  assert.deepEqual(e.mechs, [{ type: "titan-mk1", color: "Red", hex: { col: 1, row: 1 } }]);
  assert.deepEqual(e.npcs.map((n) => [n.character.name, n.character.team, n.hex]), [["Thug 1", "npc", { col: 9, row: 2 }], ["Thug 2", "npc", { col: 10, row: 4 }]]);
  assert.match(encounterSummary(e), /2 NPCs · 12 × 6 · 2 raised hexes · 1 wall · 2 objects · 1 Mech/);
  assert.equal(encounterFileName("Dock ambush"), "Dock ambush (Vector encounter).json");
});

test("bad files are refused", () => {
  assert.equal(parseEncounterFile("nope").ok, false);
  assert.equal(parseEncounterFile(JSON.stringify({ kind: "vector-character" })).ok, false);
  assert.equal(parseEncounterFile(JSON.stringify({ kind: "vector-encounter", version: 1, npcs: [] })).ok, false);
});

test("loading it with the party: NPCs keep their hexes, the map comes back, PCs avoid taken hexes", () => {
  const { encounter } = parseEncounterFile(JSON.stringify(exportEncounter(npcSetup(), { name: "Dock" })));
  const pc = makeDuelFighter({ id: "pc1", name: "Mara", team: "pc", rating: 1 });
  const built = buildEncounter({ pcs: [{ character: pc, playerId: "p1" }], npcs: [], mode: "teams", arena: { cols: 8, rows: 4 }, loaded: encounter });
  assert.deepEqual(built.arena, { cols: 12, rows: 6 });
  assert.equal(built.fighters.length, 3);
  assert.equal(built.layout.hexes["npc-file-1"].col, 9);

  const board = createBoard(built.arena);
  const combat = new Combat({ board, fighters: built.fighters, rng: () => 0.25 });
  assert.ok(combat.applyLayout(built.layout));
  assert.equal(board.heights["5,1"], 2);
  assert.equal(board.walls.length, 1);
  assert.equal(combat.state.objects.length, 2);
  assert.equal(combat.state.mechs.length, 1);
  assert.ok(board.objectHeights["6,3"] >= 1);

  // The PC's usual hex (1,1 here) has the Mech on it: they move to the nearest free hex.
  const hexes = mergeStartHexes({ pc1: { col: 1, row: 1 }, "npc-file-1": { col: 10, row: 0 } }, built.layout, board, ["pc1"], combat.state.objects.flatMap((o) => (o.roof ? [o.hex, o.roof] : [o.hex])));
  assert.deepEqual(hexes["npc-file-1"], { col: 9, row: 2 });
  assert.notDeepEqual(hexes.pc1, { col: 1, row: 1 });
  for (const [id, h] of Object.entries(hexes)) assert.ok(combat.place(id, h) !== false, id);
  assert.deepEqual(hexAt(board, combat.unit("npc-file-2").pos), { col: 10, row: 4 });
});
