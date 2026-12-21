// Ghost Eyes hallucination, practice only (Jason, 2026-12-15: "lets add one Hallucination exclusive to Practice mode
// where the scarecrow grows and kills the player"). The Training Dummy twitches, grows huge in heavy steps, lurches
// across the map, swings, and the player's token goes down: the screen greys out and "YOU ARE DEAD" comes up. Then it
// all glitches back: the dummy is back on its hex at its size, the player is standing. Nothing real changes.
// dummyTok / playerTok: the two tokens on the map (any elements; their screen boxes are used).
import { sound } from "./sound.js";
import { tokenBox, tokenBody } from "./tokenbox.js";

const SHEET = "assets/sprites/Training-Dummy-256x64.png";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let running = false;
export const scarecrowShowing = () => running;

const CSS = `
.sc-layer { position: fixed; inset: 0; z-index: 9500; pointer-events: none; overflow: hidden; }
.sc-dim { position: absolute; inset: 0; background: #000; opacity: 0; transition: opacity .8s; }
.sc-giant { position: absolute; background-repeat: no-repeat; image-rendering: pixelated; transform-origin: 50% 70%; will-change: transform; }
.sc-straw { position: absolute; width: 4px; height: 9px; background: #e2b843; box-shadow: 0 0 0 1px #1c1712; }
.sc-pop { position: absolute; transform: translate(-50%, -50%); font: 900 44px/1 ui-monospace, Consolas, monospace; color: #fff;
  text-shadow: 0 0 0 #000, 3px 3px 0 #000, -2px -2px 0 #000, 0 0 24px rgba(255, 255, 255, .5); animation: sc-pop 1.4s ease-out both; }
@keyframes sc-pop { 0% { transform: translate(-50%, -20%) scale(.3); opacity: 0; } 15% { transform: translate(-50%, -60%) scale(1.25); opacity: 1; }
  100% { transform: translate(-50%, -140%) scale(1); opacity: 0; } }
.sc-flash { position: absolute; inset: 0; background: #fff; opacity: 0; }
.sc-flash.on { animation: sc-flash .4s ease-out; }
@keyframes sc-flash { 0% { opacity: .9; } 100% { opacity: 0; } }
.sc-dead { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(10, 10, 10, .55); opacity: 0; transition: opacity 1s; }
.sc-dead.on { opacity: 1; }
.sc-dead b { font: 900 clamp(34px, 9vw, 86px)/1 ui-monospace, Consolas, monospace; letter-spacing: .14em; color: #d5d8dc;
  text-shadow: 4px 4px 0 #000, 0 0 30px rgba(141, 144, 148, .6); animation: sc-jitter .12s steps(2) infinite; }
@keyframes sc-jitter { 50% { transform: translate(2px, -1px); } }
.sc-grey { filter: grayscale(1) brightness(.7); transition: filter 1.2s; }
.sc-shake { animation: sc-shake .45s cubic-bezier(.36, .07, .19, .97) both; }
@keyframes sc-shake { 10%, 90% { transform: translate(-3px, 2px); } 20%, 80% { transform: translate(6px, -4px); }
  30%, 50%, 70% { transform: translate(-10px, 6px); } 40%, 60% { transform: translate(10px, -6px); } }
.sc-fallen { transition: transform .5s cubic-bezier(.5, 0, .8, .4), filter .5s; transform: rotate(90deg) translateY(10%) !important; filter: grayscale(1) brightness(.6); }
.token-body.sc-fallen { transform: rotate(90deg) translateY(4px) !important; }
.sc-glitch-in { animation: sc-glitch-in .7s steps(7) both; }
@keyframes sc-glitch-in { 0% { opacity: 0; filter: hue-rotate(90deg); transform: skewX(20deg); } 40% { opacity: 1; transform: skewX(-12deg); }
  70% { opacity: .4; transform: none; } 100% { opacity: 1; filter: none; transform: none; } }
`;
function addStyles() {
  if (document.getElementById("sc-style")) return;
  const s = document.createElement("style");
  s.id = "sc-style";
  s.textContent = CSS;
  document.head.append(s);
}

// Low, heavy sounds made from the game's own sound engine (Effects volume applies).
function creak() { sound.uiTone?.(70, 0.45, 0.22, "sawtooth", 46); }
function thoom(strength = 1) { try { if (sound.ready()) sound.bash(sound.ctx.currentTime + 0.01, { strength }); } catch { /* no sound */ } }
function smash() { try { sound.explosion?.(); } catch { /* no sound */ } }

const box = tokenBox;
const centre = (r) => ({ x: r.x, y: r.y });

