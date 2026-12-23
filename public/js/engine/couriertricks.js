// Cart Mart in fights and hidden pockets (Black Courier), and the Drone Shepherd's Fetch (Jason, 2026-12-05/06;
// the wording is in engine/classabilities.js). Pure rules, no DOM. Built 2026-12-07; Claude Code's calls are marked *.
//
//   Hot Delivery: in a fight, order one Cart Mart item with a listed delivery of 1 Minute or less (a Fight Ability
//     button, any number of times). It's paid at once (Karma, Loyalty Card off as usual) and a drone drops it on
//     the buyer's hex after the listed number of combat seconds*. Prime and Express Lane don't shorten it*.
//   Care Package: once per fight, a drone drops one item at once: one you own that's still on its way (a Cart Mart
//     order)*, or a Cart Mart item of 500 Karma or less with 1 Minute or less delivery, paid as usual.
//     Everything a fighter owns is already with them in a fight (the game has no "left at home"), so "an item you
//     own" means one you bought that hasn't arrived yet*.
//   Smuggler's Pockets: two hidden carry slots ("pocket-1", "pocket-2", engine/shop.js), each for one weapon that
//     would go in a hip holster or a sheath*. Loot never finds them (they aren't LOOT_RULES slots); drawing from
//     one takes half the usual draw time (rules.js drawSecondsOf reads `drawHalf`).
//   Fetch: when the GM begins a session, each Drone on standby (owned and not broken)* brings a random Cart Mart
//     item worth 10 Karma or less (35 with Advanced Lift). No weapons, grenades, ammo, attachments or Mechs*.
//
// In a fight every change to a character goes through courierChange(): it changes the fighter and emits
// { type: "courier", unitId, change } so the GM's computer can make the same change to the party roster
// (fight/courier.js, with applyCourierChange). Drops in the air: combat.state.courierDrops.
import { CATALOG, addCatalogLine, cartMartSells, discountedTotal, isLotteryItem, withLoyalty, POCKET_SLOTS, colorName } from "./shop.js";
import { ownsAbility } from "./abilities.js";
import { droneRecord } from "./drones.js";

export const HOT_DELIVERY = "bc:hot-delivery";
export const CARE_PACKAGE = "bc:care-package";
export const SMUGGLERS_POCKETS = "bc:smugglers-pockets";
export const FETCH = "ds:fetch";
export const COURIER_RULES = { hotSeconds: 60, careKarma: 500, fetchKarma: 10, fetchLiftKarma: 35, pocketDraw: 0.5 };
const EPS = 1e-9;

