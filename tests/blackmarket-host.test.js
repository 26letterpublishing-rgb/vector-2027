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
const { bmItem } = await import("../public/js/engine/blackmarket.js");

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

test("Yomi from the GM; an order goes to the inbox with its dealer, the drop is set, told on the clock, then received", () => {
  const { h, c } = host();
  h.bmUnlocked = true;
  h.give("p1", "Yomi", 1000); // enough for any listing (Black Market weapons go up to 500)
  h.fromPlayer("p1", { type: "bm-open" });
  const view = h.sent.filter((m) => m.type === "shop-update").pop().character;
  assert.equal(view.bmRoom.online.length, 10);
  assert.equal(view.bmRoom.difficulty[view.bmRoom.online[0]] > 0, true);
  const listing = c.bm.showing[0];
  h.fromPlayer("p1", { type: "bm-buy", itemId: listing.id });
  const order = c.bmOrders[0];
  assert.equal(c.yomi, 1000 - order.price);
  const ask = h.inbox.find((e) => e.kind === "drop" && e.drop.stage === "schedule");
  assert.ok(ask, "the GM is asked for a drop");
  assert.equal(ask.drop.dealer, listing.dealer);
  assert.ok(ask.drop.honesty && ask.drop.outcome && ask.drop.suggest.place, "the GM sees the dealer's honesty, the outcome and a suggested drop");
  // The player never sees the outcome.
  const pv = h.playerView(c);
  assert.equal(pv.bmOrders[0].outcome, undefined);
  assert.equal(h.bmSetOutcome(ask.id, "clean"), true);
  assert.match(h.bmSchedule(ask.id, { time: "", place: "", minutes: 4 }), /time and a place/);
  assert.equal(h.bmSchedule(ask.id, { time: "11 PM", place: "Locker 17", minutes: 4 }), "");
  assert.equal(ask.drop.stage, "done");
  h.tellDrops(order.tellAt - 1);
  assert.ok(!h.sent.some((m) => /Locker 17/.test(m.text || "")));
  h.tellDrops(order.tellAt);
  const told = h.sent.find((m) => m.to === "p1" && /Locker 17/.test(m.text || ""));
  assert.ok(told, "the player gets the time and place");
  assert.ok(told.text.includes(`@${listing.dealer}`), "in the dealer's own words");
  const got = h.inbox.find((e) => e.kind === "drop" && e.drop.stage === "receive");
  assert.equal(h.bmReceive(got.id), true);
  assert.ok(c.items.some((i) => i.blackMarket === listing.id), "in the inventory");
});

test("A fake: the player's view hides it; using it shows the counterfeit and marks the scam", () => {
  const { h, c } = host();
  h.bmUnlocked = true;
  h.give("p1", "Yomi", 1000); // enough for any listing (Black Market weapons go up to 500)
  h.bmOpen("p1");
  // Something usable between fights by yourself (not passive, not fight-only, not for someone down).
  const usable = (l) => !["kill-agent-alarm", "qr-glasses", "burner-phone", "faraday-pouch", "overclock", "redline", "back-alley-stim"].includes(l.id) && !["weapon", "ammo", "wear"].includes(bmItem(l.id).kind); // weapons, ammo and armor aren't Used
  // The 8 listings are random: now and then none of them can be Used, so put one in.
  if (!c.bm.showing.some(usable)) c.bm.showing[0].id = "rumor-mill";
  const listing = c.bm.showing.find(usable);
  h.fromPlayer("p1", { type: "bm-buy", itemId: listing.id });
  const ask = h.inbox.find((e) => e.drop?.stage === "schedule");
  h.bmSetOutcome(ask.id, "fake");
  h.bmSchedule(ask.id, { time: "now", place: "here", minutes: 1 });
  h.tellDrops(c.bmOrders[0].tellAt);
  h.bmReceive(h.inbox.find((e) => e.drop?.stage === "receive").id);
  const idx = c.items.findIndex((i) => i.blackMarket === listing.id);
  assert.equal(c.items[idx].fake, true);
  assert.equal(h.playerView(c).items[idx].fake, undefined, "the phone can't tell");
  h.sent = [];
  const pick = listing.id === "vector-inhibitor" ? { choice: "up" } : listing.id === "dealer-directory" ? { choice: h.bmRoom.online[0] } : ["tracking-dust", "rumor-mill"].includes(listing.id) ? { choice: "Someone" } : {};
  h.fromPlayer("p1", { type: "use-item", index: idx, name: c.items[idx].name, ...pick });
  assert.ok(h.sent.some((m) => m.type === "item-used" && m.counterfeit), "This item is counterfeit!");
  assert.equal(c.bmOrders.find((o) => o.itemId === listing.id).scam, true);
  h.fromPlayer("p1", { type: "bm-burn", dealer: listing.dealer });
  assert.ok(h.bmRoom.burned.includes(listing.dealer));
  assert.ok(h.playerView(c).bmRoom.burned.includes(listing.dealer), "everyone sees the warning");
});

