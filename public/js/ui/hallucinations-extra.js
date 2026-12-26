// Ghost Eyes hallucinations, batch of 2026-12-16 (Jason's list; preview: public/new-hallucinations-preview.html).
// Screen and sound only: nothing real changes. Each returns a Promise that settles when it's over.
//   settingsGlitch()        the death save's slow glitch, up and back down (#55: 12-30 s after Settings opens)
//   showBug()               a tiny bug crawls around; tap it and it's squashed, then gone (#56)
//   selfMessageText()       one of the three messages "from yourself", dated tomorrow (#57; the Inbox shows it)
//   COUNTDOWN / countdown() a corner timer from 20, loud beeps, faster after 15, then "Times Up!" (#59)
//   mirrorScreen(ms)        the whole screen flips left to right for 8 s (#60: when the Inbox opens)
//   gameAd()                a full-screen ad for a dreadful pull-the-pin game (#61)
//   cardPermission()        "Vector would like to access your credit card number." Okay → (just kidding) (#62)
//   notificationPing()      a message-app notification sound, nothing else (#63; Jason's clip, 2026-12-16)
//   helloVoice()            Jason's voice: "hello?", nothing else (#74; 2026-12-21)
// #58 (the "???" item) lives in the Equipment list; fakeItemHTML() draws it.
import { sound } from "./sound.js";
import { setGlitchExtra as setGlitch } from "./deathscene.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const tone = (...a) => { try { sound.uiTone?.(...a); } catch { /* no sound */ } };

const CSS = `
.hx-layer { position: fixed; inset: 0; z-index: 9800; pointer-events: none; }
/* #56 the bug */
.hx-bug { position: fixed; z-index: 9800; width: 44px; height: 44px; margin: -22px 0 0 -22px; pointer-events: auto; cursor: pointer; touch-action: none; }
.hx-bug svg { width: 100%; height: 100%; overflow: visible; }
.hx-bug .leg { animation: hx-leg .16s steps(2) infinite; transform-origin: center; }
.hx-bug .leg.b { animation-delay: .08s; }
@keyframes hx-leg { 50% { transform: rotate(14deg); } }
.hx-bug.dead .leg { animation: none; }
.hx-bug .squashed { display: none; }
.hx-bug.dead .alive { display: none; }
.hx-bug.dead .squashed { display: inline; }
.hx-bug.dead { pointer-events: none; animation: hx-fade 1.4s 1.2s forwards; }
@keyframes hx-fade { to { opacity: 0; } }
/* #59 the countdown. Outlines here are shadows, not -webkit-text-stroke: the iPhone's fallback font has overlapping
   pieces inside letters, and a stroke traces them (a box inside the "e"). */
.hx-count { position: fixed; z-index: 9800; top: calc(10px + env(safe-area-inset-top)); right: 12px; pointer-events: none;
  font: 700 22px/1 ui-monospace, Consolas, monospace; color: #ffcf42; background: rgba(10, 8, 0, .85); border: 2px solid #ffcf42;
  border-radius: 10px; padding: 8px 12px; letter-spacing: .06em; box-shadow: 0 0 18px rgba(255, 207, 66, .35); }
.hx-count.hot { color: #ff3fa4; border-color: #ff3fa4; box-shadow: 0 0 22px rgba(255, 63, 164, .55); }
.hx-count.beat { animation: hx-beat .14s ease-out; }
@keyframes hx-beat { 0% { transform: scale(1.18); } 100% { transform: scale(1); } }
.hx-up { position: fixed; z-index: 9800; inset: 0; display: grid; place-items: center; pointer-events: none; background: #000;
  font: 900 clamp(44px, 13vw, 110px)/1 "Arial Black", "Segoe UI Black", system-ui, sans-serif; color: #fff;
  text-shadow: 3.0px 0.0px 0 #ff3fa4, 2.8px 1.1px 0 #ff3fa4, 2.1px 2.1px 0 #ff3fa4, 1.1px 2.8px 0 #ff3fa4, 0.0px 3.0px 0 #ff3fa4, -1.1px 2.8px 0 #ff3fa4, -2.1px 2.1px 0 #ff3fa4, -2.8px 1.1px 0 #ff3fa4, -3.0px 0.0px 0 #ff3fa4, -2.8px -1.1px 0 #ff3fa4, -2.1px -2.1px 0 #ff3fa4, -1.1px -2.8px 0 #ff3fa4, -0.0px -3.0px 0 #ff3fa4, 1.1px -2.8px 0 #ff3fa4, 2.1px -2.1px 0 #ff3fa4, 2.8px -1.1px 0 #ff3fa4, 0 0 26px rgba(255, 63, 164, .8); animation: hx-up-back 2.6s ease-out forwards; }
.hx-up span { display: block; animation: hx-up 2.6s ease-out forwards; }
@keyframes hx-up-back { 0%, 88% { opacity: 1; } 100% { opacity: 0; } } /* black at once; it lifts only after the words are gone */
@keyframes hx-up { 0% { transform: scale(2.2); opacity: 0; } 10% { transform: scale(1); opacity: 1; } 70% { opacity: 1; } 84%, 100% { transform: scale(1.04); opacity: 0; } }
/* #60 mirror */
html.hx-mirror { transform: scaleX(-1); }
/* #62 the permission popup */
.hx-perm-back { position: fixed; inset: 0; z-index: 9800; background: rgba(0, 0, 0, .35); display: grid; place-items: center; }
.hx-perm { width: min(270px, 80vw); background: rgba(242, 242, 247, .96); color: #000; border-radius: 14px; text-align: center; overflow: hidden;
  font: 13px/1.35 -apple-system, "Segoe UI", system-ui, sans-serif; box-shadow: 0 10px 40px rgba(0, 0, 0, .4); animation: hx-pop .25s cubic-bezier(.3, 1.4, .5, 1); }
@keyframes hx-pop { 0% { transform: scale(1.15); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
.hx-perm p { margin: 0; padding: 19px 16px 18px; font-weight: 600; font-size: 16px; line-height: 1.3; }
.hx-perm button { display: block; width: 100%; border: 0; border-top: 1px solid rgba(60, 60, 67, .3); background: none; color: #0a7aff;
  font: 600 17px/1 -apple-system, "Segoe UI", system-ui, sans-serif; padding: 12px; cursor: pointer; }
.hx-perm.joke p { font-weight: 400; font-style: italic; color: #555; }
.hx-perm-back.out { animation: hx-fade .5s forwards; }
/* #58 the ??? item */
.hx-item { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px dashed #b06bff; border-radius: 8px; color: #d9c2ff; cursor: pointer;
  background: repeating-linear-gradient(90deg, rgba(176, 107, 255, .06) 0 6px, transparent 6px 12px); animation: hx-shim 1.8s linear infinite; }
.hx-item b { font: 700 15px ui-monospace, Consolas, monospace; letter-spacing: .2em; }
.hx-item .ic { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 6px; background: #1a0f2a; font: 700 16px ui-monospace, monospace; }
@keyframes hx-shim { 0%, 100% { filter: none; } 50% { filter: hue-rotate(40deg) brightness(1.25); } }
.hx-item.gone { animation: hx-unexist .5s steps(5) forwards; pointer-events: none; }
@keyframes hx-unexist { 0% { transform: none; } 30% { transform: skewX(40deg); opacity: .6; filter: invert(1); } 60% { transform: scaleY(.1); } 100% { transform: scale(0, 0); opacity: 0; height: 0; padding: 0; margin: 0; } }
`;
function addStyles() {
  if (document.getElementById("hx-style")) return;
  const s = document.createElement("style");
  s.id = "hx-style";
  s.textContent = CSS;
  document.head.append(s);
}

