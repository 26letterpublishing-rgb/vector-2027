// Somebody else is playing (Jason, 2026-12-21): "A little man rolls a ball that pickd up the app as he rolls. Then a parody of
// the King of the Cosmos awards the little man and there's a mini celebration." / "Do not let the player steer. It should feel
// like someone else took over their game." Our own characters, drawing and music; nothing is taken from the real game.
//   rollUp({ who, calm, audio, drop, openSheet, closeSheet, warp }) -> "over" | "dropped"
// Everything happens on one canvas over the page: a picture of the screen (ui/screenpicture.js), cut into its own words, icons
// and panels. The page underneath isn't touched, except that he opens the character sheet halfway through and it's closed after.
//   warp(): the preview's skip button: how many times faster to run (1 = normal)
import { screenPicture } from "./screenpicture.js";

const NAME = "GARY";
const ROLL_1 = 27, ROLL_2 = 18; // seconds: the screen, then the character sheet
const R = Math.random, pick = (a) => a[Math.floor(R() * a.length)], clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);

// ---- his ball, in centimetres of nonsense: 3 mm at the start, 9.4 km at the end
export const sizeAt = (k) => 0.3 * (940000 / 0.3) ** clamp(k);
export function sizeText(cm) {
  if (cm < 1) return `${(cm * 10).toFixed(0)} mm`;
  if (cm < 100) return `${cm.toFixed(cm < 10 ? 1 : 0)} cm`;
  if (cm < 100000) return `${(cm / 100).toFixed(cm < 1000 ? 2 : 0)} m`;
  return `${(cm / 100000).toFixed(1)} km`;
}
export function kingLines({ who, size, count, thing, taps = 0 }) {
  const name = who || "PLAYER 1";
  return [
    `OH. It is you, ${NAME}. We thought it was ${name}. We are so relieved.`,
    `We asked you for something small. You have brought Us ${name}'s ENTIRE GAME.`,
    `${size}. ${count} things. It is... round. We have seen rounder. We are weeping. Do not look at Us.`,
    thing ? `We see \u201c${thing}\u201d in there. We do not know what it is. We shall eat it later.` : "We see many buttons in there. We shall press them all later.",
    taps ? `And what did ${name} do? ${name} tapped the glass. ${taps === 1 ? "ONCE" : `${taps} TIMES`}. Like a visitor at the zoo.` : `And what did ${name} do? NOTHING. ${name} WATCHED. We respect it. We do not respect ${name}.`,
    `${NAME}! We award you THE SMALLEST TROPHY IN THE COSMOS. Do not lose it. You will lose it.`,
  ];
}
const LAST_LINES = [(name) => `Now We throw it into the sky! It is a star! We name it \u201c${name || "PLAYER 1"}'s Problem.\u201d`, () => `Give them their game back, ${NAME}. They look upset.`];
const TAPS = ["PLAYER 1 IS NOT PLAYING RIGHT NOW", `IT'S STILL ${NAME}'S TURN`, "THAT BUTTON BELONGS TO THE BALL NOW", `${NAME} SAW THAT`, `PLEASE DON'T TAP ON ${NAME}`, "YOUR TAP HAS BEEN ROLLED UP", "NO", "HANDS WHERE WE CAN SEE THEM", `${NAME} IS DOING REALLY WELL, ACTUALLY`];
const KING_TAPS = [`THIS IS ${NAME}'S MOMENT`, "SHHH", "THE KING IS TALKING", "DO NOT TAP THE KING"];

const CSS = `
.ru-layer { position: fixed; inset: 0; z-index: 2600; touch-action: none; overflow: hidden; font-family: ui-monospace, Consolas, monospace; user-select: none; -webkit-user-select: none; }
.ru-layer canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.ru-chip { position: absolute; left: 50%; top: calc(14px + env(safe-area-inset-top)); transform: translate(-50%, -80px); max-width: 92vw; box-sizing: border-box; padding: 9px 14px; border: 2px solid #1b1030; border-radius: 4px; background: #ffe680; color: #1b1030; font-weight: 800; font-size: 13px; text-align: center; box-shadow: 0 4px 0 #1b1030; transition: transform .18s cubic-bezier(.2, 1.5, .4, 1); }
.ru-chip.on { transform: translate(-50%, 0); } .ru-chip.no { background: #ff7ac8; }
.ru-hud { position: absolute; left: 10px; bottom: calc(64px + env(safe-area-inset-bottom)); display: grid; place-items: center; width: 92px; height: 92px; border-radius: 50%; border: 3px solid #ffe680; background: rgba(27, 16, 48, .88); color: #fff; text-align: center; opacity: 0; transition: opacity .3s; } .ru-hud.on { opacity: 1; }
.ru-hud b { display: block; font-size: 19px; color: #ffe680; font-variant-numeric: tabular-nums; } .ru-hud small { display: block; font-size: 9px; letter-spacing: .08em; }
.ru-got { position: absolute; left: 108px; right: 10px; bottom: calc(92px + env(safe-area-inset-bottom)); color: #fff; font-weight: 700; font-size: 13px; text-shadow: 0 0 4px #000, 0 2px 0 #1b1030, 0 0 10px #000; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ru-say { position: absolute; left: 50%; bottom: calc(64px + env(safe-area-inset-bottom)); transform: translateX(-50%); width: min(520px, 94vw); box-sizing: border-box; min-height: 118px; padding: 20px 16px 14px; border: 3px solid #1b1030; border-radius: 18px; background: #fffbe8; color: #1b1030; font-weight: 700; font-size: 16px; line-height: 1.42; opacity: 0; transition: opacity .25s; } .ru-say.on { opacity: 1; }
.ru-say b { position: absolute; left: 14px; top: -13px; padding: 3px 10px; border-radius: 6px; background: #1b1030; color: #ffe680; font-size: 11px; }
.ru-win { position: absolute; left: 0; right: 0; top: 40%; text-align: center; font-weight: 900; color: #ffe680; font-size: min(17vw, 96px); line-height: 1; text-shadow: 0 5px 0 #1b1030, 0 0 26px #ff7ac8; opacity: 0; transform: scale(.2) rotate(-8deg); transition: transform .4s cubic-bezier(.2, 1.7, .4, 1), opacity .15s; } .ru-win.on { opacity: 1; transform: scale(1) rotate(-4deg); }
.ru-win small { display: block; margin-top: 10px; font-size: 15px; color: #fff; text-shadow: 0 2px 0 #1b1030; }
`;

