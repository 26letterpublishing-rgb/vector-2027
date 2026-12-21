// Ghost Eyes hallucination #48, away from the screen (Jason, 2026-12-06; approved on public/afk-preview.html).
// While the player is away, the screen quietly becomes a different app (Jason's picture:
// assets/hallucinations/fake-app.png, a local search for "food near me"). When they tap, it tears, drains to
// green phosphor, collapses like an old TV switching off, and Vector switches back on. Nothing real changes.
// Sounds go through the Effects bus (the player's volumes apply).
import { leaving } from "./ghostslot.js";
import { sound } from "./sound.js";

const rand = (a, b) => a + Math.random() * (b - a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SRC = "assets/hallucinations/fake-app.png";

const STYLE = `
.ge-afk{position:fixed;inset:0;z-index:2200;background:#fafbfc;cursor:default;touch-action:none}
.ge-afk canvas{position:absolute;inset:0;width:100%;height:100%}
.ge-afk.phosphor canvas{transition:filter .45s steps(6);filter:grayscale(1) sepia(1) hue-rotate(75deg) saturate(5) brightness(.85) contrast(1.6)}
.ge-afk.off{background:#000;animation:ge-afk-off .55s cubic-bezier(.7,0,.9,.4) forwards}
@keyframes ge-afk-off{0%{transform:none;filter:none}55%{transform:scale(1,.006);filter:brightness(3)}85%{transform:scale(.02,.006);filter:brightness(6)}100%{transform:scale(0,0);filter:brightness(8)}}
.ge-afk-black{position:fixed;inset:0;z-index:2190;background:#000;pointer-events:none}
.ge-afk-dot{position:fixed;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#eafff2;box-shadow:0 0 18px 6px #8fe3b0;z-index:2210;pointer-events:none;animation:ge-afk-dot .7s ease-out forwards}
@keyframes ge-afk-dot{0%{opacity:1;transform:scale(1.4)}100%{opacity:0;transform:scale(.2)}}
.ge-afk-half{position:fixed;left:0;right:0;height:50%;background:#000;z-index:2195;pointer-events:none;animation:ge-afk-open .8s cubic-bezier(.2,.8,.3,1) forwards}
.ge-afk-half.top{top:0;transform-origin:top}.ge-afk-half.bottom{bottom:0;transform-origin:bottom}
@keyframes ge-afk-open{0%,35%{transform:scaleY(1)}100%{transform:scaleY(0)}}
.ge-afk-line{position:fixed;left:0;right:0;top:50%;height:2px;margin-top:-1px;background:#eafff2;box-shadow:0 0 16px 4px #8fe3b0;z-index:2196;pointer-events:none;animation:ge-afk-line .8s ease-out forwards}
@keyframes ge-afk-line{0%{transform:scaleX(.05);opacity:1}30%{transform:scaleX(1);opacity:1}60%{opacity:.6}100%{opacity:0;transform:scaleY(40)}}
.ge-afk-roll{position:fixed;inset:0;z-index:2194;pointer-events:none;opacity:0;
  background:repeating-linear-gradient(to bottom,rgba(143,227,176,.09) 0 2px,transparent 2px 4px),linear-gradient(to bottom,transparent 0 40%,rgba(143,227,176,.18) 50%,transparent 60% 100%);
  background-size:100% 4px,100% 200%;animation:ge-afk-roll 1.4s linear forwards}
@keyframes ge-afk-roll{0%{opacity:1;background-position:0 0,0 100%}85%{opacity:1}100%{opacity:0;background-position:0 0,0 -100%}}
@media (prefers-reduced-motion: reduce){.ge-afk.off,.ge-afk-dot,.ge-afk-half,.ge-afk-line,.ge-afk-roll{animation-duration:.01s}}`;
let styled = false;

// ---------------------------------------------------------------- sound ---
let ac = null, out = null;
function audio() {
  sound.unlock?.();
  ac = sound.ctx;
  if (ac && (!out || out.context !== ac)) { out = ac.createGain(); out.gain.value = 0.8; out.connect(sound.fx); }
  return ac && out ? ac : null;
}
// Digital tearing: chunky noise in stuttering bursts.
function tearSound(seconds = 0.9) {
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  for (let s = 0; s < seconds; s += rand(0.03, 0.09)) {
    const len = Math.floor(a.sampleRate * rand(0.02, 0.06)), b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0), hold = Math.floor(rand(4, 40));
    for (let i = 0, v = 0; i < len; i++) { if (i % hold === 0) v = Math.random() * 2 - 1; d[i] = v; }
    const src = a.createBufferSource(), gg = a.createGain(); src.buffer = b; gg.gain.value = rand(0.08, 0.25);
    src.connect(gg).connect(out); src.start(t + s);
    if (Math.random() < 0.3) { const o = a.createOscillator(), og = a.createGain(); o.type = "square"; o.frequency.value = rand(80, 3000); og.gain.setValueAtTime(0.05, t + s); og.gain.exponentialRampToValueAtTime(0.0001, t + s + 0.05); o.connect(og).connect(out); o.start(t + s); o.stop(t + s + 0.06); }
  }
}
// An old TV switching off: a falling whine and a soft pop.
function offSound() {
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator(), og = a.createGain(); o.type = "sine";
  o.frequency.setValueAtTime(2400, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.6);
  og.gain.setValueAtTime(0.18, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.65); o.connect(og).connect(out); o.start(t); o.stop(t + 0.7);
  const p = a.createOscillator(), pg = a.createGain(); p.type = "sine"; p.frequency.setValueAtTime(140, t + 0.5); p.frequency.exponentialRampToValueAtTime(40, t + 0.7);
  pg.gain.setValueAtTime(0.0001, t); pg.gain.setValueAtTime(0.5, t + 0.5); pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); p.connect(pg).connect(out); p.start(t); p.stop(t + 0.85);
}
// And on again: a thump, then a rising electric hum.
function onSound() {
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  const th = a.createOscillator(), tg = a.createGain(); th.type = "sine"; th.frequency.setValueAtTime(90, t); th.frequency.exponentialRampToValueAtTime(35, t + 0.25);
  tg.gain.setValueAtTime(0.6, t); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); th.connect(tg).connect(out); th.start(t); th.stop(t + 0.35);
  for (const [f, v] of [[60, 0.12], [120, 0.08], [180, 0.04]]) {
    const o = a.createOscillator(), og = a.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(f * 0.5, t + 0.1); o.frequency.exponentialRampToValueAtTime(f, t + 0.7);
    og.gain.setValueAtTime(0.0001, t + 0.1); og.gain.exponentialRampToValueAtTime(v, t + 0.5); og.gain.exponentialRampToValueAtTime(0.0001, t + 1.2); o.connect(og).connect(out); o.start(t + 0.1); o.stop(t + 1.3);
  }
}