// ---------------------------------------------------------------- #55 the settings glitch ---
// "Use the death save glitch animation": it creeps in over about 6 s, holds, then snaps back to normal.
export async function settingsGlitch({ rampMs = 6000, holdMs = 1500 } = {}) {
  const t0 = performance.now();
  while (performance.now() - t0 < rampMs) { setGlitch(Math.min(1, (performance.now() - t0) / rampMs)); await sleep(90); }
  setGlitch(1);
  await sleep(holdMs);
  setGlitch(0);
}

// ---------------------------------------------------------------- #56 the bug ---
// It wanders until it's tapped (after 2 minutes untouched it walks off the edge). Tapped: squashed, then gone.
const BUG = `<svg viewBox="-22 -22 44 44">
  <g class="alive">
    <g stroke="#1b1208" stroke-width="1.6" stroke-linecap="round">
      <path class="leg" d="M-3 -3 L-9 -8 M3 -3 L9 -8"/><path class="leg b" d="M-4 0 L-10 0 M4 0 L10 0"/><path class="leg" d="M-3 3 L-9 8 M3 3 L9 8"/>
    </g>
    <ellipse cx="0" cy="2" rx="4.6" ry="6.4" fill="#3a2614"/><ellipse cx="0" cy="-5.6" rx="3" ry="2.6" fill="#24170b"/>
    <path d="M-1.5 -7.8 L-3.5 -11 M1.5 -7.8 L3.5 -11" stroke="#1b1208" stroke-width="1"/><ellipse cx="-1.3" cy="0.5" rx="1" ry="2.4" fill="#6b4a2a" opacity=".7"/>
  </g>
  <g class="squashed">
    <path d="M2 4 C9 6 14 3 17 7 C14 9 10 8 7 10 C10 13 8 16 4 13 C1 15 -3 14 -2 10 C-7 12 -12 9 -8 6 C-11 3 -6 1 -3 3 Z" fill="#9fbf2a" opacity=".85"/>
    <circle cx="15" cy="11" r="1.3" fill="#9fbf2a"/><circle cx="-11" cy="12" r="1" fill="#9fbf2a"/><circle cx="9" cy="15" r=".9" fill="#9fbf2a"/>
    <g stroke="#1b1208" stroke-width="1.5" stroke-linecap="round" fill="none">
      <path d="M-5 -3 L-10 -6 L-13 -4"/><path d="M5 -2 L11 -7"/><path d="M-6 1 L-13 2 L-15 5"/><path d="M6 1 L14 0 L15 -3"/><path d="M-4 5 L-8 11"/><path d="M5 5 L7 9 L11 10"/>
    </g>
    <ellipse cx="0" cy="1.5" rx="7.4" ry="4.6" fill="#3a2614" transform="rotate(-8)"/>
    <path d="M-5 -1 L-1 2 L-3 4 M2 -2 L1 1 L4 3" stroke="#120b05" stroke-width=".8" fill="none"/>
    <ellipse cx="-1" cy="-4.6" rx="3.6" ry="1.8" fill="#24170b" transform="rotate(-20)"/>
    <path d="M-2.5 -6 L-6 -9.5 L-4.5 -12 M1 -6.2 L2 -10" stroke="#1b1208" stroke-width=".9" fill="none"/>
  </g>
</svg>`;
export function showBug({ leaveAfterMs = 120000 } = {}) {
  addStyles();
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.className = "hx-bug";
    el.innerHTML = BUG;
    document.body.append(el);
    let x = rand(40, innerWidth - 40), y = rand(80, innerHeight - 80), a = rand(0, Math.PI * 2), speed = 0, pause = 0, alive = true, leaving = false;
    const born = performance.now();
    let last = born;
    const step = (now) => {
      if (!alive) return;
      const dt = Math.min(60, now - last) / 1000; last = now;
      if (!leaving && now - born > leaveAfterMs) leaving = true;
      if (pause > 0) { pause -= dt; speed = 0; }
      else {
        if (Math.random() < dt * 0.5) pause = rand(0.3, 1.4); // bugs stop and start
        a += rand(-2.4, 2.4) * dt; speed = leaving ? 90 : 46;
        const m = 30;
        if (!leaving && (x < m || x > innerWidth - m || y < m || y > innerHeight - m)) a = Math.atan2(innerHeight / 2 - y, innerWidth / 2 - x) + rand(-0.6, 0.6);
      }
      x += Math.cos(a) * speed * dt; y += Math.sin(a) * speed * dt;
      el.style.left = `${x}px`; el.style.top = `${y}px`;
      el.style.transform = `rotate(${a + Math.PI / 2}rad)`;
      el.querySelectorAll(".leg").forEach((l) => (l.style.animationPlayState = speed ? "running" : "paused"));
      if (leaving && (x < -40 || x > innerWidth + 40 || y < -40 || y > innerHeight + 40)) { alive = false; el.remove(); resolve({ squashed: false }); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!alive) return;
      alive = false;
      el.classList.add("dead"); el.style.transform = `rotate(${rand(-30, 30)}deg)`;
      try { sound.noiseHit?.(sound.ctx?.currentTime ?? 0, { type: "lowpass", freq: 900, gain: 0.5, dur: 0.08 }); } catch { /* no sound */ }
      tone(180, 0.09, 0.12, "square", 60);
      setTimeout(() => { el.remove(); resolve({ squashed: true }); }, 2000);
    }, { capture: true });
  });
}

