// The fake mobile game ad (Ghost Eyes hallucination #61; Jason, 2026-12-16). Preview: public/new-hallucinations-preview.html.
// "A full screen ad plays like a mobile game. Theres a timer for skipping the ad that starts at 999 seconds. After 5 seconds
// a bottom popup shows "OPEN APP STORE AND PURCHASE" Clicking that glitches the screen and returns to normal." Then, to make
// it more convincing, all of: playable, the ad's frame (name, icon, rating, progress bar, speaker, ⓘ, an ✕ that runs away),
// a cheap jingle with coin sounds, better graphics (bricks, steam, sparkles, bubbling lava, a crying hero), an end card.
// An original parody of the genre: "Lava Pete: Pin Panic" is made up. Screen and sound only; nothing real changes.
//   await gameAd()   resolves once the purchase button has been tapped and the screen is back to normal
import { sound } from "./sound.js";
import { setGlitchExtra as setGlitch } from "./deathscene.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const tone = (...a) => { try { sound.uiTone?.(...a); } catch { /* no sound */ } };

const CSS = `
.hx-ad { position: fixed; inset: 0; z-index: 9850; color: #fff; overflow: hidden; user-select: none; -webkit-user-select: none; touch-action: none;
  font: 800 16px/1.2 "Arial Rounded MT Bold", "Arial Black", system-ui, sans-serif; display: flex; flex-direction: column; align-items: center;
  background:
    radial-gradient(ellipse at 50% 45%, transparent 35%, rgba(0, 0, 0, .55) 100%),
    repeating-linear-gradient(0deg, transparent 0 30px, #2b2118 30px 33px),
    repeating-linear-gradient(90deg, transparent 0 58px, #2b2118 58px 61px) 0 0 / 61px 66px,
    repeating-linear-gradient(90deg, transparent 0 58px, #2b2118 58px 61px) 30px 33px / 61px 66px,
    linear-gradient(#6b5a48, #4d3f31); }
.hx-ad-torch { position: absolute; top: 74%; width: 18px; height: 40px; }
.hx-ad-torch::before { content: ""; position: absolute; left: 6px; top: 16px; width: 6px; height: 26px; background: #5a3a1c; border-radius: 2px; }
.hx-ad-torch::after { content: ""; position: absolute; left: 1px; top: -4px; width: 16px; height: 24px; border-radius: 50% 50% 45% 45%;
  background: radial-gradient(circle at 50% 70%, #fff6a0, #ffb21f 45%, rgba(255, 80, 0, .0) 75%); filter: blur(.5px); animation: hx-flame .18s steps(2) infinite alternate;
  box-shadow: 0 0 40px 18px rgba(255, 160, 40, .25); }
@keyframes hx-flame { to { transform: scale(1.1, .9) translateY(2px); } }
.hx-ad-bar { position: absolute; top: 0; left: 0; right: 0; height: 3px; background: rgba(255, 255, 255, .25); }
.hx-ad-bar i { display: block; height: 100%; width: 0; background: #ffd400; transition: width 45s linear; }
.hx-ad-top { position: absolute; top: calc(8px + env(safe-area-inset-top)); left: 8px; right: 8px; display: flex; justify-content: space-between; align-items: center; font: 600 12px system-ui, sans-serif; }
.hx-ad-top .l { display: flex; gap: 6px; align-items: center; }
.hx-ad-tag { background: rgba(0, 0, 0, .5); padding: 3px 7px; border-radius: 4px; }
.hx-ad-info { width: 17px; height: 17px; border-radius: 50%; border: 1.5px solid rgba(255, 255, 255, .75); display: grid; place-items: center; font: 700 10px/1 Georgia, serif; font-style: italic; opacity: .8; }
.hx-ad-spk { width: 30px; height: 30px; border-radius: 50%; background: rgba(0, 0, 0, .5); display: grid; place-items: center; font-size: 15px; cursor: pointer; }
.hx-ad-skip { background: rgba(0, 0, 0, .55); padding: 7px 12px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, .5); }
.hx-ad-x { position: absolute; z-index: 5; width: 22px; height: 22px; display: grid; place-items: center; font: 400 13px/1 system-ui, sans-serif; color: rgba(255, 255, 255, .45);
  transition: left .18s ease-out, top .18s ease-out; cursor: pointer; }
.hx-ad-head { margin-top: calc(46px + env(safe-area-inset-top)); display: flex; gap: 9px; align-items: center; background: rgba(0, 0, 0, .45); padding: 6px 12px 6px 6px; border-radius: 12px; }
.hx-ad-head svg { width: 36px; height: 36px; border-radius: 9px; flex: none; }
.hx-ad-head b { display: block; font: 800 14px/1.1 system-ui, sans-serif; }
.hx-ad-head small { font: 600 11px/1.3 system-ui, sans-serif; color: #ffd34d; }
.hx-ad-head small span { color: #ddd; }
.hx-ad h1 { margin: 8px 0 0; font: 900 clamp(22px, 7vw, 34px)/1 "Arial Black", system-ui, sans-serif; color: #ffe03a; transform: rotate(-3deg); animation: hx-wob 1.2s ease-in-out infinite; }
@keyframes hx-wob { 50% { transform: rotate(3deg) scale(1.06); } }
.hx-ad .sub { margin-top: 4px; font-size: clamp(13px, 4vw, 16px); }
.hx-ad svg.tank { height: min(52vh, 420px); width: auto; margin-top: 8px; filter: drop-shadow(0 10px 12px rgba(0, 0, 0, .5)); }
.hx-ad .hit { fill: transparent; pointer-events: none; }
.hx-ad svg.play .hit { pointer-events: all; cursor: pointer; }
.hx-ad .bub { transform-box: fill-box; transform-origin: center; animation: hx-bub 1.3s ease-in infinite; }
@keyframes hx-bub { 0% { transform: scale(.2); opacity: 0; } 30% { opacity: 1; } 100% { transform: scale(1.3) translateY(-4px); opacity: 0; } }
.hx-ad .spark { transform-box: fill-box; transform-origin: center; animation: hx-spark 1.6s ease-in-out infinite; }
@keyframes hx-spark { 0%, 60%, 100% { transform: scale(0) rotate(0); } 80% { transform: scale(1) rotate(45deg); } }
.hx-ad .tear { opacity: 0; }
.hx-ad .cry .tear { animation: hx-tear .7s ease-in infinite; }
.hx-ad .cry .tear.b { animation-delay: .35s; }
@keyframes hx-tear { 0% { opacity: 0; transform: translateY(0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(16px); } }
.hx-ad .hx-ban, .hx-ad .text, .hx-ad h1 { text-shadow: var(--ring), 0 5px 0 rgba(0, 0, 0, .55); }
.hx-ad .hx-ban { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%) rotate(-8deg); font: 900 clamp(30px, 10vw, 58px)/1.05 "Arial Black", system-ui, sans-serif;
  opacity: 0; pointer-events: none; text-align: center; width: min(86vw, 520px); z-index: 2; }
.hx-ad .hx-ban.small { font-size: clamp(24px, 7.5vw, 40px); }
.hx-ad .hx-ban.on { animation: hx-banner 1.6s ease-out forwards; }
@keyframes hx-banner { 0% { opacity: 0; transform: translate(-50%, -50%) rotate(-8deg) scale(2.5); } 15% { opacity: 1; transform: translate(-50%, -50%) rotate(-8deg) scale(1); } 85% { opacity: 1; } 100% { opacity: 0; } }
.hx-ad .hx-ban.stay { animation: hx-banner-in .35s ease-out forwards, hx-pulse 1s ease-in-out .4s infinite; }
@keyframes hx-banner-in { 0% { opacity: 0; transform: translate(-50%, -50%) rotate(-8deg) scale(2.5); } 100% { opacity: 1; transform: translate(-50%, -50%) rotate(-8deg) scale(1); } }
.hx-ad .hand { position: absolute; z-index: 2; font-size: 44px; pointer-events: none; transition: left .6s ease-in-out, top .6s ease-in-out; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, .5)); }
.hx-ad .hand.hint { animation: hx-tap .8s ease-in-out infinite; }
@keyframes hx-tap { 50% { transform: translate(-6px, -10px) scale(.9); } }
.hx-ad-buy { position: absolute; z-index: 4; left: 50%; bottom: calc(14px + env(safe-area-inset-bottom)); transform: translate(-50%, 160%); width: min(92vw, 420px);
  background: linear-gradient(#4cff7a, #11b83b); color: #003b10; border: 3px solid #fff; border-radius: 16px; padding: 15px 12px; text-align: center;
  font: 900 clamp(16px, 5vw, 21px)/1.15 "Arial Black", system-ui, sans-serif; box-shadow: 0 6px 0 #0a6b22, 0 12px 30px rgba(0, 0, 0, .45); cursor: pointer;
  transition: transform .45s cubic-bezier(.3, 1.5, .5, 1); animation: hx-pulse 1s ease-in-out infinite; }
.hx-ad-buy.on { transform: translate(-50%, 0); }
@keyframes hx-pulse { 50% { filter: brightness(1.15); } }
.hx-ad-end { position: absolute; z-index: 3; left: 50%; top: calc(50% - 40px); max-height: calc(100% - 190px); width: min(90vw, 400px);
  transform: translate(-50%, -50%) scale(.85); opacity: 0; pointer-events: none; transition: opacity .35s, transform .35s cubic-bezier(.3, 1.4, .5, 1);
  background: #fff; color: #111; border-radius: 20px; padding: 18px 16px; display: flex; flex-direction: column; align-items: center; gap: 6px; overflow: hidden;
  font: 500 13px/1.35 -apple-system, "Segoe UI", system-ui, sans-serif; box-shadow: 0 20px 60px rgba(0, 0, 0, .6); }
.hx-ad-end.on { opacity: 1; transform: translate(-50%, -50%) scale(1); pointer-events: auto; }
.hx-ad-end svg { width: 84px; height: 84px; border-radius: 20px; box-shadow: 0 4px 12px rgba(0, 0, 0, .25); flex: none; }
.hx-ad-end h2 { margin: 4px 0 0; font: 800 20px/1.1 -apple-system, "Segoe UI", system-ui, sans-serif; text-align: center; }
.hx-ad-end .by { color: #777; font-size: 12px; }
.hx-ad-end .rate { display: flex; gap: 14px; justify-content: center; border-top: 1px solid #eee; border-bottom: 1px solid #eee; padding: 7px 0; width: 100%; text-align: center; }
.hx-ad-end .rate div { display: grid; font-size: 11px; color: #777; }
.hx-ad-end .rate b { font-size: 15px; color: #111; }
.hx-ad-end .rev { width: 100%; background: #f3f3f6; border-radius: 10px; padding: 7px 10px; }
.hx-ad-end .rev .s { color: #ff9f0a; letter-spacing: 1px; font-size: 12px; }
.hx-ad-end .rev .who { color: #888; font-size: 11px; float: right; }
`;
// An outline made of shadows, so it follows only the outside of each letter on any phone's font (see #59 in hallucinations-extra.js)
const ring = (w, c) => Array.from({ length: 16 }, (_, i) => `${(Math.cos(i * Math.PI / 8) * w).toFixed(1)}px ${(Math.sin(i * Math.PI / 8) * w).toFixed(1)}px 0 ${c}`).join(", ");
function addStyles() {
  if (document.getElementById("hx-ad-style")) return;
  const s = document.createElement("style");
  s.id = "hx-ad-style";
  s.textContent = CSS;
  document.head.append(s);
}

