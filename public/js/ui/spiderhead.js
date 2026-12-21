// The head in the lens (Ghost Eyes hallucination idea, Jason 2026-12-16): "While zooming with the magnifier, a creepy
// human head with a creepy smile is hidden somewhere on screen, only findable with the lens. After spotted it sprouts
// spider legs and runs off."
// Then: black skin, red eyes, "the legs already there when you find it. After you find it, wait 1 second, then it
// has a twitchy eye for the rest of the animation. Then 2 seconds later it moves about an inch in a random direction,
// then it scuttles away."
// *Mine: the head is about 15px across on the page (45px in the 3× lens) and sits at a random spot, drawn only inside
// the lens, never on the page itself. It counts as found once the whole head has been in the lens for about a third
// of a second. From then on it is drawn on top of everything at the lens's size (the lens no longer matters), and it
// scuttles off the nearest edge of the screen.
//
// The second one (Jason, 2026-12-21; preview: spider-escape-preview.html): "starts off exactly like the magnify zoom spider
// thing, but instead of the spider skuttleing away, it jumps towards the "camera" and starts to crawl halfway outside of the
// zoom lens. Then it crawls out of it (larger now) and walks off screen." hideSpiderHead({ escape: true }).
import { lensHooks, magnifyAt, holdLens } from "./magnifier.js";
import { sound } from "./sound.js";

