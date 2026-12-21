// The video app (Ghost Eyes hallucination, Jason 2026-12-16; preview: video-app-preview.html):
// "Fill the screen with this image. After it's tapped, a grey loading bar shows up small and centered. After it
// loads to 98% have to unload (backwards) and when its nearly done make the app go to static, look like an old
// timey tv turning off, then a quick glitchy flash and normal again."
// The picture is Jason's phone screenshot of a video app's start screen: its dark grey and the red logo in the middle
// (assets/hallucinations/video-app-logo.png, cut from it). Screen only: nothing real changes.
// *My calls: the bar replaces the logo; it loads in uneven spurts; the static hisses quietly; noFlash turns the
// flash into a fade.

import { leaving } from "./ghostslot.js";
export const VIDEO_APP = {
  logo: "assets/hallucinations/video-app-logo.png",
  bg: "#1c1c1e", // sampled from the screenshot
  loadMs: 7000, // 0 → 98%, in uneven spurts
  holdMs: 900, // stuck at 98%
  unloadMs: 3200, // 98% → 4%, backwards
  staticAt: 0.06, // static takes over at this much left
  staticMs: 1100,
  tvOffMs: 650, // the picture squeezes to a line, then a dot
  blackMs: 350,
  flashMs: 260,
};

const CSS = `
.va-screen { position: fixed; inset: 0; z-index: 9900; background: ${VIDEO_APP.bg}; display: flex; align-items: center; justify-content: center; cursor: pointer; }
.va-screen img { width: min(28vw, 240px); height: auto; user-select: none; -webkit-user-drag: none; }
.va-bar { width: min(34vw, 180px); height: 4px; border-radius: 2px; background: #3a3a3c; overflow: hidden; }
.va-bar i { display: block; height: 100%; width: 0; background: #8e8e93; border-radius: 2px; }
.va-tv { position: fixed; inset: 0; z-index: 9901; background: #000; pointer-events: none; }
.va-tv canvas { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; transform-origin: center; }
.va-tv .dot { position: absolute; left: 50%; top: 50%; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 50%; background: #fff; box-shadow: 0 0 18px 6px rgba(255,255,255,.7); opacity: 0; }
.va-flash { position: fixed; inset: 0; z-index: 9902; pointer-events: none; overflow: hidden; }
.va-flash div { position: absolute; left: 0; right: 0; mix-blend-mode: screen; }
`;
function styles() {
  if (document.getElementById("va-style")) return;
  const st = document.createElement("style");
  st.id = "va-style"; st.textContent = CSS;
  document.head.append(st);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(r));
// Animate over ms; step(p) gets 0 → 1
async function tween(ms, step) {
  const t0 = performance.now();
  for (;;) {
    const p = Math.min(1, (performance.now() - t0) / ms);
    step(p);
    if (p >= 1) return;
    await frame();
  }
}

// A quiet TV hiss while the static shows (through the Effects volume). Returns stop().
function hiss(sound, ms) {
  try {
    if (!sound?.ready?.() || !sound.master) return () => {};
    const ctx = sound.ctx, src = ctx.createBufferSource(), g = ctx.createGain(), hp = ctx.createBiquadFilter();
    src.buffer = sound.noiseBuffer(); src.loop = true;
    hp.type = "highpass"; hp.frequency.value = 1200;
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.05);
    src.connect(hp).connect(g).connect(sound.master); src.start(t);
    // the TV's click and fading whine as it turns off
    const stop = () => {
      const n = ctx.currentTime;
      g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + 0.08);
      src.stop(n + 0.1);
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(15000, n); o.frequency.exponentialRampToValueAtTime(9000, n + 0.5);
      og.gain.setValueAtTime(0.02, n); og.gain.exponentialRampToValueAtTime(0.0001, n + 0.5);
      o.connect(og).connect(sound.master); o.start(n); o.stop(n + 0.55);
    };
    setTimeout(stop, ms);
    return stop;
  } catch { return () => {}; }
}