const ICON = `<svg viewBox="0 0 84 84"><defs>
  <linearGradient id="hxIc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a1f"/><stop offset="1" stop-color="#e03a12"/></linearGradient>
  <radialGradient id="hxIcG" cx=".35" cy=".35"><stop offset="0" stop-color="#fff6b0"/><stop offset=".55" stop-color="#ffcd1f"/><stop offset="1" stop-color="#c98a00"/></radialGradient></defs>
  <rect width="84" height="84" fill="url(#hxIc)"/><path d="M0 60 Q20 50 42 58 T84 56 L84 84 L0 84Z" fill="#ffdd55" opacity=".55"/>
  <circle cx="34" cy="46" r="17" fill="url(#hxIcG)" stroke="#9a6a00" stroke-width="2.5"/><text x="34" y="53" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="19" fill="#9a6a00">$</text>
  <rect x="38" y="20" width="40" height="8" rx="4" fill="#e8ecf2" stroke="#59606b" stroke-width="2" transform="rotate(-30 58 24)"/><circle cx="73" cy="14" r="7" fill="#ff3b5c" stroke="#7a0a1e" stroke-width="2"/>
</svg>`;
const SPARK = (x, y, d) => `<path class="spark" style="animation-delay:${d}s" d="M${x} ${y - 5} L${x + 1.3} ${y - 1.3} L${x + 5} ${y} L${x + 1.3} ${y + 1.3} L${x} ${y + 5} L${x - 1.3} ${y + 1.3} L${x - 5} ${y} L${x - 1.3} ${y - 1.3}Z" fill="#fff"/>`;
const PIN = (cls, x, y, w, knobX) => `<g class="pin ${cls}"><rect x="${x}" y="${y}" width="${w}" height="10" rx="5" fill="#d9dde3" stroke="#59606b" stroke-width="2"/>
  <circle cx="${knobX}" cy="${y + 5}" r="9" fill="#ff3b5c" stroke="#7a0a1e" stroke-width="2"/><circle cx="${knobX - 3}" cy="${y + 2}" r="2.5" fill="#fff" opacity=".6"/></g>
  <rect class="hit" data-pin="${cls}" x="${Math.min(x, knobX - 12)}" y="${y - 12}" width="${w + 24}" height="34"/>`;
