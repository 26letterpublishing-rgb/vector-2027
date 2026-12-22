// 096 (hallucinations #88 and #89; Jason, 2026-12-22; approved on 096-preview.html), in two parts. Part 1: "a player sees 096 as
// thier profile pic. Its crying quietly in their tab. When they view it, it screams and runs away. The text 096 is coming...
// shows up." Part 2, the next session: "The game tells you to run from 096. You hear it running around the maze. There is no
// escape." Everything is drawn and played by this file. Rules, leaderboard, Karma: engine/maze096.js.
import { N, RULES, idx, newRun, sees, footDistance, step, leaderboard } from "../engine/maze096.js";

const CSS = `.h9-layer{position:fixed;inset:0;z-index:9850;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;font-family:ui-monospace,Menlo,Consolas,monospace}
.h9-layer canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.h9-through{pointer-events:none}
.h9-through p{position:absolute;left:0;right:0;top:56%;margin:0;padding:26px 8px;background:linear-gradient(rgba(1,5,3,0),rgba(1,5,3,.92) 35%,rgba(1,5,3,.92) 65%,rgba(1,5,3,0));text-align:center;font-weight:800;font-size:min(30px,7.6vw);color:#f2f6ee;text-shadow:0 0 14px #000,0 0 4px #000,2px 0 0 rgba(74,222,128,.6),-2px 0 0 rgba(255,79,168,.5)}
.h9-stick{position:absolute;width:118px;height:118px;margin:-59px 0 0 -59px;border-radius:50%;border:2px solid rgba(182,245,207,.3);opacity:0;pointer-events:none}
.h9-stick.on{opacity:1}
.h9-stick i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border-radius:50%;background:rgba(182,245,207,.32)}
.h9-fire{position:absolute;right:calc(18px + env(safe-area-inset-right));bottom:calc(30px + env(safe-area-inset-bottom));width:96px;height:96px;border-radius:50%;border:2px solid rgba(182,245,207,.6);background:rgba(6,20,12,.55);color:#e6f7ec;display:none;place-items:center;font-weight:800;font-size:14px;letter-spacing:.06em;pointer-events:none}
.h9-layer.armed .h9-fire{display:grid}
.np-sil:has(.h9-pic){position:relative;overflow:hidden}
.h9-pic{position:absolute;inset:0;width:100%;height:100%;z-index:5}`;
function addStyle() { if (document.getElementById("h9Style")) return; const st = document.createElement("style"); st.id = "h9Style"; st.textContent = CSS; document.head.append(st); }

// ---- Pictures, all drawn here ----
const COL = { mint: "#b6f5cf", green: "#4ade80", gold: "#ffd95a", pale: "#cfd3cb", magenta: "#ff4fa8" };
const MONO = "ui-monospace,Menlo,Consolas,monospace";
const sheet = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }); draw(x, w, h); return c; };
const pixels = (c) => new Uint32Array(c.getContext("2d").getImageData(0, 0, c.width, c.height).data.buffer);
// The Network's eye. The freeze icon is this in a hexagon ("Use a network themed parody", Jason).
const EYE = [".LLLLL.", "LLGGGLL", "LGG#GGL", "LLGGGLL", ".LLLLL."];
function eye(x, cx, cy, u, { l = "#b6ffd0", g = "#4ade80", p = "#010a05" } = {}) { EYE.forEach((row, j) => [...row].forEach((k, i) => { if (k !== ".") { x.fillStyle = k === "L" ? l : k === "G" ? g : p; x.fillRect(Math.round(cx + (i - 3.5) * u), Math.round(cy + (j - 2.5) * u), Math.ceil(u), Math.ceil(u)); } })); }
const badge = () => sheet(64, 64, (x) => { x.strokeStyle = "#4ade80"; x.lineWidth = 4; x.fillStyle = "#04180d"; x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(32 + Math.cos(i * Math.PI / 3) * 29, 32 + Math.sin(i * Math.PI / 3) * 29); x.closePath(); x.fill(); x.stroke(); eye(x, 32, 32, 6); });
const coin = () => sheet(48, 48, (x) => { x.fillStyle = "#e09a16"; x.beginPath(); x.arc(24, 24, 20, 0, 7); x.fill(); x.fillStyle = "#ffd95a"; x.beginPath(); x.arc(24, 24, 16, 0, 7); x.fill(); x.fillStyle = "#6b3f00"; x.font = `800 24px ${MONO}`; x.textAlign = "center"; x.fillText("K", 24, 32); });
const pistol = () => sheet(48, 48, (x) => { x.fillStyle = "#8d968f"; x.fillRect(6, 16, 36, 9); x.fillStyle = "#5d655f"; x.fillRect(6, 23, 36, 3); x.fillRect(29, 26, 10, 14); x.fillStyle = "#2f3531"; x.fillRect(31, 28, 6, 10); x.strokeStyle = "#5d655f"; x.lineWidth = 2; x.strokeRect(21, 26, 8, 7); });

