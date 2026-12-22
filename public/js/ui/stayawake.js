// Keeps the phone's screen on (Jason, 2026-12-22), so hallucinations can play for a player who hasn't touched it for a while.
// stayAwake(want) returns step(): call it often. want(): should the screen stay on now? The browser lets go of the lock by
// itself whenever the page is hidden; step() asks again once it shows. A phone that can't do it (or says no, e.g. a low
// battery) is asked again at most every RETRY_MS. The player can always lock the phone themselves.
export const RETRY_MS = 30000;
export function stayAwake(want, { nav = globalThis.navigator, hidden = () => document.hidden, now = Date.now } = {}) {
  let lock = null, asking = false, nextAt = 0;
  return function step() {
    if (!nav?.wakeLock?.request) return;
    if (!want()) { const was = lock; lock = null; nextAt = 0; was?.release?.().catch?.(() => {}); return; }
    if (hidden()) { nextAt = 0; return; }
    if (lock || asking || now() < nextAt) return;
    asking = true; nextAt = now() + RETRY_MS;
    nav.wakeLock.request("screen").then((l) => {
      if (!want()) { l.release?.().catch?.(() => {}); return; }
      lock = l;
      l.addEventListener?.("release", () => { if (lock === l) { lock = null; nextAt = 0; } });
    }).catch(() => {}).finally(() => { asking = false; });
  };
}
