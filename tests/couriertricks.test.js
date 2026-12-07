// Black Courier: Hot Delivery, Care Package, Smuggler's Pockets; Drone Shepherd: Fetch (2026-12-07).
import test from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, drawSecondsOf } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { WEAPONS } from "../public/js/engine/config.js";
import { useFightAbility, fightAbilityOptions } from "../public/js/engine/fightabilities.js";
import { wearItem, catalogItem, holsteredGuns, autoHolster } from "../public/js/engine/shop.js";
import { hotItems, careChoices, applyCourierChange, runFetch, fetchPool, courierLandAll } from "../public/js/engine/couriertricks.js";
import { cleanCharacter } from "../public/js/engine/charfile.js";

const own = (c, ...ids) => { c.abilities = ids.map((id) => ({ id, name: id })); return c; };
function fight(abilities = [], { karma = 1000 } = {}) {
  const board = createBoard({ cols: 8, rows: 5 });
  const J = own(makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 3 }), ...abilities);
  J.karma = karma;
  const O = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [J, O], rng: () => 0.5 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 6, row: 3 });
  combat.begin();
  const events = [];
  combat.on((e) => { if (e.type === "courier") events.push(e); });
  return { combat, john: combat.unit("john"), events };
}
// Run combat time forward, holding every Decision so nobody acts.
function runTo(combat, t) {
  for (let guard = 0; guard < 5000 && combat.state.time < t - 1e-6; guard += 1) {
    const p = combat.state.pending;
    if (p?.type === "decision") { combat.hold(p.unitId); continue; }
    combat.advance(Math.min(0.25, t - combat.state.time));
  }
}
const has = (c, id) => (c.items || []).some((i) => i.catalogId === id);

test("Hot Delivery lists only Cart Mart items with 1 Minute or less delivery, with the Loyalty Card price", () => {
  const c = own(makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 3 }), "bc:hot-delivery", "bc:loyalty-card");
  const list = hotItems(c);
  assert.ok(list.length > 10);
  assert.ok(list.every((i) => catalogItem(i.id).deliverySeconds <= 60));
  const kit = list.find((i) => i.id === "cm-first-aid");
  assert.equal(kit.price, 20, "25 Karma with 20% off");
  assert.ok(!list.some((i) => i.id === "kevlar-vest"), "a 1 Day item can't come");
});

test("Hot Delivery: paid at once, lands on your hex after the listed combat seconds", () => {
  const { combat, john, events } = fight(["bc:hot-delivery"]);
  const opt = fightAbilityOptions(combat, "john").find((a) => a.id === "bc:hot-delivery");
  assert.ok(opt.enabled && opt.targets.some((t) => t.id === "cm-first-aid"));
  assert.equal(useFightAbility(combat, "john", "bc:hot-delivery", { targetId: "kevlar-vest" }).ok, false);
  const t0 = combat.state.time;
  assert.equal(useFightAbility(combat, "john", "bc:hot-delivery", { targetId: "cm-first-aid" }).ok, true);
  assert.equal(john.character.karma, 1000 - 25);
  assert.equal(has(john.character, "cm-first-aid"), false);
  runTo(combat, t0 + 59);
  assert.equal(has(john.character, "cm-first-aid"), false, "not before 60 s");
  runTo(combat, t0 + 60.5);
  assert.equal(has(john.character, "cm-first-aid"), true, "landed at 60 s");
  assert.deepEqual(events.map((e) => Object.keys(e.change).sort().join()), ["bought,karma", "add"]);
  // Any number of times.
  assert.equal(useFightAbility(combat, "john", "bc:hot-delivery", { targetId: "ev-salt" }).ok, true);
  assert.equal(fightAbilityOptions(combat, "john").find((a) => a.id === "bc:hot-delivery").enabled, true);
});