// ---- cutting the screen up
function seenRect(r, clip) {
  const l = Math.max(r.left, clip.left), t = Math.max(r.top, clip.top), x = Math.min(r.right, clip.right), y = Math.min(r.bottom, clip.bottom);
  return x - l > 3 && y - t > 3 && (x - l) * (y - t) > r.width * r.height * 0.55 ? { x: l, y: t, w: x - l, h: y - t } : null;
}
const visibleColor = (c) => c && c !== "transparent" && !/, 0\)$|\/ 0\)$/.test(c);
// Every word, icon and box on show under `roots`, smallest first.
export function findPieces(roots, max = 150) {
  const W = innerWidth, H = innerHeight, out = [], range = document.createRange();
  const add = (r, kind, label, extra = {}) => { if (r && !(r.w > W * 0.97 && r.h > H * 0.6)) out.push({ ...r, kind, label, ...extra }); };
  const walk = (el, clip) => {
    if (el.matches?.("script, style, link, template, iframe, .ds-own, defs, symbol, [data-no-roll]")) return;
    const s = getComputedStyle(el);
    if (s.display === "none" || Number(s.opacity) < 0.05) return;
    const r = el.getBoundingClientRect(), shown = s.visibility !== "hidden";
    if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) {
      if (el.localName !== "g" && el.localName !== "use" && shown && r.width > 7 && r.width < 190) add(seenRect(r, clip), "shape", "");
      for (const c of el.children) walk(c, clip);
      return;
    }
    if (el instanceof SVGSVGElement || el.localName === "img" || el.localName === "canvas") {
      if (el instanceof SVGSVGElement && r.width > W * 0.4) { for (const c of el.children) walk(c, clip); return; }
      if (shown && r.width > 5) add(seenRect(r, clip), "icon", el.alt || "");
      return;
    }
    if (shown && r.width > 14 && r.height > 9 && (visibleColor(s.backgroundColor) || s.backgroundImage !== "none" || (parseFloat(s.borderTopWidth) && visibleColor(s.borderTopColor)))) add(seenRect(r, clip), "box", el.localName === "button" ? el.textContent.trim().replace(/\s+/g, " ").slice(0, 26) : "", { round: parseFloat(s.borderTopLeftRadius) || 0 });
    const inner = s.overflow === "visible" ? clip : { left: Math.max(clip.left, r.left), top: Math.max(clip.top, r.top), right: Math.min(clip.right, r.right), bottom: Math.min(clip.bottom, r.bottom) };
    for (const c of el.childNodes) {
      if (c.nodeType === 1) walk(c, inner);
      else if (c.nodeType === 3 && shown && c.data.trim()) {
        const big = parseFloat(s.fontSize) >= 24 && s.writingMode === "horizontal-tb";
        for (const m of c.data.matchAll(big ? /\S/g : s.writingMode === "horizontal-tb" ? /\S+/g : /\S.*\S/g)) {
          range.setStart(c, m.index); range.setEnd(c, m.index + m[0].length);
          add(seenRect(range.getBoundingClientRect(), inner), "word", m[0]);
        }
      }
    }
  };
  for (const el of roots) if (el) walk(el, { left: 0, top: 0, right: W, bottom: H });
  // Too many words for a phone: some stay on their panel and go with it.
  const small = out.filter((p) => p.kind !== "box"), boxes = out.filter((p) => p.kind === "box").sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 46);
  while (small.length + boxes.length > max) small.splice(Math.floor(R() * small.length), 1);
  return [...small, ...boxes].sort((a, b) => a.w * a.h - b.w * b.h);
}
const canvasOf = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

// ---- small 3D: rows of a matrix; points turn with the ball
const mul = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
const mulBack = (m, p) => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]];
const times = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[j + 3] + a[i * 3 + 2] * b[j + 6]); return o; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const turn = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
const TILT = turn([1, 0, 0], -0.5); // we look at it a little from the front

// ---- the little man: 34 px tall, a traffic cone for a hat, orange overalls, a moustache
function man(g, x, y, s, { run = 0, face = 1, push = false, cheer = 0, look = 0 }) {
  const step = Math.sin(run) * 5, bob = Math.abs(Math.cos(run)) * 1.6;
  g.save(); g.translate(x, y); g.scale(s * face, s); g.lineCap = "round"; g.lineJoin = "round";
  g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(0, 0, 9, 3, 0, 0, 7); g.fill();
  g.translate(0, -bob);
  g.lineWidth = 4; g.strokeStyle = "#c9561d"; g.beginPath(); g.moveTo(-2, -9); g.lineTo(-2 + step, -1); g.moveTo(2, -9); g.lineTo(2 - step, -1); g.stroke();
  g.fillStyle = "#1b1030"; for (const f of [-2 + step, 2 - step]) { g.beginPath(); g.ellipse(f + 1.5, -1, 3.4, 2, 0, 0, 7); g.fill(); }
  g.save(); if (push) g.rotate(0.22);
  g.fillStyle = "#ff7a2f"; g.beginPath(); g.roundRect(-6, -19, 12, 12, 4); g.fill(); g.fillStyle = "#ffe680"; g.fillRect(-6, -13, 12, 2);
  g.strokeStyle = "#ff7a2f"; g.lineWidth = 3.4; g.beginPath();
  if (cheer) { const a = Math.sin(cheer * 14) * 2; g.moveTo(-5, -17); g.lineTo(-10, -26 + a); g.moveTo(5, -17); g.lineTo(10, -26 - a); } else if (push) { g.moveTo(3, -16); g.lineTo(11, -18); g.moveTo(2, -14); g.lineTo(11, -13); } else { g.moveTo(-5, -16); g.lineTo(-8, -10); g.moveTo(5, -16); g.lineTo(8, -10); }
  g.stroke();
  g.fillStyle = "#ffd9b0"; g.beginPath(); g.arc(1, -24, 6.4, 0, 7); g.fill();
  const e = look ? 0 : 2; g.fillStyle = "#1b1030"; g.beginPath(); g.arc(e - 1.4, -25, 1.1, 0, 7); g.arc(e + 2.8, -25, 1.1, 0, 7); g.fill();
  g.fillStyle = "#6b3b1c"; g.beginPath(); g.ellipse(e + 0.8, -21.6, 3.8, 1.5, 0, 0, 7); g.fill();
  g.fillStyle = "#ff5a1f"; g.beginPath(); g.moveTo(-4.4, -28.6); g.lineTo(1, -41); g.lineTo(6.4, -28.6); g.closePath(); g.fill();
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(-2.6, -32.6); g.lineTo(-1.4, -35.6); g.lineTo(3.4, -35.6); g.lineTo(4.6, -32.6); g.closePath(); g.fill();
  g.fillStyle = "#c9410f"; g.beginPath(); g.roundRect(-7, -30, 16, 2.8, 1.2); g.fill();
  g.restore();
  if (look) { g.scale(face, 1); g.fillStyle = "#ff7ac8"; g.font = "900 15px ui-monospace, Consolas, monospace"; g.textAlign = "center"; g.fillText("!", 0, -45); }
  g.restore();
}

