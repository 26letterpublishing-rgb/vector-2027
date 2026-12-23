// What each Jidōhanbaiki ball looks like (Jason, 2026-12-22: each one unique, "Rare ones like Vector could be animated.
// Similar balls (like I through IV) could all look the same"). Approved from 03 Other Resources/Jidohanbaiki Balls Preview.html.
// A new Ability needs a line in DESIGNS (a test checks). DESIGNS: id -> [pattern, color 1, color 2, color 3, option].
// "@" is the Ability's own color (its Attribute's). FX: the rare ones that move or glow.
const COLORS = { K: "#14161c", W: "#f7f9fc", R: "#e5383b", O: "#ff8a1e", Y: "#ffd93b", G: "#2fbf5b", L: "#b6f03c", T: "#14b8a6", B: "#2f7bff",
  N: "#16265c", C: "#45e0ff", P: "#8b45ff", M: "#ff3fa4", I: "#ffb3d4", D: "#d9a520", S: "#b9c4d0", E: "#7a4a25", A: "#5b6573", V: "#c9a4ff",
  U: "#fff0cf", X: "#6e1423", F: "#14532d" };
const TAU = Math.PI * 2;
// Same picture every time: random numbers from the Ability's name.
function seeded(text) { let a = 7; for (const ch of text) a = (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; }
const tiles = (g, W, H, nx, ny, draw) => { for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) draw((i * W) / nx, (j * H) / ny, W / nx, H / ny, i, j); };
const fill = (g, W, H, c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const shape = (g, points) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const star = (g, x, y, r, n = 5, inner = 0.45) => shape(g, Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n - Math.PI / 2, d = i % 2 ? r * inner : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }));
// Drawn three times so nothing is cut at the seam.
const wrap = (g, W, draw) => { for (const dx of [-W, 0, W]) { g.save(); g.translate(dx, 0); draw(); g.restore(); } };
const wave = (g, W, y, amp, n, phase = 0) => { g.beginPath(); for (let x = 0; x <= W; x += 4) { const yy = y + Math.sin((x / W) * TAU * n + phase) * amp; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); } };
const zig = (g, W, y, amp, n) => { g.beginPath(); for (let i = 0; i <= n * 2; i += 1) { const x = (i * W) / (n * 2), yy = y + (i % 2 ? amp : -amp); if (i) g.lineTo(x, yy); else g.moveTo(x, yy); } };

// n spots spread evenly over the part players see, away from the two icons.
function scatter(n, r) {
  const out = [];
  for (let k = 0; k < n; k += 1) {
    let best = null, far = -1;
    for (let m = 0; m < 14; m += 1) {
      const x = r() * 512, y = 26 + r() * 204;
      if ([128, 384].some((c) => Math.hypot(x - c, y - 128) < 70)) continue;
      const d = Math.min(999, ...out.map(([a, b]) => Math.hypot(Math.min(Math.abs(x - a), 512 - Math.abs(x - a)), y - b)));
      if (d > far) { far = d; best = [x, y]; }
    }
    if (best) out.push(best);
  }
  return out;
}

