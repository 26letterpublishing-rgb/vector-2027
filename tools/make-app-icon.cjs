// Draws the app icon PNGs: the VECTOR logo's V, straightened (same shapes as public/app-icon-preview.html).
// Run: node tools/make-app-icon.cjs public/assets/app-icon   (Jason approved this V on 2026-12-09: "Yes, swap it")
const fs = require("fs"), zlib = require("zlib"), path = require("path");
const out = process.argv[2];
const poly = (d) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]);
const V = poly("M-8 -12 L25 3 L44 66 L63 3 L96 -12 L54 102 L44 132 L34 102 Z");
const VLINE = poly("M-8 -12 L96 -12 L90.5 -9.5 L-2.5 -9.5 Z");
const VCUT = poly("M43.15 60 L44.85 60 L44.85 133 L43.15 133 Z");
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const pts = [...V, ...VLINE];
const bx0 = Math.min(...pts.map((p) => p[0])), bx1 = Math.max(...pts.map((p) => p[0])), by0 = Math.min(...pts.map((p) => p[1])), by1 = Math.max(...pts.map((p) => p[1]));
const GREEN = [0x4a, 0xde, 0x80];
function crcTable() { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; }
const CRC = crcTable(); const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
function png(s) {
  const w = bx1 - bx0, h = by1 - by0, k = (s * (s >= 120 ? 0.66 : 0.82)) / Math.max(w, h);
  const ox = s / 2 - (bx0 + w / 2) * k, oy = s / 2 - (by0 + h / 2) * k;
  const N = 4, raw = Buffer.alloc((s * 3 + 1) * s);
  const grid = s >= 120, gw = Math.max(1, s / 512);
  for (let y = 0; y < s; y++) {
    raw[y * (s * 3 + 1)] = 0;
    for (let x = 0; x < s; x++) {
      let hit = 0;
      for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
        const X = (x + (sx + 0.5) / N - ox) / k, Y = (y + (sy + 0.5) / N - oy) / k;
        if ((inside(V, X, Y) && !inside(VCUT, X, Y)) || inside(VLINE, X, Y)) hit++;
      }
      const a = hit / (N * N);
      let bg = [0, 0, 0];
      if (grid) { // faint grid every 1/8th, like the menu's terminal background
        const near = (v) => { const p = (v * 8) / s; const d = Math.abs(p - Math.round(p)) * (s / 8); return Math.round(p) > 0 && Math.round(p) < 8 && d < gw / 2 + 0.5; };
        if (near(x + 0.5) || near(y + 0.5)) bg = GREEN.map((c) => Math.round(c * 0.07));
      }
      const o = y * (s * 3 + 1) + 1 + x * 3;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(bg[i] * (1 - a) + GREEN[i] * a);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(s, 0); ihdr.writeUInt32BE(s, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
for (const s of [512, 192, 180, 32]) { const f = path.join(out, `icon-${s}.png`); fs.writeFileSync(f, png(s)); console.log(f, fs.statSync(f).size); }
