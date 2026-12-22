// Keeps the screen on (Jason, 2026-12-22: "turn it on for everyone, everywhere in Vector"; first only for Ghost Eyes players).
// Every page calls keepAwake() once.
// stayAwake(want) returns step(): call it often. want(): should the screen stay on now? The browser lets go of the lock by
// itself whenever the page is hidden; step() asks again once it shows. A phone that can't do it (or says no, e.g. a low
// battery) is asked again at most every RETRY_MS. The player can always lock the phone themselves.
export const RETRY_MS = 30000;
export function stayAwake(want, { nav = globalThis.navigator, hidden = () => document.hidden, now = Date.now } = {}) {
  let lock = null, asking = false, nextAt = 0;
  return function step(tap = false) { // tap: the player just touched the screen (a phone may only say yes then)
    if (!nav?.wakeLock?.request) return;
    if (!want()) { const was = lock; lock = null; nextAt = 0; was?.release?.().catch?.(() => {}); return; }
    if (hidden()) { nextAt = 0; return; }
    if (lock || asking || (!tap && now() < nextAt)) return;
    asking = true; nextAt = now() + RETRY_MS;
    nav.wakeLock.request("screen").then((l) => {
      if (!want()) { l.release?.().catch?.(() => {}); return; }
      lock = l;
      l.addEventListener?.("release", () => { if (lock === l) { lock = null; nextAt = 0; } });
    }).catch(() => {}).finally(() => { asking = false; });
  };
}
let on = false;
export function keepAwake() {
  if (on || window.top !== window) return; // (a page inside another one: the outer one does it)
  on = true;
  const step = stayAwake(() => true);
  step();
  setInterval(() => step(), 1000);
  document.addEventListener("visibilitychange", () => step());
  for (const type of ["pointerup", "touchend", "keydown"]) addEventListener(type, () => step(true), { capture: true, passive: true });
}
