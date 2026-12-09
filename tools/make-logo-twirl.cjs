// The twirling V for TikTok videos (Jason, 2026-12-09: "an animated version that twirls around every 3 seconds"),
// as clear-background PNG frames: one full spin around the up-down axis (0.9 s, eased like the preview's
// cubic-bezier(.45, 0, .25, 1)), then a rest, every 3 s. 30 fps, 90 frames, loops.
// Run: node tools/make-logo-twirl.cjs <out folder> [size=512]
const fs = require("fs"), zlib = require("zlib"), path = require("path");
const out = process.argv[2], S = Number(process.argv[3]) || 512;
fs.mkdirSync(out, { recursive: true });
const poly = (d) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]);
// The app icon's V (tools/make-app-icon.cjs).
const V = poly("M-8 -12 L25 3 L44 66 L63 3 L96 -12 L54 102 L44 132 L34 102 Z");
const VLINE = poly("M-8 -12 L96 -12 L90.5 -9.5 L-2.5 -9.5 Z");
const VCUT = poly("M43.15 60 L44.85 60 L44.85 133 L43.15 133 Z");
const GREEN = [0x4a, 0xde, 0x80];
const FPS = 30, LOOP = 3, SPIN = 0.9;
// cubic-bezier(.45, 0, .25, 1)
function ease(t) {
  const [x1, y1, x2, y2] = [0.45, 0, 0.25, 1];
  const bx = (s) => 3 * (1 - s) ** 2 * s * x1 + 3 * (1 - s) * s * s * x2 + s ** 3;
  const by = (s) => 3 * (1 - s) ** 2 * s * y1 + 3 * (1 - s) * s * s * y2 + s ** 3;
  let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (bx(m) < t) lo = m; else hi = m; }
  return by((lo + hi) / 2);
}
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const inV = (x, y) => (inside(V, x, y) && !inside(VCUT, x, y)) || inside(VLINE, x, y);
// Shape space: centre of the V's box at (44, 60); it's 104 wide and 144 tall. It fills 80% of the frame's height.
const CX = 44, CY = 60, k = (S * 0.8) / 144, P = 2.67 * 150; // perspective, in shape units (CSS 400px on a 150px box)
const N = 3; // samples per pixel side
function frame(theta) {
  const c = Math.cos(theta), s = Math.sin(theta);
  const a = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let hit = 0;
    for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
      // screen point → shape point: undo the perspective of a plane turned by theta around the vertical axis
      const X = (x + (sx + 0.5) / N - S / 2) / k, Y = (y + (sy + 0.5) / N - S / 2) / k;
      // a plane point u (across) sits at depth u*s; it shows at X = u*c*P/(P - u*s)  →  u = X*P / (c*P + X*s)
      const den = c * P + X * s;
      if (Math.abs(den) < 1e-6) continue;
      const u = (X * P) / den, f = P / (P - u * s);
      if (inV(CX + u, CY + Y / f)) hit++;
    }
    a[y * S + x] = hit / (N * N);
  }
  return a;
}
// soft shadow under it (like the preview's drop-shadow): the shape's alpha, blurred, shifted down a little
function shadow(a) {
  const r = Math.max(1, Math.round(S / 80)), off = Math.round(S / 100);
  const blur = (src, horiz) => { const dst = new Float32Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let sum = 0, n = 0; for (let d = -r; d <= r; d++) { const xx = horiz ? x + d : x, yy = horiz ? y : y + d; if (xx >= 0 && yy >= 0 && xx < S && yy < S) sum += src[yy * S + xx]; n++; } dst[y * S + x] = sum / n; } return dst; };
  const b = blur(blur(a, true), false), sh = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) sh[y * S + x] = y - off >= 0 ? b[(y - off) * S + x] * 0.55 : 0;
  return sh;
}
function crcTable() { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let q = 0; q < 8; q++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; }
const CRC = crcTable(); const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const cc = Buffer.alloc(4); cc.writeUInt32BE(crc(td)); return Buffer.concat([len, td, cc]); };
function png(a, sh) {
  const raw = Buffer.alloc((S * 4 + 1) * S);
  for (let y = 0; y < S; y++) {
    raw[y * (S * 4 + 1)] = 0;
    for (let x = 0; x < S; x++) {
      const i = y * S + x, fa = a[i], sa = sh[i] * (1 - fa), alpha = fa + sa;
      const o = y * (S * 4 + 1) + 1 + x * 4;
      for (let ch = 0; ch < 3; ch++) raw[o + ch] = alpha > 0 ? Math.round((GREEN[ch] * fa) / alpha) : 0; // shadow is black
      raw[o + 3] = Math.round(alpha * 255);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
const frames = FPS * LOOP;
let still = null;
for (let n = 0; n < frames; n++) {
  const t = n / FPS;
  const spinning = t < SPIN;
  const file = path.join(out, `twirl_${String(n).padStart(3, "0")}.png`);
  if (!spinning && still) { fs.writeFileSync(file, still); continue; }
  const theta = spinning ? 2 * Math.PI * ease(t / SPIN) : 0;
  const a = frame(theta), buf = png(a, shadow(a));
  if (!spinning) still = buf;
  fs.writeFileSync(file, buf);
}
console.log(`${frames} frames, ${S}x${S}, in ${out}`);