export const PATTERNS = {
  solid: (g, W, H, [a]) => fill(g, W, H, a),
  fade: (g, W, H, [a, b, c]) => { const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0.1, a); if (c) l.addColorStop(0.5, c); l.addColorStop(0.9, b); fill(g, W, H, l); },
  stripes: (g, W, H, [a, b, c], n = 10) => { fill(g, W, H, a); tiles(g, W, H, n, 1, (x, y, w, h, i) => { g.fillStyle = c && i % 2 ? c : b; g.fillRect(x, 0, w / 2, H); }); },
  bands: (g, W, H, [a, b, c], n = 5) => { fill(g, W, H, a); tiles(g, W, H, 1, n, (x, y, w, h, i, j) => { g.fillStyle = c && j % 2 ? c : b; g.fillRect(0, y + h * 0.25, W, h / 2); }); },
  belt: (g, W, H, [a, b, c]) => { fill(g, W, H, a); g.fillStyle = b; g.fillRect(0, H * 0.3, W, H * 0.4); g.fillStyle = c || a; g.fillRect(0, H * 0.34, W, 5); g.fillRect(0, H * 0.66 - 5, W, 5); },
  diag: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, a); const w = W / n; for (let i = -n; i < n * 2; i += 1) { g.fillStyle = c && i % 2 ? c : b; shape(g, [[i * w, H], [i * w + w / 2, H], [i * w + w / 2 + H * 0.8, 0], [i * w + H * 0.8, 0]]); } },
  plaid: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, a); g.globalAlpha = 0.55; g.fillStyle = b; tiles(g, W, H, n, n / 2, (x, y, w, h) => { g.fillRect(x, y, w / 2, h); g.fillRect(x, y, w, h / 2); }); g.globalAlpha = 1; g.fillStyle = c; tiles(g, W, H, n, n / 2, (x, y, w, h) => { g.fillRect(x + w * 0.72, y, 4, h); g.fillRect(x, y + h * 0.72, w, 4); }); },
  check: (g, W, H, [a, b], n = 12) => { fill(g, W, H, a); g.fillStyle = b; tiles(g, W, H, n, n / 2, (x, y, w, h, i, j) => { if ((i + j) % 2) g.fillRect(x, y, w, h); }); },
  squares: (g, W, H, [a, b, c], n = 10) => { fill(g, W, H, a); tiles(g, W, H, n, n / 2, (x, y, w, h) => { g.fillStyle = b; g.fillRect(x + w * 0.2, y + h * 0.2, w * 0.6, h * 0.6); if (c) { g.fillStyle = c; g.fillRect(x + w * 0.38, y + h * 0.38, w * 0.24, h * 0.24); } }); },
  dots: (g, W, H, [a, b, c], n = 10) => { fill(g, W, H, a); tiles(g, W, H, n, n / 2, (x, y, w, h, i, j) => { g.fillStyle = c && (i + j) % 2 ? c : b; disc(g, x + (j % 2 ? w * 0.99 : w / 2) % W, y + h / 2, w * 0.27); }); },
  bubbles: (g, W, H, [a, b, c], n = 26, r) => { fill(g, W, H, a); scatter(n * 2, r).forEach(([x, y], k) => { const d = 10 + r() * 16; g.strokeStyle = c && k % 2 ? c : b; g.lineWidth = 6; wrap(g, W, () => { g.beginPath(); g.arc(x, y, d, 0, TAU); g.stroke(); }); }); },
  stars: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, a); tiles(g, W, H, n, n / 2, (x, y, w, h, i, j) => { g.fillStyle = c && (i + j) % 2 ? c : b; star(g, x + w / 2, y + h / 2, w * 0.36); }); },
  sky: (g, W, H, [a, b, c], n = 90, r) => { fill(g, W, H, a); for (let k = 0; k < n; k += 1) { g.fillStyle = c && k % 3 === 0 ? c : b; const s = 1.5 + r() * 4; if (k % 7) disc(g, r() * W, r() * H, s); else star(g, r() * W, r() * H, s * 3.2, 4, 0.25); } },
  zigzag: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, a); g.lineWidth = 13; for (let j = 0; j < 6; j += 1) { g.strokeStyle = c && j % 2 ? c : b; zig(g, W, (j + 0.5) * (H / 6), 13, n); g.stroke(); } },
  bolts: (g, W, H, [a, b, c], n = 6) => { fill(g, W, H, a); tiles(g, W, H, n, 2, (x, y, w, h, i, j) => { g.fillStyle = c && (i + j) % 2 ? c : b; const at = (px, py) => [x + px * w, y + py * h]; shape(g, [at(0.6, 0.08), at(0.24, 0.56), at(0.46, 0.56), at(0.36, 0.94), at(0.76, 0.42), at(0.53, 0.42)]); }); },
  waves: (g, W, H, [a, b, c], n = 5) => { fill(g, W, H, a); g.lineWidth = 12; for (let j = 0; j < 6; j += 1) { g.strokeStyle = c && j % 2 ? c : b; wave(g, W, (j + 0.5) * (H / 6), 11, n, j * 1.2); g.stroke(); } },
  swirl: (g, W, H, [a, b, c], n = 5) => { fill(g, W, H, a); const cols = c ? [b, c] : [b]; const k = cols.length + 1, w = W / n; for (let i = -n; i < n * 2; i += 1) cols.forEach((col, m) => { g.fillStyle = col; g.beginPath(); for (let y = 0; y <= H; y += 6) g.lineTo(i * w + (m * w) / k + Math.sin((y / H) * Math.PI) * W * 0.22, y); for (let y = H; y >= 0; y -= 6) g.lineTo(i * w + ((m + 1) * w) / k + Math.sin((y / H) * Math.PI) * W * 0.22, y); g.closePath(); g.fill(); }); },
  split: (g, W, H, [a, b, c]) => { fill(g, W, H, a); g.fillStyle = b; g.fillRect(0, H / 2, W, H / 2); if (c) { g.fillStyle = c; g.fillRect(0, H / 2 - 9, W, 18); } },
  halves: (g, W, H, [a, b, c]) => { fill(g, W, H, a); g.fillStyle = b; g.fillRect(0, 0, W / 4, H); g.fillRect(W / 2, 0, W / 4, H); if (c) { g.fillStyle = c; for (let i = 0; i < 4; i += 1) g.fillRect((i * W) / 4 - 6, 0, 12, H); } },
  beach: (g, W, H, [a, b, c]) => { const all = [a, b, a, c || b]; tiles(g, W, H, 8, 1, (x, y, w, h, i) => { g.fillStyle = all[i % 4]; g.fillRect(x, 0, w + 1, H); }); },
  target: (g, W, H, [a, b, c]) => { fill(g, W, H, a); for (const x of [W / 4, (W * 3) / 4]) for (const [r, col] of [[122, b], [104, a], [88, c || b], [72, a]]) { g.fillStyle = col; disc(g, x, H / 2, r); } },
  cross: (g, W, H, [a, b, c]) => { PATTERNS.target(g, W, H, [a, b, c]); g.fillStyle = b; for (const x of [W / 4, (W * 3) / 4]) { g.fillRect(x - 4, 0, 8, H); } g.fillRect(0, H / 2 - 4, W, 8); },
  diamonds: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, a); tiles(g, W, H, n, n / 2, (x, y, w, h, i, j) => { g.fillStyle = c && (i + j) % 2 ? c : b; shape(g, [[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]]); }); },
  argyle: (g, W, H, [a, b, c], n = 8) => { PATTERNS.diamonds(g, W, H, [a, b], n); g.strokeStyle = c; g.lineWidth = 3; const w = W / n; for (let i = -n; i < n * 2; i += 1) { g.setLineDash([9, 7]); g.beginPath(); g.moveTo(i * w, 0); g.lineTo(i * w + H, H); g.moveTo(i * w + H, 0); g.lineTo(i * w, H); g.stroke(); } g.setLineDash([]); },
  hex: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, a); g.lineWidth = 4; tiles(g, W, H, n, n / 2, (x, y, w, h, i, j) => { const cx = x + (j % 2 ? w : w / 2), cy = y + h / 2; wrap(g, W, () => { g.beginPath(); for (let k = 0; k < 6; k += 1) g.lineTo(cx + Math.sin((k * TAU) / 6) * w * 0.5, cy + Math.cos((k * TAU) / 6) * w * 0.5); g.closePath(); if (c && (i * 3 + j) % 4 === 0) { g.fillStyle = c; g.fill(); } g.strokeStyle = b; g.stroke(); }); }); },
  scales: (g, W, H, [a, b, c], n = 10) => { fill(g, W, H, a); const w = W / n; for (let j = 8; j >= -1; j -= 1) for (let i = 0; i <= n; i += 1) { const x = i * w + (j % 2 ? w / 2 : 0), y = (j * H) / 8; g.fillStyle = c && j % 2 ? c : a; disc(g, x, y, w * 0.56); g.strokeStyle = b; g.lineWidth = 4; g.beginPath(); g.arc(x, y, w * 0.56, 0, TAU); g.stroke(); } },
  camo: (g, W, H, [a, b, c], n = 26, r) => { fill(g, W, H, a); for (let k = 0; k < n; k += 1) { g.fillStyle = k % 2 ? b : c || b; const x = r() * W, y = r() * H, s = 16 + r() * 22, t = r() * 3; wrap(g, W, () => { g.beginPath(); g.ellipse(x, y, s * 1.5, s * 0.75, t, 0, TAU); g.ellipse(x + s, y + s * 0.5, s, s * 0.7, t + 1, 0, TAU); g.fill(); }); } },
  splat: (g, W, H, [a, b, c], n = 14, r) => { fill(g, W, H, a); for (const [k, [x, y]] of scatter(n * 2, r).entries()) { g.fillStyle = c && k % 2 ? c : b; const s = 9 + r() * 12; disc(g, x, y, s); for (let m = 0; m < 7; m += 1) { const q = r() * TAU, d = s * (1.1 + r() * 0.9); disc(g, x + Math.cos(q) * d, y + Math.sin(q) * d, s * (0.12 + r() * 0.25)); } } },
  bricks: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, b); tiles(g, W, H, n, 8, (x, y, w, h, i, j) => { g.fillStyle = c && (i * 5 + j * 3) % 4 === 0 ? c : a; const xx = x + (j % 2 ? w / 2 : 0); wrap(g, W, () => g.fillRect(xx + 2, y + 2, w - 4, h - 4)); }); },
  grid: (g, W, H, [a, b, c], n = 16) => { fill(g, W, H, a); g.fillStyle = b; tiles(g, W, H, n, n / 2, (x, y, w, h, i, j) => { g.fillRect(x, y, w, 3); g.fillRect(x, y, 3, h); if (c && (i * 7 + j * 5) % 9 === 0) { g.fillStyle = c; g.fillRect(x + 3, y + 3, w - 3, h - 3); g.fillStyle = b; } }); },
  cracks: (g, W, H, [a, b, c], n = 13, r) => { fill(g, W, H, a); for (let [k, [x, y]] of scatter(n * 2, r).entries()) { let d = r() * TAU; g.strokeStyle = c && k % 2 ? c : b; g.lineWidth = 4 + r() * 4; g.beginPath(); g.moveTo(x, y); for (let m = 0; m < 4; m += 1) { d += (r() - 0.5) * 1.8; x += Math.cos(d) * 24; y += Math.sin(d) * 24; g.lineTo(x, y); } g.stroke(); } },
  confetti: (g, W, H, [a, b, c, d], n = 70, r) => { fill(g, W, H, a); for (const [k, [x, y]] of scatter(n * 1.4, r).entries()) { g.fillStyle = [b, c || b, d || c || b][k % 3]; g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillRect(-13, -5, 26, 10); g.restore(); } },
  hearts: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, a); tiles(g, W, H, n, n / 2, (x, y, w, h, i, j) => { g.fillStyle = c && (i + j) % 2 ? c : b; const s = w * 0.2, cx = x + w / 2, cy = y + h * 0.42; disc(g, cx - s * 0.85, cy, s); disc(g, cx + s * 0.85, cy, s); shape(g, [[cx - s * 1.75, cy + s * 0.45], [cx + s * 1.75, cy + s * 0.45], [cx, cy + s * 2.3]]); }); },
  eyes: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, a); tiles(g, W, H, n, n / 2, (x, y, w, h) => { const cx = x + w / 2, cy = y + h / 2; g.fillStyle = b; g.beginPath(); g.ellipse(cx, cy, w * 0.4, h * 0.25, 0, 0, TAU); g.fill(); g.fillStyle = c || a; disc(g, cx, cy, w * 0.16); g.fillStyle = a; disc(g, cx, cy, w * 0.07); }); },
  arrows: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, a); g.lineWidth = 11; g.lineJoin = "miter"; tiles(g, W, H, n, 4, (x, y, w, h, i) => { g.strokeStyle = c && i % 2 ? c : b; g.beginPath(); g.moveTo(x + w * 0.2, y + h * 0.15); g.lineTo(x + w * 0.65, y + h / 2); g.lineTo(x + w * 0.2, y + h * 0.85); g.stroke(); }); },
  up: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, a); g.lineWidth = 11; tiles(g, W, H, n, 4, (x, y, w, h, i, j) => { g.strokeStyle = c && j % 2 ? c : b; g.beginPath(); g.moveTo(x + w * 0.12, y + h * 0.75); g.lineTo(x + w / 2, y + h * 0.3); g.lineTo(x + w * 0.88, y + h * 0.75); g.stroke(); }); },
  text: (g, W, H, [a, b, c], word = "7") => { fill(g, W, H, a); const rows = 5, n = Math.max(3, Math.floor(W / (word.length * 25 + 18))); g.font = "900 42px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; for (let j = 0; j < rows; j += 1) for (let i = 0; i <= n; i += 1) { g.fillStyle = c && (i + j) % 2 ? c : b; g.fillText(word, ((i + (j % 2 ? 0.5 : 0)) * W) / n, ((j + 0.5) * H) / rows + 2); } },
  circuit: (g, W, H, [a, b, c], n = 24, r) => { fill(g, W, H, a); for (let k = 0; k < n; k += 1) { let x = Math.round(r() * 20) * (W / 20), y = Math.round(r() * 10) * (H / 10); g.strokeStyle = b; g.fillStyle = c || b; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); const x0 = x, y0 = y; for (let m = 0; m < 3; m += 1) { if (m % 2) y += r() < 0.5 ? H / 5 : -H / 5; else x += r() < 0.5 ? W / 10 : -W / 10; g.lineTo(x, y); } g.stroke(); disc(g, x0, y0, 7); disc(g, x, y, 7); } },
  static: (g, W, H, [a, b, c], n = 32, r) => { fill(g, W, H, a); tiles(g, W, H, n, n / 2, (x, y, w, h) => { const q = r(); if (q < 0.42) { g.fillStyle = q < 0.12 && c ? c : b; g.fillRect(x, y, w, h); } }); },
  flames: (g, W, H, [a, b, c], n = 9) => { fill(g, W, H, a); for (const [col, top] of [[b, 0.2], [c || b, 0.5]]) { g.fillStyle = col; const w = W / n; for (let i = 0; i < n; i += 1) { const x = i * w, tip = H * (top + (i % 2 ? 0.12 : 0)); g.beginPath(); g.moveTo(x - 2, H); g.lineTo(x - 2, H * 0.8); g.quadraticCurveTo(x + w * 0.05, H * (top + 0.25), x + w * 0.6, tip); g.quadraticCurveTo(x + w * 0.75, H * (top + 0.3), x + w + 2, H * 0.8); g.lineTo(x + w + 2, H); g.fill(); } } },
  drip: (g, W, H, [a, b], n = 11, r) => { fill(g, W, H, a); g.fillStyle = b; g.fillRect(0, 0, W, H * 0.24); const w = W / n; for (let i = 0; i < n; i += 1) { const d = H * (0.34 + r() * 0.44); g.fillRect(i * w + w * 0.15, 0, w * 0.6, d); disc(g, i * w + w * 0.45, d, w * 0.3); } },
  web: (g, W, H, [a, b]) => { fill(g, W, H, a); g.strokeStyle = b; g.lineWidth = 4; for (let i = 0; i < 12; i += 1) { g.beginPath(); g.moveTo((i * W) / 12, 0); g.lineTo((i * W) / 12, H); g.stroke(); } for (let j = 1; j < 7; j += 1) for (let i = 0; i < 12; i += 1) { const x = (i * W) / 12, w = W / 12, y = (j * H) / 7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + 15, x + w, y); g.stroke(); } },
  barcode: (g, W, H, [a, b, c], n = 60, r) => { fill(g, W, H, a); let x = 0; while (x < W - 14) { const w = 3 + r() * 10; g.fillStyle = c && r() < 0.15 ? c : b; g.fillRect(x, 0, w, H); x += w + 4 + r() * 9; } },
  hazard: (g, W, H, [a, b, c]) => { fill(g, W, H, a); g.save(); g.beginPath(); g.rect(0, H * 0.27, W, H * 0.46); g.clip(); PATTERNS.diag(g, W, H, [b, c || a], 10); g.restore(); },
  crosses: (g, W, H, [a, b, c], n = 8) => { fill(g, W, H, a); tiles(g, W, H, n, n / 2, (x, y, w, h, i, j) => { g.fillStyle = c && (i + j) % 2 ? c : b; g.fillRect(x + w * 0.4, y + h * 0.18, w * 0.2, h * 0.64); g.fillRect(x + w * 0.18, y + h * 0.4, w * 0.64, h * 0.2); }); },
  petals: (g, W, H, [a, b, c], n = 6) => { fill(g, W, H, a); tiles(g, W, H, n, n / 2, (x, y, w, h) => { const cx = x + w / 2, cy = y + h / 2; g.fillStyle = b; for (let k = 0; k < 5; k += 1) disc(g, cx + Math.cos((k * TAU) / 5) * w * 0.2, cy + Math.sin((k * TAU) / 5) * w * 0.2, w * 0.15); g.fillStyle = c || a; disc(g, cx, cy, w * 0.11); }); },
  cards: (g, W, H, [a, b, c], word = "♠♥♣♦") => { fill(g, W, H, a); g.font = "46px 'Segoe UI Symbol', Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; const s = [...word]; tiles(g, W, H, 8, 4, (x, y, w, h, i, j) => { const k = (i + j * 2) % s.length; g.fillStyle = c && k % 2 ? c : b; g.fillText(`${s[k]}\ufe0e`, x + w / 2, y + h / 2 + 3); }); },
};

