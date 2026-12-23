// Mandela Catalog (Ghost Eyes, Null 7; Jason, 2026-12-06): 5 times per session, an item in the inventory
// becomes a random one of equal or lesser value from wherever it came from (Cart Mart for Cart Mart, the
// Black Market for the Black Market). Never Cybernetics.
// My calls*: worn or holstered items must come off first; ammo can't be changed (it's loose rounds); a
// counterfeit stays counterfeit; the new item isn't the same item; Cart Mart only gives what it sells now.
import { takeOne, CATALOG, catalogItem, addCatalogLine, cartMartSells, couponLeft } from "./shop.js";
import { BM_ITEMS, bmItem } from "./blackmarket.js";

export const MANDELA = { perSession: 5, id: "ge:mandela-catalog" };
const owns = (c) => (c?.abilities || []).some((a) => (a.id || a.name) === MANDELA.id);

// How many are left this session (session: the room's Black Market session number).
export function mandelaLeft(c, session = 0) {
  if (!owns(c)) return 0;
  const used = c.mandela?.session === session ? c.mandela.used || 0 : 0;
  return Math.max(0, MANDELA.perSession - used);
}

// What an inventory item can turn into: [{ source: "cart" | "bm", id, name, price }] (empty: it can't change).
export function mandelaPool(c, item, { stock = null } = {}) {
  if (!item) return [];
  if (item.blackMarket) {
    const from = bmItem(item.blackMarket);
    if (!from || from.kind !== "gear") return [];
    return BM_ITEMS.filter((i) => i.kind === "gear" && i.id !== from.id && i.price <= from.price).map((i) => ({ source: "bm", id: i.id, name: i.name, price: i.price }));
  }
  const from = item.catalogId && catalogItem(item.catalogId);
  if (!from || from.ammo || item.ammo) return [];
  return CATALOG.filter((i) => !i.ammo && !i.blackMarket && i.id !== from.id && i.price <= from.price && cartMartSells(i, stock, c))
    .map((i) => ({ source: "cart", id: i.id, name: i.name, price: i.price }));
}

// Change one of the item at index. Returns { ok, from, to } or { ok: false, error }.
export function mandelaSwap(c, index, { session = 0, stock = null, rng = Math.random } = {}) {
  if (!owns(c)) return { ok: false, error: "You don't have Mandela Catalog." };
  if (!mandelaLeft(c, session)) return { ok: false, error: `Mandela Catalog works ${MANDELA.perSession} times a session.` };
  const item = c.items?.[index];
  if (!item) return { ok: false, error: "That item isn't there any more." };
  if (item.uid && Object.values(c.worn || {}).includes(item.uid)) return { ok: false, error: `Take the ${item.name} off first.` };
  const pool = mandelaPool(c, item, { stock });
  if (!pool.length) return { ok: false, error: `The ${item.name} can't change.` };
  const pick = pool[Math.floor(rng() * pool.length)];
  const coupon = item.couponed || (couponLeft(item) && couponLeft(item) >= (item.amount ?? 1)); // still no resale
  // Take one.
  takeOne(c, item); // a gun's attachments go back with your items
  c.items ||= [];
  if (pick.source === "bm") c.items.push({ kind: "Item", name: pick.name, amount: 1, blackMarket: pick.id, ...(item.dealer ? { dealer: item.dealer } : {}), ...(item.fake ? { fake: true } : {}) });
  else addCatalogLine(c, { id: pick.id, name: pick.name, qty: 1, ...(coupon ? { coupon: true } : {}) });
  c.mandela = { session, used: (c.mandela?.session === session ? c.mandela.used || 0 : 0) + 1 };
  return { ok: true, from: item.name, to: pick.name };
}