let uidCounter = 0;
const dropUid = () => `it-cd${Date.now().toString(36)}${(uidCounter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const firstColor = (item) => item.colors?.[0] || null;

// What one item costs this character (Loyalty Card: 20% off).
export const courierPrice = (c, item) => discountedTotal(item.price, withLoyalty(c, 0));

// Cart Mart items a drone can bring into a fight: 1 Minute or less, sold here. stock: as cartMartSells.
export function hotItems(c, stock = null, maxKarma = Infinity) {
  return CATALOG.filter((i) => !i.blackMarket && !i.mech && i.deliverySeconds <= COURIER_RULES.hotSeconds && cartMartSells(i, stock, c))
    .map((i) => ({ id: i.id, name: i.name, price: courierPrice(c, i), seconds: i.deliverySeconds, color: firstColor(i) }))
    .filter((i) => i.price <= maxKarma)
    .sort((a, b) => a.seconds - b.seconds || a.price - b.price || a.name.localeCompare(b.name));
}

// Care Package's choices: { key, name, ... }. "order:<orderId>:<line>" (on its way) or "buy:<catalogId>".
export function careChoices(c, stock = null) {
  const out = [];
  for (const o of c?.orders || []) {
    (o.lines || []).forEach((l, i) => { if (l.qty > 0) out.push({ key: `order:${o.id}:${i}`, name: `${l.color && l.color !== "Default" ? `${colorName(l.color)} ` : ""}${l.name} (on its way)`, order: o.id, index: i, line: { id: l.id, name: l.name, qty: 1, color: l.color || null } }); });
  }
  for (const i of hotItems(c, stock, COURIER_RULES.careKarma)) out.push({ key: `buy:${i.id}`, name: `${i.name} · ${i.price} Karma`, price: i.price, line: { id: i.id, name: i.name, qty: 1, color: i.color } });
  return out;
}

// The same change on any copy of the character (the fighter, the roster). False if it can't be made there.
// change: { karma?: +/-n, bought?: n, take?: { order, index, id }, add?: { line, uid } }
export function applyCourierChange(c, change) {
  if (!c || !change) return false;
  if (change.take) {
    const o = (c.orders || []).find((x) => x.id === change.take.order);
    const l = o?.lines?.[change.take.index];
    if (!l || l.id !== change.take.id || !(l.qty > 0)) return false;
    l.qty -= 1;
    if (l.qty <= 0) o.lines.splice(change.take.index, 1);
    if (!o.lines.length) c.orders = c.orders.filter((x) => x !== o);
    if (!c.orders.length) delete c.orders;
  }
  if (change.karma) c.karma = Math.max(0, (c.karma || 0) + change.karma);
  if (change.bought) c.itemsBought = Math.max(0, (c.itemsBought || 0) + change.bought);
  if (change.add) addCatalogLine(c, change.add.line, () => change.add.uid);
  return true;
}
function courierChange(combat, unit, change) {
  if (!applyCourierChange(unit.character, change)) return false;
  combat.emit({ type: "courier", unitId: unit.id, change });
  return true;
}
const stockOf = (combat) => combat.shopStock || null;

// ---------- Fight Ability buttons (engine/fightabilities.js adds these to its list) ----------
export const isCourierAbility = (id) => id === HOT_DELIVERY || id === CARE_PACKAGE;
export function courierFightOptions(combat, unit) {
  const c = unit.character;
  const out = [];
  if (ownsAbility(c, HOT_DELIVERY)) {
    const all = hotItems(c, stockOf(combat)), list = all.filter((i) => i.price <= (c.karma || 0)); // what they can pay for
    const flying = (combat.state.courierDrops || []).filter((d) => d.unitId === unit.id).length;
    const note = !all.length ? "nothing to order" : !list.length ? "not enough Karma" : null;
    out.push({ id: HOT_DELIVERY, label: "Hot Delivery", text: `order a Cart Mart item: a drone drops it on your hex${flying ? ` (${flying} on the way)` : ""}`, target: true, repeat: true,
      enabled: !note, ...(note ? { note } : {}), targets: list.map((i) => ({ id: i.id, name: `${i.name} · ${i.price} Karma · ${i.seconds} s` })) });
  }
  if (ownsAbility(c, CARE_PACKAGE)) {
    const used = Boolean(unit.used?.[CARE_PACKAGE]);
    const list = used ? [] : careChoices(c, stockOf(combat)).filter((x) => x.price == null || x.price <= (c.karma || 0));
    const note = used ? "used this fight" : !list.length ? "nothing to drop" : null;
    out.push({ id: CARE_PACKAGE, label: "Care Package", text: "a drone drops it on your hex at once", target: true,
      enabled: !note, ...(note ? { note } : {}), ...(used ? {} : { targets: list.map((x) => ({ id: x.key, name: x.name })) }) });
  }
  return out;
}

export function useCourierAbility(combat, unit, id, targetId) {
  const c = unit.character;
  const name = c.name;
  if (id === HOT_DELIVERY) {
    const item = hotItems(c, stockOf(combat)).find((i) => i.id === targetId);
    if (!item) return { ok: false, error: "Pick what to order." };
    if ((c.karma || 0) < item.price) return { ok: false, error: `That costs ${item.price} Karma; you have ${c.karma || 0}.` };
    courierChange(combat, unit, { karma: -item.price, bought: 1 });
    (combat.state.courierDrops ||= []).push({ unitId: unit.id, at: combat.state.time + item.seconds, price: item.price, line: { id: item.id, name: item.name, qty: 1, color: item.color } });
    combat.log(`${name}: Hot Delivery! ${item.name} ordered (${item.price} Karma). A Cart Mart drone drops it in ${item.seconds} s.`, { kind: "action", unitId: unit.id });
  } else if (id === CARE_PACKAGE) {
    if (unit.used?.[CARE_PACKAGE]) return { ok: false, error: "Care Package: used this fight." };
    const pick = careChoices(c, stockOf(combat)).find((x) => x.key === targetId);
    if (!pick) return { ok: false, error: "Pick what the drone brings." };
    if (pick.price != null && (c.karma || 0) < pick.price) return { ok: false, error: `That costs ${pick.price} Karma; you have ${c.karma || 0}.` };
    const add = { line: pick.line, uid: dropUid() };
    const change = pick.order ? { take: { order: pick.order, index: pick.index, id: pick.line.id }, add } : { karma: -pick.price, bought: 1, add };
    if (!courierChange(combat, unit, change)) return { ok: false, error: "That isn't on its way any more." };
    (unit.used ||= {})[CARE_PACKAGE] = true;
    combat.log(`${name}: Care Package! A Cart Mart drone drops the ${pick.line.name} on ${name}'s hex${pick.order ? "" : ` (${pick.price} Karma)`}.`, { kind: "action", unitId: unit.id });
  } else return { ok: false, error: "You don't have that Ability." };
  combat.emit({ type: "fight-ability", unitId: unit.id, id });
  return { ok: true };
}

