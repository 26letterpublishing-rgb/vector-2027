// The claw machine (hallucination #80; Jason, 2026-12-21): a 3D arcade machine full of the character's own Ability
// balls. Steer the claw, drop it, three tries. Rules: engine/clawmachine.js. The same balls and physics as the vending
// machine (ui/vending.js). It opens from the wheel's question mark (questionMark in ui/misfortune.js).
import * as THREE from "../vendor/three.module.min.js";
import * as CANNON from "../vendor/cannon-es.js";
import { ballAuras, ballMaterial, ballOrder, ballSize, paintedBall, RARE } from "./ballfx.js";
import { CLAW, clawGrip, clawHolds, clawBalls } from "../engine/clawmachine.js";

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (k) => k * k * (3 - 2 * k);
const mix = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The glass case, in metres or so; the chute is its front left corner.
const X = 1, Z = 0.72, TOP = 2.72, CHUTE = { x: -0.46, z: 0.2, h: 0.62 }, HOME = { x: -0.73, z: 0.46 }, REST = 0.6, RAIL = 2.5;
const STEP = 1 / 120; // physics always moves in equal steps: a short leftover step throws touching balls apart (Jason's phone, 2026-12-21)
const CARD_MS = 45000; // *the card closes by itself after this long, so nobody is ever stuck
const PINK = "#ff3fa4", CYAN = "#36fffb", GOLD = "#ffd95a";

const CSS = `
.claw-layer{position:fixed;inset:0;z-index:9850;background:radial-gradient(ellipse at 50% 42%,#2a0d42 0%,#0c0516 58%,#030107 100%);touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden;animation:clawIn .7s both;font-family:Consolas,ui-monospace,Menlo,monospace;color:#fff}
.claw-layer *{box-sizing:border-box}
.claw-layer.off{animation:clawOff .55s ease-in both}
@keyframes clawIn{from{opacity:0}}
@keyframes clawOff{0%{transform:none;filter:none}45%{transform:scale(1,.006);filter:brightness(5)}100%{transform:scale(0,.004);filter:brightness(9)}}
.claw-title{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.claw-stage{position:absolute;inset:0 0 176px 0}
.claw-stage canvas{width:100%;height:100%;display:block}
.claw-panel{position:absolute;left:0;right:0;bottom:0;height:176px;padding:12px 18px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(#3b1458,#1a0829 70%);border-top:3px solid ${PINK};box-shadow:0 -6px 28px rgba(255,63,164,.4),inset 0 2px 0 rgba(255,255,255,.25)}
.claw-row{max-width:440px;height:100%;margin:0 auto;display:grid;grid-template-columns:128px 1fr 112px;align-items:center}
.claw-base{width:124px;height:124px;border-radius:50%;background:radial-gradient(circle,#07030c 0 30%,#241033 31% 60%,#4a2168 61% 100%);box-shadow:inset 0 4px 12px #000,0 0 0 2px #6d3a92;position:relative;cursor:grab}
.claw-base::before{content:"";position:absolute;inset:7px;border-radius:50%;background:conic-gradient(from -8deg,${CYAN} 0 16deg,transparent 0 90deg,${CYAN} 0 106deg,transparent 0 180deg,${CYAN} 0 196deg,transparent 0 270deg,${CYAN} 0 286deg,transparent 0);-webkit-mask:radial-gradient(circle,transparent 48px,#000 49px 53px,transparent 54px);mask:radial-gradient(circle,transparent 48px,#000 49px 53px,transparent 54px)}
.claw-knob{position:absolute;left:50%;top:50%;width:66px;height:66px;margin:-33px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 5%,#ff9ad0 14%,#ff2f9c 45%,#7d0a4c 100%);box-shadow:0 10px 14px rgba(0,0,0,.6);pointer-events:none}
.claw-mid{text-align:center}
.claw-lamps{display:flex;justify-content:center;gap:9px;margin:4px 0 0}
.claw-lamps i{width:15px;height:15px;border-radius:50%;background:#33204a;box-shadow:inset 0 2px 3px #000}
.claw-lamps i.on{background:${GOLD};box-shadow:0 0 12px ${GOLD},inset 0 -2px 3px #b06a00}
.claw-mid small{font-size:12px;letter-spacing:2px;color:#d9b8f2}
.claw-bar{height:7px;margin:7px 10px 10px;border-radius:4px;background:#33204a;overflow:hidden}
.claw-bar i{display:block;height:100%;background:${CYAN};transform-origin:left}
.claw-bar i.low{background:#ffb15e}
.claw-time.low{color:#ffb15e!important;text-shadow:0 0 14px #ffb15e!important}
.claw-time{font-size:46px;line-height:1;font-weight:700;color:${CYAN};text-shadow:0 0 12px ${CYAN};font-variant-numeric:tabular-nums}
.claw-drop{width:108px;height:108px;border:0;border-radius:50%;padding:0;font-family:inherit;font-weight:900;font-size:21px;letter-spacing:1px;color:#3b1c00;background:radial-gradient(circle at 38% 26%,#fffbe0 0 6%,#ffe37a 22%,#ffb51f 58%,#b56200 100%);box-shadow:0 8px 0 #6d3800,0 12px 20px rgba(0,0,0,.6),0 0 26px rgba(255,190,50,.55);cursor:pointer;touch-action:none}
.claw-drop:active,.claw-drop.down{transform:translateY(6px);box-shadow:0 2px 0 #6d3800,0 0 14px rgba(255,190,50,.4)}
.claw-drop:disabled{filter:saturate(.35) brightness(.6)}
.claw-drop:focus-visible{outline:3px solid ${CYAN};outline-offset:4px}
.claw-say{position:absolute;left:0;right:0;bottom:186px;text-align:center;pointer-events:none;font-weight:900;font-size:25px;letter-spacing:2px;text-shadow:0 2px 0 #000,0 0 5px #000,0 0 16px currentColor;opacity:0;transition:opacity .25s}
.claw-say.show{opacity:1}
.claw-say small{display:block;font-size:14px;letter-spacing:2px;color:#fff;text-shadow:0 1px 3px #000,0 0 6px #000;margin-top:3px}
.claw-card{position:absolute;left:50%;top:50%;width:min(350px,calc(100% - 32px));max-height:calc(100% - 40px);overflow:auto;touch-action:pan-y;transform:translate(-50%,-50%);background:linear-gradient(#210c35,#0e0518);border:2px solid var(--c);border-radius:18px;box-shadow:0 0 44px color-mix(in srgb,var(--c) 55%,transparent),0 20px 50px #000;padding:22px 20px 20px;text-align:center;animation:clawCard .5s cubic-bezier(.2,1.5,.4,1) both}
@keyframes clawCard{from{opacity:0;transform:translate(-50%,-50%) scale(.4)}}
.claw-card h2{margin:0;font-size:14px;letter-spacing:3px;color:${GOLD}}
.claw-card img{width:92px;height:92px;margin:14px 0 6px;filter:drop-shadow(0 0 14px var(--c))}
.claw-card h3{margin:0 0 2px;font-size:23px;line-height:1.2;color:var(--c)}
.claw-card .tag{font-size:13px;color:#c5aedb;margin:0 0 12px}
.claw-card .text{font-size:15px;line-height:1.5;color:#f3eaff;margin:0 0 18px;text-align:left}
.claw-card button{width:100%;min-height:50px;border:0;border-radius:12px;font-family:inherit;font-weight:700;font-size:17px;color:#1c0a2b;background:linear-gradient(#fff3b8,#ffb51f);cursor:pointer}
.claw-bit{position:absolute;width:9px;height:13px;pointer-events:none}
@media (max-height:640px){.claw-stage{bottom:142px}.claw-panel{height:142px;padding-top:6px}.claw-say{bottom:150px}.claw-row{zoom:.86}}
`;

