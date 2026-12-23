// Black Courier's trading Abilities (Jason, 2026-12-05).
//   Fence: sell an item on the Black Market for Yomi: half what the Black Market charges for it, or 1 Yomi per 500
//     Karma of Cart Mart value (rounded down; under 500 Karma isn't worth fencing)*. Weapons, armor and Mechs too
//     (Jason, 2026-12-23); *broken gear pays half of that. Worn items come off first.
//     A counterfeit is spotted: no sale, and they learn it's fake*.
//   Exchange Rate: swap Karma and Yomi on the phone, any time, either way (250 Karma = 1 Yomi).
import { catalogItem, takeOne, needsRepair, couponLeft } from "./shop.js";
import { bmItem, giveYomi, exposeFake } from "./blackmarket.js";

export const COURIER = { karmaPerYomi: 250, fenceKarmaPerYomi: 500 };
const owns = (c, id) => (c?.abilities || []).some((a) => (a.id || a.name) === id);
export const canFence = (c) => owns(c, "bc:fence");
export const canExchange = (c) => owns(c, "bc:exchange-rate");

// What fencing one of this item pays in Yomi (0: not worth it / can't).
export function fenceValue(item) {
  if (!item || item.couponed || (couponLeft(item) && couponLeft(item) >= (item.amount ?? 1))) return 0; // bought with a Coupon Exploit (Jason, 2026-12-07)
  // A box of ammo is loose rounds: all of them go together, paid by how many are left.
  if (item.blackMarket && item.ammo) { const box = bmItem(item.blackMarket); return Math.floor(((box?.price || 0) / 2) * ((item.amount || 0) / (box?.rounds || 1))); }
  const worth = needsRepair(item) ? 0.5 : 1;
  if (item.blackMarket) return Math.max(1, Math.floor(((bmItem(item.blackMarket)?.price || 0) / 2) * worth));
  const cat = item.catalogId && catalogItem(item.catalogId);
  if (!cat || item.ammo) return 0;
  return Math.floor((cat.price * worth) / COURIER.fenceKarmaPerYomi);
}

// name: what the player saw on the button, so a list that moved under a double tap never sells the next item.
export function fenceItem(c, index, name = null) {
  if (!canFence(c)) return { ok: false, error: "You don't have Fence." };
  const item = c.items?.[index];
  if (!item || (name != null && item.name !== name)) return { ok: false, error: "That item isn't there any more." };
  if (item.uid && Object.values(c.worn || {}).includes(item.uid)) return { ok: false, error: `Take the ${item.name} off first.` };
  const yomi = fenceValue(item);
  if (item.couponed || (couponLeft(item) && !yomi)) return { ok: false, error: `Nobody on the Black Market buys a Coupon Exploit buy: the ${item.name} stays with you.` };
  if (!yomi) return { ok: false, error: `Nobody on the Black Market wants the ${item.name}.` };
  if (item.fake) { exposeFake(c, item); return { ok: false, fake: true, error: `The buyer laughs: your ${item.name} is a counterfeit.` }; }
  takeOne(c, item); // a gun's attachments go back with your items
  c.items ||= [];
  giveYomi(c, yomi);
  return { ok: true, name: item.name, yomi };
}

// dir: "yomi" (buy n Yomi with Karma) or "karma" (turn n Yomi into Karma).
export function exchange(c, dir, n = 1) {
  if (!canExchange(c)) return { ok: false, error: "You don't have Exchange Rate." };
  const k = Math.floor(Number(n));
  if (!(k >= 1 && k <= 1000)) return { ok: false, error: "How many Yomi?" };
  const karma = k * COURIER.karmaPerYomi;
  if (dir === "yomi") {
    if ((c.karma || 0) < karma) return { ok: false, error: `${k} Yomi costs ${karma} Karma; you have ${c.karma || 0}.` };
    c.karma -= karma;
    giveYomi(c, k);
    return { ok: true, text: `−${karma} Karma, +${k} Yomi.` };
  }
  if (dir === "karma") {
    if ((c.yomi || 0) < k) return { ok: false, error: `You have ${c.yomi || 0} Yomi.` };
    c.yomi -= k;
    c.karma = (c.karma || 0) + karma;
    return { ok: true, text: `−${k} Yomi, +${karma} Karma.` };
  }
  return { ok: false, error: "Which way?" };
}
