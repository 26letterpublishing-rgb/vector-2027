// The death save scene (Jason, 2026-12-12). Preview: public/deathsave-preview.html.
// "When a character is down and waiting ... their screen to slowly start to look glitchy everywhere. When the time is
// up ... a creepy descending tone to play as the screen 'melts' and all sound cuts. A faint skull appears, and then
// the death roll prompt shows up with white text and a black background. The dice animation will roll Grey dice in slow
// motion. Then if it fails the game over screen shows. Otherwise a reverse tone goes up and the app goes back to normal."
// Screen and sound only: no rules in here, and the page underneath is never changed for good.
//   setGlitch(level)         0 = normal, 1 = as bad as it gets; call it as the countdown runs
//   await melt()             the tone, the melt, silence, then the faint skull
//   await prompt({...})      the roll prompt; resolves when they tap the button
//   await roll(roller, {..}) grey dice in slow motion; resolves with the dice
//   await revive()           the same tone backwards, the screen runs back up
//   await gameOver(show)     show(done) puts up the Game Over card and calls done when it closes
//   abort()                  drop everything at once (healed, the fight was reset); what was awaited never resolves
// In fights: fight/deathsave.js (Jason, 2026-12-13: "Yes, add it").
import { sound } from "./sound.js";
import { audioPrefs } from "./audioprefs.js";
import { screenPicture } from "./screenpicture.js";

export const DEATH_SCENE = { meltMs: 3400, skullMs: 1900, reviveMs: 2400, slow: 0.24, beatMs: 1000, resultMs: 3000, grey: "#8d9094" };
const SKULL = "assets/hallucinations/death-skull.png";
const GLYPHS = "█▓▒░#%&/\\<>[]{}=+*?!01";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const noFlash = () => { try { return localStorage.getItem("vector.noFlash") === "1"; } catch { return false; } };

