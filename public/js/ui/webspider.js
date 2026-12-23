// The spider on the Stats web (Ghost Eyes hallucination #90; Jason, 2026-12-23: "its a given we need to use the zoom spider
// hallucination creature somehow with this new spiderweb stats screen"; approved on "Stats Web Spider Preview.html"). The chart
// becomes a real web; the spider-legged head (ui/spiderhead.js) comes down on its thread, drags the highest points to the middle
// and wraps them, then "simply goes away". "Only after exiting the stats do they return to normal": the chart keeps the lowered
// numbers (holdChart in ui/statsview.js) until it's cleared. Only the chart: the character never changes.
// A finger on the web brings it running; on a wrapped point frees it; on the spider scares it (the third time, for good).
import { drawHead } from "./spiderhead.js";
import { TAU, mix, clamp, turnTo, spoke, pt, layer, shakes, webSounds, drawWeb, lowering, spiderShadow } from "./silkweb.js";

const SIZE = 15, TAKES = 4, LOW = 0.16;
let now = null;
export const webSpiderState = () => now; // (tests)

// chart: holdChart()'s handle. audio: { ctx, out } or null. Resolves when it's gone.
export function webSpider({ chart, signal = null, audio = null }) {
  const over = layer(), g = over.g, silk = shakes(), shake = silk.add, wob = silk.wob, { pluck, foot } = webSounds(audio);
  const S = now = { t: 0, m: 0, mode: "spin", a: -Math.PI / 2, d: 0, y: -40, ph: 0, web: 0, wait: 0, pull: {}, silk: {}, target: null, carry: null, done: [], scares: 0, steps: 0 };
  const corners = () => chart.corners(), ang = (i) => spoke(i, corners().length);
  const home = (part, key) => chart.base()[part + key];
  const isLow = (key) => S.done.includes(key);
  const goal = (part, key) => (isLow(key) ? Math.min(home(part, key), LOW * (part === "skillPart" ? 0.8 : 1)) : home(part, key));

  const drop = () => { if (S.carry) { pluck(500, 0.1); S.carry = null; } };
  const go = (a, d, then, fast = false) => { S.target = { a, d, then, fast }; };
  function spot(G) {
    if (S.mode === "lower") return { x: G.x + Math.sin(S.m * 2.2) * 5 * (1 - S.m / 3.2), y: S.y };
    if (S.mode === "leave") return { x: mix(S.x0, G.x, clamp(S.m)), y: S.y };
    const p = pt(G, S.a, S.d), w = wob(S.a, S.d);
    return { x: p.x - Math.sin(S.a) * w, y: p.y + Math.cos(S.a) * w };
  }
  function leave(G) { const p = spot(G); drop(); Object.assign(S, { mode: "leave", m: 0, x0: p.x, y0: p.y, y: p.y, target: null }); pluck(110, 0.2); }
  // The farthest point still out on the web.
  function prey() {
    let best = null;
    corners().forEach((c, i) => { const v = chart.at["ratingPart" + c.key]; if (!c.hidden && !isLow(c.key) && v > LOW + 0.03 && (!best || v > best.v)) best = { key: c.key, i, v }; });
    return best;
  }
  function walk(dt, G) {
    const T = S.target, speed = ((S.carry ? 48 : T.fast ? 300 : 120) / G.R) * dt;
    if (S.d < 0.06) S.a = T.a;
    const da = turnTo(S.a, T.a), dd = T.d - S.d, all = Math.abs(da) * Math.max(S.d, 0.12) + Math.abs(dd);
    if (all <= speed) { S.a = T.a; S.d = T.d; S.target = null; T.then?.(); return; }
    S.a += da * (speed / all); S.d += dd * (speed / all);
    S.ph += dt * (T.fast ? 34 : S.carry ? 13 : 20); S.steps += dt;
    if (S.steps > (T.fast ? 0.05 : 0.12)) { S.steps = 0; foot(); }
  }
  function hunt(dt, G) {
    if (S.wait > 0) { S.wait -= dt; return; }
    if (S.target) { walk(dt, G); return; }
    const p = prey();
    if (!p || S.done.length >= TAKES || S.m > 34) { leave(G); return; }
    go(ang(p.i), p.v, () => {
      S.carry = p.key; S.wait = 0.45; shake(ang(p.i), p.v, 0.8); pluck(320);
      go(ang(p.i), LOW, () => { S.silk[p.key] = true; S.done.push(p.key); S.carry = null; S.wait = 0.5; pluck(150, 0.15); });
    });
  }
  function step(dt, G) {
    S.t += dt; S.m += dt;
    silk.step(dt);
    if (S.mode === "spin") {
      S.web = clamp(S.t / 3.4);
      if (Math.floor(S.t * 3) !== Math.floor((S.t - dt) * 3)) pluck(180 + S.t * 90, 0.05);
      if (S.t > 4) { S.mode = "lower"; S.m = 0; }
    } else if (S.mode === "lower") {
      const q = S.m / 3.2;
      S.y = mix(-40, G.y, lowering(q)); S.ph += dt * 4;
      if (q >= 1) { S.mode = "stare"; S.m = 0; shake(0, 0, 1.4); pluck(120, 0.2); }
    } else if (S.mode === "stare") { if (S.m > 1.7) { S.mode = "hunt"; S.m = 0; } }
    else if (S.mode === "hunt") hunt(dt, G);
    else { // leave
      S.ph += dt * 30; S.y = S.y0 - Math.max(0, S.m - 0.2) ** 2 * 520;
      if (S.m > 1.4) S.web = Math.max(0, S.web - dt / 1.2);
    }
    // The points: dragged along, low where it left them, or springing home.
    for (const c of corners()) for (const part of ["ratingPart", "skillPart"]) {
      const id = part + c.key, to = goal(part, c.key);
      if (c.hidden || to == null) continue;
      const o = (S.pull[id] ||= { v: to, s: 0 });
      if (S.carry === c.key) { o.v = part === "ratingPart" ? Math.max(0.12, S.d - 0.02) : Math.min(o.v, Math.max(0.1, S.d - 0.05)); o.s = 0; }
      else { o.s += ((to - o.v) * 120 - o.s * 9) * dt; o.v += o.s * dt; }
      chart.at[id] = Math.max(0.015, o.v);
    }
    return !(S.mode === "leave" && S.y < -120 && S.web <= 0);
  }

  // ---- drawing ----
  const cocoonAt = (G, c, i) => pt(G, ang(i), chart.at["ratingPart" + c.key]);
  function cocoons(G) {
    corners().forEach((c, i) => {
      if (!S.silk[c.key]) return;
      const p = cocoonAt(G, c, i), b = g.createLinearGradient(0, -7, 0, 7); b.addColorStop(0, "#f4f7f8"); b.addColorStop(1, "#98a6ab");
      g.save(); g.globalAlpha = clamp(S.web); g.translate(p.x, p.y); g.rotate(ang(i));
      g.fillStyle = b; g.beginPath(); g.ellipse(0, 0, 9, 6.5, 0, 0, TAU); g.fill();
      g.strokeStyle = "rgba(90,105,110,.6)"; g.lineWidth = 0.8;
      for (let n = -2; n < 3; n++) { g.beginPath(); g.ellipse(n * 3, 0, 1.6, Math.sqrt(1 - (n * n) / 9.5) * 6.3, 0.35, 0, TAU); g.stroke(); }
      g.restore();
    });
  }
  function draw(G) {
    over.fit(); drawWeb(g, G, corners().length, wob, S.web); cocoons(G);
    if (S.mode === "spin") return;
    const p = spot(G);
    if (S.mode === "lower" || S.mode === "leave") { g.strokeStyle = "rgba(235,245,250,.8)"; g.lineWidth = 1.1; g.beginPath(); g.moveTo(G.x, -10); g.lineTo(p.x, p.y - SIZE * 0.8); g.stroke(); }
    if (S.carry) { const c = pt(G, S.a, chart.at["ratingPart" + S.carry]); g.strokeStyle = "rgba(245,250,252,.9)"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(p.x, p.y + SIZE * 0.4); g.lineTo(c.x, c.y); g.stroke(); }
    g.save(); g.translate(p.x, p.y); spiderShadow(g, SIZE);
    drawHead(g, SIZE, { legs: S.mode === "lower" ? 0.72 : 1, ph: S.ph, t: S.t, skin: "#141414", twitch: S.mode === "stare" || S.mode === "hunt" });
    g.restore();
  }

  // ---- a finger: the page still gets it ----
  function touch(e) {
    if ((S.mode !== "stare" && S.mode !== "hunt") || !e.target.closest?.("#statsZone")) return;
    const G = chart.place(); if (!G) return;
    const x = e.clientX, y = e.clientY, d = Math.hypot(x - G.x, y - G.y) / G.R, th = Math.atan2(y - G.y, x - G.x), p = spot(G);
    if (Math.hypot(x - p.x, y - p.y) < SIZE * 1.7 + 6) {
      S.scares++; drop(); pluck(900); shake(S.a, S.d, 1.6);
      if (S.scares >= 3) { leave(G); return; }
      S.mode = "hunt"; S.wait = 0; go(S.a + Math.PI * (0.7 + Math.random() * 0.6), 0.95, () => { S.wait = 1; }, true);
      return;
    }
    if (d > 1.35) return;
    const near = corners().find((c, i) => { if (!S.silk[c.key]) return false; const q = cocoonAt(G, c, i); return Math.hypot(x - q.x, y - q.y) < 18; });
    if (near) { delete S.silk[near.key]; S.done = S.done.filter((k) => k !== near.key); pluck(660, 0.14); }
    shake(th, d, 1.5); pluck(240 + d * 260, 0.18); drop();
    S.mode = "hunt"; S.wait = 0.18; go(th, Math.min(1.15, d), () => { S.wait = 0.9; }, true);
  }
  addEventListener("pointerdown", touch, { passive: true });

  return new Promise((done) => {
    let last = performance.now(), raf = 0, ended = false;
    const end = () => {
      if (ended) return; ended = true;
      cancelAnimationFrame(raf); removeEventListener("pointerdown", touch); over.remove(); now = null;
      // What it took stays low; anything still moving is where it belongs.
      if (chart.held()) { for (const c of corners()) for (const part of ["ratingPart", "skillPart"]) if (!c.hidden && home(part, c.key) != null) chart.at[part + c.key] = goal(part, c.key); chart.draw(); if (!S.done.length) chart.free(); }
      done();
    };
    const frame = (t) => {
      if (ended) return;
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
      try {
        const G = chart.held() ? chart.place() : null; // they left the Stats view, or a fight began
        if (!G || !step(dt, G)) { end(); return; }
        chart.draw(); draw(G);
      } catch (e) { console.warn("hallucination 90", e); end(); return; }
      raf = requestAnimationFrame(frame);
    };
    if (signal?.aborted) { end(); return; }
    signal?.addEventListener("abort", end, { once: true });
    raf = requestAnimationFrame(frame);
  });
}