// Runs the whole thing. Resolves when the screen is normal again.
export async function videoApp({ sound = null, noFlash = false, timing = {}, signal = null } = {}) {
  const until = leaving(signal);
  let snowing = false, hush = () => {};
  try {
  const T = { ...VIDEO_APP, ...timing };
  styles();
  const screen = document.createElement("div");
  screen.className = "va-screen";
  screen.setAttribute("role", "img");
  screen.innerHTML = `<img src="${T.logo}" alt="">`;
  document.body.append(screen);
  // Wait for a tap anywhere on it
  await until(new Promise((r) => screen.addEventListener("click", r, { once: true })));
  screen.style.cursor = "default";
  screen.innerHTML = `<div class="va-bar"><i></i></div>`;
  const fill = screen.querySelector("i");
  const set = (v) => { fill.style.width = `${(v * 100).toFixed(2)}%`; };
  // Load to 98% in uneven spurts: a few stops and starts along the way
  const marks = [0, 0.12, 0.31, 0.38, 0.62, 0.71, 0.9, 0.98];
  const weights = [1, 1.6, 0.6, 2.2, 0.8, 1.8, 1.4];
  const total = weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) {
    const a = marks[i], b = marks[i + 1];
    await until(tween((T.loadMs * weights[i]) / total * 0.8, (p) => set(a + (b - a) * (1 - Math.pow(1 - p, 2)))));
    await until(sleep((T.loadMs * 0.2) / weights.length * (0.5 + Math.random())));
  }
  await until(sleep(T.holdMs));
  // Backwards, speeding up
  await until(tween(T.unloadMs * (1 - T.staticAt / 0.98), (p) => set(0.98 - (0.98 - T.staticAt) * p * p)));
  // Static: the app's screen fills with snow
  const tv = document.createElement("div");
  tv.className = "va-tv";
  tv.innerHTML = `<canvas width="160" height="280"></canvas><div class="dot"></div>`;
  document.body.append(tv);
  screen.remove();
  const cv = tv.querySelector("canvas"), g = cv.getContext("2d"), img = g.createImageData(cv.width, cv.height);
  snowing = true;
  const snow = () => {
    if (!snowing) return;
    for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0);
    requestAnimationFrame(snow);
  };
  snow();
  hush = hiss(sound, T.staticMs);
  await until(sleep(T.staticMs));
  // The old TV turning off: squeeze to a bright line, then to a dot that fades
  const dot = tv.querySelector(".dot");
  await until(tween(T.tvOffMs * 0.45, (p) => { const k = 1 - p; cv.style.transform = `scale(1, ${Math.max(0.004, k * k)})`; cv.style.filter = `brightness(${1 + p * 2.5})`; }));
  await until(tween(T.tvOffMs * 0.3, (p) => { cv.style.transform = `scale(${Math.max(0.01, 1 - p)}, 0.004)`; dot.style.opacity = String(p); }));
  snowing = false; cv.style.opacity = "0";
  await until(tween(T.tvOffMs * 0.25, (p) => { dot.style.opacity = String(1 - p); dot.style.transform = `scale(${1 - p * 0.8})`; }));
  await until(sleep(T.blackMs));
  // A quick glitchy flash, and back to normal
  const fl = document.createElement("div");
  fl.className = "va-flash";
  document.body.append(fl);
  tv.remove();
  if (noFlash) {
    fl.style.background = "#000";
    await until(tween(T.flashMs * 2, (p) => { fl.style.opacity = String(1 - p); }));
  } else {
    const colors = ["#ff2a6d", "#05d9e8", "#ffffff", "#d1f7ff", "#ff2a6d"];
    const t0 = performance.now();
    while (performance.now() - t0 < T.flashMs) {
      fl.innerHTML = Array.from({ length: 7 }, () => {
        const top = Math.random() * 100, h = 2 + Math.random() * 18;
        return `<div style="top:${top}%;height:${h}%;background:${colors[Math.floor(Math.random() * colors.length)]};opacity:${0.35 + Math.random() * 0.6};transform:translateX(${(Math.random() * 2 - 1) * 12}%)"></div>`;
      }).join("");
      fl.style.background = Math.random() < 0.35 ? "rgba(255,255,255,.55)" : "transparent";
      await until(sleep(40));
    }
  }
  } finally {
    snowing = false;
    if (signal?.aborted) hush();
    document.querySelectorAll(".va-screen, .va-tv, .va-flash").forEach((n) => n.remove());
  }
}
