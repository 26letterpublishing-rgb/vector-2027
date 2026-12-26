// Ghost Eyes hallucination #50, the incoming call (Jason, 2026-12-07). Jason's picture:
// assets/hallucinations/incoming-call.png ("Incoming Call", "Unknown", Decline and Accept).
// "Incoming call screen appears randomly. Phone rings loudly until answer is clicked. After its clicked a different
// screen pops up saying "unknown caller" with a timer counting up for 6 seconds. then the screen transitions to
// Vector in a loud confusing way. If decline is clicked instead, the phone flashes white and makes a sharp snap
// sound then goes black and fades to Vector." Nothing real changes. Sounds go through the Effects bus.
import { leaving } from "./ghostslot.js";
import { sound } from "./sound.js";
import { lockPageScroll } from "./crackscreen.js";

const SRC = "assets/hallucinations/incoming-call.png";
const IMG_W = 863, IMG_H = 1823;
// Where things are in Jason's picture (its own pixels).
const DECLINE = { x: 168, y: 1518, r: 104 }, ACCEPT = { x: 693, y: 1518, r: 104 };
const AVATAR = { x: 252, y: 356, w: 352, h: 366 };
export const CALL_RULES = { callSeconds: 6 };

const STYLE = `
.ge-call{position:fixed;inset:0;z-index:2200;touch-action:none;cursor:default;overscroll-behavior:none}
.ge-call canvas{position:absolute;inset:0;width:100%;height:100%}
.ge-call .ge-call-btn,.ge-call .ge-call-btn:hover,.ge-call .ge-call-btn:active,.ge-call .ge-call-btn:focus{all:unset;position:absolute;z-index:1;
  display:block;background:transparent!important;box-shadow:none!important;border:0!important;cursor:pointer;
  -webkit-tap-highlight-color:transparent;touch-action:manipulation}
.ge-call .ge-call-btn:focus-visible{outline:2px solid #fff;outline-offset:-4px}
html.ge-call-on,html.ge-call-on body{background:#000!important}
.ge-call-white{position:fixed;inset:0;z-index:2210;background:#fff;pointer-events:none;opacity:0;transition:opacity .35s ease-out}
.ge-call.fade{transition:opacity 1.3s ease-in;opacity:0}`;
let styled = false;

