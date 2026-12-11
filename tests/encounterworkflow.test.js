// Jason's encounter workflow (2026-12-11), step by step:
// 1 GM makes an NPC with a sword and saves it. 2 Sets up an encounter with an NPC with a gun.
// 3 Loads the sword NPC into the fight. 4 Adds a car. 5 Saves (exports) the encounter.
// 6 Starts a new encounter. 7 Puts a PC in it. 8 Loads the encounter file.
// 9 Adds a new NPC and another PC. 10 Starts the encounter.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard, hexAt } from "../public/js/engine/hexgrid.js";
import { objectHexes } from "../public/js/engine/mapobjects.js";
import { exportEncounter, parseEncounterFile, mergeStartHexes } from "../public/js/engine/encounterfile.js";
import { buildEncounter, startingHexes, validateNpc } from "../public/js/engine/npcs.js";

const swordNpc = { id: "npc-sword", name: "Blade Runner", sprite: "Laborer", color: "#f43f5e", rating: 3, skill: 2, weapon: { from: "cm", id: "katana" } };
const gunNpc = { id: "npc-gun", name: "Gunman", sprite: "Combat-Specialist", color: "#f59e0b", rating: 2, skill: 1, weapon: { from: "cm", id: "m2911" } };
const extraNpc = { id: "npc-extra", name: "Street Thug", sprite: "Laborer", color: "#22c55e", rating: 2, skill: 1, weapon: null };
const weaponsOf = (c) => (c.items || []).filter((i) => i.weapon).map((i) => i.weapon);

// What main.js does with an encounter: build the board and fight, lay the map, place everyone.
function openFight(enc) {
  const board = createBoard(enc.arena);
  const combat = new Combat({ board, fighters: enc.fighters.map((f) => JSON.parse(JSON.stringify(f))), rng: () => 0.4, freeForAll: enc.mode === "ffa", carryOver: true });
  if (enc.layout) combat.applyLayout(enc.layout);
  let hexes = startingHexes(enc.fighters, board);
  if (enc.layout) {
    const blocked = [...(combat.state.objects || []).flatMap(objectHexes), ...combat.state.mechs.map((m) => combat.mechHex(m))];
    hexes = mergeStartHexes(hexes, enc.layout, board, enc.fighters.map((f) => f.id).filter((id) => !enc.layout.hexes[id]), blocked);
  }
  for (const [id, h] of Object.entries(hexes)) combat.place(id, h);
  return { board, combat, hexes };
}

test("Jason's export/load workflow", () => {
  // 1
  assert.equal(validateNpc(swordNpc), null);
  // 2-3: an NPC-only fight with the gun NPC and the sword NPC
  const first = buildEncounter({ pcs: [], npcs: [{ template: gunNpc, count: 1 }, { template: swordNpc, count: 1 }], mode: "teams", arena: { cols: 12, rows: 6 } });
  const a = openFight(first);
  // 4: a car
  const car = a.combat.placeMapObject("car", { col: 6, row: 2 });
  assert.ok(!car.error, car.error);
  // 5: export
  const text = JSON.stringify(exportEncounter(a.combat, { name: "Car Park" }));
  // 6-8: new encounter, one PC, load the file
  const { ok, encounter } = parseEncounterFile(text);
  assert.ok(ok);
  assert.deepEqual(encounter.npcs.map((n) => weaponsOf(n.character)), [["m2911"], ["katana"]]);
  const pc1 = Object.assign(makeDuelFighter({ id: "pc1", name: "Mara", team: "pc", rating: 2 }), { color: "#14b8a6" });
  const pc2 = Object.assign(makeDuelFighter({ id: "pc2", name: "Rook", team: "pc", rating: 2 }), { color: "#a855f7" });
  // 9: another NPC and a second PC
  const second = buildEncounter({ pcs: [{ character: pc1, playerId: "p1" }, { character: pc2, playerId: "p2" }], npcs: [{ template: extraNpc, count: 1 }], mode: encounter.mode, floor: encounter.floor, loaded: encounter });
  assert.equal(second.fighters.length, 5);
  assert.equal(new Set(second.fighters.map((f) => f.id)).size, 5, "every fighter has its own id");
  const b = openFight(second);
  // Everyone is on the map, on a hex of their own, not on the car.
  const carHexes = b.combat.state.objects.flatMap(objectHexes).map((h) => `${h.col},${h.row}`);
  assert.equal(carHexes.length, 2);
  const spots = b.combat.state.units.map((u) => { assert.ok(u.pos, `${u.id} placed`); const h = hexAt(b.board, u.pos); return `${h.col},${h.row}`; });
  assert.equal(new Set(spots).size, 5, "no two fighters share a hex");
  for (const s of spots) assert.ok(!carHexes.includes(s), `nobody stands in the car (${s})`);
  // The saved NPCs are where they were saved, with their weapons.
  for (const u of a.combat.state.units) {
    const saved = hexAt(a.board, u.pos);
    const loaded = b.combat.state.units.find((x) => x.character.name === u.character.name);
    assert.deepEqual(hexAt(b.board, loaded.pos), saved, u.character.name);
  }
  assert.deepEqual(weaponsOf(b.combat.unit("npc-file-2").character), ["katana"]);
  // 10: Begin Combat and let the clock run.
  const r = b.combat.begin ? b.combat.begin() : b.combat.start();
  assert.notEqual(r, false);
  assert.equal(b.combat.state.status, "running");
  for (let i = 0; i < 40; i += 1) b.combat.advance ? b.combat.advance(0.25) : b.combat.tick(0.25);
});