const TANK = `<svg class="tank" viewBox="-16 0 332 380">
  <defs>
    <linearGradient id="hxLava" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdd55"/><stop offset=".4" stop-color="#ff7a1a"/><stop offset="1" stop-color="#d2290a"/></linearGradient>
    <linearGradient id="hxWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fe9ff"/><stop offset="1" stop-color="#1f8fe0"/></linearGradient>
    <radialGradient id="hxGold" cx=".35" cy=".35"><stop offset="0" stop-color="#fff6b0"/><stop offset=".5" stop-color="#ffcd1f"/><stop offset="1" stop-color="#c98a00"/></radialGradient>
    <linearGradient id="hxGlass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(190,230,255,.28)"/><stop offset=".5" stop-color="rgba(190,230,255,.14)"/><stop offset="1" stop-color="rgba(190,230,255,.28)"/></linearGradient>
  </defs>
  <rect x="6" y="6" width="288" height="368" rx="18" fill="url(#hxGlass)" stroke="#e8f6ff" stroke-width="6"/>
  <path d="M22 20 L22 110" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".35"/>
  <line x1="150" y1="6" x2="150" y2="150" stroke="#e8f6ff" stroke-width="6"/>
  <g class="gold">${Array.from({ length: 16 }, (_, i) => `<circle cx="${30 + (i % 6) * 18 + (Math.floor(i / 6) % 2) * 9}" cy="${128 - Math.floor(i / 6) * 16}" r="9" fill="url(#hxGold)" stroke="#9a6a00" stroke-width="1.5"/>`).join("")}
    ${SPARK(44, 100, 0)}${SPARK(92, 118, 0.5)}${SPARK(70, 86, 1.05)}${SPARK(118, 104, 0.8)}</g>
  <g class="lava"><path d="M156 90 Q190 80 222 92 T288 88 L288 146 L156 146 Z" fill="url(#hxLava)"/>
    <circle class="bub" cx="200" cy="112" r="5" fill="#ffe07a"/><circle class="bub" style="animation-delay:.5s" cx="250" cy="125" r="4" fill="#ffe07a"/>
    <circle class="bub" style="animation-delay:.9s" cx="178" cy="132" r="3.5" fill="#ffe07a"/><circle class="bub" style="animation-delay:.3s" cx="270" cy="104" r="3" fill="#ffe07a"/></g>
  <g class="water"><path d="M12 196 Q60 186 100 198 T200 194 T288 196 L288 232 L12 232 Z" fill="url(#hxWater)"/><path d="M30 204 Q60 198 90 206" stroke="#fff" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/></g>
  ${PIN("p1", 2, 148, 158, -6)}${PIN("p2", 140, 148, 158, 306)}${PIN("p3", 2, 236, 296, -6)}
  <g class="steam"></g>
  <g class="hero" transform="translate(100 330)">
    <ellipse cx="0" cy="38" rx="26" ry="6" fill="rgba(0,0,0,.25)"/>
    <rect x="-13" y="-6" width="26" height="34" rx="9" fill="#3a7bff" stroke="#122a66" stroke-width="2.5"/>
    <circle cx="0" cy="-20" r="16" fill="#ffd2a1" stroke="#7a4a1c" stroke-width="2.5"/>
    <path d="M-15 -26 Q0 -44 15 -26 Q4 -32 -15 -26Z" fill="#5a3412"/>
    <circle cx="-6" cy="-21" r="2.6" fill="#000"/><circle cx="6" cy="-21" r="2.6" fill="#000"/>
    <path class="tear" d="M-7 -17 q-2 4 0 5 q2 -1 0 -5Z" fill="#6fd0ff"/><path class="tear b" d="M7 -17 q-2 4 0 5 q2 -1 0 -5Z" fill="#6fd0ff"/>
    <path class="mouth" d="M-6 -11 Q0 -7 6 -11" stroke="#000" stroke-width="2" fill="none"/>
    <path d="M-13 2 L-26 -10 M13 2 L26 -10" stroke="#ffd2a1" stroke-width="6" stroke-linecap="round"/>
  </g>
</svg>`;
const REVIEWS = [
  ["★★★★★", "Best game ever, I can't stop playing!!", "kayla_99"],
  ["★★★★★", "Pete has died 400 times. Still 5 stars.", "PinWizard"],
  ["★★★★☆", "My son saved him once. Once.", "Dave R."],
];
const END = `${ICON}<h2>Lava Pete: Pin Panic</h2><div class="by">Totally Real Games Ltd.</div>
  <div class="rate"><div><b>4.8 ★</b>2.1M ratings</div><div><b>10M+</b>downloads</div><div><b>#1</b>in Puzzle</div></div>
  ${REVIEWS.map(([s, t, w]) => `<div class="rev"><span class="s">${s}</span><span class="who">${w}</span><div>${t}</div></div>`).join("")}`;

