// Result text (Jason, 2026-12-01): after a check the GM sends (a target number is needed), the
// result flashes on the player's screen. It's only text: chunky 5-pixel-tall letters, a solid outline over an 85%
// see-through fill, and four fading echoes trailing it. Approved on the preview page
// (03 Other Resources/Result Text/result-text-v2.html).
//   SUCCESS!           pops up tilted, keeps turning, floats off to the top right; three rising echoing notes
//   FAILURE            red; lands at the top, catches on its left edge and sags, then falls turning ~95°
//   CRITICAL SUCCESS   rainbow; grows twice, floats off; the "Level Up" arpeggio and ding
//   CRITICAL FAILURE   catches like Failure, then spins wildly as it falls; a blip, a pause, a dizzy fall
// Sounds go through the Effects volume.
import { sound } from "./sound.js";
import { checkVerdict } from "../engine/dice.js";

// Chunky 5-pixel-tall letters (Jason: fewer, bigger pixels so it looks rougher)
const GLYPHS = {
  A: [".##.", "#..#", "####", "#..#", "#..#"],
  C: [".###", "#...", "#...", "#...", ".###"],
  E: ["####", "#...", "###.", "#...", "####"],
  F: ["####", "#...", "###.", "#...", "#..."],
  I: ["###", ".#.", ".#.", ".#.", "###"],
  L: ["#...", "#...", "#...", "#...", "####"],
  R: ["###.", "#..#", "###.", "#.#.", "#..#"],
  S: [".###", "#...", ".##.", "...#", "###."],
  T: ["###", ".#.", ".#.", ".#.", ".#."],
  U: ["#..#", "#..#", "#..#", "#..#", ".##."],
  "!": ["#", "#", "#", ".", "#"],
};
// Draws a word as big square pixels: a dark backing, a faint fill, and a solid outline on the outer edges only
function pixelWord(text, small = false) {
  const cells = new Set(); let x = 0;
  for (const ch of text) {
    const g = GLYPHS[ch];
    g.forEach((row, y) => [...row].forEach((v, i) => { if (v === "#") cells.add(`${x + i},${y}`); }));
    x += g[0].length + 1;
  }
  const w = x - 1, has = (i, j) => cells.has(`${i},${j}`);
  let fill = "", edge = "";
  for (const key of cells) {
    const [i, j] = key.split(",").map(Number);
    fill += `M${i} ${j}h1v1h-1z`;
    if (!has(i, j - 1)) edge += `M${i} ${j}h1`;
    if (!has(i, j + 1)) edge += `M${i} ${j + 1}h1`;
    if (!has(i - 1, j)) edge += `M${i} ${j}v1`;
    if (!has(i + 1, j)) edge += `M${i + 1} ${j}v1`;
  }
  return `<svg class="px-word${small ? " px-small" : ""}" style="--cells:${w + 0.6}" viewBox="-0.3 -0.3 ${w + 0.6} 5.6" aria-label="${text}"><path class="px-base" d="${fill}"/><path class="px-fill" d="${fill}"/><path class="px-edge" d="${edge}"/></svg>`;
}
const WORDS = {
  win: pixelWord("SUCCESS!"),
  lose: pixelWord("FAILURE"),
  "crit-win": pixelWord("CRITICAL") + pixelWord("SUCCESS!", true),
  "crit-lose": pixelWord("CRITICAL") + pixelWord("FAILURE", true),
};
const LENGTH = { win: 1.5, lose: 1.5, "crit-win": 1.35, "crit-lose": 1.75 }; // seconds on screen
export const RESULT_LENGTH = LENGTH;

// Which result text a check total gets (null: no target number, nothing to show).
export function resultKind(total, dc, fame = false) {
  const v = checkVerdict(total, dc, fame);
  if (v.success == null) return null;
  if (v.critical === "success") return "crit-win";
  if (v.critical === "fail") return "crit-lose";
  return v.success ? "win" : "lose";
}

