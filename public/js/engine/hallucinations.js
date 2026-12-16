// Ghost Eyes hallucinations: the timing rules (Jason, 2026-12-06). Pure, no DOM.
// The screens themselves are in ui/hallucinations.js (the player's own device only).
// - Only for a character with Ghost Eyes. The wait between two is
//   60 − 59 × (Null − 1) / 15 play-clock minutes (Null 1 → 60, Null 16 → 1), ±25% at random.
//   (Jason, 2026-12-15: "by 16 hallucinations occur once every minute"; it was 10 minutes at Null 16. Same day: "lets reduce that to 60 minutes" at Null 1, was 90.)
// - They can't be missed: one starts only while the page is showing; timed ones count down only then.
//   (Jason, 2026-12-15: touching the screen isn't needed any more; it used to be "touched in the last 2 minutes".)
// - While one waits for the page to show again, the clock keeps going and more can
//   pile up behind it (Jason, 2026-12-06: "allow other hallucinations to stack"); they all play when the
//   player is back, a moment apart. At most GHOST_RULES.maxStack wait at once*.
import { cyberCount } from "./cybernetics.js";

export const GHOST_RULES = {
  slowMinutes: 60,   // Null 1
  fastMinutes: 1,    // Null 16
  nullMax: 16,
  spread: 0.25,      // ±25%
  idleMs: 2 * 60000, // "present" = touched in the last 2 minutes
  maxStack: 3,       // most that can pile up while the player is away*
};

export const hasGhostEyes = (c) => cyberCount(c, "ghost-eye") > 0;

export function waitMinutes(nul) {
  const n = Math.max(1, Math.min(GHOST_RULES.nullMax, Math.floor(Number(nul) || 1)));
  return GHOST_RULES.slowMinutes - ((GHOST_RULES.slowMinutes - GHOST_RULES.fastMinutes) * (n - 1)) / (GHOST_RULES.nullMax - 1);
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
// { left: ms of play clock still to wait | null, at: the play-clock reading last seen | null, pending: how many wait }
export const newGhostClock = () => ({ left: null, at: null, pending: 0 });

// Call it often. playMs: the play clock now (null before the GM sent it). Returns how many should play
// right now (0: none); the next wait is already running.
export function tickGhostClock(clock, { playMs, nul, present, rng = Math.random }) {
  if (playMs == null) return 0;
  if (clock.at == null || playMs < clock.at) clock.at = playMs; // first reading, or the clock went back
  if (clock.left == null) clock.left = rollWaitMs(nul, rng);
  if (clock.waiting) { clock.pending = Math.max(clock.pending || 0, 1); clock.left = rollWaitMs(nul, rng); delete clock.waiting; } // a clock saved before stacking
  clock.left -= playMs - clock.at;
  clock.at = playMs;
  // Each wait that runs out adds one; the next wait starts at once (it keeps going while they wait).
  while (clock.left <= 0) { clock.pending = Math.min(GHOST_RULES.maxStack, (clock.pending || 0) + 1); clock.left += rollWaitMs(nul, rng); }
  if (present && clock.pending) { const n = clock.pending; clock.pending = 0; return n; }
  return 0;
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
