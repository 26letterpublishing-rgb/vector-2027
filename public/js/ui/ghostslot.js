// One hallucination at a time (Jason, 2026-12-21): "where there are timed events (like waiting for more drones) ... these
// periods act as "one currently active hallucination" and they don't overlap with other hallucinations." Only black and
// white (#9) may overlap: it never takes the slot.
//   hold(promise, { paused })   takes the slot until the promise is over; paused(): true gives it up meanwhile (an
//                               out-of-fight one standing still while a fight runs). Returns the hold.
//   slotTaken(except)           is any (other) hallucination active?
//   setProbe(fn)                hallucinations.js: what's active without a promise (its timers, waits for a tap, patches)
//   onMakeWay(fn, { dice, fight, alive })   what's covering the screen says how to leave at once. dice: for a GM's check or a
//                               dice window, fight: for a fight that starts. alive(): is it still up? Returns "never mind".
//   makeWay({ dice, fight })    the player needs the screen: everything that covers it leaves (Jason, 2026-12-21)
//   leaving(signal)             (promise) => the same promise, or it fails with GONE the moment the signal is aborted
export const HOLD_MAX_MS = 60 * 60000; // one that never ends (a bug) can't stop the others forever
const holds = new Set();
let probe = () => false;
export const setProbe = (fn) => { probe = fn; };
export function hold(promise, { paused = () => false, now = Date.now } = {}) {
  const h = { paused, until: now() + HOLD_MAX_MS, now };
  holds.add(h);
  const done = () => holds.delete(h);
  Promise.resolve(promise).then(done, done);
  return h;
}
export function slotTaken(except = null) {
  if (probe()) return true;
  for (const h of holds) if (h !== except && h.now() < h.until && !h.paused()) return true;
  return false;
}
const leavers = new Set();
export function onMakeWay(fn, { dice = true, fight = false, alive = () => true } = {}) {
  const l = { fn, dice, fight, alive };
  leavers.add(l);
  return () => leavers.delete(l);
}
export function makeWay({ dice = false, fight = false } = {}) {
  for (const l of [...leavers]) {
    if (!l.alive()) { leavers.delete(l); continue; }
    if (!(dice && l.dice) && !(fight && l.fight)) continue;
    leavers.delete(l);
    try { l.fn(); } catch (e) { console.warn("hallucination", e); }
  }
}
export const GONE = Symbol("gone");
export function leaving(signal) {
  if (!signal) return (p) => p;
  return (p) => new Promise((done, fail) => {
    if (signal.aborted) { fail(GONE); return; }
    const out = () => fail(GONE);
    signal.addEventListener("abort", out, { once: true });
    Promise.resolve(p).then(done, fail).finally(() => signal.removeEventListener("abort", out));
  });
}
