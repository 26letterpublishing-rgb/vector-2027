// The black cat (Jason, 2026-12-21): "A black cat comes on screen (view from above) and starts knocking things off of the map.
// Ill let you decide more details, like petting the cat, etc"
//   blackCat({ calm, audio, drop (true: over at once), hush (true: he runs), speed }) -> "over" | "asleep" | "petted" | "scared" | "dropped"
// She walks past twice (deja vu), then sits down to work: a paw, a look at you, a push. Stroke her and she purrs and stops;
// one long stroke and she curls up on the map, the 4th one and she's had enough and runs. Tap somewhere else and she pounces on it. Scroll or open something: she's gone.
// Everything is drawn over the page; what she knocks off is a picture of it, and it all pops back when she leaves. Only the cat
// herself catches a touch: the rest of the screen works as always.
import { screenPicture, elementPicture } from "./screenpicture.js";

const R = Math.random, pick = (a) => a[Math.floor(R() * a.length)], clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
const near = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); // the short way round from a to b
export const PETS_TO_SLEEP = 7; // seconds of one stroke
export const PETS_TO_RUN = 4; // Jason, 2026-12-21: "if the cat is pet 4 times it runs away"
const WALK = 105, MAX_THINGS = 6;

const CSS = `
.ct-layer { position: fixed; inset: 0; z-index: 2600; pointer-events: none; overflow: hidden; }
.ct-layer canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.ct-hit { position: absolute; left: 0; top: 0; width: 124px; height: 124px; margin: -62px 0 0 -62px; border-radius: 50%; pointer-events: auto; touch-action: none; cursor: grab; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.ct-gone { opacity: 0 !important; }
.ct-head { width: 84px; height: 84px; margin: -42px 0 0 -42px; }
`;

