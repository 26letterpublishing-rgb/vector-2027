// One hallucination at a time (Jason, 2026-12-21): "where there are timed events (like waiting for more drones) ... these
// periods act as "one currently active hallucination" and they don't overlap with other hallucinations." Only black and
// white (#9) may overlap: it never takes the slot.
//   hold(promise, { paused })   takes the slot until the promise is over; paused(): true gives it up meanwhile (an
//                               out-of-fight one standing still while a fight runs). Returns the hold.
//   slotTaken(except)           is any (other) hallucination active?
//   setProbe(fn)                hallucinations.js: what's active without a promise (its timers, waits for a tap, patches)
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