const rand = (a, b) => a + Math.random() * (b - a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- sound ---
let ac = null, out = null;
function audio() {
  sound.unlock?.();
  ac = sound.ctx;
  if (ac && (!out || out.context !== ac) && sound.fx) { out = ac.createGain(); out.gain.value = 1; out.connect(sound.fx); }
  return ac && out ? ac : null;
}
// A loud old-phone trill: two notes swapping 20 times a second, in "brrring ... brrring" bursts.
function startRinging() {
  const a = audio(); if (!a) return () => {};
  const bus = a.createGain(); bus.gain.value = 0.55;
  const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 4200;
  bus.connect(lp).connect(out);
  let stopped = false, timer = 0;
  const burst = (t, len) => {
    for (let s = 0; s < len; s += 0.05) {
      const o = a.createOscillator(), g = a.createGain();
      o.type = "square"; o.frequency.value = Math.round(s / 0.05) % 2 ? 1319 : 1047;
      g.gain.setValueAtTime(0.0001, t + s); g.gain.exponentialRampToValueAtTime(0.3, t + s + 0.004); g.gain.setValueAtTime(0.3, t + s + 0.044); g.gain.exponentialRampToValueAtTime(0.0001, t + s + 0.05);
      o.connect(g).connect(bus); o.start(t + s); o.stop(t + s + 0.055);
    }
  };
  const cycle = () => { if (stopped) return; const t = a.currentTime + 0.05; burst(t, 1); burst(t + 1.25, 1); timer = setTimeout(cycle, 3750); };
  cycle();
  return () => { stopped = true; clearTimeout(timer); bus.gain.setTargetAtTime(0.0001, a.currentTime, 0.02); setTimeout(() => bus.disconnect(), 300); };
}
// The open line: a quiet hiss with now and then a faint click.
function startLine() {
  const a = audio(); if (!a) return () => {};
  const len = a.sampleRate * 2, b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.0004 ? 6 : 1);
  const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
  src.buffer = b; src.loop = true; bp.type = "bandpass"; bp.frequency.value = 1800; bp.Q.value = 0.7; g.gain.value = 0.06;
  src.connect(bp).connect(g).connect(out); src.start();
  return () => { g.gain.setTargetAtTime(0.0001, a.currentTime, 0.02); setTimeout(() => { try { src.stop(); } catch { /* done */ } }, 300); };
}
function distortion(a, k = 60) {
  const ws = a.createWaveShaper(), n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); }
  ws.curve = curve; return ws;
}
// The loud, confusing way back: torn ring fragments, howling sweeps and crushed noise, all overdriven.
function chaosSound(seconds = 1.8) {
  const a = audio(); if (!a) return;
  const t = a.currentTime, bus = a.createGain(), ws = distortion(a, 80);
  bus.gain.setValueAtTime(0.5, t); bus.gain.setValueAtTime(0.5, t + seconds - 0.25); bus.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  bus.connect(ws).connect(out);
  for (let s = 0; s < seconds - 0.2; s += rand(0.04, 0.12)) {
    const kind = Math.random();
    if (kind < 0.35) { // a scrap of the ring, pitched wrong
      const o = a.createOscillator(), g = a.createGain(); o.type = "square"; o.frequency.value = (Math.random() < 0.5 ? 1047 : 1319) * rand(0.3, 1.6);
      g.gain.setValueAtTime(0.25, t + s); g.gain.exponentialRampToValueAtTime(0.0001, t + s + 0.09); o.connect(g).connect(bus); o.start(t + s); o.stop(t + s + 0.1);
    } else if (kind < 0.65) { // a howl sliding up or down
      const o = a.createOscillator(), g = a.createGain(); o.type = "sawtooth";
      o.frequency.setValueAtTime(rand(80, 2000), t + s); o.frequency.exponentialRampToValueAtTime(rand(40, 4000), t + s + 0.3);
      g.gain.setValueAtTime(0.18, t + s); g.gain.exponentialRampToValueAtTime(0.0001, t + s + 0.32); o.connect(g).connect(bus); o.start(t + s); o.stop(t + s + 0.34);
    } else { // crushed noise
      const n = Math.floor(a.sampleRate * rand(0.03, 0.1)), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0), hold = Math.floor(rand(6, 60));
      for (let i = 0, v = 0; i < n; i++) { if (i % hold === 0) v = Math.random() * 2 - 1; d[i] = v; }
      const src = a.createBufferSource(), g = a.createGain(); src.buffer = b; g.gain.value = rand(0.2, 0.45); src.connect(g).connect(bus); src.start(t + s);
    }
  }
  // A low boom under it all at the start.
  const o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.8);
  g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(g).connect(bus); o.start(t); o.stop(t + 0.95);
}
// Decline: a sharp snap, like the phone cracking shut.
function snapSound() {
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  const n = Math.floor(a.sampleRate * 0.06), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 8);
  const src = a.createBufferSource(), hp = a.createBiquadFilter(), g = a.createGain();
  src.buffer = b; hp.type = "highpass"; hp.frequency.value = 1800; g.gain.value = 1.2; src.connect(hp).connect(g).connect(out); src.start(t);
  const c = a.createOscillator(), cg = a.createGain(); c.type = "triangle"; c.frequency.setValueAtTime(2600, t); c.frequency.exponentialRampToValueAtTime(900, t + 0.03);
  cg.gain.setValueAtTime(0.6, t); cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.04); c.connect(cg).connect(out); c.start(t); c.stop(t + 0.05);
  const th = a.createOscillator(), tg = a.createGain(); th.type = "sine"; th.frequency.setValueAtTime(160, t); th.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  tg.gain.setValueAtTime(0.7, t); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.15); th.connect(tg).connect(out); th.start(t); th.stop(t + 0.16);
}

// ---------------------------------------------------------------- showing it ---
let showing = false;
export const callShowing = () => showing;