// size, skin (any colour, Jason: "i need all colors for the face, not just human skin tones") and smile (1 = as first
// drawn) are the preview's controls.
export const SPIDERHEAD = {
  headPx: 15, size: 1, skin: "#141414", smile: 1, findSec: 0.35,
  stillSec: 1, // found: it stays still this long, then its eye starts twitching...
  twitchSec: 2, // ...and this long later...
  stepPx: 96, stepSec: 0.55, // ...it walks about an inch (96px on screen) in a random direction...
  runSpeed: 560, // ...then scuttles away
};
// The escape, in seconds after its step: it crouches, leaps at the glass, presses against it, climbs halfway over the rim,
// stops there staring, pulls the rest of itself out, and walks off. glass and out: its half-width there, in lens widths.
export const ESCAPE = { crouch: 0.5, leap: 0.2, press: 1.1, climb: 1.7, stare: 1, pull: 1.1, glass: 0.27, out: 0.36, walkSpeed: 150 };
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
export function drawHead(g, R, { legs = 0, ph = 0, t = 0, skin = SPIDERHEAD.skin, smile = 1, twitch = false } = {}) {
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
    // a twitchy eye (Jason): the left eye's lid spasms shut in jerks and the eye flicks about
    let open = 1, jx = 0, jy = 0;
    if (twitch && sd < 0) {
      const sp = Math.sin(t * 31) + Math.sin(t * 17.3 + 1) + Math.sin(t * 7.1);
      open = sp > 1.4 ? 0.15 : sp > 0.9 ? 0.55 : 1;
      jx = (Math.sin(t * 53) * 0.5 + Math.sin(t * 89)) * 0.02 * R; jy = Math.sin(t * 71) * 0.012 * R;
    }
    // red eyes (Jason), glowing a little
    const ir = g.createRadialGradient(ex, ey, 0, ex, ey, 0.14 * R);
    ir.addColorStop(0, "#ff3b2f"); ir.addColorStop(0.6, "#b3120c"); ir.addColorStop(1, "#4a0503");
    g.fillStyle = ir; g.beginPath(); g.ellipse(ex + jx, ey + 0.01 * R + jy, 0.13 * R, 0.075 * R * open, 0, 0, 7); g.fill();
    if (open > 0.3) { g.fillStyle = "#050302"; g.beginPath(); g.arc(ex + jx + sd * -0.015 * R + Math.sin(t * 0.7) * 0.01 * R, ey + 0.01 * R + jy, 0.035 * R * Math.min(1, open * 1.4), 0, 7); g.fill(); }
    g.strokeStyle = "rgba(30,15,10,.7)"; g.lineWidth = 0.03 * R;
    g.beginPath(); g.ellipse(ex + jx, ey + 0.01 * R + jy, 0.13 * R, 0.075 * R * open, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); // heavy lid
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
// The head lives on the page (page px). While the lens is open it is drawn inside the lens, moved by the same sums as
// the page copy there, so it stays locked to the background however the lens pans (Jason: "The movement should match
// the background as the zoom pans around", "it still seems to slide around"), also after it's found. If the lens
// closes after it was found, it carries on at the size it was seen, on top of the screen, and runs off from there.
// Distances it moves (the inch, its running speed) are as seen: in the lens they're a third as far across the page.
let head = null; // { x, y, seen, found, t, ph, wob, sa, dir, free, done }
let view = null, lastView = null; // the lens: { lens, x, y, size, k }
let lensCanvas = null, overlay = null, loop = 0, lastT = 0;
const R0 = () => SPIDERHEAD.headPx * SPIDERHEAD.size / 2; // the head's half-width on the page

lensHooks.add((v) => {
  view = v;
  if (v) lastView = v;
  if (!head) return;
  if (!v && head.found && !head.free) goFree();
  paint(performance.now());
  wake();
});
function wake() { if (!loop) { lastT = performance.now(); loop = requestAnimationFrame(tick); } }

function tick(now) {
  loop = 0;
  if (!head) return;
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (head.found) move(dt);
  if (!head) return;
  if (!head.found && !lensShowing()) return; // nothing to do until the lens opens again
  paint(now, dt);
  if (head) loop = requestAnimationFrame(tick);
}
const lensShowing = () => Boolean(view && view.lens.isConnected);

// Found: still for a second, then a twitchy eye; 2 seconds later about an inch in a random direction; then it runs.
function move(dt) {
  const h = head, { stillSec, twitchSec, stepPx, stepSec, runSpeed } = SPIDERHEAD;
  h.t += dt;
  // seen-px → the units it lives in (page px in the lens, screen px once free)
  const k = h.free ? 1 : (lastView?.k || 3);
  const R = h.free ? h.R : R0() * k;
  const W = innerWidth, H = innerHeight;
  const stepAt = stillSec + twitchSec, runAt = stepAt + stepSec;
  h.bob = 0;
  if (h.t >= stepAt && h.t < runAt) {
    if (h.sa == null) {
      // a random direction, turned back inward if it would leave the screen
      let sa = rand(0, Math.PI * 2); const d = stepPx / k, m = (R / k) * 2;
      if (h.x + Math.cos(sa) * d < m || h.x + Math.cos(sa) * d > W - m) sa = Math.PI - sa;
      if (h.y + Math.sin(sa) * d < m || h.y + Math.sin(sa) * d > H - m) sa = -sa;
      h.sa = sa;
    }
    const e = (q) => q * q * (3 - 2 * q);
    const f = Math.min(1, (h.t - stepAt) / stepSec), f0 = Math.max(0, (h.t - dt - stepAt) / stepSec);
    h.x += Math.cos(h.sa) * (stepPx / k) * (e(f) - e(f0)); h.y += Math.sin(h.sa) * (stepPx / k) * (e(f) - e(f0));
    h.ph += dt * 24; h.bob = Math.abs(Math.sin(h.ph)) * R * 0.06;
  } else if (h.t >= runAt && h.escape) {
    escape(h.t - runAt, dt);
  } else if (h.t >= runAt) {
    if (h.dir == null) { const d = [h.y, W - h.x, H - h.y, h.x]; h.dir = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][d.indexOf(Math.min(...d))] + rand(-0.4, 0.4); }
    const v = runSpeed * Math.min(1, (h.t - runAt) / 0.2) * (R / 22) / k;
    h.wob += dt * 9;
    const a = h.dir + Math.sin(h.wob) * 0.35;
    h.x += Math.cos(a) * v * dt; h.y += Math.sin(a) * v * dt;
    h.ph += dt * 32; h.bob = Math.abs(Math.sin(h.ph)) * R * 0.08;
    // gone once it's off the screen (on the page, or for real once free)
    const r = R / k * 3.5;
    if (h.x < -r || h.x > W + r || h.y < -r || h.y > H + r) finish();
  }
}

