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
// 6. Jason's next round of notes (2026-12-07):
//    - "Each time there's a note you created, have one of the background random glitch characters appear in a random
//      location. Have them just a tiny bit brighter than the rest." (every chorus blip and morphing alert after the first)
//    - "Have the notes you created play one more time (a 5th time) but have them get a bit slower near the end."
//    - Glitches: "Around 1 minute ... slowly double them"; "At 2:40 ... start to go back to normal, slowly, but then
//      go back to doubled within about 30 seconds"; "At 3:43 they start to fade back to normal again."
//    - "At the 1:20 mark I want it to really go crazy. Have everything briefly flash red. Add some of your own
//      effects." *Mine: the screen shakes, a burst of big glitch glyphs, the static flares up, the logo tears
//      sideways; after that, the hardest bass hits give a small shake and a few big glyphs.
//    - "At 3:49 the screen starts to fade back to green slowly and 1 second after the song is over it's back to the
//      normal title screen. Do not loop this." ZOMBIEMOUSE stays red ("Don't have it fade back to green").
// 7. Jason's next notes (2026-12-07):
//    - The music's glitches "can't appear behind any other text on screen": they keep clear of text and pictures.
//    - "As the song fades in, have the background blips use the same logic as the beat and have them appear to the
//      beat of the playing song": from the song's start the random background glitches pause and come on the
//      song's beat instead (*143.5 BPM, kept in line by its bass hits; one beat in two at the normal rate, every
//      beat when doubled).
//    - "Have the single red flash just a tiny bit less pure red. Like 10%." *The flash adds 10% green and blue.
//    - The 1:20 shake again at 1:27, 1:33, 1:41, 1:47, 1:54, then "slightly more subtle" at 3:01 ... 3:32 (SHAKES).
//    - At 3:05 the 26 Letter Publishing mark changes from the pixel version to a clean vector one, and stays.
// If the title screen goes away it all stops at once: the song fades out, the green comes back and the normal
// alerts return. It doesn't start again until the title screen is reached again.
// "The timing is critical so I may have multiple fine adjustments": every timing is in TIMING below.
import { sound } from "./sound.js";
import { muteAlerts, ALERTS, spawnGlitch, setGlitchRate, setGlitchBeat, setStaticBoost, redZombiemouse, cleanSignatureMark, vectorLogo } from "./terminal.js";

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
  brightRedAt: 80, // song time (1:20): sharp shift to bright, pulsing red, and the craziness
  blipRounds: 5, // the blips play the chorus this many times round in all...
  slowDown: 0.6, // ...and the last time round slows down toward the end (its last note is 60% slower)
  glitchUpAt: 60, // song time (1:00): the background glitches start building...
  glitchUpTo: 69, // ...and are at their most (6x) by 1:09 (Jason: "by 109 ... x6 ... slowly spike")
  glitchDipAt: 160, // 2:40: they start back toward normal...
  glitchDipLow: 175, // ...reach it...
  glitchDipBack: 190, // ...and are doubled again by 3:10
  glitchDownAt: 218, // 3:38: calming down... (Jason: "slowly start to calm down around 3:38 ...")
  glitchDownTo: 228, // ...back to normal by 3:48
  greenAt: 229, // 3:49: the red starts fading back to green (all green 1 s after the song ends)
  logoLate: [3000, 6000], // ms: the VECTOR logo's last cells lock in by 6 s (was 14 s: "8 seconds sooner")
  cleanMarkAt: 185, // 3:05: the 26 Letter Publishing mark turns clean (vector)
  logoStillAt: 222, // 3:42: the VECTOR logo's glitches stop at once (Jason: "At 3:42 stop all Vector Logo glitches immediately")
  // Song times of the extra shakes: [seconds, strength]. 1 = the 1:20 shake (16 px, 1.4 s); *0.6 after 1:54.
  // Jason moved some by "about 3/4ths of a second": 1:41 earlier; 1:33, 3:01, 3:08, 3:28 later.
  shakes: [[87, 1], [93.75, 1], [100.25, 1], [107.25, 1], [114, 1],
    [181.5, 0.6], [183, 0.6], [185, 0.6], [188, 0.6], [190, 0.6], [195, 0.6], [202, 0.6], [208.75, 0.6], [212, 0.6]],
  glitchMax: 6, // the glitches at their most: 6 = six times as many as at the song's start (Jason)
  redBgUntil: 210, // 3:30: after the 1:20 flash the red background is a bit brighter (the static shows more) until
  // here, then it fades back as the song ends
};
// How many glitch glyphs, at a moment of the song (1 = normal)
export function glitchRateAt(t, T = TIMING) {
  const ramp = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  if (t < T.glitchUpAt) return 1;
  const up = T.glitchMax - 1;
  // *The rise is a slow spike (eased in: slow at first, steep at the end).
  if (t < T.glitchDipAt) return 1 + up * Math.pow(ramp(T.glitchUpAt, T.glitchUpTo), 2);
  if (t < T.glitchDipLow) return T.glitchMax - up * ramp(T.glitchDipAt, T.glitchDipLow);
  if (t < T.glitchDownAt) return 1 + up * ramp(T.glitchDipLow, T.glitchDipBack);
  return T.glitchMax - up * ramp(T.glitchDownAt, T.glitchDownTo);
}
const ROUND_BARS = 4;
// The Vector Theme's beat: about 143.5 BPM, its first bar line at 0:00 (measured from the recording)
const SONG_BEAT = 60 / 143.5, SONG_BAR1 = 0;