test("Insight: the standard check (labelled Insight), once per dealer per session; the GM's inbox gets the result", () => {
  const { h, c } = host();
  h.bmUnlocked = true;
  h.bmOpen("p1");
  const dealer = h.bmRoom.online[0];
  c.attributes.INT.visible = true;
  h.fromPlayer("p1", { type: "bm-insight", dealer, attr: "INT" });
  const sent = h.sent.find((m) => m.type === "check");
  assert.equal(sent.check.kicker, "Insight");
  assert.equal(sent.check.quiet, true);
  assert.equal(sent.check.skill, "Psychology");
  assert.equal(sent.check.dc, h.bmRoom.difficulty[dealer].total);
  h.fromPlayer("p1", { type: "check-result", id: sent.check.id, total: 99 });
  assert.equal(c.bm.reads[dealer].ok, true);
  assert.equal(c.bm.mods[dealer], -55, "99 is a critical success");
  assert.ok(h.inbox.some((e) => /used Insight on @/.test(e.text)));
  assert.ok(h.playerView(c).bmKnown[dealer].honesty, "now the player knows their honesty");
  h.sent = [];
  h.fromPlayer("p1", { type: "bm-insight", dealer, attr: "PER" });
  assert.ok(!h.sent.some((m) => m.type === "check"), "once per session");
  h.newSession();
  h.bmOpen("p1");
  assert.deepEqual(c.bm.reads, {}, "a new session, new reads");
});