// ------------------------------------------------------------ sounds (all made here) ---
function sounds(ctx, out) {
  if (!ctx || !out) return new Proxy({}, { get: () => () => {} });
  const bus = ctx.createGain(); bus.gain.value = 0.55; bus.connect(out);
  const at = (d = 0) => ctx.currentTime + 0.01 + d, N = (n) => 440 * 2 ** ((n - 69) / 12);
  const env = (g, t, len, vol, attack) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };
  const tone = (f, d, len, { type = "square", vol = 0.1, to = null, attack = 0.006 } = {}) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = at(d);
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    env(g, t, len, vol, attack); o.connect(g).connect(bus); o.start(t); o.stop(t + len + 0.03);
  };
  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), h = hiss.getChannelData(0);
  for (let i = 0; i < h.length; i += 1) h[i] = Math.random() * 2 - 1;
  const noise = (d, len, { f = 1500, to = null, q = 1, vol = 0.2, type = "bandpass" } = {}) => {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = at(d);
    s.buffer = hiss; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
    env(g, t, len, vol, 0.005); s.connect(b).connect(g).connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.03);
  };
  // The motor: one steady hum whose loudness and pitch follow the claw
  const mg = ctx.createGain(), mf = ctx.createBiquadFilter(), m1 = ctx.createOscillator(), m2 = ctx.createOscillator();
  mg.gain.value = 0; mf.type = "lowpass"; mf.frequency.value = 700; m1.type = m2.type = "sawtooth"; m1.frequency.value = 88; m2.frequency.value = 133;
  m1.connect(mf); m2.connect(mf); mf.connect(mg).connect(bus); m1.start(); m2.start();
  // The machine's tune: 16 steps a bar, four bars round
  const LEAD = [
    [76, 0, 79, 0, 83, 0, 79, 76, 81, 0, 79, 0, 76, 0, 74, 0], [77, 0, 81, 0, 84, 0, 81, 77, 83, 0, 81, 0, 79, 0, 77, 0],
    [76, 0, 79, 0, 83, 0, 88, 86, 84, 0, 83, 0, 81, 0, 79, 0], [77, 78, 79, 0, 74, 75, 76, 0, 71, 0, 74, 0, 72, 0, 0, 0],
  ], BASS = [48, 53, 45, 43];
  let step = 0, next = 0, tune = null;
  const play = () => {
    if (ctx.state !== "running") return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.35) {
      const bar = (step >> 4) % 4, s = step % 16, d = next - ctx.currentTime - 0.01, n = LEAD[bar][s];
      if (n) { tone(N(n), d, 0.11, { vol: 0.028 }); tone(N(n + 12) * 1.006, d, 0.06, { vol: 0.01 }); }
      if (s % 4 === 0) tone(N(BASS[bar]), d, 0.16, { type: "triangle", vol: 0.12 });
      if (s % 4 === 2) { tone(N(BASS[bar] + 12), d, 0.08, { type: "triangle", vol: 0.07 }); noise(d, 0.03, { f: 7000, type: "highpass", vol: 0.025 }); }
      step += 1; next += 0.118;
    }
  };
  return {
    drumroll: () => { for (let i = 0; i < 24; i += 1) noise(i * 0.033, 0.05, { f: 420, q: 0.8, vol: 0.05 + i * 0.007 }); },
    letter: (i) => { tone(N(60 + [0, 4, 7, 12, 16][i % 5] + (i > 9 ? 5 : 0)), 0, 0.12, { vol: 0.07 }); noise(0, 0.05, { f: 700, vol: 0.25 }); },
    fanfare: () => {
      for (const [n, d, l] of [[72, 0, 0.12], [72, 0.14, 0.1], [72, 0.26, 0.1], [77, 0.38, 0.3], [76, 0.7, 0.12], [77, 0.84, 0.12], [79, 0.98, 0.12], [84, 1.12, 0.6]]) { tone(N(n), d, l + 0.06, { type: "sawtooth", vol: 0.07, attack: 0.015 }); tone(N(n - 5), d, l + 0.06, { type: "sawtooth", vol: 0.045, attack: 0.015 }); }
      for (const [n, d] of [[48, 0], [53, 0.38], [55, 0.84], [48, 1.12]]) tone(N(n), d, 0.3, { type: "triangle", vol: 0.25 }); noise(1.12, 0.9, { f: 5200, type: "highpass", vol: 0.12 });
    },
    yank: () => { noise(0, 0.7, { f: 300, to: 2600, q: 0.8, vol: 0.35 }); tone(180, 0, 0.6, { type: "sawtooth", vol: 0.06, to: 520 }); },
    powerUp: () => { for (let i = 0; i < 4; i += 1) { noise(i * 0.22, 0.05, { f: 3000, q: 4, vol: 0.16 }); tone(60, i * 0.22, 0.12, { type: "sawtooth", vol: 0.1 }); } [60, 64, 67, 72, 76].forEach((n, i) => tone(N(n), 1 + i * 0.09, 0.16, { vol: 0.07 })); },
    music: (on) => { if (on && !tune) { play(); tune = setInterval(play, 120); } if (!on) { clearInterval(tune); tune = null; } },
    motor: (k) => { mg.gain.setTargetAtTime(0.16 * k, ctx.currentTime, 0.05); m1.frequency.setTargetAtTime(80 + 40 * k, ctx.currentTime, 0.06); m2.frequency.setTargetAtTime(121 + 60 * k, ctx.currentTime, 0.06); },
    press: () => { noise(0, 0.05, { f: 1200, vol: 0.3 }); tone(520, 0, 0.09, { vol: 0.09 }); tone(780, 0.07, 0.12, { vol: 0.09 }); },
    tick: () => tone(1250, 0, 0.05, { vol: 0.05 }),
    clank: () => { noise(0, 0.09, { f: 2600, q: 3, vol: 0.4 }); for (const f of [610, 1370, 2210]) tone(f, 0, 0.18, { type: "triangle", vol: 0.08 }); noise(0.05, 0.16, { f: 900, vol: 0.2 }); },
    creak: () => { tone(330, 0, 0.35, { type: "sawtooth", vol: 0.035, to: 240 }); noise(0, 0.3, { f: 1500, to: 900, q: 12, vol: 0.3 }); },
    slip: () => { tone(900, 0, 0.45, { type: "sine", vol: 0.22, to: 170 }); noise(0, 0.12, { f: 3000, q: 5, vol: 0.2 }); },
    thud: () => { noise(0, 0.06, { f: 500, vol: 0.35 }); tone(190, 0, 0.09, { type: "triangle", vol: 0.2, to: 110 }); },
    aww: () => { [67, 66, 65, 60].forEach((n, i) => tone(N(n), i * 0.17, i === 3 ? 0.55 : 0.15, { type: "sawtooth", vol: 0.08, to: i === 3 ? N(57) : null })); },
    chute: () => { for (let i = 0; i < 6; i += 1) { noise(i * 0.1, 0.05, { f: 600 + i * 90, vol: 0.3 }); tone(230 - i * 14, i * 0.1, 0.07, { type: "triangle", vol: 0.16 }); } },
    win: () => {
      [60, 64, 67, 72, 67, 72, 76, 79].forEach((n, i) => { tone(N(n + 12), i * 0.1, 0.13, { vol: 0.08 }); tone(N(n), i * 0.1, 0.13, { type: "sawtooth", vol: 0.05 }); });
      for (const n of [72, 76, 79, 84]) tone(N(n), 0.82, 1.3, { type: "sawtooth", vol: 0.045 });
      for (let i = 0; i < 18; i += 1) tone(2200 + Math.random() * 2400, 0.8 + i * 0.06, 0.18, { type: "sine", vol: 0.05 });
    },
    pop: () => { noise(0, 0.3, { f: 2400, to: 500, q: 0.6, vol: 0.6 }); [84, 88, 91, 96].forEach((n, i) => tone(N(n), i * 0.05, 0.5, { type: "sine", vol: 0.1 })); },
    die: () => { tone(420, 0, 1.3, { type: "sawtooth", vol: 0.12, to: 38 }); noise(0.1, 0.9, { f: 900, to: 120, vol: 0.15 }); },
    stop: () => { clearInterval(tune); bus.gain.setTargetAtTime(0, ctx.currentTime, 0.12); setTimeout(() => { m1.stop(); m2.stop(); bus.disconnect(); }, 900); },
  };
}

