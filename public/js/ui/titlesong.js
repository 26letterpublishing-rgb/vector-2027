// The easter egg title song (Jason, 2026-12-07). The tune is the chorus of Jason's song "Half-Time Pulse" (Suno;
// 144 BPM felt in half time), with the notes and timing Jason gave on the tune keyboard.
// 1. Waiting: 8 s after the VECTOR logo locks in (Jason: "After the logo forms wait 8 seconds instead of 30").
// 2. Morph (Jason: "the blips and chirps that are already in the background menu slowly morph from the way they
//    currently sound to the new sound"): *8 alerts. The first is an ordinary background alert; each one after
//    plays the next piece of the chorus a little more: its pitches slide from the alert's high chirps down to the
//    chorus notes, its notes stretch from chirps to the chorus's real lengths, and the gaps between alerts shrink.
// 3. Locked: the blips play the chorus in tempo, melody only ("no drums or base"), one blip per note.
// 4. Song: the Vector Theme song (Jason's "Vector Theme song.m4a", 3:59, about 143.5 BPM, bar 1 right at 0:00).
//    Jason: "I want the actual song to start playing in the middle of the 4th set": it starts from the top on bar 3
//    of the 4th time round, in time with the blips, and "fade[s] into full volume over the course of 15 seconds".
//    *The blips finish that 4th time round, then stop. *The song plays on the Music volume.
// 5. Red (Jason): "After the song plays for 1 minute and 11 seconds, the screen starts to fade slowly from green to
//    red, and then at 1:20 there's a sharp shift in the color to be a bright red. If possible I'd like the red to
//    pulsate with the sound of the music." (Jason's own exception to "red is for game-wide pauses".) The whole page
//    is recoloured with a CSS filter on <html>; the pulse follows the song's bass.
// When the song ends, or the title screen goes away, it all stops: the song fades out, the green comes back and the
// normal alerts return. It doesn't start again until the title screen is reached again.
// "The timing is critical so I may have multiple fine adjustments": every timing is in TIMING below.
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
export const LOOPS_BEFORE_SONG = 4; // (the preview's count; TIMING.songRound decides)
export const SONG_URL = "assets/music/vector-theme.m4a";
// Every timing, in one place (seconds unless noted)
export const TIMING = {
  wait: 8, // after the logo, before the morph starts
  songRound: 4, // the song comes in during this time round of the blips...
  songBar: 3, // ...on this bar of it (1-4; 3 = the middle)
  songNudge: 0, // move the song's start (seconds; + = later, − = earlier)
  songFrom: 0, // where in the song file to start
  fadeIn: 15, // the song's fade up to full volume
  redFadeAt: 71, // song time (1:11): the green starts fading toward red
  brightRedAt: 80, // song time (1:20): sharp shift to bright, pulsing red
};
const ROUND_BARS = 4;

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

// The full song, decoded once it's needed (and kept for another visit to the title screen)
let songBuf = null, songLoading = null;
function loadSong() {
  if (songBuf || songLoading) return songLoading;
  songLoading = fetch(SONG_URL).then((r) => r.arrayBuffer()).then((a) => sound.ctx.decodeAudioData(a))
    .then((b) => { songBuf = b; }).catch(() => { /* no song: the blips just keep looping */ }).finally(() => { songLoading = null; });
  return songLoading;
}

