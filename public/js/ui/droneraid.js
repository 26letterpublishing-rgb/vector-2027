// Ghost Eyes hallucination #78 (Jason, 2026-12-21; approved on droneraid-preview.html): "one drone flys by randomly. And then after 3
// minutes 3 drones fly by. And then 2 minutes later a swarm of drones fly by and sweep up the players character". They fly
// over the whole app. The swarm lifts a copy of the character off the map (their token is only hidden); a few seconds later
// one drone brings them back and drops them. Nothing real is touched.
//   await droneVisit({ token, sprite, drop, clear })   all of it, waits included, as ONE hallucination: it isn't over until
//                                                      the character is back. drop(): a fight runs (its time stands still
//                                                      and a pass it cut short starts over); clear(): nothing else is active
//   await flyBy(1 | 3, { drop })                       a pass across the screen
//   await droneRaid({ token, sprite, drop })           token(): the character's element on screen, or null (then the swarm
//                                                      crosses with them already in its grip); sprite: their picture sheet (or a function giving it)
import { sound } from "./sound.js";
import { droneBuzz, BUZZ_LEVEL } from "./dronebuzz.js";
import { tokenBox } from "./tokenbox.js";

export const DRONE_GAPS = [3 * 60000, 2 * 60000]; // to the three, then to the swarm
const ART = "assets/drones/scout-drone-isometric-spinning-64.png"; // its nose points down-left
const SWARM = 30, CARRY = 4;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => k * k * (3 - 2 * k);
const mix = (a, b, k) => a + (b - a) * k;

const CSS = `
.dr-layer { position: fixed; inset: 0; z-index: 2050; overflow: hidden; pointer-events: none; }
.dr-drone, .dr-who { position: absolute; left: 0; top: 0; will-change: transform; }
.dr-drone { width: 64px; height: 64px; margin: -32px 0 0 -32px; image-rendering: pixelated; filter: drop-shadow(0 10px 5px rgba(0, 0, 0, .45)); }
.dr-who { width: 64px; height: 64px; margin: -32px 0 0 -32px; background-size: auto 64px; image-rendering: pixelated; }
.dr-who.kick { animation: dr-kick .3s steps(1) infinite; }
@keyframes dr-kick { 0% { background-position-x: -64px; } 50% { background-position-x: -128px; } } /* left arm, right arm */
.dr-puff { position: absolute; width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; background: #b9c4bd; }
.dr-lines { position: absolute; inset: 0; width: 100%; height: 100%; }
.dr-lines path { stroke: #9fb0a6; stroke-width: 1.5; fill: none; }
`;

let layers = 0;
export const dronesOn = () => layers > 0;

function open(drop) {
  if (!document.getElementById("drStyle")) { const s = document.createElement("style"); s.id = "drStyle"; s.textContent = CSS; document.head.append(s); }
  const layer = document.createElement("div"); layer.className = "dr-layer"; layer.setAttribute("aria-hidden", "true");
  document.body.append(layer); layers += 1;
  const stops = [];
  // Runs step(seconds) every frame until it returns true. Resolves false if it was dropped.
  const run = (step) => new Promise((r) => {
    const t0 = performance.now();
    const f = () => {
      if (drop()) { r(false); return; }
      if (step((performance.now() - t0) / 1000)) { r(true); return; }
      requestAnimationFrame(f);
    };
    f();
  });
  return { layer, run, onStop: (fn) => stops.push(fn), close() { for (const s of stops) s(); layer.remove(); layers -= 1; } };
}
function drone(layer, size) {
  const el = document.createElement("img"); el.className = "dr-drone"; el.src = ART; el.alt = ""; layer.append(el);
  const d = { el, k: size / 64, x: -200, y: -200, face: -1, tilt: 0, seed: rand(0, 9) };
  d.place = (x, y, t) => {
    const vx = x - d.x; if (Math.abs(vx) > 0.6 && Math.abs(vx) < 200) d.face = vx > 0 ? 1 : -1;
    d.tilt = mix(d.tilt, Math.max(-24, Math.min(24, Math.abs(vx) < 200 ? vx * 2.4 : 0)), 0.18);
    d.x = x; d.y = y;
    el.style.transform = `translate(${x.toFixed(1)}px, ${(y + Math.sin(t * 7 + d.seed) * 2.5).toFixed(1)}px) rotate(${d.tilt.toFixed(1)}deg) scale(${-d.face * d.k}, ${d.k})`;
  };
  return d;
}

