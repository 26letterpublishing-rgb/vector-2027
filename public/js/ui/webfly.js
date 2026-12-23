// The fly in the web (Ghost Eyes hallucination #91; Jason, 2026-12-23: "The fly returns. This time in the stats screen. It flys
// around and eventually gets caught in the spiderweb. After a long period of it struggling (20 seconds?) the spider comes down,
// cocoons it, and drags it away."; approved on "Fly in the Web - slow fade.html"). "I want the spiderweb to slowly fade in and out
// over the course of 15 seconds so the player doesn't notice it showing/going." The stats never change in this one.
// A finger on the web shakes it. The fly is #66's (ui/housefly.js), a little brighter so it shows on the chart.
import { drawHead } from "./spiderhead.js";
import { drawHousefly } from "./housefly.js";
import { TAU, mix, clamp, smooth, turnTo, spoke, pt, layer, shakes, webSounds, drawWeb, lowering, spiderShadow } from "./silkweb.js";

const FADE = 15, FLY_IN = 5, STRUGGLE = 20, WRAP = 4.6, DOWN = 3.6, SIZE = 15; // seconds; SIZE: the spider's
const rand = (a, b) => a + Math.random() * (b - a);
let now = null, drawn = "";
export const webFlyState = () => now; // (tests)

// The buzz: one pair of oscillators, turned up and down.
function buzzer(audio) {
  if (!audio?.ctx) return { to() {}, stop() {} };
  const c = audio.ctx, o = c.createOscillator(), o2 = c.createOscillator(), l = c.createBiquadFilter(), a = c.createGain();
  o.type = "sawtooth"; o2.type = "square"; l.type = "lowpass"; l.frequency.value = 1500; a.gain.value = 0;
  o.connect(l); o2.connect(l); l.connect(a).connect(audio.out); o.start(); o2.start();
  return {
    to(on, f = 185, v = 0.022) { const t = c.currentTime; o.frequency.setTargetAtTime(f, t, 0.03); o2.frequency.setTargetAtTime(f * 1.012, t, 0.03); a.gain.setTargetAtTime(on ? v : 0, t, 0.03); },
    stop() { const t = c.currentTime; a.gain.setTargetAtTime(0, t, 0.03); o.stop(t + 0.3); o2.stop(t + 0.3); },
  };
}

