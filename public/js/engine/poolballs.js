// The pool balls: extremely rare Abilities, 1 ball each. "If a Pool Ball is chosen as a Milestone Award, all pool balls are
// removed from the gumball machine for the next 10 Milestone awards" (Jason, 2026-12-24).
// character.poolWait: how many more Milestone awards they stay out of that player's machine. Taking the XP counts as an
// award too*. A pool ball from the claw machine isn't a Milestone award: it starts no wait*.
//
// Pure rules, no DOM. What each ball does in a fight is in engine/poolfight.js; the room's side is net/lobby.js (poolTick).
//   character.poolParty = { amp, mastery, lucky, fame: until (ms) }  what the party's balls give this PC (the 11, 16, 14, and 15)
//   character.poolSeen  = { sessions, days, damage }          the campaign has come far enough for the 7, 12, and 11
import { SIX_BALL } from "./sixball.js";
import { MAGIC_8 } from "./magic8.js";

export const CUE = "pool-cue", BALL_2 = "pool-2", BALL_3 = "pool-3", BALL_4 = "pool-4", BALL_5 = "pool-5", BALL_7 = "pool-7", BALL_9 = "pool-9",
  BALL_10 = "pool-10", BALL_11 = "pool-11", BALL_12 = "pool-12", BALL_13 = "pool-13", BALL_14 = "pool-14", BALL_15 = "pool-15", BALL_16 = "pool-16";
export const POOL_BALLS = new Set(["the-one", SIX_BALL, MAGIC_8, CUE, BALL_2, BALL_3, BALL_4, BALL_5, BALL_7, BALL_9, BALL_10, BALL_11, BALL_12, BALL_13, BALL_14, BALL_15, BALL_16]);
export const POOL = {
  wait: 10, attrDie: 12, amp: 1.1, flingPerRating: 100, show: 1.5,
  fameMs: 15 * 60000, growMs: 12 * 3600000, dayMs: 24 * 3600000,
  sessions: 7, days: 12, damage: 1000, crits: 15,
};
export const POOL_WAIT = POOL.wait;
export const isPoolBall = (id) => POOL_BALLS.has(id);
export const ownsBall = (c, id) => (c?.abilities || []).some((a) => (a.id || a.name) === id);
// The 10 Ball: its owner never waits.
export const poolBallsOut = (c) => c?.poolWait > 0 && !ownsBall(c, BALL_10);

// A Milestone award was answered with this pick.
export function countPoolWait(c, pick) {
  if (isPoolBall(pick) && !ownsBall(c, BALL_10)) {
    c.poolWait = POOL_WAIT;
    // Any others they had locked (Lock-On) go too.
    for (const [slot, id] of Object.entries(c.lockedAbilities || {})) if (isPoolBall(id)) delete c.lockedAbilities[slot];
    if (c.lockedAbilities && !Object.keys(c.lockedAbilities).length) delete c.lockedAbilities;
  } else if (ownsBall(c, BALL_10)) delete c.poolWait;
  else if (c.poolWait > 0) {
    c.poolWait -= 1;
    if (!c.poolWait) delete c.poolWait;
  }
}

// ---- What the party's balls give ----
export const partyMastery = (c) => Boolean(c?.poolParty?.mastery) || ownsBall(c, BALL_16);
// 15 Minutes of Fame: every success is a Critical Success until then.
export const fameOn = (c, now = Date.now()) => c?.poolParty?.fame > now;
// Everyone's Abilities tab: what they have from someone's ball.
export function poolActive(c, now = Date.now()) {
  const out = [], p = c?.poolParty;
  if (p?.amp && !ownsBall(c, BALL_11)) out.push({ name: "11 Ball", text: "Amp ×1.1 on all your attacks." });
  if (p?.mastery && !ownsBall(c, BALL_16)) out.push({ name: "16 Ball", text: "Mastery! for every Attribute." });
  if (p?.lucky && !ownsBall(c, BALL_14)) out.push({ name: "14 Ball", text: "Your rolls under 14 have a chance of +14. The lower the roll, the better the chance." });
  if (fameOn(c, now)) out.push({ name: "15 Minutes of Fame", text: `Every success your party rolls is a Critical Success until ${new Date(p.fame).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.` });
  return out;
}

