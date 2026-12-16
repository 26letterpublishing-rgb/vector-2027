// The head in the lens (Ghost Eyes hallucination idea, Jason 2026-12-16): "While zooming with the magnifier, a creepy
// human head with a creepy smile is hidden somewhere on screen, only findable with the lens. After spotted it sprouts
// spider legs and runs off."
// *Mine: a small pale bald head (about 15px across on the page, so 45px in the 3× lens) sits at a random spot. It is
// drawn only inside the lens, never on the page itself. Once the whole head has been in the lens for about a third of
// a second, it sprouts eight spider legs and scuttles off the nearest edge of the screen, at the lens's size, on top
// of everything (the lens no longer matters).
import { lensHooks } from "./magnifier.js";

// size, skin (any colour, Jason: "i need all colors for the face, not just human skin tones") and smile (1 = as first
// drawn) are the preview's controls.
export const SPIDERHEAD = { headPx: 15, size: 1, skin: "#c3b6a7", smile: 1, findSec: 0.35, sproutSec: 0.7, staresSec: 0.25, runSpeed: 560 };
// The face's shades from its one colour: [highlight, mid, edge, ear]
function tone(hex, i) {
  const n = parseInt(String(hex).replace("#", ""), 16) || 0xc3b6a7;
  let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = d === 0 ? 0 : mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const L = [Math.min(0.93, l + 0.2), l, Math.max(0.04, l - 0.38), Math.max(0.05, l - 0.12)][i];
  const S = [sat * 0.8, sat, sat * 0.9, sat][i];
  return `hsl(${h.toFixed(0)}, ${(S * 100).toFixed(0)}%, ${(L * 100).toFixed(0)}%)`;
}
const rand = (a, b) => a + Math.random() * (b - a);