// ---- the cat, from above. Her nose points along +x; about 130 px from nose to tail.
const FUR = "#19151f", RIM = "#5d5378", INNER = "#c77f98", EYES = "#d8f34e";
function tail(g, t, mood) {
  const puff = mood.puff ? 11 : 6.5, sway = Math.sin(t * (mood.puff ? 14 : mood.tail || 2.2)) * (mood.puff ? 5 : 15);
  for (const [w, c] of [[puff + 2.4, RIM], [puff, FUR]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(-40, 0); g.bezierCurveTo(-60, sway * 0.3, -70, sway * 1.2, -88, sway * 0.9 + Math.sin(t * 2.2 - 1) * 9); g.stroke(); }
}
const blob = (g, x, y, rx, ry, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
// Her head at (x, y), nose toward angle a. k 0: seen from above. k 1: looking straight up at you, the right way up. In between
// it really tilts: the face comes over the front of the head as the ears go back.
function head(g, x, y, a, k, t, { shut = 0, wide = 0, pop = 1, talk = false, flat = 0 } = {}) {
  const L = (p, q) => lerp(p, q, k), show = (from, to) => clamp((k - from) / (to - from)), P = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([u, v]) => g.lineTo(u, v)); g.closePath(); g.fill(); };
  const turn = a - Math.PI / 2, up = turn + near(turn, 0) * ease(clamp(k * 1.15));
  g.save(); g.translate(x, y - Math.sin(k * Math.PI) * 2); g.rotate(up + Math.sin(t * 1.4) * 0.05 * k); g.scale(L(1, pop), L(1, pop));
  for (const m of [-1, 1]) {
    const tw = Math.sin(t * 5 + m) > 0.97 ? 3 * k : 0, f = flat * 5;
    P([[m * L(10, 5), L(8, -12)], [m * (L(25, 17) + f + tw), L(-5, -29) + f * 1.6], [m * L(9, 20), L(-13, -4)]], RIM); P([[m * L(12, 9), L(4, -13)], [m * (L(22, 15.5) + f + tw), L(-4, -23) + f * 1.6], [m * L(12, 17), L(-9, -8)]], INNER);
  }
  g.fillStyle = RIM; blob(g, 0, 0, L(15.9, 21.4), L(17.4, 18.4)); blob(g, 0, L(13, 7), L(7.6, 9.4), L(8.4, 6.4)); g.fillStyle = FUR; blob(g, 0, 0, L(14.5, 20), L(16, 17)); blob(g, 0, L(13, 7), L(6.2, 8), L(7, 5));
  const lid = t % 4.1 < 0.13 ? 1 : shut, open = Math.sin(show(0.18, 1) * Math.PI / 2), ey = L(16, -1);
  if (open > 0) for (const m of [-1, 1]) {
    const ex = m * L(5.5, 8.5);
    if (lid > 0.8) { g.globalAlpha = open; g.strokeStyle = EYES; g.lineWidth = 1.8; g.lineCap = "round"; g.beginPath(); g.moveTo(ex - 4.5, ey); g.quadraticCurveTo(ex, ey + 4.5 * open, ex + 4.5, ey); g.stroke(); g.globalAlpha = 1; continue; }
    const h = (1 - lid) * open; g.fillStyle = EYES; blob(g, ex, ey, L(3.4, 5.6) + wide * k, (5.6 + wide) * h); g.fillStyle = "#0a0710"; blob(g, ex, ey, 1.7 + wide * 0.9, (5 + wide) * h); g.fillStyle = "#fff"; blob(g, ex + 1.6, ey - 2 * h, 1.2, 1.2 * h);
  }
  const ny = L(19, 6); P([[-2.4, ny - 1], [2.4, ny - 1], [0, ny + 1.8]], INNER);
  g.globalAlpha = show(0.55, 0.9); if (talk) { g.fillStyle = "#e05c7e"; blob(g, 0, 11, 3, 3.4); } else { g.strokeStyle = "#8c7fa8"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-4, 9.5); g.quadraticCurveTo(-1.5, 11.5, 0, 8.5); g.quadraticCurveTo(1.5, 11.5, 4, 9.5); g.stroke(); }
  g.globalAlpha = 1; g.strokeStyle = "rgba(255,255,255,.58)"; g.lineWidth = 0.8;
  for (const m of [-1, 1]) for (const i of [-1, 0, 1]) { g.beginPath(); g.moveTo(m * L(5, 8), L(14, 6 + i)); g.lineTo(m * L(16 - i * 3, 26), L(24 + i * 4, 4 + i * 5)); g.stroke(); }
  g.restore();
}
const face = (g, x, y, t, o) => head(g, x, y, Math.PI / 2, 1, t, o);
function drawCat(g, c, t) {
  g.save(); g.translate(c.x, c.y);
  if (c.curl > 0.02) { // asleep: a loaf of a circle
    const k = ease(c.curl), br = 1 + Math.sin(t * 1.9) * 0.025;
    g.save(); g.scale(k * br, k * br); g.fillStyle = "rgba(0,0,0,.35)"; blob(g, 3, 8, 45, 40); g.fillStyle = RIM; blob(g, 0, 0, 42.5, 38.5); g.fillStyle = FUR; blob(g, 0, 0, 41, 37);
    g.strokeStyle = RIM; g.lineWidth = 1.6; g.beginPath(); g.arc(2, 2, 25, 2.5, 5.4); g.stroke();
    for (const [w, col] of [[12.5, RIM], [10, FUR]]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.arc(0, 0, 34, 0.35, 2.5); g.stroke(); }
    face(g, 12, 13, t, { shut: 1, pop: 0.86 }); g.restore();
    if (k > 0.9) { g.restore(); return; }
    g.globalAlpha = 1 - k;
  }
  g.rotate(c.a);
  const st = Math.sin(c.step), sit = c.sit, long = 1 + c.leap * 0.25 - sit * 0.16;
  g.save(); g.scale(long, 1 - c.leap * 0.12);
  g.fillStyle = "rgba(0,0,0,.32)"; blob(g, -2, 6 + c.leap * 16, 46, 21);
  tail(g, t, c);
  for (const [x, y, s] of [[24, 12, st], [24, -12, -st], [-28, 15, -st], [-28, -15, st]]) { const dx = s * 9 * c.go; g.fillStyle = RIM; blob(g, x + dx, y, 10.2, 6.7); g.fillStyle = FUR; blob(g, x + dx, y, 9, 5.5); }
  if (c.paw > 0.01) { const px = 30 + c.paw * 34, py = -9 + c.paw * 7; for (const [w, col] of [[12.4, RIM], [10, FUR]]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(22, -11); g.lineTo(px, py); g.stroke(); } g.fillStyle = "#2a2434"; blob(g, px + 1, py, 5.5, 5.5); }
  const wag = st * 2 * c.go, w = sit * 5;
  g.fillStyle = RIM; blob(g, -24, -wag, 23.4, 18.4 + w); blob(g, 0, 0, 27.4, 15.9); blob(g, 20, wag, 19.4, 15.9); g.fillStyle = FUR; blob(g, -24, -wag, 22, 17 + w); blob(g, 0, 0, 27, 14.5); blob(g, 20, wag, 18, 14.5);
  g.fillStyle = "rgba(160,140,210,.12)"; blob(g, -4, -3, 34, 6);
  g.strokeStyle = "#ff7ac8"; g.lineWidth = 3.4; g.beginPath(); g.arc(24, wag, 13.5, -1.15, 1.15); g.stroke(); g.fillStyle = "#ffcf42"; blob(g, 38, wag, 3.2, 3.2);
  g.restore();
  const hx = 44 * long, hy = wag;
  g.save(); g.translate(hx, hy); g.rotate(-c.a); head(g, 0, 0, c.a + c.head * (1 - c.look), ease(c.look), t, { shut: c.shut, wide: c.wide, pop: 1.15, talk: c.talk > 0, flat: c.puff }); g.restore();
  g.restore();
}

