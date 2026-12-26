// Ghost Eyes hallucinations: the timing rules (Jason, 2026-12-06). Pure, no DOM.
// The screens themselves are in ui/hallucinations.js (the player's own device only).
// - Only for a character with Ghost Eyes. The wait between two is
//   60 − 57 × (Null − 1) / 15 play-clock minutes (Null 1 → 60, Null 16 → 3), ±25% at random.
//   (Jason, 2026-12-16: "make the ceiling of NUL 16 have hallucinations occur every 3 minutes instead of 1".)
//   (Jason, 2026-12-15: "by 16 hallucinations occur once every minute"; it was 10 minutes at Null 16. Same day: "lets reduce that to 60 minutes" at Null 1, was 90.)
// - They can't be missed: one starts only while the page is showing; timed ones count down only then.
//   (Jason, 2026-12-15: touching the screen isn't needed any more; it used to be "touched in the last 2 minutes".)
// - While one waits for the page to show again, the clock keeps going and more can
//   pile up behind it (Jason, 2026-12-06: "allow other hallucinations to stack"); they all play when the
//   player is back: the 2nd 5 s after the 1st, then 10, 20, and 40 s apart for the rest (ui/hallucinations.js), with no limit on how many wait.
import { cyberCount, GHOST_PENALTY } from "./cybernetics.js";

export const GHOST_RULES = {
  slowMinutes: 60,   // Null 1
  fastMinutes: 3,    // Null 16
  nullMax: 16,
  spread: 0.25,      // ±25%
  chance: 20,        // % at Null 1
  chanceStep: 6,     // % more for each point of Null
  idleMs: 2 * 60000, // "present" = touched in the last 2 minutes
};

export const hasGhostEyes = (c) => cyberCount(c, "ghost-eye") > 0;

// Someone who can: with Ghost Eyes, or sent one by another PC's Solar Eclipse (engine/eclipse.js).
export const hallucinates = (c) => hasGhostEyes(c) || Boolean(c?.ghostSent);

export function waitMinutes(nul) {
  const n = Math.max(1, Math.min(GHOST_RULES.nullMax, Math.floor(Number(nul) || 1)));
  return GHOST_RULES.slowMinutes - ((GHOST_RULES.slowMinutes - GHOST_RULES.fastMinutes) * (n - 1)) / (GHOST_RULES.nullMax - 1);
}
// When a wait runs out, the chance that anything happens (Jason, 2026-12-22: "What if NUL not only determined how often
// hallucinations occur, but what chance an occurance happens at all?" "start at 20% and increase 6%"): 20% at Null 1, 98% at
// Null 14, 100% from 15. If not, nothing shows and nobody is told; the next wait has begun.
// penalty: % taken off (ghostPenalty).
export function happenChance(nul, penalty = 0) {
  const n = Math.max(1, Math.floor(Number(nul) || 1));
  return Math.max(0, Math.min(100, GHOST_RULES.chance + GHOST_RULES.chanceStep * (n - 1)) - penalty) / 100;
}
// Jason, 2026-12-22: "Chances of a hallucination showing gets -16%. This percentage goes down by the players NUL each milestone
// until it reaches zero." Then "let's do 30%" (GHOST_PENALTY). Kept on the character (c.ghostPenalty); one from before this rule: worked out from the Milestones so far.
export function ghostPenalty(c, nul) {
  const kept = c?.ghostPenalty, n = Math.max(1, Math.floor(Number(nul) || 1));
  return Math.max(0, Math.min(GHOST_PENALTY, Number.isFinite(kept) ? kept : GHOST_PENALTY - n * Math.max(0, Math.floor(Number(c?.milestonesSeen) || 0))));
}
// A Milestone for the party (before c.milestonesSeen goes up).
export function fadePenalty(c, nul) {
  if (hasGhostEyes(c)) c.ghostPenalty = Math.max(0, ghostPenalty(c, nul) - Math.max(1, Math.floor(Number(nul) || 1)));
}
// One wait, in play-clock ms (rng() = 0 → −25%, 1 → +25%).
export function rollWaitMs(nul, rng = Math.random) {
  const s = GHOST_RULES.spread;
  return waitMinutes(nul) * 60000 * (1 - s + 2 * s * rng());
}