// ----------------------------------------------------------------------------- the drawing ---
// Centred on (0,0); R = half the head's width. legs 0..1 = how far the legs have grown; ph = the legs' gait.
export function drawHead(g, R, { legs = 0, ph = 0, t = 0, skin = SPIDERHEAD.skin, smile = 1 } = {}) {
  g.lineCap = "round"; g.lineJoin = "round";
  if (legs > 0) {
    for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) {
      // spider legs: each arches up and out to a high knee, then down to a foot below the head
      const group = (i + (sd > 0 ? 1 : 0)) % 2;
      const s = Math.sin(ph + group * Math.PI);
      const bx = sd * 0.6 * R, by = (-0.2 + i * 0.2) * R;
      const L1 = 1.35 * R * legs, L2 = 2.0 * R * legs;
      const ka = -1.0 + i * 0.28 + s * 0.18; // knee direction (up and out)
      const fa = 1.05 + i * 0.12 - s * 0.15; // foot direction (down and out)
      const lift = Math.max(0, s) * 0.18 * R * legs;
      const kx = bx + sd * Math.cos(ka) * L1, ky = by + Math.sin(ka) * L1 - lift;
      const fx = kx + sd * Math.cos(fa) * L2 * (0.75 + i * 0.08), fy = ky + Math.sin(fa) * L2 * (0.75 + i * 0.08) - lift;
      for (const [w, c] of [[0.17, "#1a110d"], [0.1, "#5e4a3e"]]) {
        g.strokeStyle = c;
        g.lineWidth = w * R; g.beginPath(); g.moveTo(bx, by); g.lineTo(kx, ky); g.stroke();
        g.lineWidth = w * 0.62 * R; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
      }
      // bristles
      g.lineWidth = 0.03 * R; g.strokeStyle = "#2a1d17";
      for (let k = 1; k < 6; k++) {
        const f = k / 6, px = kx + (fx - kx) * f, py = ky + (fy - ky) * f;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + sd * 0.12 * R, py - 0.08 * R); g.stroke();
      }
      g.fillStyle = "#7a6455"; g.beginPath(); g.arc(kx, ky, 0.08 * R, 0, 7); g.fill();
    }
  }
  // ears
  g.fillStyle = tone(skin, 3);
  for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * 0.76 * R, 0.02 * R, 0.13 * R, 0.24 * R, 0, 0, 7); g.fill(); }
  // skull: pale, bald, a little long
  const sk = g.createRadialGradient(-0.25 * R, -0.4 * R, 0.1 * R, 0, 0, 1.1 * R);
  sk.addColorStop(0, tone(skin, 0)); sk.addColorStop(0.55, tone(skin, 1)); sk.addColorStop(1, tone(skin, 2));
  g.fillStyle = sk; g.beginPath(); g.ellipse(0, -0.05 * R, 0.76 * R, R, 0, 0, 7); g.fill();
  // brow and cheekbone shadows
  g.fillStyle = "rgba(60,40,30,.28)";
  g.beginPath(); g.ellipse(0, -0.3 * R, 0.6 * R, 0.12 * R, 0, 0, 7); g.fill();
  for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * 0.45 * R, 0.2 * R, 0.16 * R, 0.25 * R, sd * 0.3, 0, 7); g.fill(); }
  // sunken eyes: dark sockets, yellowed whites, tiny staring pupils
  for (const sd of [-1, 1]) {
    const ex = sd * 0.29 * R, ey = -0.13 * R;
    const so = g.createRadialGradient(ex, ey, 0, ex, ey, 0.27 * R);
    so.addColorStop(0, "rgba(20,8,5,.95)"); so.addColorStop(0.6, "rgba(40,20,14,.6)"); so.addColorStop(1, "rgba(60,40,30,0)");
    g.fillStyle = so; g.beginPath(); g.ellipse(ex, ey, 0.27 * R, 0.21 * R, 0, 0, 7); g.fill();
    g.fillStyle = "#e3dcbf"; g.beginPath(); g.ellipse(ex, ey + 0.01 * R, 0.13 * R, 0.075 * R, 0, 0, 7); g.fill();
    g.fillStyle = "#050302"; g.beginPath(); g.arc(ex + sd * -0.015 * R + Math.sin(t * 0.7) * 0.01 * R, ey + 0.01 * R, 0.04 * R, 0, 7); g.fill();
    g.strokeStyle = "rgba(30,15,10,.7)"; g.lineWidth = 0.03 * R;
    g.beginPath(); g.ellipse(ex, ey + 0.01 * R, 0.13 * R, 0.075 * R, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); // heavy lid
    g.strokeStyle = "rgba(70,45,35,.45)"; g.lineWidth = 0.02 * R; // bags
    g.beginPath(); g.arc(ex, ey + 0.03 * R, 0.17 * R, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
  }
  // nose
  g.strokeStyle = "rgba(70,45,35,.55)"; g.lineWidth = 0.035 * R;
  g.beginPath(); g.moveTo(0.02 * R, -0.04 * R); g.quadraticCurveTo(0.07 * R, 0.07 * R, 0.0, 0.09 * R); g.stroke();
  g.fillStyle = "rgba(30,15,10,.7)";
  for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * 0.065 * R, 0.1 * R, 0.035 * R, 0.022 * R, 0, 0, 7); g.fill(); }
  // the grin: far too wide, corners pulled up toward the ears, packed with teeth
  const sm = Math.max(0.4, Math.min(1.6, smile));
  const Rr = Math.min(0.74, 0.6 * (0.55 + 0.45 * sm)) * R, L = -Rr, cy = 0.2 * R; // higher (Jason)
  const top = (x) => cy + 0.2 * sm * R * (1 - (x / Rr) ** 2) - 0.06 * R * (x / Rr) ** 4;
  const bot = (x) => cy + Math.min(0.6, 0.42 * sm) * R * (1 - (x / Rr) ** 2) ** 0.8;
  g.fillStyle = "#1c0605";
  g.beginPath(); g.moveTo(L, cy);
  for (let x = L; x <= Rr; x += R * 0.04) g.lineTo(x, top(x));
  for (let x = Rr; x >= L; x -= R * 0.04) g.lineTo(x, bot(x));
  g.closePath(); g.fill();
  g.save(); g.clip();
  // teeth: a top and a bottom row, slightly yellow, uneven
  const n = Math.round(10 + 6 * sm);
  for (let k = 0; k < n; k++) {
    const x0 = L + (Rr - L) * (k / n), x1 = L + (Rr - L) * ((k + 1) / n), xm = (x0 + x1) / 2;
    const shade = 0.82 + 0.18 * Math.abs(Math.sin(k * 2.7));
    g.fillStyle = `rgb(${Math.round(226 * shade)},${Math.round(214 * shade)},${Math.round(170 * shade)})`;
    const th = (bot(xm) - top(xm)) * 0.48;
    g.fillRect(x0 + 0.006 * R, top(xm) - 0.02 * R, x1 - x0 - 0.012 * R, th);
    g.fillRect(x0 + 0.006 * R, bot(xm) - th + 0.01 * R, x1 - x0 - 0.012 * R, th);
  }
  g.restore();
  g.strokeStyle = "rgba(90,30,28,.8)"; g.lineWidth = 0.035 * R;
  g.beginPath(); for (let x = L; x <= Rr; x += R * 0.04) (x === L ? g.moveTo : g.lineTo).call(g, x, top(x)); g.stroke();
  g.beginPath(); for (let x = L; x <= Rr; x += R * 0.04) (x === L ? g.moveTo : g.lineTo).call(g, x, bot(x)); g.stroke();
  // creases at the mouth's corners
  g.strokeStyle = "rgba(60,35,25,.5)"; g.lineWidth = 0.03 * R;
  for (const sd of [-1, 1]) { g.beginPath(); g.arc(sd * (Rr - 0.05 * R), cy - 0.08 * R, 0.16 * R, sd > 0 ? -0.5 : Math.PI - 1.3, sd > 0 ? 1.3 : Math.PI + 0.5); g.stroke(); }
  // chin shadow
  g.fillStyle = "rgba(40,25,20,.25)"; g.beginPath(); g.ellipse(0, 0.86 * R, 0.4 * R, 0.1 * R, 0, 0, 7); g.fill();
}

