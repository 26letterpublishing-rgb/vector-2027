// White Phosphorus (Black Courier; Jason, 2026-12-24): fire weapons this character buys from now on, at Cart Mart or
// on the Black Market, have no Fire Intensity cap. It's on the weapon for good (item.whitePhos), whoever carries it.
// Weapons bought before it, and grenades, keep the cap. The rest of the fire rules: setOnFire / tickFire in combat.js.
import { FIRE_RULES } from "./config.js";

export const WHITE_PHOS = "bc:white-phosphorus";
const owns = (c) => (c?.abilities || []).some((a) => (a.id || a.name) === WHITE_PHOS);

// Can this weapon set people On Fire? (weapons: the table with its underbarrel modes, e.g. the Hydra's Flame.)
const burns = (w) => Boolean(w && w.kind !== "grenade" && w.kind !== "mine" && (w.fire || w.critFire));
export const canBurn = (w, weapons = {}) => burns(w) || [].concat(w?.underbarrel || []).some((id) => w?.kind !== "grenade" && burns(weapons[id]));
// Does a weapon this character buys now get it?
export const whitePhosFor = (c, w, weapons) => owns(c) && canBurn(w, weapons);

// Intensity after more fire: a normal weapon never takes it past 5, but never lowers a bigger fire either.
export const addFire = (now, add, uncapped) => (uncapped ? now + add : Math.max(now, Math.min(FIRE_RULES.max, now + add)));
// Intensity after a burn: above 5 it halves (rounded down); from 5 down, −1 (−3 if prone).
export const fireAfter = (n, prone) => (n > FIRE_RULES.max ? Math.floor(n / 2) : n - (prone ? FIRE_RULES.dropProne : FIRE_RULES.drop));
