// The Black Market (Jason, 2026-12-01; dealers, listings and Insight 2026-12-06).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BM_RULES, BM_ITEMS, BM_DEALERS, BM_ODDS, bmPool, bmReached, giveYomi, placeBmOrder, scheduleDrop, dueDrops, receiveBmOrder,
  rollTellMinutes, glyph, cleanBmRoom, bmNewSession, bmState, bmRotate, bmLeave, cheatChance, bmPrice, bmInsight, rollOutcome,
  exposeFake, burnDealer, bmPlayerOrders, bmItem,
} from "../public/js/engine/blackmarket.js";
import { inboxEntry } from "../public/js/engine/inbox.js";
import { characterFile, readCharacterFile } from "../public/js/engine/charfile.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

const pc = (name, computers) => { const c = makeDuelFighter({ id: name, name, team: "pc", rating: 2 }); c.skills.Computers = computers; return c; };
// A repeatable random source.
const seeded = (seed = 1) => () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);

test("Unlock: (PCs × 25) points; each PC is Computers × Milestones, recounted", () => {
  const party = { a: pc("A", 3), b: pc("B", 2), c: pc("C", 0), d: pc("D", 1) };
  let pool = bmPool(party, 5);
  assert.equal(pool.target, 100, "4 PCs × 25");
  assert.equal(pool.points, 15 + 10 + 0 + 5);
  assert.equal(bmReached(pool), false);
  party.a.skills.Computers = 10;
  pool = bmPool(party, 5);
  assert.equal(pool.points, 50 + 10 + 0 + 5);
  assert.equal(bmReached(bmPool(party, 7)), false);
  assert.equal(bmReached(bmPool(party, 8)), true);
});

test("52 dealers, 10 online a session, each with a 2D6 + 1D10 Insight difficulty", () => {
  assert.equal(BM_DEALERS.length, 52);
  assert.deepEqual(Object.fromEntries(Object.entries(BM_ODDS).map(([k, v]) => [k, Object.values(v).reduce((a, b) => a + b)])), { Solid: 100, Sketchy: 100, Crooked: 100 });
  const room = cleanBmRoom(null);
  assert.equal(room.online.length, 10);
  assert.equal(new Set(room.online).size, 10);
  for (const n of room.online) { const d = room.difficulty[n]; assert.ok(d.total >= 3 && d.total <= 22); assert.equal(d.dice[0] + d.dice[1] + d.dice[2], d.total); }
  const s1 = room.session;
  bmNewSession(room);
  assert.equal(room.session, s1 + 1);
  assert.deepEqual(cleanBmRoom(JSON.parse(JSON.stringify(room))), room, "saved and read back");
});

test("8 listings, each with its own online dealer; gear only (weapons and Stims later)", () => {
  const room = cleanBmRoom(null);
  const c = pc("A", 0);
  bmState(c, room, 0, seeded(3));
  assert.equal(c.bm.showing.length, 8);
  assert.equal(new Set(c.bm.showing.map((l) => l.id)).size, 8, "no repeats");
  for (const l of c.bm.showing) { assert.ok(room.online.includes(l.dealer)); assert.equal(l.chance, 1); assert.ok(BM_ITEMS.some((i) => i.id === l.id)); }
  // Ghost Eyes are back, as a Cybernetic (2026-12-06).
  assert.equal(bmItem("ghost-eye").kind, "cyber");
  assert.equal(bmItem("ghost-eye").name, "Ghost Eyes");
});

test("Rotation: every 30 s each listing may change (1%, +1% half the time it doesn't); nothing while open", () => {
  const room = cleanBmRoom(null);
  const c = pc("A", 0);
  bmState(c, room, 0, seeded(5));
  const first = c.bm.showing.map((l) => l.id).join();
  assert.equal(bmRotate(c, room, 29999, seeded(6)), 0, "less than one step");
  // Open: time doesn't count until it's left.
  bmLeave(c, 60 * 60000);
  assert.equal(bmRotate(c, room, 60 * 60000, seeded(7)), 0, "an hour open changes nothing");
  assert.equal(c.bm.showing.map((l) => l.id).join(), first);
  // 15 minutes away: about 15.5 minutes is the average for all 8, so most change.
  let changed = 0;
  for (let run = 0; run < 200; run++) {
    const d = pc("B", 0);
    bmState(d, room, 0, seeded(100 + run));
    bmRotate(d, room, 15 * 60000, seeded(900 + run));
    changed += d.bm.showing.filter((l) => l.fresh).length;
  }
  const avg = changed / 200;
  assert.ok(avg > 4 && avg < 8, `average changed in 15 minutes: ${avg}`);
  // The chance only ever climbs to what the steps allow.
  const e = pc("E", 0);
  bmState(e, room, 0, () => 0.99);
  bmRotate(e, room, 10 * 60000, () => 0.3); // never changes (30 ≥ chance), always grows
  assert.ok(e.bm.showing.every((l) => l.chance === 21), "20 steps: 1% + 20");
});