// ---- things to knock off: what's on the map, some of its tiles, and last of all the Turn Puck
export function findThings() {
  const map = document.getElementById("map"), W = innerWidth, H = innerHeight, out = [];
  const on = (r) => r.width > 12 && r.left > -2 && r.top > 40 && r.right < W + 2 && r.bottom < H - 20;
  const add = (r, shape, extra) => { if (on(r) && !out.some((o) => Math.hypot(o.x - r.left - r.width / 2, o.y - r.top - r.height / 2) < 16)) out.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, shape, ...extra }); };
  if (map) {
    for (const e of map.querySelectorAll(".token")) { const r = (e.querySelector(".token-ring") || e).getBoundingClientRect(); if (getComputedStyle(e).visibility !== "hidden") add(r, "round"); }
    for (const e of map.querySelectorAll(".obj-shadow")) { const b = e.parentNode.getBoundingClientRect(), d = Math.max(b.width, b.height) + 8; if (d < 90) add(new DOMRect(b.left + b.width / 2 - d / 2, b.top + b.height / 2 - d / 2, d, d), "round"); } // crates, Drones...
    const cells = [...map.querySelectorAll(".hex-cell")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 24 && r.width < 150 && !out.some((o) => o.shape === "round" && o.x > r.left && o.x < r.right && o.y > r.top && o.y < r.bottom)).sort(() => R() - 0.5);
    for (const r of cells) if (out.length < MAX_THINGS - 1) add(r, "hex");
  }
  const things = out.sort((a, b) => (a.shape === "hex") - (b.shape === "hex") || R() - 0.5).slice(0, MAX_THINGS - 1);
  const el = document.getElementById("ring"), ring = el?.getBoundingClientRect();
  if (ring && ring.width > 60 && ring.top > 30 && ring.bottom < H) things.push({ x: ring.left + ring.width / 2, y: ring.top + ring.height / 2, w: ring.width, h: ring.height, shape: "puck", big: true, el });
  return things;
}

// ---- sound
function noises(audio) {
  if (!audio) return new Proxy({}, { get: () => () => {} });
  const { ctx } = audio, out = ctx.createGain(); out.gain.value = 0.9; out.connect(audio.out);
  const env = (g, at, vol, len, up = 0.01) => { g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + up); g.gain.exponentialRampToValueAtTime(0.0001, at + len); };
  const tone = (type, a, b, at, len, vol) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(a, at); o.frequency.exponentialRampToValueAtTime(b, at + len); env(g, at, vol, len); o.connect(g).connect(out); o.start(at); o.stop(at + len + 0.02); };
  const hiss = (at, len, vol, f, type = "bandpass") => { const n = Math.ceil(ctx.sampleRate * len), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (R() * 2 - 1) * (1 - i / n) ** 1.6; const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; q.type = type; q.frequency.value = f; g.gain.value = vol; s.connect(q).connect(g).connect(out); s.start(at); };
  // a voice whose mouth opens and closes
  const meow = (at, len, lo, hi, vol) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(lo, at); o.frequency.linearRampToValueAtTime(hi, at + len * 0.35); o.frequency.linearRampToValueAtTime(lo * 0.86, at + len); env(g, at, vol, len, len * 0.18); for (const [a, b, k] of [[500, 1050, 1], [1500, 2300, 0.5]]) { const f = ctx.createBiquadFilter(), m = ctx.createGain(); f.type = "bandpass"; f.Q.value = 5; f.frequency.setValueAtTime(a, at); f.frequency.linearRampToValueAtTime(b, at + len * 0.4); f.frequency.linearRampToValueAtTime(a * 0.8, at + len); m.gain.value = k; o.connect(f).connect(m).connect(g); } g.connect(out); o.start(at); o.stop(at + len + 0.02); };
  const purr = ctx.createGain(); purr.gain.value = 0; { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), am = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); o.type = "sawtooth"; o.frequency.value = 27; o2.type = "triangle"; o2.frequency.value = 81; f.type = "lowpass"; f.frequency.value = 420; am.gain.value = 0.7; l.frequency.value = 0.9; lg.gain.value = 0.3; l.connect(lg).connect(am.gain); o.connect(f); o2.connect(f); f.connect(am).connect(purr).connect(out); for (const x of [o, o2, l]) x.start(); noises.live = [o, o2, l]; }
  const live = noises.live, now = () => ctx.currentTime + 0.005;
  return {
    purr: (v) => purr.gain.setTargetAtTime(v * 0.55, ctx.currentTime, 0.18),
    meow: () => meow(now(), 0.62, 430, 690, 0.32), mrrp: () => { const t = now(); for (let i = 0; i < 4; i++) meow(t + i * 0.045, 0.06, 330 + i * 60, 420 + i * 70, 0.2); }, yowl: () => { meow(now(), 0.38, 620, 1050, 0.36); hiss(now(), 0.4, 0.2, 5200, "highpass"); },
    tap: () => { tone("triangle", 210, 120, now(), 0.06, 0.22); hiss(now(), 0.04, 0.12, 2600); }, shove: () => hiss(now(), 0.3, 0.2, 900),
    fall: (big) => tone("sine", big ? 900 : 1500, big ? 90 : 240, now(), big ? 1.1 : 0.75, 0.08),
    crash: (big) => { const t = now(); hiss(t, big ? 0.7 : 0.22, big ? 0.6 : 0.26, big ? 700 : 2400); for (let i = 0; i < (big ? 12 : 4); i++) tone("triangle", 1400 + R() * 2600, 1100 + R() * 1500, t + 0.02 + i * 0.05 + R() * 0.05, 0.12, 0.05); if (big) tone("sine", 120, 35, t, 0.6, 0.5); },
    pop: (i) => tone("sine", 420 + i * 60, 760 + i * 80, now(), 0.09, 0.12), pounce: () => { hiss(now(), 0.16, 0.2, 1500); tone("sine", 180, 80, now() + 0.2, 0.09, 0.3); },
    stop: () => { out.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => { for (const x of live) x.stop(); out.disconnect(); }, 600); },
  };
}