// Rare ones: what moves. Each gets (g, W, H, colors, seconds, random) after its pattern.
export const EFFECTS = {
  // the pattern slides round the ball
  flow: { shift: 0.05 },
  fast: { shift: 0.14 },
  // the colors go round the rainbow
  rainbow: { hue: 60 },
  // a soft light in the pattern breathes
  pulse: { over: (g, W, H, c, t) => { g.globalAlpha = 0.22 + 0.22 * Math.sin(t * 2.4); fill(g, W, H, c[1]); g.globalAlpha = 1; } },
  // green-on-black letters fall
  code: { over: (g, W, H, c, t, r) => { fill(g, W, H, c[0]); g.font = "700 24px monospace"; g.textAlign = "center"; const n = 20; for (let i = 0; i < n; i += 1) { const v = 34 + r() * 60, start = r() * H, x = (i + 0.5) * (W / n); for (let k = 0; k < 8; k += 1) { g.globalAlpha = 1 - k / 8; g.fillStyle = k ? c[1] : c[2]; g.fillText(String.fromCharCode(0x30a2 + ((i * 7 + k * 5 + Math.floor(t * 3)) % 80)), x, ((start + t * v - k * 24) % (H + 60) + H + 60) % (H + 60) - 20); } } g.globalAlpha = 1; } },
  // lights twinkle
  sparkle: { over: (g, W, H, c, t, r) => { for (let k = 0; k < 26; k += 1) { const x = r() * W, y = H * (0.12 + r() * 0.76), p = Math.sin(t * (1.2 + r() * 1.6) + r() * 6); if (p > 0) { g.globalAlpha = p; g.fillStyle = c[2] || "#fff"; star(g, x, y, 17 * p, 4, 0.18); } } g.globalAlpha = 1; } },
  // a galaxy turns
  galaxy: { shift: 0.03, over: (g, W, H, c, t, r) => { for (let k = 0; k < 10; k += 1) { const x = r() * W, y = H * (0.2 + r() * 0.6), d = 34 + r() * 46; const l = g.createRadialGradient(x, y, 0, x, y, d); l.addColorStop(0, k % 2 ? c[1] : c[2]); l.addColorStop(1, "transparent"); g.globalAlpha = 0.5 + 0.2 * Math.sin(t + k); g.fillStyle = l; g.fillRect(x - d, y - d, d * 2, d * 2); } g.globalAlpha = 1; } },
  // hot blobs rise
  lava: { over: (g, W, H, c, t, r) => { for (let k = 0; k < 16; k += 1) { const x = r() * W, v = 12 + r() * 22, s = 14 + r() * 24, y = H + 40 - ((r() * H * 1.4 + t * v) % (H + 80)); g.fillStyle = k % 3 ? c[1] : c[2]; wrap(g, W, () => { g.beginPath(); g.ellipse(x + Math.sin(t + k) * 7, y, s, s * (1.1 + 0.2 * Math.sin(t * 1.5 + k)), 0, 0, TAU); g.fill(); }); } } },
  // a bright line scans top to bottom
  scan: { over: (g, W, H, c, t) => { const y = ((t * 0.35) % 1.3 - 0.15) * H, l = g.createLinearGradient(0, y - 34, 0, y + 8); l.addColorStop(0, "transparent"); l.addColorStop(0.85, c[2] || c[1]); l.addColorStop(1, "transparent"); g.globalAlpha = 0.9; fill(g, W, H, l); g.globalAlpha = 1; } },
  // the picture slips sideways now and then
  glitch: { over: (g, W, H, c, t) => { if (t % 2.6 > 0.7) return; const f = Math.floor(t * 9), cv = g.canvas, s = cv.width / W; for (let k = 0; k < 5; k += 1) { const y = ((f * 53 + k * 97) % 100) / 100 * H, h = 12 + ((f + k * 7) % 4) * 8, dx = (((f * 31 + k * 17) % 60) - 30); g.drawImage(cv, 0, y * s, W * s, h * s, dx, y, W, h); } } },
  // rings spread from the icon
  ripple: { over: (g, W, H, c, t) => { g.lineWidth = 7; for (const x of [W / 4, (W * 3) / 4]) for (let k = 0; k < 3; k += 1) { const p = (t * 0.4 + k / 3) % 1; g.globalAlpha = 1 - p; g.strokeStyle = c[2] || c[1]; g.beginPath(); g.arc(x, H / 2, 50 + p * 76, 0, TAU); g.stroke(); } g.globalAlpha = 1; } },
};