const STYLE = `
.ds-fx,.ds-scene{position:fixed;inset:0;overflow:hidden}
.ds-fx{z-index:2290;pointer-events:none}
.ds-lines{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.55) 0 1px,transparent 1px 3px)}
.ds-noise{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;mix-blend-mode:screen}
.ds-tear{position:absolute;left:0;right:0}
.ds-scene{z-index:2300;background:transparent;touch-action:none;user-select:none;-webkit-user-select:none}
.ds-black{position:absolute;inset:0;background:#000}
.ds-melt{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.ds-skull{position:absolute;left:50%;top:47%;width:min(90vw,54vh);translate:-50% -50%;opacity:0;filter:grayscale(1) blur(1.5px);pointer-events:none;transition:opacity 1.6s ease-in}
.ds-skull.on{opacity:.2}
.ds-prompt{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;text-align:center;color:#fff;opacity:0;transition:opacity .9s;font-family:var(--mono,ui-monospace,Consolas,monospace)}
.ds-prompt.on{opacity:1}
.ds-prompt small{letter-spacing:.4em;font-size:12px;color:#fff;opacity:.75;margin-right:-.4em}
.ds-prompt h2{margin:0;font-size:clamp(24px,7vw,40px);color:#fff;font-weight:600;white-space:pre-line}
.ds-prompt p{margin:0;max-width:34ch;font-size:16px;line-height:1.55;color:#fff}
.ds-prompt button{margin-top:14px;min-width:190px;padding:14px 26px;font:inherit;font-size:18px;color:#fff;background:#a3121c;border:1px solid #ff4a55;border-radius:4px;cursor:pointer}
.ds-prompt button:hover,.ds-prompt button:focus-visible{background:#c91a26}
.ds-score{position:fixed;left:0;right:0;bottom:calc(6vh + env(safe-area-inset-bottom));z-index:2311;display:grid;gap:10px;text-align:center;pointer-events:none;
  font:700 clamp(22px,6.6vw,38px)/1.2 var(--mono,ui-monospace,Consolas,monospace);letter-spacing:.04em;color:#ff3b47}
.ds-score .you{color:#fff;opacity:0;transform:scale(1.25);transition:opacity .35s,transform .35s}
.ds-score .you.on{opacity:1;transform:none}
.ds-again{display:flex;justify-content:center;gap:10px;margin:8px 14px 0;pointer-events:auto;animation:ds-in .4s ease-out .5s both}
@keyframes ds-in{from{opacity:0}}
.ds-again button{font:600 15px/1.3 var(--mono,ui-monospace,Consolas,monospace);letter-spacing:0;flex:0 1 230px;min-height:72px;padding:6px 10px;border-radius:4px;cursor:pointer;color:#fff;background:#000;border:1px solid #fff}
.ds-again .spend{color:#fff2c4;background:#3d2f0a;border-color:#ffcf42}
.ds-again small{display:block;font-weight:400;font-size:12px;color:#e6cf8a}
body.ds-rolling .dice-roll-shell{z-index:2310;background:transparent;backdrop-filter:none}
body.ds-rolling .dice-roll-canvas{bottom:calc(6vh + env(safe-area-inset-bottom) + 190px)} /* the dice stay clear of the score and the buttons */
body.ds-rolling .dice-roll-copy strong,body.ds-rolling .dice-roll-copy span,body.ds-rolling .dice-roll-copy span *{color:#fff!important;text-shadow:none!important}
body.ds-over .ko{z-index:2320;background:rgba(10,0,3,.94)}
`;
// The warp: sideways tearing in bands, with the red and blue pulled apart.
const FILTER = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="dsWarp" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB" x="0" y="0" width="100" height="100">
<feTurbulence type="fractalNoise" baseFrequency="0.0008 0.05" numOctaves="1" seed="1" result="n"/>
<feColorMatrix in="n" type="matrix" values="3 0 0 0 -1  0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 1" result="m"/>
<feDisplacementMap in="SourceGraphic" in2="m" scale="0" xChannelSelector="R" yChannelSelector="G" result="d"/>
<feColorMatrix in="d" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/><feOffset in="r" dx="0" result="r2"/>
<feColorMatrix in="d" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
<feColorMatrix in="d" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/><feOffset in="b" dx="0" result="b2"/>
<feBlend in="r2" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b2" mode="screen"/></filter></svg>`;

let built = null;
function build() {
  if (built) return built;
  const style = document.createElement("style"); style.textContent = STYLE; document.head.append(style);
  const holder = document.createElement("div"); holder.innerHTML = FILTER; holder.className = "ds-own"; document.body.append(holder);
  new Image().src = SKULL;
  const q = (s) => holder.querySelector(s), offsets = holder.querySelectorAll("feOffset");
  built = { filter: q("filter"), noise: q("feTurbulence"), map: q("feDisplacementMap"), red: offsets[0], blue: offsets[1] };
  return built;
}

// ---------------------------------------------------------------- the slow glitch ---
let level = 0, ticker = null, fx = null;
const garbled = new Map(); // text node → { real, shown }
const ungarble = () => { for (const [node, g] of garbled) if (node.data === g.shown) node.data = g.real; garbled.clear(); };

