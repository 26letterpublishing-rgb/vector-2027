// The Black Market on the GM's computer: Yomi, the unlock, the drop flow (Jason, 2026-12-01).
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

function host() {
  const h = new LobbyHost({});
  h.code = `B${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.players = [{ id: "p1", name: "Jo" }];
  const c = createCharacter({ name: "Tess", race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  h.characters = { p1: c };
  return { h, c };
}

test("The party unlocks it at PCs × 25 points, for good; every player is told", () => {
  const { h, c } = host();
  assert.equal(h.bmUnlocked, false);
  assert.equal(h.bmPool.target, 25);
  c.skills.Computers = 5;
  localStorage.setItem(h.milestoneKey, "5");
  h.broadcast();
  assert.equal(h.bmUnlocked, true, "5 × 5 = 25");
  assert.ok(h.sent.some((m) => m.type === "message" && m.to === "p1" && /Black Market/.test(m.text)));
  c.skills.Computers = 0;
  h.broadcast();
  assert.equal(h.bmUnlocked, true, "stays open");
  assert.equal(h.playerView(c).blackMarket, true);
});

test("Yomi from the GM; an order goes to the inbox, the drop is set, told on the clock, then received", () => {
  const { h, c } = host();
  h.bmUnlocked = true;
  h.give("p1", "Yomi", 30);
  assert.equal(c.yomi, 30);
  assert.equal(c.yomiUnlocked, true);
  h.fromPlayer("p1", { type: "bm-buy", itemId: "ghost-eye" });
  assert.equal(c.yomi, 5);
  const ask = h.inbox.find((e) => e.kind === "drop" && e.drop.stage === "schedule");
  assert.ok(ask, "the GM is asked for a drop");
  assert.match(h.bmSchedule(ask.id, { time: "", place: "", minutes: 4 }), /time and a place/);
  assert.equal(h.bmSchedule(ask.id, { time: "11 PM", place: "Locker 17", minutes: 4 }), "");
  assert.equal(ask.drop.stage, "done");
  // 4 play-clock minutes later the player hears about it.
  const order = c.bmOrders[0];
  h.tellDrops(order.tellAt - 1);
  assert.ok(!h.sent.some((m) => /Locker 17/.test(m.text || "")));
  h.tellDrops(order.tellAt);
  assert.ok(h.sent.some((m) => m.to === "p1" && /Locker 17/.test(m.text || "")), "the player gets the time and place");
  const got = h.inbox.find((e) => e.kind === "drop" && e.drop.stage === "receive");
  assert.ok(got, "the GM gets a Received button");
  assert.equal(h.bmReceive(got.id), true);
  assert.ok(c.items.some((i) => i.name === "Ghost Eye"), "in the inventory");
  assert.equal(c.bmOrders.length, 0);
});

test("No Black Market before it's unlocked", () => {
  const { h, c } = host();
  h.give("p1", "Yomi", 30);
  h.fromPlayer("p1", { type: "bm-buy", itemId: "ghost-eye" });
  assert.equal(c.yomi, 30);
  assert.ok(h.sent.some((m) => m.type === "shop-error"));
});
