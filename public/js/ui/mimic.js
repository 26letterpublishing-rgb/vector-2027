// Hallucination #94, the Mimic (Jason, 2026-12-28; approved on "Mimic Hallucination Preview.html"): "The next time the player
// taps or presses the Turn Puck, inside or outside of combat, it animates into a monster, where the HP icons are its teeth. It
// acts like it tries to bite the tap. Then spins around 360 and is normal by the time it rotates."
//   await mimicPuck({ svg, at, now, ring, calm, audio, drop })   svg: the real puck; at: the tap { x, y } on the screen;
//     now(): what the puck shows { units, rotation, sizes }; ring: main.js's (held = it stays as it is, extra = how far it has
//     spun); drop(): true ends it at once. Another tap while it is awake is bitten at too, 3 bites at most.
// The puck's own space (ui/rings.js): centre 100, 64; 92 x 41; 26 deep. Drawn as a small 3D model on a canvas over the page.
import { CONFIG } from "../engine/config.js";
import { fightSide } from "../engine/rules.js";
import { armorTrack } from "../engine/armor.js";
import { wornArmor } from "../engine/shop.js";
import { isExtra } from "../engine/extrastability.js";
import { isSix } from "../engine/sixball.js";
import { drained } from "./rings.js";

export const MAX_BITES = 3;
const CX = 100, CY = 64, R = 92, K = 41 / 92, C = Math.sqrt(1 - K * K), H = 26 / C, MID = -H / 2, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a)), smooth = (t) => t * t * (3 - 2 * t), out = (t) => 1 - (1 - t) ** 3;
const back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; // overshoots
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c, a = 1) => `rgba(${c.map(Math.round).join(",")},${a})`;
const DARK = [4, 10, 8], WHITE = [255, 255, 255], BLACK = [0, 0, 0];
const RIM = { pc: "#2fbf6f", npc: "#ff3fa4" };
const rgb = (c) => (c.startsWith("#") ? hex(c) : c.match(/[\d.]+/g).slice(0, 3).map(Number));
const TOOTH = { S: ["#38bdf8", "#bae6fd"], C: ["#fb7185", "#ffd0d8"], shell: ["#e8ecf2", "#ffffff"], shield: ["#ff9f3a", "#ffd6a0"], six: ["#0a8a45", "#7dffc0"] };

// units: the puck's slices; rotation: how it is turned now. What the drawing needs, worked out once.
export function model(units, rotation, sizes = {}) {
  const share = (u) => sizes[u.id] ?? 1, whole = 360 / Math.max(0.001, units.reduce((n, u) => n + share(u), 0)), slices = [], teeth = [];
  let turned = 0;
  units.forEach((u, i) => {
    const span = share(u) * whole, a = -90 + turned + rotation, c = u.character, out = u.defeated; turned += span;
    slices.push({ a, b: a + span, wall: rgb(out ? drained(c.color) : c.color), dark: rgb(out ? drained(c.colorDark, 0.45) : c.colorDark), rim: hex(RIM[fightSide(c)] || RIM.npc), fill: out ? 0 : clamp((u.phase === "decision" ? u.atb : u.preFill || 0) / CONFIG.atbThreshold) });
    if (out) return;
    const pitch = Math.min(11.5, (span * 0.88) / 10), size = Math.max(0.5, pitch / 11.5) * 1.55;
    // The ten marks on the wall are the top teeth; the ten after them come up out of the lower gum. Lost ones are gaps.
    marksOf(c).slice(0, 20).forEach((type, j) => { const up = j < 10, k = j % 10; teeth.push({ type, up, size, a: a + span / 2 + (4.5 - k) * pitch + (up ? 0 : pitch / 2), len: 1 + 0.28 * Math.sin(j * 2.3 + i) + (k === 2 || k === 7 ? 0.42 : 0) }); });
  });
  return { slices, teeth, sliceAt: (deg) => slices.find((s) => ((deg - s.a) % 360 + 360) % 360 < s.b - s.a) || slices[0], many: units.length > 1 };
}
// Their HP marks in the order hits meet them, as on the puck's wall.
function marksOf(c) {
  const armor = (c.armorView || armorTrack(wornArmor(c))).filter((p) => !p.broken), six = armor.some(isSix) && !armor.some((p) => p.over === "extra");
  const s = Math.max(0, c.hp.stability), k = Math.max(0, c.hp.core);
  return [...armor.map((p) => (isExtra(p) ? "S" : isSix(p) ? "six" : p.shape)), ...Array(Math.max(0, s - (six && s > 0 ? 1 : 0))).fill("S"), ...Array(Math.max(0, k - (six && s <= 0 ? 1 : 0))).fill("C")];
}

