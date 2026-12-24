// Fog of war on large maps (Jason, 2026-12-24).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";
import { dormant, fogOn, hidden, known, secretEvent } from "../public/js/engine/fog.js";
import { exportEncounter, parseEncounterFile } from "../public/js/engine/encounterfile.js";
import { buildEncounter } from "../public/js/engine/npcs.js";
import { snapshotOf } from "../public/js/net/room.js";
import { signalDots } from "../public/js/engine/ping.js";
import { useFightAbility } from "../public/js/engine/fightabilities.js";

// Ann (col 4) and Bob (col 2) stand left of a wall at col 10-11 with a door in it; Guard waits behind it, Scout in the open.
function room({ fog = true, cols = 40, ally = false } = {}) {
  const board = createBoard({ cols, rows: 20 });
  const f = (id, name, team) => makeDuelFighter({ id, name, team, rating: 6 });
  const guard = f("guard", "Guard", "npc");
  if (ally) guard.ally = true;
  const combat = new Combat({ board, fighters: [f("ann", "Ann", "pc"), f("bob", "Bob", "pc"), guard, f("scout", "Scout", "npc")], rng: () => 0.5 });
  const x = (hexCenter(board, { col: 10, row: 0 }).x + hexCenter(board, { col: 11, row: 0 }).x) / 2, y = hexCenter(board, { col: 10, row: 5 }).y;
  combat.drawWall({ x, y: 0 }, { x, y: y - 40 }); combat.drawWall({ x, y: y - 40 }, { x, y: y + 40 }, "door"); combat.drawWall({ x, y: y + 40 }, { x, y: 5000 });
  combat.setFog(fog);
  combat.place("ann", { col: 4, row: 5 }); combat.place("bob", { col: 2, row: 8 }); combat.place("guard", { col: 14, row: 5 }); combat.place("scout", { col: 6, row: 12 });
  return combat;
}
const door = (c) => c.board.walls.find((w) => w.type === "door").id;
const run = (c, seconds) => { for (let t = 0; t < seconds; t += 0.05) { if (c.state.pending) return; c.advance(0.05); } };

test("fog: only on a large map, and off until the GM turns it on", () => {
  assert.equal(fogOn(room().state), true);
  assert.equal(fogOn(room({ fog: false }).state), false);
  assert.equal(fogOn(room({ cols: 24 }).state), false);
  assert.equal(new Combat({ board: createBoard({ cols: 40, rows: 20 }), fighters: [] }).state.arena.fog, undefined);
  const c = room(); c.begin(); assert.equal(c.setFog(false), false, "not mid-fight");
});
test("fog: before the fight, players only see who is in the open", () => {
  const c = room();
  assert.equal(known(c, c.unit("guard")), false); assert.equal(hidden(c, c.unit("guard")), true);
  assert.equal(known(c, c.unit("scout")), true); assert.equal(hidden(c, c.unit("scout")), false);
});
test("fog: an NPC nobody has seen waits at 0%, and starts when a PC sees them", () => {
  const c = room(); c.begin(); run(c, 1);
  assert.equal(c.unit("guard").atb, 0); assert.equal(dormant(c, c.unit("guard")), true);
  assert.ok(c.unit("scout").atb > 0); assert.ok(c.unit("ann").atb > 0);
  c.state.openedDoors[door(c)] = true; run(c, 0.5);
  assert.equal(known(c, c.unit("guard")), true); assert.ok(c.unit("guard").atb > 0);
  // The door shuts again: off the map, still on the puck, still taking turns.
  const at = c.unit("guard").atb; c.state.openedDoors = {}; run(c, 0.5);
  assert.equal(hidden(c, c.unit("guard")), true); assert.equal(known(c, c.unit("guard")), true); assert.ok(c.unit("guard").atb > at);
});
test("fog: without it, nobody waits or hides", () => {
  const c = room({ fog: false }); c.begin(); run(c, 1);
  assert.ok(c.unit("guard").atb > 0); assert.equal(hidden(c, c.unit("guard")), false); assert.equal(known(c, c.unit("guard")), true);
});
test("fog: damage wakes them, and allied NPCs never wait", () => {
  const c = room(); c.begin();
  c.emit({ type: "damage", targetId: "guard", attackerId: "ann", amount: 0 }); assert.equal(dormant(c, c.unit("guard")), true);
  c.emit({ type: "damage", targetId: "guard", attackerId: "ann", amount: 3 }); assert.equal(dormant(c, c.unit("guard")), false);
  const a = room({ ally: true }); a.begin(); run(a, 1);
  assert.equal(hidden(a, a.unit("guard")), false); assert.ok(a.unit("guard").atb > 0);
});
test("fog: they can't be picked or aimed at", () => {
  const c = room(); c.begin();
  c.unit("guard").pos = { ...c.unit("ann").pos, x: c.unit("ann").pos.x + 48 }; // in reach, but not found yet
  const ids = c.availableActions("ann").flatMap((a) => a.targets || []);
  assert.ok(!ids.includes("guard")); assert.ok(c.unit("guard").pos, "still on the map");
  assert.equal(c.choose("ann", { id: "punch", targetId: "guard" }).ok, false);
});
test("fog: the history and events keep the secret", () => {
  const c = room(); c.begin();
  const line = (text, unitId) => { c.log(text, { unitId }); return Boolean(c.state.log.at(-1).fog); };
  assert.equal(line("Guard reloads.", "guard"), true); assert.equal(line("Scout reloads.", "scout"), false);
  assert.equal(line("Watch out for Guard."), true); assert.equal(line("Combat goes on."), false);
  c.unit("guard").found = true;
  assert.equal(line("Guard reloads.", "guard"), true, "found, but out of sight"); assert.equal(line("Guard hits Ann.", "guard"), false);
  assert.equal(secretEvent(c, { type: "reload", unitId: "guard" }), true);
  assert.equal(secretEvent(c, { type: "damage", attackerId: "ann", targetId: "guard" }), false);
  assert.equal(secretEvent(c, { type: "begin" }), false);
});
test("fog: Reset Combat hides them again, phones and encounter files keep the setting", () => {
  const c = room(); c.begin(); c.unit("guard").found = true;
  assert.equal(snapshotOf(c.state).units.find((u) => u.id === "guard").found, true); assert.equal(snapshotOf(c.state).arena.fog, true);
  c.reset(); assert.equal(c.unit("guard").found, undefined); assert.equal(fogOn(c.state), true);
  c.place("guard", { col: 14, row: 5 });
  const file = parseEncounterFile(JSON.stringify(exportEncounter(c, { name: "House" })));
  assert.equal(file.encounter.fog, true);
  const enc = buildEncounter({ pcs: [], npcs: [], loaded: file.encounter });
  const d = new Combat({ board: createBoard(enc.arena), fighters: enc.fighters }); d.applyLayout(enc.layout);
  assert.equal(fogOn(d.state), true);
  assert.equal(parseEncounterFile(JSON.stringify({ ...exportEncounter(room({ fog: false }), {}) })).encounter.fog, false);
});
test("fog: a fight can be won with nobody left standing, and not before the hidden ones fall", () => {
  const c = room(); c.begin();
  c.defeat(c.unit("scout")); c.updateVictory(); assert.equal(c.state.victory, null);
  c.unit("guard").found = true; c.defeat(c.unit("guard")); c.updateVictory(); assert.equal(c.state.victory, "pc");
});