// ------------------------------------------------------------------ red ----
// The colour of the whole page, as an SVG colour-matrix filter on <html> (CSS hue-rotate left the light text pink):
// mix = 0 is the normal green, 1 is red (the page's brightness, mostly its green, goes into the red channel).
// The fade to red runs to a *dim red (75%); at "bright red" it snaps to full and pulses with the song's bass
// (pulse 0-1): *dimmer between hits, brighter with a red glow over the whole screen on each hit.
const ID = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
const RED = [0.45, 1.25, 0.3, 0, 0, 0, 0.1, 0, 0, 0, 0, 0.08, 0.04, 0, 0, 0, 0, 0, 1, 0];
let matrix = null, painted = 0, unpaintRaf = 0;
function filterEl() {
  if (matrix?.isConnected) return matrix;
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
  svg.setAttribute("aria-hidden", "true"); svg.setAttribute("width", "0"); svg.setAttribute("height", "0");
  svg.style.position = "absolute";
  const f = document.createElementNS(ns, "filter"); f.id = "title-song-red"; f.setAttribute("color-interpolation-filters", "sRGB");
  matrix = document.createElementNS(ns, "feColorMatrix"); matrix.setAttribute("type", "matrix");
  f.append(matrix); svg.append(f); document.body.append(svg);
  return matrix;
}
// mix: how far to red. The green fades out faster than the red comes in, so the middle is a dark red-brown rather
// than olive. boost scales the red channel; glow adds red to everything (the whole screen flashes on a bass hit).
function setMix(mix, boost = 1, glow = 0) {
  cancelAnimationFrame(unpaintRaf);
  painted = mix;
  if (mix <= 0) { document.documentElement.style.filter = ""; return; }
  const keep = Math.pow(1 - mix, 2.2), add = Math.min(1, mix);
  const m = ID.map((v, i) => (v * keep + RED[i] * add) * (i < 5 ? boost : 1) + (i === 4 ? glow : 0));
  filterEl().setAttribute("values", m.map((v) => v.toFixed(3)).join(" "));
  document.documentElement.style.filter = "url(#title-song-red)";
}
function paint(fade, bright, pulse) {
  if (!bright) setMix(fade, 0.75);
  else setMix(1, 0.6 + 0.8 * pulse, 0.1 * pulse * pulse);
}
// Back to green over 1.5 s
function unpaint() {
  if (!painted) return;
  const from = painted, t0 = performance.now();
  const step = () => {
    const p = Math.min(1, (performance.now() - t0) / 1500);
    setMix(from * (1 - p));
    if (p < 1) unpaintRaf = requestAnimationFrame(step);
  };
  step();
}

let state = null;
const onTitle = (isTitle) => isTitle() && document.body.classList.contains("term") && !document.body.classList.contains("hush") && !document.hidden;

