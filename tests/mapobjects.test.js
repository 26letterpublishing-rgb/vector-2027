// Map objects in a fight (engine/mapobjects.js, combat.js hooks; Jason, 2026-12-07).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { heightOf, lineOfSight } from "../public/js/engine/terrain.js";
import { hexCenter } from "../public/js/engine/hexgrid.js";
import { OBJECT_TYPES, CHAIN_DELAY } from "../public/js/engine/mapobjects.js";
import { placeOrder, deliverDue, wearItem } from "../public/js/engine/shop.js";

function arena(rng = () => 0.99, { gun = false } = {}) {
  const board = createBoard({ cols: 12, rows: 6 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 4 })];
  if (gun) {
    const c = fighters[0];
    c.karma = 1000;
    placeOrder(c, [{ id: "ultralight-pistol", qty: 1, color: "Pink" }, { id: "ammo-pst", qty: 1 }], 0);
    deliverDue(c, 1e12);
    wearItem(c, "hip-left", c.items.find((i) => i.weapon).uid);
  }
  const combat = new Combat({ board, fighters, rng });
  combat.place("john", { col: 0, row: 0 });
  combat.place("op", { col: 11, row: 5 });
  return { combat, board };
}
// Run the clock (NPC/PC decisions held open so nothing else happens).
function run(combat, seconds) {
  for (let t = 0; t < seconds; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    for (const u of combat.state.units) u.atb = 0;
    combat.advance(0.05);
  }
}

test("placing: Explosive and Furniture swap looks on a second tap; heights count for terrain rules", () => {
  const { combat, board } = arena();
  const barrel = combat.placeMapObject("red-barrel", { col: 4, row: 2 });
  assert.equal(barrel.type, "red-barrel");
  combat.tapMapObject(barrel.id);
  assert.equal(combat.mapObject(barrel.id).type, "propane-tank");
  const table = combat.placeMapObject("table", { col: 2, row: 2 });
  assert.equal(heightOf(board, { col: 2, row: 2 }), 1);
  combat.tapMapObject(table.id);
  assert.equal(combat.mapObject(table.id).type, "chair");
  assert.equal(heightOf(board, { col: 2, row: 2 }), 0);
  const car = combat.placeMapObject("car", { col: 6, row: 2 });
  assert.equal(heightOf(board, car.hex), 1);
  assert.equal(heightOf(board, car.roof), 2);
  assert.ok(combat.placeMapObject("crate", car.roof).error, "one object per hex");
  assert.equal(combat.state.arena.objectHeights[`${car.roof.col},${car.roof.row}`], 2, "phones get the heights");
  assert.equal(combat.removeMapObject(car.id), true);
  assert.equal(heightOf(board, { col: 6, row: 2 }), 0);
});

test("a car's roof blocks sight across it from the ground", () => {
  const { combat, board } = arena();
  const car = combat.placeMapObject("car", { col: 5, row: 2 });
  const sight = lineOfSight(board, hexCenter(board, { col: car.roof.col - 2, row: car.roof.row }), hexCenter(board, { col: car.roof.col + 2, row: car.roof.row }));
  assert.equal(sight.clear, false);
});

test("a barrel goes up at once; the tank next to it takes ×2 and goes up 0.5 s of fight time later", () => {
  const { combat } = arena();
  const barrel = combat.placeMapObject("red-barrel", { col: 4, row: 2 });
  const tank = combat.placeMapObject("propane-tank", { col: 5, row: 2 });
  combat.begin();
  combat.hitMapObject(barrel.id, 50, { byId: "john" });
  run(combat, 0.1);
  assert.equal(combat.mapObject(barrel.id).destroyed, true);
  assert.ok(combat.mapObject(barrel.id).flat, "a scorch mark");
  // rng 0.99: 6d12 = 72; half 1 hex away = 36, ×2 = 72 ≥ 35.
  assert.equal(combat.mapObject(tank.id).destroyed, undefined, "not yet");
  run(combat, CHAIN_DELAY);
  assert.equal(combat.mapObject(tank.id).destroyed, true);
  assert.equal(OBJECT_TYPES["red-barrel"].blastTaken, 2);
});

test("a fighter on the barrel's hex takes the full blast; Reset Combat puts every object back", () => {
  const { combat } = arena();
  const barrel = combat.placeMapObject("red-barrel", { col: 0, row: 0 });
  combat.begin();
  const before = combat.unit("john").character.hp;
  const hpBefore = JSON.stringify(before);
  combat.hitMapObject(barrel.id, 35);
  run(combat, 0.1);
  assert.notEqual(JSON.stringify(combat.unit("john").character.hp), hpBefore);
  combat.reset();
  const o = combat.mapObject(barrel.id);
  assert.equal(o.destroyed, undefined);
  assert.ok(o.triangles.every((t) => !t.broken));
});