// Everything about one moment. t in seconds since the tap; bite = when this bite began to be aimed.
export const T = { wake: 0.12, stare: 0.62, lunge: 1.04, snap: 1.2, again: 1.3, snap2: 1.46, puzzled: 1.5, spin: 2.0, end: 2.95 };
export function pose(t, calm) {
  const wake = seg(t, T.wake, 0.5), spin = smooth(seg(t, T.spin, T.end));
  const lunge = t < T.lunge ? 0 : t < T.snap ? out(seg(t, T.lunge, T.snap)) : 1 - smooth(seg(t, T.puzzled, T.puzzled + 0.35));
  let open = lerp(0, 27, back(wake)) + (t > 0.5 && t < T.lunge ? Math.sin(t * 17) * 1.6 : 0);
  if (t >= T.lunge) open = t < T.snap - 0.05 ? lerp(27, 43, out(seg(t, T.lunge, T.snap - 0.06))) : lerp(43, 0, seg(t, T.snap - 0.05, T.snap));
  if (t >= T.snap) open = t < T.snap2 ? 24 * Math.sin(Math.PI * seg(t, T.again, T.snap2)) : 0;
  const gone = seg(t, T.spin + 0.05, T.spin + 0.42);
  const hit = Math.max(1 - seg(t, T.snap, T.snap + 0.16), t >= T.snap2 ? 0.6 * (1 - seg(t, T.snap2, T.snap2 + 0.14)) : 0) * (t >= T.snap ? 1 : 0);
  return {
    open: Math.max(0, open), yaw: spin * 360, lunge, hit: calm ? hit * 0.3 : hit,
    rear: (t < T.lunge ? smooth(seg(t, 0.3, 0.9)) : 1 - seg(t, T.lunge, T.lunge + 0.08)),
    squash: t < 0.3 ? Math.sin(Math.PI * seg(t, 0, 0.2)) * 0.13 : 0,
    teeth: Math.min(back(seg(t, 0.16, 0.44)), 1 - gone), eyes: Math.min(back(seg(t, 0.2, 0.5)), 1 - gone),
    tongue: t < T.lunge ? smooth(seg(t, 0.42, 0.62)) : 1 - seg(t, T.lunge, T.lunge + 0.1),
    blink: t > T.puzzled ? Math.sin(Math.PI * seg(t, 1.74, 1.88)) : Math.sin(Math.PI * seg(t, T.snap - 0.04, T.snap + 0.1)),
    puzzled: seg(t, T.puzzled, T.puzzled + 0.12), t,
  };
}

