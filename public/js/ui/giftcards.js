// Livelier GM awards (Jason, 2026-12-16): "when players get a new personal Milestone or the GM gives them
// reverence or Karma, the popup should be a bit more entertaining" ("Nothing like the Network popup").
// The game's own celebration look (dark card, mono type, rays), one card per award:
//  - Karma: a spinning ◆, gems raining, the amount counting up with rising coin pings, the new total.
//  - Reverence: cyan, the 10 slots; the new ones fill one at a time, a bell for each.
//  - A personal Milestone: a spotlight, a trophy drops in, A PERSONAL MILESTONE stamps down, a drum roll and a
//    fanfare; "Open it" leads on to the usual MILESTONE COMPLETE cards.
// The rest (XP, Yomi, Heal, Restore, Revive, Item, Award) are further down. Each has its own sound.
// Preview: gm-awards-preview.html. ui/playerui.js shows them (showGmGift) for the GM's "gift" messages;
// fight/cards.js plays A PERSONAL MILESTONE before the Milestone cards of one the GM gave this player alone.
import { sound } from "./sound.js";

const GOLD = "#ffcf42", GEM = "#3fd68a", CYAN = "#2bd8ff";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const CSS = `
.gfx { position: fixed; inset: 0; z-index: 2200; display: grid; place-items: center; padding: 18px; background: rgba(2, 6, 4, .78);
  font: 13px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, "Cascadia Mono", monospace; color: #e4efe6; animation: gfxFade .25s ease-out both; overflow: hidden; }
.gfx.closing { animation: gfxFade .18s ease-in reverse both; }
@keyframes gfxFade { from { opacity: 0; } }
.gfx-rays { position: absolute; left: 50%; top: 40%; width: 1000px; height: 1000px; margin: -500px 0 0 -500px; pointer-events: none;
  background: repeating-conic-gradient(color-mix(in srgb, var(--c) 24%, transparent) 0 8deg, transparent 8deg 20deg);
  -webkit-mask-image: radial-gradient(circle, #000 0 16%, transparent 52%); mask-image: radial-gradient(circle, #000 0 16%, transparent 52%);
  animation: gfxSpin 16s linear infinite; }
@keyframes gfxSpin { to { transform: rotate(360deg); } }
.gfx-card { position: relative; width: min(100%, 360px); padding: 22px 20px 18px; border-radius: 18px; background: #070b09; text-align: center;
  border: 2px solid var(--c); box-shadow: 0 0 44px color-mix(in srgb, var(--c) 32%, transparent); overflow: hidden;
  animation: gfxPop .5s cubic-bezier(.2, 1.6, .4, 1) both; display: flex; flex-direction: column; align-items: center; gap: 10px; }
@keyframes gfxPop { from { transform: scale(.6) rotate(-4deg); opacity: 0; } }
.gfx-kick { color: var(--c); font-size: 10.5px; letter-spacing: .22em; text-transform: uppercase; }
.gfx-big { font-size: 40px; font-weight: 800; line-height: 1; color: color-mix(in srgb, var(--c) 55%, #fff); text-shadow: 0 0 18px color-mix(in srgb, var(--c) 60%, transparent);
  font-variant-numeric: tabular-nums; }
.gfx-big.bump { animation: gfxBump .35s cubic-bezier(.2, 1.8, .4, 1); }
@keyframes gfxBump { 40% { transform: scale(1.25); } }
.gfx-word { font-size: 13px; letter-spacing: .4em; color: var(--c); margin-top: -4px; }
.gfx-note { color: #c9d6cd; font-size: 12.5px; margin: 0; }
.gfx-total { color: #9bb0a2; font-size: 12px; opacity: 0; transition: opacity .4s; }
.gfx-total.on { opacity: 1; }
.gfx-total b { color: #e4efe6; }
.gfx-ok { margin-top: 6px; width: 100%; padding: 12px; border-radius: 12px; border: 1px solid var(--c); background: color-mix(in srgb, var(--c) 16%, #06100a);
  color: #fff; font: 700 15px ui-monospace, Consolas, monospace; letter-spacing: .06em; cursor: pointer; opacity: 0; transition: opacity .35s; }
.gfx-ok.on { opacity: 1; }
/* Karma: a spinning gem and gems falling through the card */
.gfx-gem { width: 74px; height: 74px; animation: gfxGemIn .6s cubic-bezier(.2, 1.6, .4, 1) .1s both, gfxGemSpin 2.4s ease-in-out .7s infinite;
  filter: drop-shadow(0 0 14px ${GEM}); }
@keyframes gfxGemIn { from { transform: translateY(-80px) scale(.3); opacity: 0; } }
@keyframes gfxGemSpin { 0% { transform: rotateY(0); } 50% { transform: rotateY(180deg) scale(1.08); } 100% { transform: rotateY(360deg); } }
.gfx-rain { position: absolute; inset: 0; pointer-events: none; }
.gfx-rain i { position: absolute; top: -20px; left: var(--x); color: var(--k, ${GEM}); font-style: normal; font-size: var(--s, 14px);
  text-shadow: 0 0 6px currentColor; animation: gfxFall var(--t, 1.6s) cubic-bezier(.5, 0, .9, .6) var(--d, 0s) both; }
@keyframes gfxFall { from { transform: translateY(0) rotate(0); opacity: 1; } 85% { opacity: 1; } to { transform: translateY(460px) rotate(var(--r, 180deg)); opacity: 0; } }
/* Reverence: the slots */
.gfx-slots { display: grid; grid-template-columns: repeat(10, 18px); gap: 6px; margin: 4px 0; }
.gfx-slot { width: 18px; height: 42px; border: 2px solid #aab6c0; background: rgba(255, 255, 255, .04); box-shadow: inset 0 0 7px rgba(0, 0, 0, .65); }
.gfx-slot.had { background: #59616d; border-color: #d7e1e7; }
.gfx-slot.new { background: #59616d; border-color: #fff; box-shadow: inset 0 2px 4px rgba(255, 255, 255, .22), 0 0 16px ${CYAN};
  animation: gfxSlot .5s cubic-bezier(.2, 1.7, .4, 1) both; }
@keyframes gfxSlot { 0% { transform: scaleY(.4); background: #fff; box-shadow: 0 0 30px #fff; } }
.gfx-halo { width: 70px; height: 70px; border-radius: 50%; border: 3px solid ${CYAN}; box-shadow: 0 0 24px ${CYAN}, inset 0 0 18px ${CYAN};
  animation: gfxHalo 2.2s ease-in-out infinite, gfxGemIn .6s cubic-bezier(.2, 1.6, .4, 1) both; display: grid; place-items: center; color: #fff; font-size: 30px; }
@keyframes gfxHalo { 50% { box-shadow: 0 0 40px ${CYAN}, inset 0 0 26px ${CYAN}; transform: translateY(-4px); } }
/* A personal Milestone: spotlight, trophy, stamp */
.gfx.ms { background: rgba(0, 0, 0, .9); }
.gfx-spot { position: absolute; left: 50%; top: -10%; width: 520px; height: 120%; margin-left: -260px; pointer-events: none;
  background: linear-gradient(180deg, rgba(255, 236, 170, .38), rgba(255, 236, 170, .05) 70%, transparent);
  clip-path: polygon(44% 0, 56% 0, 100% 100%, 0 100%); animation: gfxSpot 1.1s ease-out both; transform-origin: 50% 0; }
@keyframes gfxSpot { 0% { opacity: 0; transform: rotate(-24deg); } 45% { opacity: 1; transform: rotate(14deg); } 75% { transform: rotate(-5deg); } 100% { transform: none; } }
.gfx-trophy { width: 96px; height: 96px; filter: drop-shadow(0 0 18px ${GOLD}); animation: gfxDrop .8s cubic-bezier(.3, 1.5, .5, 1) 1s both; }
@keyframes gfxDrop { from { transform: translateY(-300px) rotate(-20deg); opacity: 0; } 60% { transform: translateY(8px) rotate(4deg); opacity: 1; } }
.gfx-stamp { font-size: 26px; font-weight: 900; letter-spacing: .08em; color: ${GOLD}; text-shadow: 0 0 16px rgba(255, 207, 66, .7);
  border: 3px solid ${GOLD}; padding: 6px 12px; border-radius: 8px; transform: rotate(-4deg); animation: gfxStamp .45s cubic-bezier(.2, 1.4, .4, 1) 1.75s both; }
@keyframes gfxStamp { from { transform: scale(3) rotate(-14deg); opacity: 0; } }
.gfx-ms-sub { opacity: 0; animation: gfxFadeUp .4s ease-out 2.2s forwards; color: #e4efe6; font-size: 13px; }
@keyframes gfxFadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.gfx-confetti { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.gfx-confetti i { position: absolute; top: -12px; left: var(--x); width: var(--w); height: calc(var(--w) * .45); background: var(--k);
  animation: gfxFall var(--t) linear var(--d) both; }
/* XP: a bar that fills, with a sweep of light */
.gfx-bar { position: relative; width: 100%; height: 16px; border-radius: 999px; background: #0f1a14; border: 1px solid #24392f; overflow: hidden; }
.gfx-bar b { position: absolute; inset: 0 auto 0 0; width: 0; background: linear-gradient(90deg, color-mix(in srgb, var(--fill, var(--c)) 60%, #000), var(--fill, var(--c)));
  box-shadow: 0 0 12px var(--fill, var(--c)); transition: width var(--ms, 1s) cubic-bezier(.3, .8, .3, 1); }
.gfx-bar b::after { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,.55) 50%, transparent 70%);
  animation: gfxSheen 1.2s linear infinite; }
@keyframes gfxSheen { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
.gfx-bar-label { width: 100%; display: flex; justify-content: space-between; font-size: 11px; color: #9bb0a2; letter-spacing: .12em; text-transform: uppercase; }
.gfx-star { font-size: 54px; line-height: 1; color: var(--c); text-shadow: 0 0 20px var(--c); animation: gfxGemIn .6s cubic-bezier(.2, 1.6, .4, 1) both, gfxTwinkle 1.4s ease-in-out .6s infinite; }
@keyframes gfxTwinkle { 50% { transform: scale(1.15) rotate(18deg); } }
/* Yomi: Black Market green, the number decodes out of noise */
.gfx.yomi .gfx-card { background: #020d05; font-family: "VT323", "Courier New", monospace; }
.gfx.yomi .gfx-big { font-family: "VT323", "Courier New", monospace; font-size: 56px; letter-spacing: .04em; }
.gfx-code { position: absolute; inset: 0; pointer-events: none; opacity: .28; color: var(--c); font: 12px/1.1 "VT323", "Courier New", monospace;
  white-space: pre; overflow: hidden; word-break: break-all; animation: gfxScroll 6s linear infinite; }
@keyframes gfxScroll { to { transform: translateY(-50%); } }
.gfx-skull { font-size: 40px; color: var(--c); text-shadow: 0 0 12px var(--c); }
/* Heal / Restore / Revive */
.gfx-plus { position: absolute; bottom: 30%; left: var(--x); color: #4ade80; font-weight: 900; font-size: var(--s); pointer-events: none;
  animation: gfxRise var(--t) ease-out var(--d) both; text-shadow: 0 0 8px #4ade80; }
@keyframes gfxRise { from { opacity: 0; transform: translateY(20px); } 20% { opacity: 1; } to { opacity: 0; transform: translateY(-160px); } }
.gfx-ekg { width: 100%; height: 60px; }
.gfx-ekg path { fill: none; stroke: #4ade80; stroke-width: 2.5; filter: drop-shadow(0 0 4px #4ade80); stroke-dasharray: 600; stroke-dashoffset: 600; animation: gfxEkg 2.2s linear .2s forwards; }
@keyframes gfxEkg { to { stroke-dashoffset: 0; } }
/* Item: a present that shakes and pops open */
.gfx-box { position: relative; width: 90px; height: 84px; margin-top: 10px; }
.gfx-box .lid { position: absolute; left: -6px; right: -6px; top: 0; height: 22px; background: var(--c); border-radius: 4px; transform-origin: 0 100%;
  box-shadow: inset 0 -3px 0 rgba(0,0,0,.25); }
.gfx-box .base { position: absolute; left: 0; right: 0; top: 22px; bottom: 0; background: color-mix(in srgb, var(--c) 70%, #000); border-radius: 0 0 6px 6px; }
.gfx-box .rib { position: absolute; left: 50%; width: 12px; margin-left: -6px; top: 0; bottom: 0; background: #fff3; }
.gfx-box.shake { animation: gfxShake .5s ease-in-out 3; }
@keyframes gfxShake { 25% { transform: rotate(-8deg); } 75% { transform: rotate(8deg); } }
.gfx-box.open .lid { animation: gfxLid .5s cubic-bezier(.2, 1.4, .4, 1) forwards; }
@keyframes gfxLid { to { transform: translate(-30px, -40px) rotate(-50deg); opacity: .8; } }
.gfx-item { font-size: 22px; font-weight: 800; color: #fff; text-shadow: 0 0 14px var(--c); opacity: 0; transform: translateY(30px) scale(.6); }
.gfx-item.on { animation: gfxItemUp .6s cubic-bezier(.2, 1.6, .4, 1) forwards; }
@keyframes gfxItemUp { to { opacity: 1; transform: none; } }
/* Award: a medal swinging in on its ribbon */
.gfx-medal { width: 90px; height: 120px; transform-origin: 50% 0; animation: gfxSwing 1.8s cubic-bezier(.3, 1.2, .5, 1) both; filter: drop-shadow(0 0 14px var(--c)); }
@keyframes gfxSwing { 0% { transform: translateY(-200px) rotate(0); } 30% { transform: translateY(0) rotate(22deg); } 55% { transform: rotate(-12deg); } 75% { transform: rotate(6deg); } 100% { transform: none; } }
.gfx-award-name { font-size: 20px; font-weight: 800; color: color-mix(in srgb, var(--c) 50%, #fff); letter-spacing: .04em; }
.gfx.soft *, .gfx.soft .gfx-rays { animation-duration: 0s !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; }
.gfx.soft .gfx-rain, .gfx.soft .gfx-confetti { display: none; }
`;
let styled = false;
function addStyle() {
  if (styled) return;
  styled = true;
  const s = document.createElement("style");
  s.textContent = CSS;
  document.head.append(s);
}
const noFlashSetting = () => { try { return localStorage.getItem("vector.noFlash") === "1"; } catch { return false; } };
const isSoft = () => noFlashSetting() || Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