test("a car needs both Triangles broken; a crate just breaks", () => {
  const { combat, board } = arena();
  const car = combat.placeMapObject("car", { col: 6, row: 2 });
  const crate = combat.placeMapObject("crate", { col: 2, row: 4 });
  combat.begin();
  assert.equal(combat.hitMapObject(car.id, 29).effect, "nothing");
  assert.equal(combat.hitMapObject(car.id, 30).effect, "broke");
  assert.equal(combat.hitMapObject(car.id, 30).effect, "explode");
  run(combat, 0.1);
  assert.equal(combat.mapObject(car.id).destroyed, true);
  assert.equal(heightOf(board, car.roof), 2, "the wreck keeps its heights");
  assert.equal(combat.hitMapObject(crate.id, 10).effect, "destroyed");
  assert.equal(heightOf(board, crate.hex), 0);
});

test("a Frag Grenade's blast reaches objects too: a barrel next to it goes up", () => {
  const { combat } = arena(() => 0.5);
  const barrel = combat.placeMapObject("red-barrel", { col: 5, row: 2 });
  const crate = combat.placeMapObject("crate", { col: 10, row: 2 });
  combat.begin();
  const john = combat.unit("john");
  const profile = combat.grenadeProfile(john, { id: "frag-grenade", name: "Frag Grenade", damageDice: [10, 10, 10], damageAttribute: "STR" }, 3);
  combat.state.rockets.push({ id: 999, grenade: "frag-grenade", attackerId: "john", hex: { col: 5, row: 2 }, held: null, landAt: combat.state.time, explodeAt: combat.state.time, critical: false, profile });
  for (let t = 0; t < 2; t += 0.05) {
    const p = combat.state.pending;
    if (!p) { for (const u of combat.state.units) u.atb = 0; combat.advance(0.05); continue; }
    if (p.type === "decision") { combat.hold(p.unitId); continue; }
    if (p.step?.endsWith("exertion")) combat.chooseExertion(false);
    else if (p.step === "damage-confirm") combat.confirmDamageRoll();
    else combat.submitRoll(combat.rollSpec().sides.map((s) => s));
  }
  assert.equal(combat.mapObject(barrel.id).destroyed, true, "30 × STR on its hex, ×2");
  assert.equal(combat.mapObject(crate.id).destroyed, undefined, "5 hexes away: out of a Frag's reach");
});

// John chooses Hit Object, then plays the To-Hit with the given dice.
function hitObject(combat, objectId, dice) {
  combat.unit("john").atb = 99.9;
  combat.unit("op").atb = 0;
  let chose = null;
  for (let t = 0; t < 60 && combat.state.pending?.type !== "resolution"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "john" && !chose) chose = combat.choose("john", { id: "hit-object", objectId });
    else if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    combat.unit("op").atb = 0;
    combat.advance(0.05);
  }
  const p = combat.state.pending;
  assert.equal(chose?.ok, true, chose?.error);
  assert.equal(p.objectTarget, objectId);
  combat.chooseExertion(false);
  combat.submitRoll(dice);
  return p;
}

test("Hit Object: Punch a crate next to you; it can't Dodge (To-Hit vs 6)", () => {
  const { combat } = arena(() => 0.99);
  const crate = combat.placeMapObject("crate", { col: 1, row: 0 });
  const far = combat.placeMapObject("red-barrel", { col: 6, row: 3 });
  combat.begin();
  const opt = combat.availableActions("john").find((a) => a.id === "hit-object");
  assert.deepEqual(opt.targets, [crate.id], "only what a Punch reaches");
  assert.equal(opt.weapon, "Punch");
  hitObject(combat, crate.id, [6, 6]);
  assert.equal(combat.mapObject(crate.id).destroyed, true);
  assert.equal(combat.mapObject(far.id).destroyed, undefined);
});

test("Hit Object: a low To-Hit misses the object", () => {
  const { combat } = arena(() => 0.99);
  const crate = combat.placeMapObject("crate", { col: 1, row: 0 });
  combat.begin();
  hitObject(combat, crate.id, [1, 1]);
  assert.equal(combat.mapObject(crate.id).destroyed, undefined);
  assert.equal(combat.state.pending?.type === "resolution", false, "the attack is over");
});

test("Hit Object: with a gun they shoot any object in sight (drawing it first) and it uses a round", () => {
  const { combat } = arena(() => 0.99, { gun: true });
  const crate = combat.placeMapObject("crate", { col: 6, row: 3 });
  combat.begin();
  const opt = combat.availableActions("john").find((a) => a.id === "hit-object");
  assert.deepEqual(opt.targets, [crate.id]);
  assert.equal(opt.mode, "gun");
  const g = combat.guns(combat.unit("john"))[0];
  const before = g.mag;
  hitObject(combat, crate.id, [6, 6]);
  assert.equal(combat.guns(combat.unit("john"))[0].mag, before - 1);
  assert.ok(combat.state.log.some((l) => /hits the Crate for \d+/.test(l.text)), "the shot hits (an UltraLight Pistol does about 8: not enough for the Crate's 10)");
});