// ------------------------------------------------------------ pictures painted for the machine ---
function painted(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const LETTERS = "Rockwell,'Roboto Slab',Georgia,serif";
function neon(g, s, x, y, px, color, max) {
  g.font = `900 ${px}px ${LETTERS}`; const w = g.measureText(s).width; if (w > max) g.font = `900 ${(px * max) / w}px ${LETTERS}`;
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.shadowColor = color; g.shadowBlur = px * 0.32;
  g.strokeStyle = color; g.lineWidth = px * 0.15; g.strokeText(s, x, y); g.shadowBlur = 0; g.fillStyle = "#fff"; g.fillText(s, x, y);
}
const fillDown = (g, w, h, ...stops) => { const k = g.createLinearGradient(0, 0, 0, h); stops.forEach((c, i) => k.addColorStop(i / (stops.length - 1), c)); g.fillStyle = k; g.fillRect(0, 0, w, h); };
const signArt = () => painted(1024, 340, (g, w, h) => {
  fillDown(g, w, h, "#5b1789", "#1d0533"); g.globalAlpha = 0.2;
  for (let i = 0; i < 28; i += 2) { g.fillStyle = i % 4 ? PINK : CYAN; g.beginPath(); g.moveTo(w / 2, h * 1.25); g.arc(w / 2, h * 1.25, w, Math.PI + (i * Math.PI) / 28, Math.PI + ((i + 1) * Math.PI) / 28); g.fill(); }
  g.globalAlpha = 1; neon(g, "GRAB YOUR", w / 2, 88, 104, CYAN, 760); neon(g, "BALLS!", w / 2, 224, 176, PINK, 900);
});
const backArt = () => painted(512, 700, (g, w, h) => {
  fillDown(g, w, h, "#14305e", "#5a1c86", "#c22b86"); g.globalAlpha = 0.16; g.fillStyle = "#fff";
  for (let i = 0; i < 24; i += 2) { g.beginPath(); g.moveTo(w / 2, h * 0.62); g.arc(w / 2, h * 0.62, h, (i * Math.PI) / 12, ((i + 1) * Math.PI) / 12); g.fill(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 46; i += 1) {
    const x = (i * 197) % w, y = (i * 331) % (h * 0.7), r = 1.5 + (i % 4); g.fillStyle = i % 3 ? "#fff" : GOLD; g.beginPath();
    for (let p = 0; p < 8; p += 1) { const a = (p * Math.PI) / 4, q = p % 2 ? r * 0.7 : r * 2.4; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.fill();
  }
});
const frontArt = () => painted(1024, 460, (g, w, h) => {
  const k = g.createLinearGradient(0, 0, w, h); k.addColorStop(0, "#3a0f63"); k.addColorStop(0.5, "#8c1a72"); k.addColorStop(1, "#210a45"); g.fillStyle = k; g.fillRect(0, 0, w, h);
  g.lineWidth = 16; [CYAN, PINK, GOLD].forEach((c, i) => { g.strokeStyle = c; g.beginPath(); g.moveTo(330, h + 30 - i * 44); g.bezierCurveTo(560, h - 60 - i * 44, 640, 190 - i * 40, w + 20, 150 - i * 44); g.stroke(); });
});
const glowArt = () => painted(128, 128, (g) => { const k = g.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, "rgba(255,255,255,1)"); k.addColorStop(0.25, "rgba(255,255,255,.4)"); k.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = k; g.fillRect(0, 0, 128, 128); });

// A plain ball, for a pool that comes without the vending machine's looks (`balls` below).
function ballSkin(e, tint) {
  const t = painted(512, 256, (g, w, h) => { g.fillStyle = e.color; g.fillRect(0, 0, w, h); });
  Promise.resolve(tint ? tint(e.icon, e.color) : e.icon).catch(() => e.icon).then((url) => {
    const img = new Image(); e.art = url;
    img.onload = () => { const g = t.image.getContext("2d"); for (const x of [128, 384]) { g.fillStyle = "rgba(255,255,255,.92)"; g.beginPath(); g.arc(x, 128, 68, 0, 7); g.fill(); g.drawImage(img, x - 56, 72, 112, 112); } t.needsUpdate = true; };
    img.src = url;
  });
  return t;
}

// ------------------------------------------------------------ the title screen ---
// Jason: "Similar to the wheel of misfortune title screen, add a new title screen called "Grab your balls!"" The letters
// drop onto a lit sign, then the claw takes hold of the sign and pulls it away; the machine is behind it.
const LINES = [["GRAB", 104, -60], ["YOUR", 84, 30], ["BALLS!", 104, 124]], T_LETTERS = 0.8, T_EACH = 0.13, T_CLAW = 4.6, T_GRIP = 5.35, T_PULL = 5.6, T_GONE = 6.5;
const back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
function titleScreen(layer, snd, colors, calm) {
  const cv = document.createElement("canvas"); cv.className = "claw-title"; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "Grab your balls!"); layer.append(cv);
  const g = cv.getContext("2d"), said = new Set(), cue = (id, on, fn) => { if (on && !said.has(id)) { said.add(id); fn(); } };
  const rain = Array.from({ length: 22 }, (_, i) => ({ x: (i * 0.618) % 1, at: 0.9 + (i * 0.37) % 2.6, r: 13 + (i * 7) % 12, c: colors[i % colors.length], v: 0.75 + ((i * 13) % 10) / 22 }));
  const ball = (x, y, r, c) => { const k = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r); k.addColorStop(0, "#fff"); k.addColorStop(0.25, c); k.addColorStop(0.8, c); k.addColorStop(1, "#000"); g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  function claw(x, y, s, open) { // y: where its fingers close
    const metal = g.createLinearGradient(-40, 0, 40, 0); ["#59606e", "#f4f8ff", "#9aa4b6", "#ffffff", "#4b5260"].forEach((c, i) => metal.addColorStop(i / 4, c));
    g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#aab3c2"; g.fillRect(-3, -1400, 6, 1290); g.strokeStyle = "#12091c"; g.lineWidth = 3; g.fillStyle = metal; g.lineJoin = g.lineCap = "round";
    for (const side of [-1, 1, 0]) { g.save(); g.translate(side * 16, -84); g.rotate(-side * open); g.beginPath(); if (side) { g.moveTo(0, 0); g.quadraticCurveTo(side * 58, 26, side * 34, 88); } else { g.moveTo(0, 0); g.lineTo(0, 84); } g.lineWidth = 17; g.strokeStyle = "#12091c"; g.stroke(); g.lineWidth = 11; g.strokeStyle = metal; g.stroke(); g.restore(); }
    g.lineWidth = 3; g.strokeStyle = "#12091c"; g.fillStyle = metal; g.beginPath(); g.moveTo(-18, -122); g.lineTo(18, -122); g.lineTo(34, -80); g.lineTo(-34, -80); g.closePath(); g.fill(); g.stroke(); g.fillStyle = PINK; g.beginPath(); g.roundRect(-36, -84, 72, 9, 4); g.fill(); g.stroke(); g.restore();
  }
  // Draws the moment t; false once it's all gone
  return (t) => {
    if (t >= T_GONE) { cv.remove(); return false; }
    const W = innerWidth, H = innerHeight, D = Math.min(devicePixelRatio || 1, 2); if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) { cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
    const u = Math.min(W / 390, H / 700), up = span(t, T_PULL, T_PULL + 0.75) ** 2, gone = 1 - span(t, T_PULL, T_PULL + 0.6), y = H * 0.46 - up * H * 1.1, bw = 352, bh = 356;
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.globalAlpha = gone;
    const bg = g.createRadialGradient(W / 2, H * 0.46, 10, W / 2, H * 0.46, H * 0.75); bg.addColorStop(0, "#5b1789"); bg.addColorStop(1, "#0a0314"); g.fillStyle = "#06020c"; g.fillRect(0, 0, W, H); g.globalAlpha = gone * span(t, 0.2, 0.9); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W / 2, H * 0.46); if (!calm) g.rotate(t / 5); g.globalAlpha *= 0.3; for (let i = 0; i < 18; i += 1) { g.fillStyle = i % 2 ? GOLD : PINK; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, W + H, (i * Math.PI) / 9, ((i + 0.5) * Math.PI) / 9); g.fill(); } g.restore();
    g.globalAlpha = gone;
    for (const b of rain) { // Ability balls drop past and bounce once
      const q = (t - b.at) * b.v; if (q < 0) continue; const floor = H - b.r * u, f = 1.9 * q * q * H, hit = Math.sqrt((floor + 40) / (1.9 * H)), w = q - hit, yy = w < 0 ? f - 40 : floor - Math.abs(Math.sin(Math.min(w * 3.4, 9.4))) * H * 0.2 * Math.exp(-w * 1.6); ball(b.x * W, yy, b.r * u, b.c); }
    // The sign
    const k = back(span(t, 0.25, 0.75)), grip = span(t, T_GRIP, T_PULL), shake = calm ? 0 : Math.sin(t * 70) * 3 * grip * (1 - up);
    if (t > 0.25) {
      g.globalAlpha = 1; g.save(); g.translate(W / 2 + shake, y); g.rotate(up * 0.12); g.scale(k * u, k * u);
      g.fillStyle = "rgba(18,4,34,.93)"; g.strokeStyle = GOLD; g.lineWidth = 4; g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, 22); g.fill(); g.stroke();
      const spots = []; for (let i = 0; i < 15; i += 1) spots.push([-bw / 2 + (bw * i) / 14, -bh / 2]); for (let i = 1; i < 15; i += 1) spots.push([bw / 2, -bh / 2 + (bh * i) / 14]); for (let i = 13; i >= 0; i -= 1) spots.push([-bw / 2 + (bw * i) / 14, bh / 2]); for (let i = 13; i > 0; i -= 1) spots.push([-bw / 2, -bh / 2 + (bh * i) / 14]);
      spots.forEach(([a, b], i) => { const on = calm || (i + Math.floor(t * 7)) % 3 === 0; g.fillStyle = `rgba(255,214,90,${on ? 0.28 : 0.08})`; g.beginPath(); g.arc(a, b, 10, 0, 7); g.fill(); g.fillStyle = on ? "#fff6cf" : "#a8781c"; g.beginPath(); g.arc(a, b, 4, 0, 7); g.fill(); });
      let n = 0; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.lineJoin = "round";
      for (const [word, px, base] of LINES) {
        g.font = `900 ${px}px ${LETTERS}`; const full = g.measureText(word).width, size = full > 312 ? (px * 312) / full : px; g.font = `900 ${size}px ${LETTERS}`; let x = -g.measureText(word).width / 2;
        for (const c of word) {
          const cw = g.measureText(c).width, at = T_LETTERS + n * T_EACH + (c === "!" ? 0.25 : 0), p = span(t, at, at + 0.34), id = n; n += 1; cue(id, t > at + 0.12, () => snd.letter(id));
          if (p > 0) {
            const e = Math.max(0.01, back(p)), hop = !calm && t > 3.1 ? Math.max(0, Math.sin((t - 3.1) * 6 - id * 0.35)) * 7 * (1 - span(t, 4.4, 4.7)) : 0; g.save(); g.translate(x + cw / 2, base - (1 - (1 - (1 - p) ** 3)) * 190 - hop); g.scale(e, e); g.rotate((1 - p) * (id % 2 ? 0.7 : -0.7) + (id % 2 ? 0.03 : -0.03));
            g.fillStyle = "#5a0b52"; for (let i = 8; i > 0; i -= 1) g.fillText(c, i * 0.6, i); g.strokeStyle = "#2a0430"; g.lineWidth = 8; g.strokeText(c, 0, 0);
            const paint = g.createLinearGradient(0, -size * 0.75, 0, 4), stops = word === "BALLS!" ? ["#ffe3f3", "#ff4fae", "#b30b6b"] : ["#fffbe0", "#ffd84a", "#f08c12"]; stops.forEach((q, i) => paint.addColorStop(i / 2, q)); g.fillStyle = paint; g.fillText(c, 0, 0); g.restore();
          }
          x += cw;
        }
      }
      g.restore();
    }
    if (t > T_CLAW) { const d = smooth(span(t, T_CLAW, T_GRIP - 0.05)), top = y - (bh / 2) * u; claw(W / 2 + shake, mix(-160 * u, top + 30 * u, d), 1.25 * u, mix(0.55, 0, span(t, T_GRIP - 0.05, T_GRIP + 0.1))); }
    cue("roll", t > 0.05, () => snd.drumroll()); cue("fan", t > 2.95, () => snd.fanfare()); cue("clank", t > T_GRIP, () => snd.clank()); cue("yank", t > T_PULL, () => snd.yank());
    return true;
  };
}