// ---- sound (through the app's Effects bus) ----
function out(volume = 1) {
  sound.unlock?.();
  const a = sound.ctx;
  if (!a || !sound.fx) return null;
  const g = a.createGain(); g.gain.value = volume;
  g.connect(sound.fx);
  return { a, g };
}
function tone(o, f, at, dur, gain, type = "square", toF = null) {
  if (!o) return;
  const { a, g: bus } = o;
  const t = a.currentTime + at;
  const osc = a.createOscillator(), g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t);
  if (toF) osc.frequency.exponentialRampToValueAtTime(toF, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(bus);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}
function noise(o, at, dur, gain, freq = 6000) {
  if (!o) return;
  const { a, g: bus } = o;
  const len = Math.ceil(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = a.createBufferSource(); src.buffer = buf;
  const hp = a.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = freq;
  const g = a.createGain(); g.gain.value = gain;
  src.connect(hp).connect(g).connect(bus);
  src.start(a.currentTime + at);
}
const coin = (o, i) => { tone(o, 1318.5 * 2 ** (i / 24), 0, 0.07, 0.05, "square"); tone(o, 1975.5 * 2 ** (i / 24), 0.045, 0.12, 0.04, "square"); };
const chaChing = (o) => { tone(o, 1567.98, 0, 0.08, 0.06, "square"); tone(o, 2093, 0.08, 0.45, 0.06, "square"); tone(o, 2093, 0.08, 0.6, 0.04, "sine"); noise(o, 0.08, 0.35, 0.12, 7000); };
const bell = (o, i) => { const f = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.3, 2637, 3136, 3520][Math.min(9, i)]; tone(o, f, 0, 0.9, 0.05, "sine"); tone(o, f * 2.01, 0, 0.5, 0.015, "sine"); tone(o, f, 0, 0.12, 0.025, "triangle"); };
function drumRollFanfare(o) {
  for (let i = 0; i < 22; i++) { tone(o, 110, i * 0.075, 0.06, 0.09, "triangle", 70); noise(o, i * 0.075, 0.05, 0.05, 2500); }
  const hit = 22 * 0.075;
  tone(o, 65.4, hit, 0.5, 0.2, "triangle", 40); noise(o, hit, 0.9, 0.18, 5000); // the crash
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(o, f, hit + 0.12 + i * 0.1, 0.22, 0.06, "square"));
  for (const f of [523.25, 659.25, 783.99, 1046.5]) tone(o, f, hit + 0.55, 0.9, 0.04, "square");
}