// 096, head on. p: where in its stride (radians). Far too tall, arms far too long. A face it doesn't want you to see: static.
function limb(x, pts, w0, w1, c) { x.strokeStyle = c; x.lineCap = "round"; for (let i = 1; i < pts.length; i++) { x.lineWidth = w0 + ((w1 - w0) * (i - 1)) / Math.max(1, pts.length - 2); x.beginPath(); x.moveTo(...pts[i - 1]); x.lineTo(...pts[i]); x.stroke(); } }
function hand(x, hx, hy, a, len, c) { for (let i = -2; i <= 2; i++) { const q = a + i * 0.27; limb(x, [[hx, hy], [hx + Math.cos(q) * len * 0.55, hy + Math.sin(q) * len * 0.55], [hx + Math.cos(q + i * 0.08) * len, hy + Math.sin(q + i * 0.08) * len]], 1.7, 1, c); } }
function mask(x, cx, cy, w, h, rng = Math.random) { for (let j = 0; j < h; j += 3) for (let i = 0; i < w; i += 3) { const v = rng(); x.fillStyle = v < 0.45 ? "#0a120d" : v < 0.7 ? "#5f6b62" : v < 0.92 ? "#aeb8ae" : "#4ade80"; x.fillRect(Math.round(cx - w / 2 + i), Math.round(cy - h / 2 + j), 3, 3); } }
function figure(x, p, back = false) { // back: running away
  const s = Math.sin(p), sway = Math.cos(p) * 3, C = "#c6cbc2", D = "#8f968d";
  const hip = [60 + sway * 0.5, 104 - Math.abs(s) * 3], neck = [60 - sway, 48 - Math.abs(s) * 3];
  for (const k of [-1, 1]) { // legs: one comes up as the other goes down
    const up = Math.max(0, k * s), knee = [hip[0] + k * (9 + up * 5), hip[1] + 34 - up * 15], foot = [knee[0] - k * (1 + up * 4), knee[1] + 40 - up * 20];
    limb(x, [[hip[0] + k * 5, hip[1]], knee, foot], 8 + up, 5, up > 0.1 ? C : D); limb(x, [foot, [foot[0] + k * 5, foot[1] + 2]], 5, 4, up > 0.1 ? C : D);
  }
  // body: thin, ribs showing
  const g = x.createLinearGradient(38, 0, 82, 0); g.addColorStop(0, "#777e75"); g.addColorStop(0.45, "#d2d7ce"); g.addColorStop(1, "#6d746b"); x.fillStyle = g;
  x.beginPath(); x.moveTo(neck[0] - 17, neck[1] + 3); x.quadraticCurveTo(neck[0], neck[1] - 7, neck[0] + 17, neck[1] + 3); x.quadraticCurveTo(hip[0] + 13, 80, hip[0] + 8, hip[1] + 4); x.lineTo(hip[0] - 8, hip[1] + 4); x.quadraticCurveTo(hip[0] - 13, 80, neck[0] - 17, neck[1] + 3); x.fill();
  x.strokeStyle = "rgba(40,48,42,.55)"; x.lineWidth = 1.3; if (back) for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(57, 53 + i * 5.5); x.lineTo(63, 53 + i * 5.5); x.stroke(); } else for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { x.beginPath(); x.moveTo(60 + k * 2, 58 + i * 6); x.quadraticCurveTo(60 + k * 9, 57 + i * 6, 60 + k * (13 - i), 62 + i * 6); x.stroke(); }
  for (const k of [-1, 1]) { // arms: reaching, one after the other
    const r = (k * -s + 1) / 2, sh = [neck[0] + k * 16, neck[1] + 5], el = [sh[0] + k * (24 + r * 3), sh[1] - 4 - r * 17], ha = [el[0] - k * (3 + r * 9), el[1] + 44 - r * 8];
    limb(x, [sh, el, ha], 5.5, 4, r > 0.5 ? C : D); hand(x, ha[0], ha[1], Math.PI / 2 + k * 0.35, 15 + r * 7, r > 0.5 ? C : D);
  }
  const hx = neck[0] + sway * 0.6, hy = neck[1] - 11; limb(x, [neck, [hx, hy + 8]], 7, 7, D);
  x.fillStyle = C; x.beginPath(); x.ellipse(hx, hy, 11.5, 18, sway * 0.07, 0, 7); x.fill(); if (!back) mask(x, hx + 0.5, hy + 3, 18, 18);
}
// Sitting on the floor of the maze with its back bent, before it wakes.
function crouched(x, p) {
  const b = Math.sin(p) * 1.5, C = "#c6cbc2", D = "#8f968d";
  limb(x, [[52, 172], [34, 138 + b], [30, 178]], 8, 6, D); limb(x, [[68, 172], [86, 138 + b], [90, 178]], 8, 6, D);
  x.fillStyle = C; x.beginPath(); x.ellipse(60, 146 + b, 20, 30, 0, 0, 7); x.fill(); x.strokeStyle = "rgba(40,48,42,.5)"; x.lineWidth = 2; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(55, 126 + i * 8 + b); x.lineTo(65, 126 + i * 8 + b); x.stroke(); }
  x.fillStyle = "#b5bab1"; x.beginPath(); x.ellipse(60, 122 + b, 13, 15, 0, 0, 7); x.fill();
  for (const k of [-1, 1]) { limb(x, [[60 + k * 18, 132 + b], [60 + k * 30, 150 + b], [60 + k * 9, 124 + b]], 5, 4, k < 0 ? C : D); hand(x, 60 + k * 9, 126 + b, -Math.PI / 2 - k * 0.5, 15, C); }
}
// The profile picture: head bowed into its hands. down 0 (hidden) to 1 (hands gone).
export function weeping(x, w, h, t, down = 0) {
  const u = w / 88, sob = Math.max(0, Math.sin(t * 7.5)) * 1.6 * (Math.sin(t * 1.3) > -0.4 ? 1 : 0.2), C = "#c9cec5", D = "#868d84"; x.save(); x.scale(u, u);
  x.fillStyle = "#030805"; x.fillRect(0, 0, 88, h / u); const g = x.createRadialGradient(44, 40, 4, 44, 46, 62); g.addColorStop(0, "#1d3527"); g.addColorStop(1, "#030805"); x.fillStyle = g; x.fillRect(0, 0, 88, h / u);
  x.fillStyle = D; x.beginPath(); x.moveTo(6, 100); x.quadraticCurveTo(10, 66 - sob, 32, 61 - sob); x.lineTo(56, 61 - sob); x.quadraticCurveTo(78, 66 - sob, 82, 100); x.fill();
  x.strokeStyle = "rgba(30,38,32,.5)"; x.lineWidth = 1.4; for (const k of [-1, 1]) { x.beginPath(); x.moveTo(44 + k * 3, 74 - sob); x.quadraticCurveTo(44 + k * 16, 66 - sob, 44 + k * 27, 70 - sob); x.stroke(); }
  limb(x, [[44, 66 - sob], [44, 54]], 13, 13, "#7b8279");
  const hy = 38 + sob * 0.8 + (1 - down) * 4; x.fillStyle = C; x.beginPath(); x.ellipse(44, hy, 17, 24, 0, 0, 7); x.fill(); mask(x, 44, hy + 5, 27, 27);
  const drop = down * 70; for (const k of [-1, 1]) { limb(x, [[44 + k * 33, 100 + drop], [44 + k * 25, 72 + drop], [44 + k * 12, 53 + sob + drop]], 7, 6, k < 0 ? C : D); for (let i = 0; i < 4; i++) limb(x, [[44 + k * (13 - i * 1.6), 54 + sob + drop], [44 + k * (15 - i * 4), 38 + sob + drop - i], [44 + k * (12 - i * 3.4), 21 + sob + drop + i * 1.5]], 3.4, 2.6, i % 2 ? C : "#aab0a6"); }
  x.fillStyle = "rgba(0,0,0,.22)"; for (let y = 0; y < h / u; y += 3) x.fillRect(0, y, 88, 1); x.restore();
}
// The face, at last. open: the jaw, 0 to 1.
let grain = null;
function face(x, cx, cy, S, open, t) {
  const j = open * 0.95, Q = Math.PI * 2; x.save(); x.translate(cx, cy); x.rotate(-0.06); x.scale(S * 0.86, S);
  const outline = () => { x.beginPath(); x.moveTo(0.02, -1.4); x.bezierCurveTo(0.7, -1.44, 0.96, -0.95, 0.86, -0.38); x.bezierCurveTo(0.8, -0.06, 0.74, 0.3 + j * 0.5, 0.55, 0.78 + j * 0.85); x.bezierCurveTo(0.42, 1.12 + j, 0.2, 1.22 + j, 0, 1.22 + j); x.bezierCurveTo(-0.24, 1.22 + j, -0.46, 1.08 + j, -0.58, 0.74 + j * 0.85); x.bezierCurveTo(-0.76, 0.28 + j * 0.5, -0.8, -0.04, -0.88, -0.36); x.bezierCurveTo(-0.98, -0.98, -0.66, -1.42, 0.02, -1.4); };
  outline(); x.save(); x.clip();
  const skin = x.createLinearGradient(0, -1.4, 0, 1.2 + j); skin.addColorStop(0, "#8d958b"); skin.addColorStop(0.3, "#dfe2d6"); skin.addColorStop(0.62, "#a9afa3"); skin.addColorStop(1, "#40473f"); x.fillStyle = skin; x.fillRect(-1.2, -1.6, 2.4, 4.4);
  const dark = (px, py, rx, ry, a, c = "8,12,8") => { x.save(); x.translate(px, py); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(0.55, `rgba(${c},${a * 0.62})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); };
  for (const k of [-1, 1]) { dark(k * 1.02, 0, 0.5, 2, 0.92); dark(k * 0.62, 0.42 + j * 0.35, 0.34, 0.75, 0.8); dark(k * 0.8, -0.85, 0.3, 0.5, 0.55); } // the light only finds the middle of it
  dark(0, 1.35 + j, 0.9, 0.5, 0.9); dark(0.25, -1.0, 0.5, 0.16, 0.3); dark(-0.2, -0.78, 0.5, 0.09, 0.3);
  // skin pulled down by the jaw
  x.lineCap = "round"; for (const k of [-1, 1]) for (let i = 0; i < 7; i++) { x.strokeStyle = `rgba(18,24,18,${0.13 + (i % 3) * 0.08})`; x.lineWidth = 0.012 + (i % 2) * 0.014; x.beginPath(); x.moveTo(k * (0.17 + i * 0.075), -0.08 + ((i * 7) % 5) * 0.03); x.bezierCurveTo(k * (0.3 + i * 0.06), 0.2, k * (0.44 + i * 0.045), 0.35 + j * 0.3, k * (0.47 + i * 0.03), 0.6 + j * (0.5 + i * 0.04)); x.stroke(); }
  // veins
  x.strokeStyle = "rgba(52,70,60,.5)"; x.lineWidth = 0.014; for (const [vx, vy, d] of [[0.42, -1.2, 1], [-0.5, -1.12, -1], [0.62, -0.98, 1]]) { x.beginPath(); x.moveTo(vx, vy); x.lineTo(vx + 0.05 * d, vy + 0.13); x.lineTo(vx - 0.02 * d, vy + 0.24); x.lineTo(vx + 0.08 * d, vy + 0.38); x.moveTo(vx + 0.05 * d, vy + 0.13); x.lineTo(vx + 0.16 * d, vy + 0.2); x.stroke(); }
  grain ||= sheet(160, 160, (g) => { for (let i = 0; i < 5200; i++) { const v = Math.random(); g.fillStyle = `rgba(${v < 0.6 ? "0,0,0" : "235,240,228"},${(Math.random() * 0.3).toFixed(2)})`; g.fillRect(Math.random() * 160, Math.random() * 160, 1 + Math.random() * 2, 1 + Math.random() * 2); } });
  x.globalAlpha = 0.75; x.drawImage(grain, -1.05, -1.5, 2.1, 2.9 + j); x.globalAlpha = 1;
  // eyes: wide pits, not quite level, wet, with a point of white that shakes
  for (const k of [-1, 1]) { const ex = k * 0.39, ey = k < 0 ? -0.46 : -0.4, sz = k < 0 ? 1 : 0.88; dark(ex, ey, 0.46 * sz, 0.5 * sz, 1, "0,0,0"); x.fillStyle = "#000"; x.beginPath(); x.ellipse(ex, ey, 0.235 * sz, (0.24 + open * 0.05) * sz, 0, 0, Q); x.fill(); x.fillStyle = "#dfe6dc"; x.beginPath(); x.arc(ex + Math.sin(t * 57 + k) * 0.022, ey + Math.cos(t * 49) * 0.022, 0.026, 0, Q); x.fill(); x.strokeStyle = "rgba(0,0,0,.7)"; x.lineWidth = 0.035; x.beginPath(); x.moveTo(ex - k * 0.03, ey + 0.2); x.bezierCurveTo(ex + k * 0.03, 0.05, ex + k * 0.06, 0.3, ex + k * 0.02, 0.5 + j * 0.3); x.stroke(); }
  dark(0, 0.06, 0.2, 0.2, 0.75); x.fillStyle = "#020402"; for (const k of [-1, 1]) { x.beginPath(); x.ellipse(k * 0.06, 0.06, 0.028, 0.075, k * 0.25, 0, Q); x.fill(); }
  // the mouth, far too long
  const top = 0.27, bot = 0.6 + j * 1.06, mw = 0.31 + open * 0.07, lips = () => { x.beginPath(); x.moveTo(-mw, top + 0.16); x.bezierCurveTo(-mw * 0.7, top - 0.06, mw * 0.6, top - 0.08, mw, top + 0.13); x.bezierCurveTo(mw * 1.22, top + (bot - top) * 0.55, mw * 0.92, bot + 0.05, 0.02, bot + 0.07); x.bezierCurveTo(-mw * 0.95, bot + 0.06, -mw * 1.2, top + (bot - top) * 0.5, -mw, top + 0.16); };
  dark(0, (top + bot) / 2, mw * 1.75, (bot - top) * 0.78, 0.95, "2,3,2"); lips(); x.fillStyle = "#010201"; x.fill(); x.save(); lips(); x.clip();
  for (const [row, y0] of [[0, top], [1, bot]]) { dark(0, y0 + (row ? 0.05 : 0.03), mw * 1.2, 0.17, 0.9, "74,58,54"); for (let i = -4; i <= 4; i++) { const q = i / 4.4, h = 0.085 + ((i * i * 5 + row * 3) % 4) * 0.014, w = 0.031 + ((i + 9) % 3) * 0.004, y = row ? bot + 0.05 - q * q * 0.17 : top + 0.005 + q * q * 0.12, g = x.createLinearGradient(0, y, 0, y + (row ? -h : h)); g.addColorStop(0, "#5a5341"); g.addColorStop(1, "#c4c0a4"); x.fillStyle = g; x.beginPath(); x.roundRect(q * mw - w + Math.sin(i * 7 + row) * 0.006, row ? y - h : y, w * 1.8, h, 0.018); x.fill(); } }
  x.strokeStyle = "rgba(190,200,185,.3)"; x.lineWidth = 0.008; for (const q of [-0.55, -0.1, 0.42]) { x.beginPath(); x.moveTo(q * mw, top + 0.08); x.quadraticCurveTo(q * mw * 1.3 + Math.sin(t * 20 + q * 9) * 0.02, (top + bot) / 2, q * mw * 0.8, bot - 0.05); x.stroke(); }
  x.restore();
  x.restore(); x.restore();
}
// Walls, 128 across. Damp concrete with the Network's wiring in it, its eye, and what others have scratched there.
const SCRATCH = ["DON'T LOOK", "NO WAY OUT", "IT HEARS YOU", "WHY DID YOU LOOK", "RUN", "096", "IT'S CRYING AGAIN", "GUNS DON'T WORK", "BEHIND YOU"];
function walls(name) {
  const base = (x) => { x.fillStyle = "#4b584f"; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 1500; i++) { const v = Math.random(); x.fillStyle = `rgba(${v < 0.5 ? "10,18,13" : "120,140,126"},${(Math.random() * 0.17).toFixed(2)})`; x.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 5, 1 + Math.random() * 3); }
    x.fillStyle = "rgba(8,14,10,.8)"; x.fillRect(0, 63, 128, 2); x.fillRect(0, 0, 128, 2); x.fillRect(0, 126, 128, 2); x.fillRect(0, 0, 1, 128); x.fillRect(127, 0, 1, 128);
    for (let i = 0; i < 5; i++) { const g = x.createLinearGradient(0, 0, 0, 70); g.addColorStop(0, "rgba(6,12,8,.55)"); g.addColorStop(1, "rgba(6,12,8,0)"); x.fillStyle = g; x.fillRect(Math.random() * 122, 2, 2 + Math.random() * 9, 30 + Math.random() * 60); } };
  const wires = (x) => { base(x); x.strokeStyle = "#2f9e5b"; x.lineWidth = 2; for (let i = 0; i < 5; i++) { const y = 12 + i * 11, k = 24 + i * 13; x.beginPath(); x.moveTo(0, y); x.lineTo(k, y); x.lineTo(k + 14, y + 14); x.lineTo(128, y + 14); x.stroke(); x.fillStyle = "#6ff0a0"; x.fillRect(k - 2, y - 2, 5, 5); } };
  const watched = (x) => { base(x); x.fillStyle = "#03150b"; x.fillRect(24, 22, 80, 64); x.strokeStyle = "#2f9e5b"; x.lineWidth = 2; x.strokeRect(24, 22, 80, 64); eye(x, 64, 48, 8); x.fillStyle = "#4ade80"; x.font = `700 10px ${MONO}`; x.textAlign = "center"; x.fillText("WE SEE YOU", 64, 80); };
  const words = (say) => (x) => { base(x); x.fillStyle = "#e6ebe0"; x.textAlign = "center"; x.font = `italic 800 ${say.length < 5 ? 40 : 25}px ${MONO}`; const rows = []; for (const w of say.split(" ")) { if (rows.length && (rows.at(-1) + " " + w).length < 8) rows[rows.length - 1] += " " + w; else rows.push(w); } rows.forEach((r, i) => { const y = 62 + (i - (rows.length - 1) / 2) * 27; for (let k = 0; k < 3; k++) { x.globalAlpha = 0.5; x.fillText(r, 64 + (Math.random() - 0.5) * 3, y + (Math.random() - 0.5) * 3, 118); } }); x.globalAlpha = 1; };
  return [base, base, wires, watched, ...[...SCRATCH, ...(name ? [name.toUpperCase()] : [])].map(words)].map((d) => pixels(sheet(128, 128, d)));
}
const ground = () => pixels(sheet(64, 64, (x) => { x.fillStyle = "#39433c"; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${Math.random() < 0.6 ? "5,10,7" : "110,128,115"},${(Math.random() * 0.2).toFixed(2)})`; x.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 3, 1 + Math.random() * 3); } x.fillStyle = "rgba(4,8,5,.8)"; x.fillRect(0, 0, 64, 1); x.fillRect(0, 0, 1, 64); }));

