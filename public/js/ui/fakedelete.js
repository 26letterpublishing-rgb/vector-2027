// Hallucination #77 (Jason, 2026-12-21; approved on fakedelete-preview.html): closing the settings menu asks "Are you sure
// you want to delete your character permanently?" Yes and No do the same: "Now permanently deleting your character
// forever", a slow bar and a trash can. Then TAP TO CONNECT, the loading line, the title screen, a glitch, and the app is back.
// Nothing real is touched: it's one layer over the app.
//   await fakeDelete({ drop, calm })   drop(): true ends it at once (a fight started); calm: No flashing is on
import { sound } from "./sound.js";
import { startAmbience, typeScreen, logoCanvas, statusHTML, formSignature, showSignature, resetSignature, swell, chooseTick, gib } from "./terminal.js";
import { setGlitchExtra } from "./deathscene.js";

export const FAKE_DELETE = {
  barMs: 14000,      // the bar, stalls included
  loadMs: 6000,      // "Loading Network...", like the real one (menu.js startIntro)
  titleMs: 7000,     // the title screen before it glitches (a tap on it glitches at once)
  glitchMs: 1900,
  idleMs: 60000,     // a screen nobody answers moves on by itself
};
const rand = (a, b) => a + Math.random() * (b - a);
const tone = (...a) => { try { sound.uiTone?.(...a); } catch { /* no sound */ } };

const CSS = `
.fd-layer { position: fixed; inset: 0; z-index: 2200; overflow: hidden; touch-action: manipulation; user-select: none; -webkit-user-select: none;
  --t-bg: #020a05; --t-green: #4ade80; --t-bright: #b6ffcf; --t-dim: #0f3d22; --t-muted: #2c7a4a; }
.fd-layer.solid { background: #020604; }
.fd-layer .modal-layer { z-index: 1; }
.fd-del { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 22px; padding: 24px; text-align: center;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; animation: fd-in .5s ease-out both; }
@keyframes fd-in { from { opacity: 0; } }
.fd-del h2 { margin: 0; max-width: 17em; font-size: 21px; line-height: 1.4; font-weight: 600; color: #c6f7d8; }
.fd-bar { position: relative; width: min(76vw, 340px); height: 24px; border: 2px solid #4ade80; border-radius: 7px; padding: 3px; box-sizing: border-box; box-shadow: 0 0 22px rgba(74, 222, 128, .22); }
.fd-bar i { display: block; height: 100%; width: 0; border-radius: 2px; background: repeating-linear-gradient(90deg, #4ade80 0 9px, #2fae62 9px 11px); }
.fd-pct { font-size: 15px; color: #7fb895; font-variant-numeric: tabular-nums; }
.fd-can { width: 104px; height: 118px; margin-top: 44px; overflow: visible; }
.fd-can .lid { transform-box: fill-box; transform-origin: 100% 100%; transform: rotate(38deg); transition: transform .16s ease-in; }
.fd-can.shut .lid { transform: none; }
.fd-can.gulp { animation: fd-gulp .2s ease-out; }
@keyframes fd-gulp { 40% { transform: scale(1.05, .95); } }
.fd-bit { position: absolute; left: 0; top: 0; width: 7px; height: 7px; background: #4ade80; pointer-events: none; }
.fd-term { position: absolute; inset: 0; background: var(--t-bg); color: var(--t-green); font-family: "Press Start 2P", ui-monospace, Menlo, monospace; }
.fd-term .ch { visibility: hidden; }
.fd-term .ch.on { visibility: visible; }
.fd-term .ch.cur { visibility: visible; color: transparent !important; background: currentColor; animation: termBlink 1s steps(1) infinite; }
.fd-term .term-intro { position: absolute; }
.fd-glyph { position: absolute; color: #2b9958; text-shadow: 0 0 8px rgba(74, 222, 128, .35); animation: termGlyph .4s ease-out both; pointer-events: none; }
.fd-term .fd-title { box-sizing: border-box; display: grid; justify-items: center; gap: 14px; width: min(100%, 592px); margin: 0 auto; padding: 12svh 16px 40px; text-align: center; }
.fd-layer .fd-term .term-sig:not([hidden]) { display: grid; position: absolute; }
.fd-white { position: absolute; inset: 0; pointer-events: none; z-index: 3; animation: termFlash 1.4s ease-in both; }
.fd-white.calm { animation: none; }
`;
// A pixel trash can (green on black, like the terminal)
const CAN = `<svg class="fd-can" viewBox="0 0 16 18" shape-rendering="crispEdges" role="img" aria-label="Trash can">
  <g class="lid" fill="#4ade80"><rect x="6" y="0" width="4" height="1"/><rect x="5" y="1" width="1" height="1"/><rect x="10" y="1" width="1" height="1"/><rect x="1" y="2" width="14" height="2"/></g>
  <path fill="#0b2a17" d="M2 5h12v12H2z"/><path fill="#4ade80" d="M2 5h12v1H2zM2 5h1v12H2zM13 5h1v12h-1zM3 17h10v1H3zM5 7h1v9H5zM7.5 7h1v9h-1zM10 7h1v9h-1z"/></svg>`;