// ---------------------------------------------------------------- #57 a message from yourself ---
export const SELF_MESSAGES = ["Don't.", "You shouldn't have done that.", "Avoid the time rift.  Trust me."];
export const selfMessageText = () => pick(SELF_MESSAGES);

// ---------------------------------------------------------------- #58 the ??? item ---
export const fakeItemHTML = () => `<div class="hx-item" data-hx-item><span class="ic">?</span><b>???</b></div>`;
// Tapping it: it glitches out of existence.
export function wireFakeItem(el, onGone = () => {}) {
  addStyles();
  el.addEventListener("click", () => { el.classList.add("gone"); tone(1400, 0.25, 0.05, "square", 90); setTimeout(() => { el.remove(); onGone(); }, 520); }, { once: true });
}

// ---------------------------------------------------------------- #59 the countdown ---
// 20 seconds, a loud beep each second; from 15 to 11 the seconds come faster, then hold that pace to 0; then "Times Up!", nothing else.
// From 15 each second is shorter than the one before; from 11 on the pace holds (Jason, 2026-12-16: "prevent the time from speeding up after 11")
export const COUNTDOWN = { from: 20, slowUntil: 15, holdAt: 11, lastMs: 45 };
export async function countdown() {
  addStyles();
  const el = document.createElement("div");
  el.className = "hx-count";
  document.body.append(el);
  let gap = 1000;
  for (let s = COUNTDOWN.from; s >= 0; s--) {
    el.textContent = `00:${String(s).padStart(2, "0")}`;
    el.classList.toggle("hot", s <= COUNTDOWN.slowUntil);
    el.classList.remove("beat"); void el.offsetWidth; el.classList.add("beat");
    if (s > 0) tone(s <= COUNTDOWN.slowUntil ? 1320 : 990, 0.11, 0.3, "square");
    if (s === 0) break;
    if (s <= COUNTDOWN.slowUntil) gap = 1000 * (COUNTDOWN.lastMs / 1000) ** ((COUNTDOWN.slowUntil - Math.max(s, COUNTDOWN.holdAt) + 1) / COUNTDOWN.slowUntil);
    await sleep(gap);
  }
  tone(660, 0.9, 0.32, "square", 330);
  el.remove();
  const up = document.createElement("div");
  up.className = "hx-up";
  up.innerHTML = "<span>Times Up!</span>";
  document.body.append(up);
  await sleep(2700);
  up.remove();
}