export function isPresent({ hidden = false, lastInput = 0, now = Date.now(), idleMs = GHOST_RULES.idleMs } = {}) {
  return !hidden && now - lastInput < idleMs;
}

// ---- The hallucination clock ----
// { left: ms of play clock still to wait | null, at: the play-clock reading last seen | null, queue: ids picked, waiting }
export const newGhostClock = () => ({ left: null, at: null, queue: [] });

// Jason, 2026-12-15: "its important that all hallucinations have an equal chance to be selected, and after they've
// been picked, they will always activate at some point", with no limit on how many wait. Each one that comes due is
// picked at once (pick(): an id, every hallucination equally likely) and joins clock.queue; it plays when it can.
// Call it often. playMs: the play clock now (null before the GM sent it). Returns the ids added this time.
export function tickGhostQueue(clock, { playMs, nul, penalty = 0, pick, rng = Math.random }) {
  if (!Array.isArray(clock.queue)) clock.queue = [];
  // Clocks saved before the queue: how many were waiting (not picked yet), and a scarecrow saved for practice.
  let due = (clock.pending || 0) + (clock.waiting ? 1 : 0);
  if (clock.waiting) clock.left = null; // that one's wait was over: a new one starts
  delete clock.pending; delete clock.waiting;
  if (clock.held) { clock.queue.push(...clock.held); delete clock.held; }
  if (clock.scarecrow) { clock.queue.push("scarecrow"); delete clock.scarecrow; }
  if (playMs != null) {
    if (clock.at == null || playMs < clock.at) clock.at = playMs; // first reading, or the clock went back
    if (clock.left == null) clock.left = rollWaitMs(nul, rng);
    clock.left -= playMs - clock.at;
    clock.at = playMs;
    // Each wait that runs out may add one (happenChance); the next wait starts at once (it keeps going while they wait).
    while (clock.left <= 0) { if (rng() < happenChance(nul, penalty)) due += 1; clock.left += rollWaitMs(nul, rng); }
  }
  const added = [];
  for (let i = 0; i < due; i++) { const id = pick(); if (id) added.push(id); }
  clock.queue.push(...added);
  return added;
}
// Every one equally likely, wherever the player is (they wait in the queue until they can play).
export const pickAny = (list, rng = Math.random) => (list.length ? list[Math.floor(rng() * list.length)] : null);
// No repeats (Jason, 2026-12-22): "My main goal is that a player who plays two short campaigns as a ghostwalker (5 sessions
// each, 4 hours a session) isn't going to likely see the same hallucination twice." So the phone remembers what it has shown, in
// every campaign (seen: { id: times }), and the pick is at random from the ones shown the least. (Before, 2026-12-16: none twice
// within 59 picks, in one campaign.) waiting: picked already, not shown yet; not picked again while anything else is left.
export function pickLeastSeen(ids, seen = {}, waiting = [], rng = Math.random) {
  const free = ids.filter((id) => !waiting.includes(id)), from = free.length ? free : ids;
  const times = (id) => Math.max(0, Math.floor(Number(seen?.[id]) || 0)), least = Math.min(...from.map(times));
  return pickAny(from.filter((id) => times(id) === least), rng);
}
// The first time: what the phone's saved clocks already picked and showed (clock.used, kept until 2026-12-22), once each.
export function seenFromClocks(clocks) {
  const seen = {};
  for (const c of clocks) for (const id of Array.isArray(c?.used) ? c.used : []) if (![...(c.queue || []), ...(c.hidden || [])].includes(id)) seen[id] = 1;
  return seen;
}
// Jason, 2026-12-21: a question mark (#75, #80) nobody tapped in its 5 minutes "goes back into the queue 3 times until
// clicked or ignored 3 times". Counts it in clock.ignored and puts it at the back of the line; the 3rd time it's over.
export const MARK_CHANCES = 3;
export function markIgnored(clock, id) {
  const n = (clock.ignored?.[id] || 0) + 1;
  if (n >= MARK_CHANCES) { markDone(clock, id); return false; }
  (clock.ignored ||= {})[id] = n;
  if (!clock.queue.includes(id)) clock.queue.push(id);
  return true;
}
export function markDone(clock, id) { if (clock.ignored) delete clock.ignored[id]; }