export const DESIGNS = {
  // --- one per Attribute, in its color ---
  fusion: ["bubbles", "@", "W", "K", 18], explode: ["splat", "@", "K", "W"], mastery: ["up", "K", "@", "W"],
  // --- general ---
  "broken-vessel": ["cracks", "@", "K", "R"], "mega-melee": ["bolts", "@", "Y", "W"], stagger: ["zigzag", "@", "N", "Y"], poise: ["belt", "@", "W", "N"],
  momentum: ["arrows", "@", "N", "W"], sprint: ["arrows", "@", "F", "Y"], "stubborn-pulse": ["hearts", "@", "R", "W"], "long-fade": ["fade", "@", "K"],
  "calm-beast": ["petals", "@", "W", "Y"], mentor: ["stars", "@", "Y"], carnage: ["drip", "@", "X"], shrapnel: ["confetti", "@", "K", "A"],
  shatterpoint: ["diamonds", "@", "W", "P"], "wm-melee": ["diag", "@", "K", "W"], "wm-firearms": ["bands", "@", "K", "O"], "brutal-fusion": ["bubbles", "K", "@", "O", 20],
  "brutal-explosions": ["splat", "K", "@", "Y"], cascade: ["waves", "@", "P", "W"], "quick-change": ["halves", "@", "C", "W"], adrenaline: ["bolts", "@", "K"],
  "practice-roll": ["dots", "@", "W"], sidestep: ["swirl", "@", "W"], energy: ["bolts", "K", "@", "W"], tanky: ["bricks", "@", "F", "W"],
  "guard-up": ["scales", "@", "E"], counterattack: ["arrows", "@", "K", "R"], committed: ["solid", "@"], "quick-recovery": ["crosses", "@", "W"],
  coiled: ["swirl", "@", "E", "Y"], "thick-hide": ["scales", "@", "F", "L"], opportunist: ["eyes", "@", "W", "K"], "cool-head": ["waves", "@", "C", "W"],
  "slow-panic": ["bubbles", "@", "P", "W", 14], "first-off-the-line": ["check", "@", "K"], "kip-up": ["up", "@", "N"], "hit-the-deck": ["split", "@", "N", "W"],
  "low-guard": ["bands", "@", "N", "", 7], "door-knocker": ["squares", "@", "E", "Y", 8], "pack-mule": ["plaid", "@", "E", "U"], "quick-hands": ["stripes", "@", "W"],
  pickpocket: ["argyle", "@", "K", "Y"], "steady-aim": ["cross", "@", "K", "R"], "clear-eyes": ["eyes", "@", "W", "B"], "shrug-it-off": ["dots", "@", "K", "W", 8],
  "deep-breath": ["bubbles", "@", "W", "C", 12], showstopper: ["stars", "@", "D", "W"], joker: ["diamonds", "P", "@", "L"], vector: ["grid", "K", "@", "Y"],
  anticipation: ["target", "@", "W", "E"], "quick-aim": ["cross", "@", "K"], "killing-edge": ["diag", "K", "@", "W", 6], "custom-strikes": ["confetti", "@", "W", "M", 60],
  jidohanbaiki: ["beach", "@", "W", "M"], "lock-on": ["target", "@", "K", "M"], "ban-hammer": ["hazard", "@", "K", "Y"], "rarity-detector": ["sky", "@", "W", "Y"],
  "one-free-reroll": ["cards", "@", "W", "K", "⚀⚂⚃⚄"], "well-rounded": ["beach", "@", "R", "B"],
  // --- Drone Shepherd: sky blues and warning colors ---
  "ds:lay-of-the-land": ["camo", "G", "E", "F"], "ds:tiny-guns": ["dots", "S", "K", "", 16], "ds:distractions": ["confetti", "W", "M", "C", 90], "ds:hush-rotors": ["swirl", "N", "A"],
  "ds:doorstep-delivery": ["squares", "U", "E", "", 8], "ds:eye-in-the-sky": ["eyes", "C", "W", "N"], "ds:chameleon-shell": ["scales", "L", "T", "O"], "ds:messenger": ["diag", "W", "R", "B", 10],
  "ds:relay-chain": ["circuit", "N", "C", "W"], "ds:advanced-lift": ["up", "C", "W"], "ds:flock-plus": ["crosses", "B", "W"], "ds:long-leash": ["waves", "U", "R"],
  "ds:fetch": ["dots", "L", "W", "F", 8], "ds:spotter-drone": ["target", "W", "O", "K"], "ds:smoke-drop": ["camo", "A", "S", "W"], "ds:heat-count": ["fade", "P", "Y", "R"],
  "ds:kamikaze-drone": ["target", "R", "W", "X"], "ds:gun-drone": ["bands", "A", "Y", "K"], "ds:overwatch": ["web", "N", "Y"], "ds:emp-burst": ["bolts", "N", "C", "W"],
  "ds:wireless-takeover": ["waves", "K", "G", "L", 3], "ds:drone-shield": ["hex", "B", "C", "W"], "ds:swarm-strike": ["hex", "K", "Y", "O"], "ds:hunter-killer": ["squares", "K", "R", ""],
  "ds:sky-lift": ["fade", "B", "W", "C"],
  // --- Cyborg Ninja: black, silver, neon ---
  "cn:hidden-holsters": ["stripes", "K", "A", "", 6], "cn:heat-vision": ["fade", "N", "Y", "M"], "cn:natural-square-armor": ["squares", "S", "A", "W"], "cn:hurt-me-more": ["cracks", "K", "R", "M", 20],
  "cn:blade-deflect": ["diag", "S", "K", "M", 5],
  // --- Chaos Engineer: clashing colors ---
  "ce:coin-flip": ["split", "D", "S", "W"], "ce:planted-glitch": ["static", "K", "G", "M"], "ce:lost-in-a-crowd": ["dots", "A", "S", "O", 18], "ce:hard-to-read": ["text", "W", "A", "K", "?&#"],
  "ce:pointless-errand": ["arrows", "O", "W", "B"], "ce:second-guess": ["text", "P", "Y", "W", "?"], "ce:butterfly-effect": ["petals", "K", "C", "M"], "ce:snow-screen": ["static", "W", "K", "A"],
  "ce:signal-jam": ["zigzag", "K", "M", "Y"], "ce:too-weird-to-doubt": ["swirl", "L", "M", "P"], "ce:lucky-sevens": ["text", "G", "W", "Y", "7"], "ce:false-trail": ["arrows", "E", "U"],
  "ce:wildcard": ["cards", "W", "K", "R"], "ce:flash-crowd": ["stars", "M", "Y", "C"], "ce:change-of-plans": ["halves", "T", "O", "K"], "ce:kismet": ["sky", "P", "I", "Y"],
  "ce:blackout": ["solid", "K"], "ce:agent-of-chaos": ["splat", "W", "P", "L", 20], "ce:black-swan": ["scales", "K", "A", "X"], "ce:unpredictable": ["plaid", "M", "L", "K"],
  "ce:network-discount": ["text", "K", "G", "L", "%"], "ce:inverted-outcome": ["check", "W", "K", "", 8], "ce:luck-snowball": ["dots", "B", "W", "C"], "ce:double-or-nothing": ["text", "R", "W", "Y", "×2"],
  "ce:critical-mass": ["hazard", "K", "Y", "K"], "ce:weighted-dice": ["cards", "R", "W", "", "⚅⚅⚄"],
  // --- Black Courier: parcels, tape, money ---
  "bc:prime-perks": ["belt", "B", "Y", "W"], "bc:back-alleys": ["bricks", "X", "K"], "bc:dead-drops": ["drip", "A", "K"], "bc:package-sense": ["plaid", "U", "E", "R"],
  "bc:no-questions-asked": ["text", "K", "W", "", "?"], "bc:customs-clearance": ["hazard", "W", "R", "B"], "bc:vouched-for": ["hearts", "W", "M"], "bc:off-the-books": ["bands", "W", "B", "R", 9],
  "bc:express-lane": ["arrows", "K", "Y"], "bc:loyalty-card": ["stars", "R", "Y"], "bc:second-opinion": ["halves", "W", "T"], "bc:wholesale": ["barcode", "W", "K"],
  "bc:hot-delivery": ["flames", "K", "R", "Y"], "bc:smugglers-pockets": ["plaid", "F", "K", "Y"], "bc:getaway-driver": ["check", "Y", "K", "", 16], "bc:fence": ["argyle", "S", "A", "W"],
  "bc:care-package": ["crosses", "W", "R"], "bc:repair-kit": ["hex", "O", "K"], "bc:special-delivery": ["belt", "R", "W", "D"], "bc:black-market-arsenal": ["camo", "K", "X", "A"],
  "bc:return-to-sender": ["diag", "U", "B", "R", 12], "bc:express-shipping": ["bolts", "O", "W"], "bc:untouchable-cargo": ["grid", "S", "K", "", 12], "bc:bulk-order": ["bricks", "D", "E"],
  "bc:aftermarket": ["circuit", "O", "K", "W"], "bc:exchange-rate": ["text", "F", "L", "D", "$¥€"],
  // --- Signal Hunter: screens, graphs, evidence ---
  "sh:cold-read": ["fade", "W", "C", "S"], "sh:footprints": ["dots", "E", "U", "", 12], "sh:paper-trail": ["bands", "U", "A", "", 9], "sh:face-in-the-crowd": ["dots", "N", "S", "Y", 14],
  "sh:signal-map": ["circuit", "F", "L", "Y"], "sh:hard-questions": ["text", "R", "K", "W", "?!"], "sh:deep-profile": ["target", "N", "C", "B"], "sh:triangulate": ["zigzag", "T", "W", "K", 5],
  "sh:composed": ["belt", "T", "N", "W"], "sh:talk-them-through": ["waves", "I", "M", "W", 7], "sh:plate-reader": ["text", "Y", "K", "", "A7K"], "sh:tell-tale": ["eyes", "R", "W", "K"],
  "sh:habits": ["stripes", "T", "K", "W", 12], "sh:mark": ["cross", "W", "R"], "sh:predictive-model": ["grid", "N", "B", "C"], "sh:the-opening": ["split", "K", "Y"],
  "sh:call-out": ["splat", "Y", "R"], "sh:nerve-read": ["cracks", "I", "R", "P"], "sh:counter-read": ["check", "B", "W"], "sh:kill-window": ["cross", "K", "R", "W"],
  "sh:replay": ["stripes", "B", "K", "C", 14], "sh:background-check": ["check", "S", "W", "", 20], "sh:outcome-foresight": ["eyes", "P", "Y", "K"], "sh:read-receipts": ["text", "B", "W", "C", "✓✓"],
  "sh:leaked-script": ["barcode", "U", "K", "R"],
  // --- Ghost Eyes: pale blue, things that aren't quite there ---
  "ge:blind-spot": ["target", "@", "K", "K"], "ge:static-touch": ["static", "@", "W", "N"], "ge:lucky-glitch": ["static", "N", "@", "L", 20], "ge:unobserved": ["eyes", "K", "@", "N"],
  "ge:afterimage": ["stripes", "@", "W", "C", 16], "ge:unwritten": ["bands", "W", "@", "", 8], "ge:probability-bend": ["waves", "@", "P", "N", 4], "ge:door-that-wasnt-there": ["squares", "N", "@", "K", 6],
  "ge:erase-witness": ["confetti", "@", "W", "S", 60], "ge:collapse": ["target", "K", "@", "P"], "ge:mandela-teleport": ["halves", "@", "P", "W"], "ge:mandela-catalog": ["squares", "@", "W", "P"],
  "ge:mandela-effect": ["split", "@", "M", "W"], "ge:retroactive-null": ["arrows", "N", "@", "W"], "ge:overwrite": ["solid", "K", "@", "W"], "ge:nullification": ["sky", "K", "@", "P"],
  "ge:superior-reverence": ["petals", "@", "D", "W"], "ge:unseen-movement": ["fade", "K", "@", "N"],
};
export const FX = {
  vector: ["rainbow", "scan"], joker: ["flow", "sparkle"], showstopper: ["sparkle"], "well-rounded": ["rainbow"], jidohanbaiki: ["fast"], cascade: ["flow"], mastery: ["pulse"],
  "ds:hunter-killer": ["scan"], "ds:swarm-strike": ["fast"], "cn:hurt-me-more": ["pulse"], "ce:agent-of-chaos": ["rainbow"], "ce:black-swan": ["sparkle"], "ce:unpredictable": ["glitch"],
  "ce:critical-mass": ["lava"], "bc:black-market-arsenal": ["scan"], "sh:kill-window": ["ripple"], "sh:outcome-foresight": ["pulse"],
  "ge:overwrite": ["code"], "ge:nullification": ["galaxy"], "ge:collapse": ["ripple"], "ge:mandela-effect": ["glitch"], "ge:retroactive-null": ["flow"], "ge:superior-reverence": ["sparkle"],
};
// Quick Aim I to V, Coin Flip II... look like their first one.
export const FAMILY = (kind) => (DESIGNS[kind] ? kind : String(kind).replace(/-\d$/, ""));
export const isMoving = (kind) => Boolean(FX[FAMILY(kind)]);

