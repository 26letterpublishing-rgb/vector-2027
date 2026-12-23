// The silk web over the Stats chart, shared by the spider (ui/webspider.js, #90) and the fly (ui/webfly.js, #91).
// G = { x, y, R }: the chart's middle and rim on the screen; angles and distances (1 = the rim) are the chart's.
export const TAU = Math.PI * 2;
export const mix = (a, b, k) => a + (b - a) * k, clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (q) => { q = clamp(q); return q * q * (3 - 2 * q); };
export const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const spoke = (i, n) => -Math.PI / 2 + (i * TAU) / n;
export const pt = (G, a, d) => ({ x: G.x + Math.cos(a) * d * G.R, y: G.y + Math.sin(a) * d * G.R });

// A canvas over the page, under the sheet and every popup. fit() clears it and returns its context.
export function layer(css = "") {
  const cv = document.createElement("canvas"), g = cv.getContext("2d");
  cv.className = "web-spider"; cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = `position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:30;${css}`;
  document.body.append(cv);
  return { cv, g, remove: () => cv.remove(), fit() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
  } };
}
// The web's trembling: shake() somewhere, and wob() is how far a thread there is off its place now.
export function shakes() {
  let list = [];
  return {
    add(a, d, p = 1) { list.push({ a, d, p, t: 0 }); if (list.length > 6) list.shift(); },
    busy: () => list.length > 0,
    step(dt) { list = list.filter((x) => (x.t += dt) < 1.6); },
    wob: (a, d) => list.reduce((v, x) => { const da = Math.abs(turnTo(x.a, a)); return v + Math.sin(x.t * 46 - da * 4) * Math.exp(-x.t * 3.4) * 4.2 * x.p * Math.max(0, 1 - da * 0.55 - Math.abs(d - x.d) * 0.5); }, 0),
  };
}
// Plucked silk and small feet. audio: { ctx, out } or null.
export function webSounds(audio) {
  const note = (type, f, v, len, bend = 1) => {
    if (!audio?.ctx) return;
    const o = audio.ctx.createOscillator(), a = audio.ctx.createGain(), t = audio.ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, t + len * 0.7);
    a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(a).connect(audio.out); o.start(t); o.stop(t + len + 0.05);
  };
  return { pluck: (f, v = 0.12) => note("triangle", f, v, 0.7, 0.96), foot: () => note("square", 1500 + Math.random() * 900, 0.018, 0.03) };
}
// n spokes; q 0..1 = how much of it is spun.
export function drawWeb(g, G, n, wob, q = 1) {
  if (q <= 0) return;
  const thread = (a, b, c, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(c.x, c.y, b.x, b.y); g.stroke(); };
  g.save(); g.lineCap = "round"; g.shadowColor = "rgba(220,240,255,.7)"; g.shadowBlur = 3;
  for (let i = 0; i < n; i++) {
    const a = spoke(i, n), p = pt(G, a, 0), z = pt(G, a, mix(0, 1.1, smooth(q * 2.2 - i * 0.08))), w = wob(a, 0.7) * 2;
    g.strokeStyle = "rgba(225,238,245,.62)"; thread(p, z, { x: (p.x + z.x) / 2 - Math.sin(a) * w, y: (p.y + z.y) / 2 + Math.cos(a) * w }, 1.1);
  }
  for (let r = 0; r < 9; r++) for (let i = 0; i < n; i++) { // the rings, one sagging stretch at a time
    const on = clamp((q * 1.25 - 0.25) * 9 - (r + i / n)), d = 0.12 + r * 0.113; if (on <= 0) continue;
    const A = spoke(i, n), B = spoke(i + 1, n), end = mix(A, B, on), M = pt(G, (A + end) / 2, d * 0.86), w = wob(A, d) + wob(B, d);
    g.strokeStyle = `rgba(225,238,245,${0.5 - 0.02 * r})`; M.x += w * Math.cos((A + B) / 2); M.y += w * Math.sin((A + B) / 2);
    thread(pt(G, A, d), pt(G, end, d), M, 0.9);
  }
  g.restore();
}
// How far down its thread the spider is, 0..1: a drop, a stop, the rest.
export const lowering = (q) => (q < 0.55 ? smooth(q / 0.55) * 0.72 : q < 0.72 ? 0.72 : 0.72 + smooth((q - 0.72) / 0.28) * 0.28);
export function spiderShadow(g, R) {
  g.fillStyle = "rgba(0,0,0,.28)";
  for (const k of [1, 0.75]) { g.beginPath(); g.ellipse(3, R * 1.35, R * 2 * k, R * 0.35 * k, 0, 0, TAU); g.fill(); }
}
