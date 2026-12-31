// Hallucination #95, the whiteboard impostor (Jason, 2026-12-28; approved on "Whiteboard Hallucination Preview.html"): "it would
// need to both be convincing its another player, and then later obvious its not." The next picture from the GM this player opens
// (ui/whiteboard.js) while somebody else is in the room: lines appear in that player's color, pointing things out, and copying
// what this player draws. Then it writes "this isn't Sam", the words turn this player's own color, "it's you", and every line
// crawls together into this player's Network portrait. Only on this screen: nothing goes to the server. The real one drawing
// ends the pretending (`hurry`). Points are shares of the picture (0 to 1), like the board's own.
import { edgeColor } from "./inkedge.js";
// One-line handwriting: each letter's width, then its lines (x, y, x, y ...); 0 = the line they stand on.
const LETTERS = {
  a: [.95, [.8,.85,.45,1,.1,.75,.05,.35,.3,.02,.65,.15,.8,.6], [.82,1,.8,.3,.95,.02]], b: [.9, [.1,1.7,.1,0], [.1,.6,.4,1,.8,.75,.8,.25,.45,0,.1,.25]],
  c: [.85, [.8,.8,.5,1,.12,.75,.08,.3,.4,0,.8,.2]], d: [.9, [.75,.75,.4,1,.08,.7,.08,.25,.4,0,.75,.3], [.78,1.7,.78,0]], e: [.88, [.1,.5,.8,.55,.7,.9,.4,1,.1,.7,.08,.3,.4,0,.8,.2]],
  f: [.7, [.75,1.55,.5,1.7,.3,1.4,.3,0], [.05,.95,.65,.95]], g: [.9, [.8,.85,.45,1,.1,.75,.08,.35,.35,.05,.75,.35], [.8,1,.8,-.3,.5,-.6,.15,-.4]], h: [.88, [.1,1.7,.1,0], [.1,.6,.45,1,.75,.75,.78,0]],
  i: [.32, [.15,1,.15,0], [.15,1.34,.17,1.4]], j: [.42, [.3,1,.3,-.35,.02,-.55], [.3,1.34,.32,1.4]], k: [.8, [.1,1.7,.1,0], [.7,1,.12,.45], [.3,.6,.75,0]], l: [.38, [.12,1.7,.12,.15,.3,0]],
  m: [1.15, [.1,1,.1,0], [.1,.65,.35,1,.55,.75,.55,0], [.55,.65,.8,1,1.02,.75,1.02,0]], n: [.88, [.1,1,.1,0], [.1,.6,.45,1,.75,.75,.78,0]], o: [.92, [.5,1,.12,.8,.06,.35,.4,0,.78,.25,.8,.7,.5,1]],
  p: [.9, [.1,1,.1,-.6], [.1,.65,.4,1,.8,.75,.8,.25,.45,0,.1,.25]], q: [.9, [.78,.8,.45,1,.08,.7,.08,.25,.4,0,.78,.3], [.78,1,.78,-.6]], r: [.66, [.1,1,.1,0], [.1,.6,.35,.98,.62,.92]],
  s: [.78, [.7,.85,.4,1,.12,.8,.4,.52,.7,.28,.4,0,.05,.15]], t: [.7, [.3,1.5,.3,.2,.5,0,.66,.1], [.02,1,.6,1]], u: [.9, [.1,1,.1,.3,.4,0,.75,.35], [.78,1,.78,0]], v: [.8, [.05,1,.38,0], [.38,0,.72,1]],
  w: [1.15, [.05,1,.3,0], [.3,0,.53,.8], [.53,.8,.78,0], [.78,0,1.02,1]], x: [.8, [.08,1,.7,0], [.7,1,.08,0]], y: [.82, [.06,1,.4,.05], [.74,1,.2,-.6]], z: [.8, [.08,1,.7,1], [.7,1,.06,0], [.06,0,.74,0]],
  0: [.92, [.5,1.6,.1,1.2,.1,.4,.45,0,.8,.4,.8,1.2,.5,1.6]], 1: [.5, [.05,1.3,.3,1.6], [.3,1.6,.3,0]], 2: [.85, [.1,1.3,.4,1.6,.75,1.25,.1,0], [.1,0,.78,0]], 3: [.82, [.1,1.45,.5,1.6,.7,1.2,.35,.85], [.35,.85,.75,.5,.45,0,.05,.15]], 4: [.88, [.55,1.6,.05,.5], [.05,.5,.8,.5], [.6,1,.6,0]],
  5: [.85, [.7,1.6,.15,1.6], [.15,1.6,.12,.9], [.12,.9,.6,1,.75,.45,.4,0,.05,.15]], 6: [.88, [.65,1.6,.15,.9,.1,.3,.45,0,.78,.4,.45,.8,.12,.5]], 7: [.8, [.05,1.6,.75,1.6], [.75,1.6,.25,0]], 8: [.88, [.45,.85,.1,1.25,.45,1.6,.75,1.25,.45,.85,.08,.4,.45,0,.8,.4,.45,.85]], 9: [.85, [.75,1.2,.4,1.6,.1,1.2,.4,.8,.75,1.2,.6,0]],
  "'": [.3, [.14,1.7,.1,1.38]], "-": [.6, [.08,.55,.5,.55]], ".": [.3, [.12,.02,.14,.04]], "?": [.8, [.1,1.35,.4,1.7,.72,1.35,.4,.85,.38,.45], [.38,.05,.4,.02]], " ": [.55],
};
const smoothLine = (f, per = 7) => { // a soft curve through [x, y, x, y, ...]
  const p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i], f[i + 1]]);
  if (p.length < 3) { const n = 6; return Array.from({ length: n + 1 }, (_, i) => [0, 1].map((k) => p[0][k] + (p[1][k] - p[0][k]) * i / n)); }
  const out = [];
  for (let i = 0; i < p.length - 1; i += 1) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c; for (let j = 0; j < per; j += 1) { const t = j / per; out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); } }
  return [...out, p[p.length - 1]];
};
// Handwriting: the lines of a text, middle at (cx, y), at most `wide` across.
export function written(text, cx, y, wide, ratio, tall = 0.05) {
  const chars = [...text.toLowerCase().normalize("NFD")].filter((c) => LETTERS[c]), len = chars.reduce((n, c) => n + LETTERS[c][0] + 0.12, 0), s = Math.min(tall, wide / len);
  let x = cx - (len * s) / 2; const out = [];
  for (const c of chars) {
    const up = (Math.random() - 0.5) * 0.12, lean = (Math.random() - 0.5) * 0.08;
    for (const l of LETTERS[c].slice(1)) out.push(smoothLine(l).map(([a, b]) => [x + (a + b * (0.1 + lean)) * s, y - ((b + up) * s) / ratio]));
    x += (LETTERS[c][0] + 0.12) * s;
  }
  return out;
}
const wob = () => (Math.random() - 0.5) * 0.006;
const circle = (cx, cy, rx, ry) => { const f = [], from = -2 + Math.random(); for (let i = 0; i <= 9; i += 1) { const a = from + (i / 8.4) * Math.PI * 2, r = 1 + (Math.random() - 0.5) * 0.12; f.push(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r); } return smoothLine(f); };
const smiley = (cx, cy, r, ratio) => [circle(cx, cy, r, r / ratio), smoothLine([cx - r * .35, cy - r * .35 / ratio, cx - r * .33, cy - r * .1 / ratio]), smoothLine([cx + r * .35, cy - r * .35 / ratio, cx + r * .33, cy - r * .1 / ratio]), smoothLine([cx - r * .5, cy + r * .2 / ratio, cx, cy + r * .6 / ratio, cx + r * .5, cy + r * .2 / ratio])];
const arrow = (x0, y0, x1, y1, ratio) => { const a = Math.atan2((y1 - y0) * ratio, x1 - x0), h = (d) => [x1 - Math.cos(a + d) * 0.05, y1 - Math.sin(a + d) * 0.05 / ratio]; return [smoothLine([x0, y0, (x0 + x1) / 2 + 0.02, (y0 + y1) / 2 - 0.012, x1, y1]), smoothLine([...h(0.55), x1, y1, ...h(-0.55)])]; };

