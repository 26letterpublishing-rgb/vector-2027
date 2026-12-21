// The game show hallucination (Jason, 2026-12-21): a small question mark fades in at the bottom right for 5 minutes.
// Ignored, it fades away. Tapped: a game show, "Wheel of Fortune" with "mis" scrawled in above a "v", a creepy cloaked
// host, and a wheel with four icons. What it lands on is real: goblet +50 Karma, heart +3 Reverence, skull +1 Death Save
// difficulty for good. The dagger isn't: it stabs the screen, red, Game Over, a glitch, and everything is back to normal.
// One canvas draws it all (easy on phones); the sounds and icons are in misfortune-parts.js.
import { sounds, ICONS, path, grad } from "./misfortune-parts.js";

export const PRIZES = ["goblet", "heart", "skull", "dagger"];
export const MARK_MS = 5 * 60000;
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (k) => k * k * (3 - 2 * k);
const out3 = (k) => 1 - (1 - k) ** 3;
const back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const mixN = (a, b, k) => a + (b - a) * k;

// ------------------------------------------------------------ the question mark ---
// Resolves true when it's tapped, false when nobody did and it faded away. While hide() is true (a fight) it's gone and
// its time stands still, as it does while the page isn't showing.
export function questionMark({ ms = MARK_MS, fade = 4000, hide = () => false } = {}) {
  return new Promise((resolve) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "ds-own"; b.textContent = "?"; b.setAttribute("aria-label", "Question mark");
    b.style.cssText = `position:fixed;right:calc(4px + env(safe-area-inset-right));bottom:calc(4px + env(safe-area-inset-bottom));width:46px;height:46px;z-index:1900;padding:0;background:none;border:0;box-shadow:none;color:#e9d9ff;font:700 24px Georgia,serif;text-shadow:0 0 8px #b58cff,0 1px 2px #000;opacity:0;transition:opacity ${fade}ms ease;cursor:pointer`;
    document.body.append(b);
    requestAnimationFrame(() => requestAnimationFrame(() => { b.style.opacity = "0.75"; }));
    let left = ms, last = Date.now();
    const end = (hit) => { clearInterval(iv); b.remove(); resolve(hit); };
    const iv = setInterval(() => {
      const dt = Math.min(1500, Date.now() - last); last = Date.now();
      const away = hide(); b.style.display = away ? "none" : "";
      if (away || document.hidden) return;
      left -= dt;
      if (left <= fade) b.style.opacity = "0";
      if (left <= 0) end(false);
    }, 250);
    b.addEventListener("click", () => end(true));
  });
}

const WEDGE = { goblet: ["#d79a1c", "#6d4306"], heart: ["#d43a8c", "#5c0c3b"], skull: ["#5d7a80", "#1c2b30"], dagger: ["#7a45c4", "#28104d"] };
const SAY = { goblet: "A drink, on the house.", heart: "How generous of us.", skull: "Oh, dear. Oh, dear, dear.", dagger: "My favorite." };
const WIN = { goblet: ["+50 KARMA", "#ffd95a"], heart: ["+3 REVERENCE", "#ff8cc8"], skull: ["DEATH SAVE DIFFICULTY +1", "#d5e6dd"] };
// The popup that explains it (Jason, 2026-12-21): [heading, what happens]. The dagger has none: it just comes
const TELL = {
  goblet: ["THE GOLD GOBLET", "You gain 50 Karma."],
  heart: ["THE HEART", "You gain 3 Reverence. You can hold up to 10."],
  skull: ["THE SKULL", "Every Death Save you roll is now 1 harder. This is permanent."],
};
const TELL_MS = 45000; // *it closes by itself after this long, so nobody is ever stuck
const FONT = "Rockwell, 'Rockwell Nova', 'Roboto Slab', Georgia, serif";
// The scrawl: "mis", then the "v" below it, as pen strokes
const SCRAWL = [
  // a lowercase m: down the stem, back up, two round humps
  [[1, 19], [2, 30], [2, 43], [2, 32], [5, 23], [10, 19], [15, 21], [17, 28], [17, 42], [17, 31], [20, 23], [26, 19], [31, 21], [34, 28], [34, 39], [37, 43]],
  [[48, 24], [47, 42]], [[50, 9], [51, 12]],
  [[82, 20], [76, 16], [69, 17], [66, 23], [70, 28], [78, 31], [82, 36], [79, 42], [71, 45], [63, 41]],
  [[34, 58], [49, 86], [66, 54]],
];
const PEN = (s) => s.length * 0.06, LIFT = 0.13;
const HEART = "M0 42 C-20 24 -46 8 -46 -15 C-46 -33 -33 -43 -20 -43 C-10 -43 -3 -37 0 -29 C3 -37 10 -43 20 -43 C33 -43 46 -33 46 -15 C46 8 20 24 0 42 Z";
// Seconds: the letters start, the scrawl starts, the logo shrinks and the curtains open, the wheel is ready
const T_LETTERS = 0.9, T_SCRAWL = 4.6, T_SHRINK = 9.3, T_READY = 12.3;