let on = false;
export const fakeDeleteOn = () => on;

export async function fakeDelete({ drop = () => false, calm = false } = {}) {
  if (on) return false;
  on = true;
  if (!document.getElementById("fdStyle")) { const s = document.createElement("style"); s.id = "fdStyle"; s.textContent = CSS; document.head.append(s); }
  const layer = document.createElement("div"); layer.className = "fd-layer";
  document.body.append(layer);
  let over = false, stopped = null;
  const ended = new Promise((r) => { stopped = r; });
  const END = Symbol("end");
  const watch = setInterval(() => { if (drop()) { over = true; stopped(END); } }, 150);
  // Every wait stops the moment it's dropped.
  const until = async (p) => { if ((await Promise.race([p, ended])) === END || over) throw END; };
  const wait = (ms) => until(new Promise((r) => setTimeout(r, ms)));
  const tapOn = (el, ms = FAKE_DELETE.idleMs, only = "") => until(new Promise((r) => { el.addEventListener("click", (e) => { if (!only || e.target.closest(only)) r(); }); setTimeout(r, ms); }));
  try {
    await ask(layer, tapOn);
    await deleting(layer, wait, () => over);
    await connect(layer, tapOn, wait, until, calm);
    return true;
  } catch (e) {
    if (e !== END) throw e;
    return false;
  } finally {
    clearInterval(watch);
    setGlitchExtra(0);
    document.body.classList.add("hush"); // the terminal's hum stops at once
    document.body.classList.remove("hum");
    setTimeout(() => document.body.classList.remove("hush"), 60);
    resetSignature();
    layer.remove();
    on = false;
  }
}

// ---- 1. The question: the app's own popup. Only its two buttons answer it, and both do the same. ----
async function ask(layer, tapOn) {
  layer.innerHTML = `<div class="modal-layer"><div class="confirm-card pop-in" style="--attr:#4ade80" role="dialog" aria-label="Delete your character">
    <h2>Are you sure you want to delete your character permanently?</h2>
    <div class="confirm-actions"><button class="menu-btn" type="button">Yes</button><button class="menu-btn" type="button">No</button></div></div></div>`;
  tone(620, 0.12, 0.05, "triangle", 440);
  await tapOn(layer, undefined, "button");
  tone(1046, 0.06, 0.04, "sine");
}

// ---- 2. The bar and the trash can ----
// How full it is at each share of the time: it rushes, stalls and hangs at 99%.
const STEPS = [[0, 0], [0.08, 6], [0.2, 11], [0.3, 34], [0.4, 38], [0.52, 41], [0.6, 63], [0.72, 78], [0.78, 91], [0.84, 99], [0.97, 99], [1, 100]];
function filled(k) {
  const i = Math.max(1, STEPS.findIndex(([at]) => at >= k)), [a, x] = STEPS[i - 1], [b, y] = STEPS[i];
  return x + ((y - x) * (k - a)) / (b - a);
}
async function deleting(layer, wait, over) {
  layer.classList.add("solid");
  layer.innerHTML = `<div class="fd-del"><h2>Now permanently deleting your character forever</h2>
    <div class="fd-bar" role="progressbar" aria-label="Deleting"><i></i></div><div class="fd-pct">0%</div>${CAN}</div>`;
  const box = layer.querySelector(".fd-del"), bar = layer.querySelector(".fd-bar"), fill = bar.querySelector("i"), pct = layer.querySelector(".fd-pct"), can = layer.querySelector(".fd-can");
  await wait(900);
  const t0 = performance.now();
  let shown = 0, lastBit = 0;
  // Bits of the bar drop into the can.
  const bit = () => {
    const f = fill.getBoundingClientRect(), c = can.getBoundingClientRect(), b = document.createElement("div"); b.className = "fd-bit";
    const x = f.right - 6, y = f.bottom, tx = c.left + c.width * rand(0.3, 0.65), ty = c.top + c.height * 0.36;
    box.append(b);
    b.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: `translate(${(x + tx) / 2}px, ${y - 18}px) rotate(120deg)`, offset: 0.35, easing: "ease-in" }, { transform: `translate(${tx}px, ${ty}px) rotate(300deg) scale(.7)` }], { duration: 620 })
      .onfinish = () => { b.remove(); if (over() || !can.isConnected) return; can.classList.remove("gulp"); void can.getBoundingClientRect(); can.classList.add("gulp"); tone(rand(150, 210), 0.05, 0.05, "square", 90); };
  };
  for (;;) {
    const now = performance.now(), k = Math.min(1, (now - t0) / FAKE_DELETE.barMs), full = filled(k), whole = Math.floor(full);
    fill.style.width = `${full}%`;
    if (whole !== shown) { shown = whole; pct.textContent = `${whole}%`; tone(260 + whole * 5, 0.03, 0.02, "square"); if (now - lastBit > 130) { lastBit = now; bit(); } }
    if (k >= 1) break;
    await wait(33);
  }
  await wait(700);
  can.classList.add("shut");
  await wait(150);
  tone(120, 0.16, 0.12, "square", 60); tone(900, 0.05, 0.04, "triangle", 400);
  await wait(1100);
}

