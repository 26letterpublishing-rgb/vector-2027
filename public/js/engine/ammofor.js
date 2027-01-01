// What each ammo is for (Jason, 2026-12-08: "It should be more clear what ammo is used for in their descriptions so
// players don't accidently purchase the wrong thing"). Cart Mart and the Black Market show a line under every ammo:
// which guns take it, and whether the shopper owns one*.
import { WEAPONS, AMMO } from "./config.js";

const base = (type) => String(type || "").replace(/^AMP-/, ""); // Amp rounds load into the same guns
const gunOf = (w) => (w.parent ? WEAPONS[w.parent] || w : w); // a gun's modes and underbarrels count as the gun
const PLURAL = { SMG: "SMGs", Heavy: "heavy guns" };
const plural = (type) => PLURAL[type] || `${type.toLowerCase()}s`;
const list = (names) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

// The guns (by name) that fire this ammo.
export function gunsFor(type) {
  const t = base(type);
  const names = [];
  for (const w of Object.values(WEAPONS)) if ((w.ammo === t || w.ammoPerSwing === t) && !names.includes(gunOf(w).name)) names.push(gunOf(w).name);
  return names;
}

// Every ammo type a held gun loads (its own and its modes' / underbarrel's).
// And what each swing burns (Rocket Hammer). Cart Mart sells ammo by this (shop.js cartMartSells).
export function ammoOfGun(id) {
  const w = WEAPONS[id];
  if (!w) return [];
  const under = [].concat(w.underbarrel || []).map((u) => WEAPONS[u]?.ammo);
  const modes = Object.values(WEAPONS).filter((m) => m.parent === id).map((m) => m.ammo);
  return [w.ammo, w.ammoPerSwing, ...under, ...modes].filter(Boolean);
}

// "Uses Pistol Ammo." under a weapon's description in Cart Mart (Jason, 2027-01-01). "" when it takes none.
export function usesAmmo(id) {
  const names = [...new Set(ammoOfGun(id))].filter((t) => t !== "BAT").map((t) => AMMO[t] || t); // a battery is never bought
  return names.length ? `Uses ${list(names)}.` : "";
}

// { mine: [names of the shopper's guns that take it], text }
export function ammoFit(type, character = null) {
  const t = base(type);
  if (t === "MRK") {
    const mech = (character?.items || []).some((i) => i.mech);
    return { mine: mech ? ["Mech"] : [], text: character && !mech ? "For Mechs. You don't have one." : "For Mechs." };
  }
  const guns = gunsFor(t);
  const types = [...new Set(Object.values(WEAPONS).filter((w) => w.ammo === t || w.ammoPerSwing === t).map((w) => gunOf(w).type))];
  // A few guns: by name. Many of one kind: "For pistols." ("most pistols" when some pistols take something else).
  const others = types.length === 1 && Object.values(WEAPONS).some((w) => !w.parent && w.type === types[0] && w.ammo !== t);
  const forText = guns.length <= 3 || types.length !== 1 ? `For the ${list(guns)}.` : `For ${others ? "most " : ""}${plural(types[0])}.`;
  if (!character) return { mine: [], text: forText };
  const mine = [...new Set((character.items || []).filter((i) => i.weapon && ammoOfGun(i.weapon).includes(t)).map((i) => i.name || WEAPONS[i.weapon].name))];
  return { mine, text: mine.length ? `Fits your ${list(mine)}.` : `${forText} None of your weapons use it.` };
}
