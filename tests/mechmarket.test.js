// Mechs on the Black Market from Milestone 9, and everything for sale can really show up (Jason, 2026-12-13).
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
const { BM_ITEMS, BM_DEALERS, cleanBmRoom, bmState, rollOutcome, bmItem, setOutcome, bmOutcomesFor, bmNewSession } = await import("../public/js/engine/blackmarket.js");
const { CATALOG, cartMartSells, wearItem, wornMech, repairItem, deliverDue, sellValue } = await import("../public/js/engine/shop.js");
const { WEAPONS } = await import("../public/js/engine/config.js");
const { lotteryWeapons, lotteryBalls } = await import("../public/js/engine/weaponlottery.js");
const { buildEncounter, startingHexes } = await import("../public/js/engine/npcs.js");
const { Combat } = await import("../public/js/engine/combat.js");
const { createBoard } = await import("../public/js/engine/hexgrid.js");

function host(milestones) {
  const h = new LobbyHost({});
  h.code = `M${Math.random().toString(36).slice(2, 7)}`;
  h.send = () => Promise.resolve();
  h.players = [{ id: "p1", name: "Jo" }];
  const c = createCharacter({ name: "Tess", race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  h.characters = { p1: c };
  h.bmUnlocked = true;
  localStorage.setItem(h.milestoneKey, String(milestones));
  c.yomi = 700;
  return { h, c };
}

test("Mechs: never before Milestone 9, always from it on, and never among the 8 rotating listings", () => {
  for (const [m, n] of [[0, 0], [8, 0], [9, 1], [15, 1]]) {
    const { h, c } = host(m);
    h.bmOpen("p1");
    assert.equal(c.bm.mechs.length, n, `Milestone ${m}`);
    assert.equal(c.bm.showing.length, 8);
    assert.ok(!c.bm.showing.some((l) => bmItem(l.id).kind === "mech"));
  }
  const { h, c } = host(8);
  h.bmBuy("p1", "titan-mk1");
  assert.equal(c.yomi, 700, "can't be bought early");
  h.bmOpen("p1");
  h.bmClose("p1");
  localStorage.setItem(h.milestoneKey, "9");
  h.bmOpen("p1");
  assert.equal(c.bm.mechs[0].fresh, true, "NEW on the first visit");
  h.bmClose("p1");
  h.bmOpen("p1");
  assert.ok(!c.bm.mechs[0].fresh);
  bmNewSession(h.bmRoom);
  h.bmOpen("p1");
  assert.ok(h.bmRoom.online.includes(c.bm.mechs[0].dealer), "a dealer who's online this session");
});

test("A Mech is never a counterfeit; the GM can't make it one", () => {
  const crooked = BM_DEALERS.find((d) => d.honesty === "Crooked").name;
  const got = new Set();
  for (let i = 0; i < 3000; i++) got.add(rollOutcome({}, crooked, Math.random, bmItem("titan-mk1")));
  assert.ok(got.has("ghost") && !got.has("fake"));
  assert.equal(setOutcome({ status: "placed", itemId: "titan-mk1" }, "fake"), false);
  assert.ok(!bmOutcomesFor("Titan Frame Mk I").includes("fake"));
  assert.ok(bmOutcomesFor("Hum Blade").includes("fake"));
});

test("Bought, delivered, put on in the lobby, and the player starts the fight in it on the map; damage stays; a drone repairs it", () => {
  const { h, c } = host(9);
  h.bmOpen("p1");
  h.bmBuy("p1", "titan-mk1");
  const order = c.bmOrders[0];
  assert.equal(order.name, "Titan Frame Mk I");
  assert.equal(c.yomi, 700 - order.price);
  let entry = h.inbox.find((e) => e.drop?.orderId === order.id);
  assert.equal(h.bmSchedule(entry.id, { time: "now", place: "here", minutes: 1, outcome: "clean" }), "");
  h.tellDrops(order.tellAt + 1);
  entry = h.inbox.find((e) => e.drop?.orderId === order.id && e.drop.stage === "receive");
  assert.equal(h.bmReceive(entry.id), true);
  const mech = c.items.find((i) => i.mech);
  assert.deepEqual([mech.slot, mech.rockets, mech.points.length, mech.fake], ["mech", 15, 52, undefined]);
  assert.ok(cartMartSells(CATALOG.find((i) => i.ammo === "MRK"), new Set(), c), "Cart Mart now sells Mech Rockets");
  assert.equal(sellValue(mech), null);
  assert.equal(wearItem(c, "mech", mech.uid).ok, true);
  // The same road a real encounter takes.
  const foe = { id: "thug", name: "Thug", rating: 1, color: "#fb923c" };
  const e = buildEncounter({ pcs: [{ character: c, playerId: "p1" }], npcs: [{ template: foe, count: 1 }] });
  const board = createBoard({ cols: 10, rows: 6 });
  const combat = new Combat({ board, fighters: e.fighters, rng: () => 0.4 });
  for (const [id, hex] of Object.entries(startingHexes(e.fighters, board))) combat.place(id, hex);
  combat.begin();
  const unit = combat.unit(c.id);
  const onMap = combat.state.mechs.find((m) => m.pilotId === c.id);
  assert.ok(onMap && combat.inMech(unit));
  assert.deepEqual(combat.availableActions(c.id).map((a) => a.id), ["move", "rocket-feet", "mech-rockets", "minigun", "laser", "mech-exit"]);
  // Repairs.
  mech.points[0].broken = true;
  c.karma = 10000;
  const r = repairItem(c, mech.uid, 0);
  assert.deepEqual([r.ok, r.cost, wornMech(c)], [true, 6250, null]);
  deliverDue(c, r.order.arriveAt + 1);
  const back = c.items.find((i) => i.mech);
  assert.ok(back.blackMarket === "titan-mk1" && !back.points.some((p) => p.broken));
});

test("Everything for sale can show up: every weapon gets balls, every gun's ammo is sold, every Black Market item is listed", () => {
  for (const w of lotteryWeapons()) assert.ok(w.starter || lotteryBalls(w, 15) > 0, w.name);
  const drawn = new Set(lotteryWeapons().map((w) => w.id));
  const bmAmmo = new Set(BM_ITEMS.map((i) => i.ammo).filter(Boolean));
  const sub = new Set(Object.values(WEAPONS).flatMap((w) => [].concat(w.underbarrel || [])));
  for (const w of Object.values(WEAPONS)) {
    if (sub.has(w.id) || w.parent) continue;
    const owner = { items: [{ weapon: w.id }] };
    const needs = [w.ammo, w.ammoPerSwing, ...[].concat(w.underbarrel || []).map((u) => WEAPONS[u].ammo)].filter((a) => a && a !== "BAT"); // a battery never reloads
    for (const a of needs) assert.ok(bmAmmo.has(a) || CATALOG.some((i) => i.ammo === a && cartMartSells(i, new Set(), owner)), `${w.name} can buy ${a}`);
  }
  const all = { items: [...Object.keys(WEAPONS).map((weapon) => ({ weapon })), { mech: "titan-mk1" }] };
  const bmMechs = new Set(BM_ITEMS.filter((i) => i.kind === "mech").map((i) => i.id));
  assert.deepEqual(CATALOG.filter((i) => !cartMartSells(i, drawn, all) && !bmMechs.has(i.mech)).map((i) => i.name), []);
  const got = new Set();
  const room = { ...cleanBmRoom(null), milestones: 9 };
  for (let i = 0; i < 1500; i++) { const c = { items: [] }; const s = bmState(c, room); for (const l of [...s.showing, ...s.mechs]) got.add(l.id); }
  // The second arm needs the first one installed.
  assert.deepEqual(BM_ITEMS.filter((i) => !got.has(i.id)).map((i) => i.id), ["cyber-arm-2"]);
});