// ---- 3. The app starts over: TAP TO CONNECT, loading, the flash, the title screen (menu.js), and the glitch back ----
async function connect(layer, tapOn, wait, until, calm) {
  layer.innerHTML = `<div class="fd-term"><div class="fd-main"><div class="term-intro"><button class="term-tap" type="button">TAP TO CONNECT<span class="term-cursor"></span></button></div></div></div>`;
  const term = layer.querySelector(".fd-term"), main = layer.querySelector(".fd-main");
  const stray = setInterval(() => { // the glyphs that flash up behind it
    if (!term.isConnected) { clearInterval(stray); return; }
    if (Math.random() > 0.25) return;
    const s = document.createElement("span"); s.className = "fd-glyph"; s.textContent = gib();
    s.style.cssText = `left:${rand(2, 94)}%;top:${rand(2, 94)}%;font-size:${rand(10, 23)}px`;
    term.prepend(s); setTimeout(() => s.remove(), 400);
  }, 250);
  await tapOn(layer);
  sound.unlock?.();
  chooseTick();
  document.body.classList.add("hum"); startAmbience();
  const t0 = performance.now();
  main.innerHTML = `<div class="term-intro"><div class="term-loading"><span>Loading Network...</span><span class="term-cursor"></span></div></div>`;
  await until(typeScreen(main));
  await wait(Math.max(0, FAKE_DELETE.loadMs - (performance.now() - t0) - 700));
  const flash = document.createElement("div"); flash.className = "fd-white";
  if (calm) flash.classList.add("calm"); else layer.append(flash);
  swell();
  await wait(800);
  main.innerHTML = `<section class="fd-title"><div class="logo-slot"></div>${statusHTML("title", 3)}
    <nav class="term-opts"><button class="term-opt" type="button">&gt; HOST A GAME</button><button class="term-opt" type="button">&gt; JOIN A GAME</button></nav></section>`;
  main.querySelector(".logo-slot").replaceWith(logoCanvas(null, { pixel: true, late: [3500, 6500] }));
  typeScreen(main);
  formSignature(); showSignature(true);
  const sig = document.body.querySelector(":scope > .term-sig"); if (sig) term.append(sig);
  setTimeout(() => flash.remove(), 700);
  await wait(900);
  await tapOn(layer, FAKE_DELETE.titleMs - 900);
  // It breaks up; the app shows through for moments, then it's back.
  const g0 = performance.now();
  for (;;) {
    const k = (performance.now() - g0) / FAKE_DELETE.glitchMs;
    if (k >= 1) break;
    setGlitchExtra(0.35 + 0.65 * Math.min(1, k * 1.6));
    layer.style.opacity = !calm && k > 0.45 && Math.random() < k * 0.6 ? "0" : "1";
    tone(rand(90, 1500), rand(0.03, 0.09), 0.04, Math.random() < 0.5 ? "square" : "sawtooth", rand(60, 900));
    await wait(90);
  }
  layer.style.display = "none";
  for (const l of [0.7, 0.4, 0.2]) { setGlitchExtra(l); await wait(130); }
}