let hostNow = null; // the stream overlay's card box, while its card is being made
function open({ color, html, extra = "", cls = "" }) {
  addStyle();
  const soft = isSoft();
  const el = document.createElement("div");
  el.className = `gfx ${cls}${soft ? " soft" : ""}`;
  el.style.setProperty("--c", color);
  el.innerHTML = `${extra}<div class="gfx-card" role="dialog">${html}</div>`;
  (hostNow || document.body).append(el);
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, soft ? Math.min(ms, 50) : ms));
  let done;
  const closed = new Promise((r) => { done = r; });
  const ok = el.querySelector(".gfx-ok");
  ok.addEventListener("click", () => { timers.forEach(clearTimeout); el.classList.add("closing"); setTimeout(() => { el.remove(); done(); }, 180); });
  return { el, later, soft, ok, closed };
}
const rainHTML = (n, chars, colors) => `<div class="gfx-rain" aria-hidden="true">${Array.from({ length: n }, (_, i) =>
  `<i style="--x:${(Math.random() * 96).toFixed(1)}%;--d:${(0.3 + Math.random() * 1.4).toFixed(2)}s;--t:${(1.2 + Math.random() * 1).toFixed(2)}s;--r:${Math.round(Math.random() * 540 - 270)}deg;--s:${10 + (Math.random() * 10 | 0)}px;--k:${colors[i % colors.length]}">${chars[i % chars.length]}</i>`).join("")}</div>`;
