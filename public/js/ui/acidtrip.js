// Psychedelic colors (Ghost Eyes hallucination #41 (first numbered #67), Jason 2026-12-16): "App starts to show psychedelic colors. Acid
// trip style." Approved on acid-preview.html: "approved, add it".
// *Mine: it creeps in over 6 s, peaks for about 18 s, and drains away over 6 s (30 s in all). Three things at once:
//  - the whole app's colours cycle around the rainbow, oversaturated (a CSS filter: works on iPhones too);
//  - a slowly turning rainbow swirl tints everything, and soft glowing blobs drift across it;
//  - the screen breathes and sways, a slow "melting" wobble.
// Nothing flashes: every change is a smooth drift (No flashing slows it to half speed and softens it). The app keeps
// working underneath (the overlays take no taps).
export const ACID = { inSec: 6, peakSec: 18, outSec: 6, huePeriod: 7 };
export function acidTrip({ calm = false, target = document.documentElement } = {}) {
  const pace = calm ? 0.5 : 1, depth = calm ? 0.6 : 1;
  const swirl = document.createElement("div"), blobs = document.createElement("div");
  const base = "position:fixed;inset:-25%;pointer-events:none;z-index:9700;opacity:0;";
  swirl.style.cssText = base + "background:conic-gradient(from 0deg,#ff0080,#ff8c00,#ffe600,#00ff6a,#00e5ff,#3d5afe,#d500f9,#ff0080);mix-blend-mode:color;";
  blobs.style.cssText = base + "mix-blend-mode:screen;";
  const B = [["#ff00c8", 0.0], ["#00ffd5", 2.1], ["#ffe100", 4.2], ["#7a00ff", 1.3], ["#ff5a00", 3.4]];
  blobs.innerHTML = B.map(([c]) => `<i style="position:absolute;width:55vmax;height:55vmax;border-radius:50%;background:radial-gradient(circle,${c} 0%,transparent 62%);left:0;top:0"></i>`).join("");
  document.body.append(swirl, blobs);
  const dots = [...blobs.children];
  const total = ACID.inSec + ACID.peakSec + ACID.outSec;
  const t0 = performance.now();
  return new Promise((done) => {
    const frame = (now) => {
      const t = (now - t0) / 1000;
      // how strong it is right now: eases in, holds, eases out
      const k = depth * (t < ACID.inSec ? Math.pow(t / ACID.inSec, 1.6) : t < ACID.inSec + ACID.peakSec ? 1 : Math.max(0, 1 - (t - ACID.inSec - ACID.peakSec) / ACID.outSec));
      const s = t * pace;
      const hue = (s / ACID.huePeriod) * 360;
      target.style.filter = `hue-rotate(${(hue * k).toFixed(1)}deg) saturate(${(1 + 2.2 * k).toFixed(2)}) contrast(${(1 + 0.15 * k).toFixed(2)})`;
      // breathing and swaying
      const sx = 1 + 0.025 * k * Math.sin(s * 1.1), sy = 1 + 0.025 * k * Math.sin(s * 0.83 + 1);
      target.style.transform = `scale(${sx.toFixed(4)},${sy.toFixed(4)}) skewX(${(1.6 * k * Math.sin(s * 0.6)).toFixed(3)}deg) skewY(${(0.9 * k * Math.sin(s * 0.47 + 2)).toFixed(3)}deg) rotate(${(0.8 * k * Math.sin(s * 0.31)).toFixed(3)}deg)`;
      target.style.transformOrigin = "50% 40%";
      swirl.style.opacity = (0.42 * k).toFixed(3);
      swirl.style.transform = `rotate(${(s * 24).toFixed(2)}deg) scale(${(1.1 + 0.1 * Math.sin(s * 0.5)).toFixed(3)})`;
      blobs.style.opacity = (0.5 * k).toFixed(3);
      dots.forEach((d, i) => {
        const ph = B[i][1];
        const x = 50 + 42 * Math.sin(s * (0.21 + i * 0.04) + ph), y = 50 + 42 * Math.cos(s * (0.17 + i * 0.05) + ph * 1.3);
        d.style.transform = `translate(calc(${x.toFixed(2)}vw - 50%), calc(${y.toFixed(2)}vh - 50%)) scale(${(0.8 + 0.35 * Math.sin(s * 0.7 + ph)).toFixed(3)})`;
      });
      if (t < total) { requestAnimationFrame(frame); return; }
      target.style.filter = ""; target.style.transform = ""; target.style.transformOrigin = "";
      swirl.remove(); blobs.remove();
      done();
    };
    requestAnimationFrame(frame);
  });
}