// ---- the King of Everything Else: a head like a great pill lying down (Jason, 2026-12-21), a moustache made of two vectors, a crown of dice
function king(g, x, y, s, { t, talk, arm = 0 }) {
  const sway = Math.sin(t * 1.3) * 0.03, jaw = talk ? Math.abs(Math.sin(t * 17)) * 9 : 0, wink = t % 3.7 < 0.13;
  const ink = "#1b1030";
  g.save(); g.translate(x, y); g.scale(s, s); g.rotate(sway); g.lineJoin = "round"; g.lineCap = "round"; g.lineWidth = 4; g.strokeStyle = ink;
  const path = (pts) => { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); };
  // cape, shoulders
  path([[-150, 210], [-118, 92], [-60, 70], [60, 70], [118, 92], [150, 210]]); g.fillStyle = "#6a2fc4"; g.fill(); g.stroke();
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? "#ffe680" : "#ff7ac8"; g.beginPath(); g.arc(-116 + i * 29, 172 + (i % 3) * 14, 4, 0, 7); g.fill(); }
  for (const m of [-1, 1]) { g.save(); g.translate(m * 118, 96); g.rotate(m * -arm * 1.9); g.fillStyle = "#8a4be8"; g.beginPath(); g.roundRect(-20, -8, 40, 96, 20); g.fill(); g.stroke(); g.fillStyle = "#7ff5d8"; g.beginPath(); g.arc(0, 98, 18, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#ffcf42"; g.beginPath(); g.ellipse(0, 0, 34, 24, 0, 0, 7); g.fill(); g.stroke(); g.restore(); }
  path([[-34, 84], [34, 84], [26, 210], [-26, 210]]); g.fillStyle = "#fffbe8"; g.fill(); g.stroke();
  for (let i = 0; i < 3; i++) { path([[0, 112 + i * 30], [9, 121 + i * 30], [0, 130 + i * 30], [-9, 121 + i * 30]]); g.fillStyle = ["#ff7ac8", "#48c8ff", "#4ade80"][i]; g.fill(); }
  // ruff
  for (let i = 0; i < 13; i++) { const a = Math.PI * (0.04 + 0.92 * i / 12); g.fillStyle = i % 2 ? "#fff" : "#ffd3ec"; g.beginPath(); g.ellipse(Math.cos(a) * 82, 62 + Math.sin(a) * 20, 15, 21, a - 1.57, 0, 7); g.fill(); g.lineWidth = 2.5; g.stroke(); }
  // head
  g.lineWidth = 4; const pill = () => { g.beginPath(); g.roundRect(-140, -62, 280, 128, 64); };
  g.save(); pill(); g.clip(); g.fillStyle = "#7ff5d8"; g.fillRect(-140, -62, 280, 128);
  g.fillStyle = "#a8fff0"; g.fillRect(-140, -52, 280, 15); g.fillStyle = "#4fd3b6"; g.fillRect(-140, 44, 280, 24); // shiny on top, darker below
  for (const m of [-1, 1]) { g.fillStyle = "#ffcf42"; g.beginPath(); g.ellipse(m * 146, 2, 32, 62, 0, 0, 7); g.fill(); g.stroke(); } // its two caps
  g.restore(); pill(); g.stroke();
  for (const m of [-1, 1]) { g.fillStyle = "rgba(255,122,200,.55)"; g.beginPath(); g.ellipse(m * 62, 22, 15, 9, 0, 0, 7); g.fill(); }
  // eyes: huge lashes
  for (const m of [-1, 1]) {
    g.lineWidth = 3.4; for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + m * (0.15 + i * 0.32); g.beginPath(); g.moveTo(m * 34 + Math.cos(a) * 17, -16 + Math.sin(a) * 21); g.lineTo(m * 34 + Math.cos(a) * 28, -16 + Math.sin(a) * 34); g.stroke(); }
    if (wink) { g.beginPath(); g.moveTo(m * 34 - 16, -14); g.quadraticCurveTo(m * 34, -4, m * 34 + 16, -14); g.stroke(); continue; }
    g.fillStyle = "#fff"; g.beginPath(); g.ellipse(m * 34, -16, 17, 21, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "#6a2fc4"; g.beginPath(); g.arc(m * 34 + Math.sin(t * 0.9) * 4, -11, 9, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(m * 34 + 3, -15, 3, 0, 7); g.fill();
  }
  // mouth, then the moustache: two vectors, pointing away from each other
  g.fillStyle = "#8a1846"; g.beginPath(); g.ellipse(0, 45, 14, 3 + jaw, 0, 0, 7); g.fill(); g.lineWidth = 3; g.stroke();
  for (const m of [-1, 1]) { g.save(); g.scale(m, 1); g.translate(0, talk ? -jaw * 0.2 : 0); path([[2, 20], [70, 8], [66, -8], [128, 10], [82, 46], [80, 28], [2, 37]]); g.fillStyle = "#ff7ac8"; g.fill(); g.lineWidth = 4; g.stroke(); g.restore(); }
  g.fillStyle = "#ffcf42"; g.beginPath(); g.ellipse(0, 18, 11, 9, 0, 0, 7); g.fill(); g.stroke();
  // crown
  path([[-74, -64], [-84, -98], [84, -98], [74, -64]]); g.fillStyle = "#ffcf42"; g.fill(); g.stroke();
  const die = (dx, dy, pts, color, n) => { g.save(); g.translate(dx, dy); g.rotate(Math.sin(t * 2 + dx) * 0.08); path(pts); g.fillStyle = color; g.fill(); g.stroke(); g.fillStyle = ink; g.font = "900 17px ui-monospace, Consolas, monospace"; g.textAlign = "center"; g.fillText(n, 0, 7); g.restore(); };
  die(-56, -120, [[0, -27], [25, 18], [-25, 18]], "#4ade80", "4"); die(56, -118, [[-19, -19], [19, -19], [19, 19], [-19, 19]], "#48c8ff", "6"); die(0, -132, [[0, -40], [31, 0], [0, 40], [-31, 0]], "#ff7ac8", "8");
  g.restore();
}
function trophy(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = "#1b1030"; g.lineWidth = 1.4; g.fillStyle = "#ffcf42";
  g.beginPath(); g.moveTo(-6, -14); g.lineTo(6, -14); g.quadraticCurveTo(6, -4, 1.5, -4); g.lineTo(1.5, -1); g.lineTo(5, 0); g.lineTo(5, 2); g.lineTo(-5, 2); g.lineTo(-5, 0); g.lineTo(-1.5, -1); g.lineTo(-1.5, -4); g.quadraticCurveTo(-6, -4, -6, -14); g.closePath(); g.fill(); g.stroke();
  for (const m of [-1, 1]) { g.beginPath(); g.arc(m * 7, -10, 3, 0, 7); g.stroke(); }
  g.restore();
}
function sky(g, W, H, t, k = 1) {
  const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, "#3b1f7a"); s.addColorStop(0.5, "#c04fb0"); s.addColorStop(1, "#ffb27a"); g.fillStyle = s; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H * 0.34); g.rotate(t * 0.12); g.fillStyle = "rgba(255,240,170,.13)";
  for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(-W * 0.18, -H); g.lineTo(W * 0.18, -H); g.closePath(); g.fill(); }
  g.restore();
  for (let i = 0; i < 26; i++) { const x = (i * 137.5) % W, y = (i * 71.3 + t * (6 + i % 5)) % H, r = 2 + i % 4; g.fillStyle = ["#fff", "#ffe680", "#7ff5d8"][i % 3]; g.globalAlpha = k * (0.4 + 0.5 * Math.sin(t * 2 + i) ** 2); g.beginPath(); for (let a = 0; a < 6; a++) g.lineTo(x + Math.cos(a * 1.047) * r, y + Math.sin(a * 1.047) * r); g.fill(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 5; i++) { const x = ((i * 0.27 * W + t * 9 * (1 + i % 2)) % (W + 160)) - 80, y = H * (0.6 + 0.09 * i); g.fillStyle = "rgba(255,255,255,.75)"; for (const [a, b, c] of [[-26, 4, 16], [0, -6, 23], [26, 4, 17]]) { g.beginPath(); g.arc(x + a, y + b, c, 0, 7); g.fill(); } }
}