// Start counting once the logo is in. isTitle: is the title screen still up? Returns a stop function.
// opts.timing: changes to TIMING (the preview's fine-tuning). opts.onStage(stage, info): "waiting" | "morph"
// (info: n of 8) | "locked" (info: times round) | "song" (info: song time, s) | "done" | "stopped".
export function startTitleSong(isTitle, { timing = {}, onStage = () => {} } = {}) {
  stopTitleSong();
  const T = { ...TIMING, ...timing };
  const me = (state = { timers: [], loop: null, raf: 0, stage: "waiting", src: null, gain: null });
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
  // The song comes in on this bar of the blips (counting from 0); the blips stop at the end of that time round.
  const songBar = (T.songRound - 1) * ROUND_BARS + (T.songBar - 1);
  const lockIn = (fromRound = 0) => {
    set("locked", fromRound);
    let t = sound.ctx.currentTime + 0.1, bar = fromRound * ROUND_BARS, songAt = null, endBar = Infinity;
    // Schedule ahead a bar at a time (the interval keeps checking the title screen is still up while the song plays).
    // If the song isn't ready yet, the blips go round again and it tries next time.
    const tick = () => {
      if (!guard()) return;
      while (t < sound.ctx.currentTime + 1.2 && bar < endBar) {
        if (songAt == null && bar % ROUND_BARS === songBar % ROUND_BARS && bar >= songBar && songBuf) {
          songAt = t; startSong(t + T.songNudge);
          endBar = (Math.floor(bar / ROUND_BARS) + 1) * ROUND_BARS; // the blips finish this time round
        }
        t = playBar(t, HOOK[bar % ROUND_BARS]); bar += 1;
        if (bar % ROUND_BARS === 0) { const round = bar / ROUND_BARS; later(() => { if (me.stage === "locked") set("locked", round); }, Math.max(0, (t - sound.ctx.currentTime) * 1000)); }
      }
    };
    tick();
    me.loop = setInterval(tick, 250);
  };
  const startSong = (t, from = T.songFrom, gainNow = null) => {
    const ctx = sound.ctx, src = ctx.createBufferSource(), g = ctx.createGain(), an = ctx.createAnalyser();
    t = Math.max(t, ctx.currentTime + 0.02);
    src.buffer = songBuf;
    an.fftSize = 2048; an.smoothingTimeConstant = 0.5;
    src.connect(g).connect(sound.music);
    g.connect(an);
    // The fade-in: from silence to full volume over 15 s (counted from the song's own start)
    const into = from - T.songFrom;
    if (gainNow != null || into >= T.fadeIn) g.gain.setValueAtTime(1, t);
    else { g.gain.setValueAtTime(into / T.fadeIn, t); g.gain.linearRampToValueAtTime(1, t + (T.fadeIn - into)); }
    src.start(t, from);
    src.onended = () => { if (state === me && me.src === src) { set("done"); stopTitleSong(); } };
    me.src = src; me.gain = g; me.songStart = t - from;
    // The colour follows the song's own clock.
    const bins = new Uint8Array(an.frequencyBinCount), hzPerBin = ctx.sampleRate / an.fftSize;
    const lo = Math.max(1, Math.floor(40 / hzPerBin)), hi = Math.ceil(160 / hzPerBin);
    let level = 0, peak = 0.2, shown = 0, lastInfo = -1;
    const frame = () => {
      if (state !== me) return;
      const now = ctx.currentTime - me.songStart;
      if (now >= from - 0.05 && me.stage !== "song") set("song", Math.max(0, now));
      if (me.stage === "song" && Math.floor(now) !== lastInfo) { lastInfo = Math.floor(now); onStage("song", Math.max(0, now)); }
      let pulse = 0;
      if (now >= T.brightRedAt) {
        // Bass hits: the bass now against its own recent average (so a held bass note settles back down); each hit
        // flashes up at once and fades over about a third of a second.
        an.getByteFrequencyData(bins);
        let s = 0; for (let i = lo; i <= hi; i++) s += bins[i];
        const v = s / ((hi - lo + 1) * 255);
        level = v > level ? level + (v - level) * 0.7 : level + (v - level) * 0.3;
        peak = peak + (level - peak) * 0.03; // the recent average
        const hit = Math.max(0, Math.min(1, (level - peak * 1.05) / (peak * 0.35 + 0.01)));
        shown = Math.max(hit, shown * 0.88);
        pulse = shown;
      }
      if (now < T.redFadeAt) paint(0, false, 0);
      else if (now < T.brightRedAt) paint(Math.min(1, (now - T.redFadeAt) / (T.brightRedAt - T.redFadeAt)), false, 0);
      else paint(1, true, pulse);
      me.raf = requestAnimationFrame(frame);
    };
    me.raf = requestAnimationFrame(frame);
  };
  later(() => { if (guard()) nextAlert(); }, T.wait * 1000);
  me.skip = () => { me.timers.forEach(clearTimeout); me.timers = []; if (me.stage === "waiting") nextAlert(); };
  // The preview: go straight to the time round before the song comes in.
  me.skipToSong = () => {
    if (me.stage === "locked" || me.stage === "song") return;
    me.timers.forEach(clearTimeout); me.timers = []; k = MORPH_ALERTS;
    muteAlerts(true); loadSong(); lockIn(Math.max(0, T.songRound - 2));
  };
  // The preview: play the song from a moment (s) at full volume, with no blips (to check the red).
  me.jumpTo = async (sec) => {
    me.timers.forEach(clearTimeout); me.timers = []; clearInterval(me.loop); me.loop = null; k = MORPH_ALERTS;
    if (me.src) { try { me.src.onended = null; me.src.stop(); } catch { /* done */ } cancelAnimationFrame(me.raf); }
    muteAlerts(true);
    await loadSong();
    if (state !== me || !songBuf) return;
    startSong(sound.ctx.currentTime + 0.05, sec, 1);
  };
  me.onStage = set;
  return stopTitleSong;
}
export function skipTitleSongWait() { state?.skip?.(); }
export function skipToTitleSong() { state?.skipToSong?.(); }
export function jumpTitleSong(sec) { state?.jumpTo?.(sec); }
export function stopTitleSong() {
  if (!state) return;
  const s = state;
  state = null;
  s.timers.forEach(clearTimeout);
  clearInterval(s.loop);
  cancelAnimationFrame(s.raf);
  if (s.src) {
    const t = sound.ctx.currentTime;
    s.src.onended = null;
    s.gain.gain.cancelScheduledValues(t);
    s.gain.gain.setValueAtTime(s.gain.gain.value, t); s.gain.gain.linearRampToValueAtTime(0, t + 0.8);
    try { s.src.stop(t + 0.85); } catch { /* already stopped */ }
  }
  unpaint();
  muteAlerts(false);
  s.onStage?.("stopped");
}