test("Using items: First Aid Kit on an ally, Defibrillator charges, Undo, Coupon Exploit", () => {
  const { h, c } = host();
  const ally = createCharacter({ name: "Rae", race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  h.characters.p2 = ally;
  h.players.push({ id: "p2", name: "Al" });
  ally.hp = { stability: 2, core: 0 };
  c.items = [{ kind: "Item", catalogId: "cm-first-aid", name: "First Aid Kit", amount: 2 }, { kind: "Item", catalogId: "cm-defib", name: "Defibrillator", amount: 1, charges: 3 }];
  const shown = [];
  h.onItemUse = (x) => shown.push(x);
  h.fromPlayer("p1", { type: "use-item", index: 1, name: "Defibrillator", target: "p2" });
  assert.deepEqual(ally.hp, { stability: 2, core: 1 });
  assert.equal(c.items[1].charges, 2);
  h.fromPlayer("p1", { type: "use-item", index: 0, name: "First Aid Kit", target: "p2" });
  assert.deepEqual(ally.hp, { stability: 10, core: 10 });
  assert.equal(c.items[0].amount, 1);
  assert.deepEqual(shown.map((x) => x.kind), ["auto", "auto"], "the GM's small card");
  const entry = h.inbox.filter((e) => e.kind === "item-use").pop();
  assert.equal(entry.unread, false, "already read");
  assert.equal(h.undoItemUse(entry.id), true);
  assert.deepEqual(ally.hp, { stability: 2, core: 1 }, "Undo puts the numbers back");
  assert.equal(c.items[0].amount, 2, "and the item");
  assert.equal(h.undoItemUse(entry.id), false, "once");
  h.rest(8);
  assert.equal(c.items[1].charges, 3, "rest recharges the Defibrillator");
  // Coupon Exploit: 85% off the next Cart Mart order, once per session.
  c.items.push({ kind: "Item", name: "Coupon Exploit", amount: 1, blackMarket: "coupon-exploit" }, { kind: "Item", name: "Coupon Exploit", amount: 1, blackMarket: "coupon-exploit" });
  h.fromPlayer("p1", { type: "use-item", index: 2, name: "Coupon Exploit" });
  assert.equal(c.coupon, true);
  h.sent = [];
  h.fromPlayer("p1", { type: "use-item", index: 2, name: "Coupon Exploit" });
  assert.ok(h.sent.some((m) => m.type === "shop-error" && /Once per session/.test(m.text)));
  c.karma = 100;
  h.buy("p1", [{ id: "cm-first-aid", qty: 1 }]);
  assert.equal(c.karma, 100 - 3, "25 Karma, 85% off (rounded in the buyer's favour, like the birthday discount)");
  assert.equal(c.coupon, undefined, "used up");
});

test("No Black Market before it's unlocked", () => {
  const { h, c } = host();
  h.give("p1", "Yomi", 30);
  h.fromPlayer("p1", { type: "bm-buy", itemId: "ghost-eye" });
  assert.equal(c.yomi, 30);
  assert.ok(h.sent.some((m) => m.type === "shop-error"));
});

test("Signal to Noise (Signal Hunter): its owner's phone gets the dealers' signals, and still not their honesty", () => {
  const { h, c } = host();
  h.bmUnlocked = true;
  h.bmOpen("p1");
  assert.equal(h.playerView(c).bmSignals, undefined);
  (c.abilities ||= []).push({ id: "sh:signal-to-noise", name: "Signal to Noise", milestone: 1 });
  const v = h.playerView(c);
  assert.deepEqual(Object.keys(v.bmSignals).sort(), [...h.bmRoom.online].sort());
  assert.deepEqual(v.bmKnown, {});
});

test("The GM removes a dealer: never online again, their listings and paid orders carry on (Jason, 2026-12-28)", async () => {
  const { BM_DEALERS, cleanBmRoom, bmPlayerRoom, removeDealer } = await import("../public/js/engine/blackmarket.js");
  const { h, c } = host();
  h.bmUnlocked = true;
  h.give("p1", "Yomi", 1000);
  h.fromPlayer("p1", { type: "bm-open" });
  const gone = c.bm.showing[0].dealer;
  h.fromPlayer("p1", { type: "bm-buy", itemId: c.bm.showing[0].id });
  h.sent.length = 0;
  assert.equal(h.bmRemoveDealer(gone), true);
  assert.equal(h.bmRemoveDealer(gone), false, "only once");
  assert.equal(h.bmRemoveDealer("nobody"), false);
  assert.equal(h.bmRoom.online.length, 10, "someone takes their place");
  assert.equal(new Set(h.bmRoom.online).size, 10);
  assert.ok(h.bmRoom.online.every((n) => h.bmRoom.difficulty[n].total >= 3));
  assert.ok(c.bm.showing.length === 8 && c.bm.showing.every((l) => h.bmRoom.online.includes(l.dealer)), "same session, listings handed on");
  assert.ok(h.sent.some((m) => m.type === "shop-update" && m.to === "p1"));
  assert.equal(bmPlayerRoom(h.bmRoom).removed, undefined, "phones aren't told");
  for (let i = 0; i < 60; i++) { h.newSession(); assert.ok(!h.bmRoom.online.includes(gone)); }
  assert.ok(cleanBmRoom(JSON.parse(JSON.stringify(h.bmRoom))).removed.includes(gone), "saved with the room and the campaign file");
  const ask = h.inbox.find((e) => e.kind === "drop" && e.drop.stage === "schedule");
  assert.equal(h.bmSetOutcome(ask.id, "clean"), true, "the paid order is still the GM's to finish");
  assert.equal(h.bmBringBackDealer(gone), true);
  let back = false;
  for (let i = 0; i < 400 && !back; i++) { h.newSession(); back = h.bmRoom.online.includes(gone); }
  assert.ok(back);
  // Removing nearly everyone: the last one stays, and the market still works.
  const room = cleanBmRoom(null);
  for (const d of BM_DEALERS) removeDealer(room, d.name);
  assert.equal(room.removed.length, BM_DEALERS.length - 1);
  assert.equal(room.online.length, 1);
  assert.ok(!room.removed.includes(room.online[0]));
});
