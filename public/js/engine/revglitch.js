// Ghost Eyes hallucination #68, the Reverence glitch (Jason, 2026-12-16; approved on reverence-glitch-preview.html):
// "the next time you spend reverence (and have room) the game glitches and gives you 1 reverence instead. This change
// is real." Then: "Yes its free, and the reroll still happens."
// The hallucination arms it on the character (c.revGlitch = an id); every place Reverence is spent goes through
// spendReverence() below. Armed and under 10: +1 instead, and whatever was bought still happens. At 10 (held, or
// earned automatically this session*) it stays armed.
// c.revGlitchDone keeps the id it used, so a fight's copy of the character isn't armed again by the room's older copy.
export const REVERENCE_ROOM = 10;

// Failsafe (Jason, 2026-12-24): "Automated Reverence awards cap at 10 per session. GM giving reverence doesn't count
// towards this limit". Automatic = Luck Snowball, Coin Flip, the wheel's heart, and this file's glitch. Each character
// has their own count: c.revAuto = { session, got }. (session null = unknown here: trust what the character says.)
export const AUTO_REVERENCE_CAP = 10;
const autoGot = (c, session) => (c?.revAuto && (session == null || c.revAuto.session === session) ? c.revAuto.got || 0 : 0);
export const autoReverenceLeft = (c, session = null) => Math.max(0, AUTO_REVERENCE_CAP - autoGot(c, session));
// Give up to n: no more than they can hold, and no more than this session allows. Returns how much they got.
export function autoReverence(c, n, session = null) {
  const before = c.reverence || 0;
  const got = Math.max(0, Math.min(n, REVERENCE_ROOM - before, autoReverenceLeft(c, session)));
  c.reverenceUnlocked = true;
  if (!got) return 0;
  c.revAuto = { session: session ?? c.revAuto?.session ?? 0, got: autoGot(c, session) + got };
  c.reverence = before + got;
  return got;
}
// Added to a "+1 Reverence" message when it was the last one this session.
export const lastAuto = (c, session = null) => (autoReverenceLeft(c, session) ? "" : " That's the last automatic Reverence this session.");
// The roster's count and a fight's, together: the newer session's, or the higher one.
export function mergeAuto(a, b) {
  if (!a || !b) return a || b;
  return { ...(a.session !== b.session ? (a.session > b.session ? a : b) : a.got >= b.got ? a : b) };
}

// Reset Combat puts the count back to `start` (the fight's beginning). What the room's copy (rc) earned on a phone during
// the fight, beyond the fight's copy (c), stays counted. Returns the new start.
export function carryAuto(start, c, rc) {
  const session = rc?.revAuto?.session;
  const extra = rc?.revAuto ? rc.revAuto.got - autoGot(c, session) : 0;
  return extra > 0 ? { session, got: autoGot({ revAuto: start }, session) + extra } : start;
}

// Spend `cost` Reverence from character c, or glitch. Returns { glitch, before, after }.
export function spendReverence(c, cost, session = null) {
  const before = c.reverence || 0;
  if (c.revGlitch && before < REVERENCE_ROOM && autoReverenceLeft(c, session)) {
    c.revGlitchDone = c.revGlitch;
    c.revGlitch = false;
    autoReverence(c, 1, session);
    return { glitch: true, before, after: c.reverence };
  }
  c.reverence = before - cost;
  return { glitch: false, before, after: c.reverence };
}

// Arm it (the room's computer, or Explore Features). Returns the id.
export function armRevGlitch(c, id = Date.now()) {
  c.revGlitch = id;
  return id;
}

// The room's copy (rc) reaching a fight's copy (c): armed only if that arming hasn't been used in the fight.
export function syncRevGlitch(c, rc) {
  if (rc.revGlitch && rc.revGlitch !== c.revGlitchDone) c.revGlitch = rc.revGlitch;
}
// The fight's copy going back to the room's (roster entry r): a used arming is cleared there too.
export function returnRevGlitch(c, r) {
  if (c.revGlitchDone && r.revGlitch === c.revGlitchDone) { r.revGlitch = false; r.revGlitchDone = c.revGlitchDone; }
}
