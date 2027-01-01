// Cart Mart's weapon lottery (Jason, 2026-11-29).
import { test } from "node:test";
import assert from "node:assert/strict";
import { tierOf, lotteryBalls, unlocksAt, lotteryWeapons, freshStock, stockIds, newIds, drawWeapons, cleanStock } from "../public/js/engine/weaponlottery.js";
import { placeOrder } from "../public/js/engine/shop.js";

const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };
// A made-up shop, so the draws don't depend on which weapons are built yet.
const W = (id, type, price, extra = {}) => ({ id, name: id, type, price, tier: tierOf(price), strange: false, starter: false, ...extra });
const weapons = [
  W("p1", "Pistol", 50, { starter: true }), W("p2", "Pistol", 120), W("p3", "Pistol", 300),
  W("s1", "Shotgun", 150), W("s2", "Shotgun", 180, { strange: true }),
  W("r1", "Rifle", 400, { starter: true }), W("m1", "Melee", 60), W("g1", "Grenade", 90), W("k1", "Rocket Launcher", 5000),
];

test("tiers come from the Karma price", () => {
  assert.deepEqual([50, 200, 201, 600, 601, 2000, 2001, 9000].map(tierOf), [1, 1, 2, 2, 3, 3, 4, 4]);
});

test("Up to 200 Karma, balls: 25 (strange 16), −1 per Milestone to 4, then −2, minimum 1", () => {
  const n = (m) => lotteryBalls({ price: 200, strange: false }, m);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 10, 14].map(n), [24, 23, 22, 21, 19, 17, 9, 1]);
  assert.equal(lotteryBalls({ price: 200, strange: true }, 1), 15);
  assert.equal(lotteryBalls({ price: 200, strange: true }, 30), 1);
});

test("each weapon's full Milestone comes from its price, and by Milestone 30 any weapon can be drawn", () => {
  assert.deepEqual([40, 200, 220, 600, 2200, 4000, 5000, 6000, 8000, 99999].map(unlocksAt), [1, 1, 2, 10, 20, 25, 27, 28, 30, 30]);
  const real = lotteryWeapons(), top = (m) => Math.max(...real.filter((w) => lotteryBalls(w, m) > 0).map((w) => w.price));
  for (let m = 2; m <= 30; m++) assert.ok(top(m) >= top(m - 1));
  assert.equal(top(1), 400);
  assert.ok(real.some((w) => lotteryBalls(w, 23) === 0));
  assert.ok(real.every((w) => lotteryBalls(w, 30) > 0));
});

test("balls double up to 16 (strange 8) after three Milestones with 1, then −1 per Milestone, minimum 1", () => {
  const n = (m, strange = false) => lotteryBalls({ price: 600, strange }, m);
  assert.deepEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 24, 25, 26, 40].map((m) => n(m)), [0, 1, 1, 1, 2, 4, 8, 16, 15, 2, 1, 1, 1]);
  assert.deepEqual([4, 5, 6, 7, 8, 9, 10, 11, 17, 30].map((m) => n(m, true)), [0, 1, 1, 1, 2, 4, 8, 7, 1, 1]);
});

test("the standard weapons are on sale from the start", () => {
  const ids = stockIds(freshStock());
  for (const id of ["ultralight-pistol", "my-first-glock", "m2911", "ultraheavy-pistol", "combat-rifle"]) assert.ok(ids.has(id), id);
  assert.ok(!ids.has("bearkiller"));
  assert.ok(!ids.has("rocket-launcher"));
});

test("a Milestone draws one weapon; it gets the NEW sticker until the next draw", () => {
  const { stock, picks } = drawWeapons(freshStock(), 1, { rng: seq(0.99), weapons });
  assert.equal(picks.length, 1);
  assert.equal(picks[0].forced, false);
  assert.ok(stockIds(stock, weapons).has(picks[0].id));
  assert.deepEqual([...newIds(stock)], [picks[0].id]);
  // Milestone 1: nothing expensive has a ball yet.
  assert.ok(weapons.find((w) => w.id === picks[0].id).price <= 360);
  const later = drawWeapons(stock, 2, { rng: seq(0.5), weapons }).stock;
  assert.ok(!newIds(later).has(picks[0].id));
});

test("every other Milestone a forced weapon fills the emptiest type (never grenades or rockets)", () => {
  // The random draw takes the Melee weapon; the shop then has no Shotgun.
  // Shotgun is the only missing type left (Grenade doesn't count).
  const { picks } = drawWeapons({ milestone: 1, added: [{ id: "p2", n: 1 }] }, 2, { rng: seq(0.99, 0, 0), weapons: weapons.filter((w) => w.type !== "Rocket Launcher") });
  const forced = picks.filter((p) => p.forced);
  assert.equal(forced.length, 1);
  assert.equal(weapons.find((w) => w.id === forced[0].id).type, "Shotgun");
  // Odd Milestones have no forced weapon.
  assert.equal(drawWeapons(freshStock(), 3, { rng: seq(0.3), weapons }).picks.filter((p) => p.forced).length, 0);
});

test("nothing is drawn twice, and the draw stops when the pool is empty", () => {
  let stock = freshStock();
  const seen = new Set();
  for (let m = 1; m <= 40; m++) {
    const r = drawWeapons(stock, m, { rng: Math.random, weapons });
    for (const p of r.picks) { assert.ok(!seen.has(p.id), p.id); seen.add(p.id); }
    stock = r.stock;
  }
  assert.equal(stockIds(stock, weapons).size, weapons.length);
  // The real shop: every lottery weapon has a type.
  for (const w of lotteryWeapons()) assert.notEqual(w.type, "Other", w.id);
});

test("a stock read back from a file is cleaned", () => {
  const s = cleanStock({ milestone: "3", added: [{ id: "bearkiller", n: 3 }, { id: "bearkiller", n: 4 }, { id: 5 }, null, { id: "katana", n: 2, forced: 1 }] });
  assert.deepEqual(s, { milestone: 3, added: [{ id: "bearkiller", n: 3 }, { id: "katana", n: 2, forced: true }] });
  assert.deepEqual(cleanStock("junk"), freshStock());
});

test("a campaign's Cart Mart only sells weapons in stock", () => {
  const c = { karma: 10000 };
  const stock = stockIds(freshStock());
  const no = placeOrder(c, [{ id: "bearkiller", qty: 1 }], 0, () => "x", { stock });
  assert.equal(no.ok, false);
  assert.match(no.error, /doesn't sell the Bearkiller\./);
  assert.equal(c.karma, 10000);
  assert.equal(placeOrder(c, [{ id: "m2911", qty: 1 }, { id: "ammo-pst", qty: 1 }], 0, () => "y", { stock }).ok, true);
  // Explore Features (no stock): everything.
  assert.equal(placeOrder(c, [{ id: "bearkiller", qty: 1 }], 0, () => "z").ok, true);
});

test("the campaign file keeps the weapon stock (old files start with the standard weapons)", async () => {
  const { campaignFile, readCampaignFile } = await import("../public/js/engine/campaignfile.js");
  const stock = { milestone: 2, added: [{ id: "bearkiller", n: 1 }, { id: "katana", n: 2, forced: true }] };
  const back = readCampaignFile(JSON.stringify(campaignFile({ weaponStock: stock }))).campaign;
  assert.deepEqual(back.weaponStock, stock);
  const old = campaignFile({});
  delete old.weaponStock;
  assert.deepEqual(readCampaignFile(JSON.stringify(old)).campaign.weaponStock, freshStock());
});
