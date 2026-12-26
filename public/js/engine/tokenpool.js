// The Golden Token's pool, and which Abilities have ever been in a character's own (engine/goldentoken.js).
import { abilityInfo, everyAbilityId, lottery, ownsAbility } from "./abilities.js";
import { BALL_4, BALL_7, partyMastery } from "./poolballs.js";
import { GOLDEN_TOKEN, tokenLeavesOut, tokenReady } from "./goldentoken.js";

// Remember what is in their pool now. Called when a Milestone is drawn, after a reward is chosen, and when the token is used.
export function notePool(c) {
  const had = new Set(c.hadInPool || []), before = had.size;
  for (const { id } of lottery(c)) had.add(id);
  if (had.size !== before) c.hadInPool = [...had];
}

// Every Ability that has never been in their pool, 1 ball each. (Offers, passes, and bans from before the list was kept count too.)
export function tokenPool(c) {
  const had = new Set([...(c.hadInPool || []), ...lottery({ ...c, bannedAbilities: [] }).map((e) => e.id), ...(c.bannedAbilities || []), ...Object.values(c.lockedAbilities || {}), ...Object.keys(c.passed || {}), ...(c.recentOffers || []).flat(),
    ...(c.pendingMilestones || []).filter((m) => !m.token).flatMap((m) => m.options || [])]);
  // Would it add nothing for this character?
  const idle = (id) => (id === BALL_7 && c.sevenSpent) || (id === "showstopper" && ownsAbility(c, BALL_4)) || (abilityInfo(id).kind === "mastery" && partyMastery(c));
  return everyAbilityId(c).filter((id) => !had.has(id) && !tokenLeavesOut(id) && !ownsAbility(c, id) && !idle(id)).map((id) => ({ id, balls: 1 }));
}

// What an award draws from: its own token pool, or the usual one.
export const poolOf = (c, entry) => (entry?.token ? tokenPool(c) : withSecret(c, entry, lottery(c)));
// A secret ball in this award's pool (engine/secretballs.js; milestoneoffers.js puts it there).
export const withSecret = (c, entry, pool) => (entry?.secret && !ownsAbility(c, entry.secret) && !(c.bannedAbilities || []).includes(entry.secret) ? [...pool, { id: entry.secret, balls: 1 }] : pool);
// What their next Milestone will draw from.
export const nextPool = (c) => (tokenReady(c) ? tokenPool(c) : lottery(c));

// "Use the Golden Token in your ability tab. One time use."
export function useGoldenToken(c) {
  if (!c || !ownsAbility(c, GOLDEN_TOKEN)) return { ok: false, error: "You don't have the Golden Token." };
  if (c.goldenToken) return { ok: false, error: "The Golden Token is already used." };
  notePool(c);
  c.goldenToken = "ready";
  return { ok: true };
}

// Cards locked before a token Milestone wait their turn, so all three offers are new. They come back in their own slot, or in
// a free one if a new card was locked there.
export function returnLocks(c, before = {}, pick = null) {
  const locks = { ...(c.lockedAbilities || {}) }, banned = new Set(c.bannedAbilities || []);
  for (const [slot, id] of Object.entries(before)) {
    if (id === pick || banned.has(id) || ownsAbility(c, id) || Object.values(locks).includes(id)) continue;
    const free = [Number(slot), 0, 1, 2].find((s) => !(s in locks));
    if (free !== undefined) locks[free] = id;
  }
  if (Object.keys(locks).length) c.lockedAbilities = locks;
}
