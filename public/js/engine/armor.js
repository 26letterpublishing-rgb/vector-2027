// Armor (02 Complication Phase / Core Rules Advanced / "Armor and HP Icons -
// Final Rules", plus Jason's rulings of 2026-11-28).
//
// Armor is Shell (□) and Shield (△) points worn in four slots. Each point has
// a Threshold. A hit goes through the intact points in this order, then on
// to Stability ○ and Core ✕:
//   1. Chest, in the order the item lists its points ("5S 1T 3T 7S")
//   2. Arms, Legs and Feet combined: every Shield first, then every Shell, each
//      group highest Threshold first (Jason: arms 12T + 3S 3S 3S and legs
//      4T 4T + 5S 5S → 12T 4T 4T 5S 5S 3S 3S 3S)
//   3. Head, in the order listed
// (Later, attacks will be able to target an area or bypass armor.)
//
//   □ Shell   below its Threshold: absorbs the hit, stays intact.
//             at or above: breaks; the damage above its Threshold carries on.
//   △ Shield  below its Threshold: absorbs the hit, stays intact.
//             at or above: breaks and stops the rest of that hit.
// Each hit is resolved on its own; damage below a Threshold never adds up
// between hits. A broken point stays broken until it's repaired (a repair
// system comes later).

// A third kind, for NPCs only: extra Stability ○ (extrastability.js), under everything worn. Any hit that reaches it
// breaks at least one; the damage above its Threshold carries on.
import { isExtra } from "./extrastability.js";
import { isSix } from "./sixball.js"; // the Existential 6 Ball: on the next HP icon

// Feet (Jason, 2026-12-08: "I don't like how you have to take off your pants to put on shoes." "Add Feet"): shoes and
// boots have their own slot; in a fight Feet armor joins Arms and Legs*.
export const ARMOR_SLOTS = ["chest", "arms", "legs", "feet", "head"];
export const SLOT_NAMES = { chest: "Chest", arms: "Arms", legs: "Legs", feet: "Feet", head: "Head", skin: "Natural Square Armor" };

// "5S 1T 3T 7S" → [{ shape: "shell", threshold: 5 }, { shape: "shield", threshold: 1 }, …]
export function parseArmor(text) {
  return String(text || "").trim().split(/[\s,]+/).filter(Boolean).map((tok) => {
    const m = /^(\d+)\s*([ST])$/i.exec(tok);
    if (!m) throw new Error(`"${tok}" isn't an armor point (use e.g. 5S for a Shell or 3T for a Shield).`);
    const threshold = Number(m[1]);
    if (!(threshold > 0)) throw new Error(`"${tok}": a Threshold must be at least 1.`);
    return { shape: m[2].toUpperCase() === "S" ? "shell" : "shield", threshold };
  });
}

export const pointText = (p) => `${p.threshold}${p.shape === "shell" ? "S" : "T"}`;
export const pointIcon = (p) => (p.shape === "shell" ? "□" : p.shape === "stability" ? "○" : isSix(p) ? "6 Ball " : "△");

// The order a hit meets the worn armor. worn = { chest, arms, legs, head },
// each [{ shape, threshold, broken? }] (or absent). Returns every point as
// { slot, index, shape, threshold, broken }, broken ones included (they keep
// their place on the sheet; a hit just passes them).
export function armorTrack(worn = {}) {
  const tag = (slot) => (worn[slot] || []).map((p, index) => ({ slot, index, shape: p.shape, threshold: p.threshold, broken: Boolean(p.broken), ...(p.over ? { over: p.over } : {}) }));
  const limbs = [...tag("arms"), ...tag("legs"), ...tag("feet")];
  const strongest = (a, b) => b.threshold - a.threshold; // stable: arms before legs on a tie
  return [
    // A Mech's armor sits in front of everything, in its listed order.
    ...tag("mech"),
    ...tag("chest"),
    ...limbs.filter((p) => p.shape === "shield").sort(strongest),
    ...limbs.filter((p) => p.shape === "shell").sort(strongest),
    ...tag("head"),
    // Natural Square Armor (Cyborg Ninja): last, under everything worn.
    ...tag("skin"),
    ...tag("six"),
    ...tag("extra"),
  ];
}

// One hit against the track. Returns { remaining, broke: [point], stoppedBy, through }
// where remaining is the damage that goes on to Stability and Core, and through
// what got past the armor (more, when extra Stability took some of it).
// covers(point) can leave a point out (an attack it doesn't protect against).
// opts.piercing (Jason, 2026-11-29): the hit meets only the first intact
// piece. A Shell it breaks lets everything left go straight to Stability /
// Core, skipping the rest of the armor; a Shield works as usual.
export function resolveArmorHit(track, damage, covers = () => true, opts = {}) {
  let left = Math.max(0, Math.floor(Number(damage) || 0));
  const broke = [];
  let stoppedBy = null;
  let through = null, pierced = false;
  for (const p of track) {
    if (!left) break;
    if (p.broken) continue;
    if (isSix(p)) {                                                    // on an HP icon: no attack skips it
      if (left < p.threshold) { stoppedBy = p; left = 0; break; }
      through ??= left;
      broke.push(p);
      left -= p.threshold;
      continue;
    }
    if (isExtra(p)) {                                                  // HP, not armor: no attack skips it
      through ??= left;
      broke.push(p);
      left = Math.max(0, left - p.threshold);
      continue;
    }
    if (pierced || !covers(p)) continue;
    // Bullwhip: half damage against Shields (halved before the Threshold).
    const vs = opts.shieldHalf && p.shape === "shield" ? left / 2 : left;
    if (vs < p.threshold) { stoppedBy = p; left = 0; break; }          // absorbed, stays intact
    broke.push(p);
    if (p.shape === "shield") { stoppedBy = p; left = 0; break; }      // breaks, stops the hit
    left -= p.threshold;                                               // Shell: the excess carries on
    if (opts.piercing) pierced = true;                                 // piercing: past the first Shell, straight through
  }
  return { remaining: left, broke, stoppedBy, through: through ?? left };
}

// Apply a hit to worn armor (mutates `worn`, marking broken points).
export function hitArmor(worn, damage, covers, opts = {}) {
  const track = armorTrack(worn);
  const result = resolveArmorHit(track, damage, covers, opts);
  for (const p of result.broke) worn[p.slot][p.index].broken = true;
  return result;
}

// The history's line about the armor (null when they had none left).
export function armorLogLine(before, armor) {
  if (!before.some((p) => !p.broken && !isExtra(p))) return null;
  const broke = armor.broke.filter((p) => !isExtra(p)).map((p) => `${pointIcon(p)}${p.threshold}`);
  return `Armor: ${broke.length ? `broke ${broke.join(" ")}` : "nothing broke"}${armor.stoppedBy && !armor.remaining ? ` · ${pointIcon(armor.stoppedBy)}${armor.stoppedBy.threshold} stopped the hit` : ""} · ${armor.through} got through`;
}

// Intact points, for display ("6 of 8 armor points").
export function armorCount(worn = {}) {
  const track = armorTrack(worn);
  return { intact: track.filter((p) => !p.broken).length, total: track.length };
}