// chart: holdChart()'s handle. audio: { ctx, out } or null. Resolves when the web is gone again.
export function webFly({ chart, signal = null, audio = null }) {
  const low = layer("opacity:0"), mid = layer("filter:brightness(1.15)"), top = layer(), g = top.g;
  const web = shakes(), { pluck, foot } = webSounds(audio), buzz = buzzer(audio), n = () => chart.corners().length;
  chart.draw(); drawn = "";
  // Caught between two spokes, on the right or below, where nothing important is under it.
  const S = now = { t: 0, m: 0, mode: "about", fade: 0, ta: spoke(1, n()) + TAU / n() / 2 + rand(-0.12, 0.12) + (Math.random() < 0.5 ? 0 : TAU / 4), td: 0.66,
    a: -Math.PI / 2, d: 0, x: null, y: -40, ph: 0, silk: 0, spin: 0, kick: 0, burst: 0, rest: 1, sit: 0, wait: 0, near: false, steps: 0,
    f: { x: -60, y: innerHeight * rand(0.35, 0.6), vx: 0, vy: 0, heading: 0, air: true, buzz: true, walkPh: 0, groomPh: 0, wingPh: 0, grooming: false, S: Math.max(0.85, Math.min(1.3, innerWidth / 430)) * 1.9 },
    // It looks around, lands, cleans its hands, and then...
    plan: [[0.75, 0.62], [0.3, 0.2], [0.62, 0.8, true], [0.15, 0.55], [0.8, 0.12], [0.35, 0.42]] };
  const set = (mode) => { S.mode = mode; S.m = 0; };
  const feet = (dt, every) => { S.steps += dt; if (S.steps > every) { S.steps = 0; foot(); return true; } return false; };

  function flyAbout(dt, home) {
    const F = S.f;
    if (S.sit > 0) {
      S.sit -= dt; F.air = F.buzz = S.sit <= 0; F.grooming = S.sit < 2.6 && S.sit > 0.5; F.groomPh += dt * 34; buzz.to(false);
      return;
    }
    if (!S.plan.length && S.fade < 1) S.plan.push([rand(0.15, 0.85), rand(0.08, 0.75)]); // not before the web is all there
    const p = S.plan[0], to = p ? { x: p[0] * innerWidth, y: p[1] * Math.min(innerHeight, 820) } : home;
    const dx = to.x - F.x, dy = to.y - F.y, d = Math.hypot(dx, dy) || 1, want = p ? Math.min(430, d * 4 + 70) : 460, jit = (p ? 1500 : 300) * Math.sqrt(dt) * 0.35;
    F.vx += ((dx / d) * want - F.vx) * Math.min(1, dt * 7) + rand(-1, 1) * jit; F.vy += ((dy / d) * want - F.vy) * Math.min(1, dt * 7) + rand(-1, 1) * jit;
    F.x += F.vx * dt; F.y += F.vy * dt; F.heading += turnTo(F.heading, Math.atan2(F.vy, F.vx)) * Math.min(1, dt * 14);
    buzz.to(true, 185 + Math.hypot(F.vx, F.vy) * 0.05);
    if (d >= (p ? 26 : 12)) return;
    if (p) { S.plan.shift(); if (p[2]) { S.sit = 3.4; F.vx = F.vy = 0; } return; }
    F.vx = F.vy = 0; F.air = false; S.h0 = F.heading; set("stuck"); S.rest = 0.9;
    web.add(S.ta, S.td, 2.6); pluck(140, 0.25); pluck(210, 0.18);
  }
  // Bursts of wings and legs, each shorter and further apart as it tires; one last panic when the spider is near.
  function struggle(dt, home) {
    const F = S.f, tired = S.mode === "stuck" ? clamp(S.m / STRUGGLE) : S.mode === "come" && S.near ? 0 : 0.75, wrapped = S.silk;
    if (S.burst > 0) {
      S.burst -= dt; S.kick += dt;
      if (Math.random() < dt * 9 * (1 - wrapped)) web.add(S.ta, S.td, mix(1.1, 0.5, tired) * (1 - wrapped * 0.7));
      if (S.burst <= 0) S.rest = rand(0.35, 0.8) + tired * 1.7;
    } else { S.rest -= dt; if (S.rest <= 0) S.burst = mix(rand(1.1, 2), rand(0.35, 0.6), tired); }
    const on = S.burst > 0, e = on ? mix(1, 0.45, tired) * (1 - wrapped * 0.75) : 0, w = web.wob(S.ta, S.td);
    F.air = F.grooming = false; F.buzz = on && wrapped < 0.45; F.walkPh += dt * (on ? 46 * (1 - wrapped) : 0);
    F.heading = S.h0 + Math.sin(S.kick * 17) * 0.26 * e + Math.sin(S.kick * 5.3) * 0.3 * (1 - wrapped);
    F.x = home.x - Math.sin(S.ta) * w + Math.sin(S.kick * 31) * 3.4 * e; F.y = home.y + Math.cos(S.ta) * w + Math.cos(S.kick * 27) * 3.4 * e + 2;
    buzz.to(F.buzz, mix(230, 165, tired) + Math.sin(S.kick * 40) * 22, 0.03 * (1 - wrapped));
    if (S.mode === "stuck" && S.m >= STRUGGLE) { set("lower"); pluck(90, 0.16); }
  }
  // Over to its thread, then up in tugs, the bundle swinging behind it.
  function dragAway(dt, G) {
    const F = S.f, u = S.m - 0.7, ax = G.x, ay = G.y - G.R * 0.95, L = SIZE * 2.5;
    if (u < 1.7) { const z = smooth(u / 1.7); S.x = mix(S.x0, ax, z); S.y = mix(S.y0, ay, z); S.ph += dt * (u > 0 ? 18 : 0); }
    else { const v = u - 1.7; S.x = ax + Math.sin(v * 2.4) * 3; S.y = ay - (v * 46 + Math.sin(v * 7) * 5 + Math.max(0, v - 1.2) * 70); S.ph += dt * 13; }
    if (u > 0) {
      const bx = F.x - S.x, by = F.y - S.y, far = Math.hypot(bx, by) || 1;
      if (far > L) { F.x = S.x + (bx / far) * L; F.y = S.y + (by / far) * L; }
      if (u > 1.7) { F.x += (S.x + Math.sin(u * 3) * 5 - F.x) * Math.min(1, dt * 3); F.y += (S.y + L - F.y) * Math.min(1, dt * 3); }
      F.heading += turnTo(F.heading, Math.atan2(S.y - F.y, S.x - F.x)) * Math.min(1, dt * 8);
      if (Math.sin(u * 9) > 0.97 && u < 3.4) F.heading += rand(-0.12, 0.12); // still alive in there
      if (Math.random() < dt * 5 && u < 2.6) web.add(-Math.PI / 2, 0.7, 0.7);
    }
    if (S.y < -140) set("gone");
  }
  function step(dt, G) {
    const home = pt(G, S.ta, S.td);
    S.t += dt; S.m += dt; S.f.wingPh += dt * 130; web.step(dt);
    if (S.mode === "gone") { S.fade -= dt / FADE; return S.fade > 0; }
    S.fade = clamp(S.fade + dt / FADE);
    if (S.t < FLY_IN) return true; // the web is already coming before there's a fly to look at
    if (S.mode === "about") { flyAbout(dt, home); return true; }
    if (S.mode === "leave") { dragAway(dt, G); return true; }
    struggle(dt, home);
    if (S.mode === "lower") {
      S.y = mix(-40, G.y, lowering(S.m / DOWN)); S.ph += dt * 4;
      if (S.m >= DOWN) { set("come"); S.wait = 1.5; web.add(0, 0, 1.2); pluck(120, 0.2); }
    } else if (S.mode === "come") {
      if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0.4 && !S.near) { S.near = true; S.burst = 2.4; S.rest = 0; } }
      else {
        const stop = S.td - 0.2; S.a = S.ta; S.d = Math.min(stop, S.d + (34 / G.R) * dt * (S.d > stop * 0.6 ? 2.6 : 1)); S.ph += dt * 14; feet(dt, 0.13);
        if (S.d >= stop) { set("wrap"); S.spin = S.ta + Math.PI; pluck(300); }
      }
    } else if (S.mode === "wrap") { // round and round it, silk going on
      S.silk = clamp(S.m / WRAP); S.spin += dt * mix(3.2, 5.6, Math.sin(S.silk * Math.PI)); S.ph += dt * 24;
      if (feet(dt, 0.11) && Math.random() < 0.35) pluck(rand(260, 420), 0.05);
      if (S.m >= WRAP) { const p = spot(G); S.x0 = p.x; S.y0 = p.y; S.x = p.x; S.y = p.y; set("leave"); buzz.to(false); pluck(110, 0.2); }
    }
    return true;
  }
  function spot(G) {
    if (S.mode === "lower") return { x: G.x + Math.sin(S.m * 2.2) * 5 * (1 - S.m / DOWN), y: S.y };
    if (S.mode === "leave") return { x: S.x, y: S.y };
    if (S.mode === "wrap") { const r = G.R * 0.2 * mix(1, 1.12, Math.sin(S.m * 9) * 0.5 + 0.5); return { x: S.f.x + Math.cos(S.spin) * r, y: S.f.y + Math.sin(S.spin) * r }; }
    const p = pt(G, S.a, S.d), w = web.wob(S.a, S.d);
    return { x: p.x - Math.sin(S.a) * w, y: p.y + Math.cos(S.a) * w };
  }
  // Silk over the fly: loop after loop until nothing of it shows.
  function silk() {
    const F = S.f, q = S.silk, s = F.S, a = 11.5 * s, b = 6 * s, cx = -3 * s; if (q <= 0) return;
    const c = g.createLinearGradient(0, -b, 0, b); c.addColorStop(0, "#eef3f4"); c.addColorStop(0.55, "#c3ced2"); c.addColorStop(1, "#87959b");
    g.save(); g.translate(F.x, F.y); g.rotate(F.heading);
    g.globalAlpha = smooth(q * 1.15); g.fillStyle = c; g.beginPath(); g.ellipse(cx, 0, a, b, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.lineWidth = 0.9;
    for (let i = 0; i < Math.floor(q * 26); i++) {
      const u = ((i * 0.618) % 1) * 2 - 1;
      g.strokeStyle = i % 3 ? "rgba(245,250,252,.75)" : "rgba(105,120,126,.55)";
      g.beginPath(); g.ellipse(cx + u * a * 0.97, 0, s * 1.1, Math.sqrt(Math.max(0, 1 - u * u)) * b * 1.03, i % 2 ? 0.32 : -0.28, 0, TAU); g.stroke();
    }
    g.restore();
  }
  function draw(G) {
    const F = S.f, mode = S.mode;
    mid.fit(); top.fit();
    low.cv.style.opacity = S.fade.toFixed(3);
    const still = [G.x, G.y, G.R, n(), innerWidth, innerHeight].join(), shaking = web.busy();
    if (shaking || still !== drawn) { low.fit(); drawWeb(low.g, G, n(), web.wob); } // (only when it moved: the glow is slow to draw)
    drawn = shaking ? "" : still;
    if (mode === "gone") return;
    if (S.silk < 1) drawHousefly(mid.g, F);
    silk();
    if (mode === "about" || mode === "stuck") return;
    const p = spot(G), line = (x1, y1, x2, y2, w) => { g.strokeStyle = "rgba(240,248,251,.85)"; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    if (mode === "lower" || (mode === "leave" && S.m > 1.6)) line(G.x, -10, p.x, p.y - SIZE * 0.8, 1.1);
    if (mode === "wrap" || mode === "leave") { const k = mode === "leave" ? 6 * F.S : 0; line(p.x, p.y + SIZE * 0.4, F.x + Math.cos(F.heading) * k, F.y + Math.sin(F.heading) * k, 1.3); }
    g.save(); g.translate(p.x, p.y); spiderShadow(g, SIZE);
    drawHead(g, SIZE, { legs: mode === "lower" ? 0.72 : 1, ph: S.ph, t: S.t, skin: "#141414", twitch: mode === "come" });
    g.restore();
  }
  function touch(e) { // (the page still gets it)
    const G = chart.place(); if (!G || S.fade < 0.6 || S.mode === "leave" || S.mode === "gone" || !e.target.closest?.("#statsZone")) return;
    const x = e.clientX - G.x, y = e.clientY - G.y, d = Math.hypot(x, y) / G.R; if (d > 1.35) return;
    web.add(Math.atan2(y, x), d, 1.5); pluck(240 + d * 260, 0.18);
    if (S.mode === "stuck" && S.burst <= 0) S.rest = 0;
  }
  const hush = () => { if (document.hidden) buzz.to(false); };
  addEventListener("pointerdown", touch, { passive: true }); document.addEventListener("visibilitychange", hush);

  return new Promise((done) => {
    let last = performance.now(), raf = 0, over = false;
    const end = () => {
      if (over) return; over = true;
      cancelAnimationFrame(raf); removeEventListener("pointerdown", touch); document.removeEventListener("visibilitychange", hush);
      buzz.stop(); low.remove(); mid.remove(); top.remove(); now = null; chart.free();
      done();
    };
    const frame = (t) => {
      if (over) return;
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
      try {
        const G = chart.held() ? chart.place() : null; // they left the Stats view, or a fight began
        if (!G || !step(dt, G)) { end(); return; }
        draw(G);
      } catch (e) { console.warn("hallucination 91", e); end(); return; }
      raf = requestAnimationFrame(frame);
    };
    if (signal?.aborted) { end(); return; }
    signal?.addEventListener("abort", end, { once: true });
    raf = requestAnimationFrame(frame);
  });
}