// A cheap little tune on a loop
const TUNE = [523, 659, 784, 659, 523, 659, 784, 1047, 880, 784, 659, 784, 698, 659, 587, 523];
const BASS = [131, 131, 165, 165, 175, 175, 196, 196];

export function gameAd({ signal = null } = {}) {
  addStyles();
  return new Promise((resolve) => {
    const ad = document.createElement("div");
    ad.className = "hx-ad";
    ad.style.setProperty("--ring", ring(3, "#3a1a00"));
    ad.innerHTML = `<div class="hx-ad-bar"><i></i></div>
      <div class="hx-ad-torch" style="left:6%"></div><div class="hx-ad-torch" style="right:6%"></div>
      <div class="hx-ad-top"><span class="l"><span class="hx-ad-tag">Ad</span><span class="hx-ad-info">i</span></span><span class="l"><span class="hx-ad-spk">🔊</span><span class="hx-ad-skip">Skip in 999</span></span></div>
      <div class="hx-ad-x">✕</div>
      <div class="hx-ad-head">${ICON}<div><b>Lava Pete: Pin Panic</b><small>★★★★★ 4.8 <span>· 10M+ downloads</span></small></div></div>
      <h1>PULL THE RIGHT PIN!</h1><div class="sub text">Only 1% can save Pete! 😱</div>${TANK}
      <div class="hx-ban"></div><div class="hand">👆</div>
      <div class="hx-ad-end">${END}</div>
      <button type="button" class="hx-ad-buy">OPEN APP STORE AND PURCHASE</button>`;
    document.body.append(ad);
    let on = true, muted = false, beat = 0;
    const alive = () => on;
    const svg = ad.querySelector("svg.tank"), banner = ad.querySelector(".hx-ban"), hand = ad.querySelector(".hand");
    const g = (s) => svg.querySelector(s);

    // The frame: progress bar, skip countdown, speaker, the ✕ that runs away
    requestAnimationFrame(() => (ad.querySelector(".hx-ad-bar i").style.width = "100%"));
    let left = 999;
    const skip = ad.querySelector(".hx-ad-skip");
    const timers = [setInterval(() => { left -= 1; skip.textContent = `Skip in ${left}`; }, 1000)];
    const spk = ad.querySelector(".hx-ad-spk");
    spk.addEventListener("pointerdown", (e) => { e.stopPropagation(); muted = !muted; spk.textContent = muted ? "🔇" : "🔊"; });
    const x = ad.querySelector(".hx-ad-x");
    const spots = () => [[10, 40], [innerWidth - 34, 44], [12, innerHeight * 0.3], [innerWidth - 32, innerHeight * 0.5], [14, innerHeight * 0.62], [innerWidth * 0.5, 38], [innerWidth - 30, innerHeight * 0.18]];
    let spot = 0;
    const place = (i) => { const [l, t] = spots()[i]; x.style.left = `${l}px`; x.style.top = `${t}px`; };
    place(0);
    const flee = (e) => { e.preventDefault(); e.stopPropagation(); let n; do n = Math.floor(Math.random() * spots().length); while (n === spot); spot = n; place(n); tone(1500, 0.05, 0.03, "square", 2200); };
    x.addEventListener("pointerdown", flee);
    x.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") flee(e); });

    // The jingle
    timers.push(setInterval(() => {
      if (!on || muted || document.hidden) return;
      tone(TUNE[beat % TUNE.length], 0.11, 0.03, "square");
      if (beat % 2 === 0) tone(BASS[(beat / 2) % BASS.length], 0.2, 0.05, "triangle");
      beat += 1;
    }, 170));
    const sfx = (...a) => { if (!muted) tone(...a); };
    const coins = () => { for (let i = 0; i < 7; i++) setTimeout(() => sfx(1700 + Math.random() * 900, 0.07, 0.05, "square", 2600), i * 70); };

    // The puzzle
    const anims = [];
    const animateTo = (el, to, ms, ease = "cubic-bezier(.5,0,.75,0)") => { const a = el.animate([to], { duration: ms, easing: ease, fill: "forwards" }); anims.push(a); return a.finished.catch(() => {}); };
    const mouth = (d) => g(".hero .mouth").setAttribute("d", d);
    const SMILE = "M-6 -11 Q0 -7 6 -11", SAD = "M-7 -8 Q0 -14 7 -8", GRIN = "M-8 -12 Q0 -1 8 -12";
    const reset = () => {
      anims.splice(0).forEach((a) => a.cancel());
      mouth(SMILE); g(".hero").classList.remove("cry");
      g(".lava path").setAttribute("fill", "url(#hxLava)"); g(".lava").querySelectorAll(".bub").forEach((b) => (b.style.display = ""));
      g(".steam").replaceChildren();
    };
    const say = async (text, color, { small = false, stay = false } = {}) => {
      banner.innerHTML = text; banner.style.color = color; banner.classList.toggle("small", small);
      banner.classList.remove("on", "stay"); void banner.offsetWidth; banner.classList.add(stay ? "stay" : "on");
      if (!stay) await sleep(1600);
    };
    const knob = (cls) => g(`.pin.${cls} circle`);
    const handTo = (cls) => { const r = knob(cls).getBoundingClientRect(), a = ad.getBoundingClientRect(); Object.assign(hand.style, { left: `${r.left - a.left - 6}px`, top: `${r.top - a.top - 4}px` }); };
    const DIR = { p1: -1, p2: 1, p3: -1 };
    const pull = (cls, dir = DIR[cls]) => { sfx(900, 0.06, 0.08, "square", 1400); return animateTo(g(`.pin.${cls}`), { transform: `translateX(${dir * 340}px)` }, 380, "ease-in"); };
    const handPull = async (cls) => { handTo(cls); await sleep(650); await pull(cls); };
    const steam = (cx, cy) => {
      for (let i = 0; i < 9; i++) {
        const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        c.setAttribute("cx", cx + rand(-60, 60)); c.setAttribute("cy", cy + rand(-6, 6)); c.setAttribute("r", rand(6, 12)); c.setAttribute("fill", "#fff");
        g(".steam").append(c);
        c.animate([{ opacity: 0.8, transform: "translateY(0) scale(1)" }, { opacity: 0, transform: `translateY(${-rand(50, 90)}px) scale(2.2)` }], { duration: rand(900, 1500), delay: i * 60, fill: "forwards", easing: "ease-out" });
      }
      sfx(2200, 0.5, 0.04, "sawtooth", 300);
    };
    const burn = async () => {
      g(".hero").classList.add("cry"); mouth(SAD);
      await sleep(700);
      await animateTo(g(".lava"), { transform: "translate(-62px, 222px)" }, 620);
      g(".hero").classList.remove("cry");
      anims.push(g(".hero").animate([{ filter: "brightness(.2) sepia(1) saturate(6) hue-rotate(-20deg)" }], { duration: 500, fill: "forwards" }));
      sfx(220, 0.5, 0.15, "sawtooth", 70);
    };
    const fail = async (demo) => { // the water drains away, then the lava pours onto Pete
      if (demo) await handPull("p3");
      await animateTo(g(".water"), { transform: "translate(0, 140px)", opacity: 0 }, 520);
      if (demo) await handPull("p2");
      await burn();
    };
    const win = async () => {
      await handPull("p2");
      await animateTo(g(".lava"), { transform: "translate(0, 86px)" }, 520);
      g(".lava path").setAttribute("fill", "#5d636b"); g(".lava").querySelectorAll(".bub").forEach((b) => (b.style.display = "none"));
      steam(220, 190);
      anims.push(g(".water").animate([{ opacity: 0 }], { duration: 600, fill: "forwards" }));
      await handPull("p1");
      await animateTo(g(".gold"), { transform: "translate(0, 95px)" }, 560); coins();
      await handPull("p3");
      await Promise.all([animateTo(g(".gold"), { transform: "translate(12px, 228px)" }, 620), animateTo(g(".lava"), { transform: "translate(0, 218px)" }, 620)]);
      coins(); mouth(GRIN);
      for (let i = 0; i < 5; i++) setTimeout(() => sfx(1200 + i * 180, 0.07, 0.06, "square"), i * 80);
    };
    // Your turn: whatever they pull, the other pins slip out on their own and Pete gets it
    const yourTurn = () => new Promise((done) => {
      svg.classList.add("play"); handTo("p2"); hand.classList.add("hint");
      const go = async (cls) => {
        svg.classList.remove("play"); hand.classList.remove("hint"); hand.style.opacity = "0"; clearTimeout(wait);
        await pull(cls);
        await sleep(350);
        await Promise.all(["p1", "p2", "p3"].filter((p) => p !== cls).map((p) => pull(p)));
        await Promise.all([animateTo(g(".gold"), { transform: "translate(12px, 228px)" }, 620), fail(false)]);
        done();
      };
      svg.querySelectorAll(".hit").forEach((h) => h.addEventListener("pointerdown", (e) => { e.preventDefault(); if (svg.classList.contains("play")) go(h.dataset.pin); }));
      const wait = setTimeout(() => go("p2"), 12000); // no tap: the hand gives up and does it
    });
    (async () => {
      await sleep(700);
      await fail(true); if (!alive()) return; // the demo: wrong pins first
      await say("FAIL!", "#ff3b5c"); if (!alive()) return;
      reset(); await sleep(500);
      await win(); if (!alive()) return;
      await say("LEVEL 1 COMPLETE!", "#ffe03a"); if (!alive()) return;
      reset(); await sleep(400);
      await say("YOUR TURN!", "#7dff8a"); if (!alive()) return;
      await yourTurn(); if (!alive()) return;
      await say("FAIL!", "#ff3b5c"); if (!alive()) return;
      await say("99% of players<br>FAIL this level!", "#fff", { small: true }); if (!alive()) return;
      ad.querySelector(".hx-ad-end").classList.add("on");
    })();

    // A GM's check, a dice window or a fight: gone at once
    signal?.addEventListener("abort", () => { on = false; muted = true; timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); ad.remove(); setGlitch(0); resolve(); }, { once: true });
    const buy = ad.querySelector(".hx-ad-buy");
    timers.push(setTimeout(() => buy.classList.add("on"), 5000));
    buy.addEventListener("click", async () => {
      on = false; timers.forEach((t) => { clearInterval(t); clearTimeout(t); });
      setGlitch(1); tone(90, 0.5, 0.2, "sawtooth", 40);
      await sleep(650);
      ad.remove();
      await sleep(150);
      setGlitch(0);
      resolve();
    }, { once: true });
  });
}
