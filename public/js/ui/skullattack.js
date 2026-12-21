// Ghost Eyes hallucination #47, the skull (Jason, 2026-12-06; approved on public/skull-preview.html).
// In a fight: Jason's flaming skull (assets/hallucinations/skull-sheet.png, three frames: jaw shut, half
// open, wide open) roars in from off-screen, flies at the player's own token, bites down, and the token
// bursts into pixels; a moment later it glitches back in. Nothing real changes. The slow-motion speed of the
// preview is the speed (Jason: "the slow motion version works best"). Sounds go through the Effects bus,
// so the player's volume settings apply: a T-Rex roar as it shows up with a growl under it ("muddy the
// sounds together"), the bite, then an 8-bit pixel burst.
import { sound } from "./sound.js";
import { tokenBox } from "./tokenbox.js";

const slowK = 3;
const rand = (a, b) => a + Math.random() * (b - a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms * slowK));
let g = null; // the 2D context of the overlay canvas while it plays

// ---------------------------------------------------------------- the skull frames ---
// ---------------------------------------------------------------- the skull frames ---
// Cut the three skulls out of the sheet: the black background (everything black connected to the edge)
// goes transparent, then a black outline is put back around everything that's left.
const frames = [];
async function cutFrames() {
  const img = new Image(); img.src = "assets/hallucinations/skull-sheet.png";
  await img.decode();
  const W = img.naturalWidth, H = img.naturalHeight;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const cx = c.getContext("2d", { willReadFrequently: true }); cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, W, H), px = d.data;
  const dark = (i) => px[i * 4 + 3] < 40 || (px[i * 4] < 60 && px[i * 4 + 1] < 60 && px[i * 4 + 2] < 60);
  const bg = new Uint8Array(W * H), q = new Int32Array(W * H); let qh = 0, qt = 0;
  const push = (i) => { if (!bg[i] && dark(i)) { bg[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (qh < qt) { const i = q[qh++], x = i % W; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < W * (H - 1)) push(i + W); }
  // Outline: background within OUT px of the art comes back as black.
  const OUT = 9, dist = new Uint8Array(W * H).fill(255); qh = qt = 0;
  for (let i = 0; i < W * H; i++) if (!bg[i]) { dist[i] = 0; q[qt++] = i; }
  while (qh < qt) { const i = q[qh++], x = i % W, nd = dist[i] + 1; if (nd > OUT) continue;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && dist[j] > nd) { dist[j] = nd; q[qt++] = j; } }
  for (let i = 0; i < W * H; i++) {
    if (!bg[i]) continue;
    if (dist[i] <= OUT) { px[i * 4] = 8; px[i * 4 + 1] = 6; px[i * 4 + 2] = 10; px[i * 4 + 3] = 255; } else px[i * 4 + 3] = 0;
  }
  cx.putImageData(d, 0, 0);
  // The three skulls: split by the empty columns between them.
  const used = (x) => { for (let y = 0; y < H; y += 2) if (px[(y * W + x) * 4 + 3]) return true; return false; };
  const spans = []; let start = -1;
  for (let x = 0; x <= W; x++) { const u = x < W && used(x); if (u && start < 0) start = x; if (!u && start >= 0) { if (x - start > 80) spans.push([start, x]); start = -1; } }
  for (const [x0, x1] of spans.slice(0, 3)) {
    let y0 = H, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = x0; x < x1; x += 3) if (px[(y * W + x) * 4 + 3]) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); break; }
    const s = Math.max(x1 - x0, y1 - y0 + 1), f = document.createElement("canvas"); f.width = f.height = s;
    f.getContext("2d").drawImage(c, x0, y0, x1 - x0, y1 - y0 + 1, (s - (x1 - x0)) / 2, (s - (y1 - y0 + 1)) / 2, x1 - x0, y1 - y0 + 1);
    frames.push(f);
  }
}
let ready = null;
const loadFrames = () => (ready ||= cutFrames().catch((e) => { ready = null; throw e; }));

