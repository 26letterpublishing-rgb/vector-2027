// The easter egg title song, part 1 (Jason, 2026-12-07): "I want the background blips to start to play the tune
// using blips after about 30 seconds after the logo finished appearing." The tune is the hook of Jason's song
// "Half-Time Pulse" (Suno), measured from the recording: 144 BPM felt in half time, D minor, a one-bar
// Dm / A7-over-C# vamp, and a chromatic 4-bar line heard 8+ times in the song (0:03, 0:18, 1:23, 1:30, 1:51...).
// - 30 s after the VECTOR logo locks in, the random background alerts stop being random: each "alert" is the next
//   piece of the hook, at the alerts' usual random gaps, in the alerts' voice.
// - *Once all the pieces have played, the blips lock into the song's tempo and loop the whole hook. Melody only
//   (Jason: "i only want the melody to play. no drums or base."): each note is one blip held for its length. It stops (and the normal alerts come back) when the title screen goes away.
import { sound } from "./sound.js";
import { muteAlerts } from "./terminal.js";

const BPM = 144;
const EIGHTH = 60 / BPM / 2;
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
// MIDI notes: C5 72, B4 71, A#4 70, A4 69, D4 62. null = a rest.
// The chorus, in eighth notes: [note, eighths]. Jason gave the notes ("D4 - A4 (pause) A4 - C5 - B4 - A#4 - A4 - A4")
// and tapped the timing twice on the tune keyboard (2026-12-07); both times matched: D4 on 1, A4 halfway through
// bar 1, then from bar 2's second half A4 C5 B4 A#4 A4 A4 (12, 13.5, 14.5, 16, 17, 19 in eighths). *It repeats every 4 bars.
export const HOOK = [
  [[62, 1], [null, 3], [69, 1], [null, 3]],
  [[null, 4], [69, 1.5], [72, 1], [71, 1.5]],
  [[70, 1], [69, 1], [null, 1], [69, 1], [null, 4]],
  [[null, 8]],
];
// The "alerts" before it locks in: one bar each (the bars with notes), played quick like an alert.
const PIECES = HOOK.filter((bar) => bar.some(([m]) => m != null));

const ready = () => sound.ready() && sound.master;
// One blip: the alerts' square voice, held for dur.
function blip(t, midi, dur, peak = 0.05, type = "square") {
  const ctx = sound.ctx, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(hz(midi), t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.setValueAtTime(peak, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(sound.master); o.start(t); o.stop(t + dur + 0.02);
}
// A bar of the hook from time t; quick: alert-style (squeezed), otherwise in tempo. One blip per note, held for
// its length (a short gap before the next).
function playBar(t, bar, { quick = false } = {}) {
  const step = quick ? 0.075 : EIGHTH;
  for (const [midi, len] of bar) {
    const span = (quick ? Math.min(len, 2) : len) * step;
    if (midi == null) { t += span; continue; }
    blip(t, midi, quick ? 0.06 : span - 0.03, quick ? 0.05 : 0.04);
    t += span;
  }
  return t;
}

let state = null;
const onTitle = (isTitle) => isTitle() && document.body.classList.contains("term") && !document.body.classList.contains("hush") && !document.hidden;

// Start counting once the logo is in. isTitle: is the title screen still up? Returns a stop function.
// opts.after: the wait (ms, default 30 s). opts.onStage(stage): "waiting" | "pieces" | "locked" | "stopped".
export function startTitleSong(isTitle, { after = 30000, gap = [3500, 6500], onStage = () => {} } = {}) {
  stopTitleSong();
  const me = (state = { timers: [], loop: null, stage: "waiting" });
  const set = (s) => { me.stage = s; onStage(s); };
  const later = (fn, ms) => me.timers.push(setTimeout(() => { if (state === me) fn(); }, ms));
  const guard = () => { if (onTitle(isTitle)) return true; stopTitleSong(); return false; };
  set("waiting");
  let piece = 0;
  const nextPiece = () => {
    if (!guard()) return;
    if (!ready()) return later(nextPiece, 1000);
    muteAlerts(true);
    if (piece < PIECES.length) {
      playBar(sound.ctx.currentTime + 0.02, PIECES[piece], { quick: true });
      piece += 1;
      return later(nextPiece, gap[0] + Math.random() * (gap[1] - gap[0]));
    }
    lockIn();
  };
  const lockIn = () => {
    set("locked");
    let t = sound.ctx.currentTime + 0.1, bar = 0;
    // Schedule ahead a bar at a time.
    const tick = () => {
      if (state !== me || !guard()) return;
      while (t < sound.ctx.currentTime + 1.2) { t = playBar(t, HOOK[bar % 4]); bar += 1; }
    };
    tick();
    me.loop = setInterval(tick, 250);
  };
  later(() => { if (guard()) { set("pieces"); nextPiece(); } }, after);
  me.skip = () => { me.timers.forEach(clearTimeout); me.timers = []; if (me.stage === "waiting") { set("pieces"); nextPiece(); } };
  me.onStage = set;
  return stopTitleSong;
}
export function skipTitleSongWait() { state?.skip?.(); }
export function stopTitleSong() {
  if (!state) return;
  const s = state;
  state = null;
  s.timers.forEach(clearTimeout);
  clearInterval(s.loop);
  muteAlerts(false);
  s.onStage?.("stopped");
}