// ---- 8-bit sound pieces (on the app's sound engine) ----
let ctx = null, out = null, echo = null, noise = null;
function ready() {
  if (!sound.ready() || !sound.master) return false;
  if (ctx === sound.ctx) return true;
  ctx = sound.ctx;
  out = ctx.createGain(); out.gain.value = 1.6; // the preview's level, under the app's effects mix
  out.connect(sound.master);
  echo = ctx.createGain();
  const delay = ctx.createDelay(1); delay.delayTime.value = 0.13;
  const fb = ctx.createGain(); fb.gain.value = 0.42;
  const wet = ctx.createGain(); wet.gain.value = 0.55;
  echo.connect(out); echo.connect(delay); delay.connect(fb).connect(delay); delay.connect(wet).connect(out);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
function tone(t, freq, dur, { type = "square", peak = 0.08, to = null, steps = 0, vib = 0, vibRate = 16, dest = null } = {}) {
  const o = ctx.createOscillator(); o.type = type;
  if (to && steps) { // stepped slide, like an old console
    for (let k = 0; k <= steps; k++) o.frequency.setValueAtTime(freq * Math.pow(to / freq, k / steps), t + (dur * k) / steps);
  } else {
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  }
  if (vib) {
    const l = ctx.createOscillator(); l.frequency.value = vibRate;
    const lg = ctx.createGain(); lg.gain.value = freq * vib;
    l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.02);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.setValueAtTime(peak, t + dur * 0.8); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(dest || out); o.start(t); o.stop(t + dur + 0.02);
}
function echoTone(t, note, len = 0.22, peak = 0.09) {
  tone(t, midi(note), len, { type: "square", peak: peak * 0.6, dest: echo });
  tone(t, midi(note - 12), len, { type: "triangle", peak, dest: echo });
}
const blip = (t, note, len = 0.05, peak = 0.08, type = "square") => tone(t, midi(note), len, { peak, type });
function hiss(t, dur, { from = 3000, to = 300, peak = 0.12 } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noise;
  const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur + 0.02);
}
function thud(t, peak = 0.4) {
  tone(t, 160, 0.18, { type: "triangle", peak, to: 40 });
  hiss(t, 0.15, { from: 600, to: 120, peak: 0.15 });
}
// The left edge snagging: a short scrape and a click
function snag(t) {
  hiss(t, 0.07, { from: 2500, to: 1200, peak: 0.12 });
  blip(t, 52, 0.03, 0.1, "square");
}
const SOUNDS = {
  // A pop, then three rising, echoing middle notes as it climbs
  win: (t) => {
    tone(t, midi(67), 0.06, { to: midi(79), peak: 0.07 });
    [[0.55, 72], [0.72, 76], [0.89, 79]].forEach(([d, n]) => echoTone(t + d, n));
  },
  // "Level Up": a fast arpeggio up two octaves, then a bright ding
  "crit-win": (t) => {
    [72, 76, 79, 84, 88, 91, 96].forEach((n, k) => blip(t + k * 0.035, n, 0.05, 0.08));
    tone(t + 0.26, midi(96), 0.3, { type: "triangle", peak: 0.14 });
    tone(t + 0.26, midi(84), 0.3, { type: "square", peak: 0.05 });
  },
  // Lands, the left edge snags, a slow droopy bend as it sags, then a falling whistle and a thud
  lose: (t) => {
    tone(t, midi(84), 0.12, { to: midi(76), peak: 0.07 });
    snag(t + 0.22);
    tone(t + 0.28, midi(64), 0.38, { type: "triangle", to: midi(57), peak: 0.12, vib: 0.02, vibRate: 7 });
    tone(t + 0.68, midi(81), 0.78, { to: midi(45), steps: 18, peak: 0.08 });
    thud(t + 1.45, 0.3);
  },
  // Lands and snags, the same pause, then a dizzy spinning fall and a crash
  "crit-lose": (t) => {
    tone(t, midi(84), 0.12, { to: midi(76), peak: 0.07 });
    snag(t + 0.2);
    tone(t + 0.66, midi(84), 1.05, { to: midi(36), steps: 24, peak: 0.08, vib: 0.08, vibRate: 18 });
    hiss(t + 0.66, 1.05, { from: 4000, to: 400, peak: 0.05 });
    thud(t + 1.7, 0.45);
    hiss(t + 1.7, 0.5, { from: 3000, to: 800, peak: 0.2 });
  },
};

let layer = null, timer = null;
// speed (optional, default 1): the words play that many times faster (the GM's x2/x4/x8 for NPC rolls).
export function showResultText(kind, { speed = 1, silent = false, host = null } = {}) {
  if (!WORDS[kind]) return;
  const fast = speed > 1 ? speed : 1;
  if (ready() && !silent) SOUNDS[kind](ctx.currentTime + 0.03);
  if (!host) { layer?.remove(); clearTimeout(timer); } // one at a time on a phone; the stream's cameras each have their own
  const before = layer;
  const len = LENGTH[kind];
  layer = document.createElement("div");
  layer.className = `rt ${kind}`;
  layer.style.setProperty("--len", `${len}s`);
  layer.setAttribute("role", "status");
  let sparks = "";
  if (kind === "crit-win") for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2, d = 130 + (k % 3) * 45;
    sparks += `<i class="rt-spark" style="--h:${k * 26};--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d)}px;animation-delay:${(0.08 + (k % 2) * 0.38).toFixed(2)}s"></i>`;
  }
  // The lead word plus four echoes that trail behind it, each fainter
  const word = WORDS[kind];
  const echoes = [[0.55, 0.04], [0.36, 0.08], [0.2, 0.12], [0.1, 0.16]]
    .map(([o, d]) => `<div class="rt-copy echo" aria-hidden="true" style="opacity:${o};--delay:${d}s"><div class="rt-word"><span class="rt-in">${word}</span></div></div>`).join("");
  const ghost = kind === "win" ? `<div class="rt-ghost" aria-hidden="true"><div class="rt-word"><span class="rt-in">${word}</span></div></div>` : "";
    layer.innerHTML = `${echoes}${ghost}<div class="rt-copy lead"><div class="rt-word"><span class="rt-in">${word}</span></div></div>${sparks}`;
  (host || document.body).append(layer);
  if (fast > 1) for (const a of layer.getAnimations({ subtree: true })) a.playbackRate = fast;
  if (host) { const mine = layer; layer = before; setTimeout(() => mine.remove(), ((len + 0.25) * 1000) / fast); return; }
  timer = setTimeout(() => { layer?.remove(); layer = null; }, ((len + 0.25) * 1000) / fast);
}
