// Cyborg Ninja Class Abilities in fights (Jason, 2026-12-06; the list is in engine/classabilities.js).
// Pure helpers; combat.js, rules.js and shop.js call them. No imports from those files (they import this).
import { cyberCount } from "./cybernetics.js";

export const NINJA_RULES = {
  deflectMax: 8,     // Blade Deflect: +8 Dodge vs bullets, back to +0 after a successful Dodge, +1 per Decision fill
  heatToHit: 2,      // Heat Vision: +2 To-Hit with firearms
  skinShells: 5,     // Natural Square Armor: 5 Shells at the Stability Threshold
};
// Bladed melee weapons (Blade Deflect)*. Not the hammers, maul, staff, whip or riot shield.
export const BLADED = new Set(["katana", "standard-knife", "masterwork-nodachi", "spear", "chainsaw", "twin-daggers", "pyroclastic-katana", "machete", "hum-blade"]);

const owns = (c, id) => (c?.abilities || []).some((a) => (a.id || a.name) === id);
export const hasHiddenHolsters = (c) => owns(c, "cn:hidden-holsters");
export const hasHeatVision = (c) => owns(c, "cn:heat-vision");
export const hasNaturalArmor = (c) => owns(c, "cn:natural-square-armor");
export const hasBladeDeflect = (c) => owns(c, "cn:blade-deflect");
// Hurt Me More needs the Pain Editor still installed.
export const hasHurtMeMore = (c) => owns(c, "cn:hurt-me-more") && cyberCount(c, "pain-editor") > 0;

// A bullet: a gun's shot (not a Mech's weapons, rockets or grenades).
export const isBullet = (pf) => Boolean(pf) && pf.kind === "gun" && !pf.mech && !pf.rocket;

// Natural Square Armor: the Shells, kept on the character so breaks last the fight. Thresholds follow the
// Stability Threshold as it changes.
export function skinArmor(c, threshold) {
  if (!hasNaturalArmor(c)) return null;
  const t = Math.max(1, Math.floor(Number(threshold) || 1));
  const old = Array.isArray(c.skinArmor) ? c.skinArmor : [];
  c.skinArmor = Array.from({ length: NINJA_RULES.skinShells }, (_, i) => ({ shape: "shell", threshold: t, broken: Boolean(old[i]?.broken) }));
  return c.skinArmor;
}
// Every fight starts with them whole.
export function mendSkin(c) {
  for (const p of c?.skinArmor || []) p.broken = false;
}

// "Core −3" / "Core +3" (Hurt Me More turns the penalty into a bonus).
export const coreSigned = (penalty) => (penalty > 0 ? `−${penalty}` : `+${-penalty}`);
