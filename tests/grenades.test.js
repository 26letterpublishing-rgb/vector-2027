// Grenades (Jason, 2026-11-29): throwing, the fuse, drift, throwing back,
// the six grenades, and explosions blowing holes in walls.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard, hexCenter } from "../public/js/engine/hexgrid.js";
import { GRENADES } from "../public/js/engine/config.js";
import { placeOrder, deliverDue, grenadesOf, CATALOG } from "../public/js/engine/shop.js";
import { addWall, crossings } from "../public/js/engine/walls.js";

function setup({ nades = [["frag-grenade", 2]], john = { col: 1, row: 2 }, op = { col: 4, row: 2 }, rating = 4, walls = null } = {}) {
  const board = createBoard({ cols: 14, rows: 6 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })];
  fighters[0].karma = 1e6;
  placeOrder(fighters[0], nades.map(([id, qty]) => ({ id, qty })), 0);
  deliverDue(fighters[0], 1e12);
  if (walls) walls(board);
  const combat = new Combat({ board, fighters, rng: () => 0.5, freeForAll: true });
  combat.place("john", john);
  combat.place("op", op);
  combat.begin();
  return { combat, board, john: fighters[0] };
}
function untilJohn(combat, limit = 400) {
  for (let t = 0; t < limit; t += 0.05) {
    const p = combat.state.pending;
    if (p?.type === "decision" && p.unitId !== "john") { combat.hold(p.unitId); continue; }
    if (p) return p;
    combat.advance(0.05);
  }
  return combat.state.pending;
}
// Play on: roll max for John's throw, confirm damage, hold everyone else.
function playOut(combat, limit = 30) {
  for (let t = 0; t < limit; t += 0.05) {
    const p = combat.state.pending;
    if (!p) { combat.advance(0.05); continue; }
    if (p.type === "decision") { combat.hold(p.unitId); continue; }
    if (p.step?.endsWith("exertion")) combat.chooseExertion(false);
    else if (p.step === "damage-confirm") combat.confirmDamageRoll();
    else if (p.step === "showstopper") combat.setShowstopper(1);
    else if (p.step?.startsWith("poise")) combat.answerPoise({});
    else combat.submitRoll(combat.rollSpec().sides.map((s) => s));
  }
}

test("grenades are sold one at a time and stack in your items", () => {
  const { john } = setup({ nades: [["frag-grenade", 3], ["flashbang", 1]] });
  assert.deepEqual(grenadesOf(john), { "frag-grenade": 3, flashbang: 1 });
  assert.ok(CATALOG.some((i) => i.grenade === "concussion-grenade" && i.category === "Grenades"));
});

test("Throw Grenade: range STR + Athletics, To-Hit vs 6 +1 per 2 hexes, prone −2", () => {
  const { combat } = setup();
  untilJohn(combat);
  const unit = combat.unit("john");
  const range = combat.throwRange(unit);
  assert.ok(range >= 4);
  const plan = combat.throwPlan(unit, { grenade: "frag-grenade", targetHex: { col: 4, row: 2 } });
  assert.equal(plan.ok, true);
  assert.equal(plan.profile.targetNumber, 6 + Math.floor(3 / 2));
  assert.equal(combat.throwPlan(unit, { grenade: "frag-grenade", targetHex: { col: 1 + range + 1, row: 2 } }).ok, false, "too far");
  unit.prone = true;
  assert.equal(combat.throwRange(unit), Math.floor(range / 2));
  assert.equal(combat.throwPlan(unit, { grenade: "frag-grenade", targetHex: { col: 2, row: 2 } }).profile.modifier, -2);
});

test("a thrown Frag Grenade explodes 10 s after the pin is pulled and hurts the target", () => {
  const { combat, john } = setup();
  untilJohn(combat);
  const op = combat.unit("op");
  const before = op.character.hp.stability + op.character.hp.core;
  const start = combat.state.time;
  assert.equal(combat.choose("john", { id: "throw", grenade: "frag-grenade", targetHex: { col: 4, row: 2 } }).ok, true);
  assert.equal(grenadesOf(john)["frag-grenade"], 1, "one used");
  const rec = combat.liveGrenades()[0];
  assert.ok(Math.abs(rec.explodeAt - start - 10) < 1e-6, "10 s fuse from the pin");
  playOut(combat, 13);
  assert.equal(combat.liveGrenades().length, 0, "it went off");
  assert.ok(op.character.hp.stability + op.character.hp.core < before || op.defeated);
});

test("interrupted while holding it: it drops at your feet", () => {
  const { combat } = setup();
  untilJohn(combat);
  combat.choose("john", { id: "throw", grenade: "frag-grenade", targetHex: { col: 4, row: 2 }, cook: 2 });
  const rec = combat.liveGrenades()[0];
  combat.interrupt(combat.unit("john"));
  assert.equal(rec.held, null);
  assert.deepEqual(rec.hex, combat.hexOf(combat.unit("john")));
});

test("Throw It Back: a landed grenade next to you, half range", () => {
  const { combat } = setup();
  untilJohn(combat);
  const unit = combat.unit("john");
  combat.state.rockets.push({ id: 999, grenade: "frag-grenade", attackerId: "op", hex: { col: 2, row: 2 }, held: null, landAt: combat.state.time, explodeAt: combat.state.time + 3, profile: {} });
  const opt = combat.availableActions("john").find((a) => a.id === "throw-back");
  assert.ok(opt?.enabled);
  assert.equal(opt.range, Math.floor(combat.throwRange(unit) / 2));
  assert.equal(combat.choose("john", { id: "throw-back", recId: 999, targetHex: { col: 3, row: 2 } }).ok, true);
  assert.equal(combat.state.rockets.find((r) => r.id === 999).held, "john");
  // Impact Grenades can't be thrown back.
  assert.equal(GRENADES["impact-grenade"].impact, true);
});

