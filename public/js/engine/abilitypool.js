// What the Insights at INT 12 to 15 say about a character's Ability pool (Jason, 2026-12-13): which Attributes it leans
// towards, where its Abilities come from, what the next Milestone is likely to offer, and what a purchase would add.
// Pure rules, no DOM. Never a name of an Ability the player hasn't been offered.
import { attributeKeys } from "./config.js";
import { skillFamily } from "./creation.js";
import { recentOffers } from "./milestoneoffers.js";
import { tokenReady } from "./goldentoken.js";
import { nextPool } from "./tokenpool.js";
import { ABILITY_SECTIONS, abilityInfo, abilitySection, drawWithLocks, lottery } from "./abilities.js";

const CHOICES = 3; // Abilities offered at a Milestone
const shown = (c, key) => Boolean(c.attributes?.[key]?.visible);

// The unlocked Attributes by how many Abilities in the pool are theirs, most first, ties together: [["STR"], ["DEX", "PER"]].
// Abilities with no Attribute, or one the player hasn't unlocked, aren't ranked.
export function poolLeanings(c) {
  const count = {};
  for (const { id } of nextPool(c)) { const { attr } = abilityInfo(id); if (attr && shown(c, attr)) count[attr] = (count[attr] || 0) + 1; }
  const steps = new Map();
  for (const key of attributeKeys(c)) if (count[key]) steps.set(count[key], [...(steps.get(count[key]) || []), key]);
  return [...steps].sort((a, b) => b[0] - a[0]).map(([, keys]) => keys);
}

// The share of the pool's Abilities from each source: { class, race, other }, each 0 to 1 (null: an empty pool).
export function poolSources(c) {
  const pool = nextPool(c);
  if (!pool.length) return null;
  const share = (want) => pool.filter((e) => abilityInfo(e.id).pool === want).length / pool.length;
  return { class: share("class"), race: share("race"), other: 1 - share("class") - share("race") };
}

// The chance that the next Milestone offers at least one Ability of each type: [{ section, chance }], likeliest first.
// The same draw the Milestone makes: weighted by balls, without the ones waiting in an unanswered Milestone, locked
// cards (Lock-On) certain.
export function milestoneForecast(c) {
  const token = tokenReady(c); // the Golden Token: its own pool, and locked cards wait
  const lockedIds = new Set(Object.values(c.lockedAbilities || {}));
  // (2026-12-22: nor the last three Milestones' offers, unless they're locked.)
  const waiting = token ? [] : [...(c.pendingMilestones || []).flatMap((m) => m.options || []), ...recentOffers(c).flat()].filter((id) => !lockedIds.has(id));
  const draw = token ? { options: [], locked: [] } : drawWithLocks(c, () => 0, CHOICES, waiting);
  const locked = draw.locked.map((i) => draw.options[i]);
  const skip = new Set([...waiting, ...locked]);
  const pool = nextPool(c).filter((e) => !skip.has(e.id));
  // Null is a secret until it's theirs.
  const typeOf = (id) => { const s = abilitySection(id); return s === "Null" && !shown(c, "NUL") ? "Other" : s; };
  const total = pool.reduce((s, e) => s + e.balls, 0);
  const certain = new Set(locked.map(typeOf));
  // The chance that every draw misses: others = the balls of each Ability of another type, sum = their total.
  const noneIn = (others, sum, all, draws) => {
    if (draws === 0) return 1;
    if (sum <= 0) return 0;
    if (draws === 1) return sum / all;
    return others.reduce((s, n, i) => s + (n / all) * noneIn(draws > 2 ? others.filter((_, j) => j !== i) : others, sum - n, all - n, draws - 1), 0);
  };
  const draws = Math.min(CHOICES - locked.length, pool.length);
  return ABILITY_SECTIONS.map((section) => {
    if (certain.has(section)) return { section, chance: 1 };
    const others = pool.filter((e) => typeOf(e.id) !== section).map((e) => e.balls);
    return { section, chance: others.length === pool.length ? 0 : 1 - noneIn(others, others.reduce((a, b) => a + b, 0), total, draws) };
  }).filter((r) => r.chance > 0).sort((a, b) => b.chance - a.chance);
}

// How many Abilities a purchase would add to the pool: { attr } = one Rating more, { skill } = one level more.
export function poolGrowth(c, { attr, skill }) {
  const attributes = { ...c.attributes };
  const skills = { ...c.skills };
  if (attr) {
    const dice = [...attributes[attr].dice];
    const small = dice.findIndex((d) => d < 10);
    if (dice.length < 4) dice.push(4); else if (small >= 0) dice[small] += 2; else return 0;
    attributes[attr] = { ...attributes[attr], dice };
  } else {
    skills[skill] = (skills[skill] || 0) + 1;
    const family = skillFamily(skill);
    if (family && attributes[family]) attributes[family] = { ...attributes[family], visible: true };
  }
  const now = new Set(lottery(c).map((e) => e.id));
  return lottery({ ...c, attributes, skills }).filter((e) => !now.has(e.id)).length;
}
