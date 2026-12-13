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
import { sound } from "./sound.js";
import { audioPrefs } from "./audioprefs.js";

export const DEATH_SCENE = { meltMs: 3400, skullMs: 1900, reviveMs: 2400, slow: 0.35, grey: "#8d9094" };
const SKULL = "assets/hallucinations/network-id-skull.png";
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
.ds-strip{position:absolute;inset:0;overflow:hidden;will-change:transform;transform-origin:50% 0;pointer-events:none}
.ds-strip *{animation:none!important;transition:none!important}
.ds-skull{position:absolute;left:50%;top:46%;width:min(88vw,62vh);translate:-50% -50%;opacity:0;filter:grayscale(1) blur(1.5px);pointer-events:none;
  -webkit-mask-image:radial-gradient(closest-side,#000 55%,transparent);mask-image:radial-gradient(closest-side,#000 55%,transparent);transition:opacity 1.6s ease-in}
.ds-skull.on{opacity:.2}
.ds-prompt{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;text-align:center;color:#fff;opacity:0;transition:opacity .9s;font-family:var(--mono,ui-monospace,Consolas,monospace)}
.ds-prompt.on{opacity:1}
.ds-prompt small{letter-spacing:.4em;font-size:12px;color:#fff;opacity:.75;margin-right:-.4em}
.ds-prompt h2{margin:0;font-size:clamp(24px,7vw,40px);color:#fff;font-weight:600}
.ds-prompt p{margin:0;max-width:34ch;font-size:16px;line-height:1.55;color:#fff}
.ds-prompt button{margin-top:14px;min-width:190px;padding:14px 26px;font:inherit;font-size:18px;color:#fff;background:#000;border:1px solid #fff;border-radius:4px;cursor:pointer}
.ds-prompt button:hover,.ds-prompt button:focus-visible{background:#fff;color:#000}
body.ds-rolling .dice-roll-shell{z-index:2310;background:transparent;backdrop-filter:none}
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

export function setGlitch(value) {
  level = Math.max(0, Math.min(1, value || 0));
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
// Everything else goes quiet (music and effects), without touching the player's settings.
function cutSound(cut) {
  if (!sound.ctx || !sound.fx) return;
  if (!cut) { sound.applyVolumes(); return; }
  for (const bus of [sound.fx, sound.music]) bus.gain.setTargetAtTime(0, sound.ctx.currentTime, 0.12);
}

// ---------------------------------------------------------------- the melt ---
// A picture of the screen: a copy of what's visible now, cut into thin columns that run down the glass.
function pageCopy() {
  const copy = document.createElement("div");
  copy.style.cssText = `position:absolute;inset:0;background:${getComputedStyle(document.body).background}`;
  const flow = document.createElement("div");
  const box = document.body.getBoundingClientRect();
  flow.style.cssText = `position:absolute;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`;
  const keep = (el) => !el.matches("script, style, link, iframe, .ds-own") && getComputedStyle(el).display !== "none";
  // Leaves out everything off the screen, so a long page stays light on a phone
  const clone = (el) => {
    const out = el.cloneNode(false);
    if (el instanceof SVGSVGElement) return el.cloneNode(true);
    for (const child of el.childNodes) {
      if (child.nodeType !== 1) { out.append(child.cloneNode()); continue; }
      if (!keep(child)) continue;
      const r = child.getBoundingClientRect();
      if (r.height && (r.top > innerHeight + 60 || r.bottom < -60)) {
        const gap = child.cloneNode(false); gap.style.boxSizing = "border-box"; gap.style.height = `${child.offsetHeight ?? r.height}px`; gap.style.visibility = "hidden"; out.append(gap);
      } else out.append(clone(child));
    }
    return out;
  };
  for (const el of document.body.children) {
    if (!keep(el)) continue;
    (getComputedStyle(el).position === "fixed" ? copy : flow).append(clone(el));
  }
  copy.prepend(flow);
  return copy;
}
function strips(host) {
  const copy = pageCopy(), n = Math.max(24, Math.min(48, Math.round(innerWidth / 11))), w = 100 / n, list = [];
  // How late each column starts: long waves with a little roughness, so it runs in drips
  const waves = [[rand(1, 2), 0.5], [rand(3, 4.5), 0.35], [rand(7, 9), 0.2]].map(([f, size]) => [f * Math.PI * 2, size, rand(0, 6.3)]);
  for (let i = 0; i < n; i += 1) {
    const s = document.createElement("div"); s.className = "ds-strip";
    s.style.clipPath = `inset(0 ${Math.max(0, 100 - (i + 1) * w - 0.05)}% 0 ${i * w}%)`;
    s.append(i === n - 1 ? copy : copy.cloneNode(true));
    host.append(s);
    const lag = Math.max(0, Math.min(1, 0.5 + waves.reduce((sum, [f, size, at]) => sum + Math.sin((i / n) * f + at) * size, 0) * 0.55 + rand(-0.04, 0.04)));
    list.push({ el: s, lag });
  }
  return list;
}
// Down (the screen runs away) or back up.
function run(list, ms, up) {
  return Promise.all(list.map(({ el, lag }) => {
    const delay = lag * ms * 0.42;
    const frames = [
      { transform: "translateY(0) scaleY(1)", easing: "cubic-bezier(.6,0,.9,.6)" },
      { transform: `translateY(${2 + (1 - lag) * 8}vh) scaleY(${1.5 + (1 - lag) * 0.7})`, offset: 0.5, easing: "cubic-bezier(.5,0,.8,.5)" },
      { transform: "translateY(112vh) scaleY(3)" },
    ];
    const a = el.animate(frames, { duration: ms - delay, delay: up ? 0 : delay, fill: "both", direction: up ? "reverse" : "normal" });
    return a.finished.catch(() => {});
  }));
}

let scene = null;
export const deathSceneShowing = () => Boolean(scene);

export async function melt() {
  build();
  if (scene) scene.remove();
  if (sound.ctx) tonePair ||= await makeTone().catch(() => null);
  ungarble();
  const layer = document.createElement("div"); layer.className = "ds-scene ds-own";
  layer.innerHTML = `<div class="ds-black"></div><img class="ds-skull" src="${SKULL}" alt="">`;
  const list = strips(layer);
  document.body.append(layer);
  scene = layer;
  cutSound(true);
  playTone("down", DEATH_SCENE.meltMs / 1000);
  setTimeout(() => setGlitch(0), 500); // the last glitches run down with it
  await run(list, DEATH_SCENE.meltMs, false);
  setGlitch(0);
  list.forEach((s) => s.el.remove());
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

export function roll(roller, { sides, title = "Death save", subtitle = "" }) {
  document.body.classList.add("ds-rolling");
  return new Promise((resolve) => {
    roller.rollPool({
      sides, title, subtitle, fusion: false, slow: DEATH_SCENE.slow, colors: sides.map(() => DEATH_SCENE.grey),
      onSettled: (results) => { roller.stop(); document.body.classList.remove("ds-rolling"); resolve(results); },
    });
  });
}

function clear() { scene?.remove(); scene = null; document.body.classList.remove("ds-rolling", "ds-over"); }

export async function revive() {
  if (!scene) return;
  const list = strips(scene);
  scene.querySelector(".ds-skull").classList.remove("on");
  playTone("up", DEATH_SCENE.reviveMs / 1000);
  await run(list, DEATH_SCENE.reviveMs, true);
  clear();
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