// The fight screen sets the death save's level many times a second (0 when nobody is dying); a hallucination
// borrows the same glitch with its own level (setGlitchExtra, ui/hallucinations-extra.js and ui/fakead.js), and the
// screen shows whichever is worse, so neither cancels the other.
let base = 0, extra = 0;
export function setGlitch(value) { base = Math.max(0, Math.min(1, value || 0)); applyGlitch(); }
export function setGlitchExtra(value) { extra = Math.max(0, Math.min(1, value || 0)); applyGlitch(); }
function applyGlitch() {
  level = Math.max(base, extra);
  if (level > 0 && !ticker) startGlitch();
  if (level === 0 && ticker) stopGlitch();
}
function startGlitch() {
  build();
  fx = document.createElement("div"); fx.className = "ds-fx ds-own"; fx.setAttribute("aria-hidden", "true");
  fx.innerHTML = `<div class="ds-lines"></div><canvas class="ds-noise" width="96" height="160"></canvas>`;
  document.body.append(fx);
  ticker = setInterval(tick, 90);
  tick();
}
function stopGlitch() {
  clearInterval(ticker); ticker = null;
  ungarble();
  document.documentElement.style.filter = "";
  fx?.remove(); fx = null;
}
function warp(amount) {
  const b = build();
  for (const [k, v] of Object.entries({ x: scrollX, y: scrollY, width: innerWidth, height: innerHeight })) b.filter.setAttribute(k, v);
  b.noise.setAttribute("seed", Math.floor(rand(1, 900)));
  b.noise.setAttribute("baseFrequency", `0.0008 ${rand(0.012, 0.09).toFixed(3)}`);
  b.map.setAttribute("scale", (amount * rand(0.4, 1) * Math.min(150, innerWidth * 0.3)).toFixed(1));
  const split = amount * rand(2, 11);
  b.red.setAttribute("dx", split.toFixed(1)); b.blue.setAttribute("dx", (-split).toFixed(1));
  document.documentElement.style.filter = "url(#dsWarp)";
}
const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
function tick() {
  if (!fx || document.hidden) return;
  const calm = noFlash(), L = level, hard = L * L;
  fx.querySelector(".ds-lines").style.opacity = (L * 0.6).toFixed(2);
  // Static
  const canvas = fx.querySelector("canvas"), g = canvas.getContext("2d"), img = g.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  canvas.style.opacity = (hard * (calm ? 0.1 : rand(0.1, 0.24))).toFixed(3);
  // The whole screen tears: now and then at first, nearly always by the end
  if (Math.random() < 0.05 + hard * 0.75) warp((0.15 + L * 0.85) * (calm ? 0.35 : 1)); else document.documentElement.style.filter = "";
  // Bands of wrong colour
  fx.querySelectorAll(".ds-tear").forEach((t) => t.remove());
  for (let i = 0, n = Math.random() < L ? Math.ceil(L * 4) : 0; i < n; i += 1) {
    const t = document.createElement("div"); t.className = "ds-tear";
    t.style.cssText = `top:${rand(0, 100)}%;height:${rand(2, 10 + L * 60)}px;`;
    const look = calm ? "saturate(2)" : pick(["invert(1)", `hue-rotate(${Math.floor(rand(60, 300))}deg) saturate(3)`, "brightness(1.8) contrast(2)", "grayscale(1) contrast(2)"]);
    t.style.backdropFilter = t.style.webkitBackdropFilter = look;
    fx.append(t);
  }
  // Pieces of the page slip out of place (an animation on top, so the page's own styles are untouched)
  const parts = [...document.querySelectorAll("button, h2, svg g, .pill, .actionbox > *, .history-lines > *, .logo, .death-strip")];
  for (let i = 0; i < L * 7; i += 1) {
    const el = pick(parts);
    if (!el || el.closest(".ds-own") || !onScreen(el)) continue;
    const x = rand(-1, 1) * (3 + L * 26);
    el.animate([{ transform: `translate(${x}px, ${rand(-1, 1) * L * 7}px) skewX(${rand(-1, 1) * L * 24}deg)` }, { transform: `translate(${-x / 2}px, 0)` }], { duration: rand(80, 240), easing: "steps(2)", composite: "add" });
  }
  // Letters turn to garbage and back
  if (Math.random() < 0.6) ungarble();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), texts = [];
  while (walker.nextNode()) { const n = walker.currentNode; if (n.data.trim().length > 1 && n.parentElement && !n.parentElement.closest("script, style, textarea, select, .ds-own")) texts.push(n); }
  for (let i = 0; i < L * 16 && texts.length; i += 1) {
    const n = pick(texts);
    if (garbled.has(n) || !onScreen(n.parentElement)) continue;
    const real = n.data, shown = [...real].map((ch) => (ch.trim() && Math.random() < 0.12 + L * 0.5 ? pick([...GLYPHS]) : ch)).join("");
    n.data = shown; garbled.set(n, { real, shown });
  }
}

