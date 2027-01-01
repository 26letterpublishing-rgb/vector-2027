// The Network terminal look for the menu, campaign setup and character creation
// (Jason, 2026-12-01; approved on 03 Other Resources/Main Menu/network-menu.html).
// - Background: very faint near-black static and small dark-green characters that
//   flash up at random spots about once a second.
// - Sound: a barely-there pulsing hum, quiet 8-bit computer alerts now and then,
//   the Black Market's "tink" per typed character, a soft double tick on choosing.
// - Text types itself out: every character's space is held from the start (so no
//   letter ever moves), each line starts at its own random moment and speed, now and
//   then stalling; a paragraph's sentences type at the same time.
// - Changing screens: everything vanishes at random, a short pause, then the next
//   screen types in. No flash, no loading.
import { sound } from "./sound.js";

const rand = (a, b) => a + Math.random() * (b - a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const GIB = "ΛΣΞΨΩ#%&@$/\\|<>{}[]=+*~^01:;ЖЯҜΘ¤§";
export const gib = () => GIB[Math.floor(Math.random() * GIB.length)];

// ---------------------------------------------------------------- sound ---
let humOn = false, alertTimer = null, alertsMuted = false;
// The title song easter egg (ui/titlesong.js) takes over the background alerts while it plays.
export function muteAlerts(on) { alertsMuted = Boolean(on); }
// The background alerts: [frequency, seconds] (0 = a gap). The title song morphs from these.
export const ALERTS = [[[1568, 0.05], [1318, 0.05]], [[988, 0.04], [988, 0.04], [1480, 0.08]], [[2093, 0.03], [0, 0.05], [2093, 0.03]], [[784, 0.06], [1175, 0.1]], [[1760, 0.02], [1568, 0.02], [1397, 0.02], [1318, 0.05]]];
const ready = () => sound.ready() && sound.master;
function tone(t, f, dur, { type = "square", peak = 0.04, to = null, dest = null } = {}) {
  const ctx = sound.ctx, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.setValueAtTime(peak, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(dest || sound.master); o.start(t); o.stop(t + dur + 0.02);
}
let lastTink = 0;
// The Black Market's typing tink (one at a time even when many lines type at once)
export function tink() {
  if (!ready()) return;
  const now = performance.now();
  if (now - lastTink < 28) return;
  lastTink = now;
  const ctx = sound.ctx, t = ctx.currentTime + 0.003, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "square"; o.frequency.setValueAtTime(rand(3600, 4500), t); o.frequency.exponentialRampToValueAtTime(3000, t + 0.022);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
  o.connect(g).connect(sound.master); o.start(t); o.stop(t + 0.04);
}
// A logo cell locking into place (the VECTOR title, the 26 mark): the typing tink, much deeper (Jason, 2026-12-04)
let lastThunk = 0;
export function thunk() {
  if (!ready()) return;
  const now = performance.now();
  if (now - lastThunk < 45) return;
  lastThunk = now;
  const ctx = sound.ctx, t = ctx.currentTime + 0.003, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "square"; o.frequency.setValueAtTime(rand(420, 560), t); o.frequency.exponentialRampToValueAtTime(300, t + 0.05);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(g).connect(sound.master); o.start(t); o.stop(t + 0.07);
}
// Choosing something: two quick high ticks
export function chooseTick() {
  if (!ready()) return;
  const t = sound.ctx.currentTime + 0.01;
  tone(t, 2400, 0.018, { peak: 0.03 });
  tone(t + 0.045, 1800, 0.022, { peak: 0.022 });
}
// The intro's flash: a rising "woooop" and a soft high ping
export function swell() {
  if (!ready()) return;
  const t = sound.ctx.currentTime;
  tone(t, 110, 0.7, { type: "sawtooth", to: 880, peak: 0.02 });
  tone(t + 0.66, 1760, 0.3, { type: "triangle", peak: 0.03 });
}
// An Attribute fading into the sheet (the first-run tutorial): a soft rising blip, higher for each one
export function blip(i = 0) {
  if (!ready()) return;
  const t = sound.ctx.currentTime + 0.01, f = 520 * Math.pow(2, i / 6);
  tone(t, f, 0.09, { type: "triangle", to: f * 1.5, peak: 0.05 });
  tone(t + 0.08, f * 2, 0.12, { type: "sine", peak: 0.025 });
}
// The hum (Music volume) and the background alerts (Effects volume), once sound is on
export function startAmbience() {
  if (humOn || !ready() || !sound.music) return;
  humOn = true;
  const ctx = sound.ctx, hum = ctx.createGain(); hum.gain.value = 0;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420;
  // The hum plays only on the terminal screens: it fades out on the others (the GM lobby, the player's
  // waiting screen) and back in on return (Jason, 2026-12-01: still heard it after the opening screens).
  const fade = ctx.createGain(); fade.gain.value = 1;
  hum.connect(lp).connect(fade).connect(sound.music);
  // body.hum keeps it going off the terminal screens: the first-run tutorial (Jason, 2026-12-02), which
  // ends with it fading out slowly as "Welcome to Vector" fades away.
  let lit = true, wasHum = false;
  const follow = () => {
    // body.hush cuts it at once (the tutorial's black "Welcome to Vector." screen: only the typing is heard)
    const hush = document.body.classList.contains("hush");
    const hum = document.body.classList.contains("hum"), on = !hush && (hum || document.body.classList.contains("term"));
    const slow = wasHum && !hum;
    wasHum = hum;
    if (on === lit) return;
    lit = on;
    const t = ctx.currentTime;
    fade.gain.cancelScheduledValues(t); fade.gain.setValueAtTime(fade.gain.value, t);
    fade.gain.linearRampToValueAtTime(on ? 1 : 0, t + (on ? 2 : hush ? 0.04 : slow ? 3.5 : 1.2));
  };
  new MutationObserver(follow).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  follow();
  for (const [f, a] of [[55, 1], [55.6, 0.8], [110, 0.5], [165.3, 0.25]]) {
    const o = ctx.createOscillator(); o.type = f > 100 ? "sawtooth" : "sine"; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.value = a * 0.03; o.connect(g).connect(hum); o.start();
  }
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.28;
  const lg = ctx.createGain(); lg.gain.value = 0.35; lfo.connect(lg).connect(hum.gain); lfo.start();
  hum.gain.setValueAtTime(0, ctx.currentTime); hum.gain.linearRampToValueAtTime(0.6, ctx.currentTime + 4);
  const next = () => {
    if (!alertsMuted && ready() && document.body.classList.contains("term") && !document.body.classList.contains("hush") && !document.querySelector("[data-term-quiet]")) {
      const pat = ALERTS[Math.floor(Math.random() * ALERTS.length)];
      let t = sound.ctx.currentTime + 0.02;
      for (const [f, d] of pat) { if (f) tone(t, f, d, { peak: 0.05 }); t += d + 0.03; }
    }
    alertTimer = setTimeout(next, rand(5000, 12000));
  };
  alertTimer = setTimeout(next, rand(3000, 7000));
}

// ----------------------------------------------------------- background ---
let bgOn = false, glyphBox = null, glitchRate = 1, staticBoost = 1, glitchBeat = false;
// The title song easter egg (ui/titlesong.js) changes how many glitch glyphs appear (1 = normal, 2 = twice as many)
// and how strong the static is, and drops glyphs of its own.
export function setGlitchRate(r) { glitchRate = Math.max(0.1, r); }
export function setStaticBoost(b) { staticBoost = Math.max(0, b); }
// While the title song plays, the background glitches come on its beat (Jason) instead of at random: the random
// ones pause and the song drops them itself.
export function setGlitchBeat(on) { glitchBeat = Boolean(on); }
// Where text and pictures are on screen (cached for half a second): the music's glitches keep clear of them
// (Jason: "can't appear behind any other text on screen (sometimes you can't see them)").
let rectsAt = 0, rects = [];
function textRects() {
  if (performance.now() - rectsAt < 500) return rects;
  rectsAt = performance.now(); rects = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (!n.nodeValue.trim() || n.parentElement?.closest(".term-glyphs, script, style, [hidden]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const range = document.createRange();
  while (walker.nextNode()) { range.selectNodeContents(walker.currentNode); for (const r of range.getClientRects()) if (r.width && r.height) rects.push(r); }
  document.querySelectorAll(".term-logo, .term-sig-mark, .term-sig-clean, img, button, input").forEach((el) => {
    if (el.closest("[hidden]")) return;
    const r = el.getBoundingClientRect(); if (r.width && r.height) rects.push(r);
  });
  return rects;
}
function clearSpot(size) {
  const W = window.innerWidth, H = window.innerHeight, pad = 6;
  for (let i = 0; i < 30; i++) {
    const x = W * rand(0.02, 0.96), y = H * rand(0.02, 0.94);
    const hit = textRects().some((r) => x + size + pad > r.left && x - pad < r.right && y + size + pad > r.top && y - pad < r.bottom);
    if (!hit) return [x, y];
  }
  return null;
}
// One glitch glyph at a random spot. hot: a little brighter than the rest. big: a larger one (the 1:20 burst).
// clear: keep off text and pictures (the title song's own glitches).
export function spawnGlitch({ hot = false, big = false, life = 400, clear = false } = {}) {
  if (!glyphBox || !document.body.classList.contains("term") || document.hidden) return;
  const size = big ? rand(22, 60) : rand(10, 23);
  const spot = clear ? clearSpot(size) : null;
  if (clear && !spot) return;
  const s = document.createElement("span");
  s.textContent = gib();
  if (hot) s.className = "hot";
  if (spot) { s.style.left = `${spot[0]}px`; s.style.top = `${spot[1]}px`; }
  else { s.style.left = `${rand(2, 96)}vw`; s.style.top = `${rand(2, 94)}vh`; }
  s.style.fontSize = `${size}px`;
  // A glyph that lives longer than the usual 0.4 s holds and then fades over its whole life (it would vanish in 0.33 s)
  if (life > 450) s.style.animation = `termGlyphHold ${life}ms linear both`;
  glyphBox.append(s);
  setTimeout(() => s.remove(), life);
}
export function startBackground() {
  if (bgOn) return;
  bgOn = true;
  const cv = document.createElement("canvas"); cv.className = "term-static"; cv.width = 160; cv.height = 100; cv.setAttribute("aria-hidden", "true");
  const glyphs = document.createElement("div"); glyphs.className = "term-glyphs"; glyphs.setAttribute("aria-hidden", "true");
  document.body.prepend(cv, glyphs);
  glyphBox = glyphs;
  const g = cv.getContext("2d"), img = g.createImageData(160, 100);
  setInterval(() => {
    if (!document.body.classList.contains("term")) return;
    for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = v * 0.3; img.data[i + 1] = v * 0.45; img.data[i + 2] = v * 0.32; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0);
    cv.style.opacity = staticBoost === 1 ? "" : String(0.018 * staticBoost);
  }, 80);
  const stray = () => {
    if (!glitchBeat) spawnGlitch();
    // About once a second, at random (more often while the title song turns the glitches up)
    setTimeout(stray, Math.min(3000, -Math.log(1 - Math.random()) * 1000) / glitchRate);
  };
  stray();
}

// -------------------------------------------------------------- typing ---
let run = 0; // bumps when the screen changes or redraws: older typing stops
export const typingRun = () => run;
// Once three questions are answered, every page finishes 2 seconds sooner (Jason)
let answered = 0;
export const countAnswer = () => { answered += 1; };
const cut = () => (answered >= 3 ? 2000 : 0);

// Wrap a text node's characters in hidden spans (the space is held; nothing moves later)
function wrapText(node) {
  const text = node.nodeValue;
  // One wrapper per text node, so a flex or grid parent still sees a single piece of text
  const wrap = document.createElement("span"), chars = [];
  wrap.className = "chw";
  for (const c of text) {
    const s = document.createElement("span"); s.className = "ch"; s.textContent = c;
    wrap.append(s); chars.push(s);
  }
  node.replaceWith(wrap);
  return chars;
}
const SKIP = "script,style,textarea,select,option,svg,canvas,input,[data-no-type]";
function textNodes(rootEl) {
  const out = [];
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (!n.nodeValue.trim() || n.parentElement?.closest(SKIP) || n.parentElement?.classList.contains("ch") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  while (walker.nextNode()) out.push(walker.currentNode);
  return out;
}
async function reveal(chars, text, myRun, { delay, speed, end = 0, pace = 1 }) {
  delay *= pace; speed *= pace;
  await sleep(delay);
  for (let i = 0; i < chars.length; i++) {
    if (myRun !== run) { chars.slice(i).forEach((c) => { c.classList.add("on"); c.classList.remove("cur"); }); return; }
    chars[i].classList.remove("cur"); chars[i].classList.add("on");
    if (chars[i + 1]) chars[i + 1].classList.add("cur");
    if (text[i] !== " ") tink();
    let wait = speed * rand(0.6, 1.4);
    // A deadline (the questionnaires: all text in within 6 seconds, Jason) speeds the rest up to fit
    const left = chars.length - i - 1, budget = end ? end - performance.now() : Infinity;
    if (end && left > 0) wait = Math.min(wait, Math.max(0, budget / left));
    await sleep(wait);
    const roomy = !end || budget > left * speed * 1.5;
    if (roomy && Math.random() < 0.05) await sleep(rand(250, 900) * pace); // now and then a line hangs a moment too long
    if (roomy && text[i] === "." && text[i + 1] === ".") await sleep(rand(120, 380) * pace);
  }
  chars[chars.length - 1]?.nextSibling?.classList?.remove("cur");
}
// A paragraph: its sentences type at the same time, each from its own random start
async function revealParagraph(chars, text, myRun, firstDelay, end = 0, pace = 1) {
  const ranges = [];
  let start = 0;
  for (const m of text.matchAll(/[.!?](\s|$)/g)) { ranges.push([start, m.index + 1]); start = m.index + 2; }
  if (start < text.length) ranges.push([start, text.length]);
  await Promise.all(ranges.map(([a, b]) => reveal(chars.slice(a, b), text.slice(a, b), myRun, { delay: Math.max(0, Math.min(firstDelay + rand(0, 2900) - cut(), end ? 3000 : Infinity)), speed: rand(45, 110), end, pace })));
}

// Type out everything in a freshly drawn screen. `instant`: show it all at once (a redraw
// of the same screen). Returns when the typing is done.
// The pixel font must be in before anything shows, or letters already on screen would shift when it arrives
let fontWait = null;
const fontsReady = () => (fontWait ||= Promise.race([document.fonts?.load("1em \"Press Start 2P\"").catch(() => {}) || Promise.resolve(), sleep(2500)]));
// pace: scales every wait (character creation types 15% faster: pace 0.85, Jason 2026-12-04).
export async function typeScreen(rootEl, { instant = false, slowStart = false, within = 0, pace = 1 } = {}) {
  const myRun = ++run;
  const jobs = [];
  const nodes = textNodes(rootEl), wrapped = [];
  for (const node of nodes) wrapped.push([node.nodeValue, wrapText(node)]);
  if (!instant) await fontsReady();
  const end = within ? performance.now() + within : 0;
  for (const [text, chars] of wrapped) {
    if (instant) { chars.forEach((c) => c.classList.add("on")); continue; }
    if (myRun !== run) { chars.forEach((c) => c.classList.add("on")); continue; }
    const delay = Math.max(0, rand(slowStart ? 900 : 0, slowStart ? 3600 : 1800) - cut());
    if (text.length > 90) jobs.push(revealParagraph(chars, text, myRun, delay, end, pace));
    else jobs.push(reveal(chars, text, myRun, { delay: end ? Math.min(delay, 2500) : delay, speed: rand(55, 130), end, pace }));
  }
  await Promise.all(jobs);
}
// Type one element's text in (e.g. a description that changed), deleting what was there first.
export async function retype(el, oldText) {
  const myRun = run;
  if (oldText) {
    const holder = el.cloneNode(false); holder.textContent = oldText;
    const newNodes = [...el.childNodes];
    el.replaceChildren(...holder.childNodes);
    const oldChars = textNodes(el).flatMap(wrapText);
    oldChars.forEach((c) => c.classList.add("on"));
    await vanish(oldChars);
    if (myRun !== run) return;
    el.replaceChildren(...newNodes);
  }
  for (const node of textNodes(el)) {
    const text = node.nodeValue, chars = wrapText(node);
    if (text.length > 90) revealParagraph(chars, text, myRun, 0);
    else reveal(chars, text, myRun, { delay: rand(0, 300), speed: rand(50, 90) });
  }
}
// Random characters vanish all through, quickly (about half a second)
async function vanish(chars) {
  const list = [...chars].sort(() => Math.random() - 0.5);
  const per = Math.max(1, Math.ceil(list.length / 28));
  for (let i = 0; i < list.length; i += per) { list.slice(i, i + per).forEach((c) => (c.className = "ch")); await sleep(16); }
}
// Leaving a screen: everything typed vanishes at random; pictures and boxes go with it
export async function clearScreen(rootEl) {
  run += 1;
  rootEl.classList.add("term-clearing");
  await vanish(rootEl.querySelectorAll(".ch.on, .ch.cur"));
}

// ------------------------------------------------------- the VECTOR logo ---
// Chunky 5-pixel-tall letters (like the result text), solid squares. Each letter
// arrives at its own moment: gibberish, then angled shapes, then solid; the last
// tenth of it takes a long time, glitching, before it locks in.
const LETTERS = {
  V: ["#...#", "#...#", "#...#", ".#.#.", "..#.."], E: ["####", "#...", "###.", "#...", "####"], C: [".###", "#...", "#...", "#...", ".###"],
  T: ["###", ".#.", ".#.", ".#.", ".#."], O: [".##.", "#..#", "#..#", "#..#", ".##."], R: ["###.", "#..#", "###.", "#.#.", "#..#"],
};
const WORD = [..."VECTOR"];
const W = WORD.reduce((n, L) => n + LETTERS[L][0].length, 0) + WORD.length - 1, H = 5;
// onDone: called once every cell has locked in (the title song easter egg counts from there).
// opts.late: when the slowest tenth of the cells lock in (ms; default 5-14 s). The title song preview uses a
// quicker logo (Jason: "Have the logo appear 8 seconds sooner").
export function logoCanvas(onDone = null, { late, pixel = false } = {}) {
  // Once the title song has turned VECTOR into the vector logo it stays so (Jason: "once the logo changes it doesn't
  // change back"): kept in memory, like the red ZOMBIEMOUSE.
  // (pixel: always the pixel logo, without touching that memory; the end credits use it)
  if (logoVec && !pixel) { const svg = vectorLogo(); if (onDone) setTimeout(onDone, 0); return svg; }
  const cv = document.createElement("canvas"); cv.className = "term-logo"; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "Vector");
  const dpr = Math.min(2, window.devicePixelRatio || 1), px = Math.min(window.innerWidth * 0.84, 500);
  cv.width = Math.round(px * dpr); cv.height = Math.round((px * H) / W * dpr);
  cv.style.aspectRatio = `${W} / ${H}`; // a shape, not a fixed height: turning the phone and back must not stretch it (Jason, 2026-12-30)
  buildLogo(cv, onDone, late);
  return cv;
}
// The clean vector VECTOR (Jason's "A7", 2026-12-07; drawn on vector-logo-options.html): jagged slanted letters,
// a big hard-leaning V with a thin line joining its top tips and a thin cut from its centre gap down to its point,
// E and C without spurs, and a solid, perfectly round O. The title song swaps the pixel logo for it at 1:20.
export const VEC = {
  V: "M-8 -16 L26 2 L44 66 L64 4 L96 -8 L58 102 L48 132 L38 102 Z",
  VLINE: "M-8 -16 L96 -8 L89.6 -5.6 L-3.46 -13.6 Z",
  VCUT: "M43.2 60 L44.9 60 L48.9 133 L47.1 133 Z",
  E: "M2 0 L92 -4 L84 20 L34 22 L32 40 L70 38 L64 60 L30 62 L28 78 L84 76 L76 100 L-6 102 Z",
  C: "M8 0 L92 -4 L84 22 L36 24 L28 76 L76 74 L68 100 L-4 102 Z",
  T: "M-6 -2 L102 -16 L90 14 L62 16 L52 102 L42 136 L30 104 L36 18 L6 20 Z",
  R: "M0 0 L80 -8 L98 10 L90 46 L72 56 L106 128 L68 104 L46 62 L32 63 L26 106 L-8 118 Z M36 20 L72 16 L68 40 L34 43 Z",
};
// VICTORY! at the end of a fight, in the same lettering (Jason, 2026-12-24): the logo's own V, C, T, O and R, plus an
// I and a Y drawn to match. (Used by ui/music.js; it doesn't touch the menu logo's memory.)
const VEC_I = "M4 0 L48 -4 L38 48 L34 100 L-6 104 L2 46 Z";
const VEC_Y = "M-8 -14 L26 0 L46 42 L66 -2 L104 -18 L70 58 L58 102 L46 138 L36 104 L38 68 Z";
// The word runs from -31 to 648 with its outline: centered, with room for the V's tip on a phone even when the card
// pumps to 114%. The outline is a dark copy of the whole word underneath, so no letter's edge covers its neighbor.
export function vectorVictory() {
  const id = `vecCut${++vecIds}`, p = (d) => `<path fill-rule="evenodd" d="${d}"/>`, at = (x, inner) => `<g transform="translate(${x} 0)">${inner}</g>`;
  const word = (v) => `<g transform="skewX(-10)">
      <g transform="translate(-6 -30) skewX(-18) scale(1.3)">${v}${p(VEC.VLINE)}</g>
      ${at(104, p(VEC_I))}${at(160, p(VEC.C))}${at(252, p(VEC.T))}
      <g transform="translate(344 0) skewX(10)"><circle cx="36" cy="51" r="53"/></g>
      ${at(436, p(VEC.R))}${at(534, p(VEC_Y))}
    </g>`;
  return `<svg class="ko-logo" viewBox="-58 -52 733 176" role="img" aria-label="Victory" fill="${LOGO_PAL.solid}">
    <defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-40" y="-40" width="200" height="200">
    <rect x="-40" y="-40" width="200" height="200" fill="#fff"/><path d="${VEC.VCUT}" fill="#000"/></mask></defs>
    <g class="ko-outline" fill="#04100a" stroke="#04100a" stroke-width="15" stroke-linejoin="miter" stroke-miterlimit="3">${word(p(VEC.V))}</g>
    ${word(`<g mask="url(#${id})">${p(VEC.V)}</g>`)}
  </svg>`;
}
let vecIds = 0, logoVec = false;
// The title song preview's Restart starts over with the pixel logo (Jason: "When I click reset in the preview the logo
// doesn't change back to the pixel version").
export function resetVectorLogo() { logoVec = false; }
export function vectorLogo() {
  logoVec = true;
  const id = `vecCut${++vecIds}`, fill = LOGO_PAL.solid;
  const p = (d, extra = "") => `<path fill="${fill}" fill-rule="evenodd" d="${d}"${extra}/>`;
  const at = (i, inner) => `<g data-l transform="translate(${i * 92} 0)">${inner}</g>`;
  // Same width and height as the pixel logo, so nothing below it moves; the V, T and R reach past the box.
  const h = 112, w = (h * W) / H;
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "term-logo term-logo-vec"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Vector");
  svg.setAttribute("viewBox", `${272 - w / 2} -4 ${w} ${h}`);
  svg.style.aspectRatio = `${W} / ${H}`; svg.style.overflow = "visible";
  svg.innerHTML = `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-40" y="-40" width="200" height="200">
    <rect x="-40" y="-40" width="200" height="200" fill="#fff"/><path d="${VEC.VCUT}" fill="#000"/></mask></defs>
    <g transform="skewX(-10)">
      <g data-l transform="translate(-6 -30) skewX(-18) scale(1.3)"><g mask="url(#${id})">${p(VEC.V)}</g>${p(VEC.VLINE)}</g>
      ${at(1, p(VEC.E))}${at(2, p(VEC.C))}${at(3, p(VEC.T))}
      <g data-l transform="translate(368 0) skewX(10)"><circle cx="36" cy="51" r="53" fill="${fill}"/></g>
      ${at(5, p(VEC.R))}
    </g>`;
  // "Visually messy" while the screen is red (like the pixel logo's): at random a letter jumps a little, for a frame.
  const base = [...svg.querySelectorAll("[data-l]")].map((g) => g.getAttribute("transform"));
  let lastMess = 0;
  svg.messy = (level) => {
    // (every 90 ms, like the pixel logo's mess; back to clean at once at 0)
    if (level > 0 && performance.now() - lastMess < 90) return;
    lastMess = performance.now();
    svg.querySelectorAll("[data-l]").forEach((g, i) => {
      const hit = level > 0 && Math.random() < level * 1.5;
      g.setAttribute("transform", hit ? `translate(${(Math.random() * 2 - 1) * 6} ${(Math.random() * 2 - 1) * 3}) ${base[i]}` : base[i]);
    });
  };
  return svg;
}
function buildLogo(cv, onDone, late) {
  const cells = [];
  let x0 = 0;
  WORD.forEach((L) => {
    const start = rand(0, 1300);
    LETTERS[L].forEach((row, y) => [...row].forEach((ch, x) => cells.push(logoCell(x0 + x, y, ch !== ".", start))));
    x0 += LETTERS[L][0].length + 1;
  });
  formCells(cv, W, cells, { done: onDone, early: true, ...(late ? { late } : {}) });
}
const logoCell = (x, y, on, start, fin = "#") => {
  const tGib = start + rand(0, 350);
  return { x, y, on, fin, tGib, tAng: tGib + rand(500, 1100), tSolid: tGib + rand(1300, 2100), tOff: tGib + rand(500, 1100) };
};
// The colors of each stage: dark gibberish (empty cells), gibberish, angled shapes, solid
const LOGO_PAL = { off: "#145c33", gib: "#2c9a5a", ang: "#3cc46e", solid: "#4ade80" };
// Gibberish, then angled shapes, then each cell's final shape; the last tenth glitches a long time
function formCells(cv, cols, cells, { pal = LOGO_PAL, late = [5000, 14000], early = false, done: onDone = null } = {}) {
  const g = cv.getContext("2d"), cs = cv.width / cols;
  const onCells = cells.filter((c) => c.on).sort((a, b) => a.tSolid - b.tSolid);
  onCells.slice(Math.floor(onCells.length * 0.9)).forEach((c) => { c.late = true; c.tSolid = rand(...late); });
  let glyphs = cells.map(gib), angs = cells.map(() => "#/\\LJ"[Math.floor(Math.random() * 5)]), lastSwap = 0;
  const shape = (ch, x, y, color) => {
    const X = x * cs, Y = y * cs, s = cs;
    g.fillStyle = color; g.beginPath();
    if (ch === "#") g.rect(X, Y, s, s);
    else if (ch === "/") { g.moveTo(X + s, Y); g.lineTo(X + s, Y + s); g.lineTo(X, Y + s); }
    else if (ch === "\\") { g.moveTo(X, Y); g.lineTo(X + s, Y + s); g.lineTo(X, Y + s); }
    else if (ch === "L") { g.moveTo(X, Y); g.lineTo(X + s, Y); g.lineTo(X + s, Y + s); }
    else { g.moveTo(X, Y); g.lineTo(X + s, Y); g.lineTo(X, Y + s); }
    g.closePath(); g.fill();
  };
  const ring = () => { if (cv.isConnected && !cv.closest("[hidden]")) thunk(); };
  const t0 = performance.now();
  const frame = (now) => {
    if (!cv.isConnected && now - t0 > 500) return;
    const t = now - t0;
    if (t - lastSwap > 90) { lastSwap = t; glyphs = glyphs.map((c) => (Math.random() < 0.5 ? gib() : c)); if (Math.random() < 0.5) angs = angs.map((c) => (Math.random() < 0.3 ? "#/\\LJ"[Math.floor(Math.random() * 5)] : c)); }
    g.clearRect(0, 0, cv.width, cv.height);
    g.font = `${cs * 0.8}px "Press Start 2P", monospace`; g.textAlign = "center"; g.textBaseline = "middle";
    let done = true;
    cells.forEach((c, i) => {
      if (t < c.tGib) { done = false; return; }
      const cx = c.x * cs + cs / 2, cy = c.y * cs + cs / 2;
      if (!c.on) { if (t < c.tOff) { done = false; g.fillStyle = pal.off; g.fillText(glyphs[i], cx, cy); } return; }
      // early: it also sounds as the cell first shows, not only as it locks, so the sound starts with the picture
      if (early && !c.shown) { c.shown = true; ring(); }
      if (t < c.tAng) { done = false; g.fillStyle = pal.gib; g.fillText(glyphs[i], cx, cy); }
      else if (t < c.tSolid) {
        done = false;
        if (c.late && Math.random() < 0.82) shape(c.fin, c.x, c.y, pal.solid);
        else if (c.late && Math.random() < 0.5) { g.fillStyle = pal.gib; g.fillText(glyphs[i], cx, cy); }
        else shape(angs[i], c.x, c.y, pal.ang);
      } else { shape(c.fin, c.x, c.y, pal.solid); if (!c.rang) { c.rang = true; ring(); } }
    });
    if (!done) requestAnimationFrame(frame);
    else onDone?.();
  };
  requestAnimationFrame(frame);
  // Once formed, the logo can be made "visually messy" (the title song's red, Jason 2026-12-07: "have the title
  // Vector slightly glitch, similar to how it was formed. Nothing too drastic"): level 0-1 is the share of its cells
  // that flicker back to gibberish or angled shapes for a moment. 0 draws it clean again.
  let messy = 0, messyRaf = 0, lastMess = 0;
  const messFrame = (now) => {
    if (!cv.isConnected) return;
    if (now - lastMess > 90) {
      lastMess = now;
      glyphs = glyphs.map((c) => (Math.random() < 0.5 ? gib() : c));
      g.clearRect(0, 0, cv.width, cv.height);
      g.font = `${cs * 0.8}px "Press Start 2P", monospace`; g.textAlign = "center"; g.textBaseline = "middle";
      cells.forEach((c, i) => {
        if (!c.on) {
          if (Math.random() < messy * 0.15) { g.fillStyle = pal.off; g.fillText(glyphs[i], c.x * cs + cs / 2, c.y * cs + cs / 2); }
          return;
        }
        const r = Math.random();
        if (r < messy * 0.5) { g.fillStyle = pal.gib; g.fillText(glyphs[i], c.x * cs + cs / 2, c.y * cs + cs / 2); }
        else if (r < messy) shape("#/\\LJ"[Math.floor(Math.random() * 5)], c.x, c.y, pal.ang);
        else shape(c.fin, c.x, c.y, pal.solid);
      });
    }
    if (messy > 0) messyRaf = requestAnimationFrame(messFrame);
  };
  cv.messy = (level) => {
    const was = messy;
    messy = Math.max(0, Math.min(1, level));
    if (messy > 0 && !was) messyRaf = requestAnimationFrame(messFrame);
    if (!messy && was) { cancelAnimationFrame(messyRaf); lastMess = 0; messFrame(performance.now()); }
  };
}

// ------------------------------------------- the 26 Letter Publishing mark ---
// Jason, 2026-12-02: his company's logo signs the main menu's bottom-left corner, small and dimmer
// than VECTOR. The mark forms the way the VECTOR logo does, then "LETTER PUBLISHING" types out
// below it. Once per page load; after that it is simply there. Sampled from img/26-letter-publishing.jpg
// (24 x 24 cells; / \ L J are the half-cell triangles of formCells' shapes).
const SIG_MARK = ["\\....................../", "#\\..................../#", "##......................", "........................", "........................",
  "......................./", "/###\\.................##", "####J................###", "####....\\...........LL##", "###J....#\\..............",
  "###....###\\../J.........", "##.....####\\/#.....//...", "##....#####JL#.../####..", "#..../####J..L...######.", ".....####J.......######.",
  "....####J........#####J.", "...L###J..........####..", "........................", "........................", ".......................#",
  "###J.................###", "##J..................L##", "#J....................L#", "J......................L"];
const SIG_PAL = { off: "#0f4527", gib: "#1f7442", ang: "#2a9152", solid: "#33a861" };
let sig = null, sigFormed = false;
// After the title song easter egg, "ZOMBIEMOUSE" stays red (Jason, 2026-12-07: "Keep the name zombiemouse in red.
// Don't have it fade back to green at the end"). It starts green
// every time the page loads (Jason: "should start off green. Only after it becomes red does it stay"); once red it
// stays red until the page is reloaded.
let zombieRed = false;
// The title song preview's Restart turns it green again (Jason, 2026-12-07: "Yes, green too").
export function resetZombiemouse() { zombieRed = false; sig?.classList.remove("zm-red"); }
// At 3:05 in the title song the pixel 26 mark becomes a clean vector one, and stays so until the page reloads
// (Jason: "change that graphic from the pixel version used currently to a clean vector version and have it stay
// that way"). Traced from img/26-letter-publishing.jpg (also saved as img/26-letter-mark.svg).
export const MARK_PATH = "M-0.8 0.0L0.0 -0.4L0.7 0.0L38.7 38.0L33.0 39.5L30.0 39.6L17.0 42.6L8.0 45.6L0.0 48.8L-0.9 48.0ZM369.5 3.0L370.0 2.6L371.2 3.0L371.0 45.0L367.7 40.0L361.0 27.8L360.0 27.6L345.5 34.0L335.0 39.3L333.0 40.1L333.6 39.0ZM369.6 84.0L371.0 83.8L371.2 85.0L371.0 150.0L362.0 142.8L357.0 139.6L351.0 136.5L339.0 132.6L334.0 131.6L325.8 131.0L322.0 130.7L317.0 131.0L306.0 132.7L305.6 132.0L315.0 121.3L328.0 108.6L341.0 98.7L353.0 91.5L363.0 86.6ZM35.5 91.0L41.0 90.4L52.0 90.5L56.0 91.6L62.0 94.6L66.2 98.0L69.3 103.0L70.5 108.0L70.3 113.0L65.3 127.0L60.3 137.0L51.3 153.0L33.4 182.0L14.4 210.0L0.3 230.0L-0.7 230.0L-0.8 108.0L-0.6 107.0L2.0 104.6L14.0 97.7L27.0 92.8ZM126.6 127.0L127.0 126.6L128.0 127.3L186.0 185.3L187.0 185.5L231.0 141.5L232.0 140.6L232.4 141.0L227.6 152.0L224.7 160.0L221.7 170.0L219.6 179.0L217.7 190.0L217.4 196.0L216.6 200.0L216.5 215.0L216.0 215.5L187.0 186.4L186.0 186.4L170.5 202.0L114.0 258.4L107.0 259.5L95.0 259.6L49.0 259.6L47.7 259.0L70.3 228.0L91.2 197.0L103.3 178.0L111.2 164.0L119.5 147.0L124.2 135.0ZM303.0 177.0L310.0 176.7L317.0 177.7L321.0 178.8L328.0 181.7L334.0 185.5L337.0 188.0L343.5 195.0L347.3 201.0L350.5 209.0L352.3 219.0L352.3 224.0L351.3 231.0L349.5 237.0L345.5 245.0L341.0 251.0L334.0 257.5L328.0 261.3L320.0 264.5L312.0 266.0L305.0 266.3L298.0 265.3L294.0 264.2L287.0 261.3L282.0 258.2L278.0 255.0L271.5 248.0L267.7 242.0L264.5 234.0L262.7 224.0L262.7 219.0L263.7 212.0L265.5 206.0L269.5 198.0L274.0 192.0L281.0 185.5L287.0 181.7L295.0 178.5ZM369.8 291.0L371.0 290.5L371.2 292.0L371.2 369.0L370.0 369.5L344.5 344.0L316.6 316.0L317.0 315.6L327.0 314.3L335.0 312.3L348.0 307.2L358.0 301.4L363.0 297.5ZM-0.8 313.0L0.0 312.4L59.0 312.4L59.5 313.0L30.0 342.5L0.0 372.5L-0.8 372.0Z";
let markClean = false;
// The title song preview's Restart brings back the pixel mark (Jason: "the 26letterpublishing logo appears as it's
// vector version after reset").
export function resetCleanMark() { markClean = false; }
// Back to the title screen as it first was: pixel VECTOR, pixel 26 mark, green ZOMBIEMOUSE, so the title song plays
// again (Jason, 2026-12-07: if "back" or "Main menu" is clicked, "it takes you back to the screen totally reset, so
// the song and sequence will play again"). The preview's Restart uses it too; the real menu will when the song is in.
export function resetTitleLooks() { resetVectorLogo(); resetZombiemouse(); resetCleanMark(); }
function cleanMarkEl() {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "term-sig-clean"); svg.setAttribute("viewBox", "-1 -1 373 374"); svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(ns, "path"); p.setAttribute("d", MARK_PATH); p.setAttribute("fill", SIG_PAL.solid); p.setAttribute("fill-rule", "evenodd");
  svg.append(p);
  return svg;
}
// Swap to the clean mark: it flickers between the two a few times, then stays clean.
export function cleanSignatureMark() {
  if (markClean) return;
  markClean = true;
  const el = sig, cv = el?.querySelector(".term-sig-mark");
  if (!cv) return;
  const svg = el.querySelector(".term-sig-clean") || cleanMarkEl();
  if (!svg.isConnected) cv.after(svg);
  let n = 0;
  const flick = () => {
    const clean = n % 2 === 0 || n >= 7;
    svg.style.display = clean ? "" : "none"; cv.style.display = clean ? "none" : "";
    if (n++ < 7) setTimeout(flick, 50 + Math.random() * 70);
  };
  flick();
}
export function redZombiemouse() {
  zombieRed = true;
  sig?.classList.add("zm-red");
}
// The corner piece (built once, hidden until the menu shows it): the mark's canvas and the name below
function signature() {
  if (sig) return sig;
  sig = document.createElement("div"); sig.className = "term-sig"; sig.hidden = true;
  sig.setAttribute("role", "img"); sig.setAttribute("aria-label", "26 Letter Publishing");
  const cv = document.createElement("canvas"); cv.className = "term-sig-mark"; cv.setAttribute("aria-hidden", "true");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = cv.height = Math.round(SIG_MARK.length * 8 * dpr);
  const line = (cls, text) => {
    const d = document.createElement("div"); d.className = cls; d.setAttribute("aria-hidden", "true");
    // A space is a no-break space with a little extra room, so "LETTER PUBLISHING" never runs together (Jason).
    // "\n" starts a new line.
    let after = false; // the second line: "ZOMBIEMOUSE" (class zm)
    for (const c of text) {
      if (c === "\n") { d.append(document.createElement("br")); after = true; continue; }
      const s = document.createElement("span"); s.className = (c === " " ? "ch sp" : "ch") + (after ? " zm" : ""); s.textContent = c === " " ? " " : c; d.append(s);
    }
    return d;
  };
  // "A GAME BY ZOMBIEMOUSE" above the mark (Jason, 2026-12-02)
  sig.append(line("term-sig-by", "A GAME BY\nZOMBIEMOUSE"), cv, line("term-sig-name", "LETTERPUBLISHING"));
  if (zombieRed) sig.classList.add("zm-red");
  if (markClean) { cv.style.display = "none"; cv.after(cleanMarkEl()); }
  document.body.append(sig);
  return sig;
}
// Show or hide it (menu.js: only on the main menu). Nothing shows until it has started forming.
export function showSignature(on) { if (sig) sig.hidden = !on; }
// Form the mark, then type the name (or, with reduced motion, show it whole at once)
// "ZOMBIEMOUSE" glitches now and then (Jason, 2026-12-02): every few seconds 1–3 of its letters flicker
// through random glyphs for a moment, then settle back. Not with reduced motion.
function glitchZombiemouse(el) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const br = el.querySelector(".term-sig-by br");
  const letters = [];
  for (let n = br?.nextSibling; n; n = n.nextSibling) if (n.classList?.contains("ch")) letters.push(n);
  if (!letters.length) return;
  const real = letters.map((s) => s.textContent);
  const burst = async () => {
    if (!el.isConnected) return;
    if (!el.hidden && document.body.classList.contains("term")) {
      const picks = [...letters.keys()].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3));
      for (let f = 0; f < 4; f++) { for (const i of picks) letters[i].textContent = gib(); await sleep(rand(45, 90)); }
      for (const i of picks) letters[i].textContent = real[i];
    }
    setTimeout(burst, rand(2500, 7000));
  };
  setTimeout(burst, rand(1500, 4000));
}

