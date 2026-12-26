// Milestone offers, rolled when the player opens the Milestone (Jason, 2026-12-22: "it should check the GM connection
// and roll the abilities then ... if a player gets 15 milestones, and with the first one they choose XP to raise skills
// and attributes, it should affect the remaining pool for the upcoming 14").
// An award only carries a seed. Opening it draws from the character as they are at that moment; the seed makes the
// GM's computer and a phone that can't reach it draw the same three. Once drawn they stay: closing never rerolls.
// "each milestone award, the options for the previous three milestones are not in the pool": character.recentOffers.
import { drawAbilities, drawWithLocks, lottery, vectorScoreOf } from "./abilities.js";
import { SECRET, secretBallFor } from "./secretballs.js";
import { tokenReady } from "./goldentoken.js";
import { notePool, tokenPool, withSecret } from "./tokenpool.js";

export const RECENT_MILESTONES = 3;
const CHOICES = 3;

// A small seeded random generator (mulberry32).
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A new award waits on the character. seen: the Milestones behind it (Guard Up's balls go down with them).
import { addRecord } from "./record.js";
export function addAward(c, entry, rng = Math.random, seen = c.milestonesSeen || 0) {
  if (entry.superior || entry.personal) addRecord(c, "own"); // their own Milestone: the party's count doesn't have it
  const award = { ...entry, seed: Math.floor(rng() * 4294967295), seen };
  (c.pendingMilestones ||= []).push(award);
  return award;
}

export const recentOffers = (c) => (Array.isArray(c?.recentOffers) ? c.recentOffers : []);

// Draw this award's offers, once. Only the oldest waiting award can be opened. True if it has offers now.
export function rollOffer(c, entry) {
  if (!entry || c?.pendingMilestones?.[0] !== entry) return false;
  if (Array.isArray(entry.options)) return true; // drawn already (or an award from before 2026-12-22)
  const seenNow = c.milestonesSeen;
  c.milestonesSeen = entry.seen ?? seenNow ?? 0;
  try {
    notePool(c);
    if (tokenReady(c)) { // the Golden Token: three they have never seen, from its own pool
      const pool = tokenPool(c);
      entry.token = true;
      c.goldenToken = "spent";
      entry.options = drawAbilities(c, seeded(entry.seed ?? 1), CHOICES, [], pool);
      entry.balls = ballsFor(pool, entry.options);
      return true;
    }
    const locked = new Set(Object.values(c.lockedAbilities || {})); // Lock-On: a locked card always comes back
    const recent = recentOffers(c).map((list) => list.filter((id) => !locked.has(id)));
    // A secret ball: its own chance from the same seed, so both computers agree.
    const secret = secretBallFor(c, vectorScoreOf(c));
    if (secret && seeded((entry.seed ?? 1) ^ 0x26262626)() < SECRET.chance) entry.secret = secret;
    const pool = withSecret(c, entry, lottery(c));
    let out = null;
    // Too few left without the recent ones: let the oldest Milestone's back in, then the next.*
    for (let skip = 0; skip <= recent.length; skip += 1) {
      out = drawWithLocks(c, seeded(entry.seed ?? 1), CHOICES, recent.slice(skip).flat(), pool);
      if (out.options.length >= CHOICES) break;
    }
    entry.options = out.options;
    if (out.locked.length) entry.locked = out.locked;
    entry.balls = ballsFor(pool, out.options);
  } finally {
    if (seenNow === undefined) delete c.milestonesSeen; else c.milestonesSeen = seenNow;
    if (entry.options) remember(c, entry.options);
  }
  return true;
}
// How many balls each offer had in the machine when it was drawn.
export const ballsFor = (pool, ids) => Object.fromEntries(ids.map((id) => [id, pool.find((e) => e.id === id)?.balls || 1]));
function remember(c, ids) { c.recentOffers = [...recentOffers(c), [...ids]].slice(-RECENT_MILESTONES); }
// One Free Reroll: the new cards were offered at this Milestone too.
export function rememberReroll(c, ids) {
  const list = recentOffers(c).map((x) => [...x]);
  if (!list.length) return remember(c, ids);
  list[list.length - 1] = [...new Set([...list.at(-1), ...ids])];
  c.recentOffers = list;
}