// ---------- Hot Delivery drops (combat.js calls these from small hooks) ----------
function land(combat, drop) {
  const unit = combat.unit(drop.unitId);
  if (!unit) return;
  // It lands where they are now, down or not, and goes into their inventory*.
  courierChange(combat, unit, { add: { line: drop.line, uid: dropUid() } });
  combat.log(`A Cart Mart drone drops the ${drop.line.name} on ${unit.character.name}'s hex.`, { kind: "action", unitId: unit.id });
}
export function courierTick(combat) {
  const s = combat.state;
  if (s.status !== "running" || !s.courierDrops?.length) return;
  const due = s.courierDrops.filter((d) => d.at <= s.time + EPS);
  if (!due.length) return;
  s.courierDrops = s.courierDrops.filter((d) => !due.includes(d));
  for (const d of due) land(combat, d);
}
export function courierNextDelay(combat) {
  const s = combat.state;
  return (s.courierDrops || []).reduce((best, d) => Math.min(best, Math.max(0, d.at - s.time)), Infinity);
}
// Leaving the fight (the GM goes back to the lobby): drops still in the air land anyway*.
export function courierLandAll(combat) {
  const drops = combat.state.courierDrops || [];
  combat.state.courierDrops = [];
  for (const d of drops) land(combat, d);
}
// Reset Combat (a rematch): drops still in the air are called off and paid back*.
export function courierReset(combat) {
  const drops = combat.state.courierDrops || [];
  combat.state.courierDrops = [];
  for (const d of drops) {
    const unit = combat.unit(d.unitId);
    if (unit) courierChange(combat, unit, { karma: d.price, bought: -1 });
  }
}

// ---------- Smuggler's Pockets ----------
export const hasPockets = (c) => ownsAbility(c, SMUGGLERS_POCKETS);
// A gun view (combat.js guns()) for a weapon in a hidden pocket: half the draw time.
export const pocketWeapon = (w, slot) => (w && POCKET_SLOTS.includes(slot) ? { ...w, drawHalf: true } : w);

// ---------- Fetch (the GM's computer, at Begin Session) ----------
export const fetchLimit = (c) => (ownsAbility(c, "ds:advanced-lift") ? COURIER_RULES.fetchLiftKarma : COURIER_RULES.fetchKarma);
export const standbyDrones = (c) => { const r = droneRecord(c); return Math.max(0, r.have - r.broken); };
export function fetchPool(c) {
  const limit = fetchLimit(c);
  return CATALOG.filter((i) => !i.blackMarket && !isLotteryItem(i) && !i.ammo && !i.attachment && !i.mech && i.price > 0 && i.price <= limit);
}
// Adds the items to the character; returns their names ([] if nothing). Once per session.
export function runFetch(c, { session = null, rng = Math.random } = {}) {
  if (!ownsAbility(c, FETCH)) return [];
  if (session != null && c.fetchSession === session) return [];
  const n = standbyDrones(c);
  const pool = fetchPool(c);
  if (session != null) c.fetchSession = session;
  const got = [];
  for (let k = 0; k < n && pool.length; k += 1) {
    const item = pool[Math.floor(rng() * pool.length) % pool.length];
    const color = item.colors?.length ? item.colors[Math.floor(rng() * item.colors.length) % item.colors.length] : null;
    addCatalogLine(c, { id: item.id, name: item.name, qty: 1, color });
    got.push(item.name);
  }
  return got;
}
// "Playing Cards, Wrench and Goldfish"
export const listNames = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