// Draws one moment. at = the tap, in the puck's space.
export function draw(g, M, P, at) {
  const th = (P.open * Math.PI) / 180, cs = Math.cos(th), sn = Math.sin(th), yaw = (P.yaw * Math.PI) / 180, cy = Math.cos(yaw), sy = Math.sin(yaw);
  const size = 1 + P.lunge * 0.24 + P.rear * 0.03, persp = 0.0011 * Math.max(P.lunge, P.rear * 0.5);
  // While it lunges, the middle of its mouth goes to the tap.
  const seam = 64 + 41 + 13 - 22 * (P.open / 43);
  const dx = (at.x - CX) * P.lunge * 0.8, dy = (at.y - seam) * P.lunge * (at.y < seam ? 0.55 : 0.72) - P.rear * 9;
  const flat = 1 - P.squash, wide = 1 + P.squash * 0.35;
  const project = (x, y, z) => {
    const X = x * cy - z * sy, Z = x * sy + z * cy, d = Z * C + y * K, s = size / (1 - d * persp);
    return [CX + dx + X * s * wide, CY + dy + 13 + (Z * K - (y - MID) * C * flat) * s];
  };
  const base = (x, y, z) => project(x, y, z);
  // The top half swings on a hinge at the back.
  const lid = (x, y, z) => { const v = y - MID, w = z + R; return project(x, MID + w * sn + v * cs, -R + w * cs - v * sn); };
  const poly = (pts, fill, stroke, w = 1) => {
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); }
  };
  const facing = (p) => { let a = 0; for (let i = 0; i < p.length; i += 1) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a > 0; };
  const ring = (part, y, r, from = 0, to = 360, r0 = 0) => {
    const n = Math.max(2, Math.ceil((to - from) / 5)), pts = [];
    for (let i = 0; i <= n; i += 1) { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; pts.push(part(Math.cos(a) * r, y, Math.sin(a) * r)); }
    if (to - from < 359.9) pts.push(part(Math.cos((from * Math.PI) / 180) * r0, y, r0));
    return pts;
  };
  // Shadow on the floor under it.
  g.fillStyle = "rgba(0,0,0,.55)"; g.beginPath(); g.ellipse(CX + dx * 0.4, CY + 34, 92, 24, 0, 0, TAU); g.fill();

  // One half's outer wall: color at the edge, dark where the marks sit; light from above.
  const wall = (part, rows) => {
    for (let i = 0; i < 120; i += 1) {
      const a0 = i * 3, a1 = a0 + 3, s = M.sliceAt(a0 + 1.5), r0 = (a0 * Math.PI) / 180, r1 = (a1 * Math.PI) / 180;
      const c0 = [Math.cos(r0) * R, Math.sin(r0) * R], c1 = [Math.cos(r1) * R, Math.sin(r1) * R];
      for (const [v0, v1, band] of rows) {
        const q = [part(c0[0], -v0 * H, c0[1]), part(c1[0], -v0 * H, c1[1]), part(c1[0], -v1 * H, c1[1]), part(c0[0], -v1 * H, c0[1])];
        if (facing(q)) continue;
        const side = Math.abs((q[0][0] + q[1][0]) / 2 - CX - dx) / (R * size), v = (v0 + v1) / 2;
        let col = band ? mix(s.wall, DARK, 0.62) : s.wall;
        col = v < 0.35 ? mix(col, WHITE, 0.22 * (1 - v / 0.35)) : mix(col, BLACK, (0.38 * (v - 0.35)) / 0.65);
        col = mix(col, BLACK, 0.5 * clamp((side - 0.45) / 0.55) ** 1.4);
        poly(q, css(col), css(col), 0.7);
      }
    }
  };
  const teeth = (up) => {
    const part = up ? lid : base, dir = up ? -1 : 1, m = clamp(P.teeth, 0, 1.15);
    for (const k of M.teeth) {
      if (k.up !== up) continue;
      const a = (k.a * Math.PI) / 180, facingUs = Math.sin(a + yaw);
      if (facingUs < 0.1 || (!up && m < 0.05)) continue;
      const [fill, edge] = TOOTH[k.type], L = 13 * k.len * k.size / 1.55, W = 4.7 * k.size, pts = [], n = 28;
      const at3 = (u, v) => part(Math.cos(a - u / R) * (R + 0.8), MID + v, Math.sin(a - u / R) * (R + 0.8));
      for (let i = 0; i < n; i += 1) {
        const f = (i / n) * TAU, cu = Math.cos(f), cv = Math.sin(f), r = 4.2 * k.size;
        // At rest: the mark itself. Awake: a fang, root in the gum, tip past the lip.
        let u = cu * r, v = cv * r;
        if (k.type === "shell") { const q = 3.8 * k.size / Math.max(Math.abs(cu), Math.abs(cv)); u = cu * q; v = cv * q; }
        if (k.type === "shield") { const s = Math.max(cv * -1, cv * 0.45 + Math.abs(cu) * 0.9) || 1, q = 2.7 * k.size / s; u = cu * q; v = cv * q; }
        const h = (1 - cv * dir) / 2; // 0 at the tip, 1 at the root
        const blunt = k.type === "shell" ? 0.55 : 0, taper = Math.max(blunt * (h > 0.02 ? 1 : 0.6), Math.sin(Math.min(1, h * 1.25) * Math.PI / 2) ** 0.9);
        const fu = Math.sign(cu) * W * taper * Math.min(1, Math.abs(cu) * 1.8 + 0.12 * h) + (1 - h) ** 2 * 1.6, fv = dir * lerp(L, -4.5, h);
        const e = m;
        if (!up || k.type === "C") { u = 0; v = -4 * dir; }
        pts.push(at3(lerp(u, fu, e), lerp(v, fv, e)));
      }
      const p0 = at3(0, -4 * dir), p1 = at3(0, L * dir), gr = g.createLinearGradient(p0[0], p0[1], p1[0], p1[1]), col = hex(fill);
      gr.addColorStop(0, css(mix(col, BLACK, 0.3 * m))); gr.addColorStop(0.35, css(col)); gr.addColorStop(1, css(mix(col, WHITE, 0.65 * clamp(m))));
      poly(pts.map(([x, y]) => [x + 0.9, y + 1.2]), "rgba(0,0,0,.5)");
      poly(pts, gr, edge, 0.9);
      if (k.type === "C") { // the mark stays on the tooth
        const s = 2.1 * k.size * (up ? lerp(1.55, 0.62, clamp(m)) : 0.62 * clamp(m)), o = -1.2 * m * dir;
        g.strokeStyle = up && m < 0.5 ? fill : "#7d1830"; g.lineWidth = up && m < 0.5 ? 3.4 : 1.5; g.lineCap = "round"; g.beginPath();
        for (const d of [1, -1]) { const A = at3(-s, o - s * d), B = at3(s, o + s * d); g.moveTo(...A); g.lineTo(...B); } g.stroke();
      }
    }
  };
  const flesh = (part, roof) => {
    const y = MID, pts = ring(part, y, R);
    const [mx, my] = part(0, y, 0), gr = g.createRadialGradient(mx, my, 4, mx, my, R * size);
    gr.addColorStop(0, "#1a0210"); gr.addColorStop(0.45, "#4b0a2a"); gr.addColorStop(0.82, "#a3274f"); gr.addColorStop(1, "#d9547a");
    poly(pts, gr, "#5a1030", 1);
    g.strokeStyle = roof ? "rgba(255,150,180,.26)" : "rgba(30,0,14,.4)"; g.lineWidth = 2;
    for (const r of [74, 60, 46]) { const p = ring(part, y, r, 20, 160).slice(0, -1); g.beginPath(); p.forEach(([x, q], i) => (i ? g.lineTo(x, q) : g.moveTo(x, q))); g.stroke(); }
    if (!roof) poly(ring(part, y, 30).map(([x, q]) => [x, q - 10]), "#090006");
  };
  const top = () => {
    for (const s of M.slices) {
      poly(ring(lid, 0, R, s.a, s.b), css(s.rim), null); poly(ring(lid, 0, R - 7, s.a, s.b), css(s.dark), null);
      if (s.fill) poly(ring(lid, 0, (R - 7) * s.fill, s.a, s.b), css(s.wall, 0.85), null);
    }
    const all = ring(lid, 0, R), [hx, hy] = lid(-28, 0, -48), gr = g.createRadialGradient(hx, hy, 2, hx, hy, R * 1.1);
    gr.addColorStop(0, "rgba(255,255,255,.2)"); gr.addColorStop(0.5, "rgba(255,255,255,.04)"); gr.addColorStop(1, "rgba(0,0,0,.16)"); poly(all, gr);
    if (M.many) for (const s of M.slices) { const a = (s.a * Math.PI) / 180, o = lid(0, 0, 0), e = lid(Math.cos(a) * R, 0, Math.sin(a) * R); g.strokeStyle = "#0b100e"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(...o); g.lineTo(...e); g.stroke(); }
    poly(ring(lid, 0, 16.5), "#0b100e", "#2fbf6f", 2);
  };
  // Two eyes push up out of the top, behind the front lip. They watch the tap, then whoever tapped.
  const eyes = () => {
    if (P.eyes <= 0.02) return;
    for (const [ex, ez, er, side] of [[-31, 52, 17, -1], [30, 50, 14, 1]]) {
      const r = er * P.eyes * size, [x, y0] = lid(ex, 0, ez), y = y0 - r * 0.72, s = M.sliceAt(90), skin = mix(s.wall, BLACK, 0.25);
      g.fillStyle = css(mix(s.wall, BLACK, 0.5)); g.beginPath(); g.ellipse(x, y0, r * 1.12, r * 0.55, 0, 0, TAU); g.fill();
      g.fillStyle = css(skin); g.beginPath(); g.arc(x, y, r * 1.14, 0, TAU); g.fill();
      const e = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r); e.addColorStop(0, "#fffef0"); e.addColorStop(0.7, "#f6e9a8"); e.addColorStop(1, "#c08a34");
      g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); g.fillStyle = e; g.fillRect(x - r, y - r, r * 2, r * 2);
      g.strokeStyle = "rgba(200,40,50,.55)"; g.lineWidth = 0.8;
      for (let i = 0; i < 6; i += 1) { const a = i * 1.05 + side; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a + 0.2) * r * 0.66, y + Math.sin(a + 0.2) * r * 0.66); g.stroke(); }
      let lx = at.x - x, ly = at.y - y; const l = Math.hypot(lx, ly) || 1, far = Math.min(1, l / 30) * r * 0.42 * (1 - P.puzzled); lx = (lx / l) * far; ly = (ly / l) * far;
      g.fillStyle = "#c2410c"; g.beginPath(); g.arc(x + lx, y + ly, r * 0.52, 0, TAU); g.fill();
      g.fillStyle = "#120304"; g.beginPath(); g.ellipse(x + lx, y + ly, r * lerp(0.13, 0.36, P.puzzled), r * lerp(0.48, 0.36, P.puzzled), 0, 0, TAU); g.fill();
      // The lid: a hard frown while it hunts, one raised when it finds it missed.
      const frown = 1 - P.puzzled, lift = P.puzzled * (side > 0 ? 0.5 : 0.1), cut = lerp(-0.42 - lift, 1.05, P.blink);
      g.fillStyle = css(skin); g.beginPath(); g.moveTo(x - r * 1.2, y - r * 1.3); g.lineTo(x + r * 1.2, y - r * 1.3);
      g.lineTo(x + r * 1.2, y + r * (cut + (side < 0 ? 0.42 : -0.42) * frown)); g.lineTo(x - r * 1.2, y + r * (cut + (side < 0 ? -0.42 : 0.42) * frown)); g.closePath(); g.fill();
      g.restore();
      g.strokeStyle = "rgba(4,10,8,.75)"; g.lineWidth = 1.1; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
      g.fillStyle = "rgba(255,255,255,.9)"; if (P.blink < 0.5) { g.beginPath(); g.arc(x + lx - r * 0.18, y + ly - r * 0.16, r * 0.11, 0, TAU); g.fill(); }
    }
  };
  // A long tongue that licks along the lower lip.
  const tongue = () => {
    if (P.tongue <= 0.02 || P.open < 6) return;
    const A = base(4, MID, -26), lick = Math.sin((P.t - 0.45) * 7.5), n = 22, L = [], Rr = [];
    const B = base(26 * lick, MID + 7, R + 2), E0 = base(52 * lick, MID - 19 * P.tongue, R + 5), B0 = [lerp(A[0], B[0], P.tongue), lerp(A[1], B[1] - 5, P.tongue)], E = [lerp(A[0], E0[0], P.tongue), lerp(A[1], E0[1], P.tongue)];
    const pt = (q) => [0, 1].map((i) => (1 - q) ** 2 * A[i] + 2 * q * (1 - q) * (2 * B0[i] - (A[i] + E[i]) / 2) + q * q * E[i]);
    for (let i = 0; i <= n; i += 1) { const q = i / n, p = pt(q), o = pt(Math.min(1, q + 0.02)), b = pt(Math.max(0, q - 0.02)), a = Math.atan2(o[1] - b[1], o[0] - b[0]) + Math.PI / 2, w = 11 * (1 - q * 0.35) * Math.sqrt(Math.max(0, 1 - ((q - 0.72) / 0.28) ** 2 * (q > 0.72 ? 1 : 0))); L.push([p[0] + Math.cos(a) * w, p[1] + Math.sin(a) * w]); Rr.unshift([p[0] - Math.cos(a) * w, p[1] - Math.sin(a) * w]); }
    const gr = g.createLinearGradient(A[0], A[1], E[0], E[1]); gr.addColorStop(0, "#5b1140"); gr.addColorStop(0.5, "#c0397b"); gr.addColorStop(1, "#ff8ab5");
    poly([...L, ...Rr], gr, "#5b1140", 1.2);
    g.strokeStyle = "rgba(91,17,64,.6)"; g.lineWidth = 1.6; g.beginPath(); for (let i = 1; i <= 17; i += 1) { const p = pt(i / n); i > 1 ? g.lineTo(...p) : g.moveTo(...p); } g.stroke();
  };
  const drool = () => {
    if (P.open < 12) return;
    const f = clamp((P.open - 12) / 10) * clamp((36 - P.open) / 7) * clamp(P.teeth); g.strokeStyle = `rgba(214,240,255,${0.5 * f})`; g.lineCap = "round";
    for (const [d, w, sag] of [[52, 1.5, 7], [113, 1.9, -6], [131, 1.1, 5]]) { const a = (d * Math.PI) / 180, p = lid(Math.cos(a) * R, MID - 9, Math.sin(a) * R), q = base(Math.cos(a) * R * 0.97, MID + 5, Math.sin(a) * R * 0.97); g.lineWidth = w * (1 - P.open / 90); g.beginPath(); g.moveTo(...p); g.quadraticCurveTo((p[0] + q[0]) / 2 + sag, (p[1] + q[1]) / 2, ...q); g.stroke(); }
  };

  const roofShows = facing(ring(lid, MID, R)) !== facing(ring(base, MID, R)); // the lid is far enough open to see under it
  const rowsTop = [[0, 0.1, 0], [0.1, 0.19, 0], [0.19, 0.34, 1], [0.34, 0.5, 1]], rowsLow = [[0.5, 0.66, 1], [0.66, 0.81, 1], [0.81, 0.9, 0], [0.9, 1, 0]];
  // Cheeks: the skin stretched between the jaws.
  if (P.open > 0.3) {
    const p = [...ring(lid, MID, R - 1), ...ring(base, MID, R - 1)].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (q[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (q[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(q); } return h.slice(0, -1); };
    const hull = [...half(p), ...half(p.reverse())], xs = hull.map((q) => q[0]), gr = g.createLinearGradient(Math.min(...xs), 0, Math.max(...xs), 0);
    gr.addColorStop(0, "#8d2147"); gr.addColorStop(0.16, "#3c0822"); gr.addColorStop(0.5, "#14010b"); gr.addColorStop(0.84, "#3c0822"); gr.addColorStop(1, "#8d2147");
    poly(hull, gr, "#5a1030", 1);
  }
  if (P.open > 0.3) flesh(base, false);
  if (roofShows) { eyes(); flesh(lid, true); }
  wall(base, rowsLow); wall(lid, rowsTop);
  if (!roofShows) top();
  if (P.open > 0.3) { // gums, where the teeth sit
    for (const [part, up] of [[lid, 1], [base, 0]]) { const p = ring(part, MID, R, 14, 166).slice(0, -1); g.strokeStyle = up ? "#e0668a" : "#c94a72"; g.lineWidth = 3.4 * clamp(P.open / 14); g.lineCap = "round"; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  }
  if (!roofShows) eyes();
  teeth(false); tongue(); teeth(true); drool();
  // The snap: lines burst from the corners of the mouth.
  if (P.hit > 0.05) {
    const q = 1 - P.hit; g.strokeStyle = `rgba(255,255,255,${P.hit * 0.9})`; g.lineWidth = 2.4; g.lineCap = "round";
    const m = base(0, MID, R);
    for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU + 0.2, r0 = 60 + 40 * q, r1 = r0 + 16 * P.hit; g.beginPath(); g.moveTo(m[0] + Math.cos(a) * r0 * 1.7, m[1] - 12 + Math.sin(a) * r0 * 0.8); g.lineTo(m[0] + Math.cos(a) * r1 * 1.7, m[1] - 12 + Math.sin(a) * r1 * 0.8); g.stroke(); }
  }
  return { dx, dy, size };
}

// ---- Its sounds, made here ----
function voice({ ctx, out }) {
  const env = (node, t, peak, len) => { const v = ctx.createGain(); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(peak, t + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, t + len); node.connect(v).connect(out); };
  const tone = (type, f0, f1, len, peak, wait = 0) => { const t = ctx.currentTime + wait, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); env(o, t, peak, len); o.start(t); o.stop(t + len + 0.05); };
  const noise = (freq, q, len, peak, to = freq) => { const t = ctx.currentTime, b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = b; f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len); s.connect(f); env(f, t, peak, len); s.start(t); };
  const growl = () => { const t = ctx.currentTime, o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = "sawtooth"; o.frequency.setValueAtTime(58, t); o.frequency.linearRampToValueAtTime(92, t + 0.8); l.frequency.value = 27; lg.gain.value = 26; l.connect(lg).connect(o.frequency); f.type = "lowpass"; f.frequency.value = 520; o.connect(f); env(f, t, 0.3, 0.95); o.start(t); l.start(t); o.stop(t + 1); l.stop(t + 1); };
  const snap = (v = 1) => { noise(2600, 1.2, 0.05, 0.6 * v); tone("sine", 150, 45, 0.16, 0.5 * v); tone("square", 900, 300, 0.03, 0.12 * v); };
  return [[T.wake, () => { tone("sine", 220, 640, 0.14, 0.18); tone("sine", 280, 760, 0.12, 0.14, 0.08); growl(); }], [T.lunge, () => noise(500, 0.8, 0.16, 0.3, 1600)], [T.snap, () => snap()], [T.snap2, () => snap(0.6)], [1.76, () => tone("triangle", 420, 330, 0.12, 0.12)], [T.spin, () => noise(350, 1.4, 0.9, 0.3, 1500)], [T.end - 0.02, () => tone("sine", 660, 880, 0.12, 0.12)]];
}