// #81 (Jason, 2026-12-21): "it requires a character to have at least 6 Insight unlocks. Next time that character gets a
// Milestone reward that doesn't include a real insight card, they get a fake one". Kept in the clock while it waits:
// watch = { pending: the reward numbers waiting last time, tier: their Insight then, due }. Returns the new one.
export const COSMOS_INSIGHTS = 6;
export function watchMilestone(watch, { pending = [], tier = 0 }) {
  const now = { pending: [...pending], tier, due: Boolean(watch?.due) };
  if (!watch) return now; // only rewards from here on
  if (pending.some((n) => !watch.pending.includes(n)) && tier >= COSMOS_INSIGHTS && tier <= watch.tier) now.due = true;
  return now;
}

// ---- Timers that count down only while the player is present ----
export class PresentTimers {
  constructor() { this.list = new Map(); this.next = 0; }
  add(fn, ms) { const id = ++this.next; this.list.set(id, { fn, left: Math.max(0, ms) }); return id; }
  cancel(id) { this.list.delete(id); }
  clear() { this.list.clear(); }
  get size() { return this.list.size; }
  // dt: ms since the last step. Fires (in order) the ones that ran out.
  step(dt, present) {
    if (!present) return 0;
    let fired = 0;
    for (const [id, t] of [...this.list]) {
      if (!this.list.has(id)) continue;
      t.left -= dt;
      if (t.left <= 0) { this.list.delete(id); fired += 1; t.fn(); }
    }
    return fired;
  }
}

// ---- Which one ----
// Each hallucination says where it can play: fight "in" (only in a fight), "out" (only out of
// one: dead buttons, reversed text, anything that opens the sheet or a shop*) or "any".
export function canPlayNow(h, inFight) {
  return h.fight === "in" ? inFight : h.fight === "out" ? !inFight : true;
}
// The five categories (Jason, 2026-12-22). Every hallucination, by number, is in exactly one:
// - free: plays shortly after it's drawn, touched or not.
// - triggered: needs a condition (in combat, a roll, Settings closed...), then plays.
// - waits: not while the app hasn't been touched for a while; once it's touched, a short wait, then it plays.
// - wake: sits there while the app isn't touched, and goes off the moment the player wakes it.
// - change: there right away, unseen until the player opens something (the Inbox, a tab, the magnifier).
export const KINDS = {
  free: [2, 3, 5, 9, 13, 14, 39, 41, 50, 51, 56, 59, 63, 65, 66, 70, 74, 78, 83, 84, 86],
  triggered: [22, 23, 24, 25, 26, 27, 28, 31, 37, 43, 47, 54, 55, 60, 64, 68, 72, 76, 81, 85, 87, 89],
  waits: [4, 6, 7, 8, 10, 11, 12, 17, 35, 38, 42, 44, 45, 46, 61, 62, 69, 71, 75, 77, 80, 82],
  wake: [21, 48, 49, 52, 73],
  change: [1, 15, 16, 18, 19, 20, 29, 30, 32, 33, 34, 36, 40, 53, 57, 58, 67, 79, 88, 90, 91],
};
export const KIND_LABELS = { free: "Free", triggered: "Triggered", waits: "Waits", wake: "Wake", change: "Change" };
export const kindOf = (n) => Object.keys(KINDS).find((k) => KINDS[k].includes(n)) || null;
// The elaborate ones (Jason, 2026-12-22): "Prevent those from showing before session 3 and milestone 18."
// (Then: "swap the session requirement for middle and elaborate. thats my mistake": 6 here, 3 for the middle ones.
// Then: "change the middle and elaborate requirements to either or": one of the two is enough. Then: "reduce the milestone
// and session requirements by half, rounded down": 6 and 18 became 3 and 9; 3 and 10 became 1 and 5.
// Then the sessions went up by one, to 4 and 2, and the Milestones to 20 and 10.)
export const ELABORATE = [42, 69, 75, 80, 82, 87, 88, 89];
export const ELABORATE_FROM = { session: 4, milestone: 20 };
// The ones in between, neither simple nor elaborate (Jason, 2026-12-22): "non-simple hallucinations require at least 10
// milestones or 6 sessions." Either is enough. The elaborate ones come later; #81 (the cosmos)
// only has its own (watchMilestone; "can be left unadjusted"). Everything else is simple.
export const MIDDLE = [24, 31, 38, 44, 45, 46, 48, 50, 51, 54, 61, 62, 70, 71, 72, 73, 77, 78, 79, 83, 85, 90, 91];
export const MIDDLE_FROM = { session: 2, milestone: 10 };
export function tooEarly(n, { session = 0, milestone = 0 } = {}) {
  const from = ELABORATE.includes(n) ? ELABORATE_FROM : MIDDLE.includes(n) ? MIDDLE_FROM : null;
  return Boolean(from) && session < from.session && milestone < from.milestone;
}
export const AFK_MS = 3 * 60000;     // "a while" with no touch
export const WAKE_WAIT_MS = 5000;    // the short wait after the touch that ends it
// away: no touch for a while (out of a fight). sinceWoke: ms since the touch that ended the last such while.
export function kindPlays(kind, { away = false, sinceWoke = Infinity } = {}) {
  if (kind === "wake") return away;
  if (kind === "waits") return !away && sinceWoke >= WAKE_WAIT_MS;
  return true;
}
// can(h): extra checks (a true one needs its real information to exist on this device).
export function pickHallucination(list, { inFight = false, can = () => true } = {}, rng = Math.random) {
  const ok = list.filter((h) => canPlayNow(h, inFight) && can(h));
  return ok.length ? ok[Math.floor(rng() * ok.length)] : null;
}