// The name as it writes it: the first word of a long one; "them" when it has no letters it can write.
export function nameToWrite(name) {
  const can = (t) => [...t.toLowerCase().normalize("NFD")].filter((c) => LETTERS[c]).join("").trim(), all = can(String(name || "").replace(/\(.*?\)/g, ""));
  const first = all.split(/\s+/).find((w) => w.replace(/[^a-z0-9]/g, "").length > 2);
  return (all.length <= 12 ? all : first || all.slice(0, 12)).trim() || "them";
}
// board (ui/whiteboard.js): { ratio, add(color) -> a stroke { color, pts, at, keep }, strokes() -> all that show, wipe() hides them, lastInput() -> ms since the player last drew }
// theirs / mine: the two colors; name: whose color it is; face: [[x, y, eye]] the player's own portrait as dots, 0 to 1.
// Returns { how: promise, drew(stroke) (the player finished a line), hurry() (the real one drew: end it), dots() (what to draw at the end) }
export function impostor({ board, name, theirs, mine, face, calm = false }) {
  const R = board.ratio, t0 = performance.now(), age = () => (performance.now() - t0) / 1000;
  let gone = false, rush = false, todo = [], dotsNow = null, copied = 0, greeted = false, last = "copying";
  const wait = (s, cut = true) => new Promise((ok, no) => { const till = performance.now() + s * 1000, go = () => { if (gone) no(new Error("gone")); else if ((cut && rush) || performance.now() >= till) ok(); else setTimeout(go, 30); }; go(); });
  // Draws one line the way a finger does. speed in picture widths a second.
  async function line(pts, { color = theirs, speed = 0.55, keep = false, shake = 1 } = {}) {
    if (rush && !keep) return null;
    const s = board.add(color); s.keep = keep; let prev = null, owed = 0;
    for (const [x, y] of pts) {
      const p = [x + wob() * 0.35 * shake, y + (wob() * 0.35 * shake) / R];
      if (prev) { owed += Math.hypot(p[0] - prev[0], (p[1] - prev[1]) * R) / speed; if (owed > 0.03) { await wait(owed, !keep); owed = 0; } }
      s.pts.push(p); s.at = Date.now(); prev = p; if (rush && !keep) return s;
    }
    return s;
  }
  const lines = async (list, opt = {}) => { const out = []; for (const l of list) { out.push(await line(l, opt)); await wait(opt.gap ?? 0.16, !opt.keep); if (rush && !opt.keep) break; } return out; };
  // The player's own lines, one at a time: the first gets a circle and a smiley, the next ones are copied, a moment later.
  async function react(quiet) {
    const s = todo.shift(); if (!s || s.pts.length < 4) return;
    await wait(0.9);
    const xs = s.pts.map((p) => p[0]), ys = s.pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (!greeted && x1 - x0 < 0.5 && y1 - y0 < 0.4) {
      greeted = true;
      await line(circle((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + 0.05, (y1 - y0) / 2 + 0.05 / R), { speed: 0.9 }); await wait(0.5);
      await lines(smiley(x1 + 0.13 < 0.95 ? x1 + 0.13 : x0 - 0.13, Math.max(0.06, y0), 0.04, R), { speed: 0.6 });
    } else { greeted = true; copied += 1; await line(s.pts.map(([x, y]) => [x + 0.022, y + 0.018 / R]), { speed: 0.8, shake: 0.4 }); }
    if (!quiet) await wait(0.6);
  }
  const idle = async (s) => { const till = age() + s; while (age() < till && !rush) { if (todo.length && board.lastInput() > 350) await react(); else await wait(0.12); } };
  async function run() {
    // 1. Somebody at the table, pointing things out.
    await idle(2.6); await line(circle(0.735, 0.235, 0.15, 0.115), { speed: 0.95 });
    await idle(1.6); await lines(arrow(0.3, 0.55, 0.57, 0.34, R), { speed: 0.7 });
    await idle(1.1); await lines(written("?", 0.23, 0.6, 0.2, R, 0.075), { speed: 0.6 });
    await idle(4.5); if (!greeted) await lines(smiley(0.28, 0.83, 0.05, R));
    await idle(5); if (copied < 2) await lines(written("hi", 0.6, 0.72, 0.3, R, 0.075), { speed: 0.45 });
    // 2. It copies whatever they draw. (Up to 9 s more for them to notice.)
    const till = age() + 9; while (age() < till && copied < 3 && !rush) await idle(0.3);
    while (board.lastInput() < 900) await wait(0.1, false);
    // 3. "this isn't Sam". "it's you", in the player's own color.
    last = "telling"; await wait(1, false);
    const a = await lines(written(`this isn't ${nameToWrite(name)}`, 0.5, 0.45, 0.88, R, 0.085), { keep: true, speed: 0.75, gap: 0.05 });
    await wait(1.5, false);
    for (let i = 1; i <= 40; i += 1) { const c = blend(theirs, mine, i / 40); a.forEach((s) => { s.color = c; }); await wait(0.035, false); }
    await wait(0.7, false);
    await lines(written("it's you", 0.5, 0.63, 0.7, R, 0.12), { color: mine, keep: true, speed: 0.75, gap: 0.05 });
    await wait(1.6, false);
    // Every line on the board crawls together into their own face.
    last = "gathering";
    const from = board.strokes().flatMap((s) => s.pts.map(([x, y]) => [x, y, s.color])); board.wipe();
    const side = 0.8, ox = 0.5 - side / 2, oy = 0.5 - side / R / 2, cloud = face.map(([x, y, eye], i) => { const f = from[Math.floor((i / face.length) * from.length)] || [0.5, 0.5, mine]; return { x0: f[0], y0: f[1], c: f[2], x1: ox + x * side, y1: oy + (y * side) / R, eye, d: Math.random() * 0.5, turn: (Math.random() - 0.5) * 0.35 }; });
    const eyes = cloud.filter((p) => p.eye), eyeY = eyes.reduce((n, p) => n + p.y1, 0) / (eyes.length || 1);
    const t1 = performance.now();
    await new Promise((ok, no) => {
      const step = () => {
        if (gone) { no(new Error("gone")); return; }
        const t = (performance.now() - t1) / 1000; if (t > 6.4) { dotsNow = null; ok(); return; }
        const shut = Math.max(...[3.7, 4.05].map((b) => Math.max(0, 1 - Math.abs(t - b) / 0.11))), out = Math.max(0, (t - 5.4) / 1);
        dotsNow = cloud.map((p) => {
          const k0 = Math.min(1, Math.max(0, (t - p.d) / 2.1)), k = k0 * k0 * (3 - 2 * k0), arc = Math.sin(Math.PI * k) * p.turn; let x = p.x0 + (p.x1 - p.x0) * k + arc * 0.4, y = p.y0 + (p.y1 - p.y0) * k + (calm ? 0 : arc * 0.3);
          if (p.eye) y = eyeY + (y - eyeY) * (k < 1 ? 1 : 1 - shut * 0.92);
          const o = Math.max(0, Math.min(1, out * 1.6 - p.d)); return { x, y: y + o * o * 0.5, a: 1 - o, c: k > 0.6 ? mine : p.c, eye: p.eye && k >= 1 };
        });
        dotsNow.dim = Math.min(1, t / 2) * Math.max(0, 1 - out);
        requestAnimationFrame(step);
      }; step();
    });
  }
  const how = run().then(() => "over", (e) => { if (e.message !== "gone") throw e; return "gone"; }).finally(() => { dotsNow = null; });
  return { how, drew: (s) => { if (last === "copying") todo.push(s); }, hurry: () => { rush = true; }, stop: () => { gone = true; }, dots: () => dotsNow, now: () => last };
}
// The dots on the board, with the same thin edge as its lines. All the edges go first, so close dots don't cover each other.
export function drawDots(ctx, w, h, dots) {
  const r = w * 0.0062, e = Math.max(1, r * 0.3), ink = (p) => (p.eye ? "#ffffff" : p.c);
  ctx.globalAlpha = 0.55 * (dots.dim || 0); ctx.fillStyle = "#020604"; ctx.fillRect(0, 0, w, h);
  for (const p of dots) { ctx.globalAlpha = p.a * p.a; ctx.fillStyle = edgeColor(ink(p)); ctx.fillRect(p.x * w - r / 1.4 - e, p.y * h - r / 1.4 - e, r * 1.5 + 2 * e, r * 1.5 + 2 * e); }
  for (const p of dots) { ctx.globalAlpha = p.a; ctx.fillStyle = ink(p); ctx.fillRect(p.x * w - r / 1.4, p.y * h - r / 1.4, r * 1.5, r * 1.5); }
  ctx.globalAlpha = 1;
}
export const blend = (a, b, t) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("")}`;
// A Network portrait as dots: its edges. The version with Ghost Eyes differs only at the eyes: that's where they are.
export function faceDots(img, other, n = 92) {
  const px = (im) => { const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, n, n); g.drawImage(im, 0, 0, n, n); return g.getImageData(0, 0, n, n).data; };
  const A = px(img), B = px(other), lum = (d, x, y) => { const i = (y * n + x) * 4; return d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; }, out = [];
  const eye = new Set(); for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) { const i = (y * n + x) * 4; if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 90) eye.add(y * n + x); }
  for (let y = 0; y < n - 1; y += 1) for (let x = 0; x < n - 1; x += 1) { const l = lum(A, x, y), e = Math.abs(l - lum(A, x + 1, y)) + Math.abs(l - lum(A, x, y + 1)), isEye = eye.has(y * n + x); if (isEye || (e > 38 && l < 190)) out.push([x / n, y / n, isEye]); }
  // Proper eyes, white with a pupil, where the two versions differ (one on each side, or one for a face turned away).
  const at = [...eye].map((i) => [(i % n) / n, Math.floor(i / n) / n]), mid = at.reduce((s, p) => s + p[0], 0) / (at.length || 1);
  for (const side of [at.filter((p) => p[0] < mid), at.filter((p) => p[0] >= mid)]) {
    if (!side.length) continue;
    const ex = side.reduce((s, p) => s + p[0], 0) / side.length, ey = side.reduce((s, p) => s + p[1], 0) / side.length, inside = (x, y, k = 1) => ((x - ex) / (0.062 * k)) ** 2 + ((y - ey) / (0.034 * k)) ** 2 < 1;
    for (let i = out.length - 1; i >= 0; i -= 1) if (inside(out[i][0], out[i][1], 1.25)) out.splice(i, 1);
    for (let y = -6; y <= 6; y += 1) for (let x = -8; x <= 8; x += 1) { const px = ex + x / n, py = ey + y / n; if (inside(px, py) && Math.hypot(px - ex, py - ey) > 0.017) out.push([px, py, true]); }
  }
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
