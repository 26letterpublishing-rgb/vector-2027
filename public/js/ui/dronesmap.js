// The Drone Shepherd's Drones on the map (Jason, 2026-12-06). Ported from the approved
// preview (drone-preview.html, js/preview/drones.js): 26 px Drones, waves fly in big from
// random directions and shrink into place, top-down while hovering and isometric while
// banking, half opacity when idle, a flavor move about every 20 s of combat time, hovering
// while the clock stops, shield-hit sparks.
// Everything is drawn from combat.state.drones (the rules live in engine/drones.js), so the
// GM's computer and the phones (through the sync) show the same flock. Combat events add
// the one-off animations: shots, Drone Shield, hits, Kamikaze, EMP, Smoke, Swarm.
// Drones don't take up a hex: they're drawn above the fighters, under the rolls, popups and rings.
import { sound } from "./sound.js";
import { hexCenter } from "../engine/hexgrid.js";

const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const SPIN = "assets/drones/scout-drone-top-down-spinning-64.png";
const SPIN_ISO = "assets/drones/scout-drone-isometric-spinning-64.png";
const ISO_NOSE = 225;       // the isometric picture's nose points down-left
const ALTITUDE = 22;        // how far above the ground they fly, in screen px
const SIZE = 26;            // Jason's pick in the preview
const MOVE_EVERY = 20;      // a flavor move about every 20 s of combat time (Jason)
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const rand = (a, b) => a + Math.random() * (b - a);

