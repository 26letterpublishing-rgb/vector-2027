// NPC gear and Threshold (Jason, 2026-12-08): "When the GM creates an NPC they need to be able to set the characters
// Threshold and give them a weapon." "One weapon per NPC, but allow GMs to equip them with Armor/clothing as well."
// "after an NPC is created, the GM can give the NPCs gear and adjust their threshold. If that character is in the middle
// of combat, it's updated (no additional option in the combat menu, only the GMs NPC tab.)" npcgear-preview.html is the
// approved preview.
// On the template:
//   threshold: a whole number (the HP Threshold, exactly) or null/absent (auto from Health, as before)
//   stability: extra Stability marks on top of the usual 10 (extrastability.js), or null/absent (none)
//   weapon:    { from: "cm" | "bm", id } (a Cart Mart weapon or a Black Market weapon) or null
//   wear:      { head|chest|arms|legs|feet: Cart Mart catalog id, a Black Market id, or "custom:<points>" }
// Custom armor (Jason, 2026-12-08: "npcs will need an option for the gm to customize specific body part armor"): the GM
// types the points for one body part, e.g. "99T 99T 5S" or "99Tx6" (×N repeats a point).
// Everything the GM gives is marked npcGear, so a later change swaps only the GM's own pieces.
import { CATALOG, catalogItem, addCatalogLine, wearItem } from "./shop.js";
import { ARMOR_SLOTS, parseArmor } from "./armor.js";
import { WEAPONS, AMMO } from "./config.js";
import { EXTRA_STABILITY_MAX, setExtra } from "./extrastability.js";
import { BM_SHOP_ITEMS, BM_WEAPONS, BM_AMMO } from "./bmweapondefs.js";
import { BM_WEAR } from "./blackmarket.js";

export const NPC_WEAR_ORDER = ["head", "chest", "arms", "legs", "feet"];
export const NPC_THRESHOLD_MAX = 999;
// *Spare magazines that come with a gun, so the NPC can reload.
export const NPC_SPARE_MAGS = 2;

export const NPC_CM_WEAPONS = CATALOG.filter((c) => c.category === "Weapons" && !c.blackMarket);
export const NPC_BM_WEAPONS = BM_SHOP_ITEMS.filter((i) => i.kind === "weapon" && BM_WEAPONS[i.weapon] && BM_WEAPONS[i.weapon].kind !== "mine");
// Quick NPC's two menus (Jason, 2026-12-28): only basic gear, by Cart Mart catalog id.
export const QUICK_WEAPONS = ["officer-9", "m2911", "ultraheavy-pistol", "combat-rifle", "varmint-rifle", "combat-shotgun", "shortstop-bullpup", "standard-knife", "katana"];
export const QUICK_CHEST = ["trench-coat", "security-vest", "kevlar-vest"];
// Cart Mart pieces, then the Black Market's (bm: true).
export const npcWearChoices = (slot) => (ARMOR_SLOTS.includes(slot) ? [...CATALOG.filter((c) => c.slot === slot), ...BM_WEAR.filter((i) => i.slot === slot).map((i) => ({ ...i, bm: true }))] : []);
const wearChoice = (slot, id) => npcWearChoices(slot).find((c) => c.id === id) || null;
const wearId = (item) => item?.npcCustom || item?.catalogId || item?.blackMarket || null;

export const CUSTOM_PREFIX = "custom:";
export const MAX_CUSTOM_POINTS = 20;
export const isCustomWear = (id) => typeof id === "string" && id.startsWith(CUSTOM_PREFIX);
// "99Tx6 5S" → the points (throws with a plain message when it can't read them).
export function parseNpcArmor(text) {
  // "99T x6" (a space before the ×N) reads the same as "99Tx6".
  const joined = String(text || "").trim().replace(/(\d\s*[ST])\s*([x×*])\s*(\d)/gi, "$1$2$3");
  const tokens = joined.split(/[\s,]+/).filter(Boolean).flatMap((tok) => {
    const m = /^(\d+\s*[ST])\s*[x×*]\s*(\d+)$/i.exec(tok);
    if (!m) return [tok];
    const n = Number(m[2]);
    if (!(n >= 1 && n <= MAX_CUSTOM_POINTS)) throw new Error(`"${tok}": repeat a point 1 to ${MAX_CUSTOM_POINTS} times.`);
    return Array(n).fill(m[1].replace(/\s+/g, ""));
  });
  const points = parseArmor(tokens.join(" "));
  if (points.length > MAX_CUSTOM_POINTS) throw new Error(`At most ${MAX_CUSTOM_POINTS} points on one body part.`);
  if (points.some((p) => p.threshold > 999)) throw new Error("A Threshold goes up to 999.");
  return points;
}

// The listing behind a template's weapon ({ ...listing, bm }) or null.
export function npcWeaponListing(ref) {
  if (!ref?.id) return null;
  if (ref.from === "bm") { const i = NPC_BM_WEAPONS.find((x) => x.id === ref.id); return i ? { ...i, bm: true } : null; }
  return NPC_CM_WEAPONS.find((x) => x.id === ref.id) || null;
}
const weaponKey = (ref) => (ref?.id ? `${ref.from === "bm" ? "bm" : "cm"}:${ref.id}` : null);