// It comes out. From here it is drawn on top of the screen, cut off by the lens's edge except on the side it climbs over.
function escape(t, dt) {
  const h = head, E = ESCAPE;
  if (!h.out) {
    // The lens was closed after it was found: it opens again around it, by itself.
    if (!lensShowing()) { magnifyAt(h.x, h.y); if (lensShowing()) h.free = false; }
    const v = lensShowing() ? view : { x: h.x, y: h.y, size: 190, k: 1, none: true };
    holdLens(true);
    const from = h.free ? { x: h.x, y: h.y } : { x: v.x + (h.x - v.x) * v.k, y: v.y + (h.y - v.y) * v.k };
    // Out over the side with the most room to walk (down, toward the player, when it's close).
    const room = [[Math.PI / 2, (innerHeight - v.y) * 1.3], [0, innerWidth - v.x], [Math.PI, v.x], [-Math.PI / 2, v.y * 0.8]].sort((a, b) => b[1] - a[1])[0][0];
    h.out = { v, from, dir: room, rim: v.size / 2, ticks: 0, hit: false };
    h.R = R0() * SPIDERHEAD_K; h.free = true;
    lensCanvas?.remove();
    openOverlay();
  }
  const o = h.out, { v, from, dir, rim } = o, small = R0() * SPIDERHEAD_K, glass = v.size * E.glass, big = Math.min(v.size * E.out, innerWidth * 0.2);
  const c = Math.cos(dir), s = Math.sin(dir), smooth = (q) => { const k = Math.max(0, Math.min(1, q)); return k * k * (3 - 2 * k); };
  let along = 0; o.edge = rim * 1.1; o.shake = 0; // edge: past this line (from the lens's middle, the way it climbs) nothing cuts it off
  const step = (rate, high) => { h.ph += dt * rate; h.bob = Math.abs(Math.sin(h.ph)) * h.R * high; if (Math.floor(h.ph / Math.PI) !== o.ticks) { o.ticks = Math.floor(h.ph / Math.PI); tap(); } };
  let at = t - E.crouch;
  if (at < 0) { // sinks down, shivering
    h.R = small * (1 - 0.12 * smooth(t / E.crouch)); h.x = from.x + Math.sin(t * 90) * 0.8; h.y = from.y + small * 0.2 * smooth(t / E.crouch); return;
  }
  if (at < E.leap) { const k = (at / E.leap) ** 2; h.R = small + (glass * 1.3 - small) * k; h.x = from.x + (v.x - from.x) * k; h.y = from.y + (v.y - from.y) * k; h.ph = 1.2; return; }
  at -= E.leap;
  if (!o.hit) { o.hit = true; bump(); }
  h.x = v.x; h.y = v.y;
  if (at < E.press) { h.R = glass * (1 + 0.3 * Math.exp(-at * 14)); o.shake = Math.exp(-at * 9) * Math.sin(at * 70) * 7; if (at > 0.45) step(5, 0); return; }
  at -= E.press;
  if (at < E.climb + E.stare) { // two heaves, then it hangs there half out
    const q = at / E.climb, k = q < 0.5 ? smooth(q / 0.4) * 0.45 : 0.45 + smooth((q - 0.5) / 0.45) * 0.55;
    along = rim * k; h.R = glass * (1 + 0.12 * k); o.edge = rim * (1 - k * 0.95);
    if (at < E.climb) step((q > 0.4 && q < 0.5) || q > 0.95 ? 3 : 10, 0.05);
  } else {
    at -= E.climb + E.stare;
    const k = smooth(at / E.pull), walked = Math.max(0, at - E.pull * 0.8);
    along = rim * (1 + 0.75 * k) + walked * E.walkSpeed; h.R = glass * 1.12 + (big - glass * 1.12) * k; o.edge = rim * (0.05 - 3 * k);
    step(k < 1 ? 12 : 9, 0.07);
    o.free = k; o.sway = Math.sin(h.ph / 2) * h.R * 0.12 * k;
    if (k >= 1 && !o.let) { o.let = true; o.edge = -Infinity; holdLens(false); }
    if (o.let) o.edge = -Infinity;
  }
  h.x = v.x + c * along - s * (o.sway || 0); h.y = v.y + s * along + c * (o.sway || 0);
  const r = h.R * 2.9;
  if (h.x < -r || h.x > innerWidth + r || h.y < -r || h.y > innerHeight + r) finish();
}
const SPIDERHEAD_K = 3; // the lens's zoom
const bump = () => { try { sound.uiTone?.(95, 0.22, 0.3, "sine", 38); sound.uiTone?.(1500, 0.05, 0.05, "triangle", 500); } catch { /* no sound */ } };
const tap = () => { try { sound.uiTone?.(rand(1500, 2300), 0.02, 0.025, "square", 700); } catch { /* no sound */ } };