// The normal Drones' buzz (dronebuzz.js); its loudness, side and pitch move with the drones.
// More voices share the same level (they average out quieter), so three and the swarm are turned up: measured, about 1.5x and 3x one drone.
function rotors(voices, loud) {
  const none = { set() {}, stop() {} };
  try {
    if (!sound.ready?.() || !sound.master) return none;
    const ctx = sound.ctx, b = droneBuzz(ctx, voices), out = ctx.createGain(), side = ctx.createStereoPanner?.();
    out.gain.value = 0; b.out.connect(out);
    if (side) { out.connect(side); side.connect(sound.master); } else out.connect(sound.master);
    b.start(ctx.currentTime);
    return {
      set(level, pan = 0, pitch = 1) {
        const t = ctx.currentTime;
        out.gain.setTargetAtTime(clamp(level) * loud, t, 0.06);
        side?.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, pan)), t, 0.06);
        for (const [o, base] of b.oscs) o.frequency.setTargetAtTime(base * pitch, t, 0.08);
      },
      stop() { const t = ctx.currentTime; out.gain.setTargetAtTime(0, t, 0.08); b.stop(t + 0.5); },
    };
  } catch { return none; }
}
const thud = () => { try { sound.uiTone?.(150, 0.16, 0.16, "sine", 48); sound.uiTone?.(420, 0.05, 0.04, "square", 160); } catch { /* no sound */ } };

export async function droneVisit({ token, sprite, drop = () => false, clear = () => true, gaps = DRONE_GAPS } = {}) {
  // Waits count only while the page is showing and no fight runs.
  const wait = (ms) => new Promise((r) => {
    let left = ms, last = Date.now();
    const iv = setInterval(() => { const dt = Math.min(1500, Date.now() - last); last = Date.now(); if (!document.hidden && !drop()) left -= dt; if (left <= 0 && !document.hidden && !drop() && clear()) { clearInterval(iv); r(); } }, 200);
  });
  const steps = [() => flyBy(1, { drop }), () => flyBy(3, { drop }), () => droneRaid({ token, sprite, drop })];
  for (let i = 0; i < steps.length; i += 1) {
    await wait(i ? gaps[i - 1] : 0);
    while (!(await steps[i]())) await wait(5000);
  }
  return true;
}

// ---- One drone, or three in a V. In the three, the last one stops for a look around, then hurries after the others. ----
export async function flyBy(count = 1, { drop = () => false } = {}) {
  const s = open(drop), W = innerWidth, H = innerHeight, dir = Math.random() < 0.5 ? 1 : -1;
  const y0 = H * rand(0.24, 0.5), y1 = y0 + H * rand(-0.14, 0.14), secs = count === 1 ? 3 : 3.4, buzz = rotors(count, BUZZ_LEVEL * (count === 1 ? 1 : 2.6));
  s.onStop(() => buzz.stop());
  const from = dir > 0 ? -70 : W + 70, to = dir > 0 ? W + 70 : -70;
  const flock = Array.from({ length: count }, (_, i) => ({ d: drone(s.layer, count === 1 ? 60 : [58, 50, 50][i]), back: [0, 66, 74][i], up: [0, -46, 52][i], wait: i === 2 ? 1.5 : 0 }));
  const ok = await s.run((t) => {
    let near = 0, pan = 0, all = true;
    for (const f of flock) {
      const lateAt = 0.52 * secs; // when the last one stops, about mid-screen
      const tt = f.wait ? (t < lateAt ? t : t < lateAt + f.wait ? lateAt : lateAt + (t - lateAt - f.wait) * 1.9) : t;
      const k = tt / secs - f.back / (W + 140), x = mix(from, to, k), y = mix(y0, y1, clamp(k)) + f.up + Math.sin(k * 6) * 16;
      const looking = f.wait && t >= lateAt && t < lateAt + f.wait;
      f.d.place(x, y, t);
      if (looking) { f.d.face = Math.floor((t - lateAt) / 0.42) % 2 ? dir : -dir; f.d.place(x, y, t); }
      if (k < 1.02) all = false;
      const n = 1 - Math.min(1, Math.abs(x - W / 2) / (W * 0.75)); if (n > near) { near = n; pan = (x / W) * 2 - 1; }
    }
    buzz.set(near, pan, 1.14 - 0.22 * clamp(t / secs));
    return all;
  });
  s.close();
  return ok;
}

