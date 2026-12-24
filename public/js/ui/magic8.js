// The Magic 8 Ball's show (Jason, 2026-12-24; approved on a preview): it shakes, turns to its back, and one of 8 awards
// floats up in the window. The ball is unlit, so it stays a flat black circle. The award was rolled by the GM's computer.
import * as THREE from "../vendor/three.module.min.js";
import { eightAward } from "../engine/magic8.js";
import { drawEight } from "./ballskins.js";
import { escapeHtml } from "./history.js";
import { sound } from "./sound.js";

const TAU = Math.PI * 2, clamp01 = (k) => Math.max(0, Math.min(1, k)), ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const canvasOf = (size) => Object.assign(document.createElement("canvas"), { width: size, height: size });
const textureOf = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

// A round patch lying on the ball, painted flat (the 8, and the window on the back).
function patch(radius, texture, back) {
  const g = new THREE.RingGeometry(0, radius, 56, 14), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 1) { const x = p.getX(i), y = p.getY(i); uv.setXY(i, x / radius / 2 + 0.5, y / radius / 2 + 0.5); p.setZ(i, Math.sqrt(Math.max(0, 1.004 - x * x - y * y))); }
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
  if (back) m.rotation.y = Math.PI;
  return m;
}
// The window: dark liquid, and the die with the award on it. up: 0 = nothing there yet, 1 = pressed against the glass.
function paintWindow(g, award, up, t) {
  g.clearRect(0, 0, 640, 640); g.save(); g.beginPath(); g.arc(320, 320, 318, 0, TAU); g.clip();
  g.fillStyle = "#1b1e26"; g.fillRect(0, 0, 640, 640);
  g.beginPath(); g.arc(320, 320, 284, 0, TAU); g.clip();
  const deep = g.createRadialGradient(320, 320, 20, 320, 320, 284); deep.addColorStop(0, "#101c5c"); deep.addColorStop(1, "#050823"); g.fillStyle = deep; g.fillRect(0, 0, 640, 640);
  if (up > 0) {
    g.translate(320, 330); g.rotate((1 - up) * 0.9 + Math.sin(t / 900) * 0.025); const s = 0.62 + up * 0.38; g.scale(s, s); g.globalAlpha = up ** 1.6;
    g.lineJoin = "round"; g.lineWidth = 34; g.fillStyle = g.strokeStyle = "#2c49e8"; g.shadowColor = "#4c6bff"; g.shadowBlur = 46;
    g.beginPath(); g.moveTo(-222, -128); g.lineTo(222, -128); g.lineTo(0, 236); g.closePath(); g.fill(); g.stroke(); g.shadowBlur = 0;
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "900 150px Arial, sans-serif"; g.fillText(String(award.n), 0, 30);
    let px = 58; do { g.font = `800 ${px}px Arial, sans-serif`; px -= 2; } while (g.measureText(award.word).width > 372); g.fillText(award.word, 0, -88);
  }
  g.restore();
}

let open = null; // one at a time
// n: which award. onClose: the cards that waited can come now.
export function showMagic8(n, { onClose = null } = {}) {
  const award = eightAward(n);
  if (!award || typeof document === "undefined") return null;
  open?.();
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SHAKE = calm ? 0 : 1700, REST = calm ? 100 : 350, TURN = calm ? 300 : 1100, WAIT = calm ? 0 : 450, RISE = calm ? 500 : 1500;
  const layer = document.createElement("div");
  layer.className = "modal-layer eight-layer";
  layer.setAttribute("role", "dialog"); layer.setAttribute("aria-modal", "true"); layer.setAttribute("aria-label", "Magic 8 Ball");
  layer.innerHTML = `<div class="eight-stage"></div><div class="eight-answer" role="status"></div><button type="button" class="menu-btn primary eight-close">Close</button>`;
  document.body.append(layer);
  const stage = layer.querySelector(".eight-stage"), answer = layer.querySelector(".eight-answer"), button = layer.querySelector(".eight-close");
  const tell = () => { if (answer.classList.contains("on")) return; answer.innerHTML = `<b>${award.n} · ${escapeHtml(award.word)}</b><p>${escapeHtml(award.text)}</p><small>${award.key ? "Lasts the rest of this session" : "Given right away"}</small>`; answer.classList.add("on"); button.classList.add("on"); button.focus({ preventScroll: true }); };
  let renderer = null, frame = 0, bus = null, gone = false;
  const close = () => {
    if (gone) return;
    gone = true; open = null; cancelAnimationFrame(frame);
    if (bus) { bus.gain.setTargetAtTime(0, sound.ctx.currentTime, 0.03); setTimeout(() => bus.disconnect(), 300); }
    layer.remove(); renderer?.dispose(); onClose?.();
  };
  open = close;
  button.addEventListener("click", close);
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { tell(); return { close }; } // no 3D here: the award, plainly
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.append(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80), ball = new THREE.Group();
  camera.position.z = 1.45 / Math.tan((13 * Math.PI) / 180);
  const face = canvasOf(384), glass = canvasOf(640), g = glass.getContext("2d"), tex = textureOf(glass);
  drawEight(face.getContext("2d"), 192, 192, 190);
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.MeshBasicMaterial({ color: 0x000000 })), patch(0.46, textureOf(face)), patch(0.6, tex, true));
  scene.add(ball);
  try {
    if (sound.ready()) { bus = sound.ctx.createGain(); bus.gain.value = 0.85; bus.connect(sound.fx); eightBallSound(sound.ctx, bus, sound.ctx.currentTime + 0.05, { shake: SHAKE / 1000, turnAt: (SHAKE + REST) / 1000, turn: TURN / 1000, riseAt: (SHAKE + REST + TURN + WAIT) / 1000, rise: RISE / 1000, reveal: (SHAKE + REST + TURN + WAIT + RISE * 0.75) / 1000 }); }
  } catch { /* the show goes on without sound */ }
  const born = performance.now();
  let side = 0;
  const loop = (now) => {
    if (gone) return;
    const w = Math.round(stage.clientWidth); if (w && w !== side) { side = w; renderer.setSize(w, w, false); }
    const t = Math.max(0, now - born);
    let x = 0, y = 0, roll = 0, turn = 0;
    if (t < SHAKE) { const a = Math.max(0, Math.sin(Math.min(1, (t / SHAKE) * 1.35) * Math.PI)) ** 0.6; x = Math.sin(t / 47) * 0.3 * a; y = Math.sin(t / 61 + 1) * 0.26 * a; roll = Math.sin(t / 53) * 0.36 * a; turn = Math.sin(t / 88) * 0.35 * a; }
    const k = ease(clamp01((t - SHAKE - REST) / TURN)), up = clamp01((t - SHAKE - REST - TURN - WAIT) / RISE);
    ball.position.set(x, y, 0); ball.rotation.set(0, turn + k * Math.PI, roll); ball.scale.setScalar(1 - 0.09 * Math.sin(k * Math.PI));
    if (k > 0) { paintWindow(g, award, 1 - (1 - up) ** 2, t); tex.needsUpdate = true; }
    if (up > 0.75) tell();
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  return { close };
}