// ---- sound: our own tune, sung by nobody
function noises(audio) {
  if (!audio) return new Proxy({}, { get: () => () => {} });
  const { ctx } = audio, out = ctx.createGain(); out.gain.value = 0.8; out.connect(audio.out);
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const note = (type, n, at, len, vol, to = n) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz(n), at); if (to !== n) o.frequency.exponentialRampToValueAtTime(hz(to), at + len); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len); o.connect(g).connect(out); o.start(at); o.stop(at + len + 0.02); };
  // "la": a buzzy voice through two mouth shapes
  const la = (n, at, len, vol) => { const o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(), g = ctx.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(hz(n - 1), at); o.frequency.exponentialRampToValueAtTime(hz(n), at + 0.05); v.frequency.value = 6; vg.gain.value = hz(n) * 0.012; v.connect(vg).connect(o.frequency); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.03); g.gain.setValueAtTime(vol, at + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, at + len); for (const [f, k] of [[780, 1], [1250, 0.6], [2700, 0.16]]) { const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = "bandpass"; b.Q.value = 7; b.frequency.value = f; bg.gain.value = k; o.connect(b).connect(bg).connect(g); } g.connect(out); for (const x of [o, v]) { x.start(at); x.stop(at + len + 0.02); } };
  const tick = (at, vol) => { const b = ctx.createBuffer(1, 900, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 900; i++) d[i] = (R() * 2 - 1) * (1 - i / 900) ** 3; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = "highpass"; f.frequency.value = 5000; g.gain.value = vol; s.connect(f).connect(g).connect(out); s.start(at); };
  // 8 bars of 8 swung eighths: [when, note, how many eighths]
  const TUNE = [[0, 72, 1], [1, 72, 1], [2, 69, 1], [3, 72, 2], [6, 74, 1], [7, 72, 1], [8, 69, 2], [11, 66, 1], [12, 69, 3], [16, 70, 1], [17, 70, 1], [18, 67, 1], [19, 70, 2], [22, 72, 1], [23, 74, 1], [24, 76, 2], [27, 74, 1], [28, 72, 3],
    [32, 77, 2], [34, 76, 1], [35, 77, 1], [37, 72, 2], [40, 74, 1], [41, 74, 1], [42, 72, 1], [43, 69, 3], [48, 70, 1], [49, 69, 1], [50, 67, 1], [51, 74, 2], [54, 73, 1], [55, 72, 1], [56, 70, 1], [57, 67, 1], [58, 64, 1], [59, 65, 4]];
  const BASS = [[41, 48], [38, 45], [43, 50], [36, 43], [41, 45], [38, 42], [43, 36], [41, 36]], CHORD = [[65, 69, 74], [66, 69, 72], [65, 70, 74], [64, 70, 74], [65, 69, 74], [66, 69, 72], [65, 70, 74], [65, 69, 72]];
  let next = 0, i = 0;
  return {
    // called every frame; writes the next moments of the tune
    music(fast) {
      const now = ctx.currentTime, len = 60 / (138 + fast * 34) / 2; if (next < now) next = now + 0.05;
      while (next < now + 0.25) {
        const at = next + (i % 2 ? len * 0.28 : 0), bar = Math.floor(i / 8) % 8, e = i % 8;
        for (const [w, n, l] of TUNE) if (w === i % 64) la(n, at, len * l * 0.92, 0.17);
        if (e % 4 === 0) note("triangle", BASS[bar][e / 4], at, len * 1.7, 0.3); if (e % 4 === 2) for (const n of CHORD[bar]) note("square", n, at, 0.09, 0.022);
        tick(at, e % 2 ? 0.05 : 0.11); next += len; i++;
      }
    },
    pop(k, big) { const t = ctx.currentTime, n = 62 + Math.round(k * 24) + Math.floor(R() * 4); note("sine", n, t, 0.09, 0.16, n + 9); if (big) { note("triangle", 40, t, 0.22, 0.4, 28); tick(t, 0.2); } },
    no() { const t = ctx.currentTime; note("square", 47, t, 0.11, 0.07); note("square", 43, t + 0.12, 0.17, 0.07); },
    start() { const t = ctx.currentTime; note("square", 76, t, 0.08, 0.07); note("square", 81, t + 0.08, 0.4, 0.07); },
    whoosh() { const t = ctx.currentTime; note("sawtooth", 40, t, 0.9, 0.09, 88); },
    choir() { const t = ctx.currentTime; for (const n of [53, 60, 65, 69, 72, 77]) la(n, t + R() * 0.06, 2.6, 0.07); },
    voice() { const t = ctx.currentTime, n = 40 + R() * 16; la(n, t, 0.055 + R() * 0.05, 0.13); },
    win() { const t = ctx.currentTime; [65, 65, 65, 69, 72, 69, 72, 77].forEach((n, j) => { const at = t + [0, 0.12, 0.24, 0.36, 0.5, 0.68, 0.8, 0.94][j]; note("square", n, at, j === 7 ? 1 : 0.13, 0.07); note("square", n - 12, at, j === 7 ? 1 : 0.13, 0.05); }); for (const n of [65, 69, 72, 77, 81]) la(n, t + 0.94, 1.5, 0.08); for (let j = 0; j < 14; j++) tick(t + 0.94 + j * 0.07, 0.16); },
    star() { const t = ctx.currentTime; [89, 93, 96, 101].forEach((n, j) => note("sine", n, t + j * 0.07, 0.6, 0.09)); },
    plop(k) { const n = 88 - Math.round(k * 26); note("sine", n, ctx.currentTime, 0.07, 0.06, n - 7); },
    stop() { out.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => out.disconnect(), 700); },
  };
}