// Paint one ball's skin (W × H, twice as wide as tall). own: the Ability's color; icon: a picture already tinted; t: seconds.
export function paintBall(g, W, H, kind, own, icon = null, t = 0) {
  const id = FAMILY(kind), [pattern, ...rest] = DESIGNS[id] || ["solid", "@"];
  const cols = rest.slice(0, 3).map((c) => (c === "@" ? own : COLORS[c])), option = rest[3] || undefined, fx = (FX[id] || []).map((n) => EFFECTS[n]);
  g.save(); g.setTransform(W / 512, 0, 0, H / 256, 0, 0);
  const hue = fx.find((f) => f.hue)?.hue;
  g.filter = "none";
  PATTERNS[pattern](g, 512, 256, cols, option, seeded(id));
  const shift = fx.reduce((s, f) => s + (f.shift || 0), 0) * t % 1;
  if (shift) { const c = paintBall.copy ||= g.canvas.ownerDocument.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").drawImage(g.canvas, 0, 0); g.drawImage(c, shift * 512, 0, 512, 256); g.drawImage(c, (shift - 1) * 512, 0, 512, 256); }
  for (const f of fx) f.over?.(g, 512, 256, cols, t, seeded(`${id}*`));
  if (hue) { g.globalCompositeOperation = "hue"; const l = g.createLinearGradient(0, 0, 512, 0), off = (t * hue) % 360; for (let k = 0; k <= 12; k += 1) l.addColorStop(k / 12, `hsl(${(off + k * 30) % 360} 95% 58%)`); fill(g, 512, 256, l); g.globalCompositeOperation = "source-over"; }
  // The Ability's icon on both sides, on a dark disc so every color reads.
  const ring = cols[0] === COLORS.K || cols[0] === COLORS.N ? cols[1] || own : cols[0];
  for (const x of [128, 384]) { g.fillStyle = ring; disc(g, x, 128, 54); g.fillStyle = "#0b0e14"; disc(g, x, 128, 49); if (icon) g.drawImage(icon, x - 37, 91, 74, 74); }
  g.restore();
}