test("Hot Delivery: not enough Karma is refused; Reset Combat pays back drops still in the air", () => {
  const poor = fight(["bc:hot-delivery"], { karma: 3 });
  assert.match(useFightAbility(poor.combat, "john", "bc:hot-delivery", { targetId: "cm-first-aid" }).error, /25 Karma/);
  const { combat, john } = fight(["bc:hot-delivery"]);
  useFightAbility(combat, "john", "bc:hot-delivery", { targetId: "cm-first-aid" });
  combat.reset();
  assert.equal(john.character.karma, 1000);
  assert.equal((combat.state.courierDrops || []).length, 0);
});

test("Hot Delivery: leaving the fight lands what's still in the air", () => {
  const { combat, john } = fight(["bc:hot-delivery"]);
  useFightAbility(combat, "john", "bc:hot-delivery", { targetId: "ev-flashlight" });
  courierLandAll(combat);
  assert.equal(has(john.character, "ev-flashlight"), true);
});

test("Care Package: once per fight, an item on its way or a Cart Mart item (500 Karma or less) at once", () => {
  const { combat, john, events } = fight(["bc:hot-delivery", "bc:care-package"]);
  john.character.orders = [{ id: "ord-1", lines: [{ id: "kevlar-vest", name: "Kevlar Vest", qty: 1, color: "Black" }], placedAt: 0, arriveAt: 9e12, total: 53 }];
  const opt = fightAbilityOptions(combat, "john").find((a) => a.id === "bc:care-package");
  assert.ok(opt.enabled);
  assert.equal(opt.targets[0].id, "order:ord-1:0");
  assert.ok(opt.targets.some((t) => t.id === "buy:cm-first-aid"));
  assert.equal(useFightAbility(combat, "john", "bc:care-package", { targetId: "order:ord-1:0" }).ok, true);
  const vest = john.character.items.find((i) => i.catalogId === "kevlar-vest");
  assert.ok(vest?.uid && vest.points.length, "a wearable, ready to put on");
  assert.equal(john.character.orders, undefined, "no longer on its way");
  assert.equal(john.character.karma, 1000, "already paid for");
  assert.equal(useFightAbility(combat, "john", "bc:care-package", { targetId: "buy:cm-first-aid" }).ok, false, "once per fight");
  // The roster copy gets the same change (same uid).
  const roster = { karma: 1000, orders: [{ id: "ord-1", lines: [{ id: "kevlar-vest", name: "Kevlar Vest", qty: 1, color: "Black" }] }] };
  assert.equal(applyCourierChange(roster, events.at(-1).change), true);
  assert.equal(roster.items[0].uid, vest.uid);
  assert.equal(roster.orders, undefined);
});

test("Care Package: buying costs Karma; nothing over 500 Karma", () => {
  const { combat, john } = fight(["bc:care-package"]);
  assert.ok(careChoices(john.character).every((x) => x.price == null || x.price <= 500));
  assert.equal(useFightAbility(combat, "john", "bc:care-package", { targetId: "buy:cm-first-aid" }).ok, true);
  assert.equal(john.character.karma, 975);
  assert.equal(has(john.character, "cm-first-aid"), true);
  assert.equal(fightAbilityOptions(combat, "john").find((a) => a.id === "bc:care-package").note, "used this fight");
});

const pistol = () => ({ uid: "p1", kind: "Item", catalogId: "m2911", name: "M2911", weapon: "m2911", slot: "holster", amount: 1, mag: 7 });
test("Smuggler's Pockets: only the owner has them; pistols and blades only", () => {
  const plain = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 3 });
  plain.items = [pistol()];
  assert.equal(wearItem(plain, "pocket-1", "p1").ok, false);
  const c = own(makeDuelFighter({ id: "b", name: "B", team: "pc", rating: 3 }), "bc:smugglers-pockets");
  c.items = [pistol(), { uid: "r1", kind: "Item", catalogId: "combat-rifle", name: "Combat Rifle", weapon: "combat-rifle", slot: "back", amount: 1, mag: 30 }];
  assert.equal(wearItem(c, "pocket-1", "r1").ok, false, "no long guns");
  assert.equal(wearItem(c, "pocket-2", "p1").ok, true);
  assert.equal(holsteredGuns(c)["pocket-2"].uid, "p1");
  assert.deepEqual(autoHolster(c), ["r1"], "the pocket gun stays put; the rifle goes on the back");
  // A character file keeps it.
  assert.equal(cleanCharacter(JSON.parse(JSON.stringify(c))).worn["pocket-2"], "p1");
});

