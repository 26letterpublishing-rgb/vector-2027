// Ghost Eyes hallucination #25, Pathetic! (Jason, 2026-12-15; approved on public/pathetic-preview.html).
// On the player's own damage roll, once the dice settle: the total moves to the middle of the screen, big, and
// quickly counts down to 1 with a falling tick; then "Pathetic!" inflates in colourful balloon letters while the dice
// are still on the table. It's only a fake-out (Jason: "Normal damage is still applied"): at Confirm the letters
// float away, the title shows the real total again, and the normal damage show plays with the actual damage.
import { sound } from "./sound.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (n) => Number(n).toLocaleString("en-US");

const CSS = `
.pa-big { position: fixed; z-index: 9550; left: 50%; top: 52%; pointer-events: none; --size: clamp(140px, 42vw, 300px);
  font: italic 900 var(--size)/1 "Arial Black", "Segoe UI Black", Impact, system-ui, sans-serif; letter-spacing: -.02em; color: #fff;
  -webkit-text-stroke: max(1px, calc(var(--size) * .022)) #ff3fa4; white-space: nowrap;
  text-shadow: 0 0 calc(var(--size) * .12) rgba(255, 63, 164, .95), 0 0 calc(var(--size) * .3) rgba(255, 63, 164, .6), 0 calc(var(--size) * .05) 0 #4a0a2c;
  transform: translate(-50%, -50%); transition: transform .45s cubic-bezier(.2, 1.3, .4, 1), opacity .4s; }
.pa-big.tick { animation: pa-tick .09s ease-out; }
@keyframes pa-tick { 0% { scale: 1.08; } 100% { scale: 1; } }
.pa-big.landed { animation: pa-land .5s cubic-bezier(.3, 1.8, .5, 1); }
@keyframes pa-land { 0% { scale: 1.35; } 100% { scale: 1; } }
.pa-big.gone { opacity: 0; }
.pa-layer { position: fixed; inset: 0; z-index: 9600; pointer-events: none; }
.pa-word { position: absolute; left: 50%; top: 22%; transform: translate(-50%, -50%); display: flex; align-items: flex-end; }
.pa-word.away { animation: pa-away 1.1s cubic-bezier(.45, 0, .7, .3) forwards; }
@keyframes pa-away { to { transform: translate(-50%, -80vh) rotate(-6deg); opacity: 0; } }
.pa-l { position: relative; transform-origin: 50% 85%; animation: pa-in .5s cubic-bezier(.3, 1.6, .5, 1) both, pa-bob 1.6s ease-in-out infinite;
  animation-delay: var(--d), calc(var(--d) + .5s); filter: drop-shadow(0 5px 5px rgba(0, 0, 0, .5)); }
.pa-l svg { display: block; overflow: visible; }
@keyframes pa-in { 0% { transform: scale(0, .2); opacity: 0; } 55% { transform: scale(1.18, 1.1); opacity: 1; } 75% { transform: scale(.92, 1.04); } 100% { transform: scale(1); } }
@keyframes pa-bob { 0%, 100% { transform: translateY(0) rotate(calc(var(--r) * -1)); } 50% { transform: translateY(-7%) rotate(var(--r)); } }
.pa-ok { position: relative; z-index: 9700; font: 600 15px/1.2 system-ui, sans-serif; color: #04130a; background: #4ade80; border: 0; border-radius: 10px;
  padding: 12px 22px; cursor: pointer; box-shadow: 0 4px 14px rgba(0, 0, 0, .4); }
`;
function addStyles() {
  if (document.getElementById("pa-style")) return;
  const s = document.createElement("style");
  s.id = "pa-style";
  s.textContent = CSS;
  document.head.append(s);
}

// The numbers it ticks through: every one for small totals, about 24 steps (fast, then slowing) for big ones.
export function patheticSteps(from) {
  from = Math.max(1, Math.round(from));
  if (from <= 24) return Array.from({ length: from }, (_, i) => from - i);
  const out = [];
  for (let i = 0; i < 24; i++) out.push(Math.max(1, Math.round(from * Math.pow(1 / from, i / 23))));
  return [...new Set(out)];
}