// ---------------------------------------------------------------- #60 mirror ---
export async function mirrorScreen(ms = 8000) {
  addStyles();
  document.documentElement.classList.add("hx-mirror");
  await sleep(ms);
  document.documentElement.classList.remove("hx-mirror");
}

// ---------------------------------------------------------------- #62 the credit card ---
export function cardPermission({ signal = null } = {}) {
  addStyles();
  return new Promise((resolve) => {
    const back = document.createElement("div");
    back.className = "hx-perm-back";
    back.innerHTML = `<div class="hx-perm" role="alertdialog"><p>Vector would like to access your credit card number.</p><button type="button">Okay</button></div>`;
    document.body.append(back);
    signal?.addEventListener("abort", () => { back.remove(); resolve(); }, { once: true });
    back.querySelector("button").addEventListener("click", async () => {
      const box = back.querySelector(".hx-perm");
      box.classList.add("joke");
      box.innerHTML = `<p>(just kidding)</p>`;
      await sleep(1600);
      back.classList.add("out");
      await sleep(500);
      back.remove();
      resolve();
    }, { once: true });
  });
}

// ---------------------------------------------------------------- #61 the game ad ---
// Its own file: ui/fakead.js
export { gameAd } from "./fakead.js";

// ---------------------------------------------------------------- #63 the notification ping ---
// ---------------------------------------------------------------- #74 "hello?" ---
// Just a sound (Jason's own clips), through the Effects volume like every other sound.
export const notificationPing = () => playClip("assets/hallucinations/notification-ping.m4a");
export const helloVoice = (drop, from = 0) => playClip("assets/hallucinations/hello.m4a", drop, from);
const clips = {};
// The extra die's laugh (#76): Jason's clip of an imp. loadImpLaugh() fetches it early, so it starts with the throw.
const IMP = "assets/hallucinations/imp-laugh.m4a";
export const impLaugh = () => playClip(IMP);
export async function loadImpLaugh() {
  try { if (sound.ctx) clips[IMP] ??= await fetch(IMP).then((r) => r.arrayBuffer()).then((a) => sound.ctx.decodeAudioData(a)); } catch { /* tried again when it plays */ }
}
async function playClip(url, drop = () => false, from = 0) {
  try {
    // iPhone: sound switches on only once a tap has finished, and resume() takes a moment, so wait for it
    await sound.resumeSoon?.(); // never waits for ever (a phone can hold resume() until the next tap)
    if (!sound.ready?.()) return false;
    clips[url] ??= await fetch(url).then((r) => r.arrayBuffer()).then((a) => sound.ctx.decodeAudioData(a));
    const src = sound.playBuffer(clips[url], sound.ctx.currentTime + 0.01, 1, from);
    // Until it's over, or drop() says to stop it.
    await new Promise((done) => {
      const iv = setInterval(() => { if (drop()) { try { src.stop(); } catch { /* over already */ } end(); } }, 200);
      const late = setTimeout(() => end(), clips[url].duration * 1000 + 500);
      const end = () => { clearInterval(iv); clearTimeout(late); done(); };
      src.onended = end;
    });
    return true;
  } catch { return false; }
}
