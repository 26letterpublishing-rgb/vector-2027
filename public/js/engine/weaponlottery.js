// Cart Mart's weapon lottery (Jason, 2026-11-29; DECISIONS.md "Cart Mart
// weapon lottery"). In a campaign, Cart Mart sells the standard weapons from
// session 1; every Milestone one more weapon is drawn and joins the shop with
// a "NEW" sticker, and every other Milestone a second, "forced" weapon fills a
// gap (a type the shop doesn't sell yet, otherwise the type with the fewest).
// Explore Features sells everything (no stock there).
//
// Tier (by Cart Mart price): up to 200 Karma 1, 600 2, 2,000 3, more 4.
// Balls (chances in the draw) at Milestone m:
//   Tier 1: 25 (strange 16), −1 per Milestone up to Milestone 4, then −2 per
//     Milestone, never below 1.
//   Tier 2/3/4 open at Milestone 3/6/9: a normal weapon gets 1 ball, then
//     +1 per Milestone (max 16); a strange one gets its first ball one
//     Milestone later, then +1 every other Milestone (max 8).
//
// Only weapons that exist in the game are in the draw, so weapons built
// later join the pool as they're finished.
//
// The stock is plain data kept by the GM's computer (one per room):
//   { milestone: the last Milestone drawn for, added: [{ id, n, forced }] }
import { WEAPONS, GRENADES } from "./config.js";
import { CATALOG } from "./shop.js";

export const WEAPON_TYPES = ["Pistol", "Revolver", "SMG", "Shotgun", "Rifle", "Hunting Rifle", "Heavy", "Sniper Rifle", "Rocket Launcher", "Melee", "Grenade"];
// The forced weapon never picks these types.
export const UNFORCED_TYPES = ["Grenade", "Rocket Launcher"];
export const LOTTERY = {
  tierPrices: [200, 600, 2000],
  tierOpens: { 2: 3, 3: 6, 4: 9 },
  tier1: { balls: 25, strangeBalls: 16, slowUntil: 4, min: 1 },
  maxBalls: 16, maxStrangeBalls: 8,
  forcedEvery: 2,
};

export const tierOf = (karma) => 1 + LOTTERY.tierPrices.filter((p) => karma > p).length;

// Every Cart Mart weapon with what the lottery needs to know.
export function lotteryWeapons(catalog = CATALOG) {
  return catalog.filter((i) => ((i.weapon && WEAPONS[i.weapon]) || (i.grenade && GRENADES[i.grenade]) || i.lottery) && !i.blackMarket).map((i) => {
    const w = WEAPONS[i.weapon] || GRENADES[i.grenade] || i.lottery;
    return { id: i.id, name: i.name, price: i.price, type: w.type || "Other", tier: tierOf(i.price), strange: Boolean(w.strange), starter: Boolean(w.starter) };
  });
}

export function lotteryBalls({ tier, strange }, m) {
  if (tier === 1) {
    const t = LOTTERY.tier1;
    const lost = m <= t.slowUntil ? m : t.slowUntil + 2 * (m - t.slowUntil);
    return Math.max(t.min, (strange ? t.strangeBalls : t.balls) - lost);
  }
  const open = LOTTERY.tierOpens[tier];
  if (m < open) return 0;
  if (strange) return m < open + 1 ? 0 : Math.min(LOTTERY.maxStrangeBalls, Math.floor((m - open - 1) / 2) + 1);
  return Math.min(LOTTERY.maxBalls, m - open + 1);
}

export const freshStock = () => ({ milestone: 0, added: [] });

// Where the GM's computer keeps a room's stock (localStorage), and what a
// player's device is told about it (on their character view).
export const stockKey = (code) => `vector.weaponStock.${code}`;
export function readStock(storage, code) {
  try { return cleanStock(JSON.parse(storage.getItem(stockKey(code)) || "null")); } catch { return freshStock(); }
}
export function shopView(stock) {
  return { shopStock: [...stockIds(stock)], shopNew: [...newIds(stock)] };
}

// A stock read from storage or a file, cleaned up.
export function cleanStock(raw) {
  const stock = freshStock();
  if (!raw || typeof raw !== "object") return stock;
  stock.milestone = Math.max(0, Math.floor(Number(raw.milestone)) || 0);
  const seen = new Set();
  for (const a of Array.isArray(raw.added) ? raw.added : []) {
    if (!a || typeof a.id !== "string" || seen.has(a.id) || a.id.length > 80) continue;
    seen.add(a.id);
    stock.added.push({ id: a.id, n: Math.max(0, Math.floor(Number(a.n)) || 0), ...(a.forced ? { forced: true } : {}) });
  }
  return stock;
}

// The weapon ids Cart Mart sells: the standard weapons plus every draw.
export function stockIds(stock, weapons = lotteryWeapons()) {
  return new Set([...weapons.filter((w) => w.starter).map((w) => w.id), ...(stock?.added || []).map((a) => a.id)]);
}

// Weapons that joined at the latest Milestone (the "NEW" sticker).
export function newIds(stock) {
  return new Set((stock?.added || []).filter((a) => a.n && a.n === stock.milestone).map((a) => a.id));
}

function weighted(cands, m, rng) {
  const total = cands.reduce((sum, w) => sum + lotteryBalls(w, m), 0);
  if (total <= 0) return null;
  let x = rng() * total;
  for (const w of cands) if ((x -= lotteryBalls(w, m)) < 0) return w;
  return cands[cands.length - 1];
}

// Milestone m's draws. Returns { stock, picks: [{ id, name, forced }] } (a
// new stock; the old one isn't changed). draws: weapons drawn at random
// (an Ability may make it 2 later).
export function drawWeapons(stock, m, { rng = Math.random, draws = 1, weapons = lotteryWeapons() } = {}) {
  const next = cleanStock(stock);
  next.milestone = m;
  const inShop = stockIds(next, weapons);
  const picks = [];
  const take = (w, forced) => { inShop.add(w.id); next.added.push({ id: w.id, n: m, ...(forced ? { forced: true } : {}) }); picks.push({ id: w.id, name: w.name, forced: Boolean(forced) }); };
  const open = (type) => weapons.filter((w) => !inShop.has(w.id) && lotteryBalls(w, m) > 0 && (!type || w.type === type));
  for (let i = 0; i < draws; i++) { const w = weighted(open(), m, rng); if (w) take(w, false); }
  if (m % LOTTERY.forcedEvery === 0) {
    const count = (type) => weapons.filter((w) => inShop.has(w.id) && w.type === type).length;
    // The type with the fewest in the shop (a missing type has 0); a tie is
    // settled at random.
    const types = WEAPON_TYPES.filter((t) => !UNFORCED_TYPES.includes(t) && open(t).length);
    const fewest = types.length ? Math.min(...types.map(count)) : 0;
    const tied = types.filter((t) => count(t) === fewest);
    const w = tied.length ? weighted(open(tied[Math.floor(rng() * tied.length)]), m, rng) : null;
    if (w) take(w, true);
  }
  return { stock: next, picks };
}