// ---------------------------------------------------------------- showing it ---
let showing = false;
export const fakeAppShowing = () => showing;

// Puts the fake app over everything. Resolves once the player has tapped and Vector is back.
export async function showFakeApp({ signal = null } = {}) {
  if (showing) return false;
  showing = true;
  const until = leaving(signal);
  let onResize = null;
  try {
    if (!styled) { const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s); styled = true; }
    const img = new Image(); img.src = SRC; await until(img.decode());
    const layer = document.createElement("div"); layer.className = "ge-afk"; layer.setAttribute("role", "img"); layer.setAttribute("aria-label", "A local search app");
    const cv = document.createElement("canvas"); layer.append(cv);
    const g = cv.getContext("2d");
    let box = null;
    const fit = () => {
      const W = innerWidth, H = innerHeight, dpr = devicePixelRatio || 1;
      cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const s = Math.min(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * s, h = img.naturalHeight * s;
      box = { x: (W - w) / 2, y: (H - h) / 2, w, h, W, H, dpr };
    };
    const plain = () => { g.fillStyle = "#fafbfc"; g.fillRect(0, 0, box.W, box.H); g.drawImage(img, box.x, box.y, box.w, box.h); };
    fit(); plain();
    onResize = () => { fit(); plain(); };
    addEventListener("resize", onResize);
    document.body.append(layer);
    // The tap that brings Vector back does nothing else.
    await until(new Promise((resolve) => {
      const tap = (ev) => { ev.preventDefault(); ev.stopPropagation(); layer.removeEventListener("pointerdown", tap); resolve(); };
      layer.addEventListener("pointerdown", tap);
      layer.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); });
    }));
    removeEventListener("resize", onResize);
    // 1. It tears: bands slide sideways, the colours split, it stutters; then it drains to green.
    tearSound(0.9);
    const t0 = performance.now();
    await until(new Promise((done) => {
      const step = (now) => {
        const k = (now - t0) / 900;
        plain();
        const bands = 6 + Math.floor(k * 18);
        for (let i = 0; i < bands; i++) {
          if (Math.random() > 0.35 + k * 0.5) continue;
          const y = rand(0, box.H), h = rand(4, 28 + k * 60), dx = rand(-1, 1) * (20 + k * 140);
          g.drawImage(cv, 0, y * box.dpr, cv.width, h * box.dpr, dx, y, box.W, h);
        }
        g.save(); g.globalCompositeOperation = "difference"; g.globalAlpha = 0.25 + k * 0.4;
        g.drawImage(img, box.x + rand(4, 10) * (1 + k * 3), box.y + rand(-3, 3), box.w, box.h); g.restore();
        if (Math.random() < 0.12) { g.save(); g.globalAlpha = 0.6; g.drawImage(cv, 0, 0, cv.width, cv.height, 0, rand(-40, 40), box.W, box.H); g.restore(); }
        if (k > 0.55) layer.classList.add("phosphor");
        if (k < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    }));
    // 2. It switches off like an old TV: a line, a dot, black.
    const black = document.createElement("div"); black.className = "ge-afk-black"; document.body.append(black);
    offSound();
    layer.classList.add("off");
    await until(sleep(480));
    const dot = document.createElement("div"); dot.className = "ge-afk-dot"; document.body.append(dot);
    await until(sleep(450));
    layer.remove();
    await until(sleep(250));
    // 3. Vector switches back on: a bright line opens into the screen and a scanline rolls down.
    black.remove();
    const top = document.createElement("div"), bottom = document.createElement("div"), line = document.createElement("div"), roll = document.createElement("div");
    top.className = "ge-afk-half top"; bottom.className = "ge-afk-half bottom"; line.className = "ge-afk-line"; roll.className = "ge-afk-roll";
    document.body.append(roll, top, bottom, line);
    onSound();
    await until(sleep(1400));
    for (const n of [top, bottom, line, roll, dot]) n.remove();
    return true;
  } finally {
    showing = false;
    if (onResize) removeEventListener("resize", onResize);
    document.querySelectorAll(".ge-afk, .ge-afk-black, .ge-afk-dot, .ge-afk-half, .ge-afk-line, .ge-afk-roll").forEach((n) => n.remove());
  }
}