export async function scarecrowAttack(dummyTok, playerTok, { noFlash = false, stage = document.body } = {}) {
  if (running || !dummyTok || !playerTok) return;
  running = true;
  addStyles();
  // Jason (2026-12-17): "The scarecrow seemed to attack off screen." Bring the two into view first; whatever is still
  // outside the window is pulled inside it.
  try { dummyTok.scrollIntoView?.({ block: "center", inline: "center" }); } catch { /* old browser */ }
  await sleep(250);
  const down = tokenBody(playerTok), stood = [tokenBody(dummyTok), down];
  const layer = document.createElement("div");
  layer.className = "sc-layer";
  layer.innerHTML = `<div class="sc-dim"></div><div class="sc-giant"></div><div class="sc-flash"></div><div class="sc-dead"><b>YOU ARE DEAD</b></div>`;
  document.body.append(layer);
  const dim = layer.querySelector(".sc-dim"), giant = layer.querySelector(".sc-giant"), flashEl = layer.querySelector(".sc-flash"), dead = layer.querySelector(".sc-dead");
  const d = box(dummyTok);
  const size = Math.max(40, Math.min(d.width, d.height) * 1.15);
  const W = window.innerWidth, Hh = window.innerHeight;
  const inView = (c, m) => ({ x: Math.max(m, Math.min(W - m, c.x)), y: Math.max(m, Math.min(Hh - m, c.y)) });
  const home = inView(centre(d), size), p = inView(centre(box(playerTok)), size);
  Object.assign(giant.style, { width: `${size}px`, height: `${size}px`, left: `${home.x - size / 2}px`, top: `${home.y - size / 2}px`,
    backgroundImage: `url('${SHEET}')`, backgroundSize: `${size * 4}px ${size}px` });
  const frame = (n) => { giant.style.backgroundPosition = `${-n * size}px 0`; };
  frame(0);
  dummyTok.style.visibility = "hidden";
  let pos = { ...home }, scale = 1, tilt = 0;
  const place = () => { giant.style.transform = `translate(${pos.x - home.x}px, ${pos.y - home.y}px) scale(${scale}) rotate(${tilt}deg)`; };
  const shake = () => { stage.classList.remove("sc-shake"); void stage.offsetWidth; stage.classList.add("sc-shake"); };
  const flash = () => { if (noFlash) return; flashEl.classList.remove("on"); void flashEl.offsetWidth; flashEl.classList.add("on"); };
  const straw = (n) => {
    const r = giant.getBoundingClientRect();
    for (let i = 0; i < n; i += 1) {
      const s = document.createElement("i");
      s.className = "sc-straw";
      const x = r.left + r.width * (0.2 + Math.random() * 0.6), y = r.top + r.height * (0.3 + Math.random() * 0.4);
      Object.assign(s.style, { left: `${x}px`, top: `${y}px`, transform: `rotate(${Math.random() * 180}deg)` });
      layer.append(s);
      s.animate([{ transform: s.style.transform, opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 120}px, ${80 + Math.random() * 140}px) rotate(${Math.random() * 540}deg)`, opacity: 0 }],
        { duration: 900 + Math.random() * 700, easing: "cubic-bezier(.3,.1,.6,1)" }).finished.then(() => s.remove());
    }
  };
  try {
    // 1. It twitches.
    for (let i = 0; i < 8; i += 1) { frame(1 + (i % 2)); if (i % 3 === 0) creak(); await sleep(140); }
    frame(0);
    dim.style.opacity = "0.35";
    await sleep(500);
    // 2. It grows, in heavy steps.
    for (const s of [1.7, 2.5, 3.4, 4.5, 5.8]) {
      giant.style.transition = "transform .28s cubic-bezier(.2,1.6,.4,1)";
      scale = s; place(); thoom(0.6 + s / 6); straw(6); shake(); creak();
      await sleep(520);
    }
    dim.style.opacity = "0.55";
    await sleep(400);
    // 3. It lurches across the map.
    for (const f of [0.35, 0.7]) {
      giant.style.transition = "transform .42s cubic-bezier(.6,0,.4,1)";
      pos = { x: home.x + (p.x - home.x) * f, y: home.y + (p.y - home.y) * f };
      tilt = f === 0.35 ? -6 : 6; frame(f === 0.35 ? 1 : 2); place(); await sleep(430);
      thoom(1.4); straw(10); shake(); await sleep(350);
    }
    // 4. The swing.
    giant.style.transition = "transform .35s ease-in"; tilt = -24; frame(1); place(); await sleep(420);
    giant.style.transition = "transform .12s cubic-bezier(.7,0,1,.5)"; tilt = 38; frame(2); place(); await sleep(120);
    smash(); flash(); shake(); straw(18);
    const pop = document.createElement("div");
    pop.className = "sc-pop";
    pop.textContent = `-${(1000000 + Math.floor(Math.random() * 8999999)).toLocaleString("en-US")}`;
    Object.assign(pop.style, { left: `${p.x}px`, top: `${p.y}px` });
    layer.append(pop);
    down.classList.add("sc-fallen");
    await sleep(900);
    // 5. Dead.
    stage.classList.add("sc-grey");
    dead.classList.add("on");
    sound.uiTone?.(110, 1.6, 0.25, "triangle", 55);
    await sleep(2800);
    // 6. It glitches back: nothing happened.
    layer.remove();
    stage.classList.remove("sc-grey", "sc-shake");
    down.classList.remove("sc-fallen");
    dummyTok.style.visibility = "";
    for (const t of stood) { t.classList.remove("sc-glitch-in"); void t.offsetWidth; t.classList.add("sc-glitch-in"); }
    await sleep(750);
    for (const t of stood) t.classList.remove("sc-glitch-in");
  } finally {
    layer.remove();
    stage.classList.remove("sc-grey", "sc-shake");
    down.classList.remove("sc-fallen");
    dummyTok.style.visibility = "";
    running = false;
  }
}
