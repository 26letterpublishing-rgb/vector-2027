// Aftermarket (Black Courier; Jason, 2026-12-08, preview public/weaponbuffs-preview.html). Weapons the party buys,
// at Cart Mart or on the Black Market, can arrive with permanent buffs. Four rolls, 1 in 6 each, so one weapon can
// get all four:
//   mult    ×1.5, its own multiplier on every hit
//   amp     Amp ×1.2, multiplied with the other Amps
//   dice    twice the damage dice (2d6 → 4d6)
//   bigger  damage dice one size bigger (d4 → d6 → d8 → d10 → d12 → d20, max d20)
// Every Black Courier in the party with Aftermarket rolls separately: a buff lands if any of them hits. How many had
// it is noted when the weapon is bought (weapons bought before it was unlocked stay plain); the dice are rolled when
// it's delivered, so a player's phone never knows in advance. Players never see a roll: a weapon that got nothing
// arrives as normal; one that got lucky arrives with a line saying what it got.
// Not for grenades, weapons with no damage (Flashbang, Smoke) or mines; d20 weapons can't get bigger dice.
// item.aftermarket = { mult?, amp?, dice?, bigger? } (true for each buff it got).

export const AFTERMARKET = { id: "bc:aftermarket", chance: 1 / 6, mult: 1.5, amp: 1.2 };
export const AFTERMARKET_KEYS = ["mult", "amp", "dice", "bigger"];
const STEPS = [4, 6, 8, 10, 12, 20];
const bigger = (s) => { const i = STEPS.indexOf(s); return i >= 0 && i < STEPS.length - 1 ? STEPS[i + 1] : s; };

const owns = (c) => (c?.abilities || []).some((a) => (a.id || a.name) === AFTERMARKET.id);
// How many rolls each buff gets: one per party member with Aftermarket.
export const aftermarketRolls = (party) => (party || []).filter(owns).length;

// Can this weapon get buffs at all?
export function canBuff(w) {
  return Boolean(w && w.kind !== "grenade" && w.kind !== "mine" && (w.damageDice || []).length);
}
// Roll the buffs for one weapon: null when it got none.
export function rollAftermarket(w, rolls, rng = Math.random) {
  if (!rolls || !canBuff(w)) return null;
  const out = {};
  for (const key of AFTERMARKET_KEYS) {
    if (key === "bigger" && w.damageDice.every((s) => s >= 20)) continue;
    let hit = false;
    for (let i = 0; i < rolls; i += 1) if (rng() < AFTERMARKET.chance) hit = true;
    if (hit) out[key] = true;
  }
  return Object.keys(out).length ? out : null;
}

// A weapon's damage dice with its buffs.
export function aftermarketDice(dice, am) {
  let out = [...(dice || [])];
  if (am?.dice) out = [...out, ...out];
  if (am?.bigger) out = out.map(bigger);
  return out;
}
// An attack profile with the weapon's buffs (the dice now; the ×1.5 and the Amp when damage is worked out).
export function withAftermarket(profile, am) {
  if (!am) return profile;
  return { ...profile, damageDice: aftermarketDice(profile.damageDice, am), aftermarket: am };
}
// The ×1.5 (a named multiplier) and the Amp ×1.2 for a hit with that profile.
export const aftermarketMult = (pf) => (pf?.aftermarket?.mult ? { key: "aftermarket", label: "Aftermarket", value: AFTERMARKET.mult } : null);
export function aftermarketAmp(pf, own = {}) {
  if (!pf?.aftermarket?.amp) return own;
  const amp = Math.round((own.amp || 1) * AFTERMARKET.amp * 10000) / 10000;
  return { amp, ampName: [own.ampName, "Aftermarket"].filter(Boolean).join(" · ") };
}

// Text: "2d8" style, the sheet's tags, and the line shown after delivery.
export function diceText(dice) {
  const c = new Map();
  for (const s of dice || []) c.set(s, (c.get(s) || 0) + 1);
  return [...c].map(([s, n]) => `${n}d${s}`).join(" + ");
}
export function aftermarketTags(am) {
  if (!am) return [];
  return [am.mult && { key: "mult", text: `×${AFTERMARKET.mult} damage` }, am.amp && { key: "amp", text: `Amp ×${AFTERMARKET.amp}` },
    am.dice && { key: "dice", text: "2× dice" }, am.bigger && { key: "bigger", text: "bigger dice" }].filter(Boolean);
}
export function aftermarketLine(name, am, w) {
  if (!am) return "";
  const parts = [];
  if (am.mult) parts.push(`×${AFTERMARKET.mult} damage`);
  if (am.amp) parts.push(`Amp ×${AFTERMARKET.amp}`);
  if (am.dice || am.bigger) {
    const what = am.dice && am.bigger ? "twice the damage dice, one size bigger" : am.dice ? "twice the damage dice" : "bigger damage dice";
    const base = w?.damageDice || [];
    parts.push(base.length ? `${what} (${diceText(base)} → ${diceText(aftermarketDice(base, am))})` : what);
  }
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  return `Your ${name} came with ${list}. It's yours for good.`;
}
