// The play clock: total play time across every session (Jason, 2026-11-28:
// "This time must represent total play time, not just that combat
// encounter"). Like Spaceship Architect's session clock, the GM presses
// Begin Session and can Pause / Resume; it runs in real time while running,
// fights included, and holds still while a fight is paused. The GM's Pass
// time adds to it. Cart Mart deliveries count down on it.
//
// State is plain data, saved on the GM's computer per room:
//   { totalMs, runningSince (wall-clock ms) | null, session, heldByFight }
//   over: End Session was pressed and the clock hasn't run since (clockNudge below)
//   ended: the last session the GM ended (End Session); the Lore Videos follow it (engine/lorevideos.js).
// The clock's reading = totalMs + time since runningSince.

export const CLOCK_KEY = (code) => `vector.clock.${code}`;

export function newClock() {
  return { totalMs: 0, runningSince: null, session: 0, heldByFight: false, startDate: DEFAULT_START_DATE };
}

// ---- The in-game date (Jason, 2026-11-30): campaigns start on Jan 1, 2081
// (the GM can change it in Settings); the play clock counts from there, so
// passing time and resting move the date too.
export const DEFAULT_START_DATE = "2081-01-01";
export function cleanStartDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return DEFAULT_START_DATE;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && +m[1] >= 1900 && +m[1] <= 9999 ? iso : DEFAULT_START_DATE;
}
// The in-game date and time after playMs of play.
export function gameDate(startDate, playMs) {
  const [y, mo, d] = cleanStartDate(startDate).split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, d) + Math.max(0, playMs || 0));
}
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// "Sun, Jan 1, 2082"
export function formatGameDate(date) {
  return `${DAYS[date.getUTCDay()]}, ${MONTHS[date.getUTCMonth()].slice(0, 3)} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}
// A birthday is { month: 1-12, day: 1-31 }. Feb 29 birthdays count on Feb 28 in other years.
export function isBirthday(birthday, date) {
  if (!birthday?.month || !birthday?.day) return false;
  const m = date.getUTCMonth() + 1;
  const d = date.getUTCDate();
  if (birthday.month === 2 && birthday.day === 29 && m === 2 && d === 28) {
    const y = date.getUTCFullYear();
    return !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0));
  }
  return m === birthday.month && d === birthday.day;
}

export function clockMs(clock, now = Date.now()) {
  if (!clock) return 0;
  return Math.max(0, (clock.totalMs || 0) + (clock.runningSince != null ? Math.max(0, now - clock.runningSince) : 0));
}

export const isRunning = (clock) => clock?.runningSince != null;

// Which button the clock bar lights up (Jason, 2026-12-30: "it's very easy for the GM to forget to press the Begin Session
// button"): "begin" before the first session and after End Session, "resume" on a pause* (Begin Session would start the next
// session there), "" while it runs or while a fight holds it. clock.over: End Session was pressed, and not Resume since.
export function clockNudge(clock) {
  if (!clock || isRunning(clock) || clock.heldByFight) return "";
  return !clock.session || (clock.over ?? (clock.ended || 0) >= clock.session) ? "begin" : "resume";
}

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
  clock.over = false;
  delete clock.stoppedAt;
  return clock;
}

// Begin Session N+1: the clock starts (or keeps) running.
export function beginSession(clock, now = Date.now()) {
  clock.session = (clock.session || 0) + 1;
  clock.heldByFight = false;
  delete clock.over;
  delete clock.stoppedAt;
  if (!isRunning(clock)) clock.runningSince = now;
  return clock.session;
}

export function passTime(clock, ms) {
  const add = Math.max(0, Math.floor(Number(ms) || 0));
  clock.totalMs = (clock.totalMs || 0) + add;
  // Kept apart too: hallucinations count only real play time (Jason, 2026-12-15: "Only real play time counts").
  clock.skippedMs = (clock.skippedMs || 0) + add;
  return clock;
}

// During a fight (Jason, 2026-12-20): "When combat pauses time (while a players combat window is counting down) and when
// time is slowed down (command window expires, time-slow effects) the in-game clock should match that speed."
// While a fight is on, the clock is held and the fight's own seconds are added instead (fightMs). When the fight is
// over, the clock runs on its own again, unless the GM had stopped it before the fight.
export function followFight(clock, fighting, fightMs = 0, now = Date.now()) {
  if (fighting) {
    if (isRunning(clock)) { pauseClock(clock, now); clock.heldByFight = true; }
    if (clock.heldByFight && fightMs > 0) clock.totalMs = (clock.totalMs || 0) + Math.floor(fightMs);
  } else if (clock.heldByFight) resumeClock(clock, now);
  return clock;
}

// (Before 2026-12-20) A paused fight holds the clock; un-pausing lets it go again (only if it
// was the fight that stopped it, not the GM's own Pause).
export function holdForFight(clock, paused, now = Date.now()) {
  if (paused && isRunning(clock)) { pauseClock(clock, now); clock.heldByFight = true; }
  else if (!paused && clock.heldByFight) resumeClock(clock, now);
  return clock;
}

// What players are sent: the reading at sending time and whether it runs.
export function clockView(clock, now = Date.now()) {
  return { ms: clockMs(clock, now), running: isRunning(clock), session: clock?.session || 0, startDate: cleanStartDate(clock?.startDate), skipped: clock?.skippedMs || 0 };
}

// A player's local reading of a view received at `receivedAt`.
export function viewMs(view, receivedAt, now = Date.now()) {
  if (!view) return 0;
  return view.ms + (view.running ? Math.max(0, now - receivedAt) : 0);
}
// Real play time: the play clock without the GM's Skip ahead and the party's rests (passTime).
export const realViewMs = (view, receivedAt, now = Date.now()) => Math.max(0, viewMs(view, receivedAt, now) - (view?.skipped || 0));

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

// The clock stops when the GM closes Vector (Jason, 2026-12-23): it used to run on all week. While a GM page is open it
// writes the time down (beatClock); a page that opens later finds the gap and pauses the clock where it was last seen.
// *A gap under 2 minutes (a refresh, a sleeping tab) changes nothing.
export const CLOCK_GAP_MS = 2 * 60 * 1000;
const SEEN_KEY = (code) => `vector.clockSeen.${code}`;
export function stopIfAway(clock, seen, now = Date.now()) {
  if (!isRunning(clock) || !(seen > 0) || now - seen < CLOCK_GAP_MS) return false;
  const at = Math.max(seen, clock.runningSince);
  pauseClock(clock, at);
  clock.stoppedAt = at;
  return true;
}
export function beatClock(code, clock) {
  if (code && isRunning(clock)) try { localStorage.setItem(SEEN_KEY(code), String(Date.now())); } catch { /* storage may be blocked */ }
}
export function loadClock(code) {
  try {
    const clock = { ...newClock(), ...JSON.parse(localStorage.getItem(CLOCK_KEY(code)) || "null") };
    if (stopIfAway(clock, Number(localStorage.getItem(SEEN_KEY(code))))) saveClock(code, clock);
    return clock;
  } catch { return newClock(); }
}
export function saveClock(code, clock) {
  beatClock(code, clock);
  try { localStorage.setItem(CLOCK_KEY(code), JSON.stringify(clock)); } catch { /* storage may be blocked */ }
}