// ---------------------------------------------------------------- sound ---
let ac = null, out = null;
function audio() {
  sound.unlock?.();
  ac = sound.ctx;
  if (ac && (!out || out.context !== ac)) { out = ac.createGain(); out.gain.value = 0.9; out.connect(sound.fx); }
  return ac;
}
function noiseBuf(sec) { const b = ac.createBuffer(1, Math.floor(ac.sampleRate * sec), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function shaper(amount) { const n = 1024, k = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / n) * 2 - 1; k[i] = Math.tanh(x * amount); } const s = ac.createWaveShaper(); s.curve = k; return s; }
// The roar: a low growling voice (detuned saws with a fast tremolo), a breathy throat (noise through moving
// formants) and a high screech on top, all driven into distortion. It swells as the skull closes in.
// The T-Rex roar (Jason, 2026-12-06): as the skull first shows up. Very loud, about 2 seconds. Made, not sampled:
//  - a huge body: three detuned saws and a sub an octave down, gliding up into the bellow, then sagging;
//  - rough and wet: two uneven tremolos and a noisy throat through moving "aah→ooh" formants;
//  - a raw screech on top through the loudest part;
//  - all driven into heavy distortion, then a big cave echo.
// pitch: multiplies every frequency (1 = as approved; the skull's fly-past raises it phone by phone).
function trexRoar(seconds = 2, pitch = 1) {
  const a = audio(), t = a.currentTime, end = t + seconds;
  const at = (k) => t + seconds * k;
  const bus = a.createGain(), dist = shaper(5), lp = a.createBiquadFilter(), loud = a.createGain();
  lp.type = "lowpass"; lp.frequency.setValueAtTime(1800 * pitch, t); lp.frequency.linearRampToValueAtTime(4200 * pitch, at(0.35)); lp.frequency.linearRampToValueAtTime(1400 * pitch, end);
  loud.gain.value = 1.6;
  bus.gain.setValueAtTime(0.0001, t);
  bus.gain.exponentialRampToValueAtTime(0.6, at(0.08));
  bus.gain.linearRampToValueAtTime(1, at(0.3));
  bus.gain.setValueAtTime(1, at(0.7));
  bus.gain.exponentialRampToValueAtTime(0.0001, end);
  // Cave echo: a 1.6 s decaying noise tail.
  const ir = a.createBuffer(2, Math.floor(a.sampleRate * 1.6), a.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  const verb = a.createConvolver(); verb.buffer = ir;
  const wet = a.createGain(); wet.gain.value = 0.35;
  bus.connect(dist).connect(lp).connect(loud);
  loud.connect(out); loud.connect(verb).connect(wet).connect(out);
  // Roughness.
  const rough = a.createGain(); rough.gain.value = 0.6; rough.connect(bus);
  for (const [f, depth] of [[23, 0.35], [31.5, 0.2]]) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = f; lg.gain.value = depth; l.connect(lg).connect(rough.gain); l.start(t); l.stop(end + 0.1); }
  // Body.
  const glide = (p, k0) => { const k = k0 * pitch; p.setValueAtTime(42 * k, t); p.exponentialRampToValueAtTime(96 * k, at(0.28)); p.linearRampToValueAtTime(84 * k, at(0.65)); p.exponentialRampToValueAtTime(38 * k, end); };
  for (const [k, det, vol, type] of [[1, 0, 0.35, "sawtooth"], [1, 9, 0.3, "sawtooth"], [1.5, -6, 0.2, "sawtooth"], [0.5, 0, 0.5, "sine"]]) {
    const o = a.createOscillator(), og = a.createGain(); o.type = type; o.detune.value = det; glide(o.frequency, k); og.gain.value = vol;
    o.connect(og).connect(rough); o.start(t); o.stop(end + 0.1);
  }
  // Throat.
  const n = a.createBufferSource(); n.buffer = noiseBuf(seconds + 0.2);
  const ng = a.createGain(); ng.gain.value = 1.1;
  for (const [f0, f1, f2, qv] of [[650, 900, 420, 5], [1100, 1400, 800, 7], [2500, 2900, 2200, 9]]) {
    const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = qv;
    bp.frequency.setValueAtTime(f0 * pitch, t); bp.frequency.linearRampToValueAtTime(f1 * pitch, at(0.35)); bp.frequency.linearRampToValueAtTime(f2 * pitch, end);
    n.connect(bp).connect(ng);
  }
  ng.connect(rough); n.start(t); n.stop(end + 0.1);
  // Screech.
  const s = a.createOscillator(), sg = a.createGain(), sbp = a.createBiquadFilter(), vib = a.createOscillator(), vg = a.createGain();
  s.type = "sawtooth"; s.frequency.setValueAtTime(330 * pitch, at(0.12)); s.frequency.exponentialRampToValueAtTime(560 * pitch, at(0.35)); s.frequency.exponentialRampToValueAtTime(280 * pitch, at(0.85));
  vib.frequency.value = 7; vg.gain.value = 14; vib.connect(vg).connect(s.frequency);
  sbp.type = "bandpass"; sbp.frequency.value = 1300 * pitch; sbp.Q.value = 2;
  sg.gain.setValueAtTime(0, t); sg.gain.linearRampToValueAtTime(0, at(0.12)); sg.gain.linearRampToValueAtTime(0.28, at(0.32)); sg.gain.linearRampToValueAtTime(0.2, at(0.6)); sg.gain.linearRampToValueAtTime(0, at(0.9));
  s.connect(sbp).connect(sg).connect(bus); s.start(t); s.stop(end + 0.1); vib.start(t); vib.stop(end + 0.1);
}
// The growl as it closes in (after the T-Rex roar). delay: real seconds before it starts.
function roar(seconds = 1.7, delay = 0, pitch = 1) {
  const a = audio(), t = a.currentTime + delay, end = t + seconds * slowK;
  const bus = a.createGain(), dist = shaper(3.5), lp = a.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.setValueAtTime(900 * pitch, t); lp.frequency.linearRampToValueAtTime(3200 * pitch, end - 0.2);
  bus.gain.setValueAtTime(0.0001, t); bus.gain.exponentialRampToValueAtTime(0.5, t + 0.25); bus.gain.linearRampToValueAtTime(1, end - 0.25); bus.gain.exponentialRampToValueAtTime(0.0001, end + 0.25);
  bus.connect(dist).connect(lp).connect(out);
  const trem = a.createOscillator(), tremG = a.createGain(); trem.frequency.value = 27; tremG.gain.value = 0.45; trem.connect(tremG);
  const voice = a.createGain(); voice.gain.value = 0.55; tremG.connect(voice.gain); voice.connect(bus);
  for (const det of [0, 7, -11, 1200 - 3]) {
    const o = a.createOscillator(); o.type = "sawtooth"; o.detune.value = det;
    o.frequency.setValueAtTime(70 * pitch, t); o.frequency.linearRampToValueAtTime(118 * pitch, t + seconds * slowK * 0.6); o.frequency.exponentialRampToValueAtTime(52 * pitch, end);
    const og = a.createGain(); og.gain.value = det === 1197 ? 0.12 : 0.3; o.connect(og).connect(voice); o.start(t); o.stop(end + 0.3);
  }
  const n = a.createBufferSource(); n.buffer = noiseBuf(seconds * slowK + 0.4);
  const ng = a.createGain(); ng.gain.value = 0.9; tremG.connect(ng.gain);
  for (const [f0, f1, qv] of [[420, 700, 4], [1100, 1700, 6], [2600, 3400, 8]]) {
    const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = qv; bp.frequency.setValueAtTime(f0 * pitch, t); bp.frequency.linearRampToValueAtTime(f1 * pitch, end - 0.1);
    n.connect(bp).connect(ng);
  }
  ng.connect(bus); n.start(t); n.stop(end + 0.3);
  const sc = a.createOscillator(), scg = a.createGain(); sc.type = "square"; sc.frequency.setValueAtTime(1500 * pitch, t + seconds * slowK * 0.5); sc.frequency.exponentialRampToValueAtTime(2900 * pitch, end);
  scg.gain.setValueAtTime(0, t); scg.gain.linearRampToValueAtTime(0, t + seconds * slowK * 0.5); scg.gain.linearRampToValueAtTime(0.07, end - 0.05); scg.gain.linearRampToValueAtTime(0, end + 0.1);
  sc.connect(scg).connect(bus); sc.start(t); sc.stop(end + 0.3);
  trem.start(t); trem.stop(end + 0.3);
}
// The bite: jaws slam (a hard low thud and a crack), then bone-crunch grit.
function bite() {
  const a = audio(), t = a.currentTime;
  const o = a.createOscillator(), og = a.createGain(); o.type = "sine"; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.35);
  og.gain.setValueAtTime(1.2, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); o.connect(og).connect(out); o.start(t); o.stop(t + 0.5);
  const n = a.createBufferSource(); n.buffer = noiseBuf(0.5);
  const hp = a.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 900;
  const ng = a.createGain(); ng.gain.setValueAtTime(0.9, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  n.connect(hp).connect(ng).connect(out); n.start(t);
  for (let i = 0; i < 9; i++) { // crunch
    const s = a.createBufferSource(); s.buffer = noiseBuf(0.05); const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = rand(600, 2600); bp.Q.value = 3;
    const sg = a.createGain(), at = t + 0.06 + i * rand(0.025, 0.045); sg.gain.setValueAtTime(0.5, at); sg.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    s.connect(bp).connect(sg).connect(out); s.start(at);
  }
}
// The burst: an 8-bit shatter falling in pitch.
// The player explodes into pixels (Jason, 2026-12-06: "Add a pixel burst sound"): an 8-bit explosion.
//  - a crunchy retro boom: noise held in chunky steps (like an old console), its pitch dropping fast;
//  - a low thump under it;
//  - then a spray of tiny pixel "pops" scattering outward and fading, like the pieces flying apart.
function pixelBurst() {
  const a = audio(), t = a.currentTime;
  // Chunky 8-bit noise: each random value is held for 24 samples.
  const len = Math.floor(a.sampleRate * 0.7), b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0, v = 0; i < len; i++) { if (i % 24 === 0) v = Math.random() < 0.5 ? -1 : 1; d[i] = v; }
  const boom = a.createBufferSource(); boom.buffer = b;
  boom.playbackRate.setValueAtTime(1.6, t); boom.playbackRate.exponentialRampToValueAtTime(0.18, t + 0.6 * slowK);
  const bg = a.createGain(); bg.gain.setValueAtTime(0.75, t); bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.65 * slowK);
  boom.connect(bg).connect(out); boom.start(t); boom.stop(t + 0.7 * slowK);
  // The thump.
  const o = a.createOscillator(), og = a.createGain(); o.type = "square";
  o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.3 * slowK);
  og.gain.setValueAtTime(0.5, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.35 * slowK);
  o.connect(og).connect(out); o.start(t); o.stop(t + 0.4 * slowK);
  // The pixel pops: quick blips at random pitches, panned left and right, thinning out.
  for (let i = 0; i < 40; i++) {
    const at = t + 0.03 + Math.pow(i / 40, 1.6) * 0.75 * slowK;
    const p = a.createOscillator(), pg = a.createGain(), pan = a.createStereoPanner();
    p.type = i % 3 ? "square" : "triangle";
    const f = rand(900, 3200) * (1 - i / 70);
    p.frequency.setValueAtTime(f, at); p.frequency.exponentialRampToValueAtTime(f * 0.6, at + 0.04);
    pan.pan.value = rand(-0.9, 0.9);
    pg.gain.setValueAtTime(0.11 * (1 - i / 48), at); pg.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
    p.connect(pg).connect(pan).connect(out); p.start(at); p.stop(at + 0.06);
  }
}

