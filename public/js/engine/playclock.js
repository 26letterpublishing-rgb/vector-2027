// The play clock: total play time across every session (Jason, 2026-11-28:
// "This time must represent total play time, not just that combat
// encounter"). Like Spaceship Architect's session clock, the GM presses
// Begin Session and can Pause / Resume; it runs in real time while running,
// fights included, and holds still while a fight is paused. The GM's Pass
// time adds to it. Cart Mart deliveries count down on it.
//
// State is plain data, saved on the GM's computer per room:
//   { totalMs, runningSince (wall-clock ms) | null, session, heldByFight }
// The clock's reading = totalMs + time since runningSince.

export const CLOCK_KEY = (code) => `vector.clock.${code}`;

export function newClock() {
  return { totalMs: 0, runningSince: null, session: 0, heldByFight: false };
}

export function clockMs(clock, now = Date.now()) {
  if (!clock) return 0;
  return Math.max(0, (clock.totalMs || 0) + (clock.runningSince != null ? Math.max(0, now - clock.runningSince) : 0));
}

export const isRunning = (clock) => clock?.runningSince != null;

export function pauseClock(clock, now = Date.now()) {
  if (!isRunning(clock)) return clock;
  clock.totalMs = clockMs(clock, now);
  clock.runningSince = null;
  return clock;
}

export function resumeClock(clock, now = Date.now()) {
  if (isRunning(clock) || !clock.session) return clock; // nothing runs before session 1 begins
  clock.runningSince = now;
  clock.heldByFight = false;
  return clock;
}

// Begin Session N+1: the clock starts (or keeps) running.
export function beginSession(clock, now = Date.now()) {
  clock.session = (clock.session || 0) + 1;
  clock.heldByFight = false;
  if (!isRunning(clock)) clock.runningSince = now;
  return clock.session;
}

export function passTime(clock, ms) {
  clock.totalMs = (clock.totalMs || 0) + Math.max(0, Math.floor(Number(ms) || 0));
  return clock;
}

// A paused fight holds the clock; un-pausing lets it go again (only if it
// was the fight that stopped it, not the GM's own Pause).
export function holdForFight(clock, paused, now = Date.now()) {
  if (paused && isRunning(clock)) { pauseClock(clock, now); clock.heldByFight = true; }
  else if (!paused && clock.heldByFight) resumeClock(clock, now);
  return clock;
}

// What players are sent: the reading at sending time and whether it runs.
export function clockView(clock, now = Date.now()) {
  return { ms: clockMs(clock, now), running: isRunning(clock), session: clock?.session || 0 };
}

// A player's local reading of a view received at `receivedAt`.
export function viewMs(view, receivedAt, now = Date.now()) {
  if (!view) return 0;
  return view.ms + (view.running ? Math.max(0, now - receivedAt) : 0);
}

// "6h 22m 18s" (days appear once there are any: "2d 3h 05m 00s").
export function formatPlayTime(ms) {
  const s = Math.floor(Math.max(0, ms) / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, "0");
  if (d) return `${d}d ${h}h ${pad(m)}m ${pad(sec)}s`;
  if (h) return `${h}h ${pad(m)}m ${pad(sec)}s`;
  return `${m}m ${pad(sec)}s`;
}

// Short countdown for deliveries: "0:45", "12:03", "3h 04m", "2d 05h".
export function formatCountdown(ms) {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  if (s >= 86400) return `${Math.floor(s / 86400)}d ${String(Math.floor((s % 86400) / 3600)).padStart(2, "0")}h`;
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function loadClock(code) {
  try { return { ...newClock(), ...JSON.parse(localStorage.getItem(CLOCK_KEY(code)) || "null") }; } catch { return newClock(); }
}
export function saveClock(code, clock) {
  try { localStorage.setItem(CLOCK_KEY(code), JSON.stringify(clock)); } catch { /* storage may be blocked */ }
}