// ---------------------------------------------------------------- sound ---
// One recording of the falling tone; coming back plays the same recording backwards.
let tonePair = null;
async function makeTone() {
  const rate = sound.ctx.sampleRate, len = DEATH_SCENE.meltMs / 1000;
  const a = new OfflineAudioContext(2, Math.ceil(rate * len), rate);
  const bus = a.createGain(), low = a.createBiquadFilter();
  low.type = "lowpass"; low.Q.value = 5; low.frequency.setValueAtTime(4200, 0); low.frequency.exponentialRampToValueAtTime(520, len);
  bus.gain.setValueAtTime(0.0001, 0); bus.gain.exponentialRampToValueAtTime(0.5, 0.25); bus.gain.setValueAtTime(0.5, len - 0.7); bus.gain.exponentialRampToValueAtTime(0.0001, len);
  low.connect(bus).connect(a.destination);
  const wobble = a.createOscillator(), depth = a.createGain();
  wobble.frequency.setValueAtTime(7, 0); wobble.frequency.linearRampToValueAtTime(2, len); depth.gain.value = 45; wobble.connect(depth); wobble.start();
  // Two notes that clash (a tritone), each doubled slightly out of tune, sliding down three octaves (high enough for a phone's speaker)
  for (const [f, type, vol, side] of [[880, "sawtooth", 0.24, -0.6], [890, "sawtooth", 0.24, 0.6], [1244, "triangle", 0.26, 0.3], [1256, "triangle", 0.26, -0.3], [220, "sine", 0.2, 0]]) {
    const o = a.createOscillator(), g = a.createGain(), p = a.createStereoPanner();
    o.type = type; o.frequency.setValueAtTime(f, 0); o.frequency.exponentialRampToValueAtTime(f / 8, len);
    depth.connect(o.detune); g.gain.value = vol; p.pan.value = side;
    o.connect(g).connect(p).connect(low); o.start();
  }
  const down = await a.startRendering();
  const up = new AudioBuffer({ numberOfChannels: 2, length: down.length, sampleRate: rate });
  for (let c = 0; c < 2; c += 1) up.copyToChannel(down.getChannelData(c).slice().reverse(), c);
  return { down, up };
}
async function playTone(which, seconds) {
  sound.unlock?.();
  if (!sound.ctx || !sound.out) return;
  try {
    tonePair ||= await makeTone();
    const src = sound.ctx.createBufferSource(), g = sound.ctx.createGain();
    src.buffer = tonePair[which];
    src.playbackRate.value = src.buffer.duration / seconds;
    g.gain.value = audioPrefs().effects; // past the Effects bus, which is cut, but at its volume
    src.connect(g).connect(sound.out); src.start();
  } catch (e) { console.warn("death scene tone", e); }
}
// A heartbeat (lub-dub) while the dice turn over. Returns stop().
function heartbeat() {
  const a = sound.ctx;
  if (!a || !sound.out) return () => {};
  const bus = a.createGain(); bus.gain.value = audioPrefs().effects; bus.connect(sound.out);
  const thump = (at, vol) => {
    // A deep knock, and a higher one over it so a phone's small speaker carries it
    for (const [from, to, size, len] of [[92, 42, 0.75, 0.22], [230, 95, 0.4, 0.13]]) {
      const o = a.createOscillator(), g = a.createGain();
      o.type = from > 100 ? "triangle" : "sine";
      o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol * size, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g).connect(bus); o.start(at); o.stop(at + len + 0.02);
    }
  };
  let next = a.currentTime + 0.1;
  const fill = () => { while (next < a.currentTime + 0.5) { thump(next, 0.95); thump(next + 0.27, 0.65); next += DEATH_SCENE.beatMs / 1000; } };
  fill();
  const timer = setInterval(fill, 150);
  return () => { clearInterval(timer); bus.gain.setTargetAtTime(0, a.currentTime, 0.06); setTimeout(() => bus.disconnect(), 1200); };
}
// Everything else goes quiet (music and effects), without touching the player's settings.
function cutSound(cut) {
  if (!sound.ctx || !sound.fx) return;
  if (!cut) { sound.applyVolumes(); return; }
  for (const bus of [sound.fx, sound.music]) bus.gain.setTargetAtTime(0, sound.ctx.currentTime, 0.12);
}