// A new visit to the main menu: the signature starts over (it animates again after the menu types).
export function resetSignature() { sig?.remove(); sig = null; sigFormed = false; }

export function formSignature() {
  if (sigFormed) return;
  sigFormed = true;
  const el = signature(), cv = el.querySelector("canvas"), chars = [...el.querySelectorAll(".ch")];
  const by = [...el.querySelectorAll(".term-sig-by .ch")], name = [...el.querySelectorAll(".term-sig-name .ch")];
  el.hidden = false;
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const cells = [];
  SIG_MARK.forEach((row, y) => [...row].forEach((ch, x) => {
    const c = logoCell(x, y, ch !== ".", rand(0, 1300), ch);
    if (still) c.tGib = c.tAng = c.tSolid = c.tOff = 0;
    cells.push(c);
  }));
  // Patchy gibberish (Jason, 2026-12-02: the empty cells flickering all at once gave away that the mark is a
  // square): an empty cell only flickers when it hugs the shape (most of those) or sits in a stray patch.
  const solid = (x, y) => SIG_MARK[y]?.[x] != null && SIG_MARK[y][x] !== ".";
  const blobs = Array.from({ length: 5 }, () => [rand(2, 22), rand(2, 22), rand(1.2, 2.6)]);
  for (const c of cells) {
    if (c.on) continue;
    const hugs = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => solid(c.x + dx, c.y + dy)));
    const inBlob = blobs.some(([bx, by, r]) => Math.hypot(c.x - bx, c.y - by) < r);
    if (!(hugs ? Math.random() < 0.65 : inBlob ? Math.random() < 0.7 : Math.random() < 0.06)) c.tOff = c.tGib;
  }
  if (still) { formCells(cv, SIG_MARK.length, cells, { pal: SIG_PAL, late: [0, 0] }); chars.forEach((c) => c.classList.add("on")); return; }
  // Jason (2026-12-02): "A GAME BY ZOMBIEMOUSE" types first, then "LETTER PUBLISHING"; halfway through
  // that line the mark starts forming.
  const typeLine = async (list, at = () => {}) => {
    for (let i = 0; i < list.length; i++) {
      at(i);
      list[i].classList.remove("cur"); list[i].classList.add("on");
      if (list[i + 1]) list[i + 1].classList.add("cur");
      if (!el.isConnected) return; // the menu was left and came back: a new signature takes over
      if (!list[i].classList.contains("sp") && !el.hidden) tink();
      await sleep(rand(55, 130) * rand(0.6, 1.4));
    }
    list.at(-1)?.classList.remove("cur");
  };
  (async () => {
    await typeLine(by);
    await sleep(450);
    const half = Math.floor(name.length / 2);
    await typeLine(name, (i) => { if (i === half) formCells(cv, SIG_MARK.length, cells, { pal: SIG_PAL, late: [3000, 6500], early: true }); });
    if (el.isConnected) glitchZombiemouse(el);
  })();
}