export function rollUp({ who = "", calm = false, audio = null, drop = () => false, openSheet = null, closeSheet = null, warp = () => 1 } = {}) {
  if (!document.getElementById("ru-css")) { const s = document.createElement("style"); s.id = "ru-css"; s.textContent = CSS; document.head.append(s); }
  const W = innerWidth, H = innerHeight, noise = noises(audio), dpr = Math.min(devicePixelRatio || 1, 2);
  const shot = screenPicture(2), px = shot.width / W; // picture dots per screen dot
  const back = (() => { const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || [5, 10, 7]; return `rgb(${r}, ${g}, ${b})`; })();
  let floor = canvasOf(shot.width, shot.height), fg = floor.getContext("2d"), source = shot; fg.drawImage(shot, 0, 0);
  const sheet = document.getElementById("cabinet"), skip = new Set([sheet, document.getElementById("scrim")]);
  const firstPieces = findPieces([...document.body.children].flatMap((e) => (e.contains(sheet) && e !== sheet ? [...e.children] : [e])).filter((e) => !skip.has(e)));
  const layer = document.createElement("div"); layer.className = "ru-layer ds-own"; layer.dataset.noCz = ""; layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = `<canvas></canvas><div class="ru-got"></div><div class="ru-hud"><span><small>${NAME}'S BALL</small><b></b></span></div><div class="ru-win">${NAME} WINS!<small></small></div><div class="ru-say"><b>THE KING OF EVERYTHING ELSE</b><span></span></div><div class="ru-chip"></div>`;
  const view = layer.querySelector("canvas"), g = view.getContext("2d"), $ = (s) => layer.querySelector(s); view.width = W * dpr; view.height = H * dpr;
  const chip = $(".ru-chip"), hud = $(".ru-hud"), got = $(".ru-got"), say = $(".ru-say"), win = $(".ru-win"); win.querySelector("small").textContent = `${who || "PLAYER 1"}: 0 points`;

  // ---- what's happening
  let phase = "join", at = 0, t = 0, pieces = firstPieces, chipLeft = 0, look = 0, taps = 0, done = 0, shake = 0, dead = false, slide = null, opened = false, bigWord = "", count = 0;
  const Rmax = Math.min(W * 0.33, H * 0.2, 170), ball = { x: -30, y: H * 0.62, r: 9, rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], stuck: [] }, me = { a: 0, run: 0, face: 1, aim: null };
  const totals = [0, 0]; let half = 0;
  const weigh = (list) => list.reduce((n, p) => n + 1 + Math.sqrt(p.w * p.h) / 22, 0);
  const weight = (p) => 1 + Math.sqrt(p.w * p.h) / 22;
  totals[0] = weigh(firstPieces) || 1;
  let taken = 0;
  const progress = () => clamp((half + clamp(taken / totals[half])) / 2);
  const tell = (text, no = false, secs = 1.9) => { chip.textContent = text; chip.classList.toggle("no", no); chip.classList.add("on"); chipLeft = secs; };
  const go = (p) => { phase = p; at = 0; };
  const homeSprites = []; // to put everything back at the end

  // A piece of the picture on its own. Words and icons lose what's behind them.
  function cut(p) {
    const c = canvasOf(p.w * px, p.h * px), q = c.getContext("2d", { willReadFrequently: p.kind !== "box" }), box = [p.x * px, p.y * px, c.width, c.height];
    let under = back, mask = null;
    if (p.kind === "box") {
      if (p.round) { q.beginPath(); q.roundRect(0, 0, c.width, c.height, Math.min(p.round * px, c.width / 2, c.height / 2)); q.clip(); }
      q.drawImage(floor, ...box, 0, 0, c.width, c.height);
      try { const d = fg.getImageData(clamp(box[0] - 3, 0, floor.width - 1), clamp(box[1] + box[3] / 2, 0, floor.height - 1), 1, 1).data; under = `rgb(${d[0]}, ${d[1]}, ${d[2]})`; } catch { /* keep the page's colour */ }
    } else {
      q.drawImage(source, ...box, 0, 0, c.width, c.height);
      try {
        const im = q.getImageData(0, 0, c.width, c.height), d = im.data, spots = [0, c.width - 1, (c.height - 1) * c.width, c.width * c.height - 1].map((i) => i * 4);
        const [r, gr, b] = [0, 1, 2].map((k) => spots.map((i) => d[i + k]).sort((m, n) => m - n)[1]); under = `rgb(${r}, ${gr}, ${b})`;
        mask = canvasOf(c.width, c.height); const mg = mask.getContext("2d"), mi = mg.createImageData(c.width, c.height), md = mi.data;
        for (let i = 0; i < d.length; i += 4) { const off = Math.abs(d[i] - r) + Math.abs(d[i + 1] - gr) + Math.abs(d[i + 2] - b); d[i + 3] *= clamp((off - 16) / 60); md[i] = r; md[i + 1] = gr; md[i + 2] = b; md[i + 3] = off > 5 ? 255 : 0; }
        q.putImageData(im, 0, 0); mg.putImageData(mi, 0, 0);
      } catch { /* a picture from elsewhere: as it is */ }
    }
    if (mask) { for (const [a, b] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) fg.drawImage(mask, box[0] + a, box[1] + b); return c; } // only what it covered
    fg.fillStyle = under; fg.fillRect(box[0] - 1, box[1] - 1, box[2] + 2, box[3] + 2);
    return c;
  }
  function take(p) {
    p.taken = true; taken += weight(p); count++;
    const img = cut(p);
    if (!half) homeSprites.push({ img, x: p.x, y: p.y, w: p.w, h: p.h });
    if (p.kind === "box") for (const q of pieces) if (!q.taken && q.x >= p.x - 2 && q.y >= p.y - 2 && q.x + q.w <= p.x + p.w + 2 && q.y + q.h <= p.y + p.h + 2) { q.taken = true; taken += weight(q); count++; } // still on it: comes along
    // Where it touches the ball, facing out
    const cx = p.x + p.w / 2 - ball.x, cy = p.y + p.h / 2 - ball.y, d = Math.hypot(cx, cy), k = Math.min(1, ball.r * 0.94 / (d || 1));
    const n = unit([cx * k, cy * k, -Math.sqrt(Math.max(0.02, 1 - ((d * k) / ball.r) ** 2)) * ball.r]);
    let u = [1, 0, 0]; const dot = n[0]; u = unit([u[0] - n[0] * dot, -n[1] * dot, -n[2] * dot]);
    const fit = Math.min(1, ball.r * 2.1 / Math.max(p.w, p.h));
    ball.stuck.push({ img, solid: p.kind === "box", w: p.w * fit, h: p.h * fit, n: mulBack(ball.rot, n), u: mulBack(ball.rot, u), out: 1 + R() * 0.07, age: 0 });
    if (ball.stuck.length > 230) ball.stuck.splice(ball.stuck.findIndex((s) => s.w * s.h < 900) >>> 0 || 0, 1);
    const big = p.w * p.h > 9000; noise.pop(progress(), big); if (big && !calm) shake = 5;
    if (p.label && p.label.length > 2) { got.textContent = `${NAME} got \u201c${p.label}\u201d`; if (/^[A-Za-z][A-Za-z' ]{4,}$/.test(p.label) && (p.label.length > bigWord.length || R() < 0.1)) bigWord = p.label; }
  }

  // ---- rolling: to the nearest thing the ball is big enough for, a little drunk
  function roll(dt, limit) {
    const left = pieces.filter((p) => !p.taken);
    if (!left.length) return true;
    const lead = taken / totals[half] - at / limit, behind = clamp(-lead), reach = 3 + behind * 130 + Math.max(0, at - limit) * 260;
    if (!me.aim || me.aim.taken || (me.think -= dt) < 0) {
      const can = left.filter((p) => Math.max(p.w, p.h) < ball.r * 3.4), from = can.length ? can : left.slice(0, 3);
      let best = null, low = Infinity;
      for (const p of from) { const dx = p.x + p.w / 2 - ball.x, dy = p.y + p.h / 2 - ball.y, off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - me.a), Math.cos(Math.atan2(dy, dx) - me.a))); const v = Math.hypot(dx, dy) + off * 34; if (v < low) { low = v; best = p; } }
      me.aim = best; me.think = 1.1;
    }
    const a = me.aim, want = Math.atan2(a.y + a.h / 2 - ball.y, a.x + a.w / 2 - ball.x) + Math.sin(t * 2.3) * 0.28, off = Math.atan2(Math.sin(want - me.a), Math.cos(want - me.a));
    me.a += clamp(off, -5.5 * dt, 5.5 * dt);
    move(dt, (88 + ball.r * 1.7) * (1 + behind * 1.2) * (Math.abs(off) > 1.2 ? 0.45 : 1) * clamp(1 - lead * 5, 0.16, 1)); // ahead of time: he takes it slowly
    ball.x = clamp(ball.x, ball.r * 0.3, W - ball.r * 0.3); ball.y = clamp(ball.y, ball.r * 1.1, H - ball.r * 0.3);
    for (const p of left) {
      if (p.taken) continue;
      const nx = clamp(ball.x, p.x, p.x + p.w), ny = clamp(ball.y, p.y, p.y + p.h), near = Math.hypot(nx - ball.x, ny - ball.y);
      if (lead > 0.05 && near > ball.r * 0.3) continue; // (and picks up less at once)
      if (near < ball.r * 0.8 + reach && (Math.max(p.w, p.h) < ball.r * 3.4 || p === a && !left.some((q) => Math.max(q.w, q.h) < ball.r * 3.4))) take(p);
    }
    return false;
  }
  function move(dt, speed) {
    const dx = Math.cos(me.a) * speed * dt, dy = Math.sin(me.a) * speed * dt, far = Math.hypot(dx, dy);
    ball.x += dx; ball.y += dy; me.run += far * 0.16 + dt * 5;
    if (Math.abs(dx) > 0.2) me.face = dx > 0 ? 1 : -1;
    if (far) ball.rot = times(turn(unit([-dy, dx, 0]), far / ball.r), ball.rot); // rolls over the way it goes
  }
  function grow(dt) { const to = 9 + (Rmax - 9) * progress() ** 1.35; ball.r += (to - ball.r) * Math.min(1, dt * 4); for (const s of ball.stuck) s.age += dt; }

  // ---- halfway: he opens the character sheet himself
  async function openIt() {
    let pic = null, rects = [], list = [];
    try {
      await openSheet?.();
      const panel = sheet?.querySelector(".cabinet-panel");
      // Until it has slid all the way in (a slow phone takes its time)
      for (let still = 0, was = null, n = 0; panel && still < 4 && n < 45 && !dead; n++) { await new Promise((r) => setTimeout(r, 90)); const x = panel.getBoundingClientRect().left; still = x === was && x < W - 60 ? still + 1 : 0; was = x; }
      if (sheet?.classList.contains("open") && panel) {
        opened = true; pic = screenPicture(2);
        rects = [panel, ...sheet.querySelectorAll("#cabinetTabs button")].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
        list = findPieces([sheet]);
      }
    } catch (e) { console.warn("roll up: the sheet", e); }
    if (dead) return;
    if (!pic || !list.length) { half = 1; taken = 1; totals[1] = 1; return go("peel"); }
    const next = canvasOf(floor.width, floor.height), q = next.getContext("2d"); q.drawImage(floor, 0, 0);
    for (const r of rects) { const l = Math.max(0, r.left) * px, y = Math.max(0, r.top) * px, w = Math.min(W * px, r.right * px) - l, h = Math.min(H * px, r.bottom * px) - y; if (w > 0 && h > 0) q.drawImage(pic, l, y, w, h, l, y, w, h); }
    slide = { from: floor, k: 0 }; floor = next; fg = q; source = pic; pieces = list; half = 1; taken = 0; totals[1] = weigh(list); me.aim = null;
    tell(`${NAME} OPENED YOUR CHARACTER SHEET`); noise.whoosh(); go("roll2");
  }

  // ---- the King
  let lines = [], line = -1, typed = 0, hold = 0, talking = false;
  const confetti = []; let star = null, trophyAt = 0;
  function talk(dt, list) { // true once the last one has been read
    if (line < 0) { line = 0; typed = 0; hold = 0; say.classList.add("on"); }
    const text = list[line], was = Math.floor(typed); typed = Math.min(text.length, typed + dt * 40); talking = typed < text.length;
    const now = Math.floor(typed); if (now !== was) { say.querySelector("span").textContent = text.slice(0, now); if (now % 3 === 0 && /\w/.test(text[now - 1])) noise.voice(); }
    if (talking) return false;
    hold += dt; if (hold < 1.15 + text.length * 0.014) return false;
    if (line === list.length - 1) return true;
    line++; typed = 0; hold = 0; return false;
  }
  const party = (n) => { for (let i = 0; i < n; i++) confetti.push({ x: W * R(), y: -20 - R() * 160, vx: (R() - 0.5) * 60, vy: 90 + R() * 130, a: R() * 7, va: (R() - 0.5) * 12, c: pick(["#ffe680", "#ff7ac8", "#7ff5d8", "#48c8ff", "#fff"]), s: 5 + R() * 6 }); };

  function step(dt) {
    t += dt; at += dt; look = Math.max(0, look - dt); shake = Math.max(0, shake - dt * 22);
    if (chipLeft > 0 && (chipLeft -= dt) <= 0) chip.classList.remove("on");
    if (/^(join|roll1|roll2|tab)$/.test(phase) && t > 1.9) { noise.music(progress()); }
    hud.querySelector("b").textContent = sizeText(sizeAt(progress()));
    if (phase === "join") {
      if (at - dt < 0.9 && at >= 0.9) { tell("PLAYER 2 PRESSED START"); noise.start(); }
      if (at > 1.9) { hud.classList.add("on"); me.a = 0; move(dt, 70); }
      if (ball.x > 26) go("roll1");
    } else if (phase === "roll1") {
      grow(dt); if (roll(dt, ROLL_1)) { me.aim = null; go(openSheet ? "tab" : "peel"); }
    } else if (phase === "tab") { // to the Character tab at the edge
      grow(dt);
      const r = document.getElementById("cabinetTabs")?.getBoundingClientRect(), x = clamp((r?.left ?? W) + 10, 20, W - 14), y = clamp((r?.top ?? H * 0.2) + (r?.height ?? 80) / 2, 60, H - 60), far = Math.hypot(x - ball.x, y - ball.y);
      if (!me.opening && (far < ball.r + 16 || at > 4)) { me.opening = true; noise.pop(0.5, true); openIt(); }
      if (!me.opening) { me.a = Math.atan2(y - ball.y, x - ball.x); move(dt, 150); }
    } else if (phase === "roll2") {
      if (slide && (slide.k += dt * 3) >= 1) slide = null;
      grow(dt); if (at > 0.5 && roll(dt - 0 || dt, ROLL_2)) go("peel");
    } else if (phase === "peel") { // last of all, the screen itself
      if (at === dt || at - dt <= 0) { noise.whoosh(); tell(`${NAME} GOT EVERYTHING`); got.textContent = `${NAME} got \u201cthe background\u201d`; half = 1; taken = totals[1]; if (opened) { opened = false; closeSheet?.(); } }
      grow(dt); me.a += dt * 2; move(dt, 60 * (1 - clamp(at / 1.2)));
      const k = Math.min(1, dt * 3); ball.x = lerp(ball.x, W / 2, k); ball.y = lerp(ball.y, H * 0.66, k);
      if (at > 1.7) { hud.classList.remove("on"); got.textContent = ""; noise.choir(); go("king"); lines = kingLines({ who, size: sizeText(sizeAt(1)), count: count.toLocaleString("en-US"), thing: bigWord, taps }); }
    } else if (phase === "king") {
      const k = Math.min(1, dt * 2.4); ball.x = lerp(ball.x, W * 0.68, k); ball.y = lerp(ball.y, H * 0.62, k); ball.r = lerp(ball.r, Math.min(Rmax, H * 0.075), k); me.run = 0;
      if (at > 1.8 && talk(dt, lines)) { say.classList.remove("on"); go("party"); noise.win(); party(calm ? 50 : 130); win.classList.add("on"); talking = false; }
      if (line === lines.length - 1) trophyAt = Math.min(1, trophyAt + dt * 0.5);
    } else if (phase === "party") {
      if (at < 2.4 && R() < dt * 5) party(8);
      if (at > 4.2) { win.classList.remove("on"); line = -1; go("star"); }
    } else if (phase === "star") {
      if (!star) { star = { k: 0 }; noise.whoosh(); }
      const was = star.k; star.k = Math.min(1, star.k + dt * 0.7); if (star.k === 1 && was < 1) noise.star();
      if (talk(dt, LAST_LINES.map((f) => f(who)))) { say.classList.remove("on"); talking = false; go("home"); }
    } else if (phase === "home") {
      if (at > 3.3) { done = 1; }
    }
    for (const c of confetti) { c.x += (c.vx + Math.sin(t * 3 + c.a) * 30) * dt; c.y += c.vy * dt; c.a += c.va * dt; }
    if (confetti.length && confetti[0].y > H + 40) confetti.shift();
  }

  // ---- drawing
  function drawBall(x, y, r, spin = 1) {
    const m = times(TILT, ball.rot), z = r / Math.max(1, ball.r), list = [];
    for (const s of ball.stuck) { const n = mul(m, s.n); list.push([n[2], s, n]); }
    list.sort((a, b) => a[0] - b[0]);
    let core = false;
    const body = () => { core = true; const c = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); c.addColorStop(0, "#6f5aa8"); c.addColorStop(1, "#1b1030"); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "#ffe680"; for (let i = 0; i < 14; i++) { const h = 1 - (2 * i + 1) / 14, a = i * 2.4, q = Math.sqrt(1 - h * h), p = mul(m, [Math.cos(a) * q, Math.sin(a) * q, h]); if (p[2] > 0) { g.beginPath(); g.arc(x + p[0] * r, y + p[1] * r, Math.max(1, r * 0.1 * p[2]), 0, 7); g.fill(); } } };
    for (const [depth, s, n] of list) {
      if (!core && depth > -0.12) body();
      const wide = Math.max(s.w, s.h) * z; if (depth < -0.12 && wide < r * 0.9) continue;
      const u = mul(m, s.u), v = cross(n, u), pop = z * (1 + 0.7 * Math.max(0, 1 - s.age * 5)) * spin, o = r * s.out;
      g.save(); g.transform(u[0] * pop, u[1] * pop, v[0] * pop, v[1] * pop, x + n[0] * o, y + n[1] * o);
      if (!s.solid) g.globalAlpha = clamp(0.62 + depth * 0.5, 0.45, 1);
      g.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
      if (s.solid) { g.globalAlpha = 0.5; g.strokeStyle = "#7f9c8c"; g.lineWidth = 0.8; g.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h); g.globalAlpha = clamp(0.4 - depth * 0.45); g.fillStyle = "#0b0716"; g.fillRect(-s.w / 2, -s.h / 2, s.w, s.h); }
      g.restore();
    }
    if (!core) body();
  }
  function shadow(x, y, r) { g.fillStyle = "rgba(0,0,0,.4)"; g.beginPath(); g.ellipse(x, y, r * 0.95, r * 0.34, 0, 0, 7); g.fill(); }
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (shake) g.translate((R() - 0.5) * shake, (R() - 0.5) * shake);
    const rolling = /^(join|roll1|tab|roll2)$/.test(phase);
    if (rolling) {
      g.drawImage(slide ? slide.from : floor, 0, 0, W, H);
      if (slide) g.drawImage(floor, W * (1 - ease(slide.k)), 0, W, H);
    } else if (phase !== "home") {
      sky(g, W, H, t);
      if (phase === "peel") { const k = ease(clamp(at / 1.25)); if (k < 1) { g.save(); g.translate(ball.x, ball.y); g.rotate(calm ? 0 : k * 2.2); g.scale(1 - k, 1 - k); g.translate(-ball.x, -ball.y); g.drawImage(floor, 0, 0, W, H); g.restore(); } }
    }
    if (rolling || phase === "peel") {
      const up = ball.y - ball.r * 0.55, gap = ball.r + 9, mx = ball.x - Math.cos(me.a) * gap, my = ball.y - Math.sin(me.a) * gap * 0.75 + 8, front = my > ball.y;
      shadow(ball.x, ball.y + ball.r * 0.28, ball.r);
      const him = () => man(g, mx, my, 1, { run: me.run, face: me.face, push: !look, look });
      if (!front) him(); drawBall(ball.x, up, ball.r); if (front) him();
    }
    if (/^(king|party|star)$/.test(phase)) {
      const down = phase === "king" ? ease(clamp(at / 1.6)) : 1, s = Math.min(W / 330, H / 620, 1.7), ky = lerp(-H * 0.35, H * 0.27, down) + Math.sin(t * 1.7) * 5;
      king(g, W / 2, ky, s, { t, talk: talking, arm: phase === "party" ? 0.8 + Math.sin(t * 9) * 0.35 : phase === "star" ? Math.max(0, 1 - at) * 1.2 : 0 });
      const gx = W * 0.27, gy = H * 0.675, jump = phase === "party" ? Math.abs(Math.sin(at * 6)) * 26 : 0;
      if (!star) { shadow(ball.x, ball.y + ball.r * 0.7, ball.r); drawBall(ball.x, ball.y - ball.r * 0.2, ball.r); }
      else {
        const k = ease(star.k), sx = lerp(W * 0.68, W * 0.86, k), sy = lerp(H * 0.62, H * 0.07, k) - Math.sin(k * Math.PI) * 40;
        if (star.k < 1) { ball.rot = times(turn([0, 0, 1], 0.12), ball.rot); drawBall(sx, sy, ball.r * (1 - k * 0.94)); }
        else { const z = 9 + Math.sin(t * 7) * 3; g.fillStyle = "#fff"; g.shadowColor = "#ffe680"; g.shadowBlur = 18; g.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? z * 0.32 : z * 1.7; g.lineTo(sx + Math.cos(i * 0.785 + t) * q, sy + Math.sin(i * 0.785 + t) * q); } g.closePath(); g.fill(); g.shadowBlur = 0; }
      }
      man(g, gx, gy - jump, 1.9, { run: 0, face: 1, cheer: phase === "party" ? at : 0, look });
      if (trophyAt) { const ty = lerp(ky + 90, gy - 96 - jump, ease(trophyAt)), tx = lerp(W / 2, gx, ease(trophyAt)); trophy(g, tx, ty, 1.25); }
    }
    if (phase === "home") { // everything drops back where it was, the big things first
      g.fillStyle = back; g.fillRect(0, 0, W, H);
      const list = homeSprites, n = list.length || 1;
      if (at < 0.6) { g.globalAlpha = 1 - at / 0.6; sky(g, W, H, t, 1 - at / 0.6); g.globalAlpha = 1; }
      for (let i = n - 1, j = 0; i >= 0 && list[i]; i--, j++) {
        const s = list[i], k = clamp((at - 0.3 - (j / n) * 1.7) / 0.5); if (!k) continue;
        const e = 1 - (1 - k) ** 3, x = lerp(W * 0.86, s.x + s.w / 2, e), y = lerp(H * 0.07, s.y + s.h / 2, e) - Math.sin(e * Math.PI) * 30;
        if (k === 1 && !s.landed) { s.landed = true; if (j % 4 === 0) noise.plop(j / n); }
        g.save(); g.translate(x, y); g.rotate((1 - e) * (i % 2 ? 4 : -4)); g.scale(0.15 + e * 0.85, 0.15 + e * 0.85); g.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h); g.restore();
      }
      if (at > 2.5) { g.globalAlpha = clamp((at - 2.5) / 0.5); g.drawImage(shot, 0, 0, W, H); g.globalAlpha = 1; }
    }
    for (const c of confetti) { g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.scale(1, Math.cos(c.a * 1.7)); g.fillStyle = c.c; g.fillRect(-c.s / 2, -c.s / 2, c.s, c.s); g.restore(); }
  }

  return new Promise((over) => {
    document.body.append(layer);
    const tap = (e) => {
      e.preventDefault(); e.stopPropagation(); if (e.type !== "pointerdown") return;
      noise.no(); look = 0.8; const list = /^(king|party|star|home)$/.test(phase) ? KING_TAPS : TAPS; tell(list[taps++ % list.length], true, 1.5);
    };
    for (const k of ["pointerdown", "pointerup", "click", "touchstart", "touchmove", "wheel", "contextmenu"]) layer.addEventListener(k, tap, { passive: false });
    const key = (e) => { if (e.key !== "Tab" && e.key !== "Escape" && e.key.length > 1 && !e.key.startsWith("Arrow") && e.key !== "Enter") return; e.preventDefault(); e.stopPropagation(); if (e.key === "Enter" || e.key.startsWith("Arrow")) { look = 0.8; noise.no(); tell(TAPS[taps++ % TAPS.length], true, 1.5); } };
    document.addEventListener("keydown", key, true);
    let last = performance.now(), raf = 0;
    const end = (how) => { if (dead) return; dead = true; cancelAnimationFrame(raf); clearInterval(iv); document.removeEventListener("keydown", key, true); if (opened) closeSheet?.(); noise.stop(); layer.remove(); over(how); };
    const tick = () => {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); if (dt < 0.004) return; last = now;
      if (drop()) return end("dropped");
      if (innerWidth !== W) return end("over"); // the phone was turned: its picture of the page no longer fits
      try { for (let n = Math.max(1, Math.round(warp({ phase, t }) * dt * 60)), d = Math.min(1 / 30, dt * warp({ phase, t }) / n); n > 0 && !done; n--) step(d); draw(); } catch (e) { console.error("roll up", e); return end("over"); }
      if (done) end("over");
    };
    const frame = () => { tick(); if (!dead) raf = requestAnimationFrame(frame); };
    const iv = setInterval(() => { if (performance.now() - last > 90 && !document.hidden) tick(); }, 60); // goes on where frames are held back
    raf = requestAnimationFrame(frame);
  });
}