// ---------------------------------------------------------------- the melt ---
// One picture of the screen (ui/screenpicture.js), redrawn in thin columns that run down the glass. Never copies of the
// page: 34 of those crashed Jason's iPhone (2026-12-13).
const easeIn = (x, power) => Math.max(0, Math.min(1, x)) ** power;
function run(host, ms, up) {
  const shot = screenPicture(), W = shot.width, H = shot.height;
  const canvas = document.createElement("canvas"); canvas.className = "ds-melt"; canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d", { alpha: false });
  const step = Math.max(2, Math.round(W / 190)), n = Math.ceil(W / step);
  // How late each column starts: long waves with a little roughness, so it runs in drips
  const waves = [[rand(1, 2), 0.5], [rand(3, 4.5), 0.35], [rand(7, 9), 0.2], [rand(16, 22), 0.1]].map(([f, size]) => [f * Math.PI * 2, size, rand(0, 6.3)]);
  const lags = Array.from({ length: n }, (_, i) => Math.max(0, Math.min(1, 0.5 + waves.reduce((sum, [f, size, at]) => sum + Math.sin((i / n) * f + at) * size, 0) * 0.55)));
  const draw = (p) => { // p: 0 = the screen as it was, 1 = all gone
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    for (let i = 0; i < n; i += 1) {
      const delay = lags[i] * 0.42, q = Math.max(0, (p - delay) / (1 - delay));
      const top = (0.1 * easeIn(q, 2) + 1.02 * easeIn(q, 5)) * H; // sags first, then lets go
      if (top >= H) continue;
      g.drawImage(shot, i * step, 0, step, H, i * step, top, step, H * (1 + 0.9 * easeIn(q, 1.6) + 1.2 * easeIn(q, 4)));
    }
  };
  draw(up ? 1 : 0);
  host.append(canvas);
  return new Promise((resolve) => {
    const start = performance.now();
    const frame = () => {
      const t = Math.min(1, (performance.now() - start) / ms);
      draw(up ? 1 - t : t);
      if (t < 1) { requestAnimationFrame(frame); return; }
      // Hand the memory back right away (iPhones hold on to canvases)
      const done = () => { canvas.remove(); for (const c of [canvas, shot]) c.width = c.height = 0; };
      if (up) resolve(done); else { done(); resolve(); }
    };
    requestAnimationFrame(frame);
  });
}

let scene = null;
let turn = 0; // goes up when a scene starts or is dropped, so an old one can't carry on
let quiet = () => {}; // stops the heartbeat
export const deathSceneShowing = () => Boolean(scene);

export async function melt() {
  build();
  if (scene) scene.remove();
  const mine = ++turn;
  if (sound.ctx) tonePair ||= await makeTone().catch(() => null);
  if (mine !== turn) return;
  extra = 0; setGlitch(0); // the page has to be still and whole for its picture (a hallucination's glitch too)
  const layer = document.createElement("div"); layer.className = "ds-scene ds-own";
  layer.innerHTML = `<div class="ds-black"></div><img class="ds-skull" src="${SKULL}" alt="">`;
  scene = layer;
  cutSound(true);
  playTone("down", DEATH_SCENE.meltMs / 1000);
  const melting = run(layer, DEATH_SCENE.meltMs, false);
  document.body.append(layer);
  await melting;
  if (mine !== turn) return;
  await wait(500); // black, and no sound at all
  layer.querySelector(".ds-skull").classList.add("on");
  await wait(DEATH_SCENE.skullMs);
}

