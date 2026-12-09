// Called Shot (Jason, 2026-12-07/08). "we need to add a called shot option that unlocks at melee 3 or Firearms 3.
// it allows you to target specific armor or an exposed area. doing so eliminates all multipliers and requires a
// critical success." "called shots also double preparation time." Jason OK'd the details (2026-12-08: "Those rules
// look right"):
//   - Melee 3 opens it for Punches and melee weapons; Firearms 3 for gun shots. Each comes with an unlock card.
//   - You pick one armor piece, and the hit meets only that piece. "Exposed area" shows only when a slot has no
//     armor, or its armor is all broken; a hit there goes straight to the body.
//   - Only a critical To-Hit hits. The damage is the plain dice, with no multipliers at all.
//   - No Called Shots on Mechs.
// Mine (*): damage left over after the chosen piece (a broken Shell's excess) goes on to Stability and Core,
// skipping every other piece; Feet counts as its own piece; Natural Square Armor (skin) still protects; the
// Core penalty still comes off (it isn't a multiplier); no Called Shot with Full Auto, bursts, Both Barrels,
// Fan the Hammer, Suppressing Fire, cones, rail lines or Ground Pound (one aimed hit only).
import { ARMOR_SLOTS, SLOT_NAMES } from "./armor.js";
import { skillLevel } from "./rules.js";
import { wornArmor } from "./shop.js";

export const CALLED_RULES = { meleeLevel: 3, firearmsLevel: 3, prepFactor: 2 };
export const EXPOSED = "exposed";

// Which Skill opens a Called Shot for this attack.
export const calledSkill = (kind) => (kind === "fire" || kind === "gun" ? "Firearms" : "Melee");
export const calledLevel = (kind) => (calledSkill(kind) === "Firearms" ? CALLED_RULES.firearmsLevel : CALLED_RULES.meleeLevel);
export function canCall(character, kind) {
  return Boolean(character) && skillLevel(character, calledSkill(kind)) >= calledLevel(kind);
}

export const slotName = (slot) => (slot === EXPOSED ? "Exposed area" : SLOT_NAMES[slot] || slot);

// The places a Called Shot can aim at on this character: each slot with an intact armor point, then the
// exposed area when some slot is bare (no armor, or all of it broken).
export function calledTargets(character) {
  const worn = wornArmor(character) || {};
  const out = [];
  let bare = false;
  for (const slot of ARMOR_SLOTS) {
    const points = worn[slot] || [];
    const intact = points.filter((p) => !p.broken);
    if (intact.length) out.push({ slot, name: SLOT_NAMES[slot], intact: intact.length, total: points.length });
    else bare = true;
  }
  if (bare) out.push({ slot: EXPOSED, name: "Exposed area", intact: 0, total: 0 });
  return out;
}

// Check a choice's Called Shot. Returns { slot } (or { slot: null } when none was asked for) or { error }.
// multi: the attack would hit more than once or more than one person.
export function calledFor(combat, unit, target, kind, slot, { multi = false } = {}) {
  if (!slot) return { slot: null };
  if (!canCall(unit.character, kind)) return { error: `Called Shot needs ${calledSkill(kind)} ${calledLevel(kind)}.` };
  if (!target?.character) return { error: "A Called Shot needs someone to aim at." };
  if (combat.inMech(target)) return { error: "No Called Shots on a Mech." };
  if (multi) return { error: "A Called Shot is one aimed hit: not with bursts, Full Auto, cones or lines." };
  if (!calledTargets(target.character).some((t) => t.slot === slot)) return { error: `${target.character.name} has nothing to aim at there.` };
  return { slot };
}

// "called shots also double preparation time."
export function calledTiming(timing) {
  if (!timing?.preparation) return timing;
  const extra = timing.preparation.seconds * (CALLED_RULES.prepFactor - 1);
  return {
    ...timing,
    preparation: { ...timing.preparation, seconds: timing.preparation.seconds + extra, causes: [...(timing.preparation.causes || []), "Called Shot ×2"] },
    total: timing.total + extra,
  };
}

// Which armor points a Called Shot's hit meets: only the chosen slot's (none for the exposed area); Natural
// Square Armor still counts. other: the attack's own filter (e.g. ignores Shields), kept.
export function calledCovers(slot, other) {
  return (p) => (p.slot === slot || p.slot === "skin") && (!other || other(p));
}