// ---- The swarm: pours in, circles the character, lifts them away. Then one drone brings them back. ----
export async function droneRaid({ token = () => null, sprite = "", drop = () => false } = {}) {
  const s = open(drop), W = innerWidth, H = innerHeight, dir = Math.random() < 0.5 ? 1 : -1;
  const mine = token(), box = mine && tokenBox(mine), seen = Boolean(box && box.width && box.right > 0 && box.left < W && box.bottom > 0 && box.top < H);
  const spot = seen ? box : null;
  let size = seen ? box.width / 64 : 1, turn0 = seen ? box.turn : 0; // the copy is as big as the token and starts out facing its way
  const buzz = rotors(8, BUZZ_LEVEL * 8); s.onStop(() => buzz.stop());
  if (seen) s.onStop(() => { mine.style.visibility = ""; });
  s.layer.innerHTML = `<svg class="dr-lines"><path/></svg>`;
  const lines = s.layer.querySelector("path");
  const who = document.createElement("div"); who.className = "dr-who"; who.style.backgroundImage = `url("${typeof sprite === "function" ? sprite() : sprite}")`; who.style.visibility = "hidden"; s.layer.append(who);
  const at = (x, y, turn = 0, sx = 1, sy = 1) => { who.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scale(${sx * size}, ${sy * size})`; };
  // The carriers hold a line each to the character's shoulders.
  const hold = (list, x, y) => lines.setAttribute("d", list.map((d) => `M${d.x.toFixed(1)} ${(d.y + 6).toFixed(1)}L${(x + (d.x > x ? 9 : -9) * size).toFixed(1)} ${(y - 12 * size).toFixed(1)}`).join(""));
  const flock = Array.from({ length: SWARM }, (_, i) => ({
    d: drone(s.layer, i < CARRY ? 44 : rand(26, 60)), i, lag: i < CARRY ? 0.35 + i * 0.1 : rand(0, 1.3), a: rand(0, Math.PI * 2), r: rand(0.55, 1.25), spin: rand(2.1, 3.6),
    y: rand(-0.1, 0.9) * H, off: [rand(-150, 150), rand(-130, 130)],
  }));
  const seat = (i, x, y) => [x + [-46, -17, 17, 46][i], y - [58, 82, 82, 58][i]];
  const start = dir > 0 ? -80 : W + 80;
  let ok;
  if (seen) {
    const R = Math.min(W * 0.4, 170), grab = 3.3, lift = 1.1, away = 1.9;
    ok = await s.run((t) => {
      const up = ease(clamp((t - grab) / lift)), go = clamp((t - grab - lift) / away), g2 = go * go;
      const cx = spot.x + dir * g2 * (W + 260), cy = spot.y - up * 46 - g2 * H * 0.35, swing = up * Math.sin(t * 6) * 13 - dir * g2 * 24;
      for (const f of flock) {
        const k = ease(clamp((t - f.lag) / 1.15));
        let x, y;
        if (f.i < CARRY) { // straight above the character, coming down to take hold
          const [sx, sy] = seat(f.i, cx, cy), down = ease(clamp((t - 2) / 1.1));
          x = mix(start, sx, k); y = mix(f.y * 0.4, sy - (1 - down) * 70, k);
        } else { // a tightening ring
          const r = R * f.r * mix(1.25, 0.72, clamp((t - 1) / 2.4)), a = f.a + dir * t * f.spin;
          x = mix(start, cx + Math.cos(a) * r, k); y = mix(f.y, cy - 26 + Math.sin(a) * r * 0.62, k);
        }
        f.d.place(x, y, t + f.i);
      }
      if (t > grab - 0.1) {
        if (who.style.visibility) { who.style.visibility = ""; mine.style.visibility = "hidden"; who.classList.add("kick"); try { sound.uiTone?.(300, 0.18, 0.07, "triangle", 900); } catch { /* no sound */ } }
        at(cx, cy, turn0 * (1 - up) + swing); hold(flock.slice(0, CARRY).map((f) => f.d), cx, cy);
      }
      buzz.set(clamp(t / 1.4) * (1 - g2), dir * (go * 1.4 - (1 - clamp(t / 1.5))), 1 + up * 0.12 - g2 * 0.2);
      return go >= 1;
    });
  } else { // the character isn't on screen: the swarm crosses, already carrying them
    who.style.visibility = ""; who.classList.add("kick");
    const y0 = H * 0.42, secs = 4.4;
    ok = await s.run((t) => {
      const k = t / secs, cx = start + dir * k * (W + 420) - dir * 130, cy = y0 + Math.sin(t * 2.2) * 16;
      for (const f of flock) {
        const [x, y] = f.i < CARRY ? seat(f.i, cx, cy) : [cx + f.off[0] + Math.cos(t * f.spin + f.a) * 22, cy - 20 + f.off[1] + Math.sin(t * f.spin + f.a) * 22];
        f.d.place(x, y, t + f.i);
      }
      at(cx, cy, Math.sin(t * 6) * 13 - dir * 8); hold(flock.slice(0, CARRY).map((f) => f.d), cx, cy);
      const n = 1 - Math.min(1, Math.abs(cx - W / 2) / W); buzz.set(n * 1.2, (cx / W) * 2 - 1, 1.1 - 0.2 * clamp(k));
      return k >= 1;
    });
  }
  for (const f of flock) f.d.el.remove();
  who.style.visibility = "hidden"; lines.setAttribute("d", ""); buzz.set(0);
  // Brought back: one drone, straight down from above, and let go a little too early.
  if (ok && seen) {
    ok = await s.run((t) => t > 5);
    if (ok) {
      const now = mine.isConnected ? tokenBox(mine) : null, home = now?.width ? now : spot; // the map may have moved or zoomed
      size = home.width / 64; turn0 = home.turn;
      const d = drone(s.layer, 56), one = rotors(1, BUZZ_LEVEL); s.onStop(() => one.stop());
      who.style.visibility = "";
      let landed = false;
      ok = await s.run((t) => {
        const inK = ease(clamp(t / 1.7)), fall = clamp((t - 2.1) / 0.3), out = clamp((t - 2.5) / 1.1);
        const hx = home.x + (1 - inK) * dir * W * 0.35, hy = mix(-90, home.y - 52, inK), wy = mix(hy, home.y, fall * fall);
        d.place(hx + dir * out * out * W, hy - 56 - out * out * H * 0.5, t);
        one.set((1 - out) * inK, (hx / W) * 2 - 1, 1 + out * 0.2);
        if (fall < 1) { at(hx, wy, turn0 * fall + (1 - fall) * Math.sin(t * 6) * 9); if (t < 2.1) hold([d], hx, hy); else lines.setAttribute("d", ""); }
        else {
          if (!landed) { landed = true; thud(); who.classList.remove("kick"); puffs(s.layer, home, size); }
          const q = clamp((t - 2.4) / 0.35), sq = Math.sin(q * Math.PI) * 0.28; at(home.x, home.y + sq * 14 * size, turn0, 1 + sq, 1 - sq);
          if (q >= 1 && !who.style.visibility) { who.style.visibility = "hidden"; mine.style.visibility = ""; }
        }
        return out >= 1;
      });
    }
  }
  s.close();
  return ok;
}
function puffs(layer, { x, y }, size) {
  for (let i = 0; i < 10; i += 1) {
    const p = document.createElement("i"); p.className = "dr-puff"; p.style.left = `${x}px`; p.style.top = `${y + 20 * size}px`; layer.append(p);
    const side = i % 2 ? 1 : -1;
    p.animate([{ transform: "scale(.6)", opacity: 0.8 }, { transform: `translate(${side * rand(16, 48)}px, ${rand(-16, 4)}px) scale(1.7)`, opacity: 0 }], { duration: rand(380, 620), easing: "ease-out", fill: "forwards" }).onfinish = () => p.remove();
  }
}