// ---- Sounds, made in code ----
function noises({ ctx, out: to }) {
  const out = ctx.createGain(); out.gain.value = 0.9; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.15; const head = ctx.createGain(); head.gain.value = 0.82; out.connect(lim).connect(head).connect(to);
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const R = Math.random, now = () => ctx.currentTime;
  const gain = (v, dest) => { const g = ctx.createGain(); g.gain.value = v; g.connect(dest); return g; };
  const puff = (dest, at, len, { f = 1000, q = 1, vol = 0.2, type = "bandpass", rise = 0.004 } = {}) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = hiss; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(0.0001, at); v.gain.linearRampToValueAtTime(vol, at + rise); v.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(b).connect(v).connect(dest); s.start(at, R() * 1.5); s.stop(at + len + 0.02); };
  const tone = (dest, at, f, len, { type = "sine", vol = 0.2, to: f2 = f } = {}) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), at + len); v.gain.setValueAtTime(vol, at); v.gain.exponentialRampToValueAtTime(0.0001, at + len); o.connect(v).connect(dest); o.start(at); o.stop(at + len + 0.02); };
  // A voice: a buzzing throat through three mouth shapes. pitch: [[seconds, Hz]...]
  const crush = (k) => { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const v = i / 512 - 1; c[i] = Math.tanh(v * k); } return c; };
  function voice(dest, at, len, pitch, { vol = 0.2, mouth = [650, 1150, 2700], q = 6, rough = 0, drive = 1, parts = [1], rise = 0.03, wob = 5, wobBy = 6, air = 0.1 } = {}) {
    const env = ctx.createGain(), sh = ctx.createWaveShaper(); sh.curve = crush(drive); env.gain.setValueAtTime(0.0001, at); env.gain.linearRampToValueAtTime(vol, at + rise); env.gain.setValueAtTime(vol, at + len * 0.7); env.gain.exponentialRampToValueAtTime(0.0001, at + len); sh.connect(env).connect(dest);
    const bank = mouth.map((f, i) => { const b = ctx.createBiquadFilter(); b.type = "bandpass"; b.frequency.value = f; b.Q.value = q; const g = gain([1, 0.8, 0.45][i] ?? 0.3, sh); b.connect(g); return b; });
    const lfo = ctx.createOscillator(), lg = gain(wobBy, ctx.createGain()); lfo.frequency.value = wob; lfo.connect(lg); lfo.start(at); lfo.stop(at + len);
    const src = ctx.createGain(); bank.forEach((b) => src.connect(b));
    if (rough) { const m = ctx.createOscillator(), d = gain(0.5, src.gain); m.type = "square"; m.frequency.setValueAtTime(rough, at); m.frequency.linearRampToValueAtTime(rough * 1.6, at + len); m.connect(d); m.start(at); m.stop(at + len); }
    for (const p of parts) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(pitch[0][1] * p, at); for (const [t, f] of pitch) o.frequency.linearRampToValueAtTime(f * p, at + Math.max(0.001, t * len)); lg.disconnect(); lg.connect(o.frequency); o.connect(gain(0.9 / parts.length, src)); o.start(at); o.stop(at + len + 0.02); }
    if (air) puff(env, at, len, { f: mouth[1] * 1.7, q: 0.8, vol: air, rise });
  }
  // One bout of crying: a shaky breath in, then sobs that sink.
  function sob(dest, at) {
    let t = at; const hi = 330 + R() * 70; puff(dest, t, 0.35, { f: 2600, q: 2, vol: 0.07, rise: 0.25 }); t += 0.42;
    const n = 3 + Math.floor(R() * 4);
    for (let i = 0; i < n; i++) { const len = 0.16 + R() * 0.12, f = hi * (1 - i * 0.045); voice(dest, t, len, [[0, f * 0.92], [0.25, f * 1.08], [1, f * 0.74]], { vol: 0.3, mouth: [520, 1050, 2500], q: 5, wob: 7, wobBy: 9, rise: 0.02, air: 0.05 }); t += len + 0.05 + R() * 0.07; }
    if (R() < 0.6) { const len = 0.8 + R() * 0.6; voice(dest, t + 0.05, len, [[0, hi], [0.3, hi * 1.12], [1, hi * 0.62]], { vol: 0.26, mouth: [480, 980, 2400], q: 5, wob: 6, wobBy: 14, rise: 0.12, air: 0.06 }); t += len; }
    return t + 0.35 + R() * 0.8 - at;
  }
  // The scream. big: right in your face.
  function scream(dest, at, len = 1.8, big = 1) {
    voice(dest, at, len, [[0, 520], [0.07, 1180], [0.35, 1320], [0.7, 1150], [1, 480]], { vol: 0.5 * big, mouth: [1150, 1900, 3300], q: 2.4, rough: 73, drive: 7, parts: [1, 1.012, 0.503, 1.49], rise: 0.025, wob: 23, wobBy: 60, air: 0.5 });
    voice(dest, at + 0.03, len * 0.95, [[0, 240], [0.1, 610], [0.6, 560], [1, 170]], { vol: 0.34 * big, mouth: [800, 1450, 2600], q: 2, rough: 41, drive: 9, parts: [1, 0.97], rise: 0.04, wob: 13, wobBy: 45, air: 0.3 });
    puff(dest, at, len * 0.9, { f: 4200, q: 0.6, vol: 0.18 * big, rise: 0.05 });
  }
  // Where 096 is: everything it does goes through this, turned with the player's head, dull behind walls.
  const it = ctx.createGain(), dull = ctx.createBiquadFilter(), pan = ctx.createPanner(); it.gain.value = 0; dull.type = "lowpass"; dull.frequency.value = 900; pan.panningModel = "HRTF"; pan.distanceModel = "linear"; pan.rolloffFactor = 0; it.connect(dull).connect(pan).connect(out);
  const near = (p, v, t = 0.08) => p.setTargetAtTime(v, now(), t);
  let crying = 0, cryTo = null, rest = 0, hum = null, beat = 0;
  const cry = () => { clearTimeout(crying); if (cryTo) crying = setTimeout(cry, ctx.state === "running" ? (sob(cryTo, now() + 0.03) + rest) * 1000 : 500); };
  const soft = gain(0, out);
  return { ctx,
    // the crying in the app: 0 to 1
    weep(v, pause = 0) { rest = pause; near(soft.gain, v, 0.25); if (v > 0 && !cryTo) { cryTo = soft; cry(); } if (!v) { cryTo = null; clearTimeout(crying); } },
    weepHere(on) { rest = 0; clearTimeout(crying); cryTo = on ? it : null; cry(); },
    // ahead, right: tiles in the player's own directions; far: tiles on foot; clear: nothing between them
    place(ahead, right, far, clear) { const l = Math.hypot(ahead, right) || 1, at = [right / l, 0, -ahead / l]; if (pan.positionX) { near(pan.positionX, at[0], 0.03); near(pan.positionY, 0, 0.03); near(pan.positionZ, at[2], 0.03); } else pan.setPosition(...at); near(it.gain, 0.95 / (1 + (far * 0.3) ** 1.5)); near(dull.frequency, clear ? 9000 : Math.max(420, 1700 - far * 90)); },
    foot(hard) { const t = now(); puff(it, t, 0.09, { f: 700 + R() * 500, q: 0.7, vol: 0.9 + hard * 0.4 }); tone(it, t, 95 + R() * 20, 0.11, { to: 45, vol: 0.8 }); },
    gasp() { const f = 260 + R() * 160; voice(it, now(), 0.22 + R() * 0.25, [[0, f * 0.8], [0.4, f * 1.3], [1, f * 0.7]], { vol: 0.4, mouth: [700, 1300, 2800], q: 3, rough: 34, drive: 4, air: 0.25 }); },
    screamThere(len = 1.7) { scream(it, now(), len, 1); }, screamHere(len = 1.9, v = 0.9, thump = true) { scream(out, now(), len, v); if (thump) puff(out, now(), 0.5, { f: 220, vol: 0.7, type: "lowpass" }); },
    step(l) { puff(out, now(), 0.07, { f: 380 + (l ? 60 : 0), q: 0.8, vol: 0.13 }); }, heart(v) { tone(out, now(), 62, 0.13, { to: 38, vol: 0.55 * v }); tone(out, now() + 0.17, 54, 0.15, { to: 34, vol: 0.4 * v }); },
    room(on) { if (hum) { near(hum.g.gain, 0, 0.1); const h = hum; hum = null; setTimeout(() => h.o.forEach((o) => { try { o.stop(); } catch { /* stopped */ } }), 700); } if (!on) return; const g = gain(0, out), f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 170; f.connect(g); near(g.gain, 0.17, 1.2); const o = [41, 41.6, 61.7].map((hz) => { const q = ctx.createOscillator(); q.type = "sawtooth"; q.frequency.value = hz; q.connect(f); q.start(); return q; }); const s = ctx.createBufferSource(); s.buffer = hiss; s.loop = true; s.connect(gain(0.5, f)); s.start(); hum = { g, o: [...o, s] }; },
    shot() { const t = now(); puff(out, t, 0.35, { f: 5000, vol: 1.6, type: "lowpass", rise: 0.001 }); tone(out, t, 190, 0.25, { to: 36, vol: 1.5 }); puff(out, t + 0.05, 1, { f: 480, q: 0.5, vol: 0.25 }); }, click() { puff(out, now(), 0.03, { f: 3500, q: 3, vol: 0.4 }); },
    karma() { [76, 81, 88].forEach((n, i) => tone(out, now() + i * 0.07, 440 * 2 ** ((n - 69) / 12), 0.25, { type: "triangle", vol: 0.16 })); }, gun() { this.click(); puff(out, now() + 0.12, 0.05, { f: 1800, q: 2, vol: 0.4 }); },
    freeze() { const t = now(); [880, 1174, 1760].forEach((f, i) => tone(out, t + i * 0.03, f, 0.5, { type: "square", vol: 0.05 })); tone(out, t, 1900, 0.35, { type: "sawtooth", to: 90, vol: 0.1 }); }, thaw() { tone(it, now(), 90, 0.2, { type: "sawtooth", to: 400, vol: 0.3 }); },
    type() { tone(out, now(), 900 + R() * 300, 0.02, { type: "square", vol: 0.03 }); }, slam() { tone(out, now(), 120, 0.6, { to: 28, vol: 0.9 }); puff(out, now(), 0.3, { f: 700, vol: 0.4 }); },
    glitch(sec) { for (let i = 0; i < sec * 14; i++) { const at = now() + R() * sec; R() < 0.5 ? puff(out, at, 0.05, { f: 400 + R() * 5000, vol: 0.25 }) : tone(out, at, 80 + R() * 1500, 0.05, { type: "square", vol: 0.06, to: 80 + R() * 900 }); } },
    close() { clearTimeout(crying); cryTo = null; this.room(false); out.gain.setTargetAtTime(0, now(), 0.05); setTimeout(() => { out.disconnect(); head.disconnect(); }, 800); } };
}

