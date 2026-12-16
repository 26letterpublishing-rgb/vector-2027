// The skull flies past (Ghost Eyes shared hallucination idea, Jason 2026-12-16): "A shared hallucination that can only
// happen to players who had the sinistar hallucination eat them in the past. The sinistar inspired skull flys past the
// Ghostwalkers screen, roaring. Then it happens again to each active PC one after another."
// *Mine: the same flaming skull as #47 (its three frames and its T-Rex roar and growl) swoops across the screen from
// one side to the other in an arc, chomping, starting smaller and growing as it passes (Jason), with a fading trail; the screen
// dims a little while it's there. It doesn't bite anyone. 3.2 seconds.
import { loadSkullFrames, skullFrames, skullTrexRoar, skullGrowl } from "./skullattack.js";

// Jason: each pass "a tiny bit longer" than 2.8 s; the next phone's starts while this one's is still going ("increase
// the overlap to 1.45 seconds").
export const FLYBY = { flySec: 3.2, overlapSec: 1.45 };
// How long after the Ghostwalker's pass the order-th next phone's starts (ms).
export const delayFor = (order) => order * (FLYBY.flySec - FLYBY.overlapSec) * 1000;
// *Each next phone's roar is 3 semitones higher (×1.19 each: 1, 1.19, 1.41, 1.68 ...).
export const pitchFor = (order) => Math.pow(2, (3 * order) / 12);
const rand = (a, b) => a + Math.random() * (b - a);

// box: play inside this element (it should clip, e.g. overflow:hidden; the previews' phones) instead of the whole screen.
// fromLeft: which side it comes in from. sound: play the roar. pitch: the roar's pitch (1 = as on #47; Jason: "up the
// sound effect pitch each time", so each next phone's is higher). Resolves when it has gone.
export async function skullFlyBy({ box = null, fromLeft = Math.random() < 0.5, sound = true, pitch = 1 } = {}) {
  await loadSkullFrames();
  const rect = box ? box.getBoundingClientRect() : { width: innerWidth, height: innerHeight };
  const W = rect.width, H = rect.height, dpr = Math.min(2, devicePixelRatio || 1);
  const pos = box ? "absolute" : "fixed";
  const dim = document.createElement("div");
  dim.style.cssText = `position:${pos};inset:0;background:#000;opacity:0;transition:opacity .4s;pointer-events:none;z-index:2090`;
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = `position:${pos};inset:0;width:100%;height:100%;pointer-events:none;z-index:2100`;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  (box || document.body).append(dim, cv);
  const g = cv.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  requestAnimationFrame(() => { dim.style.opacity = "0.35"; });
  if (sound) { try { skullTrexRoar(2, pitch); skullGrowl(0.9, 0, pitch); } catch { /* no sound yet */ } }
  const big = Math.min(W, H) * 0.5; // the size it ends at, leaving the screen
  const y0 = H * rand(0.25, 0.5), y1 = H * rand(0.2, 0.55), dip = H * rand(0.08, 0.18);
  const sx = fromLeft ? -big : W + big, ex = fromLeft ? W + big : -big;
  const trail = [];
  const ms = FLYBY.flySec * 1000;
  await new Promise((done) => {
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; // eases in and out of the screen
      const x = sx + (ex - sx) * e;
      const y = y0 + (y1 - y0) * e + Math.sin(k * Math.PI) * dip + Math.sin(k * 23) * 5;
      const size = big * (0.3 + 0.7 * e) + Math.sin(k * 40) * 4; // small coming in, growing as it passes; flames flicker
      const frame = [0, 1, 2, 1][Math.floor(k * 22) % 4]; // chomping
      trail.push({ x, y, size, frame }); if (trail.length > 8) trail.shift();
      const shake = Math.sin(k * Math.PI) * 3;
      g.setTransform(dpr, 0, 0, dpr, rand(-shake, shake) * dpr, rand(-shake, shake) * dpr);
      g.clearRect(-10, -10, W + 20, H + 20);
      const draw = (p, alpha, tilt) => {
        const f = skullFrames[p.frame]; if (!f) return;
        g.save(); g.globalAlpha = alpha; g.translate(p.x, p.y); g.rotate(tilt); if (!fromLeft) g.scale(-1, 1);
        g.drawImage(f, -p.size / 2, -p.size / 2, p.size, p.size); g.restore();
      };
      trail.forEach((p, i) => draw(p, 0.06 + i * 0.03, 0));
      draw({ x, y, size, frame }, 1, (fromLeft ? 1 : -1) * Math.cos(k * Math.PI) * 0.18);
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
  dim.style.opacity = "0";
  cv.remove();
  setTimeout(() => dim.remove(), 450);
  return true;
}