// ------------------------------------------------------------ the show ---
// pool: [{ id, balls, name, tag, text, color, icon }]. tint(src, color): the icon in its colour. audio: { ctx, out }.
// looks: { skin(id), big(id), kind(id), color(id) } from ui/vending.js: every ball as the Jidōhanbaiki shows it, the rare ones moving (Jason, 2026-12-28).
// force(): "win" / "lose" (previews). onPrize(id) fires when a ball falls down the chute. drop(): leave at once (a fight).
// Resolves once it's gone: the Ability's id, "none" after three misses, or null if it was dropped before the end.
export function clawMachine({ pool, looks = null, tint = null, audio = null, calm = false, force = () => null, rng = Math.random, onPrize = () => {}, drop = () => false } = {}) {
  const snd = sounds(audio?.ctx, audio?.out), byId = new Map(pool.map((e) => [e.id, { ...e }]));
  const layer = document.createElement("div"); layer.className = "claw-layer ds-own";
  layer.innerHTML = `<style>${CSS}</style><div class="claw-stage"></div><div class="claw-say" role="status"></div>
    <div class="claw-panel"><div class="claw-row"><div class="claw-base" aria-label="Joystick"><div class="claw-knob"></div></div>
    <div class="claw-mid"><small>TIME</small><div class="claw-time" role="timer">${CLAW.seconds}</div><div class="claw-bar"><i></i></div><small>TRIES</small><div class="claw-lamps">${"<i class=on></i>".repeat(CLAW.tries)}</div></div>
    <button type="button" class="claw-drop" disabled>GRAB</button></div></div>`;
  document.body.append(layer);
  const $ = (s) => layer.querySelector(s), stage = $(".claw-stage"), knob = $(".claw-knob"), base = $(".claw-base"), button = $(".claw-drop"), sayEl = $(".claw-say"), clock = $(".claw-time"), bar = $(".claw-bar i"), lamps = [...layer.querySelectorAll(".claw-lamps i")];
  let sayT = 0;
  const say = (text, small = "", color = GOLD, ms = 1900) => {
    sayEl.textContent = text; sayEl.style.color = color;
    if (small) { const s = document.createElement("small"); s.textContent = small; sayEl.append(s); }
    sayEl.classList.add("show"); clearTimeout(sayT); sayT = setTimeout(() => sayEl.classList.remove("show"), ms);
  };

  // ---- the scene ----
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.92; stage.append(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60), eye = V(0, 3.7, 9), look = V(0, 1.18, 0);
  const std = (o) => new THREE.MeshStandardMaterial(o), lit = (c, k = 1.6) => std({ color: 0x000000, emissive: c, emissiveIntensity: k });
  // What the chrome and the balls reflect: a dark room with coloured light strips
  const room = new THREE.Scene(); room.background = new THREE.Color(0x4a3a63);
  for (const [c, x, y, z, w, h] of [[0xffffff, 0, 6, 0, 7, 7], [0xff3fa4, -7, 1, 1, 3, 9], [0x36fffb, 7, 1, 1, 3, 9], [0xffe0b0, 0, 2, 8, 5, 3]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  }
  const pmrem = new THREE.PMREMGenerator(renderer), envMap = pmrem.fromScene(room, 0.03).texture;
  scene.environment = envMap; scene.environmentIntensity = 0.55;

  const cab = new THREE.Group(); scene.add(cab);
  const chrome = std({ color: 0xe8edf5, metalness: 1, roughness: 0.16 }), purple = std({ color: 0x4a1a70, metalness: 0.5, roughness: 0.35 }), dark = std({ color: 0x0c0613, roughness: 0.8 });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.receiveShadow = true; cab.add(m); return m; };
  const selfLit = (map, k, o = {}) => std({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: k, roughness: 0.45, ...o });
  const back = selfLit(backArt(), 0.32, { roughness: 0.7 }), bw = new THREE.Mesh(new THREE.PlaneGeometry(2 * X, TOP), back);
  bw.position.set(0, TOP / 2, -Z); bw.receiveShadow = true; cab.add(bw);
  // The floor, with a hole where the chute is
  const floorMat = std({ color: 0x2b1140, roughness: 0.6 }), chX = (CHUTE.x - X) / 2, chW = CHUTE.x + X, chZ = (CHUTE.z + Z) / 2, chD = Z - CHUTE.z;
  box(X - CHUTE.x, 0.06, 2 * Z, floorMat, (X + CHUTE.x) / 2, -0.03, 0); box(chW, 0.06, CHUTE.z + Z, floorMat, chX, -0.03, (CHUTE.z - Z) / 2);
  const glass = (w, h, x, y, z, ry = 0, o = 0.1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ color: 0xcfe8ff, transparent: true, opacity: o, roughness: 0.03, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 5; cab.add(m);
  };
  glass(2 * X, TOP, 0, TOP / 2, Z, 0, 0.05); glass(2 * Z, TOP, -X, TOP / 2, 0, Math.PI / 2); glass(2 * Z, TOP, X, TOP / 2, 0, Math.PI / 2);
  glass(chW, CHUTE.h, chX, CHUTE.h / 2, CHUTE.z, 0, 0.2); glass(chD, CHUTE.h, CHUTE.x, CHUTE.h / 2, chZ, Math.PI / 2, 0.2);
  const rim = lit(0x36fffb, 1.4); box(chW, 0.022, 0.022, rim, chX, CHUTE.h, CHUTE.z); box(0.022, 0.022, chD, rim, CHUTE.x, CHUTE.h, chZ);
  // Posts with neon tubes, the lower cabinet with the prize door, the roof and the sign
  const tubeP = lit(0xff3fa4, 2), tubeC = lit(0x36fffb, 2), tubes = [tubeP, tubeC];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(0.09, TOP + 0.05, 0.09, chrome, sx * (X + 0.03), TOP / 2, sz * (Z + 0.03));
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, TOP - 0.1, 10), sx < 0 ? tubeP : tubeC); t.position.set(sx * (X + 0.03), TOP / 2, Z + 0.1); cab.add(t);
  }
  const front = selfLit(frontArt(), 0.3, { metalness: 0.2 }), LOW = -1.02, FZ = Z + 0.09;
  box(2.2, -LOW - 0.1, 2 * Z + 0.05, purple, 0, LOW / 2 - 0.05, -0.07);
  const fp = new THREE.Mesh(new THREE.PlaneGeometry(2.16, -LOW - 0.08), front); fp.position.set(0, LOW / 2, FZ - 0.02); cab.add(fp);
  const DX = HOME.x + 0.02; box(0.6, 0.6, 0.02, dark, DX, -0.56, FZ - 0.01);
  for (const [w, h, x, y] of [[0.68, 0.05, 0, 0.32], [0.68, 0.05, 0, -0.32], [0.05, 0.68, -0.32, 0], [0.05, 0.68, 0.32, 0]]) box(w, h, 0.09, chrome, DX + x, -0.56 + y, FZ + 0.02);
  box(2.24, 0.07, 0.12, chrome, 0, -0.01, FZ); box(2.24, 0.06, 0.1, chrome, 0, LOW, FZ - 0.02); box(2.24, 0.16, 2 * Z + 0.24, purple, 0, TOP + 0.08, 0);
  const signMat = selfLit(signArt(), 0.95), sign = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.745, 0.16), [purple, purple, chrome, purple, signMat, purple]);
  sign.position.set(0, TOP + 0.42, Z); sign.rotation.x = 0.08; cab.add(sign);
  // Bulbs round the sign, and soft glows
  const glowMap = glowArt(), bulbs = [], bulbGeo = new THREE.SphereGeometry(0.026, 10, 8), glows = [], pts = [];
  for (let i = 0; i <= 13; i += 1) pts.push([-1.12 + (2.24 * i) / 13, 0.4]);
  for (let i = 1; i < 4; i += 1) pts.push([1.12, 0.4 - i * 0.2]);
  for (let i = 13; i >= 0; i -= 1) pts.push([-1.12 + (2.24 * i) / 13, -0.4]);
  for (let i = 3; i > 0; i -= 1) pts.push([-1.12, 0.4 - i * 0.2]);
  for (const [x, y] of pts) { const m = new THREE.Mesh(bulbGeo, lit(0xffd95a, 2)); m.position.set(x, y, 0.09); sign.add(m); bulbs.push(m); }
  for (const [color, x, y, z, s, o] of [[0xff3fa4, -X - 0.03, 1.4, Z + 0.05, 1.5, 0.22], [0x36fffb, X + 0.03, 1.4, Z + 0.05, 1.5, 0.22], [0xff3fa4, 0, TOP + 0.42, Z - 0.3, 4.4, 0.4]]) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); m.scale.set(s, s, 1); cab.add(m); glows.push([m, o]);
  }
  const pool3 = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), new THREE.MeshBasicMaterial({ map: glowMap, color: 0x7a2a9a, transparent: true, opacity: 0.6, depthWrite: false }));
  pool3.rotation.x = -Math.PI / 2; pool3.position.set(0, LOW - 0.04, 0.4); cab.add(pool3); glows.push([pool3, 0.6]);
  const hemi = new THREE.HemisphereLight(0xf0e6ff, 0x3a1450, 1.1), key = new THREE.SpotLight(0xfff4e0, 26, 7, 0.62, 0.5, 1.4), fill = new THREE.DirectionalLight(0xffe6f5, 1.3);
  key.position.set(0.15, TOP + 1.3, 0.25); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; key.shadow.camera.near = 1; fill.position.set(1.5, 3, 6); cab.add(hemi, key, key.target, fill);
  const LIGHTS = [[hemi, 0.95], [key, 20], [fill, 0.9]];

  // ---- the balls ----
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.8, 0) }); world.allowSleep = true; world.defaultContactMaterial.friction = 0.2; world.defaultContactMaterial.restitution = 0.28;
  // Floor and sides are endless planes, so nothing can get past them.
  const plane = (x, y, z, rx, ry) => { const b = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() }); b.position.set(x, y, z); b.quaternion.setFromEuler(rx, ry, 0); world.addBody(b); };
  plane(0, 0, 0, -Math.PI / 2, 0); plane(0, 0, -Z, 0, 0); plane(0, 0, Z, 0, Math.PI); plane(-X, 0, 0, 0, Math.PI / 2); plane(X, 0, 0, 0, -Math.PI / 2);
  const ids = clawBalls(pool).sort(() => Math.random() - 0.5), r = clamp(Math.cbrt((2.5 * 0.36) / Math.max(1, ids.length) / 4.19), 0.12, 0.2);
  const ballGeo = new THREE.SphereGeometry(r, 28, 18), skins = new Map([...byId.values()].map((e) => [e.id, looks ? ballMaterial(looks.kind(e.id), looks.color(e.id), looks.skin(e.id)) : std({ map: ballSkin(e, tint), roughness: 0.14, metalness: 0.05 })]));
  const auras = looks ? ballAuras(cab, { calm, max: 1600 }) : null, rareOf = (id) => (looks && RARE[looks.kind(id)] ? looks.kind(id) : null);
  if (looks && tint) for (const e of byId.values()) Promise.resolve(tint(e.icon, e.color)).then((url) => { e.art = url; }).catch(() => {}); // the icon on the prize card
  const balls = ids.map((id, i) => {
    const mesh = new THREE.Mesh(ballGeo, skins.get(id)); mesh.castShadow = mesh.receiveShadow = true; if (looks) mesh.renderOrder = ballOrder(looks.kind(id)); cab.add(mesh);
    const body = new CANNON.Body({ mass: 0.05, shape: new CANNON.Sphere(r), linearDamping: 0.08, angularDamping: 0.25, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.4 });
    const left = i % 4 === 0; // a quarter of them behind the chute, the rest to its right
    body.position.set(left ? mix(-X + r, CHUTE.x, Math.random()) : mix(CHUTE.x + r, X - r, Math.random()), r + 0.1 + i * r * 0.55, mix(-Z + r, (left ? CHUTE.z : Z) - r, Math.random()));
    body.quaternion.setFromEuler(Math.random() * 6, Math.random() * 6, Math.random() * 6); world.addBody(body); return { id, mesh, body };
  });
  // One step of the pile. The chute's column is kept clear by hand (a wall there kicked balls that were let go beside it), and nothing ever flies.
  function tumble() {
    world.step(STEP);
    for (const { body: b } of balls) {
      if (!b.collisionFilterMask || b.sleepState === 2) continue;
      const p = b.position, v = b.velocity, dx = CHUTE.x + r - p.x, dz = p.z - CHUTE.z + r, n = v.length();
      if (dx > 0 && dz > 0) { if (dx < dz) { p.x += dx; v.x = Math.max(0, v.x); } else { p.z -= dz; v.z = Math.min(0, v.z); } }
      if (n > 6) v.scale(6 / n, v);
    }
  }
  for (let k = 0; k < 1080; k += 1) tumble(); // the pile settles before anyone sees it
  for (const b of balls) b.body.sleep();
  plane(0, TOP, 0, Math.PI / 2, 0); // a lid, once they're all in

  // ---- the claw ----
  const beam = box(0.09, 0.07, 2 * Z - 0.02, chrome, 0, RAIL + 0.08, 0), car = box(0.24, 0.13, 0.2, purple, 0, RAIL, 0), swing = new THREE.Group(); cab.add(swing);
  for (const s of [-1, 1]) box(2 * X, 0.05, 0.05, chrome, 0, RAIL + 0.14, s * (Z - 0.06));
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 8), std({ color: 0x9aa4b4, metalness: 0.8, roughness: 0.4 })); swing.add(cable);
  const head = new THREE.Group(); swing.add(head); // its origin is where a held ball's centre is
  const hy = r * 1.35, put = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; head.add(m); return m; };
  put(new THREE.CylinderGeometry(r * 0.3, r * 0.52, r * 0.5, 20), chrome, hy + r * 0.25); put(new THREE.SphereGeometry(r * 0.26, 16, 12), chrome, hy + r * 0.52);
  put(new THREE.TorusGeometry(r * 0.5, r * 0.07, 8, 24), tubeP, hy + r * 0.02).rotation.x = Math.PI / 2;
  const curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(r * 0.72, -r * 0.42, 0), V(r * 0.98, -r * 1.25, 0), V(r * 0.72, -r * 1.95, 0), V(r * 0.3, -r * 2.28, 0)]);
  const prongGeo = new THREE.TubeGeometry(curve, 26, r * 0.095, 8), tipGeo = new THREE.SphereGeometry(r * 0.14, 12, 10);
  const prongs = [0, 1, 2].map((i) => {
    const spin = new THREE.Group(), piv = new THREE.Group(), m = new THREE.Mesh(prongGeo, chrome), t = new THREE.Mesh(tipGeo, tubeC);
    spin.rotation.y = (i * Math.PI * 2) / 3 + Math.PI / 2; spin.position.y = hy; piv.position.x = r * 0.32; m.castShadow = true; t.position.set(r * 0.3, -r * 2.28, 0);
    piv.add(m, t); spin.add(piv); head.add(spin); return piv;
  });
  // The aiming light: a thin beam down to whatever is under the claw
  const aim = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), new THREE.MeshBasicMaterial({ color: 0x9dfffd, transparent: true, opacity: 0.55, depthWrite: false })); cab.add(aim);
  const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: 0x5ffcff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); dot.scale.set(0.2, 0.2, 1); cab.add(dot);

  // ---- the game ----
  let now = 0, m0 = 0, mode = "title", tries = CLAW.tries, left = CLAW.seconds, open = 0.5, cx = HOME.x, cz = HOME.z, vx = 0, vz = 0, L = REST, ax = 0, az = 0, wx = 0, wz = 0;
  let target = null, held = null, plan = null, from = null, prize = null, reveal = null, power = 0, done = false, raf = 0, last = 0, owed = 0, result = null, over = null, card = null, sag = 0, hand = null, ticking = false;
  const stick = { x: 0, z: 0 }, keys = new Set(), timers = [], lean = { k: 0, x: 0 }, later = (ms, fn) => timers.push(setTimeout(() => { if (!done) fn(); }, ms));
  const promise = new Promise((res) => { over = res; });
  const go = (m) => { mode = m; m0 = now; };
  const headAt = () => ({ x: cx + Math.sin(az) * L, z: cz + Math.sin(ax) * L, y: RAIL - L * Math.cos(ax) * Math.cos(az) });
  function under(x, z) { let y = 0; for (const b of balls) { const p = b.body.position, d2 = (p.x - x) ** 2 + (p.z - z) ** 2; if (d2 < r * r) y = Math.max(y, p.y + Math.sqrt(r * r - d2)); } return y; }
  // The ball the claw comes down on: high, and near its middle
  function pick(x, z) {
    let best = null, score = -1e9;
    for (const b of balls) { const p = b.body.position, d = Math.hypot(p.x - x, p.z - z), s = p.y - d * (d > r * 1.15 ? 6 : 1.4); if (s > score) { score = s; best = { ball: b, d: d / r }; } }
    return best;
  }
  function ready() {
    left = CLAW.seconds; ticking = false; button.disabled = false; go("aim");
    if (tries === CLAW.tries) say("MOVE THE CLAW", "Let it stop swinging, then grab", CYAN, 3000);
  }
  function grab(late = false) {
    if (mode !== "aim") return;
    button.disabled = true; tries -= 1; lamps[tries].classList.remove("on"); snd.press();
    const h = headAt(); target = pick(h.x, h.z); from = { cx, cz, x: clamp(h.x, -X + r, X - r), z: clamp(h.z, -Z + r, Z - r), L, ax, az };
    const f = force(), win = Boolean(target) && (f === "win" || (f !== "lose" && clawHolds(target.d, CLAW.tries - tries, late, rng)));
    // Where it lets go: a moment on the way up, or on the way to the chute (never above it)
    plan = { win, grip: clawGrip(target ? target.d : 9, CLAW.tries - tries, late), slip: win ? null : Math.random() < 0.45 ? ["lift", mix(0.3, 0.9, Math.random())] : ["carry", mix(0.08, 0.55, Math.random())], scare: Math.random() < 0.7 ? ["lift", mix(0.25, 0.75, Math.random())] : ["carry", mix(0.1, 0.5, Math.random())] };
    go("drop");
  }
  function takeBall() {
    held = target.ball; const p = held.body.position, h = headAt();
    held.off = V(p.x - h.x, p.y - h.y, p.z - h.z); held.keep = V(clamp(held.off.x * 0.3, -r * 0.3, r * 0.3), -r * 0.05, clamp(held.off.z * 0.3, -r * 0.3, r * 0.3)); held.pull = 0;
    world.removeBody(held.body); balls.splice(balls.indexOf(held), 1);
    for (const b of balls) { const q = b.body.position, d = q.distanceTo(p); b.body.wakeUp(); if (d < r * 2.6) b.body.velocity.set(((q.x - p.x) / d) * 0.35, 0.25, ((q.z - p.z) / d) * 0.35); }
  }
  function letGo(win) {
    const b = held; held = null; sag = 0; b.body.position.copy(b.mesh.position); b.body.velocity.set(win ? 0 : vx * 0.5 + (Math.random() - 0.5) * 0.3, 0, win ? 0 : vz * 0.5); b.body.angularVelocity.set(Math.random() * 5, 0, Math.random() * 5);
    if (win) { b.body.collisionFilterMask = 0; prize = b; } else b.watch = true;
    world.addBody(b.body); b.body.wakeUp(); balls.push(b);
  }
  // While it carries a ball: one scare, and the moment it slips if it isn't a win
  function hold(part, k) {
    if (!held) { open = mix(open, 0.2, 0.05); return; }
    if (plan.scare && plan.scare[0] === part && k > plan.scare[1]) { plan.scare = null; sag = 1; snd.creak(); wz += 1.1 * (Math.random() < 0.5 ? -1 : 1); }
    const p = held.mesh.position, edge = part === "carry" && p.x < CHUTE.x + r * 1.1 && p.z > CHUTE.z - r * 1.1; // never over the chute
    if (plan.slip && plan.slip[0] === part && (k > plan.slip[1] || edge)) { snd.slip(); open = 0.34; letGo(false); }
  }
  function finish(out) {
    if (done) return; done = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); clearTimeout(sayT); ro.disconnect(); removeEventListener("keydown", onKey, true); removeEventListener("keyup", onUp, true); snd.stop();
    for (const s of [scene, room]) s.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { if (!looks || ![...skins.values()].includes(m)) m.map?.dispose(); m.dispose(); } });
    pmrem.dispose(); envMap.dispose(); renderer.dispose(); renderer.forceContextLoss(); layer.remove(); over(out);
  }
  function leave() { if (mode === "off") return; go("off"); snd.music(false); snd.die(); card?.remove(); layer.classList.add("off"); later(560, () => finish(result || "none")); }
  function confetti(color) {
    if (calm) return; const b = stage.getBoundingClientRect();
    for (let i = 0; i < 70; i += 1) {
      const e = document.createElement("i"), a = Math.random() * 6.3, s = 80 + Math.random() * 260, dx = Math.cos(a) * s, dy = Math.sin(a) * s - 90;
      e.className = "claw-bit"; e.style.left = `${b.width / 2}px`; e.style.top = `${b.height / 2}px`; e.style.background = [color, PINK, CYAN, GOLD, "#fff"][i % 5]; layer.append(e);
      e.animate([{ transform: "translate(0,0)" }, { transform: `translate(${dx}px,${dy}px) rotate(${s * 2}deg)`, offset: 0.35, easing: "ease-in" }, { transform: `translate(${dx * 1.15}px,${dy + 420}px) rotate(${s * 6}deg)`, opacity: 0 }], { duration: 1700 + Math.random() * 1100, easing: "cubic-bezier(.1,.8,.4,1)" }).onfinish = () => e.remove();
    }
  }
  function showCard() {
    const e = byId.get(result); card = document.createElement("div"); card.className = "claw-card"; card.setAttribute("role", "dialog"); card.style.setProperty("--c", e.color);
    card.innerHTML = `<h2>NEW ABILITY</h2><img alt=""><h3></h3><p class="tag"></p><p class="text"></p><button type="button">Take it</button>`;
    card.querySelector("img").src = e.art || e.icon; card.querySelector("h3").textContent = e.name; card.querySelector(".tag").textContent = e.tag || ""; card.querySelector(".text").textContent = e.text || "";
    const b = card.querySelector("button"); b.onclick = leave; layer.append(card); b.focus({ preventScroll: true }); later(CARD_MS, leave);
  }

  // One moment of the machine's life
  function play(dt) {
    const t = now - m0, was = { x: vx, z: vz };
    if (mode === "title") { if (t > T_PULL - 0.1) { snd.powerUp(); go("enter"); } } else if (mode === "enter") {
      power = calm ? smooth(span(t, 0.2, 1.2)) : t > 1.5 ? 1 : t > 0.35 && Math.sin(t * 34) + Math.sin(t * 57) > 0.7 - t ? 0.8 : 0.06;
      if (t > 2.3) { power = 1; snd.music(true); ready(); }
    } else if (mode === "aim") {
      const kx = (keys.has("ArrowRight") || keys.has("d")) - (keys.has("ArrowLeft") || keys.has("a")), kz = (keys.has("ArrowDown") || keys.has("s")) - (keys.has("ArrowUp") || keys.has("w"));
      const gx = clamp(stick.x + kx, -1, 1) * 0.95, gz = clamp(stick.z + kz, -1, 1) * 0.8, most = 3.4 * dt, ex = X - r * 1.5, ez = Z - r * 1.5;
      vx += clamp(gx - vx, -most, most); vz += clamp(gz - vz, -most, most); cx += vx * dt; cz += vz * dt;
      if (Math.abs(cx) > ex) { cx = clamp(cx, -ex, ex); vx = 0; }
      if (Math.abs(cz) > ez) { cz = clamp(cz, -ez, ez); vz = 0; }
      snd.motor(Math.min(1, Math.hypot(vx, vz)));
      if (!ticking && (stick.x || stick.z || kx || kz || t > CLAW.idle)) ticking = true; // the timer starts with the first push
      const sec = Math.ceil(left); if (ticking) left -= dt; if (Math.ceil(left) !== sec && left < 5 && left > 0) snd.tick(); if (left <= 0) grab(true);
    } else snd.motor(mode === "drop" || mode === "lift" || mode === "carry" ? 0.75 : 0);
    if (mode === "drop") {
      const k = smooth(span(t, 0.12, 1.15)), y = target ? Math.max(r * 0.9, target.ball.body.position.y) : r;
      vx = vz = wx = wz = 0; ax = mix(from.ax, 0, k); az = mix(from.az, 0, k); open = mix(0.5, 0.62, k); L = mix(from.L, RAIL - y, k); cx = mix(from.cx, from.x, k); cz = mix(from.cz, from.z, k);
      if (t > 1.2) { snd.clank(); if (target) { takeBall(); } go("close"); }
    } else if (mode === "close") {
      const k = smooth(span(t, 0, 0.4)); open = mix(0.62, 0.03, k); if (held) held.pull = k; if (t > 0.6) { from = { L }; go("lift"); }
    } else if (mode === "lift") {
      const k = span(t, 0, 1.7); L = mix(from.L, REST, smooth(k)); hold("lift", k); if (k >= 1) { from = { cx, cz }; go("carry"); }
    } else if (mode === "carry") {
      const far = Math.max(0.35, Math.hypot(from.cx - HOME.x, from.cz - HOME.z)), k = span(t, 0.15, 0.15 + (far / 0.75) * (held ? 1 : 0.6)), q = smooth(k), ox = cx, oz = cz;
      cx = mix(from.cx, HOME.x, q); cz = mix(from.cz, HOME.z, q); vx = clamp((cx - ox) / dt, -1.5, 1.5); vz = clamp((cz - oz) / dt, -1.5, 1.5); hold("carry", k);
      if (k >= 1) { vx = vz = 0; go(held ? "let" : "miss"); }
    } else if (mode === "let") {
      if (t > 0.45) { open = Math.min(0.55, open + dt * 3); if (held && open > 0.3) { letGo(true); } }
      if (prize && prize.body.position.y < 0.05) { // it's down the chute: the ball is theirs
        result = prize.id; snd.chute(); onPrize(result); world.removeBody(prize.body); balls.splice(balls.indexOf(prize), 1); snd.music(false); snd.win();
        reveal = { mesh: prize.mesh, q: prize.mesh.quaternion.clone() }; reveal.mesh.castShadow = false; reveal.mesh.visible = false; go("prize");
      }
    } else if (mode === "miss") { open = mix(open, 0.5, 0.05); if (t > 0.9) { if (tries > 0) ready(); else go("lost"); } }
    else if (mode === "lost") {
      if (!plan.said) { plan.said = true; snd.music(false); snd.aww(); }
      power = calm ? 1 - span(t, 1.4, 2.4) : t < 1.4 ? 1 : Math.sin(t * 40) > t - 1.6 ? 0.7 : 0.08; if (t > 2.8) leave();
    } else if (mode === "prize") prizeShow(t); else if (mode === "off") power = Math.max(0, power - dt * 3);
    if (mode === "drop") return;
    // The claw hangs from its cable: speeding up and stopping make it swing
    const acc = (a, b) => clamp((a - b) / dt, -4, 4), g = 9 / Math.max(0.5, L);
    wz += (-g * Math.sin(az) - 1.5 * wz - acc(vx, was.x) / L) * dt; az += wz * dt; wx += (-g * Math.sin(ax) - 1.5 * wx - acc(vz, was.z) / L) * dt; ax += wx * dt;
  }
  const spinQ = new THREE.Quaternion(), UP = V(0, 1, 0);
  function prizeShow(t) { // the won ball rolls out of the prize door, comes up close and bursts
    if (t < 0.35 || card) return; const m = reveal.mesh, c = byId.get(result), y0 = -0.84 + r, zOut = FZ + r * 1.1;
    if (!m.visible) { m.visible = true; const kind = looks?.kind(result); if (looks?.big && paintedBall(kind)) m.material = ballMaterial(kind, looks.color(result), looks.big(result)); } // it fills the screen: a sharper picture
    if (t < 1.35) { const k = span(t, 0.35, 0.95); m.position.set(DX, y0 + Math.abs(Math.sin(k * 6.3)) * 0.09 * (1 - k), mix(FZ - 0.1, zOut, smooth(k))); m.rotation.set(k * 5, 0, 0); reveal.q.copy(m.quaternion); return; }
    const k = smooth(span(t, 1.35, 2.5)), to = camera.position.clone().lerp(look, 0.5), size = mix(1, 0.44 / r, k); m.position.set(mix(DX, to.x, k), mix(y0, to.y, k), mix(zOut, to.z, k));
    m.quaternion.copy(reveal.q).slerp(camera.quaternion, k).multiply(spinQ.setFromAxisAngle(UP, (1 - smooth(span(t, 1.35, 2.8))) * 12.566));
    if (t > 3.1 && !reveal.shine) { reveal.shine = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: c.color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); reveal.shine.scale.setScalar(1.02); reveal.shine.renderOrder = 6; m.add(reveal.shine); }
    const p = span(t, 3.1, 3.5); if (reveal.shine) reveal.shine.material.opacity = p; m.scale.setScalar(size * (1 + p * 0.25));
    if (p >= 1) { m.visible = false; snd.pop(); confetti(c.color); showCard(); }
  }

  let title = titleScreen(layer, snd, [...new Set(pool.map((e) => e.color))], calm), warm = 0;
  function draw() {
    if (title && !title(now)) title = null;
    if (mode === "title" && (warm += 1) > 3) return; // the machine is hidden: drawn a few times so it's ready, then not until the sign goes
    for (const b of balls) { b.mesh.position.copy(b.body.position); b.mesh.quaternion.copy(b.body.quaternion); if (b.watch && b.body.velocity.y > -0.2 && b.body.position.y < 1.4) { b.watch = false; snd.thud(); } }
    beam.position.x = cx; car.position.set(cx, RAIL, cz); swing.position.set(cx, RAIL, cz); swing.rotation.set(-ax, 0, az); cable.scale.y = Math.max(0.01, L - hy - r * 0.6); cable.position.y = -cable.scale.y / 2; head.position.y = -L;
    const jit = sag > 0.4 ? Math.sin(now * 60) * 0.02 * sag : 0; for (const p of prongs) p.rotation.z = open + jit + sag * 0.08;
    if (held) { cab.updateWorldMatrix(true, true); const o = held.off.clone().lerp(held.keep, held.pull); o.y -= Math.sin(Math.min(1, sag) * Math.PI) * r * 0.22; held.mesh.position.copy(cab.worldToLocal(head.localToWorld(o))); }
    if (auras) { // what flies off the rare ones, and their size
      const near = [];
      for (const b of [...balls, ...(held ? [held] : []), ...(reveal && !reveal.mesh.parent ? [] : reveal ? [{ id: result, mesh: reveal.mesh, big: true }] : [])]) {
        const kind = rareOf(b.id); if (!kind || !b.mesh.visible) continue;
        if (!b.big) b.mesh.scale.setScalar(ballSize(kind, calm));
        near.push({ kind, own: looks.color(b.id), at: b.mesh.position, r: b.big ? r * b.mesh.scale.x : r });
      }
      auras.update(near, camera, renderer, now * 1000);
    }
    const h = headAt(); aim.visible = dot.visible = mode === "aim";
    if (aim.visible) { const y = under(h.x, h.z), y1 = h.y - r; aim.position.set(h.x, (y + y1) / 2, h.z); aim.scale.y = Math.max(0.01, y1 - y); dot.position.set(h.x, y + 0.01, h.z); }
    const beat = calm ? 0 : Math.floor(now * (mode === "prize" ? 14 : 6)); bulbs.forEach((b, i) => { b.material.emissiveIntensity = power * (calm ? 1.4 : (i + beat) % 3 ? 0.35 : 2.6); });
    signMat.emissiveIntensity = 0.95 * power; back.emissiveIntensity = 0.32 * power; front.emissiveIntensity = 0.3 * power; rim.emissiveIntensity = 1.4 * power; for (const t of tubes) t.emissiveIntensity = 2 * power;
    for (const [l, k] of LIGHTS) l.intensity = k * mix(0.05, 1, power); for (const [m, o] of glows) m.material.opacity = o * power; scene.environmentIntensity = mix(0.08, 0.55, power);
    // The camera leans a little after the claw
    lean.k += ((mode === "drop" || mode === "close" || mode === "lift" ? 1 : 0) - lean.k) * 0.04; lean.x += (cx * 0.2 - lean.x) * 0.05;
    camera.position.copy(eye).lerp(look, 0.06 * lean.k); camera.position.x += lean.x; camera.lookAt(look.x + lean.x * 0.35, look.y - lean.k * 0.12, look.z);
    clock.textContent = Math.max(0, Math.ceil(left)); clock.classList.toggle("low", left <= 5); bar.style.transform = `scaleX(${clamp(left / CLAW.seconds)})`; bar.classList.toggle("low", left <= 5); knob.style.transform = `translate(${stick.x * 27}px,${stick.z * 27}px)`; renderer.render(scene, camera);
  }
  function frame(time) {
    if (done) return; if (drop()) { finish(result); return; }
    owed = Math.min(0.25, owed + Math.max(0, time - last) / 1000); last = time;
    while (owed >= STEP && !done) { owed -= STEP; now += STEP; sag = Math.max(0, sag - STEP * 1.2); play(STEP); if (balls.some((b) => b.body.sleepState !== 2)) tumble(); }
    if (done) return; draw(); raf = requestAnimationFrame(frame);
  }
  function size() {
    const w = stage.clientWidth || 360, h = stage.clientHeight || 520, a = w / h, need = Math.max(4.75 / 2, 2.86 / 2 / a) / Math.tan(Math.PI / 12);
    renderer.setSize(w, h, false); camera.aspect = a; eye.set(0, 1.18 + need * 0.3, need * 0.98 + 0.3); camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(size); ro.observe(stage); size();

  // ---- hands on the machine ----
  const steer = (e) => { let x = (e.clientX - hand.x) / 42, z = (e.clientY - hand.y) / 42; const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; } stick.x = x; stick.z = z; };
  layer.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".claw-card")) return; e.preventDefault();
    if (e.target.closest(".claw-drop")) { button.classList.add("down"); grab(); return; }
    if (hand) return; const b = base.getBoundingClientRect(), on = e.target.closest(".claw-base");
    hand = { id: e.pointerId, x: on ? b.left + b.width / 2 : e.clientX, y: on ? b.top + b.height / 2 : e.clientY }; try { layer.setPointerCapture(e.pointerId); } catch { /* a made-up touch */ } steer(e);
  });
  layer.addEventListener("pointermove", (e) => { if (hand?.id === e.pointerId) steer(e); });
  const free = (e) => { button.classList.remove("down"); if (hand?.id === e.pointerId) { hand = null; stick.x = stick.z = 0; } };
  layer.addEventListener("pointerup", free); layer.addEventListener("pointercancel", free);
  button.addEventListener("click", (e) => { if (e.detail === 0) grab(); }); // a keyboard's or screen reader's press
  layer.addEventListener("touchmove", (e) => { if (!e.target.closest(".claw-card")) e.preventDefault(); }, { passive: false }); layer.addEventListener("contextmenu", (e) => e.preventDefault());
  const keyOf = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const onKey = (e) => {
    if (card) return; const k = keyOf(e);
    if (/^(Arrow|[wasd]$)/.test(k)) { keys.add(k); e.preventDefault(); e.stopPropagation(); } else if (k === " " || k === "Enter") { e.preventDefault(); e.stopPropagation(); if (!e.repeat) grab(); }
  }, onUp = (e) => keys.delete(keyOf(e));
  addEventListener("keydown", onKey, true); addEventListener("keyup", onUp, true);

  raf = requestAnimationFrame((t) => { last = t; frame(t); });
  promise.peek = { r, mode: () => mode, tries: () => tries, result: () => result, plan: () => plan, held: () => held, balls: () => balls, claw: headAt, put: (x, z) => { cx = x; cz = z; vx = vz = ax = az = wx = wz = 0; }, grab, leave };
  return promise;
}