// ---- Part 1: the picture ----
// It cries quietly while the player is in the app, louder the closer they get to their profile picture. 2 seconds after the
// picture is on screen it screams and runs (Jason). level(v): how loud; look(el): the picture (a canvas) is in view.
// audio: () => { ctx, out } or null, asked again until there is one. onBolt(): it has been seen, and runs.
export function cryingPicture({ audio = () => null, calm = false, onBolt } = {}) {
  addStyle(); let snd = null; const wake = () => { if (snd) return; const to = audio(); if (to) snd = noises(to); };
  let cut = false, over = false, el = null, seen = 0, stop = null, last = 0, raf = 0; const done = new Promise((ok) => { stop = ok; });
  const tick = (now) => { if (over) return; const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; if (el) { seen += dt; paint(now / 1000); if (seen >= 2) { bolt(); return; } } raf = requestAnimationFrame(tick); };
  const paint = (t) => { const x = el.getContext("2d"); weeping(x, el.width, el.height, t, Math.max(0, Math.min(1, (seen - 1.72) / 0.2))); };
  raf = requestAnimationFrame((t) => { last = t; tick(t); });
  // It turns its back and runs off into the dark, without leaving the picture (Jason, 2026-12-22).
  function bolt() {
    over = true; onBolt?.(); wake(); snd?.weep(0); snd?.screamHere(1.7, 0.2, false);
    const layer = document.createElement("div"); layer.className = "h9-layer h9-through"; layer.innerHTML = "<p role=\"status\"></p>"; document.body.append(layer);
    const said = layer.lastChild, line = "096 is coming...", pic = el, x = pic.getContext("2d"), w = pic.width, h = pic.height, body = sheet(120, 186, () => {}); let t = 0, was = performance.now(), back = false; said.hidden = true;
    const run = (now) => {
      t += Math.max(0, Math.min(0.05, (now - was) / 1000)); was = now;
      if (t < 0.3) { const k = calm ? 0 : 1; x.save(); x.translate((Math.random() - 0.5) * 14 * k, (Math.random() - 0.5) * 10 * k); weeping(x, w, h, now / 1000, 1); x.restore(); }
      else if (t < 1.75) {
        const k = (t - 0.3) / 1.45, size = h * (1.9 * (1 - k) ** 1.6 + 0.16), p = t * 17, b = body.getContext("2d"); b.clearRect(0, 0, 120, 186); figure(b, p, true);
        x.fillStyle = "#030805"; x.fillRect(0, 0, w, h); const g = x.createRadialGradient(w / 2, h * 0.42, 4, w / 2, h * 0.45, w * 0.7); g.addColorStop(0, "#1d3527"); g.addColorStop(1, "#030805"); x.fillStyle = g; x.fillRect(0, 0, w, h);
        const floor = h * (0.52 + 0.62 * (1 - k) ** 1.6); x.imageSmoothingEnabled = false; x.globalAlpha = Math.min(1, (1 - k) * 4); x.drawImage(body, w / 2 + Math.sin(k * 5) * w * 0.05 - (size * 60) / 186, floor - size - Math.abs(Math.sin(p)) * size * 0.04, (size * 120) / 186, size); x.globalAlpha = 1;
        x.fillStyle = "rgba(0,0,0,.22)"; for (let y = 0; y < h; y += 7) x.fillRect(0, y, w, 2.5); if (!calm) for (let n = 0; n < 5; n++) { x.fillStyle = Math.random() < 0.5 ? "rgba(74,222,128,.3)" : "rgba(220,230,220,.25)"; x.fillRect(0, Math.random() * h, w, 1 + Math.random() * 5); }
      } else if (!back) { back = true; pic.dispatchEvent(new CustomEvent("h9-gone")); } // the real picture is back
      const n = Math.floor(Math.max(0, t - 2) * 11); if (n) said.hidden = false; if (said.textContent.length < Math.min(line.length, n)) { said.textContent = line.slice(0, n); snd?.type(); } said.style.opacity = t > 6.5 ? Math.max(0, 1 - (t - 6.5) / 0.8) : 1;
      if (t < 7.4 && !cut) requestAnimationFrame(run); else { if (!back) pic.dispatchEvent(new CustomEvent("h9-gone")); layer.remove(); snd?.close(); stop(true); }
    };
    requestAnimationFrame(run);
  }
  return { done, level(v, pause = 0) { if (over) return; if (v) wake(); snd?.weep(v, pause); }, look(pic) { if (over || pic === el) return; el = pic; if (!pic) seen = 0; }, stop() { cut = true; if (over) return; over = true; cancelAnimationFrame(raf); snd?.close(); stop(false); } };
}