// ------------------------------------------------------------ the show ---
// audio: { ctx, out }. land: a prize to land on (otherwise all four are equally likely). calm: no flashing.
// onPrize(id) fires when the wheel stops. drop(): the show leaves at once when this says so (a fight started).
// Resolves once it's over and gone: the prize, or null if it was dropped before the wheel stopped.
export function misfortune({ audio = null, land = null, calm = false, onPrize = () => {}, drop = () => false, hostSpinsMs = 60000 } = {}) {
  const cv = document.createElement("canvas"); cv.className = "misfortune-layer ds-own";
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9850;touch-action:none;cursor:pointer";
  document.body.append(cv);
  const g = cv.getContext("2d"), snd = sounds(audio?.ctx, audio?.out);
  let W, H, D, u, cx, wy, R, wheel = null, logoY;
  let now = performance.now(), t0 = now, last = now, mode = "intro", m0 = 0, angle = 0.3, flap = 0, lastPeg = 0, prize = null, spin = null;
  let sparks = [], coins = [], snap = null, crackLines = null, bands = [], bandsAt = 0, done = false, raf = 0, held = 0, button = null, landed = false, loose = false, shards = null, resolveShow;
  const cues = new Set(), cue = (id, when, fn) => { if (when && !cues.has(id)) { cues.add(id); fn(); } };
  const go = (m) => { mode = m; m0 = now; };
  const over = new Promise((r) => { resolveShow = r; });

  function size() {
    W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, 2, 2000 / Math.max(W, H)); cv.width = W * D; cv.height = H * D;
    u = Math.min(W / 390, H / 760); cx = W / 2; R = Math.min(W * 0.44, H * 0.235); wy = H - R - Math.max(40, H * 0.08); logoY = 62 * u + Math.max(16, H * 0.025);
    paintWheel();
  }
  // The dagger as a picture (and its black outline: the hole it leaves in the wheel)
  const blade = document.createElement("canvas"), hole = document.createElement("canvas"), BK = 9;
  for (const c of [blade, hole]) { c.width = c.height = 120 * BK; const b = c.getContext("2d"); b.save(); b.scale(BK, BK); b.translate(60, 60); ICONS.dagger(b); b.restore(); if (c === hole) { b.globalCompositeOperation = "source-in"; b.fillStyle = "#000"; b.fillRect(0, 0, c.width, c.height); } }
  // Drawn in thin slices so it can turn in depth: tilt 0 lies flat, more points it at the viewer. x, y: its tip.
  function dagger3d(x, y, rot, s, tilt, alpha = 1) {
    const n = s > 3 ? 140 : 48, len = 102, far = 90, cos = Math.cos(tilt), sin = Math.sin(tilt), at = (d) => far / (far + d * sin);
    g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(rot); g.scale(s, s);
    for (let i = n; i > 0; i -= 1) { // the far end first
      const a = (i * len) / n, b = ((i - 1) * len) / n, y0 = -a * cos * at(a), y1 = -b * cos * at(b), w = 120 * at((a + b) / 2);
      g.drawImage(blade, 0, (109 - a) * BK, 120 * BK, (a - b) * BK, -w / 2, y0, w, y1 - y0 + 0.35);
    }
    g.restore();
  }
  function paintWheel() { // drawn once; a spin only turns it
    wheel = document.createElement("canvas"); const S = Math.ceil((R + 14) * 2 * D); wheel.width = wheel.height = S;
    const w = wheel.getContext("2d"); w.translate(S / 2, S / 2); w.scale(D, D);
    PRIZES.forEach((id, i) => {
      const a = (i * TAU) / 4 - Math.PI / 2 - TAU / 8, [c1, c2] = WEDGE[id];
      const k = w.createRadialGradient(0, 0, R * 0.12, 0, 0, R); k.addColorStop(0, c2); k.addColorStop(1, c1);
      w.fillStyle = k; w.beginPath(); w.moveTo(0, 0); w.arc(0, 0, R * 0.93, a, a + TAU / 4); w.closePath(); w.fill();
      w.save(); w.globalAlpha = 0.1; w.fillStyle = "#fff"; for (let s = 0; s < 6; s += 2) { w.beginPath(); w.moveTo(0, 0); w.arc(0, 0, R * 0.93, a + (s * TAU) / 24, a + ((s + 1) * TAU) / 24); w.fill(); } w.restore();
    });
    PRIZES.forEach((id, i) => {
      const a = (i * TAU) / 4 - Math.PI / 2 - TAU / 8;
      w.strokeStyle = "#ffd95a"; w.lineWidth = 3; w.beginPath(); w.moveTo(0, 0); w.lineTo(Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93); w.stroke();
      w.save(); w.rotate((i * TAU) / 4); w.translate(0, -R * 0.56); const s = R * 0.0058; w.scale(s, s); w.shadowColor = "rgba(0,0,0,.7)"; w.shadowBlur = 14; if (id === "dagger" && loose) { w.shadowBlur = 0; w.globalAlpha = 0.6; w.drawImage(hole, -60, -60, 120, 120); } else ICONS[id](w); w.restore();
    });
    w.lineWidth = R * 0.085; w.strokeStyle = grad(w, -R, -R, R, R, "#fff2b0", "#c98a16", "#5f3a05", "#e8b23a"); w.beginPath(); w.arc(0, 0, R * 0.965, 0, TAU); w.stroke();
    w.lineWidth = 1.5; w.strokeStyle = "#2e1a02"; for (const r of [0.92, 1.008]) { w.beginPath(); w.arc(0, 0, R * r, 0, TAU); w.stroke(); }
    for (let i = 0; i < 24; i += 1) { const a = (i * TAU) / 24 + TAU / 48; w.fillStyle = "#fff8dc"; w.strokeStyle = "#4a2c04"; w.beginPath(); w.arc(Math.cos(a) * R * 0.965, Math.sin(a) * R * 0.965, R * 0.022, 0, TAU); w.fill(); w.stroke(); }
    const hub = w.createRadialGradient(-R * 0.04, -R * 0.05, 1, 0, 0, R * 0.15); hub.addColorStop(0, "#fff8d0"); hub.addColorStop(0.5, "#d39a22"); hub.addColorStop(1, "#4e2f04");
    w.fillStyle = hub; w.beginPath(); w.arc(0, 0, R * 0.14, 0, TAU); w.fill(); w.strokeStyle = "#2e1a02"; w.stroke();
  }

  // ---- pieces ----
  const text = (s, x, y, px, fill, { stroke = null, lw = 4, maxW = W * 0.92, font = FONT, weight = 900 } = {}) => {
    g.save(); g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${weight} ${px}px ${font}`;
    const w = g.measureText(s).width; if (w > maxW) g.font = `${weight} ${(px * maxW) / w}px ${font}`;
    if (stroke) { g.lineJoin = "round"; g.lineWidth = lw; g.strokeStyle = stroke; g.strokeText(s, x, y); }
    g.fillStyle = fill; g.fillText(s, x, y); g.restore();
  };
  const cover = (color, alpha) => { if (alpha <= 0) return; g.save(); g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(0, 0, W, H); g.restore(); };
  function curtains(open) { // 0 shut, 1 open
    const w = mixN(W / 2 + 6, Math.max(12, (W - R * 2.1) / 2), smooth(open)), folds = 7, fw = w / folds;
    for (const side of [-1, 1]) for (let i = 0; i < folds; i += 1) {
      const x = side < 0 ? i * fw : W - (i + 1) * fw, sway = Math.sin(now / 900 + i) * 2 * (1 - open);
      g.fillStyle = grad(g, x, 0, x + fw, 0, "#1c0630", "#6d1f9a", "#3a0d58", "#13031f"); g.fillRect(x + sway - 1, 0, fw + 2, H);
    }
    if (open < 1) { g.save(); g.globalAlpha = 1 - open * 0.6; g.fillStyle = grad(g, 0, 0, 0, H, "rgba(0,0,0,.15)", "rgba(0,0,0,0)", "rgba(0,0,0,.65)"); g.fillRect(0, 0, W, H); g.restore(); }
  }
  function rays(y, alpha) {
    g.save(); g.translate(cx, y); g.rotate(now / 5200); g.globalAlpha = alpha; const L = Math.hypot(W, H);
    for (let i = 0; i < 18; i += 1) { g.fillStyle = i % 2 ? "#ffcf42" : "#d600a6"; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, L, (i * TAU) / 18, ((i + 0.5) * TAU) / 18); g.fill(); }
    g.restore();
  }
  function bulbs(w, h, power) { // chasing lights round a sign, in its own space
    const list = [], n = Math.round(w / 24), m = Math.round(h / 24), x = -w / 2, y = -h / 2;
    for (let i = 0; i <= n; i += 1) list.push([x + (w * i) / n, y]);
    for (let i = 1; i <= m; i += 1) list.push([x + w, y + (h * i) / m]);
    for (let i = n - 1; i >= 0; i -= 1) list.push([x + (w * i) / n, y + h]);
    for (let i = m - 1; i > 0; i -= 1) list.push([x, y + (h * i) / m]);
    const beat = calm ? 0 : Math.floor(now / 160);
    list.forEach(([a, b], i) => {
      const lit = power * (calm ? 0.8 : (i + beat) % 3 ? 0.35 : 1);
      g.fillStyle = `rgba(255,214,90,${0.25 * lit})`; g.beginPath(); g.arc(a, b, 9, 0, TAU); g.fill();
      g.fillStyle = lit > 0.5 ? "#fff6cf" : lit > 0.1 ? "#c98a16" : "#3a2a12"; g.beginPath(); g.arc(a, b, 3.6, 0, TAU); g.fill();
    });
  }
  function logo(t, y, k, power) { // t: seconds since the letters started
    g.save(); g.translate(cx, y); g.scale(k * u, k * u);
    g.fillStyle = "rgba(18,4,34,.88)"; g.beginPath(); g.roundRect(-178, -118, 356, 236, 18); g.fill(); g.strokeStyle = "#ffcf42"; g.lineWidth = 3; g.stroke();
    bulbs(356, 236, power);
    g.textAlign = "center"; g.textBaseline = "alphabetic"; g.lineJoin = "round";
    let n = 0, gap = null;
    for (const [word, base, px, maxW] of [["WHEEL", -22, 96, 312], ["OF FORTUNE", 90, 62, 330]]) {
      const extra = word.includes(" ") ? 26 : 0; let size2 = px;
      const wide = (c) => (c === " " ? extra : g.measureText(c).width), full = () => [...word].reduce((s, c) => s + wide(c), 0);
      g.font = `900 ${px}px ${FONT}`;
      if (full() > maxW) { size2 = (px * (maxW - extra)) / (full() - extra); g.font = `900 ${size2}px ${FONT}`; }
      let x = -full() / 2;
      for (const c of word) {
        const cw = wide(c);
        if (c === " ") { gap = [x + cw / 2, base]; x += cw; continue; }
        const p = span(t, n * 0.15, n * 0.15 + 0.42); n += 1;
        if (p > 0) {
          const s = Math.max(0.01, back(p));
          g.save(); g.translate(x + cw / 2, base - (1 - out3(p)) * 160); g.scale(s, s); g.rotate((1 - p) * 0.6);
          g.fillStyle = "#5a0b52"; for (let e = 7; e > 0; e -= 1) g.fillText(c, e * 0.6, e);
          g.strokeStyle = "#2a0430"; g.lineWidth = 7; g.strokeText(c, 0, 0);
          g.fillStyle = power < 0.5 ? grad(g, 0, -size2 * 0.75, 0, 4, "#b8923c", "#6b4308") : grad(g, 0, -size2 * 0.75, 0, 4, "#fffbe0", "#ffd84a", "#f08c12"); g.fillText(c, 0, 0);
          g.restore();
        }
        x += cw;
      }
    }
    const wt = t + T_LETTERS - T_SCRAWL;
    if (wt > 0 && gap) {
      g.save(); g.translate(gap[0] - 49, gap[1] - 92); g.rotate(-0.05); g.lineCap = "round";
      let from = 0;
      for (const s of SCRAWL) {
        const p = clamp((wt - from) / PEN(s)) * (s.length - 1); from += PEN(s) + LIFT; if (p <= 0) continue;
        for (const [col, lw] of [["#1b0216", 12], ["#ff2f9c", 7], ["#ffb0dc", 1.6]]) {
          g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(...s[0]);
          for (let i = 1; i <= Math.ceil(p); i += 1) { const q = Math.min(1, p - i + 1), a = s[i - 1], b = s[i]; g.lineTo(mixN(a[0], b[0], q), mixN(a[1], b[1], q)); }
          g.stroke();
        }
      }
      const drip = span(wt, 1.6, 6);
      if (drip) { g.strokeStyle = "#ff2f9c"; g.lineWidth = 2.6; for (const [a, b, l] of [[79, 42, 20]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(a, b + l * drip); g.stroke(); } }
      g.restore();
    }
    g.restore();
  }
  // The host: a hood, two pale eyes, sometimes teeth, and long fingers on the wheel.
  function host(rise, look, grin, lean = 0) {
    const s = (R / 150) * (1 + lean * 0.25), y = wy - R * 1.5 + (1 - rise) * H * 0.6 + Math.sin(now / 1500) * 4 + lean * 26;
    g.save(); g.translate(cx + Math.sin(now / 2300) * 3, y); g.scale(s, s);
    const body = path("M0 -104 C-14 -98 -58 -78 -70 -20 C-76 14 -72 34 -84 52 C-130 74 -168 120 -192 700 L192 700 C168 120 130 74 84 52 C72 34 76 14 70 -20 C58 -78 22 -92 0 -104 Z");
    g.shadowColor = "rgba(150,90,255,.55)"; g.shadowBlur = 26; g.fillStyle = grad(g, -150, -60, 150, 200, "#33234d", "#191126", "#0a0710", "#1a1220"); g.fill(body); g.shadowBlur = 0; g.shadowColor = "transparent";
    g.lineWidth = 2; g.strokeStyle = "rgba(170,125,255,.5)"; g.stroke(body);
    g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = 5; g.stroke(path("M-84 52 C-60 90 -74 180 -90 700 M84 52 C60 90 74 180 90 700 M-40 78 C-30 160 -44 260 -40 700 M40 78 C30 160 44 260 40 700"));
    g.strokeStyle = "rgba(150,110,220,.22)"; g.lineWidth = 2; g.stroke(path("M-54 -30 C-52 -66 -24 -86 0 -92 M54 -30 C52 -66 24 -84 0 -92 M-112 90 C-122 150 -130 250 -138 700 M112 90 C122 150 130 250 138 700"));
    const face = path("M0 -78 C-34 -70 -50 -34 -48 0 C-46 30 -24 56 0 62 C24 56 46 30 48 0 C50 -34 34 -70 0 -78 Z");
    g.fillStyle = "#020103"; g.fill(face); g.strokeStyle = "rgba(120,80,190,.4)"; g.lineWidth = 3; g.stroke(face);
    const blink = now % 4700 < 130 ? 0.1 : 1, wide = 1 + lean * 0.5 + grin * 0.15;
    for (const side of [-1, 1]) {
      const ex = side * 18 + look[0] * 3, ey = -12 + look[1] * 3, k = g.createRadialGradient(ex, ey, 0, ex, ey, 17);
      k.addColorStop(0, "rgba(225,255,190,.75)"); k.addColorStop(1, "rgba(150,255,120,0)");
      g.fillStyle = k; g.beginPath(); g.arc(ex, ey, 17, 0, TAU); g.fill();
      g.fillStyle = "#f3ffd9"; g.beginPath(); g.ellipse(ex, ey, 6 * wide, 4.6 * wide * blink, side * 0.35, 0, TAU); g.fill();
      if (blink === 1) { g.fillStyle = "#050205"; g.beginPath(); g.arc(ex + look[0] * 2, ey + look[1] * 1.6, 1.7, 0, TAU); g.fill(); }
    }
    if (grin > 0) {
      g.globalAlpha = grin; g.fillStyle = "#d8cda9";
      for (let i = 0; i < 11; i += 1) { const a = i / 5 - 1, x = a * 25, y2 = 27 - a * a * 13; g.beginPath(); g.moveTo(x - 2.5, y2 - 5 - (i % 3)); g.lineTo(x + 2.5, y2 - 5 - ((i + 1) % 2)); g.lineTo(x + 1.6, y2 + 5 + (i % 2) * 2); g.lineTo(x - 1.6, y2 + 5 + (i % 4)); g.closePath(); g.fill(); }
    }
    g.restore();
  }
  function hands(rise, lift) {
    const s = R / 150;
    for (const side of [-1, 1]) {
      const a = -Math.PI / 2 + side * 0.78, far = R * 1.03 + lift * 34 * s;
      g.save(); g.translate(cx + Math.cos(a) * far, wy + Math.sin(a) * far + (1 - rise) * H * 0.6); g.scale(s * side, s); g.rotate(0.55 - lift * 0.35);
      g.fillStyle = grad(g, 0, -44, 0, 10, "#0b0711", "#2b1d42"); g.beginPath(); g.moveTo(-26, -8); g.quadraticCurveTo(-34, -58, 14, -66); g.lineTo(44, -34); g.quadraticCurveTo(34, -8, 24, 0); g.closePath(); g.fill();
      g.lineCap = "round"; g.lineJoin = "round";
      for (let i = 0; i < 4; i += 1) {
        const x = -20 + i * 12, len = [30, 38, 36, 27][i], tap = Math.max(0, Math.sin(now / 170 - i * 0.8)) * (Math.sin(now / 2600) > 0.55 ? 5 : 0), open = lift * 8;
        const p = [[x, -8], [x - 2 - open * 0.3, len * 0.38 - tap], [x - 5 - open, len + 2 - tap]];
        for (const [c, w] of [["#1d1712", 9.5], ["#b7ab90", 6.5], ["#e6dcc0", 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...p[0]); g.lineTo(...p[1]); g.lineTo(...p[2]); g.stroke(); }
        g.fillStyle = "#d8ccb0"; g.strokeStyle = "#1d1712"; g.lineWidth = 1.4; g.beginPath(); g.arc(...p[1], 4.6, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = "#2a2030"; g.beginPath(); g.moveTo(p[2][0] - 3.4, p[2][1]); g.lineTo(p[2][0] - 2, p[2][1] + 14); g.lineTo(p[2][0] + 3.4, p[2][1]); g.fill();
      }
      g.restore();
    }
  }
  function drawWheel(y, blur) {
    g.save(); g.translate(cx, y); const S = wheel.width / D;
    const halo = g.createRadialGradient(0, 0, R * 0.8, 0, 0, R * 1.35); halo.addColorStop(0, "rgba(255,207,66,.35)"); halo.addColorStop(1, "rgba(255,207,66,0)"); g.fillStyle = halo; g.beginPath(); g.arc(0, 0, R * 1.35, 0, TAU); g.fill();
    const copies = 1 + Math.round(clamp(blur) * 7);
    for (let i = 0; i < copies; i += 1) { g.save(); g.globalAlpha = 1 / (i + 1); g.rotate(angle - (i * blur * 0.32) / copies); g.drawImage(wheel, -S / 2, -S / 2, S, S); g.restore(); }
    g.translate(0, -R * 1.06); g.rotate(flap * 0.5); // the clacker, pushed aside by each peg
    g.fillStyle = grad(g, -12, 0, 12, 0, "#fff2b0", "#d6601a", "#5a1f05"); g.strokeStyle = "#2a1002"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-R * 0.075, -R * 0.08); g.quadraticCurveTo(0, -R * 0.14, R * 0.075, -R * 0.08); g.lineTo(0, R * 0.18); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  function stage(k) {
    cover("#07030d", k);
    const b = g.createRadialGradient(cx, wy - R, 10, cx, wy - R * 0.6, H * 0.62); b.addColorStop(0, `rgba(86,40,140,${0.75 * k})`); b.addColorStop(1, "rgba(6,2,12,0)"); g.fillStyle = b; g.fillRect(0, 0, W, H);
    for (const side of [-1, 1]) {
      g.save(); g.translate(cx + side * W * 0.42, -20); g.rotate(Math.sin(now / 1700 + side) * 0.13 + side * 0.22);
      g.fillStyle = grad(g, 0, 0, 0, H * 0.95, `rgba(255,230,170,${0.2 * k})`, "rgba(255,230,170,0)"); g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); g.lineTo(100 * u, H); g.lineTo(-100 * u, H); g.fill(); g.restore();
    }
  }
  const icon = (id, x, y, s, rot = 0, extra = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); ICONS[id](g, extra); g.restore(); };

  // ---- the parts of the show ----
  function intro(t) {
    const dim = t > T_SCRAWL - 0.5, light = !dim ? 1 : calm ? 0.3 : t < T_SCRAWL + 0.9 ? (Math.sin(t * 61) + Math.sin(t * 37) > 0.2 ? 1 : 0.15) : 0.3;
    g.save(); g.globalAlpha = span(t, 0, 0.5); curtains(0); g.restore();
    if (t > T_LETTERS) rays(H * 0.42, 0.22 * span(t, T_LETTERS, 1.6) * light * (1 - span(t, T_SHRINK, T_SHRINK + 0.6)));
    const k = smooth(span(t, T_SHRINK, T_SHRINK + 1.1)), rise = out3(span(t, T_SHRINK + 1.1, T_READY));
    if (k > 0) { stage(1); if (rise > 0) { host(rise, [0, 0.4], 0); drawWheel(wy + (1 - rise) * H * 0.6, 0); hands(rise, 0); } curtains(k); }
    if (t > 0.5) logo(t - T_LETTERS, mixN(H * 0.42, logoY, k), mixN(1, 0.5, k) * Math.max(0.01, back(span(t, 0.5, 0.9))), k > 0 ? 0.9 : light);
    cue("roll", t > 0.05, snd.drumroll); cue("fan", t > T_LETTERS, snd.fanfare);
    for (let i = 0; i < 14; i += 1) cue(`p${i}`, t > T_LETTERS + i * 0.15, () => snd.pop(i));
    cue("die", t > T_SCRAWL - 0.5, () => { snd.dying(); snd.buzz(); }); cue("bz", t > T_SCRAWL + 0.2, snd.buzz); cue("bz2", t > T_SCRAWL + 0.55, snd.buzz);
    let pen = T_SCRAWL; SCRAWL.forEach((s, i) => { cue(`s${i}`, t > pen, snd.scratch); pen += PEN(s) + LIFT; });
    cue("cur", t > T_SHRINK, () => { snd.curtain(); snd.drone(true); });
    if (t > T_READY) go("ready");
  }
  function startSpin() {
    if (mode !== "ready") return;
    prize = PRIZES.includes(land) ? land : PRIZES[Math.floor(Math.random() * 4)];
    let to = -(PRIZES.indexOf(prize) * TAU) / 4 + (Math.random() - 0.5) * (TAU / 4) * 0.72; // that wedge at the top, a little off its middle
    const least = angle + (7 + Math.floor(Math.random() * 2)) * TAU; while (to < least) to += TAU;
    spin = { from: angle, to, len: 8.2 + Math.random() }; snd.creak(); go("spin");
  }
  function show(m) {
    if ((mode === "lift") !== loose) { loose = !loose; paintWheel(); }
    let blur = 0, lift = 0, lean = 0, grin = 0, shake = 0, look = [Math.sin(now / 2100) * 0.6, 0.6];
    if (mode === "ready") { grin = 0.3 * span(m, 3, 6); if (m * 1000 > hostSpinsMs) { startSpin(); m = 0; } } // a new scene starts its own clock
    if (mode === "spin") {
      const pull = 0.7, stop = pull + spin.len, before = angle; // back a little, then away it goes
      if (m < pull) angle = spin.from - 0.42 * Math.sin((smooth(m / pull) * Math.PI) / 2);
      else { cue("wh", true, snd.whoosh); angle = mixN(spin.from - 0.42, spin.to, 1 - (1 - span(m, pull, stop)) ** 3.1); }
      blur = clamp((Math.abs(angle - before) / Math.max(1, now - last)) * 38); lift = smooth(span(m, 0, 0.5)); lean = smooth(span(m, pull + spin.len * 0.35, pull + spin.len * 0.9)); grin = lean * 0.8; shake = calm ? 0 : blur * 5; look = [Math.sin(angle), 0.9];
      const peg = Math.floor((angle / TAU + 1 / 48) * 24);
      if (peg !== lastPeg) {
        if (m > pull) { snd.tick(blur); flap = 0.55; for (let i = 0; i < 1 + blur * 4; i += 1) sparks.push({ x: cx, y: wy - R * 0.92, vx: 60 + Math.random() * 260, vy: -160 + Math.random() * 200, a: 1 }); }
        lastPeg = peg;
      } else flap *= 0.86;
      if (m >= stop) { const q = m - stop; angle = spin.to; flap = 0.35 * Math.exp(-q * 5) * Math.cos(q * 24); }
      if (m > stop + 0.85) { snd.drone(false); go(prize === "dagger" ? "lift" : "won"); m = 0; landed = true; onPrize(prize); }
    }
    if (mode !== "ready" && mode !== "spin") { lift = 1; grin = 1; look = [0, 0]; }
    const zoom = mode === "spin" ? 1 + 0.1 * lean : mode === "won" || mode === "lift" ? 1.1 - 0.1 * smooth(span(m, 0, 0.8)) : 1, zy = wy - R * 0.4;
    cover("#07030d", 1);
    g.save(); g.translate(cx + (Math.random() - 0.5) * shake, zy + (Math.random() - 0.5) * shake); g.scale(zoom, zoom); g.translate(-cx, -zy);
    stage(1); host(1, look, grin, lean); drawWheel(wy, blur); hands(1, lift); curtains(1);
    g.fillStyle = "#ffe9a0"; for (const s of sparks) { s.x += s.vx / 60; s.y += s.vy / 60; s.vy += 9; s.a -= 0.035; g.globalAlpha = Math.max(0, s.a); g.fillRect(s.x, s.y, 3, 3); } sparks = sparks.filter((s) => s.a > 0);
    g.restore();
    logo(99, logoY, 0.5, 0.9);
    const line = mode === "ready" ? "Spin the wheel." : mode === "spin" ? "" : SAY[prize];
    if (mode === "won") { won(m); if (mode !== "won") return; }
    if (mode === "lift") stabbing(m);
    if (line && mode !== "close" && !(mode === "lift" && m > 0.9)) text(line.slice(0, Math.floor(m * 22)), cx, H - Math.max(18, H * 0.032), 17 * u, "#e6dcf7", { weight: 400, font: "Georgia, serif", stroke: "#07030d", lw: 5 });
    if (mode === "close") { cue("cl", true, snd.curtain); curtains(1 - span(m, 0, 0.9)); cover("#000", span(m, 1, 1.5)); cv.style.opacity = String(1 - span(m, 1.6, 2.3)); if (m > 2.3) finish(); }
  }
  function won(m) {
    const [title, color] = WIN[prize], k = smooth(span(m, 0.7, 1.5)), y = mixN(wy - R * 0.56, H * 0.34, k);
    cover(prize === "skull" ? "#04090b" : "#0b0414", 0.8 * k);
    if (prize !== "skull") rays(y, 0.16 * k);
    const pulse = (q) => Math.max(0, Math.sin(m * 6.6 - q)) ** 6, beat = prize === "heart" ? 1 + 0.16 * pulse(0) + 0.09 * pulse(1.5) : 1, s = mixN(R * 0.0058, 2.15 * u, k) * beat;
    cue("prize", m > 0.7, () => snd[{ goblet: "coins", heart: "heart", skull: "skull" }[prize]]());
    if (prize === "heart" && k > 0.9) for (let i = 0; i < 3; i += 1) { const q = (m * 0.7 + i / 3) % 1, z = s * (1 + q * 1.5); g.save(); g.globalAlpha = (1 - q) * 0.6; g.translate(cx, y); g.scale(z, z); g.lineWidth = 5 / z; g.strokeStyle = "#ff7ac0"; g.stroke(path(HEART)); g.restore(); }
    if (prize === "goblet") {
      if (m > 1.3 && m < 3.6) for (let i = 0; i < 2; i += 1) coins.push({ x: cx + (Math.random() - 0.5) * 70 * u, y: y - 90 * u, vx: (Math.random() - 0.5) * 340, vy: -260 - Math.random() * 330, r: Math.random() * TAU });
      for (const c of coins) { c.x += c.vx / 60; c.y += c.vy / 60; c.vy += 13; c.r += 0.16; }
      coins = coins.filter((c) => c.y < H + 30);
      const coin = (c) => { const w = Math.abs(Math.cos(c.r)), r = 11 * u; g.fillStyle = "#7a4a05"; g.beginPath(); g.ellipse(c.x + 1.5, c.y + 1.5, r * w + 1.5, r, 0, 0, TAU); g.fill(); g.fillStyle = w > 0.6 ? "#ffe278" : "#e5a51f"; g.beginPath(); g.ellipse(c.x, c.y, r * w + 1, r, 0, 0, TAU); g.fill(); };
      coins.filter((c) => c.vy <= 0).forEach(coin); icon("goblet", cx, y, s, Math.sin(m * 3) * 0.05 * k); coins.filter((c) => c.vy > 0).forEach(coin);
    } else icon(prize, cx, y, s, prize === "skull" ? Math.sin(m * 1.7) * 0.06 : 0, prize === "skull" && m > 1.7 && m < 2.6 ? Math.abs(Math.sin(m * 24)) : 0);
    const p = span(m, 1.5, 1.95);
    if (p > 0) { g.save(); g.translate(cx, H * 0.545); const z = Math.max(0.01, back(p)); g.scale(z, z); text(title, 0, 0, 44 * u, color, { stroke: "#12041f", lw: 10 * u }); g.restore(); }
    popup(m - 2.3, H * 0.6);
    if (m * 1000 > TELL_MS) go("close"); // the next frame starts it
  }
  function popup(t, top) { // what it means, in a small sign of its own, with an OK button
    button = null; if (t <= 0) return;
    const [head, body] = TELL[prize], w = Math.min(330 * u, W * 0.88), px = 18 * u, z = Math.max(0.01, back(span(t, 0, 0.35)));
    g.save(); g.font = `400 ${px}px Georgia, serif`; const lines = [""];
    for (const word of body.split(" ")) { const next = `${lines.at(-1)} ${word}`.trim(); if (g.measureText(next).width > w - 44 * u) lines.push(word); else lines[lines.length - 1] = next; }
    const h = (56 + 62) * u + lines.length * px * 1.4, bw = 130 * u, bh = 44 * u, by = h - 58 * u;
    cue("pop", true, () => snd.pop(2));
    g.translate(cx, top + h / 2); g.scale(z, z); g.translate(0, -h / 2);
    g.shadowColor = "rgba(0,0,0,.8)"; g.shadowBlur = 24; g.fillStyle = "#170726"; g.beginPath(); g.roundRect(-w / 2, 0, w, h, 16 * u); g.fill(); g.shadowBlur = 0; g.shadowColor = "transparent";
    g.strokeStyle = "#ffcf42"; g.lineWidth = 2.5; g.stroke(); g.strokeStyle = "rgba(255,63,164,.7)"; g.lineWidth = 1.2; g.beginPath(); g.roundRect(-w / 2 + 6, 6, w - 12, h - 12, 12 * u); g.stroke();
    text(head, 0, 30 * u, 21 * u, WIN[prize][1], { maxW: w - 40 * u });
    lines.forEach((l, i) => text(l, 0, 50 * u + px * (0.75 + i * 1.4), px, "#f3ecff", { weight: 400, font: "Georgia, serif", maxW: w }));
    g.fillStyle = grad(g, 0, by, 0, by + bh, "#ffe27a", "#e39a1c"); g.beginPath(); g.roundRect(-bw / 2, by, bw, bh, 10 * u); g.fill(); g.strokeStyle = "#5a3206"; g.lineWidth = 2; g.stroke();
    text("OK", 0, by + bh / 2 + 1, 20 * u, "#2a1002");
    g.restore();
    if (t > 0.35) button = [cx - bw / 2 - 8, top + by - 6, bw + 16, bh + 12];
  }
  // It rattles loose, tears off the wheel, tumbles out into the room, turns its point on the viewer and hits the glass
  // of the phone from the inside (Jason, 2026-12-21).
  const OFF = 0.95, TURN = 2.0, RUN = 2.55, HIT = 2.73;
  function stabbing(m) {
    const th = angle + (3 * TAU) / 4, s0 = R * 0.0058, home = [cx + Math.sin(th) * R * 0.56, wy - Math.cos(th) * R * 0.56], hang = [cx + W * 0.12, H * 0.33], P = [cx - W * 0.04, H * 0.5];
    const tipOf = (c, rot, s, tilt) => [c[0] - Math.sin(rot) * 49 * s * Math.cos(tilt), c[1] + Math.cos(rot) * 49 * s * Math.cos(tilt)];
    const END = Math.round(th / TAU) * TAU + 2 * TAU + 0.42; // two full turns on the way out
    const pose = (q) => { // where it is q seconds in: [x, y, turn, size, tilt]
      if (q < OFF) { const j = span(q, 0.1, OFF) ** 2, rot = th + Math.sin(q * 70) * 0.13 * j; return [...tipOf([home[0] + Math.sin(q * 91) * 4 * j * u, home[1] + Math.cos(q * 83) * 4 * j * u], rot, s0 * (1 + 0.12 * j), 0), rot, s0 * (1 + 0.12 * j), 0]; }
      const k = out3(span(q, OFF, TURN)), rot = mixN(th, END, k), s = mixN(s0 * 1.12, 2.1 * u, k), turn = smooth(span(q, TURN - 0.15, RUN)), tilt = 0.55 * Math.sin(k * Math.PI * 2) * (1 - turn) + 1.05 * turn;
      const c = [mixN(home[0], hang[0], k) + Math.sin(k * Math.PI) * W * 0.24, mixN(home[1], hang[1], k)], t = tipOf(c, rot, s, tilt), go2 = span(q, RUN, HIT) ** 2;
      return [mixN(t[0], P[0], go2), mixN(t[1], P[1], go2), rot, mixN(s, 8.6 * u, go2), tilt];
    };
    const hit = m >= HIT, after = m - HIT;
    cue("rat", m > 0.1, () => snd.rattle(OFF - 0.1)); cue("rip", m > OFF, () => { snd.rip(); snd.whoosh(); }); cue("sh", m > TURN, snd.shing);
    if (m > OFF && m < OFF + 0.12) for (let i = 0; i < 9; i += 1) sparks.push({ x: home[0], y: home[1], vx: (Math.random() - 0.5) * 620, vy: -Math.random() * 520, a: 1 });
    cover("#05010a", 0.5 * smooth(span(m, OFF, TURN)));
    if (hit) {
      cue("st", true, () => { snd.stab(); snd.glass(); try { navigator.vibrate?.([140, 40, 60]); } catch { /* not allowed */ } });
      cracks(P[0], P[1], span(after, 0, 0.12));
    }
    const p = pose(Math.min(m, HIT));
    if (m > OFF && !hit) for (const [d, al] of [[0.09, 0.12], [0.06, 0.2], [0.03, 0.32]]) dagger3d(...pose(m - d), al); // a blur behind it
    if (hit) p[2] += Math.sin(after * 60) * 0.05 * Math.exp(-after * 5); // stuck in the glass, quivering
    dagger3d(...p);
    const glint = span(m, TURN + 0.05, RUN - 0.05);
    if (glint > 0 && glint < 1) { g.save(); g.translate(p[0], p[1]); g.rotate(glint * 2); g.globalAlpha = Math.sin(glint * Math.PI); g.fillStyle = "#fff"; for (let i = 0; i < 4; i += 1) { g.rotate(TAU / 4); g.beginPath(); g.moveTo(-4, 0); g.lineTo(0, -34 * u); g.lineTo(4, 0); g.fill(); } g.restore(); }
    if (hit) {
      splinters(P[0], P[1], after);
      const f = span(after, 0, calm ? 1.3 : 0.6); cover("#5a0010", 0.35 * f); cover("#e0001b", (1 - f) * (calm ? 0.4 : 0.92));
      const j = calm ? 0 : 16 * Math.exp(-after * 6); cv.style.transform = j > 0.4 ? `translate(${(Math.random() - 0.5) * j}px,${(Math.random() - 0.5) * j}px)` : "";
    }
    if (after > 1.5) { cv.style.transform = ""; take(); go("over"); snd.gameOver(); }
  }
  function splinters(x, y, t) { // the crushed spot where it went in, and bits of glass falling away
    if (!shards) shards = Array.from({ length: 46 }, (_, i) => { const a = Math.random() * TAU, v = 120 + Math.random() * 620; return { a, still: i < 16, r: (i < 16 ? 6 + Math.random() * 30 : 0) * u, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, spin: (Math.random() - 0.5) * 14, size: (5 + Math.random() * 15) * u, tall: 0.35 + Math.random() * 0.9, shade: Math.random() }; });
    for (const p of shards) {
      g.save();
      if (p.still) g.translate(x + Math.cos(p.a) * p.r, y + Math.sin(p.a) * p.r); else g.translate(x + p.vx * t, y + p.vy * t + 900 * t * t);
      g.rotate(p.a + (p.still ? 0 : p.spin * t)); const z = p.size * (p.still ? 0.8 : 1 + t * 0.8);
      g.fillStyle = `rgba(225,240,255,${0.25 + p.shade * 0.45})`; g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-z * 0.5, z * 0.3); g.lineTo(z * 0.6, z * 0.4 * p.tall); g.lineTo(z * 0.1, -z * p.tall); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
  }
  function cracks(x, y, k) { // long cracks out from the hit, with broken rings round it
    if (!crackLines) {
      crackLines = [];
      for (let i = 0; i < 24; i += 1) { let a = (i / 24) * TAU + (Math.random() - 0.5) * 0.18, px = 0, py = 0; const pts = [[0, 0]]; for (let j = 0; j < 11; j += 1) { a += (Math.random() - 0.5) * 0.45; const l = (9 + Math.random() * 15) * (1 + j * 0.55) * u; px += Math.cos(a) * l; py += Math.sin(a) * l; pts.push([px, py]); } pts.gaps = pts.map(() => Math.random() < 0.3); crackLines.push(pts); }
    }
    const reach = 1 + Math.ceil(k * 11);
    g.save(); g.translate(x, y); g.lineJoin = "round";
    for (const [c, w, o] of [["rgba(0,0,0,.6)", 3.2, 1.6], ["rgba(235,245,255,.92)", 1.3, 0]]) {
      g.strokeStyle = c; g.lineWidth = w; g.beginPath();
      crackLines.forEach((pts, i) => pts.slice(0, i % 3 ? Math.min(reach, 7) : reach).forEach(([a, b], n) => (n ? g.lineTo(a + o, b + o) : g.moveTo(a + o, b + o))));
      for (const r of [1, 2, 3, 4, 6]) if (reach > r) crackLines.forEach((pts, i) => { const q = crackLines[(i + 1) % 24]; if (!pts.gaps[r]) { g.moveTo(pts[r][0] + o, pts[r][1] + o); g.lineTo(q[r][0] + o, q[r][1] + o); } });
      g.stroke();
    }
    g.restore();
  }
  const take = () => { snap = document.createElement("canvas"); snap.width = cv.width; snap.height = cv.height; snap.getContext("2d").drawImage(cv, 0, 0); };
  function gameOver(m) { // like the game's own Game Over card
    g.drawImage(snap, 0, 0, W, H); cover("#1a0208", 0.9 * span(m, 0, 0.5));
    g.save(); g.translate(cx, H / 2); g.rotate(now / 9000); g.globalAlpha = 0.4 * span(m, 0, 0.6); g.fillStyle = "#5a0c18"; for (let i = 0; i < 30; i += 1) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, Math.hypot(W, H), (i * TAU) / 30, (i * TAU) / 30 + 0.026); g.fill(); } g.restore();
    const word = "GAME OVER", px = Math.min(W * 0.155, 120), sag = smooth(span(m, 2, 3.6));
    g.save(); g.translate(cx, H / 2 + sag * 14); g.rotate(sag * 0.087); g.font = `900 ${px}px system-ui, sans-serif`; g.textBaseline = "middle"; g.textAlign = "center"; g.lineJoin = "round";
    let x = -g.measureText(word).width / 2;
    [...word].forEach((c, i) => { const w = g.measureText(c).width, at = i < 4 ? i * 0.35 : 1.4, p = span(m, at, at + 0.3); if (p > 0 && c !== " ") { const y = (1 - back(p)) * -H * 0.7; g.strokeStyle = "#1a0208"; g.lineWidth = px * 0.16; g.strokeText(c, x + w / 2, y); g.fillStyle = sag > 0.5 ? "#a8323f" : "#ff6b6b"; g.fillText(c, x + w / 2, y); } x += w; });
    g.restore();
    if (m > 4.4) { take(); go("glitch"); snd.glitch(); }
  }
  function glitching(m) { // torn strips; more and more of them show the real app underneath
    const k = m / 1.5; if (k >= 1) { finish(); return; }
    if (calm) { g.globalAlpha = 1 - k; g.drawImage(snap, 0, 0, W, H); g.globalAlpha = 1; return; }
    if (now - bandsAt > 75) { bandsAt = now; bands = []; let y = 0; while (y < H) { const h = 6 + Math.random() ** 2 * H * 0.13; bands.push([y, h, (Math.random() - 0.5) * W * 0.5 * (0.2 + k), Math.random() < k * 1.05, Math.random()]); y += h; } }
    for (const [y, h, dx, open, r] of bands) {
      if (open) { if (r < 0.12) { g.fillStyle = r < 0.06 ? "rgba(54,255,251,.35)" : "rgba(214,0,166,.35)"; g.fillRect(0, y, W, h); } continue; }
      g.fillStyle = "#1a0208"; g.fillRect(0, y, W, h); g.drawImage(snap, 0, y * D, cv.width, Math.min(h * D, cv.height - y * D), dx, y, W, Math.min(h, H - y));
      if (r > 0.7) { g.fillStyle = r > 0.85 ? "rgba(54,255,251,.25)" : "rgba(214,0,166,.25)"; g.fillRect(0, y, W, h); }
    }
  }
  function finish() { if (done) return; done = true; cancelAnimationFrame(raf); removeEventListener("resize", size); snd.stop(); cv.remove(); resolveShow(landed ? prize : null); }

  function frame(time) {
    if (done) return;
    if (drop()) { finish(); return; }
    now = time; if (held) m0 = now - held * 1000; const m = (now - m0) / 1000;
    g.setTransform(D, 0, 0, D, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    if (mode === "intro") intro((now - t0) / 1000); else if (mode === "over") gameOver(m); else if (mode === "glitch") glitching(m); else show(m);
    last = now; if (!done) raf = requestAnimationFrame(frame);
  }
  cv.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (mode === "ready" && Math.hypot(e.clientX - cx, e.clientY - wy) < R * 1.12) startSpin();
    else if (button && mode === "won" && e.clientX > button[0] && e.clientX < button[0] + button[2] && e.clientY > button[1] && e.clientY < button[1] + button[3]) { button = null; go("close"); }
  });
  cv.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  addEventListener("resize", size); size();
  over.peek = { mode: () => mode, button: () => button, prize: () => prize, skip: (s) => { t0 -= s * 1000; m0 -= s * 1000; }, hold: (id, part, s) => { prize = id; angle = -(PRIZES.indexOf(id) * TAU) / 4; if (part === "over" || part === "glitch") take(); mode = part; held = s; } }; // for tests: jump ahead, freeze a moment
  raf = requestAnimationFrame((time) => { t0 = m0 = last = time; frame(time); });
  return over;
}