let giver = "the GM"; // who the card says it's from: the GM, or the Magic 8 Ball
const GEM_SVG = `<svg class="gfx-gem" viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,4 58,24 32,60 6,24" fill="${GEM}"/><polygon points="32,4 44,24 32,60 20,24" fill="#7ff0b8"/><polygon points="6,24 58,24 44,24 32,4 20,24" fill="#c8ffe2" opacity=".65"/><polygon points="20,24 44,24 32,60" fill="#2fb070"/></svg>`;
const TROPHY_SVG = `<svg class="gfx-trophy" viewBox="0 0 64 64" aria-hidden="true"><path d="M18 8h28v14a14 14 0 0 1-28 0z" fill="${GOLD}"/><path d="M18 12H8a10 10 0 0 0 10 12M46 12h10a10 10 0 0 1-10 12" fill="none" stroke="${GOLD}" stroke-width="4"/><rect x="28" y="34" width="8" height="10" fill="#e0a92a"/><rect x="18" y="44" width="28" height="8" rx="2" fill="${GOLD}"/><rect x="14" y="52" width="36" height="6" rx="2" fill="#e0a92a"/><path d="M26 12v10" stroke="#fff6c8" stroke-width="3" stroke-linecap="round" opacity=".7"/></svg>`;

// The GM gave Karma. total: the player's Karma now (optional). note: the GM's words (optional).
export function showKarmaGift({ amount = 1, total = null, note = "", volume = 1 } = {}) {
  const { el, later, soft, ok, closed } = open({
    color: GOLD,
    html: `<div class="gfx-kick">From ${esc(giver)}</div>${GEM_SVG}<div class="gfx-big">+0</div><div class="gfx-word">KARMA</div>
      ${note ? `<p class="gfx-note">${esc(note)}</p>` : ""}${total != null ? `<div class="gfx-total">You now have <b>${esc(total)}</b> Karma</div>` : ""}
      <button type="button" class="gfx-ok">Nice</button>`,
    extra: `<div class="gfx-rays" aria-hidden="true"></div>`,
  });
  if (!soft) el.querySelector(".gfx-card").insertAdjacentHTML("afterbegin", rainHTML(26, ["◆"], [GEM, "#7ff0b8", GOLD, "#fff"]));
  const o = out(volume);
  const big = el.querySelector(".gfx-big");
  const steps = Math.min(amount, 16);
  const countMs = 900;
  for (let i = 1; i <= steps; i++) later(450 + (countMs * i) / steps, () => {
    big.textContent = `+${Math.round((amount * i) / steps)}`;
    if (i < steps) coin(o, i);
  });
  later(450 + countMs, () => { big.classList.add("bump"); chaChing(o); el.querySelector(".gfx-total")?.classList.add("on"); ok.classList.add("on"); });
  return closed;
}