// ---- Part 2, the next session: the maze ----
// had: Karma already taken from this maze (a game that was cut short). onKarma(n): the n-th coin, at once. onCaught({ time, place }).
// signal: leave at once (a fight, a GM's check).
export function hallway({ audio: speaker = null, calm = false, name = "YOU", had = 0, signal = null, onKarma, onCaught } = {}) {
  addStyle(); const snd = speaker ? noises(speaker) : null, layer = document.createElement("div"); layer.className = "h9-layer h9-maze"; layer.setAttribute("role", "application"); layer.setAttribute("aria-label", "Run from 096. A small horror game.");
  layer.innerHTML = `<canvas></canvas><div class="h9-stick"><i></i></div><div class="h9-fire">FIRE</div>`; document.body.append(layer); document.activeElement?.blur?.();
  const cv = layer.querySelector("canvas"), ctx = cv.getContext("2d"), stick = layer.querySelector(".h9-stick"), knob = stick.firstChild, fire = layer.querySelector(".h9-fire");
  // ---- Pictures ----
  const ghost = sheet(7, 5, (x) => eye(x, 3.5, 2.5, 1)), TEX = walls(name), FLOOR = ground(), SPR = { eye: badge(), karma: coin(), gun: pistol() }, FR = 10; for (const k in SPR) SPR[k] = { w: SPR[k].width, h: SPR[k].height, d: pixels(SPR[k]) };
  const frames = (draw) => [...Array(FR)].map((_, i) => { const c = sheet(120, 186, (x) => draw(x, (i / FR) * Math.PI * 2)); return { w: 120, h: 186, d: pixels(c) }; }), RUNS = frames(figure), SITS = frames(crouched);
  let W = 0, H = 0, dpr = 1, RW = 0, RH = 0, tan = 0.62, focal = 0, buf = null, img = null, small = null, zed = null;
  const TALL = 1.3, EYES = 0.68;
  const resize = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; const px = Math.max(2, Math.sqrt((W * H) / 90000)); RW = Math.round(W / px); RH = Math.round(H / px); tan = H > W ? 0.62 : 0.95; focal = RW / 2 / tan; small = document.createElement("canvas"); small.width = RW; small.height = RH; img = small.getContext("2d").createImageData(RW, RH); buf = new Uint32Array(img.data.buffer); zed = new Float32Array(RW); };
  addEventListener("resize", resize); resize();
  // ---- Controls: left thumb walks, right thumb looks ----
  const keys = new Set(), fingers = new Map(); let turn = 0, shots = 0, walk = null;
  const LOOK = 0.0068, begin = (id, x, y) => { if (mode === "intro" && modeT > 0.8) { start(); return; } if (mode === "board") { if (modeT > 1.2) leave(); return; } if (mode !== "run") return; const b = fire.getBoundingClientRect(); if (s.gunFound && x > b.left - 8 && x < b.right + 8 && y > b.top - 8 && y < b.bottom + 8) { shots++; fingers.set(id, { kind: "fire" }); return; }
    if (x < W * 0.5 && ![...fingers.values()].some((f) => f.kind === "walk")) { fingers.set(id, { kind: "walk", x, y }); walk = { x, y, dx: 0, dy: 0 }; stick.style.left = `${x}px`; stick.style.top = `${y}px`; stick.classList.add("on"); } else fingers.set(id, { kind: "look", x }); };
  const slideTo = (id, x, y) => { const f = fingers.get(id); if (!f) return; if (f.kind === "look") { turn += (x - f.x) * LOOK; f.x = x; } if (f.kind === "walk") { let dx = (x - f.x) / 48, dy = (y - f.y) / 48; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } walk.dx = dx; walk.dy = dy; } };
  const lift = (id) => { const f = fingers.get(id); fingers.delete(id); if (f?.kind === "walk") { walk = null; stick.classList.remove("on"); } };
  // The phone's own list of fingers decides, every time, so a lift that got lost can't leave the stick pushed.
  const touch = (e) => { e.preventDefault(); const on = new Set([...e.touches].map((f) => "f" + f.identifier)); for (const id of [...fingers.keys()]) if (id !== "mouse" && !on.has(id)) lift(id); for (const f of e.changedTouches) { const id = "f" + f.identifier; if (e.type === "touchstart") begin(id, f.clientX, f.clientY); else if (e.type === "touchmove") slideTo(id, f.clientX, f.clientY); } };
  for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"]) layer.addEventListener(type, touch, { passive: false });
  layer.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); if (e.pointerType === "touch") return; begin("mouse", e.clientX, e.clientY); try { layer.setPointerCapture(e.pointerId); } catch { /* gone already */ } });
  layer.addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") slideTo("mouse", e.clientX, e.clientY); }); for (const type of ["pointerup", "pointercancel"]) layer.addEventListener(type, (e) => { if (e.pointerType !== "touch") lift("mouse"); }); layer.addEventListener("contextmenu", (e) => e.preventDefault());
  const KEY = { ArrowUp: "f", w: "f", W: "f", ArrowDown: "b", s: "b", S: "b", a: "l", A: "l", d: "r", D: "r", ArrowLeft: "tl", ArrowRight: "tr", " ": "x", Enter: "x" };
  const kd = (e) => { const k = KEY[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); if (e.repeat) return; if (k === "x") { if (mode === "run") shots++; else begin("key", 0, 0); } keys.add(k); }, ku = (e) => { keys.delete(KEY[e.key]); };
  const blur = () => { keys.clear(); fingers.clear(); walk = null; stick.classList.remove("on"); };
  addEventListener("keydown", kd, true); addEventListener("keyup", ku, true); addEventListener("blur", blur);
  const input = (dt) => { const o = { fwd: (keys.has("f") ? 1 : 0) - (keys.has("b") ? 1 : 0), side: (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0), turn: turn + ((keys.has("tr") ? 1 : 0) - (keys.has("tl") ? 1 : 0)) * 2.8 * dt }; turn = 0; if (walk) { const dead = Math.hypot(walk.dx, walk.dy) < 0.18; if (!dead) { o.fwd -= walk.dy; o.side += walk.dx; } } return o; };

  let mode = "in", modeT = 0, paid = 0, s = newRun(Math.random, RULES.karma - had), bob = 0, mBob = 0, hurt = 0, note = null, kick = 0, flash = 0, beat = 0, gasp = 2, board = null, side = 0, thaw = false; 
  let finish; const over = new Promise((ok) => { finish = ok; });
  const set = (m) => { mode = m; modeT = 0; blur(); layer.classList.toggle("armed", m === "run" && Boolean(s.gunFound)); };
  const say = (a, b = "", len = 2.6, c = "#eef6ee") => { note = { a, b, t: 0, len, c }; };
  const start = () => { set("run"); snd?.room(true); snd?.weepHere(true); say("RUN FROM 096", "", 3.4); };
  const leave = () => { snd?.glitch(1.3); set("out"); };
  snd?.glitch(1);

  function play(dt) {
    const inp = input(dt), n = Math.max(1, Math.ceil(dt / 0.017)), before = [s.x, s.y], mb = [s.m.x, s.m.y]; let ev = [];
    for (let i = 0; i < n; i++) ev = ev.concat(step(s, { ...inp, turn: inp.turn / n }, dt / n));
    const went = Math.hypot(s.x - before[0], s.y - before[1]), its = Math.hypot(s.m.x - mb[0], s.m.y - mb[1]), was = Math.floor(bob); bob += went * 1.5; if (Math.floor(bob) !== was) snd?.step(side ^= 1);
    const mw = Math.floor(mBob); mBob += its * 1.05; if (Math.floor(mBob) !== mw) snd?.foot(Math.min(1, (s.m.speed || 1) / 4));
    const dx = s.m.x - s.x, dy = s.m.y - s.y, ca = Math.cos(s.a), sa = Math.sin(s.a), far = footDistance(s), clear = sees(s.g, s.x, s.y, s.m.x, s.m.y);
    snd?.place(dx * ca + dy * sa, -dx * sa + dy * ca, far, clear); hurt = Math.max(0, Math.min(1, (5.5 - far) / 5));
    beat -= dt; if (s.m.awake && far < 9 && beat <= 0) { beat = 0.42 + far * 0.07; snd?.heart(Math.min(1, 1.3 - far / 9)); }
    gasp -= dt; if (s.m.awake && s.m.frozen <= 0 && gasp <= 0) { gasp = 0.7 + Math.random() * 1.6; snd?.gasp(); }
    if (thaw && s.m.frozen <= 0) { thaw = false; snd?.thaw(); }
    for (const e of ev) {
      if (e === "wakes") { snd?.weepHere(false); snd?.screamThere(2.2); say("IT STOPPED CRYING", "", 2.4); }
      if (e === "karma") { onKarma?.(had + ++paid); snd?.karma(); say("+1 KARMA", "", 1.4, COL.gold); }
      if (e === "eye") { snd?.freeze(); thaw = true; say("SEE. CONTROL. PREDICT.", "096 IS FROZEN", 1.2, COL.green); }
      if (e === "gun") { s.gunFound = true; layer.classList.add("armed"); snd?.gun(); say("A GUN", "", 1.6); }
      if (e === "caught") { snd?.room(false); snd?.screamHere(2.2, 1); board = leaderboard(s.t, name); onCaught?.({ time: s.t, place: board.place }); set("face"); return; }
    }
    while (shots > 0) { shots--; if (!s.gunFound) continue; if (s.gun <= 0) { snd?.click(); say("EMPTY", "", 0.8); continue; } s.gun--; kick = 1; flash = 1; snd?.shot(); const d = Math.hypot(dx, dy), off = Math.abs(Math.atan2(-dx * sa + dy * ca, dx * ca + dy * sa)); if (clear && off < Math.atan2(0.32, d)) { say("0 DAMAGE", "", 1.1); snd?.gasp(); } }
  }

  // ---- The view: walls, floor and ceiling a column and a row at a time, in chunky pixels ----
  const light = new Uint16Array(400);
  function view(now) {
    const fl = calm ? 1 : 0.93 + Math.sin(now * 31) * 0.03 + (Math.random() < 0.02 ? -0.25 : 0), lit = flash > 0.7 && !calm ? 1.9 : 1; for (let i = 0; i < 400; i++) { const d = i / 20; light[i] = Math.min(256, Math.max(0, (330 * fl * lit) / (1 + 0.3 * d * d) - 5)); }
    const shade = (c, l) => (((c & 255) * l) >> 8) | ((((c >> 8) & 255) * l) & 0xff00) | (((((c >> 16) & 255) * l) >> 8) << 16) | 0xff000000;
    const hz = Math.round(RH / 2 + Math.sin(bob * Math.PI) * RH * 0.006), ca = Math.cos(s.a), sa = Math.sin(s.a), g = s.g;
    for (let y = 0; y < RH; y++) { const down = y > hz, p = Math.abs(y - hz) + 0.5, d = ((down ? EYES : TALL - EYES) * focal) / p, l = light[Math.min(399, (d * 20) | 0)] * (down ? 1 : 0.55); let o = y * RW; if (l < 3) { buf.fill(0xff000000, o, o + RW); continue; } let fx = s.x + d * (ca + sa * tan), fy = s.y + d * (sa - ca * tan); const ix = (-2 * d * sa * tan) / RW, iy = (2 * d * ca * tan) / RW; for (let i = 0; i < RW; i++, o++) { buf[o] = shade(FLOOR[(((fy * 64) & 63) << 6) | ((fx * 64) & 63)], l); fx += ix; fy += iy; } }
    for (let i = 0; i < RW; i++) {
      const k = ((i + 0.5) / RW * 2 - 1) * tan, rx = ca - sa * k, ry = sa + ca * k; let mx = Math.floor(s.x), my = Math.floor(s.y); const ax = Math.abs(1 / rx), ay = Math.abs(1 / ry), sx = rx < 0 ? -1 : 1, sy = ry < 0 ? -1 : 1; let tx = (rx < 0 ? s.x - mx : mx + 1 - s.x) * ax, ty = (ry < 0 ? s.y - my : my + 1 - s.y) * ay, sd = 0;
      for (let n = 0; n < 64; n++) { if (tx < ty) { tx += ax; mx += sx; sd = 0; } else { ty += ay; my += sy; sd = 1; } if (mx < 0 || my < 0 || mx >= N || my >= N || g[idx(mx, my)]) break; }
      const d = Math.max(0.05, sd ? ty - ay : tx - ax); zed[i] = d; const at = sd ? s.x + d * rx : s.y + d * ry; let u = at - Math.floor(at); if (sd ? ry > 0 : rx < 0) u = 1 - u;
      const h = (mx * 73 + my * 151 + (sd ? (sy > 0 ? 11 : 29) : sx > 0 ? 47 : 83)) % 97, t = TEX[h < 62 ? h & 1 : h < 72 ? 2 : h < 80 ? 3 : 4 + (h % (TEX.length - 4))], tu = (u * 128) & 127, top = hz - ((TALL - EYES) * focal) / d, len = (TALL * focal) / d, l = light[Math.min(399, (d * 20) | 0)] * (sd ? 0.8 : 1), y0 = Math.max(0, Math.ceil(top)), y1 = Math.min(RH, Math.ceil(top + len)), st = 128 / len; let tv = (y0 - top) * st; for (let y = y0, o = y0 * RW + i; y < y1; y++, o += RW) { buf[o] = shade(t[((tv & 127) << 7) | tu], l); tv += st; }
    }
    const things = s.items.filter((q) => !q.gone).map((q) => ({ p: SPR[q.kind], x: q.x, y: q.y, size: 0.36, foot: 0.2 + Math.sin(now * 3 + q.x) * 0.04, glow: 105 })), m = s.m;
    things.push(m.awake ? { p: RUNS[m.frozen > 0 ? 2 : Math.floor(mBob * FR / 2) % FR], x: m.x, y: m.y, size: 1.16, foot: 0, glow: 26, ice: m.frozen > 0 } : { p: SITS[Math.floor(now * 9) % FR], x: m.x, y: m.y, size: 1.0, foot: 0, glow: 20 });
    for (const q of things) { q.z = (q.x - s.x) * ca + (q.y - s.y) * sa; q.r = -(q.x - s.x) * sa + (q.y - s.y) * ca; } things.sort((a, b) => b.z - a.z);
    for (const q of things) { if (q.z < 0.12) continue;
      const h = (q.size * focal) / q.z, w = (h * q.p.w) / q.p.h, cx = RW / 2 + (q.r / q.z) * focal, base = hz + ((EYES - q.foot) * focal) / q.z, x0 = cx - w / 2, y0 = base - h, l = Math.max(q.glow, light[Math.min(399, (q.z * 20) | 0)]), ya = Math.max(0, Math.ceil(y0)), yb = Math.min(RH, Math.ceil(base));
      for (let i = Math.max(0, Math.ceil(x0)); i < Math.min(RW, x0 + w); i++) { if (zed[i] < q.z) continue; const u = Math.min(q.p.w - 1, (((i - x0) / w) * q.p.w) | 0); for (let y = ya; y < yb; y++) { const c = q.p.d[Math.min(q.p.h - 1, (((y - y0) / h) * q.p.h) | 0) * q.p.w + u]; if (c >>> 24 < 128) continue; const o = y * RW + i; buf[o] = q.ice ? ((y + i) % 5 === 0 ? 0xff80de4a : shade(c, l) & 0xff7fff6f | 0x00203000) : shade(c, l); } } }
    // The closer it is, the worse the picture.
    if (hurt > 0) { const bad = hurt * (calm ? 0.25 : 1); for (let n = 0; n < bad * 260; n++) { const y = (Math.random() * RH) | 0, x = (Math.random() * RW) | 0, l = 2 + ((Math.random() * 22 * bad) | 0), c = Math.random() < 0.6 ? 0xff101a12 : Math.random() < 0.5 ? 0xff9fb0a2 : 0xff80de4a; buf.fill(c, y * RW + x, Math.min(y * RW + RW, y * RW + x + l)); } if (!calm) for (let n = 0; n < bad * 5; n++) { const y = (Math.random() * (RH - 8)) | 0, h = 1 + ((Math.random() * 7) | 0), by = ((Math.random() - 0.5) * 26 * bad) | 0; for (let r = y; r < y + h; r++) { const a = r * RW + Math.max(0, -by), b = r * RW + RW - Math.max(0, by); buf.copyWithin(r * RW + Math.max(0, by), a, b); } } }
    small.getContext("2d").putImageData(img, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(small, 0, 0, W, H);
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.85)"); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }
  const text = (t, x, y, size, c = "#eef6ee", { align = "center", weight = 800, alpha = 1 } = {}) => { ctx.font = `${weight} ${size}px ${MONO}`; ctx.textAlign = align; ctx.globalAlpha = alpha; ctx.lineJoin = "round"; ctx.lineWidth = Math.max(3, size * 0.2); ctx.strokeStyle = "rgba(0,4,2,.9)"; ctx.strokeText(t, x, y); ctx.fillStyle = c; ctx.fillText(t, x, y); ctx.globalAlpha = 1; };
  const clockText = (v) => { const t = Math.floor(v * 10 + 1e-6) / 10; return `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`; };
  const fit = (t, size) => Math.min(size, (W - 40) / (t.length * 0.62));
  function hud(dt) {
    text(clockText(s.t), W / 2, 44, 26); if (had + s.karma) text(`+${had + s.karma} KARMA`, W - 16, 42, 16, COL.gold, { align: "right" });
    if (s.gunFound) { const u = Math.min(W, H) / 390 * 2.6, x = W * 0.56, y = H - (H > W ? 170 : 40) + kick * 34; ctx.save(); ctx.translate(x, y); ctx.scale(u, u); ctx.rotate(-kick * 0.22); ctx.fillStyle = "#141815"; ctx.fillRect(-9, 0, 20, 90); ctx.fillStyle = "#7c867e"; ctx.fillRect(-8, -34, 17, 40); ctx.fillStyle = "#a9b3aa"; ctx.fillRect(-8, -34, 4, 40); ctx.fillStyle = "#4a524c"; ctx.fillRect(-10, -38, 21, 7); ctx.fillStyle = "#0a0d0b"; ctx.fillRect(-2, -42, 4, 5); ctx.fillStyle = "#c2a78e"; ctx.fillRect(-15, 14, 32, 15); ctx.fillRect(-14, 31, 30, 13); ctx.fillStyle = "#8f7762"; ctx.fillRect(-15, 28, 32, 3); ctx.restore(); if (flash > 0.4) { const r = Math.min(W, H) * 0.16; const g = ctx.createRadialGradient(x, y - 44 * u, 0, x, y - 44 * u, r); g.addColorStop(0, "#fff"); g.addColorStop(0.3, "rgba(255,222,120,.9)"); g.addColorStop(1, "rgba(255,180,60,0)"); ctx.fillStyle = g; ctx.fillRect(x - r, y - 44 * u - r, r * 2, r * 2); } fire.textContent = s.gun > 0 ? `FIRE ${s.gun}` : "EMPTY"; }
    if (note) { note.t += dt; const a = Math.min(1, note.t * 8, (note.len - note.t) * 3); if (a <= 0 && note.t > 0.2) note = null; else { text(note.a, W / 2, H * 0.27, fit(note.a, 30), note.c, { alpha: Math.max(0, a) }); if (note.b) text(note.b, W / 2, H * 0.27 + 30, 18, "#dff3e4", { alpha: Math.max(0, a) }); } }
    if (s.m.frozen > 0) { const u = Math.min(W, H) / 8; ctx.globalAlpha = 0.13 * Math.min(1, s.m.frozen * 2); ctx.imageSmoothingEnabled = false; ctx.drawImage(ghost, W / 2 - u * 3.5, H / 2 - u * 2.5, u * 7, u * 5); ctx.globalAlpha = 1; }
  }
  function scare() { // its face
    const t = modeT, k = Math.min(1, t / 0.16), S = Math.min(W * 0.5, H * 0.262) * (0.5 + 0.42 * k + t * 0.12), sh = calm ? 0 : 1, jx = (Math.random() - 0.5) * 20 * sh, jy = (Math.random() - 0.5) * 20 * sh, cx = W / 2 + jx, cy = H * 0.4 + jy, open = Math.min(1, 0.25 + t * 4) + (calm ? 0 : Math.sin(t * 44) * 0.04);
    ctx.fillStyle = "#010302"; ctx.fillRect(0, 0, W, H); const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) * 0.5); g.addColorStop(0, "#25352b"); g.addColorStop(1, "#010302"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (!calm) { ctx.globalAlpha = 0.35; face(ctx, cx - 9 - Math.random() * 12, cy, S, open, t); face(ctx, cx + 9 + Math.random() * 12, cy + 4, S * 1.03, open, t); ctx.globalAlpha = 1; }
    face(ctx, cx, cy, S, open, t);
    if (!calm) { for (let i = 0; i < 16; i++) { const y = Math.random() * H, h = 2 + Math.random() * 22; ctx.drawImage(cv, 0, y * dpr, cv.width, h * dpr, (Math.random() - 0.5) * 70, y, W, h); } }
    for (let y = 0; y < H; y += 4) { ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(0, y, W, 1.5); }
    if (t > 1.75) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, (t - 1.75) / 0.25)})`; ctx.fillRect(0, 0, W, H); }
  }
  function scores() {
    const t = modeT, tall = H > W, x0 = W / 2 - Math.min(W * 0.46, 210), x1 = W / 2 + Math.min(W * 0.46, 210), row = tall ? 34 : Math.min(28, H / 14), size = tall ? Math.min(15, W / 26) : 14; ctx.fillStyle = "#010402"; ctx.fillRect(0, 0, W, H);
    const top = tall ? H * 0.17 : 40; text("GAME OVER", W / 2, top, tall ? Math.min(52, W / 7.4) : 34, "#f2f6ee");
    if (t > 0.5) text(`YOU SURVIVED ${clockText(s.t)}`, W / 2, top + (tall ? 38 : 25), tall ? 19 : 16, COL.green); if (t > 0.8 && had + s.karma) text(`+${had + s.karma} KARMA`, W / 2, top + (tall ? 66 : 45), tall ? 18 : 14, COL.gold);
    let y = top + (tall ? 116 : 76); if (t > 1) { text("LEADERBOARD", x0, y - row * 0.9 + 8, 12, "#7f9a88", { align: "left", weight: 700 }); }
    const line = (r, i) => { if (t < 1 + i * 0.1) return; if (r.you) { ctx.fillStyle = "rgba(74,222,128,.17)"; ctx.fillRect(x0 - 8, y - row * 0.68, x1 - x0 + 16, row); ctx.strokeStyle = COL.green; ctx.lineWidth = 1.5; ctx.strokeRect(x0 - 8, y - row * 0.68, x1 - x0 + 16, row); } const c = r.you ? "#fff" : i < 3 ? COL.gold : "#a9bfb0", o = { align: "left", weight: r.you ? 800 : 600 }; text(`${r.place}`, x0, y, size, c, o); text(r.name.slice(0, 18), x0 + size * 2.9, y, size, c, o); text(clockText(r.t), x1, y, size, c, { ...o, align: "right" }); };
    board.top.forEach((r, i) => { line(r, i); y += row; }); if (t > 1.3) text(". . .", W / 2, y - row * 0.1, 14, "#7f9a88"); y += row * 0.8; board.rows.forEach((r, i) => { line(r, i + 3); y += row; });
    if (t > 2.4 && (calm || t % 1.1 < 0.8)) text("TAP TO CONTINUE", W / 2, tall ? Math.min(H - 40, y + 44) : H - 12, 16);
  }
  function intro() { const t = modeT; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); const y = H * 0.36, l1 = "YOU LOOKED AT IT."; text(l1.slice(0, Math.floor(t * 14)), W / 2, y, fit(l1, 26), "#c9d8cd"); if (t > 1.9) text("RUN FROM 096.", W / 2, y + 56, fit("RUN FROM 096.", 40), "#fff"); if (t > 2.7) { text("Left thumb: move", W / 2, y + 122, 16, "#8fb39b", { weight: 600 }); text("Right thumb: look around", W / 2, y + 146, 16, "#8fb39b", { weight: 600 }); } if (t > 0.8 && (calm || t % 1.1 < 0.8)) text("TAP TO OPEN YOUR EYES", W / 2, y + 214, 16, COL.green); }
  // Torn strips: k from 0 (none of the game) to 1 (all of it). The gaps are clear, so the real app shows through.
  let tear = 0, strips = [];
  function torn(k, now) {
    if (now > tear) { tear = now + (calm ? 0.25 : 0.06); strips = []; for (let y = 0; y < H;) { const h = 5 + Math.random() ** 2 * 85; strips.push([y, h, Math.random(), (Math.random() - 0.5) * W * 0.5]); y += h; } }
    const m = 1 - Math.abs(k * 2 - 1); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); for (const [y, h, r, dx] of strips) { if (r > k) ctx.clearRect(0, y * dpr, cv.width, h * dpr + 1); else if (!calm && r > k * 0.6) ctx.drawImage(cv, 0, y * dpr, cv.width, h * dpr, dx * m * dpr, y * dpr, cv.width, h * dpr); } ctx.restore();
  }
  let last = performance.now(), raf = 0; const frame = (now) => { if (mode === "gone") return; const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; tick(dt, now / 1000); if (mode !== "gone") raf = requestAnimationFrame(frame); };
  function tick(dt, now) {
    modeT += dt; kick *= Math.max(0, 1 - dt * 9); flash = Math.max(0, flash - dt * 9); if (mode === "run") play(dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (mode === "in" || mode === "intro") { intro(); if (mode === "in") { torn(Math.min(1, modeT), now); if (modeT >= 1) set("intro"); } }
    if (mode === "run") { view(now); if (modeT < 0.7) { const k = Math.min(1, modeT / 0.7) ** 2 * H * 0.5; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H / 2 - k); ctx.fillRect(0, H / 2 + k, W, H / 2); } hud(dt); }
    if (mode === "face") { scare(); if (modeT > 2.05) { set("board"); snd?.slam(); } }
    if (mode === "board" || mode === "out") { if (mode === "out") { const t = modeT; modeT = 99; scores(); modeT = t; torn(1 - Math.min(1, modeT / 1.3), now); if (modeT >= 1.3) close(); } else scores(); }
  }
  function close() { if (mode === "gone") return; mode = "gone"; signal?.removeEventListener("abort", close); cancelAnimationFrame(raf); removeEventListener("resize", resize); removeEventListener("keydown", kd, true); removeEventListener("keyup", ku, true); removeEventListener("blur", blur); layer.remove(); snd?.close(); finish({ karma: s.karma, time: s.t, place: board?.place }); }
  if (signal?.aborted) close(); else signal?.addEventListener("abort", close, { once: true });
  if (mode !== "gone") raf = requestAnimationFrame(frame);
  return over;
}
