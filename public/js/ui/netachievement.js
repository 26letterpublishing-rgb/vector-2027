// "NEW ACHIEVEMENT": The Network's full-screen card when the GM approves a finished task
// (Jason, 2026-12-16). The player's phone becomes The Network app: NEW ACHIEVEMENT in 01 Digit,
// the task's full text struck through word by word, and the Karma counting up in digital
// colours, with its own chime. Preview: network-achievement-preview.html. Shown by ui/playerui.js for a
// "message" from the GM's computer that carries net: { result: "done" | "fail", task, karma, reason }.
// OBJECTIVE FAILED (Jason, 2026-12-16): the same card gone wrong, in magenta and amber (red is kept for
// game-wide pauses): the frame stutters, the task text corrupts, the Karma drains to 0, a falling buzz.

import { sound } from "./sound.js";

const FONT_URL = new URL("../../fonts/01-digit.ttf", import.meta.url).href;
export const NET_ACHIEVEMENT = {
  strikeStartMs: 900,    // after NEW ACHIEVEMENT appears
  strikeWordMs: 70,      // between words
  strikeLineMs: 260,     // one word's line drawing across
  karmaAfterMs: 350,     // after the last word is struck
  countMs: 900,          // the Karma counting up
};

const PIN = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const CSS = `
@font-face { font-family: "01 Digit"; src: url("${FONT_URL}") format("truetype"); font-display: block; }
.nwa { position: fixed; inset: 0; z-index: 2300; display: flex; flex-direction: column; background: #0e1915;
  color: #eaf5ee; font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; overflow: hidden;
  padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom); animation: nwaIn .35s ease-out both; }
.nwa::before { content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .35;
  background: repeating-linear-gradient(0deg, rgba(63,214,138,.06) 0 1px, transparent 1px 3px); }
.nwa::after { content: ""; position: absolute; inset: -20%; pointer-events: none;
  background: radial-gradient(circle at 50% 62%, rgba(63,214,138,.22), transparent 55%); animation: nwaBreath 3s ease-in-out infinite; }
@keyframes nwaIn { from { opacity: 0; transform: scale(1.03); } to { opacity: 1; transform: none; } }
@keyframes nwaBreath { 50% { opacity: .55; } }
/* The border around the screen's edges: a thin glowing frame, brighter corner brackets,
   and a light that runs around it. */
@property --nwa-spin { syntax: "<angle>"; inherits: false; initial-value: 0deg; }
.nwa-frame { position: absolute; inset: 7px; z-index: 2; pointer-events: none; border-radius: 22px;
  border: 1.5px solid rgba(63,214,138,.45); box-shadow: inset 0 0 18px rgba(63,214,138,.18), 0 0 12px rgba(63,214,138,.25);
  animation: nwaFrameIn .6s ease-out both; }
@keyframes nwaFrameIn { from { opacity: 0; inset: 0; } }
.nwa-frame::before { content: ""; position: absolute; inset: -1.5px; border-radius: inherit; padding: 2.5px;
  background: conic-gradient(from var(--nwa-spin), transparent 0 78%, rgba(63,240,255,.0) 80%, #3ff0ff 92%, #fff 95%, transparent 97%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
  animation: nwaRun 3.2s linear infinite; filter: drop-shadow(0 0 6px #3ff0ff); }
@keyframes nwaRun { to { --nwa-spin: 360deg; } }
.nwa-c { position: absolute; width: 26px; height: 26px; border: 3px solid #3fd68a; filter: drop-shadow(0 0 6px #3fd68a); }
.nwa-c.tl { top: -3px; left: -3px; border-right: 0; border-bottom: 0; border-top-left-radius: 22px; }
.nwa-c.tr { top: -3px; right: -3px; border-left: 0; border-bottom: 0; border-top-right-radius: 22px; }
.nwa-c.bl { bottom: -3px; left: -3px; border-right: 0; border-top: 0; border-bottom-left-radius: 22px; }
.nwa-c.br { bottom: -3px; right: -3px; border-left: 0; border-top: 0; border-bottom-right-radius: 22px; }
.nwa-frame.hit { animation: nwaFrameHit .6s ease-out; }
@keyframes nwaFrameHit { 0% { border-color: #ffe14a; box-shadow: inset 0 0 40px rgba(255,225,74,.45), 0 0 30px rgba(255,225,74,.5); } }
.nwa.soft .nwa-frame::before { display: none; }
.nwa-bar { position: relative; z-index: 1; display: flex; align-items: center; gap: 8px; margin: 10px 16px 0; padding: 12px 8px 12px;
  border-bottom: 1px solid #24392f; font-size: 16px; font-weight: 600; }
.nwa-bar svg { width: 20px; height: 20px; fill: #3fd68a; display: block; }
.nwa-live { width: 8px; height: 8px; border-radius: 50%; background: #3fd68a; margin-left: auto; box-shadow: 0 0 8px #3fd68a; animation: nwaPulse 2.4s ease-in-out infinite; }
@keyframes nwaPulse { 50% { opacity: .35; } }
.nwa-body { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 22px; padding: 20px 28px; text-align: center; }
.nwa-head { font-family: "01 Digit", ui-monospace, monospace; font-size: clamp(26px, 9vw, 44px); letter-spacing: .06em;
  color: #3fd68a; text-shadow: 0 0 10px rgba(63,214,138,.8), 0 0 26px rgba(63,214,138,.45); line-height: 1; }
.nwa-head span { display: inline-block; opacity: 0; animation: nwaLetter .05s steps(1) forwards; }
@keyframes nwaLetter { to { opacity: 1; } }
.nwa-head.glitch { animation: nwaGlitch .5s steps(2) 1; }
@keyframes nwaGlitch { 0% { transform: translateX(-3px); text-shadow: 3px 0 #ff3fa4, -3px 0 #3ff0ff; } 50% { transform: translateX(3px); } 100% { transform: none; } }
.nwa-sub { margin-top: -12px; font-size: 11px; letter-spacing: .28em; color: #93ab9e; text-transform: uppercase; }
.nwa-task { position: relative; width: 100%; max-width: 420px; padding: 16px 16px 14px; border-radius: 16px; background: #15241e;
  border: 1px solid rgba(63,214,138,.55); text-align: left; box-shadow: 0 0 24px rgba(63,214,138,.12); }
.nwa-task .h { display: flex; gap: 10px; align-items: flex-start; }
.nwa-task svg { width: 20px; height: 20px; fill: #3fd68a; flex: none; margin-top: 2px; }
.nwa-text { margin: 0; font-size: 17px; font-weight: 600; line-height: 1.5; }
.nwa-w { position: relative; transition: color .3s; }
.nwa-w::after { content: ""; position: absolute; left: -1px; right: -1px; top: 54%; height: 2px; border-radius: 2px;
  background: #3fd68a; box-shadow: 0 0 6px #3fd68a; transform: scaleX(0); transform-origin: left center; }
.nwa-w.struck { color: #93ab9e; }
.nwa-w.struck::after { transform: scaleX(1); transition: transform var(--line, 260ms) linear; }
.nwa-done { margin-top: 10px; font-size: 11px; font-weight: 800; letter-spacing: .2em; color: #3fd68a; opacity: 0; transition: opacity .3s; }
.nwa-done.on { opacity: 1; }
.nwa-karma { position: relative; font-family: "01 Digit", ui-monospace, monospace; font-size: clamp(54px, 20vw, 96px);
  line-height: 1; opacity: 0; transform: scale(.4); }
.nwa-karma.on { animation: nwaPop .55s cubic-bezier(.2, 1.6, .4, 1) forwards, nwaHue 1.6s linear .55s infinite; }
@keyframes nwaPop { to { opacity: 1; transform: scale(1); } }
@keyframes nwaHue {
  0%   { color: #3fd68a; text-shadow: 0 0 14px #3fd68a, 0 0 40px rgba(63,214,138,.6); }
  25%  { color: #3ff0ff; text-shadow: 0 0 14px #3ff0ff, 0 0 40px rgba(63,240,255,.6); }
  50%  { color: #ffe14a; text-shadow: 0 0 14px #ffe14a, 0 0 40px rgba(255,225,74,.6); }
  75%  { color: #ff6ad5; text-shadow: 0 0 14px #ff6ad5, 0 0 40px rgba(255,106,213,.6); }
  100% { color: #3fd68a; text-shadow: 0 0 14px #3fd68a, 0 0 40px rgba(63,214,138,.6); } }
.nwa-karma small { display: block; margin-top: 6px; font-size: .3em; letter-spacing: .3em; }
.nwa-karma.flash::before { content: ""; position: absolute; left: 50%; top: 40%; width: 10px; height: 10px; border-radius: 50%;
  transform: translate(-50%, -50%); animation: nwaRing .7s ease-out forwards; box-shadow: 0 0 0 2px #ffe14a; }
@keyframes nwaRing { to { width: 340px; height: 340px; opacity: 0; } }
.nwa-bit { position: absolute; font-family: "01 Digit", ui-monospace, monospace; font-size: 16px; color: #3fd68a; pointer-events: none;
  animation: nwaBit var(--t, 1.2s) ease-out forwards; text-shadow: 0 0 6px currentColor; }
@keyframes nwaBit { from { opacity: 1; transform: translate(0, 0) scale(1); } to { opacity: 0; transform: translate(var(--x), var(--y)) scale(.6) rotate(var(--r)); } }
.nwa-ok { position: relative; z-index: 1; margin: 0 28px 30px; padding: 14px; border-radius: 999px; border: 0;
  background: #3fd68a; color: #062014; font: 800 16px system-ui, sans-serif; letter-spacing: .04em; cursor: pointer;
  opacity: 0; transition: opacity .4s; }
.nwa-ok.on { opacity: 1; }
.nwa.soft *, .nwa.soft::after { animation-duration: 0s !important; animation-iteration-count: 1 !important; }
.nwa.soft .nwa-karma.on { opacity: 1; transform: none; color: #3fd68a; text-shadow: 0 0 14px #3fd68a; }
/* ---- OBJECTIVE FAILED ---- */
.nwa.fail { background: #170d14; }
.nwa.fail::before { background: repeating-linear-gradient(0deg, rgba(255,63,164,.07) 0 1px, transparent 1px 3px); }
.nwa.fail::after { background: radial-gradient(circle at 50% 62%, rgba(255,63,164,.16), transparent 55%); }
.nwa.fail .nwa-frame { border-color: rgba(255,63,164,.5); box-shadow: inset 0 0 18px rgba(255,63,164,.18), 0 0 12px rgba(255,63,164,.25);
  animation: nwaFrameIn .6s ease-out both, nwaStutter 4s steps(1) .6s infinite; }
@keyframes nwaStutter { 0%, 7%, 9%, 52%, 54%, 100% { opacity: 1; } 8%, 53% { opacity: .25; } 55% { opacity: .7; transform: translateX(2px); } 56% { transform: none; } }
.nwa.fail .nwa-frame::before { background: conic-gradient(from var(--nwa-spin), transparent 0 84%, #ff9b3d 93%, #ffd9a8 95%, transparent 97%);
  filter: drop-shadow(0 0 6px #ff9b3d); animation: nwaRunBroken 5s steps(40) infinite; }
@keyframes nwaRunBroken { 0% { --nwa-spin: 0deg; } 30% { --nwa-spin: 140deg; } 34% { --nwa-spin: 120deg; } 60% { --nwa-spin: 230deg; } 100% { --nwa-spin: 360deg; } }
.nwa.fail .nwa-c { border-color: #ff3fa4; filter: drop-shadow(0 0 6px #ff3fa4); }
.nwa.fail .nwa-c.tr { animation: nwaDead 3s steps(1) infinite; }
@keyframes nwaDead { 0%, 40% { opacity: 1; } 41%, 46% { opacity: .15; } 47% { opacity: 1; } 70% { opacity: .3; } 71% { opacity: 1; } }
.nwa.fail .nwa-bar svg, .nwa.fail .nwa-task svg { fill: #ff3fa4; }
.nwa.fail .nwa-live { background: #ff9b3d; box-shadow: 0 0 8px #ff9b3d; animation: nwaDead 1.3s steps(1) infinite; }
.nwa.fail .nwa-head { color: #ff3fa4; text-shadow: 0 0 10px rgba(255,63,164,.8), 0 0 26px rgba(255,63,164,.45); }
.nwa.fail .nwa-head.glitch { animation: nwaGlitch .5s steps(2) 1, nwaJitter 3.5s steps(1) .5s infinite; }
@keyframes nwaJitter { 0%, 88%, 100% { transform: none; clip-path: none; }
  89% { transform: translateX(-4px); text-shadow: 3px 0 #ff9b3d, -3px 0 #3ff0ff; clip-path: inset(0 0 55% 0); }
  90% { transform: translateX(5px); clip-path: inset(40% 0 0 0); } 91% { transform: none; clip-path: none; } }
.nwa.fail .nwa-sub { color: #c9879f; }
.nwa.fail .nwa-task { background: #241521; border-color: rgba(255,63,164,.55); box-shadow: 0 0 24px rgba(255,63,164,.12); }
.nwa-w.bad { color: #7d6170; }
.nwa-w.bad::after { content: ""; position: absolute; left: -2px; right: -2px; top: 30%; height: 45%; transform: none;
  background: linear-gradient(170deg, transparent 44%, #ff3fa4 46%, #ff3fa4 54%, transparent 56%); box-shadow: none; opacity: .9; }
.nwa-w.noise { color: #ff9b3d; font-family: ui-monospace, monospace; }
.nwa.fail .nwa-done { color: #ff9b3d; }
.nwa.fail .nwa-karma.on { animation: nwaPop .45s cubic-bezier(.2, 1.4, .4, 1) forwards; color: #ffe14a; text-shadow: 0 0 14px #ffe14a; }
.nwa.fail .nwa-karma.drain { transition: color .9s, text-shadow .9s; color: #ff9b3d; text-shadow: 0 0 10px #ff9b3d; }
.nwa.fail .nwa-karma.dead { color: #5f4a55; text-shadow: none; animation: nwaCrash .45s steps(3) 1 forwards; }
@keyframes nwaCrash { 0% { transform: translate(-6px, 2px) skewX(-12deg); } 33% { transform: translate(5px, -2px) skewX(10deg); } 66% { transform: translate(-2px, 0) scaleY(.9); } 100% { transform: none; opacity: 1; } }
.nwa.fail .nwa-frame.hit { animation: nwaFrameFail .7s ease-out; }
@keyframes nwaFrameFail { 0% { border-color: #ff9b3d; box-shadow: inset 0 0 40px rgba(255,155,61,.4), 0 0 30px rgba(255,155,61,.45); } 20% { opacity: .2; } 40% { opacity: 1; } }
.nwa.fail .nwa-ok { background: transparent; color: #ffd0e6; box-shadow: inset 0 0 0 1.5px #ff3fa4; }
.nwa.fail.soft .nwa-karma.dead { animation: none; }
`;