// --------------------------------------------------------- status lines ---
// The dim lines at the top of each screen: a random pick each time (Jason's and Claude's).
export const STATUS = {
  title: ["> CHANNEL OPEN", "> HANDSHAKE ACCEPTED....... OK", "> AWAITING INSTRUCTION", "> SIGNAL....... CLEAN", "> NODE LINK....... STABLE",
    "> TRACE ROUTE....... SCRAMBLED", "> IDENTITY....... UNVERIFIED", "> PREDICTION ENGINE....... IDLE", "> NO ONE IS LISTENING. PROBABLY.",
    "> PACKET LOSS....... ACCEPTABLE", "> ENCRYPTION....... BORROWED", "> CAMERAS....... LOOKING ELSEWHERE", "> WELCOME BACK, ANOMALY",
    "> VECTOR SCORE......RISING", "> COMPUTATIONAL NODES......ACTIVE", "> NEURAL NETWORK.......SELF-AWARE",
    "> 01110111 01100101 01101100 01100011 01101111 01101101 01100101", "> 007•373•5963.......CHEAT CODE ACCEPTED", "> 270•558•1710....BEVERLY LOVES YOU.",
    "> AGENT 999054910.......ACTIVE", "> NETWORK ALGORITHM INTENTION DIALED IN"],
  host: ["> ROOM PROTOCOL....... READY", "> ALLOCATING SAFEHOUSE......", "> SWEEPING FOR BUGS....... CLEAN", "> GM CREDENTIALS....... ASSUMED",
    "> GAME MASTER ACCEPTED", "> HOST ALLOCATED", "> HOST IDENTIFIED", "> WELCOME CODEMASTER", "> CAMPAIGN CREATED"],
  join: ["> SCANNING FOR ROOMS......", "> LISTENING FOR A GM......", "> TUNING THE FREQUENCY......", "> FOLLOWING THE BREADCRUMBS......",
    "> ROOM CODE....GENERATING", "> GM....PROCRASTINATING", "> TPK IMMINENT", "> TURN BACK....WHILE YOU CAN!", "> DYSUTOPIAN OUTLIERS",
    "> THANKS FOR PLAYING", "> PREDICTABLE HUMAN DETECTED", "> VECTOR SCORE.... 35%", "> YOU'RE LATE!!!", "> ENERGY DRINKS....STANDING BY",
    "> ROLL THE DICE TO SEE IF I'M GETTING DRUNK!", "> I ATTACK THE DARKNESS!", "> NO....I HAVE GREY EYES!"],
  explore: ["> SANDBOX ACCESS....... GRANTED", "> SIMULATION....... SPINNING UP", "> NOTHING HERE IS REAL......", "> TEST SUBJECTS....... READY"],
  setup: ["> NEW CAMPAIGN....... OPENING", "> WRITING THE RULES......", "> BUILDING THE WORLD......",
    "> OPEN WORLD...RENDERED", "> ACCESSING RULEBOOK", "> ERROR: 404", "> ALIEN RACES....UNKNOWN", "> BBEG....SCHEMING", "> FINAL BOSS....READY"],
  create: ["> ROOM FOUND....... CONNECTING", "> NEW SIGNAL DETECTED......", "> PROFILE....... NOT ON FILE",
    "> ROGUE VECTOR DETECTED", () => `> ${Array.from({ length: 22 }, gib).join("")}`, "> SPAWNING CANNONFODDER", "> POWERGAMER IDENTIFIED",
    "> MURDERHOBO WARNING", "> WEIGHTED DICE DETECTED"],
};
export function statusHTML(list, n) {
  const lines = [...STATUS[list]].sort(() => Math.random() - 0.5).slice(0, n).map((x) => (typeof x === "function" ? x() : x));
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<div class="term-statuses">${lines.map((l) => {
    const live = /^> VECTOR SCORE\.+ (\d+)%$/.exec(l);
    return `<div class="term-status" ${live ? `data-live-score="${live[1]}"` : ""}>${esc(live ? l.replace(/ (\d+)%$/, (m, n) => ` ${n.padStart(3, " ")}%`) : l)}</div>`;
  }).join("")}</div>`;
}
// "VECTOR SCORE.... 35%" rises 1% every 6 seconds (Jason), in place
export function startLiveScores(rootEl) {
  for (const el of rootEl.querySelectorAll("[data-live-score]")) {
    let value = Number(el.dataset.liveScore);
    const timer = setInterval(() => {
      if (!el.isConnected) { clearInterval(timer); return; }
      value += 1;
      const chars = [...el.querySelectorAll(".ch")], digits = String(value).padStart(3, " ");
      [...digits].forEach((d, k) => { const c = chars[chars.length - 4 + k]; if (c?.classList.contains("on")) c.textContent = d; });
    }, 6000);
  }
}

// The sound was rebuilt after getting stuck (ui/sound.js): the hum and the alerts start again on the new one.
if (typeof window !== "undefined") window.addEventListener("vector-sound-rebuilt", () => {
  if (!humOn) return;
  clearTimeout(alertTimer);
  humOn = false;
  startAmbience();
});