// ---- The GM's computer: real hidden information for a Ghost-Eyed player only ----
// Added to that player's character view (LobbyHost.playerView) as `ghost`. Nobody else's
// device receives it.
export const FATE_TEXT = { clean: "it's clean", late: "it'll be late", fake: "it's a fake", ghost: "nobody comes", snitch: "someone will talk" };
// A task "involves someone dying" when its full text says so.
export const DEATH_WORDS = /\b(kill(s|ed|ing)?|murder(s|ed)?|dead|death|dies?|died|dying|corpse|body|bodies|assassinat\w*|execut(e|ed|ion)|grave|funeral|overdose)\b/i;

// honesty(name): a dealer's real honesty. story: the GM's Script. chapterOn: the GM's switch (#40).
export function ghostIntel(c, { honesty = () => "", story = null, chapterOn = true } = {}) {
  if (!hasGhostEyes(c)) return undefined;
  const net = c.network || {};
  const ratings = { ...(net.ratings || {}) };
  if (net.elimination > 0) ratings.elimination = net.elimination;
  const fates = {};
  for (const o of c.bmOrders || []) if (o.status !== "done" && FATE_TEXT[o.outcome]) fates[o.id] = FATE_TEXT[o.outcome];
  const names = new Set([...(c.bm?.showing || []).map((l) => l.dealer), ...(c.bmOrders || []).filter((o) => o.status !== "done").map((o) => o.dealer)].filter(Boolean));
  const dealers = {};
  for (const n of names) { const h = honesty(n); if (h) dealers[n] = h; }
  const dies = {};
  for (const t of c.netTasks || []) if (t.id) dies[t.id] = DEATH_WORDS.test(String(t.text || ""));
  let chapter = "";
  if (chapterOn && story?.chapters?.length) {
    const i = story.chapters.findIndex((ch) => ch.id === story.active);
    if (i >= 0) chapter = String(story.chapters[i + 1]?.name || "").slice(0, 60);
  }
  return { ratings, fates, dealers, dies, ...(chapter ? { chapter } : {}) };
}