export function blackCat({ calm = false, audio = null, drop = () => false, hush = () => false, speed = () => 1 } = {}) {
  if (!document.getElementById("ct-css")) { const s = document.createElement("style"); s.id = "ct-css"; s.textContent = CSS; document.head.append(s); }
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), noise = noises(audio);
  const shot = screenPicture(2), px = shot.width / W, back = getComputedStyle(document.body).backgroundColor;
  const mapBox = document.getElementById("map")?.getBoundingClientRect() || { left: 0, right: W, top: H * 0.3, bottom: H * 0.7 };
  const box = { l: Math.max(0, mapBox.left), r: Math.min(W, mapBox.right), t: Math.max(0, mapBox.top), b: Math.min(H, mapBox.bottom) }, mid = { x: (box.l + box.r) / 2, y: clamp((box.t + box.b) / 2, 90, H - 90) };
  const things = findThings();
  const layer = document.createElement("div"); layer.className = "ct-layer ds-own"; layer.dataset.noCz = ""; layer.setAttribute("aria-hidden", "true"); layer.innerHTML = `<canvas></canvas><div class="ct-hit"></div><div class="ct-hit ct-head"></div>`;
  const view = layer.querySelector("canvas"), g = view.getContext("2d"), hit = layer.querySelector(".ct-hit"), hitHead = layer.querySelector(".ct-head"); view.width = W * dpr; view.height = H * dpr;

  const outline = (q, o, w, h) => { q.beginPath(); if (o.shape === "hex") [[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]].forEach(([x, y]) => q.lineTo((x - 0.5) * w, (y - 0.5) * h)); else if (o.shape === "round") q.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); else q.rect(-w / 2, -h / 2, w, h); q.closePath(); };
  // Its picture, and the colour of what's under it
  function lift(o) {
    // The Turn Puck: a picture of it alone (not its shadow), and the real one hidden while it's gone
    if (o.el) { o.img = elementPicture(o.el, 2, o.el.querySelector(":scope > ellipse")); o.el.classList.add("ct-gone"); o.gone = true; o.dx = 0; o.dy = 0; o.turn = 0; o.fall = 0; return; }
    const c = document.createElement("canvas"); c.width = Math.ceil(o.w * px); c.height = Math.ceil(o.h * px); const q = c.getContext("2d", { willReadFrequently: true });
    q.save(); q.translate(c.width / 2, c.height / 2); outline(q, o, c.width, c.height); q.clip(); q.drawImage(shot, (o.x - o.w / 2) * px, (o.y - o.h / 2) * px, c.width, c.height, -c.width / 2, -c.height / 2, c.width, c.height); q.restore();
    o.under = o.shape === "round" ? "#0e1613" : back;
    try { if (o.shape === "round") { const d = shot.getContext("2d").getImageData(clamp((o.x - o.w / 2 - 2) * px, 0, shot.width - 1), clamp(o.y * px, 0, shot.height - 1), 1, 1).data; o.under = `rgb(${d[0]}, ${d[1]}, ${d[2]})`; } } catch { /* a picture from elsewhere */ }
    o.img = c; o.gone = true; o.dx = 0; o.dy = 0; o.turn = 0; o.fall = 0;
  }

  const cat = { x: -90, y: mid.y, a: 0, step: 0, go: 0, sit: 0, look: 0, up: 0, head: 0, paw: 0, leap: 0, curl: 0, shut: 0, shutTo: 0, wide: 0, wideTo: 0, talk: 0, puff: 0, tail: 2.2 };
  let t = 0, done = "", petted = 0, pets = 0, fed = false, enough = 0, bolting = false, napping = false, settled = false, stroking = 0, holding = false, lastPoint = null, plan = null, mode = "", scared = false, call = null, wonAt = 0, returning = 0, backAt = 0, purring = 0;
  const hearts = [], zs = [], marks = [];

  // Her day, one step after another. Each `yield` is a frame; the value sent in is the time since the last.
  function* rest(secs) { for (let s = 0; s < secs;) s += yield; }
  function* walk(x, y, v = WALK, stop = 6) {
    cat.up = 0;
    for (let far = Infinity; far > stop;) {
      const dt = yield, dx = x - cat.x, dy = y - cat.y; far = Math.hypot(dx, dy); const turn = near(cat.a, Math.atan2(dy, dx));
      cat.a += clamp(turn, -5 * dt, 5 * dt); const s = Math.min(far, v * dt * (Math.abs(turn) > 0.9 ? 0.35 : 1)); cat.x += Math.cos(cat.a) * s; cat.y += Math.sin(cat.a) * s; if (Math.abs(turn) > 0.9) { cat.x += (dx / far) * s; cat.y += (dy / far) * s; }
      cat.step += v * dt * 0.095; cat.go = 1;
    }
    cat.go = 0;
  }
  function* face1(a) { while (Math.abs(near(cat.a, a)) > 0.05) { const dt = yield, k = near(cat.a, a); cat.a += clamp(k, -4.5 * dt, 4.5 * dt); cat.step += dt * 9; cat.go = 0.5; } cat.go = 0; }
  function* lookUp(secs, wide = 0) { cat.wideTo = wide; for (let s = 0; s < secs + 0.35;) { s += yield; cat.up = 1; } cat.up = 0; cat.wideTo = 0; yield* rest(0.28); }
  function* bat(o, push, a) { cat.paw = 0.001; for (let s = 0, hitIt = false; s < 0.34;) { const dt = yield; s += dt; cat.paw = Math.sin(clamp(s / 0.34) * Math.PI); if (!hitIt && s > 0.15) { hitIt = true; if (!o.gone) lift(o); noise.tap(); o.go = [Math.cos(a) * push, Math.sin(a) * push, (R() - 0.5) * 0.5]; } } cat.paw = 0; }
  function* knock(o) {
    // From whichever side has room for her, pushing toward the nearer edge of the map
    const side = o.x < mid.x ? -1 : 1, a = o.big ? (side > 0 ? 0 : Math.PI) : side > 0 ? (R() - 0.5) * 0.9 : Math.PI + (R() - 0.5) * 0.9, off = (o.big ? o.w * 0.34 : o.w / 2) + 52;
    const sx = clamp(o.x - Math.cos(a) * off, 34, W - 34), sy = clamp(o.y - Math.sin(a) * off, 60, H - 60);
    let to = 0;
    const there = function* () { if (Math.hypot(sx - cat.x, sy - cat.y) > 8) { cat.sit = 0; yield* walk(sx, sy, o.big ? WALK * 1.2 : WALK); } to = Math.atan2(o.y - cat.y, o.x - cat.x); yield* face1(to); cat.sit = 1; }; // (again, if something called her away)
    yield* there();
    yield* lookUp(o.big ? 1.5 : 0.8);
    for (let i = 0; i < (o.big ? 4 : R() < 0.5 ? 1 : 2); i++) { yield* there(); yield* bat(o, o.big ? 6 : 5, to); yield* rest(0.25 + R() * 0.25); if (i === 0 || o.big) yield* lookUp(o.big ? 0.55 : 0.7); }
    do yield* there(); while (Math.hypot(sx - cat.x, sy - cat.y) > 8);
    yield* bat(o, 0, to); noise.shove(); // the one that does it: from here it slides and falls by itself (step), whatever she does
    o.push = { v: [Math.cos(to), Math.sin(to)], k: 0, edge: Math.min(o.big ? 90 : 130, Math.max(34, Math.cos(to) > 0 ? box.r - o.x : o.x - box.l)) }; o.pushedFrom = Math.hypot(o.x - cat.x, o.y - cat.y);
    for (let s = 0; o.fall < 1;) { s += yield; cat.head = Math.sin(s * 9) * 0.12; }
    cat.head = 0; yield* rest(0.35);
    if (o.big) { noise.mrrp(); yield* lookUp(1.6, 1); } else if (R() < 0.45) yield* lookUp(0.9);
    cat.sit = 0;
  }
  function* wash() { cat.sit = 1; for (let s = 0; s < 1.7;) { const dt = yield; s += dt; cat.paw = 0.35 + Math.sin(s * 15) * 0.12; cat.head = -0.35 + Math.sin(s * 15) * 0.16; } cat.paw = 0; cat.head = 0; cat.sit = 0; }
  function* pounce(x, y) {
    x = clamp(x, 40, W - 40); y = clamp(y, 60, H - 50); const a = Math.atan2(y - cat.y, x - cat.x); cat.sit = 0; cat.paw = 0; cat.up = 0; yield* face1(a);
    for (let s = 0; s < 0.55;) { const dt = yield; s += dt; cat.a = a + Math.sin(s * 38) * 0.07; cat.tail = 12; } // the wiggle
    const fx = cat.x, fy = cat.y; noise.pounce(); for (let s = 0; s < 1;) { const dt = yield; s = Math.min(1, s + dt * 3.6); cat.leap = Math.sin(s * Math.PI); cat.x = lerp(fx, x - Math.cos(a) * 34, s); cat.y = lerp(fy, y - Math.sin(a) * 34, s); }
    cat.leap = 0; cat.tail = 2.2; for (let i = 0; i < 2; i++) { for (let s = 0; s < 0.2;) { const dt = yield; s += dt; cat.paw = Math.sin(clamp(s / 0.2) * Math.PI) * 0.6; } } cat.paw = 0;
    yield* lookUp(0.8);
  }
  function* sleep(secs) {
    yield* walk(mid.x, mid.y, WALK * 0.7); for (let s = 0; s < 1;) { const dt = yield; s += dt * 0.9; cat.a += dt * 5.5; cat.curl = clamp(s * 1.4 - 0.4); cat.step += dt * 8; cat.go = 0.5; }
    cat.go = 0; cat.curl = 1; mode = "asleep"; for (let s = 0; s < secs;) { const dt = yield; s += dt; if (R() < dt * 1.1) zs.push({ x: cat.x + 30, y: cat.y - 24, k: 0 }); }
    mode = ""; for (let s = 1; s > 0;) { const dt = yield; s -= dt * 2; cat.curl = Math.max(0, s); } cat.curl = 0;
  }
  function* leave(v = WALK) { returning ||= 1; const right = cat.x > W / 2; yield* walk(right ? W + 110 : -110, cat.y + (R() - 0.5) * 60, v, 12); while (things.some((o) => o.gone)) yield; }
  function* day() {
    // The same cat walks past, twice, in exactly the same way
    const y = clamp(box.t + 40, 90, H - 90);
    for (let i = 0; i < 2; i++) { cat.x = -90; cat.y = y; cat.a = 0; cat.step = 0; let looked = false; while (cat.x < W + 100) { const dt = yield; cat.x += WALK * 1.9 * dt; cat.step += WALK * 1.9 * dt * 0.075; cat.go = 1; if (!looked && cat.x > W * 0.45) { looked = true; cat.go = 0; yield* lookUp(0.6); noise.mrrp(); } } yield* rest(0.35); if (!i && !calm) glitch = 0.22; }
    cat.x = W + 90; cat.y = mid.y; cat.a = Math.PI; yield* walk(W - 70, mid.y); cat.sit = 1; noise.meow(); cat.talk = 0.6; yield* lookUp(1.1); cat.sit = 0;
    settled = true; let n = 0; for (const o of things) { yield* knock(o); if (++n === 3 || (n > 3 && R() < 0.2)) yield* wash(); }
    yield* sleep(6); yield* walk(cat.x + 20, cat.y, 60); noise.meow(); cat.talk = 0.6; yield* lookUp(1); yield* leave(); done ||= "over";
  }
  function* nap() { napping = true; yield* sleep(9); noise.mrrp(); cat.shutTo = 1; yield* lookUp(1.4); cat.shutTo = 0; yield* leave(WALK * 0.9); done ||= "asleep"; }
  function* bolt() { cat.curl = 0; cat.sit = 0; cat.puff = 1; cat.leap = 0; cat.paw = 0; cat.shutTo = 0; noise.yowl(); if (fed) { hearts.length = 0; returning = 0.5; cat.up = 1; cat.wideTo = 1; yield* rest(0.85); cat.wideTo = 0; } returning = 2; yield* leave(620); done ||= fed ? "petted" : "scared"; }
  let glitch = 0;
  const begin = (gen) => { plan = gen; plan.next(); };
  const day1 = day(); day1.next(); plan = day1; let paused = null;

  // ---- hands
  const spot = (x, y) => { const dx = x - cat.x, dy = y - cat.y; return { along: dx * Math.cos(cat.a) + dy * Math.sin(cat.a), far: Math.hypot(dx, dy) }; };
  let nope = 0;
  for (const el of [hit, hitHead]) {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); el.setPointerCapture?.(e.pointerId); holding = true; if (returning <= 1 && ++pets >= PETS_TO_RUN && !fed) { fed = true; enough = 0.3; } lastPoint = [e.clientX, e.clientY]; if (mode === "asleep") { noise.mrrp(); return; } if (!cat.curl && spot(e.clientX, e.clientY).along < -52) { nope = 0.9; noise.yowl(); } else { stroking = 0.5; petted = 0; } });
    el.addEventListener("pointermove", (e) => { if (!holding || !lastPoint) return; const d = Math.hypot(e.clientX - lastPoint[0], e.clientY - lastPoint[1]); if (d > 3) { stroking = 0.55; lastPoint = [e.clientX, e.clientY]; if (hearts.length < 12 && R() < 0.22) hearts.push({ x: e.clientX, y: e.clientY - 14, k: 0, s: 0.7 + R() * 0.7 }); } });
    for (const k of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(k, () => { holding = false; lastPoint = null; });
  }
  const elsewhere = (e) => { if (layer.contains(e.target) || !e.isTrusted && !e.catTest) return; if (e.target.closest?.("#map") && settled && !call && !returning && !cat.curl && !stroking && cat.x > 0 && cat.x < W) { call = [e.clientX, e.clientY]; marks.push({ x: e.clientX, y: e.clientY, k: 0 }); } };
  const fright = () => { if (!scared && returning <= 1) scared = true; };

  function step(dt) {
    t += dt; cat.talk = Math.max(0, cat.talk - dt); glitch = Math.max(0, glitch - dt); nope = Math.max(0, nope - dt); stroking = Math.max(0, stroking - dt);
    if (document.getElementById("scrim")?.classList.contains("on") || document.querySelector(".modal-layer, .lore-layer, .vector-modal") || hush()) fright(); // something opened over the page
    if (returning > 1) hit.style.pointerEvents = hitHead.style.pointerEvents = "none"; // not in the way of it
    if (enough > 0 && (enough -= dt) <= 0) scared = true;
    if (scared && !bolting) { bolting = true; mode = ""; begin(bolt()); paused = null; }
    const petting = stroking > 0 && !napping && (!returning || enough > 0) && !cat.leap && mode !== "asleep" && !cat.curl;
    if (nope > 0) { cat.puff = 1; cat.up = 1; cat.wideTo = 1; cat.shutTo = 0; }
    else if (petting) { // she stops whatever it was
      petted += dt; purring = 1; cat.puff = 0; cat.wideTo = 0; cat.up = 1; cat.shutTo = 1; cat.go = 0; cat.paw = 0; cat.head = 0; cat.tail = 1.3;
      if (petted > PETS_TO_SLEEP && !napping && !fed) { cat.shutTo = 0; stroking = 0; petted = 0; paused = null; begin(nap()); }
    } else {
      if (cat.shutTo && mode !== "asleep" && purring) { cat.shutTo = 0; cat.up = 0; cat.tail = 2.2; } else if (cat.puff && !returning) { cat.up = 0; cat.wideTo = 0; } if (!returning) cat.puff = 0; purring = 0;
      if (call && !paused && plan === day1 && !cat.paw) { paused = plan; begin(pounce(...call)); }
      const r = plan.next(dt); if (r.done && paused) { plan = paused; paused = null; call = null; cat.sit = 0; }
    }
    const ease1 = (k, to, v) => { cat[k] += clamp(to - cat[k], -v * dt, v * dt); }; ease1("look", cat.up, nope ? 7 : 2.9); ease1("shut", cat.shutTo, 4); ease1("wide", cat.wideTo, 6);
    noise.purr(petting ? 1 : mode === "asleep" ? 0.45 : 0);
    if (petting && navigator.vibrate && Math.floor(t * 8) !== Math.floor((t - dt) * 8)) { try { navigator.vibrate(14); } catch { /* not allowed */ } }
    for (const o of things) if (o.go) { const k = Math.min(1, dt * 16); o.dx += o.go[0] * k; o.dy += o.go[1] * k; o.turn += o.go[2] * k; o.go = o.go.map((v) => v * (1 - k)); if (Math.abs(o.go[0]) + Math.abs(o.go[1]) < 0.1) o.go = null; }
    for (const o of things) if (o.push && !o.home && o.fall < 1) {
      const p = o.push; if (p.k < 1) { p.k = Math.min(1, p.k + dt * 3); const k = 1 - (1 - p.k) ** 2; o.dx += (p.v[0] * p.edge * k - o.dx) * 0.5; o.dy += (p.v[1] * p.edge * k - o.dy) * 0.5; o.turn += dt * 3; if (p.k === 1) { o.v = p.v; noise.fall(o.big); } }
      else { o.fall = Math.min(1, o.fall + dt / (o.big ? 1.1 : 0.75)); if (o.fall === 1) { noise.crash(o.big); wonAt++; } }
    }
    if (returning >= 1 && (backAt -= dt) <= 0) { const o = things.filter((x) => x.gone && !x.home).pop(); if (o) { o.home = 0.001; noise.pop(things.indexOf(o)); } backAt = returning > 1 ? 0.05 : 0.2; }
    for (const o of things) if (o.home) { o.home += dt * 3.4; if (o.home >= 1) { o.gone = false; o.home = 0; o.el?.classList.remove("ct-gone"); } }
    for (const l of [hearts, zs, marks]) { for (const h of l) h.k += dt * (l === zs ? 0.5 : l === marks ? 2.4 : 0.9); while (l.length && l[0].k > 1) l.shift(); }
  }

  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    for (const o of things) if (o.gone && !o.el) { g.save(); g.translate(o.x, o.y); outline(g, o, o.w + 2, o.h + 2); g.fillStyle = o.under; g.fill(); if (o.shape === "hex") { g.strokeStyle = "rgba(120,170,140,.12)"; g.lineWidth = 1; g.stroke(); } g.restore(); }
    for (const o of things) if (o.gone) {
      const h = o.home || 0; if (o.fall >= 1 && !h) continue;
      g.save(); if (h) { const k = 1 + Math.sin(Math.min(1, h) * Math.PI) * 0.18; g.translate(o.x, o.y); g.scale(Math.min(1, h * 1.6) * k, Math.min(1, h * 1.6) * k); }
      else { const f = o.fall * o.fall; g.translate(o.x + o.dx + (o.v?.[0] || 0) * f * 26, o.y + o.dy + (o.v?.[1] || 0) * f * 26); g.rotate(o.turn + f * 4); g.scale(1 - f, 1 - f); g.globalAlpha = 1 - f * 0.5; }
      g.drawImage(o.img, -o.w / 2, -o.h / 2, o.w, o.h); g.restore();
    }
    for (const m of marks) { g.strokeStyle = `rgba(216,243,78,${1 - m.k})`; g.lineWidth = 2; g.beginPath(); g.arc(m.x, m.y, 6 + m.k * 20, 0, 7); g.stroke(); }
    if (glitch) { for (let i = 0; i < 6; i++) { const y = R() * H, h = 4 + R() * 26; g.drawImage(shot, 0, y * px, shot.width, h * px, (R() - 0.5) * 36, y, W, h); } }
    drawCat(g, cat, t);
    g.textAlign = "center"; for (const h of hearts) { g.save(); g.translate(h.x + Math.sin(h.k * 6) * 7, h.y - h.k * 52); g.scale(h.s, h.s); g.globalAlpha = 1 - h.k; g.fillStyle = "#ff7ac8"; g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(-13, -4, -6, -14, 0, -6); g.bezierCurveTo(6, -14, 13, -4, 0, 6); g.fill(); g.restore(); }
    g.fillStyle = "#cdb8ff"; for (const z of zs) { g.globalAlpha = 1 - z.k; g.font = `800 ${12 + z.k * 13}px ui-monospace, Consolas, monospace`; g.fillText("z", z.x + z.k * 26, z.y - z.k * 44); } g.globalAlpha = 1;
    hit.style.transform = `translate(${cat.x}px, ${cat.y}px)`; hitHead.style.transform = `translate(${cat.x + Math.cos(cat.a) * 52}px, ${cat.y + Math.sin(cat.a) * 52}px)`; hitHead.hidden = cat.curl > 0.5;
  }

  return new Promise((over) => {
    document.body.append(layer);
    addEventListener("scroll", fright, true); addEventListener("resize", fright); document.addEventListener("pointerdown", elsewhere, true);
    let last = performance.now(), raf = 0, dead = false;
    const end = (how) => { if (dead) return; dead = true; cancelAnimationFrame(raf); clearInterval(iv); removeEventListener("scroll", fright, true); removeEventListener("resize", fright); document.removeEventListener("pointerdown", elsewhere, true); noise.stop(); for (const o of things) o.el?.classList.remove("ct-gone"); layer.remove(); over(how); };
    const tick = () => {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); if (dt < 0.004) return; last = now; if (drop()) return end("dropped");
      try { let left = dt * speed({ cat, t, petted, pets, mode, things, wonAt }); while (left > 0 && !done) { const d = Math.min(1 / 40, left); step(d); left -= d; } draw(); } catch (e) { console.error("black cat", e); return end("over"); }
      if (done) end(done);
    };
    const frame = () => { tick(); if (!dead) raf = requestAnimationFrame(frame); };
    const iv = setInterval(() => { if (performance.now() - last > 90 && !document.hidden) tick(); }, 60);
    raf = requestAnimationFrame(frame);
  });
}