let showing = null;
export const netCardShowing = () => Boolean(showing);
// The game's No flashing setting (the same key ui/hallucinations.js uses).
const noFlashSetting = () => { try { return localStorage.getItem("vector.noFlash") === "1"; } catch { return false; } };
// One card at a time: a second result waits for the first to close.
let queue = Promise.resolve();
export function showNetResult(net) {
  const run = () => (net?.result === "fail" ? showNetFailed : showNetAchievement)({ task: net?.task || "", karma: Number(net?.karma) || 0, ...(net?.reason ? { reason: net.reason } : {}), noFlash: noFlashSetting() });
  queue = queue.then(run, run);
  return queue;
}

let styled = false;
function addStyle() {
  if (styled) return;
  styled = true;
  const s = document.createElement("style");
  s.textContent = CSS;
  document.head.append(s);
}

// ---- the chime: a bright rising digital arpeggio, a held shimmering chord, a coin-like sparkle ----
// Through the app's Effects bus, so the player's Master/Effects volumes and the sound switch apply.
function audio() {
  sound.unlock?.();
  return sound.ctx && sound.fx ? sound.ctx : null;
}
function tone(a, out, f, at, dur, gain, type = "square", toF = null) {
  const t = a.currentTime + at;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (toF) o.frequency.exponentialRampToValueAtTime(toF, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function bus(a, volume) {
  const out = a.createGain();
  out.gain.value = volume;
  const echo = a.createDelay(); echo.delayTime.value = 0.16;
  const fb = a.createGain(); fb.gain.value = 0.32;
  const wet = a.createGain(); wet.gain.value = 0.35;
  out.connect(sound.fx);
  out.connect(echo); echo.connect(fb).connect(echo); echo.connect(wet).connect(sound.fx);
  return out;
}
export function playAchievementChime(volume = 1) {
  const a = audio();
  if (!a) return;
  const out = bus(a, volume);
  // a quick data blip, then the arpeggio up (A major: A5 C#6 E6 A6), each note doubled an octave up softly
  tone(a, out, 2400, 0, 0.05, 0.05, "square", 3600);
  [880, 1108.73, 1318.51, 1760].forEach((f, i) => {
    tone(a, out, f, 0.06 + i * 0.07, 0.18, 0.07, "square");
    tone(a, out, f * 2, 0.06 + i * 0.07, 0.12, 0.02, "sine");
  });
  // the held chord, sine bells with a slight detune shimmer
  const c = 0.06 + 4 * 0.07;
  for (const f of [880, 1108.73, 1318.51, 1760]) { tone(a, out, f, c, 1.3, 0.05, "sine"); tone(a, out, f * 1.004, c, 1.3, 0.035, "triangle"); }
  tone(a, out, 220, c, 1.1, 0.12, "triangle");
  // sparkle on top
  [3520, 4186, 4699, 5274].forEach((f, i) => tone(a, out, f, c + 0.1 + i * 0.05, 0.14, 0.02, "square"));
}
// The Karma ticking up, then the payoff "ka-ching".
function tick(volume, i) { const a = audio(); if (a) tone(a, bus(a, volume * 0.6), 1600 + i * 90, 0, 0.035, 0.04, "square"); }
function payoff(volume) {
  const a = audio(); if (!a) return;
  const out = bus(a, volume);
  tone(a, out, 1975.5, 0, 0.09, 0.06, "square");
  tone(a, out, 2637, 0.08, 0.5, 0.06, "square");
  tone(a, out, 2637, 0.08, 0.7, 0.04, "sine");
  tone(a, out, 330, 0.08, 0.5, 0.1, "triangle", 660);
}

// Shows the card. task: the full task text. karma: the award. Resolves when the player taps Continue.
export function showNetAchievement({ task = "", karma = 0, host = document.body, volume = 1, sound = true, noFlash = false } = {}) {
  addStyle();
  const T = NET_ACHIEVEMENT;
  const soft = noFlash || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const el = document.createElement("div");
  el.className = `nwa${soft ? " soft" : ""}`;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", `New achievement: ${task}. Plus ${karma} Karma.`);
  const words = String(task).split(/\s+/).filter(Boolean);
  const head = "NEW ACHIEVEMENT";
  el.innerHTML = `<div class="nwa-frame" aria-hidden="true"><i class="nwa-c tl"></i><i class="nwa-c tr"></i><i class="nwa-c bl"></i><i class="nwa-c br"></i></div>
    <div class="nwa-bar">${PIN}<span>The Network</span><span class="nwa-live"></span></div>
    <div class="nwa-body">
      <div class="nwa-head">${[...head].map((ch, i) => `<span style="animation-delay:${i * 40}ms">${ch === " " ? "&nbsp;" : esc(ch)}</span>`).join("")}</div>
      <div class="nwa-sub">Task complete</div>
      <div class="nwa-task"><div class="h">${PIN}<p class="nwa-text">${words.map((w) => `<span class="nwa-w">${esc(w)}</span>`).join(" ")}</p></div>
        <div class="nwa-done">✓ VERIFIED</div></div>
      <div class="nwa-karma" aria-hidden="true"><span class="n">+0</span><small>KARMA</small></div>
    </div>
    <button type="button" class="nwa-ok">Continue</button>`;
  host.append(el);
  showing = el;
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  if (sound) playAchievementChime(volume);
  later(head.length * 40 + 60, () => el.querySelector(".nwa-head").classList.add("glitch"));
  // the strikethrough, word by word
  const ws = [...el.querySelectorAll(".nwa-w")];
  ws.forEach((w, i) => {
    w.style.setProperty("--line", `${T.strikeLineMs}ms`);
    later(T.strikeStartMs + i * T.strikeWordMs, () => w.classList.add("struck"));
  });
  const struckAt = T.strikeStartMs + Math.max(0, ws.length - 1) * T.strikeWordMs + T.strikeLineMs;
  later(struckAt, () => el.querySelector(".nwa-done").classList.add("on"));
  // the Karma
  const kEl = el.querySelector(".nwa-karma"), nEl = kEl.querySelector(".n");
  const kAt = struckAt + T.karmaAfterMs;
  later(kAt, () => {
    kEl.classList.add("on");
    const steps = Math.min(karma, 18);
    for (let i = 1; i <= steps; i++) later((T.countMs * i) / steps, () => {
      nEl.textContent = `+${Math.round((karma * i) / steps)}`;
      if (sound && i < steps) tick(volume, i);
    });
    later(T.countMs, () => {
      nEl.textContent = `+${karma}`;
      if (sound) payoff(volume);
      if (!soft) { kEl.classList.add("flash"); burst(el, kEl); el.querySelector(".nwa-frame").classList.add("hit"); }
      el.querySelector(".nwa-ok").classList.add("on");
    });
  });
  return new Promise((resolve) => {
    el.querySelector(".nwa-ok").addEventListener("click", () => {
      timers.forEach(clearTimeout);
      el.remove();
      if (showing === el) showing = null;
      resolve();
    });
  });
}
// ---- OBJECTIVE FAILED's sound: an error blip, a falling minor line, a detuned buzz sliding down ----
export function playFailedSound(volume = 1) {
  const a = audio();
  if (!a) return;
  const out = bus(a, volume);
  tone(a, out, 1800, 0, 0.04, 0.05, "square");
  tone(a, out, 1800, 0.07, 0.04, 0.05, "square");
  [1318.51, 1046.5, 880, 698.46].forEach((f, i) => tone(a, out, f, 0.16 + i * 0.11, 0.2, 0.06, "square")); // E6 C6 A5 F5
  const c = 0.16 + 4 * 0.11;
  tone(a, out, 174.6, c, 1.0, 0.1, "sawtooth", 82);
  tone(a, out, 176.2, c, 1.0, 0.08, "square", 80);
  tone(a, out, 87.3, c, 1.1, 0.12, "triangle", 55);
}
function drainTick(volume, i) { const a = audio(); if (a) tone(a, bus(a, volume * 0.6), 1400 - i * 70, 0, 0.04, 0.04, "square"); }
function crash(volume) {
  const a = audio(); if (!a) return;
  const out = bus(a, volume);
  tone(a, out, 220, 0, 0.35, 0.12, "sawtooth", 60);
  tone(a, out, 233, 0, 0.35, 0.08, "square", 58);
}
const NOISE = "#%&@$!?*01<>/\\\\";
const scramble = (w) => [...w].map(() => NOISE[(Math.random() * NOISE.length) | 0]).join("");

// OBJECTIVE FAILED: task: the full task text. karma: what it would have paid (drains to 0).
// reason: the small line under the heading. Resolves when the player taps Continue.
export function showNetFailed({ task = "", karma = 0, reason = "Task not verified", host = document.body, volume = 1, sound = true, noFlash = false } = {}) {
  addStyle();
  const T = NET_ACHIEVEMENT;
  const soft = noFlash || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const el = document.createElement("div");
  el.className = `nwa fail${soft ? " soft" : ""}`;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", `Objective failed: ${task}. No Karma.`);
  const words = String(task).split(/\s+/).filter(Boolean);
  const head = "OBJECTIVE FAILED";
  el.innerHTML = `<div class="nwa-frame" aria-hidden="true"><i class="nwa-c tl"></i><i class="nwa-c tr"></i><i class="nwa-c bl"></i><i class="nwa-c br"></i></div>
    <div class="nwa-bar">${PIN}<span>The Network</span><span class="nwa-live"></span></div>
    <div class="nwa-body">
      <div class="nwa-head">${[...head].map((ch, i) => `<span style="animation-delay:${i * 40}ms">${ch === " " ? "&nbsp;" : esc(ch)}</span>`).join("")}</div>
      <div class="nwa-sub">${esc(reason)}</div>
      <div class="nwa-task"><div class="h">${PIN}<p class="nwa-text">${words.map((w) => `<span class="nwa-w" data-w="${esc(w)}">${esc(w)}</span>`).join(" ")}</p></div>
        <div class="nwa-done">✕ NOT VERIFIED</div></div>
      <div class="nwa-karma" aria-hidden="true"><span class="n">+${karma}</span><small>KARMA</small></div>
    </div>
    <button type="button" class="nwa-ok">Continue</button>`;
  host.append(el);
  showing = el;
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  if (sound) playFailedSound(volume);
  later(head.length * 40 + 60, () => el.querySelector(".nwa-head").classList.add("glitch"));
  // the text corrupts word by word: a flash of noise, then it settles crossed out
  const ws = [...el.querySelectorAll(".nwa-w")];
  ws.forEach((w, i) => {
    const at = T.strikeStartMs + i * T.strikeWordMs;
    if (!soft) {
      later(at, () => { w.classList.add("noise"); w.textContent = scramble(w.dataset.w); });
      later(at + 90, () => { w.textContent = scramble(w.dataset.w); });
    }
    later(at + 180, () => { w.classList.remove("noise"); w.textContent = w.dataset.w; w.classList.add("bad"); });
  });
  const badAt = T.strikeStartMs + Math.max(0, ws.length - 1) * T.strikeWordMs + 180;
  later(badAt, () => el.querySelector(".nwa-done").classList.add("on"));
  // the Karma: shows what it would have paid, then drains to 0 and crashes
  const kEl = el.querySelector(".nwa-karma"), nEl = kEl.querySelector(".n");
  const kAt = badAt + T.karmaAfterMs;
  later(kAt, () => kEl.classList.add("on"));
  later(kAt + 600, () => {
    kEl.classList.add("drain");
    const steps = Math.min(karma, 18);
    for (let i = 1; i <= steps; i++) later((T.countMs * i) / steps, () => {
      nEl.textContent = `+${Math.round(karma - (karma * i) / steps)}`;
      if (sound && i < steps) drainTick(volume, i);
    });
    later(T.countMs, () => {
      nEl.textContent = "0";
      kEl.classList.add("dead");
      if (sound) crash(volume);
      if (!soft) el.querySelector(".nwa-frame").classList.add("hit");
      el.querySelector(".nwa-ok").classList.add("on");
    });
  });
  return new Promise((resolve) => {
    el.querySelector(".nwa-ok").addEventListener("click", () => {
      timers.forEach(clearTimeout);
      el.remove();
      if (showing === el) showing = null;
      resolve();
    });
  });
}
// Little 0s, 1s and ◆s fly out from the number.
function burst(root, from) {
  const r = from.getBoundingClientRect(), rr = root.getBoundingClientRect();
  const cx = r.left + r.width / 2 - rr.left, cy = r.top + r.height * 0.4 - rr.top;
  const colors = ["#3fd68a", "#3ff0ff", "#ffe14a", "#ff6ad5"];
  for (let i = 0; i < 28; i++) {
    const b = document.createElement("span");
    b.className = "nwa-bit";
    b.textContent = ["0", "1", "◆"][i % 3];
    const ang = Math.random() * Math.PI * 2, d = 90 + Math.random() * 150;
    b.style.cssText = `left:${cx}px;top:${cy}px;color:${colors[i % 4]};--x:${Math.cos(ang) * d}px;--y:${Math.sin(ang) * d}px;--r:${(Math.random() * 360) | 0}deg;--t:${(0.8 + Math.random() * 0.7).toFixed(2)}s`;
    root.append(b);
    setTimeout(() => b.remove(), 1600);
  }
}