// The Magic 8 Ball's sounds, made in code and timed to its animation. times in seconds.
export function eightBallSound(ctx, out, t0, { shake, turnAt, turn, riseAt, rise, reveal }) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
  const env = (at, peak, attack, len, to = out) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(to); return g; };
  const hiss = (at, len, type, from, to, q, peak, attack) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + len); s.connect(f); f.connect(env(at, peak, attack, len)); s.start(at, Math.random()); s.stop(at + len + 0.05); };
  const tone = (at, len, type, from, to, peak, attack = 0.005) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len); o.connect(env(at, peak, attack, len)); o.start(at); o.stop(at + len + 0.05); };
  // Shaking: at every change of direction the liquid sloshes and the die knocks on the shell.
  for (let k = 0; shake; k += 1) {
    const t = 0.047 * (Math.PI / 2 + k * Math.PI); if (t > shake / 1.35) break; // the ball is still by then
    const a = Math.max(0.05, Math.sin(Math.min(1, (t / shake) * 1.35) * Math.PI)) ** 0.6, at = t0 + t, up = k % 2;
    hiss(at - 0.03, 0.17, "bandpass", up ? 520 : 900, up ? 1300 : 420, 1.6, 1.5 * a, 0.05);
    tone(at, 0.07, "triangle", 330 + Math.random() * 90, 170, 1.0 * a, 0.002);
    hiss(at, 0.03, "bandpass", 2300, 1700, 2, 0.9 * a, 0.002);
  }
  if (shake) hiss(t0 + shake / 1.35 - 0.05, 0.55, "bandpass", 800, 300, 1.4, 0.7, 0.06); // it settles
  // Turning over: a slow, low whoosh.
  hiss(t0 + turnAt, turn, "bandpass", 240, 620, 0.9, 0.9, turn * 0.55);
  tone(t0 + turnAt, turn + 0.3, "sine", 72, 110, 0.32, turn * 0.6);
  // The answer floats up: bubbles, quicker and higher as it nears the glass.
  for (let i = 0; i < 13; i += 1) { const k = i / 13, f = 260 + k * 480 + Math.random() * 160; tone(t0 + riseAt + rise * 0.78 * (1 - (1 - k) ** 1.5) + Math.random() * 0.03, 0.09, "sine", f, f * 1.9, 0.32 + 0.14 * k, 0.012); }
  // The reveal: a soft thud against the glass, then a glassy, slightly eerie chime that rings out.
  const at = t0 + reveal;
  tone(at, 0.3, "sine", 130, 58, 0.6, 0.004);
  [[392, 0.24, 0], [587.3, 0.2, 0.07], [932.3, 0.15, 0.14], [1174.7, 0.13, 0.21]].forEach(([f, p, w]) => { for (const [m, q, l] of [[1, 1, 2.4], [1.004, 0.6, 2.4], [2.76, 0.22, 0.9]]) tone(at + w, l, "sine", f * m, f * m, p * q, 0.006); });
}
