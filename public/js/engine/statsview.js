// The Stats view's numbers (Jason, 2026-12-23; approved on "Stats Spider Chart Preview.html"). No page code here.
// Attributes: the rim is Rating 16. Skills: all of the Attribute's Skills at level 6. Both may go past the rim.
import { SKILLS, NULL_SKILLS, SECRET_SKILLS, attributeKeys } from "./config.js";
import { attributeRating, skillLevel } from "./rules.js";
import { insightTier } from "./insight.js";
import { deathsCheated, totalMilestones } from "./record.js";

export const RATING_RIM = 16, SKILL_RIM = 6;
// Comes with INT 4's Insight ("Formulas"), once its card was opened.
export const hasStatsView = (c) => Boolean(c) && insightTier(c) >= 2;

// "Firearms is PER and Melee is STR" (Jason, 2026-12-23): on this chart only. Their XP prices stay with DEX.
const NOT_HERE = { DEX: ["Melee", "Firearms"] };
export const statSkills = (key) => (SKILLS[key] || []).filter((s) => !NOT_HERE[key]?.includes(s));

// One corner per Attribute (Null's only once they have it). Hidden: nothing but its place.
export function statCorners(c) {
  return attributeKeys(c).map((key) => {
    const a = c.attributes[key];
    if (key === "NUL" && !a?.visible) return null;
    if (!a?.visible) return { key, hidden: true };
    const skills = key === "NUL" ? Object.values(NULL_SKILLS).filter((s) => skillLevel(c, s) > 0) : [...statSkills(key), ...(key === "WIL" ? Object.values(SECRET_SKILLS).filter((s) => skillLevel(c, s) > 0) : [])], rating = attributeRating(c, key);
    const level = skills.reduce((sum, s) => sum + skillLevel(c, s), 0), max = skills.length * SKILL_RIM;
    return { key, rating, ratingPart: rating / RATING_RIM, ...(max ? { level, max, skillPart: level / max } : {}) };
  }).filter(Boolean);
}

// [value, label, kind] of each box.
export function statTiles(c) {
  const hp = c.hp || {}, up = (n) => Math.max(0, Math.floor(Number(n) || 0)), r = c.record || {};
  return {
    now: [
      [`${up(hp.stability)}○`, "Stability", "blue"], [`${up(hp.core)}✕`, "Core", "pink"],
      ...(c.exertion?.max > 0 ? [[`${up(c.exertion.current)}/${up(c.exertion.max)}`, "Exertion"]] : []),
      ...(c.reverenceUnlocked ? [[up(c.reverence), "Reverence"]] : []),
    ],
    record: [
      [totalMilestones(c), "Milestones"], [up(c.xpSpent), "XP spent"], [up(r.downs), "Takedowns"],
      [up(r.hit), "Biggest hit"], [up(r.crits), "Critical successes"], [deathsCheated(c), "Deaths cheated"],
    ],
  };
}
