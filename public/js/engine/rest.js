// Resting (Jason, 2026-11-29). A player asks the GM for a rest from their
// Vitals tab; when the GM approves, the time passes and EVERY player
// character rests:
//   1 hour  - Exertion restored
//   4 hours - Exertion restored, +5 Core ✕, no Stability (Jason, 2026-12-20; was 5 HP, Core first)
//   6 hours - Exertion restored, + HP equal to their HTH Rating
//   8 hours - Exertion restored, HP full
// HP here means Stability ○ and Core ✕ marks (never armor): Core heals
// first, then Stability (6 and 8 hours). Lost marks never heal on their own after a fight (but Earth: engine/earth.js).
import { CONFIG } from "./config.js";
import { attributeRating, exertionMax } from "./rules.js";

export const REST_RULES = {
  // Jason: "Willpower 4 unlocks."
  needWil: 4,
  hours: [1, 4, 6, 8],
};

export function canRest(c) {
  return Boolean(c?.attributes?.WIL?.visible) && attributeRating(c, "WIL") >= REST_RULES.needWil;
}

// How many marks a rest of this length heals (Infinity = all of them).
export function restHeal(c, hours) {
  if (hours >= 8) return Infinity;
  if (hours >= 6) return Math.max(1, attributeRating(c, "HTH"));
  if (hours >= 4) return 5;
  return 0;
}
// The 4-hour rest heals Core only: what is left over never goes to Stability.
export const restCoreOnly = (hours) => hours >= 4 && hours < 6;

// What a rest does, in words (for the request and the GM's inbox).
export function restText(hours) {
  if (hours >= 8) return "Exertion restored, HP full";
  if (hours >= 6) return "Exertion restored, heal HP equal to HTH";
  if (hours >= 4) return "Exertion restored, heal up to 5 Core marks";
  return "Exertion restored";
}

// Rest one character. Returns { exertion, core, stability } gained.
export function applyRest(c, hours) {
  const max = exertionMax(c);
  c.exertion.max = max;
  const exertion = Math.max(0, max - (c.exertion.current || 0));
  c.exertion.current = max;
  let heal = restHeal(c, hours);
  const core = Math.min(heal, CONFIG.coreMarks - c.hp.core);
  c.hp.core += core;
  heal -= core;
  const stability = restCoreOnly(hours) ? 0 : Math.min(heal, CONFIG.stabilityMarks - c.hp.stability);
  c.hp.stability += stability;
  return { exertion, core, stability };
}

export function restSummary({ exertion, core, stability }) {
  const parts = [];
  if (exertion) parts.push(`+${exertion} Exertion`);
  if (core) parts.push(`+${core} Core ✕`);
  if (stability) parts.push(`+${stability} Stability ○`);
  return parts.length ? parts.join(", ") : "already fully rested";
}
