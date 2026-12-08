// The easter egg title song (Jason, 2026-12-07). The tune is the chorus of Jason's song "Half-Time Pulse" (Suno;
// 144 BPM felt in half time), with the notes and timing Jason gave on the tune keyboard.
// 1. Waiting: 30 s after the VECTOR logo locks in ("after about 30 seconds after the logo finished appearing").
// 2. Morph (Jason: "the blips and chirps that are already in the background menu slowly morph from the way they
//    currently sound to the new sound"): *8 alerts. The first is an ordinary background alert; each one after
//    plays the next piece of the chorus a little more: its pitches slide from the alert's high chirps down to the
//    chorus notes, its notes stretch from chirps to the chorus's real lengths, and the gaps between alerts shrink.
// 3. Locked: the blips play the chorus in tempo, melody only ("no drums or base"), one blip per note.
// 4. Song (Jason: "add an audio file (full song) that starts playing after the notes repeat at the true rhythm about
//    4 times"): after 4 times round, the full song starts from the top on the next bar line, in time with the
//    blips, *and the blips hand over to it (they stop). *The song plays on the Music volume. When it ends, the
//    normal alerts come back; it doesn't start again until the title screen is reached again.
// Leaving the title screen stops it all (the song fades out quickly) and the normal alerts come back.
import { sound } from "./sound.js";
import { muteAlerts, ALERTS } from "./terminal.js";

const BPM = 144;
const EIGHTH = 60 / BPM / 2;
const BAR = 8 * EIGHTH;
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
// MIDI notes: C5 72, B4 71, A#4 70, A4 69, D4 62. null = a rest.
// The chorus, in eighth notes: [note, eighths]. Jason gave the notes ("D4 - A4 (pause) A4 - C5 - B4 - A#4 - A4 - A4")
// and tapped the timing twice on the tune keyboard (2026-12-07); both times matched. *It repeats every 4 bars.
export const HOOK = [
  [[62, 1], [null, 3], [69, 1], [null, 3]],
  [[null, 4], [69, 1.5], [72, 1], [71, 1.5]],
  [[70, 1], [69, 1], [null, 1], [69, 1], [null, 4]],
  [[null, 8]],
];
// The bars with notes: the pieces the morphing alerts play
const PIECES = HOOK.filter((bar) => bar.some(([m]) => m != null));
export const MORPH_ALERTS = 8;
export const LOOPS_BEFORE_SONG = 4;
export const SONG_URL = "assets/music/half-time-pulse.m4a";
// The song's first bar line (its bars fall every 1.667 s from here; bar 49 is at 80.2 s)
const SONG_BAR_ONE = 0.2;