// The lens closed after it was found: carry on at the size and spot it was last seen.
function goFree() {
  const v = lastView, k = v?.k || 3;
  head.free = true;
  if (v) { head.x = v.x + (head.x - v.x) * k; head.y = v.y + (head.y - v.y) * k; }
  head.R = R0() * k;
  lensCanvas?.remove();
  openOverlay();
}
function openOverlay() {
  if (overlay) return;
  overlay = document.createElement("canvas");
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483601";
  document.body.append(overlay);
}

function finish() {
  const done = head.done;
  if (head.out) holdLens(false);
  head = null;
  lensCanvas?.remove(); overlay?.remove(); overlay = null;
  done?.();
}

function drawAt(g, x, y, R) {
  const h = head;
  g.save(); g.translate(x, y - (h.bob || 0));
  if (h.found) { g.save(); g.filter = `blur(${R * 0.25}px)`; g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.ellipse(R * 0.15, R * 1.35 + (h.bob || 0), R * 2.2, R * 0.3, 0, 0, 7); g.fill(); g.restore(); }
  drawHead(g, R, { legs: 1, ph: h.ph, t: h.found ? h.t : performance.now() / 1000, skin: SPIDERHEAD.skin, smile: SPIDERHEAD.smile, twitch: h.found && h.t >= SPIDERHEAD.stillSec });
  g.restore();
}

function paint(now, dt = 0) {
  const h = head;
  if (!h) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (h.free) {
    const W = innerWidth, H = innerHeight;
    if (overlay.width !== Math.round(W * dpr) || overlay.height !== Math.round(H * dpr)) { overlay.width = Math.round(W * dpr); overlay.height = Math.round(H * dpr); }
    const g = overlay.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (h.out) paintOut(g, h); else drawAt(g, h.x, h.y, h.R);
    return;
  }
  if (!lensShowing()) { lensCanvas?.remove(); return; }
  const { lens, x, y, size, k } = view;
  if (!lensCanvas) { lensCanvas = document.createElement("canvas"); lensCanvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"; }
  if (lensCanvas.parentElement !== lens) lens.append(lensCanvas);
  if (lensCanvas.width !== Math.round(size * dpr)) { lensCanvas.width = lensCanvas.height = Math.round(size * dpr); }
  const g = lensCanvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, size, size);
  // the same sum the magnifier uses for the page copy: page point p shows at size/2 + (p - finger) * k
  const lx = size / 2 + (h.x - x) * k, ly = size / 2 + (h.y - y) * k, R = R0() * k;
  drawAt(g, lx, ly, R);
  if (!h.found) {
    // found: the whole head inside the lens for a moment
    const inside = Math.hypot(lx - size / 2, ly - size / 2) + R * 1.15 < size / 2;
    h.seen = inside ? h.seen + dt : 0;
    if (h.seen >= SPIDERHEAD.findSec) { h.found = true; h.t = 0; }
  }
}

