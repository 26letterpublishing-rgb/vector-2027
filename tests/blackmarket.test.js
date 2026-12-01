// The Black Market (Jason, 2026-12-01).
import { test } from "node:test";
import assert from "node:assert/strict";
import { BM_RULES, BM_ITEMS, bmPool, bmReached, giveYomi, placeBmOrder, scheduleDrop, dueDrops, receiveBmOrder, rollTellMinutes, glyph } from "../public/js/engine/blackmarket.js";
import { inboxEntry } from "../public/js/engine/inbox.js";
import { characterFile, readCharacterFile } from "../public/js/engine/charfile.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

const pc = (name, computers) => { const c = makeDuelFighter({ id: name, name, team: "pc", rating: 2 }); c.skills.Computers = computers; return c; };

test("Unlock: (PCs × 25) points; each PC is Computers × Milestones, recounted", () => {
  const party = { a: pc("A", 3), b: pc("B", 2), c: pc("C", 0), d: pc("D", 1) };
  let pool = bmPool(party, 5);
  assert.equal(pool.target, 100, "4 PCs × 25");
  assert.equal(pool.points, 15 + 10 + 0 + 5);
  assert.equal(bmReached(pool), false);
  party.a.skills.Computers = 10; // raising it counts back to the first Milestone
  pool = bmPool(party, 5);
  assert.equal(pool.points, 50 + 10 + 0 + 5);
  assert.equal(bmReached(bmPool(party, 7)), false, "7 Milestones: 70 + 14 + 0 + 7 = 91");
  assert.equal(bmReached(bmPool(party, 8)), true, "8 Milestones: 80 + 16 + 0 + 8 = 104");
});

test("Yomi: only given, shows from the first; Ghost Eyes cost 25", () => {
  const c = pc("A", 0);
  assert.equal(c.yomiUnlocked, undefined);
  giveYomi(c, 30);
  assert.equal(c.yomi, 30);
  assert.equal(c.yomiUnlocked, true);
  assert.deepEqual(BM_ITEMS.map((i) => [i.id, i.price]), [["ghost-eye", 25]]);
  assert.equal(Math.round(BM_RULES.yomiInKarma), 250);
});

test("An order: pay, the GM sets the drop, told 1d20 play-clock minutes later, then received", () => {
  const c = pc("A", 0);
  giveYomi(c, 30);
  assert.equal(placeBmOrder(c, "ghost-eye", 1000).ok, true);
  assert.equal(c.yomi, 5);
  assert.equal(placeBmOrder(c, "ghost-eye", 1000).ok, false, "not enough Yomi");
  const o = c.bmOrders[0];
  assert.equal(scheduleDrop(o, { time: "", place: "x", minutes: 3 }, 2000).ok, false, "needs a time");
  assert.equal(scheduleDrop(o, { time: "11 PM", place: "Locker 17", minutes: 21 }, 2000).ok, false, "1–20");
  assert.equal(scheduleDrop(o, { time: "11 PM", place: "Locker 17", minutes: 3 }, 2000).ok, true);
  assert.equal(dueDrops(c, 2000 + 3 * 60000 - 1).length, 0);
  assert.equal(receiveBmOrder(c, o).ok, false, "not told yet");
  assert.equal(dueDrops(c, 2000 + 3 * 60000).length, 1);
  assert.equal(o.status, "told");
  assert.equal(receiveBmOrder(c, o).ok, true);
  assert.ok(c.items.some((i) => i.name === "Ghost Eye"));
  assert.equal(c.bmOrders.length, 0);
  for (let i = 0; i < 200; i++) { const m = rollTellMinutes(); assert.ok(m >= 1 && m <= 20); }
});

test("Inbox drop entries; files keep Yomi but not orders; lookalike letters", () => {
  const e = inboxEntry({ kind: "drop", from: "p1", to: "gm", text: "order", drop: { playerId: "p1", orderId: "bm-1", item: "Ghost Eye", stage: "schedule" } });
  assert.equal(e.kind, "drop");
  assert.equal(e.drop.stage, "schedule");
  const c = pc("A", 0);
  giveYomi(c, 7);
  c.bmOrders = [{ id: "x" }];
  const file = characterFile(c);
  assert.equal(file.character.bmOrders, undefined);
  const back = readCharacterFile(JSON.stringify(file));
  assert.equal((back.character || back).yomi, 7);
  assert.equal(glyph("Black Market"), "ßĿΛСҜ МΛЯҜΣΓ");
});
