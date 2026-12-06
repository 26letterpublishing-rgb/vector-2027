// Drone Shepherd preview (Jason, 2026-12-06). A standalone page for sign-off:
// drone-preview.html is the Explore Features sandbox with John Doe as a Drone
// Shepherd. Only looks and timing are shown here; no rules are applied (the
// numbers that pop up are made up). Nothing in the real game loads this file.
import { map, combat } from "../main.js";
import { sound } from "../ui/sound.js";

const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const SHEPHERD = "john";
const SPIN = "assets/drones/scout-drone-top-down-spinning-64.png";
// The second angle (Jason): the isometric drone shows while a Drone banks, turns or acts,
// and it settles back to straight down while it hovers, so they don't look like flat stickers.
const SPIN_ISO = "assets/drones/scout-drone-isometric-spinning-64.png";
const ISO_NOSE = 225;       // the isometric picture's nose points down-left
const ALTITUDE = 22;        // how far above the ground they fly, in screen px
// Flavor moves (Jason): about every 8 s of COMBAT time, like their own Move actions alongside
// everyone else's. They only drift while the combat clock (the ATB) runs; when the fight waits, they hover.
// Jason, later: "still move too often", so it's now about every 20 s (the panel's "Move every" slider).
const ctime = () => combat.state.time || 0;

const opts = { count: 6, size: 28, setting: "observe", timer: 20, moveEvery: 20 };
const drones = [];
let entered = false, wave = 0, lastAction = null;

// Shadows sit on the ground under the fighters; the Drones fly above everyone.
const shadowLayer = el("g", { class: "drone-shadows" });
const layer = el("g", { class: "drone-layer" });
const fxLayer = el("g", { class: "drone-fx" });
map.tokenLayer.before(shadowLayer);
map.tokenLayer.after(layer, fxLayer);

const style = document.createElement("style");
style.textContent = `
  .drone-layer, .drone-fx, .drone-shadows { pointer-events: none; }
  .drone { transition: opacity .45s ease; }
  .drone.idle { opacity: .5; }
  .drone-shadow { fill: #000; opacity: .22; transition: opacity .45s ease; }
  .drone-shadow.idle { opacity: .12; }
  .drone-tracer { stroke: #ffd27a; stroke-width: 1.2; stroke-linecap: round; }
  .drone-spark { fill: #ffe9a8; }
  .drone-dmg { font: 9px "Press Start 2P", monospace; fill: #ffd27a; paint-order: stroke; stroke: #000; stroke-width: 2px; }
`;
document.head.append(style);

const living = () => combat.state.units.filter((u) => u.pos && !u.defeated);
const shepherd = () => combat.state.units.find((u) => u.id === SHEPHERD);
const enemies = () => living().filter((u) => u.character.team !== "pc");
const squash = () => map.squash || 1;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const rand = (a, b) => a + Math.random() * (b - a);

// A spot above the action: near a random fighter (Defense: near the Shepherd).
function spotAbove() {
  const pool = opts.setting === "defense" ? [shepherd()].filter((u) => u?.pos) : living();
  const u = pool[Math.floor(Math.random() * pool.length)];
  if (!u) return { x: map.center.x, y: map.center.y };
  const r = opts.setting === "defense" ? rand(10, 26) : rand(12, 48), a = rand(0, Math.PI * 2);
  return { x: u.pos.x + Math.cos(a) * r, y: u.pos.y + Math.sin(a) * r };
}

function makeDrone(i) {
  const g = el("g", { class: "drone idle" });
  const tilt = el("g");
  const img = el("image", { href: SPIN });
  const iso = el("image", { href: SPIN_ISO, opacity: 0 });
  tilt.append(img, iso); g.append(tilt);
  const shadow = el("ellipse", { class: "drone-shadow idle" });
  layer.append(g); shadowLayer.append(shadow);
  const d = { i, g, tilt, img, iso, bank: 0, shadow, x: 0, y: 0, heading: 0, goalHeading: 0, move: null, busyUntil: 0, nextFlavor: 0, nextShot: 0, visible: false };
  sizeDrone(d);
  return d;
}
function sizeDrone(d) {
  const s = opts.size;
  for (const [k, v] of Object.entries({ x: -s / 2, y: -s / 2, width: s, height: s })) { d.img.setAttribute(k, v); d.iso.setAttribute(k, v * 1.12); }
  d.shadow.setAttribute("rx", (s * 0.38).toFixed(1)); d.shadow.setAttribute("ry", (s * 0.38).toFixed(1));
}

// onClock: the move runs on combat time (stops when the clock stops); otherwise on real time.
function flyTo(d, to, now, ms, onClock = false) {
  d.move = { from: { x: d.x, y: d.y }, to, t0: onClock ? ctime() : now, ms, onClock };
  if (Math.hypot(to.x - d.x, to.y - d.y) > 2) d.goalHeading = Math.atan2(to.y - d.y, to.x - d.x) * 180 / Math.PI + 90;
}

