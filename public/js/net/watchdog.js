// Dead connections (Jason, 2026-12-22: "See what you can do to prevent softlocks due to bad connections").
// A phone that slept or changed networks can be left with a stream that looks open and says nothing. The server sends a
// "beat" every 15 seconds, so a stream that has been silent for SILENT_MS is dead: connect again. Coming back to the
// page (or the network coming back) checks sooner.
export const SILENT_MS = 40000;
export const WAKE_MS = 17000;
export function watchStream(reconnect, { now = Date.now, page = globalThis.document, win = globalThis.window, every = globalThis.setInterval } = {}) {
  let last = now(), beats = false;
  // (Only once a beat has been heard: an older server never sends one.)
  const check = (limit) => { if (beats && !page?.hidden && now() - last > limit) { last = now(); reconnect(); } };
  const timer = every?.(() => check(SILENT_MS), 5000);
  timer?.unref?.();
  page?.addEventListener?.("visibilitychange", () => { if (!page.hidden) check(WAKE_MS); });
  win?.addEventListener?.("online", () => check(0));
  return { heard(msg) { last = now(); if (msg?.type === "beat") beats = true; }, fresh() { last = now(); }, check };
}

// A request that never comes back must not block the ones after it (a phone between networks).
export const POST_TIMEOUT_MS = 12000;
export const timeoutSignal = (ms = POST_TIMEOUT_MS) => (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { signal: AbortSignal.timeout(ms) } : {});
