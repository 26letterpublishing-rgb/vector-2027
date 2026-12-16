// Unseen Movement (Ghostwalker, Jason 2026-12-16): the look and sound when a hidden Ghostwalker is seen again.
// Everyone else's screen: the token where they thought you were glitches out, then fades in where you really are,
// with its own "teleport" sound. Your own screen: a faint outline marks where the others think you are.
import { sound } from "./sound.js";

export const UNSEEN = { outMs: 420, gapMs: 120, inMs: 520 };

const CSS = `
.unseen-out { animation: unseen-out ${UNSEEN.outMs}ms steps(9, end) forwards; }
.unseen-in { animation: unseen-in ${UNSEEN.inMs}ms ease-out both; }
@keyframes unseen-out {
  0% { opacity: 1; transform: translate(0, 0) scale(1); filter: none; }
  20% { opacity: .85; transform: translate(-3px, 0) scale(1.04, .96); filter: drop-shadow(3px 0 0 #ff2bd6) drop-shadow(-3px 0 0 #2bf3ff); }
  45% { opacity: .55; transform: translate(4px, -1px) scale(.96, 1.06); filter: drop-shadow(-4px 0 0 #ff2bd6) drop-shadow(4px 0 0 #2bf3ff); }
  70% { opacity: .25; transform: translate(-2px, 1px) scale(1.2, .4); filter: drop-shadow(5px 0 0 #ff2bd6) drop-shadow(-5px 0 0 #2bf3ff); }
  100% { opacity: 0; transform: scale(1.6, .05); filter: none; }
}
@keyframes unseen-in {
  0% { opacity: 0; transform: scale(1.6, .05); filter: drop-shadow(0 0 10px #c58cff) brightness(2.2); }
  35% { opacity: .7; transform: scale(.9, 1.15); filter: drop-shadow(-3px 0 0 #ff2bd6) drop-shadow(3px 0 0 #2bf3ff) brightness(1.6); }
  70% { opacity: 1; transform: scale(1.04, .97); filter: drop-shadow(0 0 6px #c58cff) brightness(1.15); }
  100% { opacity: 1; transform: none; filter: none; }
}
@media (prefers-reduced-motion: reduce) { .unseen-out, .unseen-in { animation-timing-function: linear; } }
`;
let styled = false;
export function unseenStyles() {
  if (styled) return;
  styled = true;
  const s = document.createElement("style");
  s.textContent = CSS;
  document.head.append(s);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Play the class on an element (an SVG <g> or any element) and wait for it to finish.
async function animate(el, cls, ms) {
  if (!el) return sleep(ms);
  el.style.transformBox = "fill-box";
  el.style.transformOrigin = "center";
  el.classList.remove("unseen-out", "unseen-in");
  void el.getBoundingClientRect();
  el.classList.add(cls);
  await sleep(ms);
  el.classList.remove(cls);
}

// The reveal on someone else's screen: `moveTo()` puts the token on its real hex between the two halves.
export async function playReveal(tokenEl, moveTo, { silent = false } = {}) {
  unseenStyles();
  if (!silent) revealSound();
  await animate(tokenEl, "unseen-out", UNSEEN.outMs);
  tokenEl && (tokenEl.style.opacity = "0");
  moveTo?.();
  await sleep(UNSEEN.gapMs);
  tokenEl && (tokenEl.style.opacity = "");
  await animate(tokenEl, "unseen-in", UNSEEN.inMs);
}

// The "teleport" sound: a glitchy zip down as the token vanishes, then a bright shimmer up as it appears.
export async function revealSound() {
  try {
    if (!sound.ctx) sound.unlock?.();
    if (sound.ctx && sound.ctx.state !== "running") await sound.ctx.resume();
    if (!sound.ready?.()) return false;
    const ctx = sound.ctx, out = sound.fx || sound.out || ctx.destination, t = ctx.currentTime + 0.01;
    const bus = ctx.createGain();
    bus.gain.value = 0.55;
    bus.connect(out);

    // 1. Zip out: crackly noise through a sweeping band filter
    const len = Math.floor(ctx.sampleRate * 0.4), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0, hold = 0; i < len; i++) { if (i % 6 === 0) hold = Math.random() * 2 - 1; d[i] = hold; }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass"; band.Q.value = 6;
    band.frequency.setValueAtTime(4200, t);
    band.frequency.exponentialRampToValueAtTime(260, t + 0.36);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.9, t + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    noise.connect(band).connect(ng).connect(bus);
    noise.start(t); noise.stop(t + 0.4);

    // A falling square "drop" under it
    const drop = ctx.createOscillator(), dg = ctx.createGain();
    drop.type = "square";
    drop.frequency.setValueAtTime(900, t);
    drop.frequency.exponentialRampToValueAtTime(70, t + 0.32);
    dg.gain.setValueAtTime(0.0001, t);
    dg.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    drop.connect(dg).connect(bus);
    drop.start(t); drop.stop(t + 0.36);

    // 2. Shimmer in: two detuned rising tones with a fast warble, plus a high sparkle
    const t2 = t + (UNSEEN.outMs + UNSEEN.gapMs) / 1000 - 0.06;
    const warble = ctx.createOscillator(), wg = ctx.createGain();
    warble.frequency.value = 28; wg.gain.value = 40;
    warble.connect(wg);
    for (const [type, from, to, vol] of [["triangle", 220, 880, 0.32], ["sawtooth", 223, 887, 0.07], ["sine", 1760, 3520, 0.06]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(from, t2);
      o.frequency.exponentialRampToValueAtTime(to, t2 + 0.34);
      wg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t2);
      g.gain.exponentialRampToValueAtTime(vol, t2 + 0.05);
      g.gain.setValueAtTime(vol, t2 + 0.26);
      g.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.6);
      o.connect(g).connect(bus);
      o.start(t2); o.stop(t2 + 0.62);
    }
    warble.start(t2); warble.stop(t2 + 0.62);
    setTimeout(() => { try { bus.disconnect(); } catch { /* gone */ } }, 1600);
    return true;
  } catch {
    return false;
  }
}
