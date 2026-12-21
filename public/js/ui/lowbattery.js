// Ghost Eyes hallucination idea, the dead battery (Jason, 2026-12-16): "Grey screen with a flashing low battery icon
// for 3 seconds. Screen goes black. Then it goes bright red and digitally glitches back to normal. Activated after
// combat or practice ends." (Bright red at Jason's word, though red is otherwise kept for game-wide pauses.)
// *Mine: the phone-style battery (an empty outline with a thin red sliver, blinking twice a second), black for 1.2 s,
// the red holding 0.35 s, then breaking up in sideways-shifting bands with colour fringes that drop away over about
// 1.2 s. With No flashing on, the battery pulses slowly, the red fades in, and the bands go more gently.
// Taps do nothing while it plays. Nothing real changes.
// Then: "wait like 7 seconds longer before the red flash. Keep the screen red for 3 more seconds before the glitch
// transition. instead of grey, have the screen black with a white battery icon." (black 8.2 s, red 3.35 s)

import { leaving } from "./ghostslot.js";
export const LOW_BATTERY = { greySec: 3, blackSec: 8.2, redSec: 3.35, glitchSec: 1.2, bands: 22 };
const RED = "#ff1a1a";

const STYLE = `
.lb{position:fixed;inset:0;z-index:2290;touch-action:none;cursor:default}
.lb-grey{position:absolute;inset:0;background:#000;display:grid;place-items:center}
.lb-grey svg{width:min(34vw,150px);height:auto;animation:lb-blink 1s steps(1,end) infinite}
.lb.soft .lb-grey svg{animation:lb-pulse 2s ease-in-out infinite alternate}
@keyframes lb-blink{50%{opacity:0}}
@keyframes lb-pulse{from{opacity:1}to{opacity:.25}}
.lb-black{position:absolute;inset:0;background:#000}
.lb-band{position:absolute;left:0;right:0;background:${RED};will-change:transform}
.lb.soft .lb-red-in{animation:lb-fade .4s ease-out both}
@keyframes lb-fade{from{opacity:0}}
@media (prefers-reduced-motion: reduce){.lb-grey svg{animation:lb-pulse 2s ease-in-out infinite alternate}}`;
const BATTERY = `<svg viewBox="0 0 120 60" aria-hidden="true"><rect x="3" y="3" width="104" height="54" rx="10" fill="none" stroke="#fff" stroke-width="5"/>
<rect x="108" y="20" width="9" height="20" rx="3" fill="#fff"/><rect x="10" y="10" width="11" height="40" rx="4" fill="#fff"/></svg>`;

let styled = false, showing = false;
export const lowBatteryShowing = () => showing;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);

// Resolves when the app is back.
export async function showLowBattery({ host = document.body, noFlash = false, timing = LOW_BATTERY, signal = null } = {}) {
  const until = leaving(signal);
  if (showing) return false;
  showing = true;
  if (!styled) { const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s); styled = true; }
  const el = document.createElement("div");
  el.className = `lb${noFlash ? " soft" : ""}`;
  el.setAttribute("aria-hidden", "true");
  if (host !== document.body) el.style.position = "absolute";
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  for (const t of ["pointerdown", "click", "touchstart", "keydown"]) el.addEventListener(t, stop, true);
  host.append(el);
  try {
    el.innerHTML = `<div class="lb-grey">${BATTERY}</div>`;
    await until(sleep(timing.greySec * 1000));
    el.innerHTML = `<div class="lb-black"></div>`;
    await until(sleep(timing.blackSec * 1000));
    // Bright red, in bands that will break apart.
    const n = timing.bands, h = 100 / n;
    el.innerHTML = Array.from({ length: n }, (_, i) => `<div class="lb-band lb-red-in" style="top:${(i * h).toFixed(3)}%;height:${(h + 0.2).toFixed(3)}%"></div>`).join("");
    const bands = [...el.querySelectorAll(".lb-band")];
    await until(sleep(timing.redSec * 1000 + (noFlash ? 400 : 0)));
    // Each band goes at its own moment; until then it jumps sideways with a colour fringe.
    const total = timing.glitchSec * 1000 * (noFlash ? 1.6 : 1);
    const goneAt = bands.map(() => rand(0.1, 1) * total);
    const t0 = performance.now();
    while (performance.now() - t0 < total) {
      const t = performance.now() - t0, k = t / total;
      bands.forEach((b, i) => {
        if (t >= goneAt[i]) { b.style.display = "none"; return; }
        const jump = Math.random() < (noFlash ? 0.25 : 0.6) ? rand(-1, 1) * (8 + k * 40) * (noFlash ? 0.4 : 1) : 0;
        b.style.transform = `translateX(${jump.toFixed(1)}vw)`;
        b.style.boxShadow = jump ? `${(-jump * 0.3).toFixed(1)}vw 0 0 rgba(0,255,255,.55), ${(jump * 0.2).toFixed(1)}vw 0 0 rgba(255,255,255,.35)` : "none";
        b.style.opacity = noFlash ? String(1 - k * 0.5) : Math.random() < 0.15 ? "0" : "1";
      });
      await until(sleep(noFlash ? 90 : 50));
    }
    return true;
  } finally {
    el.remove();
    showing = false;
  }
}