// ---------------------------------------------------------------- the animation ---
const ease = (k) => 1 - Math.pow(1 - k, 3);
function drawSkull(frame, x, y, size, angle = 0, alpha = 1) {
  const f = frames[frame]; if (!f) return;
  g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(angle); g.imageSmoothingEnabled = size < f.width; g.imageSmoothingQuality = "high";
  g.drawImage(f, -size / 2, -size / 2, size, size); g.restore();
}
function animate(ms, fn) {
  return new Promise((done) => {
    const t0 = performance.now();
    const step = (now) => { const k = Math.min(1, (now - t0) / (ms * slowK)); fn(k); if (k < 1) requestAnimationFrame(step); else done(); };
    requestAnimationFrame(step);
  });
}
// The token's own picture, broken into squares that fly apart. rect: where the token is on screen.
function burstPieces(rect, spriteSrc) {
  const c = document.createElement("canvas"); c.width = c.height = 16; const cg = c.getContext("2d");
  cg.fillStyle = "#38bdf8"; cg.beginPath(); cg.arc(8, 8, 8, 0, Math.PI * 2); cg.fill();
  cg.fillStyle = "#0b1a12"; cg.beginPath(); cg.arc(8, 8, 7, 0, Math.PI * 2); cg.fill();
  const sprite = spriteSrc ? spriteCache.get(spriteSrc) : null;
  try { if (sprite?.complete) { cg.imageSmoothingEnabled = false; cg.drawImage(sprite, 0, 0, 64, 64, 1, 1, 14, 14); } } catch { /* not loaded */ }
  const data = cg.getImageData(0, 0, 16, 16).data, pieces = [];
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2, sz = Math.max(rect.width, 24) / 16;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const i = (y * 16 + x) * 4; if (data[i + 3] < 30) continue;
    const ang = Math.atan2(y - 8, x - 8) + rand(-0.5, 0.5), sp = rand(120, 520);
    pieces.push({ x: cx + (x - 8) * sz, y: cy + (y - 8) * sz, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - rand(60, 220), s: sz * rand(1.2, 2.2), c: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`, spin: rand(-8, 8), a: 0 });
  }
  for (let i = 0; i < 90; i++) { const ang = rand(0, Math.PI * 2), sp = rand(200, 800); pieces.push({ x: cx, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, s: rand(3, 6), c: Math.random() < 0.5 ? "#fff4e0" : "#38bdf8", spin: 0, a: 0 }); }
  return pieces;
}
const spriteCache = new Map();
function preloadSprite(src) { if (src && !spriteCache.has(src)) { const im = new Image(); im.src = src; spriteCache.set(src, im); } }

const STYLE = `
.ge-skull-canvas{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2100}
.ge-skull-dim{position:fixed;inset:0;background:#000;opacity:0;transition:opacity .5s;pointer-events:none;z-index:2090}
.ge-skull-dim.on{opacity:.45}
.ge-skull-flash{position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:2110;animation:ge-skull-flash .35s ease-out}
.ge-skull-flash.soft{background:#2a1530;animation-duration:.6s}
@keyframes ge-skull-flash{0%{opacity:.85}100%{opacity:0}}
.ge-skull-shake{animation:ge-skull-shake .45s cubic-bezier(.36,.07,.19,.97) both}
@keyframes ge-skull-shake{10%,90%{transform:translate(-3px,2px)}20%,80%{transform:translate(6px,-4px)}30%,50%,70%{transform:translate(-10px,6px)}40%,60%{transform:translate(10px,-6px)}}
@keyframes ge-skull-back{0%{opacity:0;filter:hue-rotate(90deg)}30%{opacity:1}45%{opacity:.2}60%{opacity:1;filter:hue-rotate(-60deg)}75%{opacity:.4}100%{opacity:1;filter:none}}
@media (prefers-reduced-motion: reduce){.ge-skull-shake{animation:none}}`;
let styled = false;

let running = false;
// Play it on the token element `token` (an SVG <g> on the fight map). noFlash: the player's "No flashing".
// Resolves once it's over. Returns false at once if it can't play (already playing, no token on screen).
export async function skullAttack(token, { noFlash = false, unitId = null } = {}) {
  if (running || !token?.isConnected) return false;
  running = true;
  try {
    if (!styled) { const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s); styled = true; }
    await loadFrames();
    audio();
    const spriteSrc = token.querySelector("image")?.getAttribute("href") || null;
    preloadSprite(spriteSrc);
    const W = innerWidth, H = innerHeight;
    const canvas = document.createElement("canvas"); canvas.className = "ge-skull-canvas";
    canvas.width = W * devicePixelRatio; canvas.height = H * devicePixelRatio;
    g = canvas.getContext("2d"); g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    const dim = document.createElement("div"); dim.className = "ge-skull-dim";
    document.body.append(dim, canvas);
    const where = () => { const el = document.querySelector(`#map .token[data-unit="${CSS.escape(String(unitId ?? token.dataset.unit))}"]`) || token; return tokenBox(el); };
    // 1. The room darkens; the roar starts as the skull comes in from off-screen (a random side).
    requestAnimationFrame(() => dim.classList.add("on"));
    await sleep(250);
    const fromLeft = Math.random() < 0.5;
    const sx = fromLeft ? -160 : W + 160, sy = rand(-120, H * 0.25);
    const FLY = 1500;
    trexRoar(2); // as it first shows up
    roar(FLY / 1000 + 0.2); // the growl runs the whole flight, under and after the roar
    const trail = [];
    const big = Math.min(260, Math.max(160, Math.min(W, H) * 0.45));
    let tx = 0, ty = 0;
    await animate(FLY, (k) => {
      const r = where(); tx = r.left + r.width / 2; ty = r.top + r.height / 2; // the token may move: follow it
      const e = ease(k);
      const x = sx + (tx - sx) * e + Math.sin(k * Math.PI) * (fromLeft ? -1 : 1) * 60 + Math.sin(k * 22) * 6 * (1 - k);
      const y = sy + (ty - sy) * e - Math.sin(k * Math.PI) * 70 + Math.cos(k * 19) * 6 * (1 - k);
      const size = 70 + (big - 70) * e + Math.sin(k * 40) * 4; // the flames flicker
      const frame = k < 0.55 ? 0 : k < 0.78 ? 1 : 2; // the jaw opens as it closes in
      trail.push({ x, y, size, frame }); if (trail.length > 7) trail.shift();
      g.clearRect(0, 0, W, H);
      trail.forEach((p, i) => drawSkull(p.frame, p.x, p.y, p.size, 0, 0.08 + i * 0.03));
      drawSkull(frame, x, y, size, (fromLeft ? 1 : -1) * 0.25 * (1 - e));
    });
    // 2. It bites: the jaw slams shut on the token.
    g.clearRect(0, 0, W, H);
    drawSkull(0, tx, ty - 8, big);
    bite();
    const map = document.getElementById("map");
    map?.classList.remove("ge-skull-shake"); void map?.getBoundingClientRect(); map?.classList.add("ge-skull-shake");
    const fl = document.createElement("div"); fl.className = `ge-skull-flash${noFlash ? " soft" : ""}`; document.body.append(fl); setTimeout(() => fl.remove(), 700);
    await sleep(120);
    // 3. The token bursts into pixels; the skull pulls back and fades.
    const hide = document.createElement("style"); hide.dataset.geSkull = "";
    const sel = `#map .token[data-unit="${CSS.escape(String(unitId ?? token.dataset.unit))}"]`;
    hide.textContent = `${sel}{visibility:hidden}`;
    document.head.append(hide);
    const pieces = burstPieces(where(), spriteSrc);
    pixelBurst();
    await animate(1300, (k) => {
      g.clearRect(0, 0, W, H);
      if (k < 0.4) drawSkull(0, tx, ty - 8 - k * 60, big + k * 120, 0, 1 - k / 0.4); // the skull pulls back first
      const dt = 1 / 60;
      for (const p of pieces) {
        p.vy += 900 * dt; p.vx *= 0.985; p.x += p.vx * dt / slowK; p.y += p.vy * dt / slowK; p.a += p.spin * dt;
        g.save(); g.globalAlpha = Math.max(0, 1 - k * 1.1); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); g.restore();
      }
    });
    canvas.remove();
    map?.classList.remove("ge-skull-shake");
    // 4. Nothing real happened: the token glitches back in.
    await sleep(500);
    dim.classList.remove("on");
    hide.textContent = `${sel}{animation:ge-skull-back .7s steps(7) both}`;
    await sleep(700);
    return true;
  } finally {
    running = false;
    document.querySelectorAll(".ge-skull-canvas, .ge-skull-dim, style[data-ge-skull]").forEach((n) => n.remove());
    document.getElementById("map")?.classList.remove("ge-skull-shake");
  }
}

// Shared with the skull's fly-past (ui/skullflyby.js): its three frames and its sounds.
export { loadFrames as loadSkullFrames, frames as skullFrames, trexRoar as skullTrexRoar, roar as skullGrowl };
