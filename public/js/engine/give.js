// Give (Jason, 2026-12-23): Charm 5 lets a player give items, Karma and Yomi to another PC, or to an NPC, between fights.
// To an NPC it just leaves; the GM is told either way. The GM's computer applies it (LobbyHost.playerGive).
import { attributeRating } from "./rules.js";
import { couponLeft } from "./shop.js";
import { giveYomi } from "./blackmarket.js";

export const GIVE_RULES = { rating: 5 };
export const NPC = "npc"; // the target id of "Give to an NPC"
export const canGive = (c) => Boolean(c) && !c.deceased && Boolean(c.attributes?.CHA?.visible) && attributeRating(c, "CHA") >= GIVE_RULES.rating;

const inUse = (c, item) => Boolean(item.uid && Object.values(c.worn || {}).includes(item.uid));
// Things to hand over: not what they're wearing or carrying ready, and not an Award.
export const giveable = (c, item) => Boolean(item) && (item.kind || "Item") === "Item" && !inUse(c, item);
// How many of it there are to give (a gun or a piece of armor is always one).
export const giveMax = (item) => (item?.uid ? 1 : Math.max(1, Math.floor(item?.amount || 1)));
// Who can get something: every other living PC.
export const giveTargets = (party, me) => Object.entries(party || {}).filter(([id, c]) => id !== me && c && !c.deceased).map(([id, c]) => ({ id, name: c.name }));

const LOOSE = ["amount", "charges", "couponAmt"];
const sameThing = (a, b) => { const plain = (i) => JSON.stringify(Object.entries(i).filter(([k, v]) => !LOOSE.includes(k) && v != null).sort(([x], [y]) => (x < y ? -1 : 1))); return plain(a) === plain(b); };

// Takes n out of the giver's stack: what leaves. The Coupon Exploit's ones and a Defibrillator's full charges stay as long as they can.
function takeFrom(c, item, n) {
  const all = giveMax(item);
  if (item.uid || n >= all) { c.items = c.items.filter((i) => i !== item); if (!c.items.length) delete c.items; return item; }
  const gone = { ...JSON.parse(JSON.stringify(item)), amount: n }, stay = all - n;
  const coupons = couponLeft(item), kept = Math.min(coupons, stay);
  delete gone.couponAmt;
  if (coupons > kept) gone.couponAmt = coupons - kept;
  if (kept) item.couponAmt = kept; else delete item.couponAmt;
  if (item.charges != null) { const keep = Math.min(item.charges, Math.ceil((item.charges * stay) / all)); gone.charges = item.charges - keep; item.charges = keep; }
  item.amount = stay;
  return gone;
}
function addTo(c, item) {
  const list = (c.items ||= []);
  const stack = item.uid ? null : list.find((i) => !i.uid && sameThing(i, item));
  if (!stack) { list.push(item); return; }
  stack.amount = (stack.amount || 1) + (item.amount || 1);
  if (item.charges != null) stack.charges = (stack.charges || 0) + item.charges;
  if (item.couponAmt) stack.couponAmt = (stack.couponAmt || 0) + item.couponAmt;
}

// party: { id: character }. what: "item" (index + name, as the phone saw it), "karma" or "yomi". to: a PC's id, or NPC.
// Returns { ok, thing, from, to } or { ok: false, error }.
export function giveThing({ party, from, to, what, index, name, amount }) {
  const c = party?.[from], other = to === NPC ? null : party?.[to];
  if (!canGive(c)) return { ok: false, error: "You can't give things away right now." };
  if (to !== NPC && (!other || to === from)) return { ok: false, error: "They're not here." };
  if (other?.deceased) return { ok: false, error: `${other.name} is dead.` };
  const n = Math.floor(Number(amount));
  if (!(n >= 1)) return { ok: false, error: "Choose how many to give." };
  const who = { from: c.name, to: other ? other.name : null };
  if (what === "karma" || what === "yomi") {
    const word = what === "karma" ? "Karma" : "Yomi";
    if (n > Math.floor(c[what] || 0)) return { ok: false, error: `You don't have that much ${word}.` };
    c[what] -= n;
    if (other) { if (what === "yomi") giveYomi(other, n); else other.karma = (other.karma || 0) + n; }
    return { ok: true, thing: `${n.toLocaleString("en-US")} ${word}`, ...who };
  }
  if (what !== "item") return { ok: false, error: "You can't give that." };
  const item = c.items?.[Math.floor(Number(index))];
  if (!item || item.name !== name) return { ok: false, error: "You don't have that." };
  if (inUse(c, item)) return { ok: false, error: `Take the ${item.name} off first.` };
  if (!giveable(c, item)) return { ok: false, error: "You can't give that." };
  if (n > giveMax(item)) return { ok: false, error: `You don't have that many.` };
  const gone = takeFrom(c, item, n);
  if (other) addTo(other, gone);
  return { ok: true, thing: n > 1 ? `${n} × ${item.name}` : item.name, ...who };
}