// Problems with the gear part of a template (null when fine).
export function npcGearError(t) {
  if (t.threshold != null && !(Number.isInteger(t.threshold) && t.threshold >= 1 && t.threshold <= NPC_THRESHOLD_MAX)) return `HP Threshold is a whole number from 1 to ${NPC_THRESHOLD_MAX}.`;
  if (t.stability != null && !(Number.isInteger(t.stability) && t.stability >= 0 && t.stability <= EXTRA_STABILITY_MAX)) return `Extra Stability is a whole number from 0 to ${EXTRA_STABILITY_MAX}.`;
  if (t.weapon && !npcWeaponListing(t.weapon)) return "Unknown weapon.";
  for (const [slot, id] of Object.entries(t.wear || {})) {
    if (isCustomWear(id)) {
      if (!ARMOR_SLOTS.includes(slot)) return "Unknown body part.";
      try { parseNpcArmor(id.slice(CUSTOM_PREFIX.length)); } catch (e) { return `Custom armor (${slot}): ${e.message}`; }
    } else if (id && !npcWearChoices(slot).some((c) => c.id === id)) return "Unknown armor or clothing.";
  }
  return null;
}

let uidCount = 0;
const npcUid = () => `npc-it-${Date.now().toString(36)}${(uidCount++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const CARRY = { holster: "hip-left", back: "back", sheath: "sheath", bag: "bag" };

// One new item from the catalog, marked as the GM's.
function catalogPiece(c, id) {
  const before = new Set(c.items);
  addCatalogLine(c, { id, qty: 1, name: catalogItem(id).name }, npcUid);
  const item = c.items.find((i) => !before.has(i)) || c.items.find((i) => i.catalogId === id);
  if (item) item.npcGear = true;
  return item;
}

// Puts the template's gear and Threshold on a character (a new NPC, or one already in a fight).
// Pieces that didn't change are left alone (their damage, rounds and so on stay); a GM piece that changed goes away and
// the new one arrives whole and loaded*. Returns { weaponFrom, weaponTo } (uids) when the weapon changed, for the fight
// to move it into the NPC's hand*.
export function applyNpcGear(c, t) {
  c.items ||= [];
  c.worn ||= {};
  if (Number.isInteger(t.threshold)) c.fixedThreshold = t.threshold; else delete c.fixedThreshold;
  setExtra(c, t.stability);

  for (const slot of ARMOR_SLOTS) {
    const want = t.wear?.[slot] || null;
    const cur = c.worn[slot] ? c.items.find((i) => i.uid === c.worn[slot]) : null;
    if (cur && wearId(cur) === want) continue;
    if (!cur && !want) continue;
    delete c.worn[slot];
    if (cur?.npcGear) c.items = c.items.filter((i) => i !== cur);
    const pick = want && !isCustomWear(want) && wearChoice(slot, want);
    if (isCustomWear(want)) {
      let points = [];
      try { points = parseNpcArmor(want.slice(CUSTOM_PREFIX.length)); } catch { points = []; }
      const item = { kind: "Item", name: "Custom armor", amount: 1, uid: npcUid(), slot, color: null, points, npcGear: true, npcCustom: want };
      c.items.push(item);
      wearItem(c, slot, item.uid);
    } else if (pick?.bm) {
      const item = { kind: "Item", name: pick.name, amount: 1, blackMarket: pick.id, uid: npcUid(), slot, color: null, points: pick.armor.map((p) => ({ ...p })), npcGear: true };
      c.items.push(item);
      wearItem(c, slot, item.uid);
    } else if (pick) {
      const item = catalogPiece(c, want);
      if (item?.uid) wearItem(c, slot, item.uid);
    }
  }

  const key = weaponKey(t.weapon);
  const old = c.items.find((i) => i.npcGear && i.npcWeapon);
  if ((old?.npcWeapon || null) === key) return { weaponFrom: null, weaponTo: null };
  if (old) {
    for (const [slot, uid] of Object.entries(c.worn)) if (uid === old.uid) delete c.worn[slot];
    c.items = c.items.filter((i) => i !== old && !(i.npcGear && i.npcAmmo));
  }
  const listing = npcWeaponListing(t.weapon);
  let item = null;
  if (listing?.bm) {
    const w = BM_WEAPONS[listing.weapon];
    item = { kind: "Item", name: listing.name, amount: 1, blackMarket: listing.id, uid: npcUid(), slot: { hip: "holster", back: "back", sheath: "sheath", bag: "bag" }[w.carry || "hip"], weapon: w.id, color: null };
    if (w.magazine) item.mag = w.magazine;
    item.npcGear = true;
    c.items.push(item);
  } else if (listing) item = catalogPiece(c, listing.id);
  if (item) {
    item.npcWeapon = key;
    if (item.uid && CARRY[item.slot]) wearItem(c, CARRY[item.slot], item.uid);
    // Spare rounds for a gun*.
    const w = WEAPONS[item.weapon];
    if (w?.ammo && w.magazine) {
      c.items.push({ kind: "Item", name: AMMO[w.ammo] || BM_AMMO[w.ammo] || `${w.ammo} rounds`, ammo: w.ammo, amount: w.magazine * NPC_SPARE_MAGS, npcGear: true, npcAmmo: true });
    }
  }
  return { weaponFrom: old?.uid || null, weaponTo: item?.uid || null };
}