test("Flashbang: meters to 0, interrupts, −4 To-Hit for 5 s, no damage", () => {
  const { combat } = setup();
  const op = combat.unit("op");
  op.atb = 80;
  const hp = { ...op.character.hp };
  combat.flashbang({ grenade: "flashbang", hex: combat.hexOf(op), attackerId: "john" });
  assert.equal(op.atb, 0);
  assert.ok(op.flashUntil > combat.state.time);
  assert.deepEqual(op.character.hp, hp);
});

test("explosions blow a hole in a wall (cleared by Reset Combat)", () => {
  let wallId;
  const { combat, board } = setup({ walls: (b) => { const c = hexCenter(b, { col: 6, row: 0 }); const d = hexCenter(b, { col: 6, row: 5 }); wallId = addWall(b, { x: c.x + b.radius, y: c.y - 40 }, { x: d.x + b.radius, y: d.y + 40 }); } });
  const left = hexCenter(board, { col: 6, row: 2 });
  const right = hexCenter(board, { col: 8, row: 2 });
  assert.equal(crossings(board, left, right, combat.state.openedDoors).blocked, true);
  combat.breachWalls({ col: 6, row: 2 }, false);
  assert.equal(crossings(board, left, right, combat.state.openedDoors).blocked, false, "a hole");
  const far = [hexCenter(board, { col: 6, row: 5 }), hexCenter(board, { col: 8, row: 5 })];
  assert.equal(crossings(board, far[0], far[1], combat.state.openedDoors).blocked, true, "the rest of the wall stands");
  assert.ok(wallId);
});

test("attachments: bought, put on a gun (4 at most, only ones that fit), and they change the gun", async () => {
  const { attachTo, detachFrom, gunStatsOf, attachmentsOf } = await import("../public/js/engine/shop.js");
  const { WEAPONS } = await import("../public/js/engine/config.js");
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 3 });
  c.karma = 1e6;
  placeOrder(c, [{ id: "m2911", qty: 1 }, { id: "longbow-sniper", qty: 1 }, { id: "att-silencer", qty: 1 }, { id: "att-extended-mag", qty: 1 }, { id: "att-scope", qty: 1 }, { id: "att-tripod", qty: 1 }], 0);
  deliverDue(c, 1e12);
  const m = c.items.find((i) => i.weapon === "m2911");
  const sniper = c.items.find((i) => i.weapon === "longbow-sniper");
  assert.equal(attachTo(c, m.uid, "scope").ok, false, "the M2911 can't take a Scope");
  assert.equal(attachTo(c, m.uid, "silencer").ok, true);
  assert.equal(attachTo(c, m.uid, "extended-mag").ok, true);
  const w = gunStatsOf(m);
  assert.equal(w.range, WEAPONS.m2911.range - 1);
  assert.equal(w.ambush, true);
  assert.equal(w.magazine, Math.floor(WEAPONS.m2911.magazine * 1.5));
  m.mag = w.magazine;
  assert.equal(detachFrom(c, m.uid, "extended-mag").ok, true);
  assert.equal(m.mag, WEAPONS.m2911.magazine, "extra rounds go back to spare ammo");
  assert.equal(attachmentsOf(c)["extended-mag"], 1);
  assert.equal(attachTo(c, sniper.uid, "tripod").ok, true);
  assert.equal(gunStatsOf(sniper).tripod, true);
});

test("Set Up Tripod: only while prone, then +5 To-Hit until you stand", () => {
  const board = createBoard({ cols: 14, rows: 6 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 });
  john.karma = 1e6;
  placeOrder(john, [{ id: "longbow-sniper", qty: 1 }, { id: "att-tripod", qty: 1 }, { id: "ammo-snp", qty: 2 }], 0);
  deliverDue(john, 1e12);
  return import("../public/js/engine/shop.js").then(({ attachTo }) => {
    attachTo(john, john.items.find((i) => i.weapon === "longbow-sniper").uid, "tripod");
    const combat = new Combat({ board, fighters: [john, makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })], rng: () => 0.5, freeForAll: true });
    combat.place("john", { col: 1, row: 2 });
    combat.place("op", { col: 9, row: 2 });
    combat.begin();
    untilJohn(combat);
    const unit = combat.unit("john");
    assert.equal(combat.availableActions("john").some((a) => a.id === "tripod"), false, "standing: no");
    unit.prone = true;
    assert.equal(combat.choose("john", { id: "tripod" }).ok, true);
    playOut(combat, 4);
    assert.equal(unit.tripodUid, combat.guns(unit)[0].uid);
    const g = combat.guns(unit)[0];
    assert.equal(combat.gunProfile(john, g.weapon, { distance: 8, shooterProne: true, tripod: true }).mods.TRIPOD, 5);
  });
});

// Bug (2026-12-08): the throw's roll window crashed ("attacker is not defined"), so a player could never roll a throw.
test("the throw's roll window describes the roll", () => {
  const { combat } = setup();
  untilJohn(combat);
  assert.equal(combat.choose("john", { id: "throw", grenade: "frag-grenade", targetHex: { col: 4, row: 2 } }).ok, true);
  for (let t = 0; t < 30 && combat.state.pending?.step !== "attack-exertion"; t += 0.05) { const p = combat.state.pending; if (p?.type === "decision") combat.hold(p.unitId); else combat.advance(0.05); }
  assert.equal(combat.state.pending?.step, "attack-exertion");
  assert.match(combat.rollDescription(), /Athletics .* to land on the hex/);
});
