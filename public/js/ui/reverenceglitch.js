// The Reverence glitch (Ghost Eyes hallucination idea, Jason 2026-12-16): "the next time you spend reverence (and have
// room) the game glitches and gives you 1 reverence instead. This change is real."
// This file is only the look, on the sheet's Reverence card: *the count and slots scramble and tear for about 1.4 s
// (digit noise, a sideways split in cyan and magenta, slots flickering), with a short 8-bit stutter sound, then they
// settle on the new count with the new slot flashing in. No red (reserved for game-wide pauses).
import { sound } from "./sound.js";

const STYLE = `
.rg-glitch{position:relative;animation:rg-jit .09s steps(2) infinite}
.rg-glitch .reverence-heading strong{color:#f0abfc;text-shadow:-3px 0 #22d3ee,3px 0 #e879f9}
.rg-glitch .reverence-slot{animation:rg-slot .12s steps(2) infinite}
.rg-glitch .reverence-slot:nth-child(3n){animation-duration:.17s}
.rg-glitch .reverence-slot:nth-child(4n+1){animation-duration:.08s}
.rg-tear{position:absolute;left:0;right:0;pointer-events:none;mix-blend-mode:screen;background:linear-gradient(90deg,rgba(34,211,238,.5),rgba(232,121,249,.5));height:6px}
.reverence-slot.rg-new{animation:rg-new 1s ease-out 2}
@keyframes rg-jit{0%{transform:translate(0,0)}50%{transform:translate(-3px,1px) skewX(-6deg)}100%{transform:translate(2px,-1px)}}
@keyframes rg-slot{0%{background:#59616d;border-color:#d7e1e7}50%{background:rgba(255,255,255,.04);border-color:#e879f9}100%{background:#22d3ee;border-color:#aab6c0}}
@keyframes rg-new{0%{box-shadow:0 0 0 #2bd8ff;background:#2bd8ff}100%{box-shadow:0 0 12px rgba(43,216,255,.3);background:#59616d}}
@media (prefers-reduced-motion: reduce){.rg-glitch,.rg-glitch .reverence-slot{animation:none}}`;
let styled = false;

function stutter() {
  try {
    sound.unlock?.();
    const a = sound.ctx; if (!a || !sound.fx) return;
    const t = a.currentTime;
    for (let i = 0; i < 14; i++) {
      const o = a.createOscillator(), g = a.createGain(), at = t + i * 0.07 + Math.random() * 0.03;
      o.type = "square"; o.frequency.setValueAtTime(200 + Math.random() * 1600, at);
      g.gain.setValueAtTime(0.08, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
      o.connect(g).connect(sound.fx); o.start(at); o.stop(at + 0.06);
    }
  } catch { /* no sound */ }
}

// The glitch wherever the player is (#68): on the Reverence card if one is on screen; otherwise *a copy of the card
// drops in at the top of the screen for the glitch and then goes. before/after: the real counts.
const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && el.offsetParent !== null; };
export async function showReverenceGlitch({ before, after }) {
  before = Math.max(0, Math.floor(Number(before) || 0)); after = Math.max(0, Math.floor(Number(after) || 0));
  const fill = (card, n) => {
    const num = card.querySelector(".reverence-heading strong"); if (num) num.textContent = String(n);
    card.querySelectorAll(".reverence-slot").forEach((s, i) => s.classList.toggle("filled", i < n));
    card.setAttribute("aria-label", `Reverence ${n}`);
  };
  const shown = [...document.querySelectorAll(".reverence-card")].find(onScreen);
  if (shown) { fill(shown, before); return reverenceGlitch(shown, { before, after, draw: (n) => fill(shown, n) }); }
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:50%;top:max(12px,env(safe-area-inset-top));transform:translateX(-50%);width:min(92vw,380px);z-index:2150;pointer-events:none;transition:opacity .4s";
  box.innerHTML = `<div class="reverence-card" role="status"><div class="reverence-heading"><span>Reverence</span><strong></strong></div>
    <div class="reverence-meter" aria-hidden="true">${'<span class="reverence-slot"></span>'.repeat(10)}</div></div>`;
  document.body.append(box);
  const card = box.firstElementChild;
  fill(card, before);
  await reverenceGlitch(card, { before, after, draw: (n) => fill(card, n) });
  await new Promise((r) => setTimeout(r, 1600));
  box.style.opacity = "0";
  setTimeout(() => box.remove(), 450);
}

// card: the .reverence-card element. before/after: the count before and after (after = before + 1).
// draw(n): redraws the card with count n (the sheet's own drawing), so the glitch ends on the real card.
export async function reverenceGlitch(card, { before, after, draw }) {
  if (!card?.isConnected) { draw?.(after); return; }
  if (!styled) { const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s); styled = true; }
  stutter();
  card.classList.add("rg-glitch");
  const num = card.querySelector(".reverence-heading strong");
  const tears = [];
  const t0 = performance.now();
  await new Promise((done) => {
    const step = () => {
      const k = (performance.now() - t0) / 1400;
      if (num) num.textContent = Math.random() < 0.5 ? String(Math.floor(Math.random() * 10)) : [before, after, "#", "?", "%"][Math.floor(Math.random() * 5)];
      tears.forEach((t) => t.remove()); tears.length = 0;
      for (let i = 0; i < 2; i++) {
        const t = document.createElement("div"); t.className = "rg-tear";
        t.style.top = `${Math.random() * 90}%`; t.style.transform = `translateX(${(Math.random() - 0.5) * 30}px)`;
        card.append(t); tears.push(t);
      }
      if (k < 1) setTimeout(step, 60); else done();
    };
    step();
  });
  tears.forEach((t) => t.remove());
  card.classList.remove("rg-glitch");
  draw?.(after);
  const slots = card.isConnected ? card.querySelectorAll(".reverence-slot") : document.querySelectorAll(".reverence-card .reverence-slot");
  slots[after - 1]?.classList.add("rg-new");
}