// The GM gave Reverence. total: Reverence now (after); capped: the GM gave more than fit.
export function showReverenceGift({ amount = 1, total = amount, capped = false, note = "", volume = 1 } = {}) {
  const had = Math.max(0, total - amount);
  const slots = Array.from({ length: 10 }, (_, i) => `<span class="gfx-slot ${i < had ? "had" : ""}" data-i="${i}"></span>`).join("");
  const { el, later, ok, closed } = open({
    color: CYAN,
    html: `<div class="gfx-kick">From ${esc(giver)}</div><div class="gfx-halo" aria-hidden="true">✦</div><div class="gfx-big">+${esc(amount)}</div><div class="gfx-word">REVERENCE</div>
      <div class="gfx-slots" aria-label="${esc(total)} of 10 Reverence">${slots}</div>
      <p class="gfx-note">${capped ? `Reverence is capped at 10; you now have ${esc(total)}.` : "Spend 2 to reroll a roll that went badly."}${note ? ` ${esc(note)}` : ""}</p>
      <button type="button" class="gfx-ok">Thank you</button>`,
    extra: `<div class="gfx-rays" aria-hidden="true"></div>`,
  });
  const o = out(volume);
  // a soft choir-like swell under the bells
  for (const f of [261.63, 329.63, 392, 523.25]) { tone(o, f, 0, 1.6 + amount * 0.28, 0.025, "sine"); tone(o, f * 1.006, 0, 1.6 + amount * 0.28, 0.02, "sine"); }
  for (let i = had; i < total; i++) later(650 + (i - had) * 280, () => { el.querySelector(`.gfx-slot[data-i="${i}"]`).classList.add("new"); bell(o, i); });
  later(650 + amount * 280 + 150, () => ok.classList.add("on"));
  return closed;
}