async function countDown(real, title, purpose) {
  title.innerHTML = `${purpose} <span class="pa-title-num">${fmt(real)}</span>`;
  const num = title.querySelector(".pa-title-num");
  const from = num.getBoundingClientRect();
  const big = document.createElement("div");
  big.className = "pa-big";
  big.textContent = fmt(real);
  document.body.append(big);
  // Start where the title's number is, small, and fly to the middle.
  const to = big.getBoundingClientRect();
  const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2);
  big.style.transition = "none";
  big.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${Math.max(0.05, from.height / to.height)})`;
  void big.offsetWidth;
  big.style.transition = "";
  big.style.transform = "translate(-50%, -50%)";
  num.style.visibility = "hidden";
  await sleep(650);
  const list = patheticSteps(real);
  for (let i = 0; i < list.length; i++) {
    big.textContent = fmt(list[i]);
    big.classList.remove("tick"); void big.offsetWidth; big.classList.add("tick");
    sound.blip?.(1100 * Math.pow(160 / 1100, i / Math.max(1, list.length - 1))); // high to low
    await sleep(Math.max(45, 70 - i));
  }
  num.textContent = "1";
  num.style.visibility = "";
  big.classList.remove("tick"); void big.offsetWidth; big.classList.add("landed");
  sound.blip?.(90);
  return big;
}

// One balloon letter: the letter itself, a dark outline only outside it (so its shape stays clear).
const COLORS = ["#ff4fa3", "#ffb020", "#3ee07a", "#35c8ff", "#a76bff", "#ff5a4e", "#ffe03a", "#2ff0d0", "#ff7ad9"];
const FONT = `font-family="'Arial Black','Segoe UI Black',system-ui,sans-serif" font-weight="900" font-size="100"`;
function balloon(ch, i) {
  const c = COLORS[i % COLORS.length];
  const el = document.createElement("div");
  el.className = "pa-l";
  el.style.setProperty("--d", `${i * 0.11}s`);
  el.style.setProperty("--r", `${(i % 2 ? 1 : -1) * (2 + (i % 3))}deg`);
  el.innerHTML = `<svg><defs><linearGradient id="pa-g${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".3" stop-color="${c}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
    <text x="0" y="100" ${FONT} fill="url(#pa-g${i})" stroke="#1a0d1f" stroke-width="12" stroke-linejoin="round" paint-order="stroke">${ch}</text></svg>`;
  return el;
}
// Lays the word out to fit the screen (at most 94% of its width).
function fit(word) {
  const sizes = [...word.children].map((el) => {
    const svg = el.querySelector("svg"), b = svg.querySelector("text").getBBox();
    return { svg, w: b.width + 12, x: b.x - 6 };
  });
  const total = sizes.reduce((a, s) => a + s.w, 0) || 1;
  const k = Math.min(1.2, Math.min(innerWidth * 0.94, 720) / total);
  for (const s of sizes) {
    s.svg.setAttribute("viewBox", `${s.x} -6 ${s.w} 132`);
    s.svg.setAttribute("width", s.w * k); s.svg.setAttribute("height", 132 * k);
  }
}
function balloons() {
  const layer = document.createElement("div");
  layer.className = "pa-layer";
  const word = document.createElement("div");
  word.className = "pa-word";
  [..."Pathetic!"].forEach((ch, i) => word.append(balloon(ch, i)));
  layer.append(word);
  document.body.append(layer);
  fit(word);
  [..."Pathetic!"].forEach((_, i) => setTimeout(() => sound.blip?.(380 + i * 55), i * 110)); // a squeak as each inflates
  return () => { word.classList.add("away"); setTimeout(() => layer.remove(), 1200); };
}

// total: the real dice total. title / actions: the dice screen's title and button row. Resolves at Confirm, with
// the title back on the real total.
export async function playPathetic({ total, title, actions, purpose = "Damage" }) {
  addStyles();
  const big = await countDown(total, title, purpose);
  await sleep(250);
  const done = balloons();
  const row = document.createElement("div");
  row.innerHTML = `<button type="button" class="pa-ok">Rolled damage 1 · Confirm</button>`;
  actions.append(row);
  await new Promise((r) => { row.querySelector("button").onclick = r; });
  row.remove();
  done();
  big.classList.add("gone");
  setTimeout(() => big.remove(), 500);
  title.textContent = `${purpose} ${fmt(total)}`; // the fake-out is over
}
