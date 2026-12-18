// The server's clock, shared by every screen in a room (Jason, 2026-12-17: "have the loading screen make a slight
// attempt to synchronize everyones phones"). A few quick asks of /api/time; the one with the shortest round trip
// sets how far this device's clock is from the server's. Until it's known, this device's own clock is used.
let offset = 0, best = Infinity, running = null;

export const serverNow = () => Date.now() + offset;

export function syncServerTime(samples = 4) {
  running ??= (async () => {
    for (let i = 0; i < samples; i++) {
      try {
        const sent = Date.now();
        const r = await fetch(`/api/time?t=${sent}`, { cache: "no-store" });
        const { now } = await r.json();
        const back = Date.now(), trip = back - sent;
        if (Number.isFinite(now) && trip < best) { best = trip; offset = now + trip / 2 - back; }
      } catch { /* offline: keep what we have */ }
    }
  })().finally(() => { running = null; });
  return running;
}