function rebuild() {
  while (drones.length > opts.count) { const d = drones.pop(); d.g.remove(); d.shadow.remove(); }
  while (drones.length < opts.count) {
    const d = makeDrone(drones.length);
    drones.push(d);
  }
}

// Each Drone shoots on its own timer, in combat seconds (it waits while the fight waits);
// each one after the first is 1-5 s behind the one before it.
function scheduleShots() {
  let t = ctime() + opts.timer;
  for (const d of drones.filter((x) => x.visible)) { d.nextShot = t; t += rand(1, 5); }
}
const nextShotSlot = () => Math.max(ctime() + opts.timer, ...drones.filter((x) => x.visible).map((x) => x.nextShot + rand(1, 5)));

// Waves (Jason): the Shepherd's 1st action brings 1 Drone, the 2nd brings 2 more, the 3rd 3 more,
// and so on until the whole flock is up.
function nextWave() {
  const waiting = drones.filter((d) => !d.visible);
  if (!waiting.length) return;
  wave += 1; entered = true;
  const now = performance.now();
  waiting.slice(0, wave).forEach((d, k) => {
    const s = spotAbove();
    // Down from above (Jason): it starts big, close to the camera, and shrinks as it drops into place.
    // ...and from a random direction (Jason), not straight down.
    const a = rand(0, Math.PI * 2), far = rand(90, 160);
    d.x = s.x + Math.cos(a) * far; d.y = s.y + Math.sin(a) * far * 0.7; d.visible = true;
    d.entry = { t0: now + k * 150, ms: 1800 };
    flyTo(d, s, now + k * 150, 1800);
    d.nextFlavor = ctime() + rand(4, opts.moveEvery);
    d.nextShot = nextShotSlot();
  });
  playEntryBuzz();
  status();
}

// Buzzing as they come in, fading away over 10 s (Jason).
function playEntryBuzz() {
  sound.unlock?.();
  if (!sound.ready?.()) return;
  const ctx = sound.ctx, t0 = ctx.currentTime + 0.02, end = t0 + 10;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(0.06, t0 + 1.2);
  out.gain.exponentialRampToValueAtTime(0.0001, end);
  out.connect(sound.master);
  const tone = ctx.createBiquadFilter(); tone.type = "lowpass"; tone.frequency.value = 1500;
  const flutter = ctx.createGain(); flutter.gain.value = 0.65;
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  lfo.frequency.value = 41; depth.gain.value = 0.35; lfo.connect(depth).connect(flutter.gain);
  tone.connect(flutter).connect(out);
  const voices = Math.min(4, drones.length);
  const oscs = [];
  for (let v = 0; v < voices; v += 1) {
    for (const [m, type] of [[1, "sawtooth"], [2, "square"]]) {
      const o = ctx.createOscillator(); o.type = type;
      const f = (230 + v * 9) * m;
      o.frequency.setValueAtTime(f * 1.1, t0); o.frequency.linearRampToValueAtTime(f, t0 + 1.6);
      const g = ctx.createGain(); g.gain.value = (m === 2 ? 0.12 : 0.3) / voices;
      o.connect(g).connect(tone); oscs.push(o);
    }
  }
  for (const o of [...oscs, lfo]) { o.start(t0); o.stop(end + 0.05); }
}

const progress = (m, now) => Math.min(1, Math.max(0, m.onClock ? ((ctime() - m.t0) * 1000) / m.ms : (now - m.t0) / m.ms));

// Where a Drone is drawn (it flies ALTITUDE px above its ground spot).
const airPos = (d) => ({ x: d.x, y: d.y - ALTITUDE / squash() });

