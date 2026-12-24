// Signal to Noise (Signal Hunter): draws a dealer's live signal (engine/dealersignal.js) like an old oscilloscope,
// with a glow that fades behind the line.
// Jason (2026-12-24): "you would need to click each dealer to see their line first": one line at a time, seen and heard.
import { voiceOf, waveAt } from "../engine/dealersignal.js";
import { dealerVoice } from "./dealersound.js";

export function drawDealerWave(canvas, name, noise, t, trail = true) {
  const dpr = Math.min(3, devicePixelRatio || 1), W = Math.round(canvas.clientWidth * dpr), H = Math.round(canvas.clientHeight * dpr);
  if (!W || !H) return null;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const g = canvas.getContext("2d");
  if (trail) { g.globalCompositeOperation = "destination-out"; g.fillStyle = "rgba(0,0,0,.42)"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; } else g.clearRect(0, 0, W, H);
  const ys = waveAt(name, noise, t, Math.max(60, Math.round(canvas.clientWidth / 1.6))), n = ys.length;
  const X = (i) => (i / (n - 1)) * W, Y = (i) => H / 2 - ys[i] * (H / 2 - 3 * dpr);
  g.beginPath(); g.moveTo(X(0), Y(0));
  for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2);
  g.lineTo(X(n - 1), Y(n - 1));
  g.lineJoin = g.lineCap = "round";
  g.strokeStyle = "rgba(60,225,95,.22)"; g.lineWidth = 5 * dpr; g.stroke();
  g.strokeStyle = "#a6f7b8"; g.lineWidth = 1.4 * dpr; g.stroke();
  return ys;
}
// Runs whichever line is open in `root` (a canvas[data-wave]) until `alive()` says the terminal closed.
// sound: the game's sound board (ui/sound.js): { ctx, master, enabled }.
export function runDealerWave(root, alive, sound = null) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, born = Date.now() / 1000 % 1e5;
  let voice = null;
  const frame = () => {
    if (!alive()) { voice?.stop(); return; }
    const c = root.querySelector("canvas[data-wave]");
    if (c && (!still || !c.dataset.drawn)) { c.ys = drawDealerWave(c, c.dataset.wave, Number(c.dataset.noise), still ? born : Date.now() / 1000 % 1e5, !still); if (c.ys) c.dataset.drawn = "1"; }
    if (c?.ys && sound?.ctx && sound.enabled) {
      if (voice?.ctx !== sound.ctx) { voice?.stop(); voice = dealerVoice(sound.ctx, sound.master); } // (the sound can be rebuilt)
      voice.set(voiceOf(c.ys));
    } else if (voice) { voice.stop(); voice = null; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