// Ping (Signal Hunter; Jason, 2026-12-24): engine/ping.js.
test("Ping: 30 s of signal dots on enemies nobody has found, without waking them or making them targets", () => {
  const c = room();
  c.unit("ann").character.abilities = [{ id: "sh:ping" }];
  c.begin();
  assert.deepEqual(signalDots(c), []);
  assert.equal(useFightAbility(c, "ann", "sh:ping").ok, true);
  assert.deepEqual(signalDots(c).map((d) => d.id), ["guard"], "the Scout is in the open already");
  assert.equal(dormant(c, c.unit("guard")), true); assert.equal(known(c, c.unit("guard")), false);
  assert.deepEqual(snapshotOf(c.state).pings, c.state.pings, "phones get it");
  c.state.time += 29; assert.equal(signalDots(c).length, 1);
  c.unit("guard").unseen = { pos: { ...c.unit("guard").pos } }; assert.equal(signalDots(c).length, 0, "a hidden Ghostwalker gives no signal"); delete c.unit("guard").unseen;
  c.state.time += 1.1; assert.equal(signalDots(c).length, 0);
  assert.equal(useFightAbility(c, "ann", "sh:ping").ok, false, "once per fight");
});
test("Ping: smoke doesn't block the party's sight, but still blocks the enemy's", () => {
  const c = room({ fog: false });
  c.begin();
  const [ann, bob, scout] = ["ann", "bob", "scout"].map((id) => c.unit(id));
  c.state.smoke = [{ hexes: [{ col: 6, row: 12 }], until: 999 }];
  assert.equal(c.sightTo(ann, scout).reason, "smoke");
  ann.character.abilities = [{ id: "sh:ping" }];
  assert.equal(useFightAbility(c, "ann", "sh:ping").ok, true);
  assert.equal(c.sightTo(ann, scout).clear, true); assert.equal(c.sightTo(bob, scout).clear, true);
  assert.equal(c.sightTo(scout, ann).clear, false);
});

// Flyover (Drone Shepherd; Jason, 2026-12-24): engine/flyover.js.
test("Flyover: Drones on Observe show enemies they can fly to, 10 hexes per Drone; closed doors stop them", () => {
  const c = room();
  const ann = c.unit("ann").character;
  ann.className = "Drone Shepherd"; ann.drones = { have: 3, broken: 0 }; ann.abilities = [{ id: "ds:flyover" }];
  c.begin();
  const f = c.flockOf(c.unit("ann")), up = (n) => f.flock.forEach((d, i) => { d.status = i < n ? "air" : "waiting"; });
  assert.ok(f.flock.length >= 2, String(f.flock.length));
  up(2); assert.deepEqual(signalDots(c), [], "a closed door");
  c.state.openedDoors = { [door(c)]: true };
  c.place && (c.unit("guard").pos = hexCenter(c.board, { col: 16, row: 9 })); // through the door, then out of sight behind the wall
  assert.equal(hidden(c, c.unit("guard")), true);
  assert.deepEqual(signalDots(c).map((d) => d.id), ["guard"]);
  assert.equal(dormant(c, c.unit("guard")), true, "still waiting");
  up(1); assert.deepEqual(signalDots(c), [], "12 or more hexes away, 1 Drone");
  up(0); assert.deepEqual(signalDots(c), []);
  up(2); f.setting = "offense"; assert.deepEqual(signalDots(c), [], "only on Observe");
  f.setting = "observe"; c.state.smoke = [{ hexes: [{ col: 16, row: 9 }], until: 999 }]; assert.deepEqual(signalDots(c), [], "smoke");
});