// ------------------------------------------------------------------------ hiding and running ---
let hidden = null; // { x, y, seen, done } in page (screen) px
let view = null; // the lens as it is now: { lens, x, y, size, k }
let lensCanvas = null, loop = 0, lastT = 0;

// The head is redrawn the moment the lens moves (in the same step, so it never lags a frame behind the page in the
// lens: Jason, "The movement should match the background as the zoom pans around"), and every frame besides, for the
// time it has been seen.
lensHooks.add((v) => {
  view = v;
  if (!hidden || !v) return;
  paint(performance.now(), 0);
  if (!loop) { lastT = performance.now(); loop = requestAnimationFrame(tick); }
});

function tick(now) {
  loop = 0;
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (paint(now, dt)) loop = requestAnimationFrame(tick);
}

// Draws the head in the lens; false once there's nothing more to draw.
function paint(now, dt) {
  if (!hidden || !view || !view.lens.isConnected) { lensCanvas?.remove(); return false; }
  const { lens, x, y, size, k } = view;
  if (!lensCanvas) { lensCanvas = document.createElement("canvas"); lensCanvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"; }
  if (lensCanvas.parentElement !== lens) lens.append(lensCanvas);
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (lensCanvas.width !== Math.round(size * dpr)) { lensCanvas.width = lensCanvas.height = Math.round(size * dpr); }
  const g = lensCanvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, size, size);
  const R = SPIDERHEAD.headPx * SPIDERHEAD.size / 2;
  const lx = size / 2 + (hidden.x - x) * k, ly = size / 2 + (hidden.y - y) * k;
  g.save(); g.translate(lx, ly); drawHead(g, R * k, { t: now / 1000, skin: SPIDERHEAD.skin, smile: SPIDERHEAD.smile }); g.restore();
  // found: the whole head inside the lens for a moment
  const inside = Math.hypot(lx - size / 2, ly - size / 2) + R * k * 1.15 < size / 2;
  hidden.seen = inside ? hidden.seen + dt : 0;
  if (hidden.seen >= SPIDERHEAD.findSec) {
    const h = hidden; hidden = null; lensCanvas.remove();
    runOff(x + (h.x - x) * k, y + (h.y - y) * k, R * k).then(h.done);
    return false;
  }
  return true;
}

// It sprouts legs where it was found, stares for a beat, then scuttles off the nearest edge.
function runOff(px, py, R) {
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483601";
  document.body.append(cv);
  const g = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1;
  const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; };
  size();
  const d = [py, W - px, H - py, px];
  const dir = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][d.indexOf(Math.min(...d))] + rand(-0.4, 0.4);
  let t = 0, ph = 0, x = px, y = py, wob = rand(0, 6);
  return new Promise((done) => {
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const { sproutSec, staresSec, runSpeed } = SPIDERHEAD;
      const legs = Math.min(1, t / sproutSec);
      const running = t > sproutSec + staresSec;
      let bob = 0, jit = 0;
      if (!running) { ph += dt * 6; jit = (1 - legs) * 1.5; }
      else {
        const v = runSpeed * Math.min(1, (t - sproutSec - staresSec) / 0.25) * (R / 22);
        wob += dt * 9;
        const a = dir + Math.sin(wob) * 0.35;
        x += Math.cos(a) * v * dt; y += Math.sin(a) * v * dt;
        ph += dt * 32; bob = Math.abs(Math.sin(ph)) * R * 0.08;
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const off = x < -3.5 * R || x > W + 3.5 * R || y < -3.5 * R || y > H + 3.5 * R;
      if (off) { cv.remove(); done(); return; }
      g.save(); g.translate(x + rand(-jit, jit), y - bob);
      // a soft shadow under it
      g.save(); g.filter = `blur(${R * 0.25}px)`; g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.ellipse(R * 0.15, R * 1.35 + bob, R * (0.8 + legs * 1.4), R * 0.3, 0, 0, 7); g.fill(); g.restore();
      drawHead(g, R, { legs: legs * legs * (3 - 2 * legs), ph, t, skin: SPIDERHEAD.skin, smile: SPIDERHEAD.smile });
      g.restore();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

// Hides the head somewhere on screen. Resolves once it has been found and has run off.
export function hideSpiderHead({ x, y } = {}) {
  return new Promise((done) => {
    hidden = { x: x ?? rand(0.15, 0.85) * innerWidth, y: y ?? rand(0.15, 0.8) * innerHeight, seen: 0, done };
    if (view && !loop) { lastT = performance.now(); loop = requestAnimationFrame(tick); }
  });
}
export const spiderHeadSpot = () => (hidden ? { x: hidden.x, y: hidden.y } : null);
export function forgetSpiderHead() { hidden = null; }