export function setUpDroneMap({ map, combat, board }) {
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
    .drone-emp { fill: none; stroke: #7fe9ff; stroke-width: 2.5; }
    .drone-mark { fill: none; stroke: #ff4fd8; stroke-width: 1.4; }
  `;
  document.head.append(style);

  const ctime = () => combat.state.time || 0;
  const squash = () => map.squash || 1;
  const sprites = new Map(); // "ownerId:n" (and "hunter:ownerId", "cargo:ownerId") → sprite
  const living = () => combat.state.units.filter((u) => u.pos && !u.defeated && !u.left);
  const unit = (id) => combat.state.units.find((u) => u.id === id);

  function makeSprite(size = SIZE) {
    const g = el("g", { class: "drone idle" });
    const tilt = el("g");
    const img = el("image", { href: SPIN });
    const iso = el("image", { href: SPIN_ISO, opacity: 0 });
    tilt.append(img, iso); g.append(tilt);
    const shadow = el("ellipse", { class: "drone-shadow idle" });
    for (const [k, v] of Object.entries({ x: -size / 2, y: -size / 2, width: size, height: size })) { img.setAttribute(k, v); iso.setAttribute(k, v * 1.12); }
    shadow.setAttribute("rx", (size * 0.38).toFixed(1)); shadow.setAttribute("ry", (size * 0.38).toFixed(1));
    layer.append(g); shadowLayer.append(shadow);
    return { g, tilt, img, iso, shadow, bank: 0, x: 0, y: 0, heading: 0, goalHeading: 0, move: null, busyUntil: 0, nextFlavor: 0, showIso: false };
  }
  const drop = (sp) => { sp.g.remove(); sp.shadow.remove(); };

  // A spot above the action: near a random fighter (Defense: hovering over the Shepherd).
  function spotAbove(owner, setting) {
    const pool = setting === "defense" ? [owner].filter((u) => u?.pos) : living();
    const u = pool[Math.floor(Math.random() * pool.length)];
    if (!u) return owner?.pos ? { ...owner.pos } : { ...map.center };
    const r = setting === "defense" ? rand(10, 26) : rand(12, 48), a = rand(0, Math.PI * 2);
    return { x: u.pos.x + Math.cos(a) * r, y: u.pos.y + Math.sin(a) * r };
  }
  // onClock: the move runs on combat time (it stops when the clock stops); otherwise on real time.
  function flyTo(sp, to, now, ms, onClock = false) {
    sp.move = { from: { x: sp.x, y: sp.y }, to, t0: onClock ? ctime() : now, ms, onClock };
    if (Math.hypot(to.x - sp.x, to.y - sp.y) > 2) sp.goalHeading = Math.atan2(to.y - sp.y, to.x - sp.x) * 180 / Math.PI + 90;
  }
  const progress = (m, now) => Math.min(1, Math.max(0, m.onClock ? ((ctime() - m.t0) * 1000) / m.ms : (now - m.t0) / m.ms));
  const airPos = (sp) => ({ x: sp.x, y: sp.y - ALTITUDE / squash() });
  const enter = (sp, spot, now, delay = 0) => {
    const a = rand(0, Math.PI * 2), far = rand(90, 160);
    sp.x = spot.x + Math.cos(a) * far; sp.y = spot.y + Math.sin(a) * far * 0.7;
    sp.entry = { t0: now + delay, ms: 1800 };
    flyTo(sp, spot, now + delay, 1800);
  };

  // ---- effects ----
  function spark(at, color) {
    const g = el("g");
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
  function floatText(at, text) {
    const t = el("text", { class: "drone-dmg", x: at.x, y: at.y - 14, "text-anchor": "middle" });
    t.textContent = text;
    t.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-10px)", opacity: 0 }], { duration: 1100, easing: "ease-out", fill: "forwards" });
    fxLayer.append(t); setTimeout(() => t.remove(), 1200);
  }
  // Buzzing as a wave comes in, fading away over 10 s (Jason). No sound after that.
  function buzz(voices) {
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
    const n = Math.max(1, Math.min(4, voices));
    const oscs = [];
    for (let v = 0; v < n; v += 1) {
      for (const [m, type] of [[1, "sawtooth"], [2, "square"]]) {
        const o = ctx.createOscillator(); o.type = type;
        const f = (230 + v * 9) * m;
        o.frequency.setValueAtTime(f * 1.1, t0); o.frequency.linearRampToValueAtTime(f, t0 + 1.6);
        const g = ctx.createGain(); g.gain.value = (m === 2 ? 0.12 : 0.3) / n;
        o.connect(g).connect(tone); oscs.push(o);
      }
    }
    for (const o of [...oscs, lfo]) { o.start(t0); o.stop(end + 0.05); }
  }
  const spriteOf = (ownerId, n) => sprites.get(`${ownerId}:${n}`);
  const hexRadius = (hex, hexes) => {
    const a = hexCenter(board, hex), b = hexCenter(board, { col: hex.col, row: hex.row + 1 });
    return Math.hypot(b.x - a.x, b.y - a.y) * (hexes + 0.5);
  };

  combat.on((e) => {
    const now = performance.now();
    if (e.type === "drones-in") buzz((e.drones || []).length);
    if (e.type === "drones-setting") {
      const owner = unit(e.unitId);
      for (const [key, sp] of sprites) if (key.startsWith(`${e.unitId}:`) && !sp.dying) { flyTo(sp, spotAbove(owner, e.setting), now + rand(0, 400), 900); sp.nextFlavor = ctime() + rand(4, MOVE_EVERY); }
    }
    if (e.type === "drone-shot") {
      const sp = spriteOf(e.unitId, e.n), T = unit(e.targetId);
      if (!sp || !T?.pos) return;
      sp.busyUntil = Math.max(sp.busyUntil, now + 900);
      sp.goalHeading = Math.atan2(T.pos.y - sp.y, T.pos.x - sp.x) * 180 / Math.PI + 90;
      setTimeout(() => {
        const from = airPos(sp), to = { x: T.pos.x + (e.hit ? 0 : rand(-14, 14)), y: T.pos.y - 10 + (e.hit ? 0 : rand(-8, 8)) };
        tracer(from, to);
        if (e.hit) { spark(to); if (e.amount > 0) floatText(to, `-${e.amount}`); }
      }, 250);
    }
    // Drone Shield: a Drone darts in front of the Shepherd and takes the shot.
    if (e.type === "drone-shield") {
      const sp = spriteOf(e.ownerId, e.n), sh = unit(e.ownerId), foe = unit(e.attackerId);
      if (!sp || !sh?.pos || !foe?.pos) return;
      const dx = foe.pos.x - sh.pos.x, dy = foe.pos.y - sh.pos.y, len = Math.hypot(dx, dy) || 1;
      flyTo(sp, { x: sh.pos.x + (dx / len) * 16, y: sh.pos.y + (dy / len) * 16 + ALTITUDE / squash() - 10 }, now, 320);
      sp.busyUntil = now + 1600;
      sp.nextFlavor = Math.max(sp.nextFlavor, ctime() + 1.7);
    }
    if (e.type === "drone-hit") {
      const sp = spriteOf(e.ownerId, e.n), foe = unit(e.attackerId);
      if (!sp) return;
      sp.busyUntil = Math.max(sp.busyUntil, now + 1200);
      setTimeout(() => {
        const at = airPos(sp);
        if (foe?.pos) tracer({ x: foe.pos.x, y: foe.pos.y - 10 }, e.result === "miss" ? { x: at.x + rand(-12, 12), y: at.y + rand(-12, 12) } : at);
        if (e.result === "miss") return;
        spark(at); spark(at, "#9fe8ff");
        sp.tilt.animate([{ transform: "rotate(0)" }, { transform: "rotate(-25deg)" }, { transform: "rotate(15deg)" }, { transform: "rotate(0)" }], { duration: 500 });
        floatText(at, e.result === "shield" ? "SHIELD" : e.result === "bounce" ? "CLANG" : "DOWN");
      }, e.shield ? 360 : 120);
    }
    // Kamikaze: the Drone flies over the hex for its 5 seconds, then dives in (the explosion is the usual one).
    if (e.type === "drone-dive") {
      const sp = spriteOf(e.ownerId, e.n);
      if (sp) { flyTo(sp, { x: e.at.x, y: e.at.y + ALTITUDE / squash() - 6 }, now, 900); sp.busyUntil = now + 1200; }
    }
    if (e.type === "drone-kamikaze") {
      const sp = spriteOf(e.ownerId, e.n);
      if (!sp) return;
      sp.dying = { kind: "dive", t0: now, ms: 420, from: { x: sp.x, y: sp.y }, to: e.at };
    }
    // EMP and Smoke: a Drone flies over the hex; the EMP pulses out 3 hexes.
    if (e.type === "drone-emp" || e.type === "drone-smoke") {
      const sp = spriteOf(e.ownerId, e.n);
      if (sp) { flyTo(sp, { x: e.at.x, y: e.at.y + ALTITUDE / squash() - 6 }, now, 380); sp.busyUntil = now + 1400; sp.nextFlavor = Math.max(sp.nextFlavor, ctime() + 3); }
      if (e.type === "drone-emp") setTimeout(() => {
        const r = hexRadius(e.hex, 3);
        for (const [k, delay] of [[0, 0], [1, 140]]) {
          const ring = el("circle", { class: "drone-emp", cx: e.at.x, cy: e.at.y, r: 2 });
          ring.animate([{ r: "2px", opacity: 0.95 }, { r: `${r}px`, opacity: 0 }], { duration: 700 + k * 150, delay, easing: "ease-out", fill: "forwards" });
          fxLayer.append(ring); setTimeout(() => ring.remove(), 1100);
        }
        map.callout?.(e.at, "EMP!", 900);
        sound.blip?.(180);
      }, 400);
    }
    // Swarm Strike: 10 tiny drones dive at the target.
    if (e.type === "drone-swarm") {
      const from = unit(e.ownerId)?.pos, T = unit(e.targetId);
      if (!from || !T?.pos) return;
      for (let k = 0; k < 10; k += 1) {
        const sp = makeSprite(12);
        sp.x = from.x + rand(-30, 30); sp.y = from.y + rand(-30, 30);
        sp.swarm = true;
        flyTo(sp, { x: T.pos.x + rand(-6, 6), y: T.pos.y + rand(-4, 4) + ALTITUDE / squash() - 8 }, now + k * 70, 600);
        sp.busyUntil = now + 2000;
        setTimeout(() => { spark(airPos(sp)); }, k * 70 + 600);
        setTimeout(() => drop(sp), k * 70 + 700);
        swarm.add(sp);
        setTimeout(() => swarm.delete(sp), k * 70 + 700);
      }
    }
  });
  const swarm = new Set();

  // One drone sprite drawn this frame.
  function draw(sp, now) {
    if (sp.move) {
      const t = progress(sp.move, now);
      const k = ease(t);
      sp.x = sp.move.from.x + (sp.move.to.x - sp.move.from.x) * k;
      sp.y = sp.move.from.y + (sp.move.to.y - sp.move.from.y) * k;
      if (t >= 1) sp.move = null;
    }
    const diff = ((sp.goalHeading - sp.heading) % 360 + 540) % 360 - 180;
    sp.heading += Math.sign(diff) * Math.min(Math.abs(diff), 360 * 0.016 * 1.5);
    // A move on the combat clock while the clock is stopped counts as hovering.
    const busy = (Boolean(sp.move) && !(sp.move.onClock && sp.move.lastT === ctime())) || now < sp.busyUntil;
    if (sp.move) sp.move.lastT = ctime();
    const speed = sp.move && busy ? Math.sin(Math.PI * progress(sp.move, now)) : 0;
    const goal = Math.max(speed, now < sp.busyUntil ? 0.8 : 0, Math.min(1, Math.abs(diff) / 60));
    sp.bank += (goal - sp.bank) * 0.08;
    // One picture at a time: it swaps angle once the bank passes halfway (with slack, no flicker).
    if (sp.bank > 0.55) sp.showIso = true; else if (sp.bank < 0.35) sp.showIso = false;
    sp.img.setAttribute("opacity", sp.showIso ? 0 : 1);
    sp.iso.setAttribute("opacity", sp.showIso ? 1 : 0);
    const tip = 1 - 0.14 * sp.bank, roll = Math.max(-12, Math.min(12, diff * 0.25));
    sp.g.classList.toggle("idle", !busy && !sp.dying);
    sp.shadow.classList.toggle("idle", !busy && !sp.dying);
    const upright = squash() !== 1 ? ` scale(1 ${(1 / squash()).toFixed(4)})` : "";
    sp.g.setAttribute("transform", `translate(${sp.x.toFixed(2)} ${sp.y.toFixed(2)})${upright}`);
    let grow = 1, fade = 1, shade = 1, alt = ALTITUDE;
    if (sp.entry) {
      const t = Math.min(1, Math.max(0, (now - sp.entry.t0) / sp.entry.ms)), k = 1 - (1 - t) ** 3;
      grow = 1 + 3.5 * (1 - k); fade = Math.min(1, t * 3); shade = k;
      if (t >= 1) sp.entry = null;
    }
    if (sp.dying) {
      const t = Math.min(1, (now - sp.dying.t0) / sp.dying.ms);
      if (sp.dying.kind === "dive") { sp.x = sp.dying.from.x + (sp.dying.to.x - sp.dying.from.x) * t; sp.y = sp.dying.from.y + (sp.dying.to.y - sp.dying.from.y) * t; }
      alt = ALTITUDE * (1 - t); fade = 1 - t * (sp.dying.kind === "dive" ? 0.2 : 0.9); sp.heading += sp.dying.kind === "fall" ? 14 : 0;
      if (t >= 1) sp.dead = true;
    }
    sp.g.style.opacity = sp.entry || sp.dying ? fade.toFixed(3) : "";
    sp.shadow.setAttribute("transform", `translate(${sp.x.toFixed(2)} ${sp.y.toFixed(2)}) scale(${shade.toFixed(3)}) translate(${(-sp.x).toFixed(2)} ${(-sp.y).toFixed(2)})`);
    const lift = `translate(0 ${(-alt * grow).toFixed(2)}) scale(${grow.toFixed(3)} ${(grow * tip).toFixed(3)})`;
    sp.img.setAttribute("transform", `${lift} rotate(${sp.heading.toFixed(1)})`);
    sp.iso.setAttribute("transform", `${lift} rotate(${(sp.heading - ISO_NOSE + roll).toFixed(1)})`);
    sp.shadow.setAttribute("cx", sp.x.toFixed(2)); sp.shadow.setAttribute("cy", sp.y.toFixed(2));
  }

  function frame(now) {
    try { step(now); } catch (err) { console.error(err); }
    requestAnimationFrame(frame);
  }
  function step(now) {
    const s = combat.state;
    const run = s.status === "running" && !s.paused;
    const seen = new Set();
    for (const [ownerId, f] of Object.entries(s.status === "setup" ? {} : s.drones || {})) {
      const owner = unit(ownerId);
      const up = owner && !owner.defeated && !owner.left && owner.pos;
      let k = 0;
      for (const d of f.flock || []) {
        const key = `${ownerId}:${d.n}`;
        let sp = sprites.get(key);
        if (d.status === "air" && up) {
          seen.add(key);
          if (!sp) { sp = makeSprite(); sprites.set(key, sp); enter(sp, spotAbove(owner, f.setting), now, k * 150); sp.nextFlavor = ctime() + rand(4, MOVE_EVERY); k += 1; }
          if (run && ctime() >= sp.nextFlavor && !sp.move && now >= sp.busyUntil) {
            flyTo(sp, spotAbove(owner, f.setting), now, rand(1400, 2200), true);
            sp.nextFlavor = ctime() + rand(MOVE_EVERY * 0.8, MOVE_EVERY * 1.2);
          }
        } else if (d.status === "diving") {
          if (sp) seen.add(key); // a Kamikaze on its way: it hovers over the marked hex
        } else if (sp && !sp.dying) {
          // Destroyed: it tumbles down and fades. Gone (Kamikaze): its dive was started by the event.
          sp.dying = { kind: d.status === "down" ? "fall" : "fade", t0: now + (d.status === "down" ? 450 : 0), ms: 700 };
          sp.move = null;
        }
        if (sp?.dying) seen.add(key);
      }
      // Hunter-Killer: a tracking Drone sits over the marked enemy, with a magenta reticle.
      const prey = f.hunter && unit(f.hunter);
      const hk = `hunter:${ownerId}`;
      if (up && prey?.pos && !prey.defeated && !prey.left) {
        seen.add(hk);
        let sp = sprites.get(hk);
        if (!sp) { sp = makeSprite(20); sprites.set(hk, sp); enter(sp, { ...prey.pos }, now); sp.ring = el("circle", { class: "drone-mark", r: 13 }); fxLayer.append(sp.ring); }
        if (!sp.entry && Math.hypot(prey.pos.x - sp.x, prey.pos.y - sp.y) > 3) { sp.x += (prey.pos.x - sp.x) * 0.15; sp.y += (prey.pos.y - sp.y) * 0.15; sp.goalHeading = sp.heading; }
        sp.busyUntil = 0;
        sp.ring.setAttribute("cx", prey.pos.x.toFixed(2)); sp.ring.setAttribute("cy", prey.pos.y.toFixed(2));
        sp.ring.setAttribute("transform", `rotate(${(now / 20) % 360} ${prey.pos.x.toFixed(2)} ${prey.pos.y.toFixed(2)})`);
        sp.ring.setAttribute("stroke-dasharray", "5 4");
      }
      // Sky Lift: a cargo Drone carries them through the Shepherd's Execution.
      const ck = `cargo:${ownerId}`;
      const lifting = up && owner.action?.id === "ds-lift" && owner.phase === "execution" ? unit(owner.action.liftId) : null;
      if (lifting?.pos) {
        seen.add(ck);
        let sp = sprites.get(ck);
        if (!sp) { sp = makeSprite(34); sprites.set(ck, sp); sp.x = lifting.pos.x; sp.y = lifting.pos.y; }
        sp.goalHeading = Math.atan2(owner.action.to.y - owner.action.from.y, owner.action.to.x - owner.action.from.x) * 180 / Math.PI + 90;
        sp.x = lifting.pos.x; sp.y = lifting.pos.y; sp.busyUntil = now + 300;
      }
    }
    for (const [key, sp] of sprites) {
      if (!seen.has(key) || sp.dead) { drop(sp); sp.ring?.remove(); sprites.delete(key); continue; }
      draw(sp, now);
    }
    for (const sp of swarm) draw(sp, now);
  }
  requestAnimationFrame(frame);
  return { sprites };
}