// The GM gave this player a Milestone of their own. Resolves on "Open it" (the usual Milestone cards come next).
export function showPersonalMilestone({ name = "", volume = 1 } = {}) {
  const colors = [GOLD, "#ffffff", "#ffe680", "#4ade80", "#48c8ff", "#ff7ac8"];
  const confetti = `<div class="gfx-confetti" aria-hidden="true">${Array.from({ length: 46 }, (_, i) =>
    `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(2.0 + Math.random() * 0.7).toFixed(2)}s;--t:${(1.6 + Math.random() * 1.3).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--k:${colors[i % colors.length]};--w:${(6 + Math.random() * 6).toFixed(1)}px"></i>`).join("")}</div>`;
  const { el, later, ok, closed } = open({
    color: GOLD,
    cls: "ms",
    html: `<div class="gfx-kick">${name ? esc(name) : "From the GM"}</div>${TROPHY_SVG}<div class="gfx-stamp">A PERSONAL MILESTONE</div>
      <p class="gfx-ms-sub">The GM gave this one to you.</p>
      <button type="button" class="gfx-ok">Open it</button>`,
    extra: `<div class="gfx-spot" aria-hidden="true"></div>${confetti}`,
  });
  el.querySelector(".gfx-card").style.background = "transparent";
  el.querySelector(".gfx-card").style.boxShadow = "none";
  el.querySelector(".gfx-card").style.border = "0";
  drumRollFanfare(out(volume));
  later(2500, () => ok.classList.add("on"));
  return closed;
}

// ---- the other GM gifts (Jason, 2026-12-16: "There's more the GM can give beside those three things"), each
// with its own sound ----
const PURPLE = "#b48cff", YOMI = "#3ce15f", HEAL = "#4ade80", AMBER = "#f5a742", PINK = "#ff7ac8";

// XP: a star, the amount counting up, a bar sweeping full; an 8-bit power-up run.
function powerUp(o) {
  for (let i = 0; i < 14; i++) tone(o, 392 * 2 ** (i / 7), i * 0.045, 0.06, 0.045, "square");
  tone(o, 1567.98, 14 * 0.045, 0.5, 0.05, "square"); tone(o, 2349.3, 14 * 0.045 + 0.06, 0.45, 0.035, "square");
}
export function showXpGift({ amount = 1, note = "", volume = 1 } = {}) {
  const { el, later, ok, closed } = open({
    color: PURPLE,
    html: `<div class="gfx-kick">From ${esc(giver)}</div><div class="gfx-star" aria-hidden="true">★</div><div class="gfx-big">+0</div><div class="gfx-word">XP</div>
      <div class="gfx-bar" style="--ms:900ms"><b></b></div>
      <p class="gfx-note">Spend XP on the Stats tab of your character sheet.${note ? ` ${esc(note)}` : ""}</p>
      <button type="button" class="gfx-ok">Got it</button>`,
    extra: `<div class="gfx-rays" aria-hidden="true"></div>`,
  });
  const o = out(volume);
  const big = el.querySelector(".gfx-big");
  later(300, () => { el.querySelector(".gfx-bar b").style.width = "100%"; powerUp(o); });
  const steps = Math.min(amount, 14);
  for (let i = 1; i <= steps; i++) later(300 + (630 * i) / steps, () => { big.textContent = `+${Math.round((amount * i) / steps)}`; });
  later(1000, () => { big.classList.add("bump"); ok.classList.add("on"); });
  return closed;
}

// Yomi (the Black Market's money): green code scrolling, the number decodes out of noise; modem chirps.
function modem(o) {
  for (let i = 0; i < 16; i++) tone(o, [1200, 2200, 1800, 2400, 980][i % 5] + (i % 3) * 140, i * 0.05, 0.05, 0.035, "square");
  noise(o, 0.85, 0.12, 0.05, 3000);
  tone(o, 659.25, 0.95, 0.12, 0.05, "square"); tone(o, 987.77, 1.05, 0.3, 0.05, "square");
}
export function showYomiGift({ amount = 1, note = "", volume = 1 } = {}) {
  const code = Array.from({ length: 1400 }, () => "01アイウエオカキクケコ$#ﾊﾋﾌ"[Math.random() * 18 | 0]).join("");
  const { el, later, soft, ok, closed } = open({
    color: YOMI,
    cls: "yomi",
    html: `<div class="gfx-code" aria-hidden="true">${code}</div><div class="gfx-kick">From ${esc(giver)}</div><div class="gfx-skull" aria-hidden="true">☠</div>
      <div class="gfx-big">????</div><div class="gfx-word">YOMI</div>
      ${note ? `<p class="gfx-note">${esc(note)}</p>` : ""}<button type="button" class="gfx-ok">Pocket it</button>`,
  });
  const o = out(volume);
  modem(o);
  const big = el.querySelector(".gfx-big"), final = `+${amount}`;
  const junk = "#$%&@?!01ﾊﾋ";
  for (let i = 0; i < 12; i++) later(80 * i, () => {
    big.textContent = [...final].map((ch, j) => (j < (i / 12) * final.length * 1.2 ? ch : junk[Math.random() * junk.length | 0])).join("");
  });
  later(soft ? 0 : 1000, () => { big.textContent = final; big.classList.add("bump"); ok.classList.add("on"); });
  return closed;
}