export function prompt({ kicker = "DEATH SAVE", title, text, button = "Roll" }) {
  return new Promise((resolve) => {
    const box = document.createElement("div"); box.className = "ds-prompt"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", title);
    for (const [tag, words] of [["small", kicker], ["h2", title], ["p", text], ["button", button]]) { const el = document.createElement(tag); el.textContent = words; box.append(el); }
    const b = box.querySelector("button"); b.type = "button";
    b.addEventListener("click", () => { b.disabled = true; box.classList.remove("on"); setTimeout(() => { box.remove(); resolve(); }, 500); });
    scene.append(box);
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add("on")));
  });
}

// makeRun(): a fresh ui/dicerun.js run (Die Fusion and Dice Explosions! throw again until the pool is done; the heartbeat
// keeps going). Resolves with the finished run; total(values) works out the result.
// difficulty shows under the dice from the start; once they've landed and pulsed, total(results) shows above it and
// everything holds still long enough to read. reroll(): after a failed roll, null or { cost, have, kismet, spend() }: the
// player may spend Reverence and throw again, as often as they can pay.
export function roll(roller, { makeRun, title = "Death save", subtitle = "", difficulty, total, reroll = () => null }) {
  document.body.classList.add("ds-rolling");
  const mine = turn;
  const score = document.createElement("div"); score.className = "ds-score ds-own"; score.setAttribute("role", "status");
  score.innerHTML = `<div class="you">YOUR RESULT: <span></span></div><div>DIFFICULTY: ${Number(difficulty)}</div>`;
  document.body.append(score);
  return new Promise((resolve) => {
    let run = null;
    const finish = () => { roller.stop(); score.remove(); document.body.classList.remove("ds-rolling"); resolve(run); };
    const start = () => { run = makeRun(); quiet = heartbeat(); throwDice(); };
    const throwDice = () => { const sides = run.dice(); roller.rollPool({
      sides, title, subtitle: run.note() || subtitle, ...run.options(), table: run.options().table.map((d) => ({ ...d, tint: DEATH_SCENE.grey })), greyFused: true, keepDice: true, slow: DEATH_SCENE.slow, colors: sides.map(() => DEATH_SCENE.grey),
      onSettled: async (results) => {
        run.take(results);
        if (run.dice()) { await wait(500); if (mine === turn) throwDice(); return; }
        quiet();
        const result = total(run.values());
        score.querySelector("span").textContent = result;
        score.querySelector(".you").classList.add("on");
        const again = result < difficulty ? reroll() : null;
        if (!again) { await wait(DEATH_SCENE.resultMs); if (mine === turn) finish(); return; }
        const row = document.createElement("div"); row.className = "ds-again";
        row.innerHTML = `<button type="button" class="spend">Spend ${again.cost} Reverence to Reroll${again.cost < 2 ? (again.kismet ? " (Kismet)" : again.practice === false ? "" : " (Practice Roll)") : ""}<small>You have ${again.have}</small></button><button type="button" class="keep">Confirm Result</button>`;
        row.querySelector(".keep").addEventListener("click", () => { row.remove(); finish(); });
        row.querySelector(".spend").addEventListener("click", () => {
          row.remove();
          if (!again.spend()) { finish(); return; }
          score.querySelector(".you").classList.remove("on");
          start();
        });
        score.append(row);
      },
    }); };
    start();
  });
}

function clear() { scene?.remove(); scene = null; document.body.classList.remove("ds-rolling", "ds-over"); }

export function abort() {
  turn += 1;
  quiet(); quiet = () => {};
  setGlitch(0);
  document.querySelectorAll(".ds-score").forEach((el) => el.remove());
  clear();
  cutSound(false);
}

export async function revive() {
  if (!scene) return;
  scene.querySelector(".ds-skull").classList.remove("on");
  playTone("up", DEATH_SCENE.reviveMs / 1000);
  const done = await run(scene, DEATH_SCENE.reviveMs, true);
  clear();
  done();
  cutSound(false);
}

export async function gameOver(show) {
  if (!scene) return;
  scene.querySelector(".ds-skull").classList.remove("on");
  cutSound(false);
  document.body.classList.add("ds-over");
  await new Promise((done) => show(done));
  if (scene) await scene.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: "both" }).finished.catch(() => {});
  clear();
}