// ---- The 13 and 14 Balls (Jason, 2026-12-24) ----
// 13: "13% chance that enemy NPCs get -13 to their rolls if those rolls score over 14". 14: "14% chance that ally PCs get a
// +14 to their rolls if those rolls score less than 14. Add +5% to this chance for every point below 14."
// Every check, on its final total; never damage*. The chance is worked out from the dice themselves (key), so a phone showing
// the result and the GM's computer always agree. A reroll throws new dice, so it's a new chance.
export const LUCK = { at: 14, bad: -13, badChance: 0.13, good: 14, goodChance: 0.14, perPoint: 0.05 };
export const luckyOn = (c) => Boolean(c?.poolParty?.lucky) || ownsBall(c, BALL_14);
export const goodChance = (total) => (total < LUCK.at ? Math.min(1, LUCK.goodChance + LUCK.perPoint * (LUCK.at - total)) : 0);
export const badChance = (total) => (total > LUCK.at ? LUCK.badChance : 0);
export function chanceOf(key) { // 0 up to 1, the same every time for the same key
  let h = 2166136261;
  for (const ch of String(key)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// What a check's total changes by: 0, +14, or -13.
export function luckOf(total, key, { good = false, bad = false } = {}) {
  if (good && chanceOf(key) < goodChance(total)) return LUCK.good;
  if (bad && chanceOf(key) < badChance(total)) return LUCK.bad;
  return 0;
}
// A check the GM asked for: the phone and the GM's computer both know its id.
export const checkLuck = (c, id, values, total) => luckOf(total, `check|${id}|${(values || []).join()}|${total}`, { good: luckyOn(c) });
export const luckyTotal = (c, total, key) => total + luckOf(total, key, { good: luckyOn(c) });
// The same, for a spread of totals [[total, chance], …] (the Insights).
export function luckSpread(rolls, { good = false, bad = false } = {}) {
  if (!good && !bad) return rolls;
  return rolls.flatMap(([t, p]) => {
    const q = good ? goodChance(t) : badChance(t);
    return q ? [[t, p * (1 - q)], [t + (good ? LUCK.good : LUCK.bad), p * q]].filter(([, x]) => x > 0) : [[t, p]];
  });
}

// ---- The Cue Ball: every Network setting stays at 0 (the Vector Score still rises). True if anything changed. ----
export function lockNetwork(c) {
  const n = c?.network;
  if (!n || !ownsBall(c, CUE)) return false;
  let changed = false;
  for (const k of Object.keys(n.ratings || {})) if (n.ratings[k]) { n.ratings[k] = 0; changed = true; }
  if (n.elimination) { n.elimination = 0; changed = true; }
  return changed;
}

// ---- The room's side ----
export function cleanPoolRoom(raw) {
  const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);
  return { fameUntil: num(raw?.fameUntil), nextDie: num(raw?.nextDie) };
}
// campaign: { sessions, days, damage }. Every living PC carries what the party has. The 11 lasts while a living PC owns
// it; Mastery! stays once it's unlocked*. Returns true if anyone changed.
export function spreadPool(characters, room, campaign, now = Date.now()) {
  const all = Object.values(characters), living = all.filter((c) => !c.deceased), has = (id) => living.some((c) => ownsBall(c, id));
  const amp = has(BALL_11), mastery = has(BALL_16), lucky = has(BALL_14), fame = room.fameUntil > now ? room.fameUntil : null;
  let changed = false;
  const put = (c, key, to) => { if (JSON.stringify(c[key] || null) !== JSON.stringify(to)) { c[key] = to; changed = true; } };
  for (const c of all) {
    const to = c.deceased ? {} : { ...(amp ? { amp } : {}), ...(mastery || c.poolParty?.mastery ? { mastery: true } : {}), ...(lucky ? { lucky } : {}), ...(fame ? { fame } : {}) };
    put(c, "poolParty", Object.keys(to).length ? to : null);
    const seen = { ...(campaign.sessions >= POOL.sessions ? { sessions: true } : {}), ...(campaign.days >= POOL.days ? { days: true } : {}), ...(Math.max(campaign.damage || 0, c.record?.hit || 0) > POOL.damage ? { damage: true } : {}) };
    put(c, "poolSeen", Object.keys(seen).length ? seen : null);
    if (lockNetwork(c)) changed = true;
  }
  return changed;
}