test("Smuggler's Pockets: half the draw time, and Loot doesn't find them", () => {
  const { combat, john } = fight(["bc:smugglers-pockets"]);
  const c = john.character;
  c.items = [pistol(), { ...pistol(), uid: "p2" }];
  c.worn = { "hip-left": "p1", "pocket-1": "p2" };
  const hip = combat.gun(john, "p1"), pocket = combat.gun(john, "p2");
  assert.equal(drawSecondsOf(pocket.weapon, c), drawSecondsOf(WEAPONS.m2911, c) / 2);
  assert.equal(drawSecondsOf(hip.weapon, c), drawSecondsOf(WEAPONS.m2911, c));
  c.worn = { back: "p1", "pocket-1": "p2" }; // (a test shortcut: something lootable on the back)
  const found = combat.lootable(john).map((g) => g.uid);
  assert.ok(found.includes("p1") && !found.includes("p2"));
  john.hands = ["p2"];
  assert.ok(combat.lootable(john).some((g) => g.uid === "p2"), "in hand, it can be taken");
});

test("Fetch: one random item per Drone on standby, 10 Karma or less (35 with Advanced Lift), once a session", () => {
  const c = own(makeDuelFighter({ id: "d", name: "D", team: "pc", rating: 3 }), "ds:fetch");
  c.className = "Drone Shepherd";
  c.drones = { have: 3, broken: 1 };
  assert.ok(fetchPool(c).every((i) => i.price <= 10 && !i.weapon && !i.ammo));
  const got = runFetch(c, { session: 4, rng: () => 0.3 });
  assert.equal(got.length, 2, "broken Drones stay home");
  assert.equal((c.items || []).reduce((n, i) => n + (i.amount || 1), 0), 2);
  assert.deepEqual(runFetch(c, { session: 4 }), [], "once per session");
  own(c, "ds:fetch", "ds:advanced-lift");
  assert.ok(fetchPool(c).some((i) => i.price > 10 && i.price <= 35));
  assert.ok(fetchPool(c).every((i) => i.price <= 35));
  assert.equal(runFetch(c, { session: 5 }).length, 2);
  assert.deepEqual(runFetch(own(makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 3 })), { session: 5 }), []);
});

test("Fetch runs on the GM's computer at Begin Session: items, a notice, a quiet Inbox line", async () => {
  const store = new Map();
  globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.addEventListener ||= () => {};
  globalThis.sessionStorage ||= globalThis.localStorage;
  const realInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const { createCharacter } = await import("../public/js/engine/creation.js");
  const h = new LobbyHost({});
  h.code = `F${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  const c = own(createCharacter({ name: "Dee", race: "Human", className: "Drone Shepherd", skills: ["Awareness", "Athletics", "Melee", "Firearms"] }), "ds:advanced-lift", "ds:fetch");
  c.drones = { have: 2, broken: 0 };
  h.characters = { p1: c };
  h.beginSession();
  assert.equal((c.items || []).reduce((n, i) => n + (i.amount || 1), 0), 2);
  const notice = h.sent.find((m) => m.type === "item-used" && m.to === "p1");
  assert.match(notice.text, /Your Drones flew home with/);
  assert.equal(notice.title, "Fetch");
  const line = h.inbox.find((e) => /^Fetch: Dee's Drones/.test(e.text));
  assert.ok(line && !line.unread);
  globalThis.setInterval = realInterval;
});