function spark(at, now, color) {
  const g = el("g", { class: "drone-spark-g" });
  for (let k = 0; k < 7; k += 1) {
    const a = rand(0, Math.PI * 2), r = rand(4, 11);
    const c = el("circle", { class: "drone-spark", r: rand(0.6, 1.4).toFixed(2), cx: at.x, cy: at.y, ...(color ? { style: `fill:${color}` } : {}) });
    c.animate([{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px)`, opacity: 0 }], { duration: rand(260, 420), easing: "ease-out", fill: "forwards" });
    g.append(c);
  }
  fxLayer.append(g); setTimeout(() => g.remove(), 500);
}
function tracer(from, to) {
  const line = el("line", { class: "drone-tracer", x1: from.x, y1: from.y, x2: to.x, y2: to.y });
  line.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" });
  fxLayer.append(line); setTimeout(() => line.remove(), 200);
}
function damageNumber(at, n) {
  const t = el("text", { class: "drone-dmg", x: at.x, y: at.y - 14, "text-anchor": "middle" });
  t.textContent = `-${n}`;
  t.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-10px)", opacity: 0 }], { duration: 1100, easing: "ease-out", fill: "forwards" });
  fxLayer.append(t); setTimeout(() => t.remove(), 1200);
}

function shoot(d, now) {
  const targets = enemies();
  if (!targets.length) return;
  const u = targets[Math.floor(Math.random() * targets.length)];
  d.busyUntil = Math.max(d.busyUntil, now + 900);
  d.goalHeading = Math.atan2(u.pos.y - d.y, u.pos.x - d.x) * 180 / Math.PI + 90;
  setTimeout(() => {
    const from = airPos(d), to = { x: u.pos.x, y: u.pos.y - 10 };
    tracer(from, to); spark(to, performance.now());
    // Made-up number: in the game the To-Hit / Defense are rolled out of sight (2D8 on a hit).
    if (Math.random() < 0.7) damageNumber(to, 2 + Math.floor(Math.random() * 15));
  }, 250);
}

// Drone Shield: a Drone darts in front of the Shepherd, takes the hit, sparks fly.
function shieldBlock() {
  const sh = shepherd(), foe = enemies()[0];
  if (!entered || !sh?.pos || !foe || !drones.length) return;
  const now = performance.now();
  const up = drones.filter((x) => x.visible);
  if (!up.length) return;
  const d = up[Math.floor(Math.random() * up.length)];
  const dx = foe.pos.x - sh.pos.x, dy = foe.pos.y - sh.pos.y, len = Math.hypot(dx, dy) || 1;
  const block = { x: sh.pos.x + (dx / len) * 16, y: sh.pos.y + (dy / len) * 16 + ALTITUDE / squash() - 10 };
  flyTo(d, block, now, 320);
  d.busyUntil = now + 1600;
  d.nextFlavor = Math.max(d.nextFlavor, ctime() + 1.7);
  setTimeout(() => {
    const at = airPos(d);
    tracer({ x: foe.pos.x, y: foe.pos.y - 10 }, at);
    spark(at, performance.now()); spark(at, performance.now(), "#9fe8ff");
    d.tilt.animate([{ transform: "rotate(0)" }, { transform: "rotate(-25deg)" }, { transform: "rotate(15deg)" }, { transform: "rotate(0)" }], { duration: 500 });
  }, 360);
}

// Back to no Drones in the air (a reset fight starts over with waves).
function resetDrones() {
  entered = false; wave = 0; lastAction = null;
  for (const d of drones) { d.visible = false; d.move = null; d.entry = null; d.busyUntil = 0; }
  status();
}

function frame(now) {
  const run = combat.state.status === "running";
  if (entered && combat.state.status === "setup") resetDrones();
  const sh = shepherd();
  if (run && sh?.action && sh.action !== lastAction) nextWave();
  lastAction = sh?.action || lastAction;
  const upright = squash() !== 1 ? ` scale(1 ${(1 / squash()).toFixed(4)})` : "";
  for (const d of drones) {
    d.g.style.display = d.visible ? "" : "none";
    d.shadow.style.display = d.visible ? "" : "none";
    if (!d.visible) continue;
    if (d.move) {
      const t = progress(d.move, now);
      const k = ease(t);
      d.x = d.move.from.x + (d.move.to.x - d.move.from.x) * k;
      d.y = d.move.from.y + (d.move.to.y - d.move.from.y) * k;
      if (t >= 1) d.move = null;
    }
    if (entered && run && ctime() >= d.nextFlavor && !d.move && now >= d.busyUntil) {
      flyTo(d, spotAbove(), now, rand(1400, 2200), true);
      d.nextFlavor = ctime() + rand(opts.moveEvery * 0.8, opts.moveEvery * 1.2);
    }
    if (entered && opts.setting === "offense" && run && combat.state.time >= d.nextShot) { shoot(d, now); d.nextShot += opts.timer; }
    const diff = ((d.goalHeading - d.heading) % 360 + 540) % 360 - 180;
    d.heading += Math.sign(diff) * Math.min(Math.abs(diff), 360 * 0.016 * 1.5);
    // A move on the combat clock that's frozen (the fight is waiting) counts as hovering.
    const busy = (Boolean(d.move) && !(d.move.onClock && d.move.lastT === ctime())) || now < d.busyUntil;
    if (d.move) d.move.lastT = ctime();
    // Banking: moving, turning or acting swings the view toward the isometric angle.
    const speed = d.move && busy ? Math.sin(Math.PI * progress(d.move, now)) : 0;
    const goal = Math.max(speed, now < d.busyUntil ? 0.8 : 0, Math.min(1, Math.abs(diff) / 60));
    d.bank += (goal - d.bank) * 0.08;
    // Only one picture at a time (Jason: blending both looked like 8 propellers). It swaps
    // angle once the bank passes halfway, with a little slack so it doesn't flicker.
    if (d.bank > 0.55) d.showIso = true; else if (d.bank < 0.35) d.showIso = false;
    d.img.setAttribute("opacity", d.showIso ? 0 : 1);
    d.iso.setAttribute("opacity", d.showIso ? 1 : 0);
    // A slight squash toward the viewer as it tips over, and a wobble out of the turn.
    const tip = 1 - 0.14 * d.bank, roll = Math.max(-12, Math.min(12, diff * 0.25));
    d.g.classList.toggle("idle", !busy);
    d.shadow.classList.toggle("idle", !busy);
    d.g.setAttribute("transform", `translate(${d.x.toFixed(2)} ${d.y.toFixed(2)})${upright}`);
    // Flying in: big (close to the camera) shrinking to normal, fading in; the shadow grows under it.
    let grow = 1, fade = 1, shade = 1;
    if (d.entry) {
      const t = Math.min(1, Math.max(0, (now - d.entry.t0) / d.entry.ms)), k = 1 - (1 - t) ** 3;
      grow = 1 + 3.5 * (1 - k); fade = Math.min(1, t * 3); shade = k;
      if (t >= 1) d.entry = null;
    }
    d.g.style.opacity = d.entry ? fade.toFixed(3) : "";
    d.shadow.setAttribute("transform", `translate(${d.x.toFixed(2)} ${d.y.toFixed(2)}) scale(${shade.toFixed(3)}) translate(${(-d.x).toFixed(2)} ${(-d.y).toFixed(2)})`);
    const lift = `translate(0 ${(-ALTITUDE * grow).toFixed(2)}) scale(${grow.toFixed(3)} ${(grow * tip).toFixed(3)})`;
    d.img.setAttribute("transform", `${lift} rotate(${d.heading.toFixed(1)})`);
    d.iso.setAttribute("transform", `${lift} rotate(${(d.heading - ISO_NOSE + roll).toFixed(1)})`);
    d.shadow.setAttribute("cx", d.x.toFixed(2)); d.shadow.setAttribute("cy", d.y.toFixed(2));
  }
  requestAnimationFrame(frame);
}

// The little preview panel.
function status() {
  const s = document.getElementById("dpStatus");
  const up = drones.filter((d) => d.visible).length;
  if (s) s.textContent = entered ? `${up} of ${drones.length} Drones in the air · ${opts.setting}` : "Waiting for John Doe's first action (or tap Next wave)";
}
function wire() {
  const $ = (id) => document.getElementById(id);
  $("dpCount").addEventListener("input", (e) => { opts.count = Number(e.target.value); $("dpCountVal").textContent = opts.count; rebuild(); status(); });
  $("dpSize").addEventListener("input", (e) => { opts.size = Number(e.target.value); $("dpSizeVal").textContent = `${opts.size} px`; drones.forEach(sizeDrone); });
  $("dpTimer").addEventListener("change", (e) => { opts.timer = Number(e.target.value); scheduleShots(); });
  for (const b of document.querySelectorAll("[data-setting]")) {
    b.addEventListener("click", () => {
      opts.setting = b.dataset.setting;
      for (const o of document.querySelectorAll("[data-setting]")) o.classList.toggle("on", o === b);
      const now = performance.now();
      scheduleShots();
      for (const d of drones.filter((x) => x.visible)) { flyTo(d, spotAbove(), now + d.i * 90, 900); d.nextFlavor = ctime() + rand(4, opts.moveEvery); }
      status();
    });
  }
  $("dpFlyIn").addEventListener("click", () => { sound.unlock?.(); nextWave(); });
  $("dpMove").addEventListener("input", (e) => { opts.moveEvery = Number(e.target.value); $("dpMoveVal").textContent = `${opts.moveEvery} s`; });
  $("dpShield").addEventListener("click", shieldBlock);
  // Reset Combat (the GM's own button), then Begin Combat again, so the waves can be watched again.
  $("dpReset").addEventListener("click", () => {
    document.querySelector('[data-gm="reset"]')?.click();
    resetDrones();
    setTimeout(() => document.querySelector('[data-gm="begin"]:not([disabled])')?.click(), 400);
  });
  $("dpHide").addEventListener("click", () => $("dronePanel").classList.toggle("small"));
}

rebuild();
wire();
status();
requestAnimationFrame(frame);
// For checking the preview by hand from the console.
window.dronePreview = { drones, opts, nextWave, wave: () => wave, shoot: (i = 0) => shoot(drones[i], performance.now()), shieldBlock };