// The whole call. Resolves "accept" or "decline" once Vector is back.
export async function showIncomingCall({ noFlash = false, callSeconds = CALL_RULES.callSeconds, signal = null, onAnswer = null } = {}) {
  const until = leaving(signal);
  if (showing) return null;
  showing = true;
  let layer = null, white = null, unlock = null, stopRing = () => {}, stopLine = () => {}, raf = 0, onResize = null;
  try {
    if (!styled) { const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s); styled = true; }
    const img = new Image(); img.src = SRC; await until(img.decode());
    layer = document.createElement("div"); layer.className = "ge-call"; layer.setAttribute("role", "dialog"); layer.setAttribute("aria-label", "Incoming call");
    const cv = document.createElement("canvas"); layer.append(cv);
    const g = cv.getContext("2d");
    let box = null, placeAll = () => {};
    // Measured from the call screen itself, not the window: on a phone the address bar can make those differ.
    // Jason (2026-12-07, iPhone): the first tap missed and the circles looked like ovals, because the screen settled
    // to its size a moment after the call appeared. So every frame checks the size, and if it changed, the picture
    // is redrawn for it and the buttons move with it (settle()).
    const fit = () => {
      const W = cv.clientWidth || innerWidth, H = cv.clientHeight || innerHeight, dpr = devicePixelRatio || 1;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
      const s = Math.min(W / IMG_W, H / IMG_H);
      box = { s, x: (W - IMG_W * s) / 2, y: (H - IMG_H * s) / 2, W, H };
      placeAll();
    };
    const settle = () => { const W = cv.clientWidth, H = cv.clientHeight; if (W && H && (Math.abs(W - box.W) > 0.5 || Math.abs(H - box.H) > 0.5)) fit(); };
    document.documentElement.classList.add("ge-call-on");
    document.body.append(layer);
    unlock = lockPageScroll();
    fit();
    onResize = () => fit(); addEventListener("resize", onResize); visualViewport?.addEventListener("resize", onResize);
    const px = (p) => ({ x: box.x + p.x * box.s, y: box.y + p.y * box.s, r: (p.r || 0) * box.s });

    // ---- 1. Ringing. The phone buzzes in each "brrring"; Accept pulses.
    stopRing = startRinging();
    const t0 = performance.now();
    try { navigator.vibrate?.([1000, 250, 1000, 1500, 1000, 250, 1000, 1500, 1000, 250, 1000]); } catch { /* no vibration */ }
    const ringFrame = (now) => {
      settle();
      // Jason: "remove the shaking". The picture holds still; only Accept's green ring pulses.
      g.fillStyle = "#000"; g.fillRect(0, 0, box.W, box.H);
      g.drawImage(img, box.x, box.y, IMG_W * box.s, IMG_H * box.s);
      const a = px(ACCEPT), p = ((now - t0) / 1100) % 1;
      g.save(); g.strokeStyle = `rgba(60,255,60,${0.55 * (1 - p)})`; g.lineWidth = 3;
      g.beginPath(); g.arc(a.x, a.y, a.r * (1 + p * 0.45), 0, Math.PI * 2); g.stroke(); g.restore();
      raf = requestAnimationFrame(ringFrame);
    };
    raf = requestAnimationFrame(ringFrame);
    // Jason: "pressing the buttons didn't work". Decline and Accept are real buttons laid over the picture's
    // answering to the first of touch, pointer or click. They're big: each takes its half of the screen from a little
    // above its circle to the bottom edge, so a tap anywhere near Decline or Accept counts.
    const buttons = [["decline", DECLINE, "Decline", 0], ["accept", ACCEPT, "Accept", 1]].map(([key, p, label, side]) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "ge-call-btn"; b.setAttribute("aria-label", label); b.dataset.call = key;
      b.place = () => { const q = px(p), top = Math.max(0, q.y - q.r * 1.6); Object.assign(b.style, { left: side ? "50%" : "0", top: `${top}px`, width: "50%", height: `${box.H - top}px` }); };
      b.place(); layer.append(b); return b;
    });
    placeAll = () => buttons.forEach((b) => b.place());
    const choice = await until(new Promise((resolve) => {
      let done = false;
      const pick = (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        if (done) return;
        done = true; resolve(ev.currentTarget.dataset.call);
      };
      for (const b of buttons) for (const type of ["touchend", "pointerup", "click"]) b.addEventListener(type, pick);
      // Taps anywhere else do nothing (and don't reach Vector).
      layer.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); });
    }));
    buttons.forEach((b) => b.remove());
    cancelAnimationFrame(raf);
    stopRing();
    try { navigator.vibrate?.(0); } catch { /* no vibration */ }

    if (choice === "decline") {
      // ---- Decline: a white flash and a snap, black, then Vector fades back in.
      white = document.createElement("div"); white.className = "ge-call-white"; document.body.append(white);
      snapSound();
      white.style.transition = "none"; white.style.opacity = noFlash ? "0.3" : "1";
      g.fillStyle = "#000"; g.fillRect(0, 0, box.W, box.H);
      await until(sleep(70));
      white.style.transition = ""; white.style.opacity = "0";
      await until(sleep(1100));
      layer.classList.add("fade");
      await until(sleep(1350));
      return "decline";
    }

    // ---- 2. Accepted: "Unknown Caller" and a timer counting up.
    stopLine = startLine();
    onAnswer?.();
    const callAt = performance.now();
    const callScreen = (secs) => {
      g.fillStyle = "#000"; g.fillRect(0, 0, box.W, box.H);
      const S = box.s, cx = box.x + (IMG_W / 2) * S;
      g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
      g.font = `600 ${Math.round(58 * S)}px "Segoe UI", system-ui, sans-serif`;
      g.fillText("Unknown Caller", cx, box.y + 175 * S);
      g.drawImage(img, AVATAR.x, AVATAR.y, AVATAR.w, AVATAR.h, box.x + AVATAR.x * S, box.y + 450 * S, AVATAR.w * S, AVATAR.h * S);
      g.font = `400 ${Math.round(64 * S)}px "Segoe UI", system-ui, sans-serif`;
      g.fillStyle = "#cfcfcf";
      g.fillText(`00:${String(secs).padStart(2, "0")}`, cx, box.y + 930 * S);
      // The red end-call button, alone at the bottom (it does nothing).
      const d = DECLINE, R = d.r + 4;
      g.drawImage(img, d.x - R, d.y - R, R * 2, R * 2, cx - R * S, box.y + (d.y - R) * S, R * 2 * S, R * 2 * S);
    };
    const block = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
    layer.addEventListener("pointerdown", block);
    await until(new Promise((done) => {
      const frame = (now) => {
        settle();
        const secs = Math.floor((now - callAt) / 1000);
        callScreen(secs);
        if (secs >= callSeconds) done(); else raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }));
    // ---- 3. Back to Vector, loud and confusing: torn slices, Vector bleeding through, the colours inverting.
    stopLine();
    chaosSound(1.8);
    const snap = document.createElement("canvas"); snap.width = cv.width; snap.height = cv.height; snap.getContext("2d").drawImage(cv, 0, 0);
    const c0 = performance.now(), len = 1800;
    await until(new Promise((done) => {
      const frame = (now) => {
        const k = Math.min(1, (now - c0) / len);
        g.clearRect(0, 0, box.W, box.H);
        // Fewer and fewer slices of the call are left; between them Vector shows through.
        for (let y = 0; y < box.H;) {
          const h = rand(6, 40 + 80 * (1 - k));
          if (Math.random() > k * 1.1) {
            const sy = Math.random() < 0.3 ? rand(0, box.H - h) : y, dx = rand(-1, 1) * (10 + k * 260);
            g.drawImage(snap, 0, sy * (snap.height / box.H), snap.width, h * (snap.height / box.H), dx, y, box.W, h);
          }
          y += h;
        }
        if (Math.random() < 0.25 * (1 - k)) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "255,0,60" : "0,255,120"},.25)`; g.fillRect(0, rand(0, box.H), box.W, rand(10, 120)); }
        layer.style.filter = !noFlash && Math.random() < 0.35 ? `invert(1) hue-rotate(${Math.floor(rand(0, 360))}deg)` : Math.random() < 0.3 ? `hue-rotate(${Math.floor(rand(0, 360))}deg) saturate(3)` : "";
        if (k < 1) raf = requestAnimationFrame(frame); else done();
      };
      raf = requestAnimationFrame(frame);
    }));
    return "accept";
  } finally {
    cancelAnimationFrame(raf);
    stopRing(); stopLine();
    try { navigator.vibrate?.(0); } catch { /* no vibration */ }
    if (onResize) { removeEventListener("resize", onResize); visualViewport?.removeEventListener("resize", onResize); }
    document.documentElement.classList.remove("ge-call-on");
    unlock?.();
    layer?.remove(); white?.remove();
    showing = false;
  }
}