const ready = () => sound.ready() && sound.master;
const lerp = (a, b, p) => a + (b - a) * p;
// One blip in the alerts' square voice, held for dur
function blip(t, f, dur, peak) {
  const ctx = sound.ctx, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "square"; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.setValueAtTime(peak, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(sound.master); o.start(t); o.stop(t + dur + 0.02);
}
// A bar of the chorus in tempo from time t
function playBar(t, bar) {
  for (const [midi, len] of bar) {
    const span = len * EIGHTH;
    if (midi != null) blip(t, hz(midi), span - 0.03, 0.04);
    t += span;
  }
  return t;
}
// A morphing alert: p = 0 is an ordinary alert, p → 1 is the chorus piece in tempo.
// Exported for the preview and tests: returns the notes as [time offset, frequency, duration, peak].
export function morphNotes(p, alert, piece) {
  const out = [];
  let t = 0;
  if (p <= 0) {
    for (const [f, d] of alert) { if (f) out.push([t, f, d, 0.05]); t += d + 0.03; }
    return out;
  }
  const tones = alert.filter(([f]) => f);
  let j = 0;
  for (const [midi, len] of piece) {
    if (midi == null) { t += lerp(0.04, len * EIGHTH, p); continue; }
    const [fa, da] = tones[j % tones.length]; j += 1;
    // Pitch slides in octaves (log space); length and spacing stretch toward the real ones.
    const f = Math.pow(fa, 1 - p) * Math.pow(hz(midi), p);
    const dur = lerp(da, len * EIGHTH - 0.03, p);
    out.push([t, f, dur, lerp(0.05, 0.04, p)]);
    t += lerp(da + 0.03, len * EIGHTH, p);
  }
  return out;
}

// The full song, decoded once it's needed (and let go when it has played)
let songBuf = null, songLoading = null;
function loadSong() {
  if (songBuf || songLoading) return songLoading;
  songLoading = fetch(SONG_URL).then((r) => r.arrayBuffer()).then((a) => sound.ctx.decodeAudioData(a))
    .then((b) => { songBuf = b; }).catch(() => { /* no song: the blips just keep looping */ }).finally(() => { songLoading = null; });
  return songLoading;
}

let state = null;
const onTitle = (isTitle) => isTitle() && document.body.classList.contains("term") && !document.body.classList.contains("hush") && !document.hidden;

// Start counting once the logo is in. isTitle: is the title screen still up? Returns a stop function.
// opts.after: the wait (ms, default 30 s). opts.onStage(stage, info): "waiting" | "morph" (info: n of 8) |
// "locked" (info: times round) | "song" | "done" | "stopped".
export function startTitleSong(isTitle, { after = 30000, onStage = () => {} } = {}) {
  stopTitleSong();
  const me = (state = { timers: [], loop: null, stage: "waiting", src: null, gain: null });
  const set = (s, info) => { me.stage = s; onStage(s, info); };
  const later = (fn, ms) => me.timers.push(setTimeout(() => { if (state === me) fn(); }, ms));
  const guard = () => { if (state === me && onTitle(isTitle)) return true; if (state === me) stopTitleSong(); return false; };
  set("waiting");
  let k = 0;
  const nextAlert = () => {
    if (!guard()) return;
    if (!ready()) return later(nextAlert, 1000);
    muteAlerts(true);
    loadSong();
    if (k < MORPH_ALERTS) {
      const p = k / MORPH_ALERTS;
      const alert = ALERTS[Math.floor(Math.random() * ALERTS.length)];
      const t0 = sound.ctx.currentTime + 0.02;
      for (const [dt, f, d, peak] of morphNotes(p, alert, PIECES[k % PIECES.length])) blip(t0 + dt, f, d, peak);
      k += 1;
      set("morph", k);
      // The gaps shrink from the alerts' usual 5–12 s to a couple of seconds.
      const q = (k - 1) / (MORPH_ALERTS - 1);
      return later(nextAlert, lerp(5000, 1600, q) + Math.random() * lerp(7000, 900, q));
    }
    lockIn();
  };
  const lockIn = (fromRound = 0) => {
    set("locked", fromRound);
    let t = sound.ctx.currentTime + 0.1, bar = fromRound * HOOK.length, songAt = null;
    // Schedule ahead a bar at a time; after 4 times round (and once the song is ready), the song takes over.
    const tick = () => {
      if (!guard()) return;
      if (songAt != null) { if (sound.ctx.currentTime >= songAt && me.stage !== "song") set("song"); return; }
      while (t < sound.ctx.currentTime + 1.2) {
        if (bar % HOOK.length === 0 && bar / HOOK.length >= LOOPS_BEFORE_SONG && songBuf) { songAt = t; startSong(t); return; }
        t = playBar(t, HOOK[bar % HOOK.length]); bar += 1;
        if (bar % HOOK.length === 0) { const round = bar / HOOK.length; later(() => set("locked", round), Math.max(0, (t - sound.ctx.currentTime) * 1000)); }
      }
    };
    tick();
    me.loop = setInterval(tick, 250);
  };
  const startSong = (t) => {
    const ctx = sound.ctx, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = songBuf; src.connect(g).connect(sound.music);
    src.start(t, SONG_BAR_ONE);
    src.onended = () => { if (state === me && me.src === src) { songBuf = null; set("done"); stopTitleSong(); } };
    me.src = src; me.gain = g;
  };
  later(() => { if (guard()) nextAlert(); }, after);
  me.skip = () => { me.timers.forEach(clearTimeout); me.timers = []; if (me.stage === "waiting") nextAlert(); };
  // The preview's "skip to the song": go straight to the last time round before the song.
  me.skipToSong = () => {
    if (me.stage === "locked" || me.stage === "song") return;
    me.timers.forEach(clearTimeout); me.timers = []; k = MORPH_ALERTS;
    muteAlerts(true); loadSong(); lockIn(LOOPS_BEFORE_SONG - 1);
  };
  me.onStage = set;
  return stopTitleSong;
}
export function skipTitleSongWait() { state?.skip?.(); }
export function skipToTitleSong() { state?.skipToSong?.(); }
export function stopTitleSong() {
  if (!state) return;
  const s = state;
  state = null;
  s.timers.forEach(clearTimeout);
  clearInterval(s.loop);
  if (s.src) {
    const t = sound.ctx.currentTime;
    s.src.onended = null;
    s.gain.gain.setValueAtTime(s.gain.gain.value, t); s.gain.gain.linearRampToValueAtTime(0, t + 0.8);
    try { s.src.stop(t + 0.85); } catch { /* already stopped */ }
  }
  muteAlerts(false);
  s.onStage?.("stopped");
}