// Heal (+HP) and Restore (HP and Exertion full): pluses float up, bars fill; a soft rising shimmer.
function shimmer(o, long = false) {
  const notes = long ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093] : [659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((f, i) => { tone(o, f, i * 0.09, 0.7, 0.035, "sine"); tone(o, f * 1.5, i * 0.09 + 0.03, 0.4, 0.012, "sine"); });
  tone(o, 220, 0, notes.length * 0.09 + 0.4, 0.05, "triangle", 440);
}
const plusesHTML = (n) => Array.from({ length: n }, () => `<i class="gfx-plus" style="--x:${(8 + Math.random() * 84).toFixed(1)}%;--d:${(Math.random() * 1.2).toFixed(2)}s;--t:${(1.2 + Math.random() * .8).toFixed(2)}s;--s:${14 + (Math.random() * 14 | 0)}px">+</i>`).join("");
export function showHealGift({ amount = 1, full = false, bars = null, volume = 1 } = {}) {
  const [from, to] = bars || [full ? 0.2 : 0.45, full ? 1 : 0.78];
  const { el, later, soft, ok, closed } = open({
    color: HEAL,
    html: `${isSoft() ? "" : plusesHTML(16)}<div class="gfx-kick">The GM healed you</div><div class="gfx-big">${full ? "FULL" : `+${esc(amount)}`}</div><div class="gfx-word">HP</div>
      <div class="gfx-bar" style="--ms:1100ms"><b style="width:${Math.round(from * 100)}%"></b></div>
      ${full ? `<p class="gfx-note">Your HP and Exertion are full again.</p>` : ""}<button type="button" class="gfx-ok">Thanks</button>`,
  });
  shimmer(out(volume));
  later(250, () => { el.querySelector(".gfx-bar b").style.width = `${Math.round(to * 100)}%`; });
  later(1200, () => ok.classList.add("on"));
  return closed;
}
export function showRestoreGift({ note = "", bars = [0.15, 0.3], volume = 1 } = {}) {
  const { el, later, soft, ok, closed } = open({
    color: HEAL,
    html: `${isSoft() ? "" : plusesHTML(22)}<div class="gfx-kick">From ${esc(giver)}</div><div class="gfx-big">FULL RESTORE</div>
      <div class="gfx-bar-label"><span>HP</span></div><div class="gfx-bar" style="--ms:900ms"><b style="width:${Math.round(bars[0] * 100)}%"></b></div>
      <div class="gfx-bar-label"><span>Exertion</span></div><div class="gfx-bar" style="--ms:900ms;--fill:${AMBER}"><b style="width:${Math.round(bars[1] * 100)}%"></b></div>
      <p class="gfx-note">Your HP and Exertion are full again.${note ? ` ${esc(note)}` : ""}</p><button type="button" class="gfx-ok">Back to it</button>`,
    extra: `<div class="gfx-rays" aria-hidden="true"></div>`,
  });
  shimmer(out(volume), true);
  const fills = el.querySelectorAll(".gfx-bar b");
  later(250, () => { fills[0].style.width = "100%"; });
  later(650, () => { fills[1].style.width = "100%"; });
  later(1500, () => ok.classList.add("on"));
  return closed;
}
// Revive: a flat line that kicks into a heartbeat; the flatline tone, two beats, a bright chime.
function heartbeat(o) {
  tone(o, 1000, 0, 0.9, 0.03, "sine");
  for (const at of [1.05, 1.3, 1.95, 2.2]) tone(o, 70, at, 0.16, 0.25, "sine", 40);
  tone(o, 1046.5, 2.5, 0.25, 0.05, "square"); tone(o, 1567.98, 2.6, 0.6, 0.05, "square");
}
export function showReviveGift({ volume = 1 } = {}) {
  const { later, ok, closed } = open({
    color: HEAL,
    html: `<div class="gfx-kick">The GM</div>
      <svg class="gfx-ekg" viewBox="0 0 300 60" aria-hidden="true"><path d="M0 30 H110 L120 30 L128 6 L138 54 L146 30 H180 L188 12 L196 48 L204 30 H300"/></svg>
      <div class="gfx-big">BACK ON YOUR FEET</div><p class="gfx-note">The GM brought you back to 1 HP.</p><button type="button" class="gfx-ok">Get up</button>`,
  });
  heartbeat(out(volume));
  later(2500, () => ok.classList.add("on"));
  return closed;
}