let on = false;
export const mimicOn = () => on;
export async function mimicPuck({ svg, at, now, ring, calm = false, audio = null, drop = () => false }) {
  if (on || !svg) return "gone";
  on = true;
  const seen = now(), M = model(seen.units, seen.rotation, seen.sizes), cues = audio ? voice(audio) : [], canvas = document.createElement("canvas"), g = canvas.getContext("2d");
  canvas.className = "mm-layer";
  Object.assign(canvas.style, { position: "fixed", left: 0, top: 0, width: "100vw", height: "100vh", zIndex: 29, pointerEvents: "none" });
  // The puck on the screen: where its space starts and how big it is drawn.
  const box = () => { const r = svg.getBoundingClientRect(), k = r.width / 200; return { x: r.left, y: r.top + 36 * k, k }; };
  const local = (p) => { const b = box(); return { x: (p.x - b.x) / b.k, y: (p.y - b.y) / b.k }; };
  let t0 = performance.now(), tap = local(at), bites = 1, cue = 0, frame = 0, watch = 0;
  const again = (ev) => {
    if (!ev.target.closest?.("#ring")) return;
    ev.stopPropagation(); ev.preventDefault();
    const t = (performance.now() - t0) / 1000;
    if (t <= T.snap2 || t >= T.spin || bites >= MAX_BITES) return;
    bites += 1; tap = local({ x: ev.clientX, y: ev.clientY }); t0 = performance.now() - (T.lunge - 0.12) * 1000; cue = 1;
  };
  window.addEventListener("click", again, true);
  document.body.append(canvas);
  ring.held = true; ring.extra = 0; ring.pinnedId = ring.hoverId = null;
  try {
    return await new Promise((done, fail) => {
      const step = () => {
        const t = (performance.now() - t0) / 1000;
        if (drop() || !svg.isConnected) { done("gone"); return; }
        if (t >= T.end) { done("over"); return; }
        while (cue < cues.length && t >= cues[cue][0]) { try { cues[cue][1](); } catch { /* no sound, then */ } cue += 1; }
        const P = pose(t, calm), k = Math.min(2, window.devicePixelRatio || 1), W = Math.round(innerWidth * k), H2 = Math.round(innerHeight * k);
        if (canvas.width !== W || canvas.height !== H2) { canvas.width = W; canvas.height = H2; }
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H2);
        // The second half of the turn is the real puck, with whatever it shows by now.
        const real = P.yaw >= 180; ring.extra = real ? P.yaw : 0; svg.style.opacity = real ? "" : "0";
        if (!real) { const b = box(); g.setTransform(b.k * k, 0, 0, b.k * k, b.x * k, b.y * k); draw(g, M, P, tap); }
      };
      const loop = () => { try { step(); } catch (e) { fail(e); return; } frame = requestAnimationFrame(loop); };
      loop();
      watch = setInterval(() => { if (drop() || (performance.now() - t0) / 1000 > T.end + 0.5) done("gone"); }, 200); // (a page that isn't drawn)
    });
  } finally {
    cancelAnimationFrame(frame); clearInterval(watch); window.removeEventListener("click", again, true);
    canvas.remove(); svg.style.opacity = ""; ring.held = false; ring.extra = 0; on = false;
  }
}