// Climbing out: inside the lens, or past the edge line, it shows; the rest of it is still behind the lens's rim.
function paintOut(g, h) {
  const { v, dir, rim, edge, shake, free = 0 } = h.out, open = edge === -Infinity || v.none, far = innerWidth + innerHeight;
  if (v.lens?.isConnected) v.lens.style.transform = shake ? `translate(${shake.toFixed(1)}px, ${(-shake * 0.6).toFixed(1)}px)` : "none";
  g.save(); g.translate(shake, -shake * 0.6);
  const turned = (path) => { g.save(); g.translate(v.x, v.y); g.rotate(dir); g.beginPath(); path(); g.restore(); };
  if (!open) { g.save(); turned(() => { g.arc(0, 0, rim, 0, Math.PI * 2); g.closePath(); g.rect(edge, -far, far * 2, far * 2); }); g.clip(); }
  // Its shadow falls on the page, further away the more of it is out.
  if (edge < rim) {
    const R = h.R, sx = h.x + R * 0.2, sy = h.y + R * (0.9 + 0.35 * free), sh = g.createRadialGradient(0, 0, 0, 0, 0, R * 2.4);
    sh.addColorStop(0, "rgba(0,0,0,.6)"); sh.addColorStop(1, "rgba(0,0,0,0)");
    g.save(); g.translate(sx, sy); g.scale(1, 0.42); g.fillStyle = sh; g.beginPath(); g.arc(0, 0, R * 2.4, 0, 7); g.fill(); g.restore();
  }
  drawAt(g, h.x, h.y, h.R);
  if (!open) {
    g.restore();
    // The rim goes over what is still inside.
    g.save(); turned(() => g.rect(-far * 2, -far, far * 2 + edge, far * 2)); g.clip();
    for (const [r, w, c] of [[rim + 1, 2, "rgba(143, 227, 176, .85)"], [rim + 3.5, 3, "rgba(0, 0, 0, .55)"]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(v.x, v.y, r, 0, 7); g.stroke(); }
    g.restore();
  }
  g.restore();
}

// A random spot the lens can open over (it shows nothing over bare background), away from the screen's edges.
function pickSpot() {
  let best = null;
  for (let i = 0; i < 60; i++) {
    const x = rand(0.12, 0.88) * innerWidth, y = rand(0.12, 0.82) * innerHeight;
    best = { x, y };
    // the spot and the area around it (where fingers would be) must all be something the lens can show
    const ok = [[0, 0], [-24, 0], [24, 0], [0, -24], [0, 24]].every(([dx, dy]) => {
      const el = document.elementFromPoint(x + dx, y + dy);
      return el && el !== document.body && el !== document.documentElement && !el.closest?.(".mag-lens");
    });
    if (ok) return best;
  }
  return best;
}

// Hides the head somewhere on screen. Resolves once it has been found and has run off. The promise's id names this
// head, for forgetSpiderHead.
let lastId = 0;
export function hideSpiderHead({ x, y, escape: escapes = false } = {}) {
  const id = ++lastId;
  if (x == null || y == null) ({ x, y } = pickSpot());
  const p = new Promise((done) => {
    head = { id, x, y, seen: 0, found: false, t: 0, ph: 0, wob: rand(0, 6), sa: null, dir: null, free: false, escape: escapes, done };
    if (lensShowing()) wake();
  });
  p.id = id;
  return p;
}
export const spiderHeadSpot = () => (head && !head.found ? { x: head.x, y: head.y } : null);
// Takes the head away (only that one, if an id is given; never one that has been found and is running off).
export function forgetSpiderHead(id) { if (head && (id == null || (head.id === id && !head.found))) finish(); }