const ready = () => sound.ready() && sound.master;
const lerp = (a, b, p) => a + (b - a) * p;
// A brighter glitch glyph when a note starts (t: audio time)
function glitchAt(t) {
  setTimeout(() => { if (state) spawnGlitch({ hot: true, clear: true }); }, Math.max(0, (t - sound.ctx.currentTime) * 1000));
}
// One blip in the alerts' square voice, held for dur
function blip(t, f, dur, peak) {
  const ctx = sound.ctx, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "square"; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.setValueAtTime(peak, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(sound.master); o.start(t); o.stop(t + dur + 0.02);
}
// A bar of the chorus in tempo from time t. slow(pos): how much longer an eighth is at that point of the time
// round (pos in eighths from the round's start; 1 = in tempo).
function playBar(t, bar, { start = 0, slow = () => 1 } = {}) {
  let pos = start;
  for (const [midi, len] of bar) {
    const span = len * EIGHTH * slow(pos);
    if (midi != null) { blip(t, hz(midi), span - 0.03, 0.04); glitchAt(t); }
    t += span; pos += len;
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
// iPhones and iPads (every browser there runs on Safari's engine), and Safari on a Mac, don't apply the SVG filter to
// the text and logo (Jason, 2026-12-08: "the background turns redish, but all the text and everything else is green").
// There the red comes from three see-through layers over the page instead: one gives everything red's colour (keeping
// how bright it is), one darkens toward the red (multiply), one adds the bass glow and the flash (screen).
// ?redlayers=1 forces them anywhere (to test them).
const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
const RED_LAYERS = (/AppleWebKit/.test(ua) && !/Chrome\/|Chromium|Edg\/|Firefox/.test(ua))
  || (typeof location !== "undefined" && /[?&]redlayers=1/.test(location.search));
let layers = null;
function redLayers() {
  if (layers?.[0].isConnected) return layers;
  layers?.forEach((el) => el.remove());
  layers = ["color", "multiply", "screen"].map((mode) => {
    const el = document.createElement("div");
    el.className = "title-song-layer";
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = `position:fixed;inset:-60px;pointer-events:none;z-index:2147483647;mix-blend-mode:${mode};`;
    // Outside <body>: the shakes move <body>, which would drag the layers with it and leave part of the screen
    // uncovered (Jason: it "doesn't fade right" on his phone "durring the shakes only").
    document.documentElement.append(el);
    return el;
  });
  return layers;
}
function setLayers(mix, boost, glow, white) {
  if (mix <= 0) { layers?.forEach((el) => el.remove()); layers = null; return; }
  const [color, mult, scr] = redLayers();
  const c = (v) => Math.round(255 * Math.max(0, Math.min(1, v)));
  // Never part see-through: Safari stops blending a part see-through layer and just lays it over the page as a red
  // veil (Jason: "It flashes pure red then goes to mostly red, then normal"). So the colour layer is always solid and
  // its colour slides instead, from the page's own green (no change) to red.
  // *The colour hurries past yellow (it would look mustard) and the middle of the fade is darker, so it passes
  // through a dark red-brown like the filter does.
  const m = Math.min(1, mix * 1.4), mh = 1 - Math.pow(1 - m, 3);
  color.style.background = `hsl(${Math.round(lerp(145, 0, mh))}, ${Math.round(lerp(68, 100, mh))}%, 50%)`;
  // the green fades out faster than the red comes in (as with the filter), the red pulses with boost
  const keep = Math.pow(1 - mix, 2.2);
  const dip = 1 - 0.4 * Math.sin(Math.PI * Math.min(1, mix));
  mult.style.background = `rgb(${c(lerp(1, 0.72 * boost, mix) * dip)},${c(keep + 0.16 * (1 - keep))},${c(keep + 0.12 * (1 - keep))})`;
  scr.style.background = `rgb(${c(glow * 0.6 + white)},${c(white)},${c(white)})`;
}
// mix: how far to red. The green fades out faster than the red comes in, so the middle is a dark red-brown rather
// than olive. boost scales the red channel; glow adds red to everything (the whole screen flashes on a bass hit).
function setMix(mix, boost = 1, glow = 0, white = 0) {
  cancelAnimationFrame(unpaintRaf);
  painted = mix;
  if (RED_LAYERS) return setLayers(mix, boost, glow, white);
  if (mix <= 0) { document.documentElement.style.filter = ""; return; }
  const keep = Math.pow(1 - mix, 2.2), add = Math.min(1, mix);
  const m = ID.map((v, i) => (v * keep + RED[i] * add) * (i < 5 ? boost : 1) + (i === 4 ? glow : 0) + (i === 9 || i === 14 ? white : 0));
  filterEl().setAttribute("values", m.map((v) => v.toFixed(3)).join(" "));
  document.documentElement.style.filter = "url(#title-song-red)";
}

// ------------------------------------------------------------- effects ----
// While the page shakes or the logo tears, nothing may stick out past the window: no scroll bar flashing up
// (Jason: "Make sure the scroll bar ... doesn't appear when the screen shakes"). Only when the page wasn't
// scrollable anyway, so a long page keeps its scroll bar.
let clipping = 0, clipWas = null;
function clip(on) {
  const html = document.documentElement;
  if (on) {
    if (clipping++ === 0) {
      const scrolls = html.scrollHeight > window.innerHeight + 1 || html.scrollWidth > window.innerWidth + 1;
      clipWas = scrolls ? null : html.style.overflow;
      if (!scrolls) html.style.overflow = "hidden";
    }
  } else if (clipping > 0 && --clipping === 0 && clipWas !== null) { html.style.overflow = clipWas; clipWas = null; }
}
// The logos that grow with each shake (Jason: "Each time the screen shakes, enlarge the VECTOR 26 letterpublishing
// logo by 15% and have it slowly go back to it's standard size within 2 seconds"; then "not the VECTOR logo, the vector
// 26letterpublishing logo"): the clean 26 Letter Publishing mark only, so from 3:05 ("Only after 3:05").
const POP_LOGOS = ".term-sig-clean";
function popLogos(me) {
  const t0 = performance.now();
  if (me.popRaf) cancelAnimationFrame(me.popRaf);
  const step = () => {
    const p = (performance.now() - t0) / 2000, els = document.querySelectorAll(POP_LOGOS);
    if (p >= 1 || state !== me) { els.forEach((el) => { el.style.scale = ""; }); me.popRaf = 0; return; }
    const k = 1 + 0.15 * Math.pow(1 - p, 2); // 15% bigger at once, easing back over 2 s
    els.forEach((el) => { el.style.scale = String(k); });
    me.popRaf = requestAnimationFrame(step);
  };
  step();
}
// A shake of the whole page: px wide, fading out over ms. The logos grow with it.
function shake(me, px, ms) {
  const body = document.body, t0 = performance.now();
  popLogos(me);
  if (me.shakeRaf) cancelAnimationFrame(me.shakeRaf); else clip(true);
  const step = () => {
    const p = (performance.now() - t0) / ms;
    if (p >= 1 || state !== me) { body.style.transform = ""; me.shakeRaf = 0; clip(false); return; }
    const a = px * (1 - p);
    body.style.transform = `translate(${(Math.random() * 2 - 1) * a}px, ${(Math.random() * 2 - 1) * a}px)`;
    me.shakeRaf = requestAnimationFrame(step);
  };
  step();
}
// The pixel VECTOR becomes the clean vector one (Jason, 2026-12-07: "Have the pixel logo change to vector during the
// red flash ... Hide the transition during the shake"). Once; it stays vector until the logo is drawn again.
function swapLogo(me) {
  if (me.vecLogo) return null;
  me.vecLogo = true; me.vecAt = performance.now();
  const old = document.querySelector(".term-logo");
  if (!old || old.classList.contains("term-logo-vec")) return old;
  const svg = vectorLogo();
  old.replaceWith(svg);
  return svg;
}
// 1:20 (Jason: "really go crazy ... Add some of your own effects")
function goCrazy(me) {
  shake(me, 16, 1400);
  // A burst of big glyphs over most of a second
  for (let i = 0; i < 70; i++) setTimeout(() => { if (state === me) spawnGlitch({ hot: true, big: true, life: 500 }); }, Math.random() * 900);
  // The static flares up, then settles over 2.5 s
  const t0 = performance.now();
  const flare = () => {
    const p = (performance.now() - t0) / 2500;
    if (state !== me) return;
    me.flare = p >= 1 ? 1 : 1 + 9 * Math.pow(1 - p, 2);
    if (p < 1) requestAnimationFrame(flare);
  };
  flare();
  // The logo tears sideways a few times
  let logo = document.querySelector(".term-logo");
  if (logo) {
    let n = 0;
    clip(true);
    const tear = () => {
      // *Mid-tear (about a quarter second in, at the height of the flash and shake) the pixel logo is swapped out
      // and the tear stops there (Jason: "Stop it at the swap"), so the new logo arrives still
      if (n === 2) { logo.style.transform = ""; if (swapLogo(me)) { clip(false); return; } }
      if (state !== me || n++ >= 6) { logo.style.transform = ""; clip(false); return; }
      logo.style.transform = `translateX(${(Math.random() * 2 - 1) * 24}px) skewX(${(Math.random() * 2 - 1) * 18}deg)`;
      setTimeout(tear, 70 + Math.random() * 90);
    };
    tear();
  }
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
      for (const [dt, f, d, peak] of morphNotes(p, alert, PIECES[k % PIECES.length])) { blip(t0 + dt, f, d, peak); if (k > 0) glitchAt(t0 + dt); }
      k += 1;
      set("morph", k);
      // The gaps shrink from the alerts' usual 5–12 s to a couple of seconds.
      const q = (k - 1) / (MORPH_ALERTS - 1);
      return later(nextAlert, lerp(5000, 1600, q) + Math.random() * lerp(7000, 900, q));
    }
    lockIn();
  };
  // The song comes in on this bar of the blips (counting from 0); the blips go on to the end of time round 5.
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
          endBar = (Math.floor(bar / ROUND_BARS) + 1 + Math.max(0, T.blipRounds - T.songRound)) * ROUND_BARS;
        }
        // The last time round slows down toward its end: the eighths stretch more and more (squared), up to
        // slowDown longer by the last note (eighth 19 of the round).
        const last = bar >= endBar - ROUND_BARS;
        const slow = last ? (pos) => 1 + T.slowDown * Math.pow(Math.min(1, pos / 19), 2) : undefined;
        t = playBar(t, HOOK[bar % ROUND_BARS], { start: (bar % ROUND_BARS) * 8, slow }); bar += 1;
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
    // When the song ends the colour still has a second to go: the frame loop finishes it (1 s after the end).
    src.onended = () => {};
    me.src = src; me.gain = g; me.songStart = t - from;
    // The colour follows the song's own clock.
    const bins = new Uint8Array(an.frequencyBinCount), hzPerBin = ctx.sampleRate / an.fftSize;
    const lo = Math.max(1, Math.floor(40 / hzPerBin)), hi = Math.ceil(160 / hzPerBin);
    let level = 0, peak = 0.2, shown = 0, lastInfo = -1, armed = true, nextBeat = null;
    me.shook = new Set(); me.cleaned = false;
    setGlitchBeat(true); // "as the song fades in": the background glitches follow its beat from here
    me.crazy = now0() >= T.brightRedAt + 2; // jumping in after 1:20 skips the craziness
    function now0() { return from; }
    const frame = () => {
      if (state !== me) return;
      const now = ctx.currentTime - me.songStart;
      if (now >= from - 0.05 && me.stage !== "song") set("song", Math.max(0, now));
      if (me.stage === "song" && Math.floor(now) !== lastInfo) { lastInfo = Math.floor(now); onStage("song", Math.max(0, now)); }
      let pulse = 0, hit = 0;
      {
        // Bass hits: the bass now against its own recent average (so a held bass note settles back down); each hit
        // flashes up at once and fades over about a third of a second.
        an.getByteFrequencyData(bins);
        let s = 0; for (let i = lo; i <= hi; i++) s += bins[i];
        const v = s / ((hi - lo + 1) * 255);
        level = v > level ? level + (v - level) * 0.7 : level + (v - level) * 0.3;
        peak = peak + (level - peak) * 0.03; // the recent average
        hit = Math.max(0, Math.min(1, (level - peak * 1.05) / (peak * 0.35 + 0.01)));
        shown = Math.max(hit, shown * 0.88);
        if (now >= T.brightRedAt) pulse = shown;
        // A fresh bass hit (up past half after falling below a third) pulls the beat grid toward it if it's close:
        // the grid follows the song even if its tempo wanders a little.
        if (hit > 0.5 && armed) {
          armed = false;
          const near = nextBeat - now > SONG_BEAT / 2 ? nextBeat - SONG_BEAT : nextBeat, err = now - near;
          if (Math.abs(err) < 0.12) nextBeat += err * 0.3;
        } else if (hit < 0.3) armed = true;
      }
      // The background glitches on the song's beat (*one beat in two at the normal rate, every beat when doubled)
      if (nextBeat == null) nextBeat = SONG_BAR1 + Math.ceil((now - SONG_BAR1) / SONG_BEAT) * SONG_BEAT;
      while (now >= nextBeat) {
        const beat = nextBeat, live = now - beat < 0.1; // (a jump skips the beats it passes)
        if (live) {
          // *More glitches a beat, and longer-lived, as the rate climbs, so "x6" fills the screen (Jason saw only 3):
          // 0.5 a beat at the normal rate, about 7 a beat lasting 1.4 s at six times (about 25 on screen at once).
          const rate = glitchRateAt(now, T), want = 0.5 * Math.pow(rate, 1.5), life = Math.round(400 + 200 * (rate - 1));
          const n = Math.floor(want) + (Math.random() < want % 1 ? 1 : 0);
          for (let i = 0; i < n; i++) setTimeout(() => { if (state === me) spawnGlitch({ clear: true, life }); }, i * 12);
        }
        // The extra shakes land on the beat nearest their time (Jason: "too many shakes that are off beat")
        // (one a beat: if two land on the same beat the later one takes the next)
        for (const [at, k] of T.shakes) if (!me.shook.has(at) && beat >= at - SONG_BEAT / 2) {
          me.shook.add(at);
          if (beat - at > 1) continue; // long gone (after a jump)
          if (live) { shake(me, 16 * k, 1400 * (0.6 + 0.4 * k)); me.lastKick = performance.now() + 1400; }
          break;
        }
        // *After 1:20 a hard bass hit gives a small shake and a few big glyphs, now only on a beat and at most one
        // a second (they were on every hard hit, off the beat), and never just after a listed shake.
        if (live && me.crazy && now < T.greenAt && shown > 0.75 && performance.now() - (me.lastKick || 0) > 1000) {
          me.lastKick = performance.now();
          shake(me, 4, 140);
          for (let i = 0; i < 3; i++) spawnGlitch({ hot: true, big: true, life: 300, clear: true });
        }
        nextBeat += SONG_BEAT;
      }
      // The clean 26 mark, once, as the song passes it
      if (now >= T.brightRedAt + 2 && !me.vecLogo) swapLogo(me);
      if (now >= T.cleanMarkAt && !me.cleaned) { me.cleaned = true; cleanSignatureMark(); }
      setGlitchRate(glitchRateAt(now, T));
      // 1:20: the craziness (once)
      if (now >= T.brightRedAt && !me.crazy && now < T.brightRedAt + 2) { me.crazy = true; me.lastKick = performance.now() + 1400; goCrazy(me); }
      // VECTOR goes "visually messy" while the screen is red (Jason): a few cells flicker the way it formed.
      // *Up to 4% of its cells during the fade to red, 6-14% (with the bass) in bright red, back to clean with the green.
      const mess = now < T.redFadeAt ? 0 : now < T.brightRedAt ? 0.04 * (now - T.redFadeAt) / (T.brightRedAt - T.redFadeAt)
        : now < T.greenAt ? 0.06 + 0.08 * pulse : 0.06 * Math.max(0, 1 - (now - T.greenAt) / Math.max(1, songBuf.duration - T.greenAt));
      // (still by the moment the music ends, and from then on: Jason, "make sure the new logo doesn't glitch anymore after
      // the song ends")
      // The new vector logo holds still for its first 4 s (Jason: "don't have it glitch for about 4 seconds. It draws too
      // much attention to it. I want it to be a bit more surprising")
      const calm = (me.vecAt && performance.now() - me.vecAt < 4000) || now >= T.logoStillAt;
      document.querySelector(".term-logo")?.messy?.(calm ? 0 : mess);
      // *The brighter red background: a little red added everywhere (5%) and the static 3.5x, from 1:20 to 3:30,
      // then fading out by 1 s after the song ends.
      const songEnd = songBuf.duration + 1;
      const bg = now < T.brightRedAt ? 0 : now < T.redBgUntil ? 1 : Math.max(0, 1 - (now - T.redBgUntil) / Math.max(1, songEnd - T.redBgUntil));
      setStaticBoost(Math.max(me.flare || 1, 1 + 2.5 * bg));
      const flash = me.crazy ? Math.max(0, 1 - (now - T.brightRedAt) / 0.6) : 0; // "everything briefly flash red"
      const end = songBuf.duration - from + now; // (the song's length, in song time)
      if (now < T.redFadeAt) setMix(0);
      else if (now < T.brightRedAt) setMix(Math.min(1, (now - T.redFadeAt) / (T.brightRedAt - T.redFadeAt)), 0.75);
      else if (now < T.greenAt) setMix(1, 0.6 + 0.8 * pulse, 0.1 * pulse * pulse + Math.pow(flash, 1.5) + 0.05 * bg, 0.1 * Math.pow(flash, 1.5));
      else {
        // 3:49: back to green, slowly; all green 1 s after the song ends. ZOMBIEMOUSE stays red.
        if (!me.zombie) { me.zombie = true; redZombiemouse(); }
        const g = Math.min(1, (now - T.greenAt) / Math.max(1, songBuf.duration + 1 - T.greenAt));
        setMix(1 - g, lerp(0.6 + 0.8 * pulse, 1, g), (0.1 * pulse * pulse + 0.05 * bg) * (1 - g));
        if (now >= songBuf.duration + 1) { set("done"); stopTitleSong(); return; }
      }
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
  cancelAnimationFrame(s.shakeRaf);
  document.body.style.transform = "";
  while (clipping > 0) clip(false);
  const logo = document.querySelector(".term-logo"); if (logo) { logo.style.transform = ""; logo.messy?.(0); }
  document.querySelectorAll(POP_LOGOS).forEach((el) => { el.style.scale = ""; });
  setGlitchRate(1); setStaticBoost(1); setGlitchBeat(false);
  muteAlerts(false);
  s.onStage?.("stopped");
}