test("Prices by honesty; cheat chance from honesty, trust and Insight", () => {
  const solid = BM_DEALERS.find((d) => d.honesty === "Solid").name;
  const crook = BM_DEALERS.find((d) => d.honesty === "Crooked" && d.rate === 0.7).name;
  const item = BM_ITEMS.find((i) => i.price === 10);
  assert.equal(bmPrice(item, solid), 13);
  assert.equal(bmPrice(item, crook), 7);
  const c = pc("A", 0);
  c.bm = { trust: {}, mods: {}, reads: {} };
  assert.equal(cheatChance(c, solid), 5);
  assert.equal(cheatChance(c, crook), 55);
  c.bm.trust[crook] = 3;
  assert.equal(cheatChance(c, crook), 40, "−5 per clean deal");
  c.bm.trust[crook] = 99;
  assert.equal(cheatChance(c, crook), 27.5, "down to half");
  assert.equal(bmInsight(c, solid, "win"), -10);
  assert.equal(cheatChance(c, solid), 0, "never below 0");
  assert.equal(c.bm.reads[solid].ok, true);
  assert.equal(bmInsight(c, crook, "crit-lose"), 20);
  assert.equal(c.bm.reads[crook].ok, false);
  assert.equal(cheatChance(c, crook), 47.5);
  // Solid dealers never fake, ghost or snitch.
  for (let i = 0; i < 300; i++) assert.ok(["clean", "late"].includes(rollOutcome({}, solid)));
});

test("An order: pay, the GM sets the drop, told on the play clock, received by outcome", () => {
  const room = cleanBmRoom(null);
  const c = pc("A", 0);
  c.network = { vectorScore: 40 };
  giveYomi(c, 1000); // enough for the priciest listing (Sunrise Launcher, 500)
  bmState(c, room, 0);
  const listing = c.bm.showing[0];
  assert.equal(placeBmOrder(c, room, "not-listed", 1000).ok, false);
  const r = placeBmOrder(c, room, listing.id, 1000, () => 0.99); // 99 ≥ any cheat chance: clean
  assert.equal(r.ok, true);
  const o = r.order;
  assert.equal(o.dealer, listing.dealer);
  assert.equal(o.outcome, "clean");
  assert.equal(c.yomi, 1000 - o.price);
  assert.ok(o.suggest.minutes >= 1 && o.suggest.minutes <= 20 && o.suggest.time && o.suggest.place, "prefilled for the GM");
  assert.equal(scheduleDrop(o, { time: "", place: "x", minutes: 3 }, 2000).ok, false);
  assert.equal(scheduleDrop(o, { time: "11 PM", place: "Locker 17", minutes: 61 }, 2000).ok, false, "1–60 (Late adds 2d20)");
  assert.equal(scheduleDrop(o, { time: "11 PM", place: "Locker 17", minutes: 3 }, 2000).ok, true);
  assert.equal(dueDrops(c, 2000 + 3 * 60000 - 1).length, 0);
  assert.equal(dueDrops(c, 2000 + 3 * 60000).length, 1);
  const got = receiveBmOrder(c, o);
  assert.equal(got.outcome, "clean");
  assert.ok(c.items.some((i) => i.blackMarket === listing.id && i.dealer === listing.dealer && !i.fake));
  assert.equal(c.bm.trust[listing.dealer], 1, "a clean deal builds trust");
  for (let i = 0; i < 200; i++) { const m = rollTellMinutes(Math.random, "late"); assert.ok(m >= 3 && m <= 60); }
});

test("Ghost, Snitch and Fake", () => {
  const room = cleanBmRoom(null);
  const run = (outcome) => {
    const c = pc("A", 0);
    c.network = { vectorScore: 40 };
    giveYomi(c, 1000); // enough for the priciest listing (Sunrise Launcher, 500)
    bmState(c, room, 0);
    const o = placeBmOrder(c, room, c.bm.showing[0].id, 0).order;
    o.outcome = outcome;
    scheduleDrop(o, { time: "now", place: "here", minutes: 1 }, 0);
    dueDrops(c, 60000);
    return { c, o, got: receiveBmOrder(c, o, () => 0.5) };
  };
  const ghost = run("ghost");
  assert.equal(ghost.got.item, undefined);
  assert.equal((ghost.c.items || []).length, 0);
  assert.equal(ghost.o.scam, true);
  const snitch = run("snitch");
  assert.equal(snitch.got.vectorDrop, 3, "1D4");
  assert.equal(snitch.c.network.vectorScore, 37, "drops");
  assert.ok(snitch.c.items.length);
  const fake = run("fake");
  assert.equal(fake.c.items[0].fake, true);
  assert.equal(fake.o.scam, undefined, "looks clean until it's used");
  assert.equal(fake.c.bm.trust[fake.o.dealer], undefined, "a fake builds no trust");
  assert.equal(exposeFake(fake.c, fake.c.items[0]), fake.o);
  assert.equal(fake.o.scam, true);
  assert.equal(burnDealer(room, fake.o.dealer), true);
  assert.equal(burnDealer(room, fake.o.dealer), false, "once");
  assert.deepEqual(bmPlayerOrders([{ id: "x", outcome: "fake", suggest: {} }]), [{ id: "x" }], "players never see the outcome");
});

test("Inbox drop entries; files keep Yomi but not orders; lookalike letters", () => {
  const e = inboxEntry({ kind: "drop", from: "p1", to: "gm", text: "order", drop: { playerId: "p1", orderId: "bm-1", item: "Ghost Key", stage: "schedule", dealer: "GR1N", honesty: "Crooked", outcome: "ghost", suggest: { time: "t", place: "p", minutes: 4 } } });
  assert.equal(e.kind, "drop");
  assert.equal(e.drop.outcome, "ghost");
  assert.equal(e.drop.suggest.minutes, 4);
  const c = pc("A", 0);
  giveYomi(c, 7);
  c.bmOrders = [{ id: "x" }];
  const file = characterFile(c);
  assert.equal(file.character.bmOrders, undefined);
  const back = readCharacterFile(JSON.stringify(file));
  assert.equal((back.character || back).yomi, 7);
  assert.equal(glyph("Black Market"), "ßĿΛСҜ МΛЯҜΣΓ");
  assert.equal(BM_RULES.shown, 8);
});