// Item: a present shakes, pops open, the item rises out; a rattle, a pop, a little reveal jingle.
function present(o) {
  for (let i = 0; i < 9; i++) noise(o, i * 0.165, 0.05, 0.12, 1500);
  tone(o, 180, 1.55, 0.12, 0.15, "triangle", 600); noise(o, 1.55, 0.1, 0.12, 4000); // pop
  [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => tone(o, f, 1.7 + i * 0.08, 0.3, 0.045, "triangle"));
}
export function showItemGift({ name = "Item", amount = 1, note = "", volume = 1 } = {}) {
  const { el, later, soft, ok, closed } = open({
    color: PINK,
    html: `<div class="gfx-kick">A gift from the GM</div>
      <div class="gfx-box" aria-hidden="true"><div class="base"><div class="rib"></div></div><div class="lid"><div class="rib"></div></div></div>
      <div class="gfx-item">${esc(name)}${amount > 1 ? ` ×${esc(amount)}` : ""}</div>
      ${note && note !== name ? `<p class="gfx-note">${esc(note)}</p>` : ""}<button type="button" class="gfx-ok">Open it up</button>`,
  });
  present(out(volume));
  const box = el.querySelector(".gfx-box");
  if (!soft) box.classList.add("shake");
  later(1550, () => { box.classList.remove("shake"); box.classList.add("open"); el.querySelector(".gfx-item").classList.add("on"); });
  later(1900, () => { ok.textContent = "Nice"; ok.classList.add("on"); });
  return closed;
}

// Award: a medal swings in on its ribbon with the award's name; a brassy three-note salute.
function salute(o) {
  if (!o) return;
  const { a } = o;
  const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2200; lp.connect(o.g);
  const brass = { a, g: lp };
  [[392, 0, 0.18], [392, 0.2, 0.12], [523.25, 0.34, 0.7]].forEach(([f, at, dur]) => { tone(brass, f, at, dur, 0.09, "sawtooth"); tone(brass, f * 1.5, at, dur, 0.04, "sawtooth"); });
  tone(o, 130.81, 0.34, 0.8, 0.1, "triangle");
  noise(o, 0.34, 0.6, 0.06, 6000);
}
export function showAwardGift({ name = "Award", note = "", volume = 1 } = {}) {
  const { later, ok, closed } = open({
    color: GOLD,
    html: `<div class="gfx-kick">An award from the GM</div>
      <svg class="gfx-medal" viewBox="0 0 90 120" aria-hidden="true"><path d="M30 0h12l8 40H38zM60 0H48l-8 40h12z" fill="#ff7ac8"/><path d="M36 0h6l8 40h-6zM54 0h-6l-8 40h6z" fill="#48c8ff"/>
        <circle cx="45" cy="78" r="30" fill="${GOLD}"/><circle cx="45" cy="78" r="23" fill="none" stroke="#fff6c8" stroke-width="2" opacity=".7"/><path d="M45 62l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z" fill="#fff6c8"/></svg>
      <div class="gfx-award-name">${esc(name)}</div>${note && note !== name ? `<p class="gfx-note">${esc(note)}</p>` : ""}
      <button type="button" class="gfx-ok">Wear it proudly</button>`,
    extra: `<div class="gfx-rays" aria-hidden="true"></div>`,
  });
  salute(out(volume));
  later(1300, () => ok.classList.add("on"));
  return closed;
}

// ---- in the game: one card per "gift" message, one at a time ----
let giftOpen = 0;
export const giftShowing = () => giftOpen > 0;
let giftQueue = Promise.resolve();
function giftCard({ kind, amount = 1, text = "", total = null, capped = false, bars = null, from = "" }) {
  giver = from || "the GM"; // (each card is written as it opens)
  const note = text || "";
  switch (kind) {
    case "Karma": return showKarmaGift({ amount, total, note });
    case "Reverence": return showReverenceGift({ amount, total: total ?? amount, capped, note: capped ? "" : note });
    case "XP": return showXpGift({ amount, note });
    case "Yomi": return showYomiGift({ amount, note });
    case "Heal": return text === "full" ? showHealGift({ full: true, bars }) : showHealGift({ amount, bars });
    case "Revive": return showReviveGift({});
    case "Restore": return showRestoreGift({ note, ...(bars ? { bars } : {}) });
    case "Award": return showAwardGift({ name: note || "Award" });
    default: return showItemGift({ name: note || kind, amount }); // Item (and anything new): a present
  }
}
// The same card inside another element, at once (the stream overlay, over a camera).
export function giftCardIn(host, msg) {
  hostNow = host;
  try { return Promise.resolve(msg.kind === "Milestone" ? showPersonalMilestone({ name: msg.name || "" }) : giftCard(msg)); } finally { hostNow = null; }
}
export function showGmGift(msg) {
  const run = () => { giftOpen += 1; return Promise.resolve(giftCard(msg)).finally(() => { giftOpen -= 1; }); };
  giftQueue = giftQueue.then(run, run);
  return giftQueue;
}
