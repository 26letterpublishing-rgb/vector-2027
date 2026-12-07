// The easter egg title song, part 1 (Jason, 2026-12-07): "I want the background blips to start to play the tune
// using blips after about 30 seconds after the logo finished appearing." The tune is the hook of Jason's song
// "Half-Time Pulse" (Suno), measured from the recording: 144 BPM felt in half time, D minor, a one-bar
// Dm / A7-over-C# vamp, and a chromatic 4-bar line heard 8+ times in the song (0:03, 0:18, 1:23, 1:30, 1:51...).
// - 30 s after the VECTOR logo locks in, the random background alerts stop being random: each "alert" is the next
//   piece of the hook, at the alerts' usual random gaps, in the alerts' voice.
// - *Once all four pieces have played, the blips lock into the song's tempo and loop the whole hook, with quiet
//   low blips on the bass notes. It stops (and the normal alerts come back) when the title screen goes away.
import { sound } from "./sound.js";
import { muteAlerts } from "./terminal.js";

const BPM = 144;
const EIGHTH = 60 / BPM / 2;
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
// MIDI notes: D5 74, B4 71, A#4 70, A4 69, G#4 68.
// The hook, in eighth notes: [note, eighths]. Bars: Dm, A7/C#, Dm, A7/C#.
export const HOOK = [
  [[74, 4], [69, 4]],
  [[69, 1], [68, 5], [71, 2]],
  [[71, 1], [70, 1], [69, 1], [70, 1], [69, 4]],
  [[69, 1], [68, 7]],
];
// The bass under each bar (half time: beats 1 and 3): D2 and C#2.
const BASS = [38, 37, 38, 37];
// The four "alerts" before it locks in: one bar each, played quick like an alert.
const PIECES = HOOK;

const ready = () => sound.ready() && sound.master;
// One blip: the alerts' square voice. soft: the quieter repeats that hold a long note ("pulse").
function blip(t, midi, dur, peak = 0.05, type = "square") {
  const ctx = sound.ctx, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(hz(midi), t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.setValueAtTime(peak, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(sound.master); o.start(t); o.stop(t + dur + 0.02);
}
// A bar of the hook from time t; quick: alert-style (squeezed), otherwise in tempo.
function playBar(t, bar, { quick = false, bass = null } = {}) {
  const step = quick ? 0.075 : EIGHTH;
  for (const [midi, len] of bar) {
    blip(t, midi, quick ? 0.06 : Math.min(0.12, EIGHTH * 0.8), 0.05);
    // A held note pulses: soft repeats on each eighth (the song's "pulse").
    if (!quick) for (let k = 1; k < len; k++) blip(t + k * step, midi, 0.05, 0.018);
    t += (quick ? Math.min(len, 2) : len) * step;
  }
  if (bass != null) { blip(t - 8 * step, bass, 0.14, 0.05, "triangle"); blip(t - 4 * step, bass, 0.14, 0.04, "triangle"); }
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
      while (t < sound.ctx.currentTime + 1.2) { t = playBar(t, HOOK[bar % 4], { bass: BASS[bar % 4] }); bar += 1; }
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
