// The broken jingle (Ghost Eyes hallucination, Jason 2026-12-16; preview: broken-jingle-preview.html):
// "Remember that little jingle we created for the musical easter egg? It played random tones that slowly merged into
// the tune, while showing those glitch characters? New hallucination. After the Network tab is accessed, wait 30
// seconds and play the broken jingle 4 times with the glitch sprites."
// One "jingle" is the title song's morph (ui/titlesong.js): 8 of the menu's background alerts, each one sliding a
// little further from random chirps toward a piece of the chorus. *Here the gaps between them are short (a jingle,
// not the title screen's slow build), and every note shows one bright glitch glyph somewhere on the screen.
import { sound } from "./sound.js";
import { ALERTS, gib } from "./terminal.js";
import { HOOK, morphNotes, MORPH_ALERTS } from "./titlesong.js";

export const JINGLE = {
  waitSec: 30, // after the Network tab opens
  plays: 4,
  gapFirst: 0.9, // seconds between the first two alerts of a play...
  gapLast: 0.3, // ...shrinking to this between the last two
  pause: 1.6, // between plays
};
const PIECES = HOOK.filter((bar) => bar.some(([m]) => m != null));
const lerp = (a, b, p) => a + (b - a) * p;

// One blip in the alerts' square voice (as on the title screen)
function blip(t, f, dur, peak) {
  const ctx = sound.ctx, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "square"; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.setValueAtTime(peak, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(sound.master); o.start(t); o.stop(t + dur + 0.02);
}

// The glitch glyphs: the menu's background glyphs, the bright kind, over whatever screen is up.
let box = null;
function glyphBox() {
  if (box?.isConnected) return box;
  if (!document.getElementById("bj-style")) {
    const st = document.createElement("style");
    st.id = "bj-style";
    st.textContent = `.bj-glyphs{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:2147483000}
.bj-glyphs span{position:absolute;color:#3fc173;text-shadow:0 0 10px rgba(74,222,128,.5);font-family:"Press Start 2P",monospace;animation:bjGlyph .4s ease-out both}
@keyframes bjGlyph{0%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion: reduce){.bj-glyphs span{animation-duration:.01s}}`;
    document.head.append(st);
  }
  box = document.createElement("div");
  box.className = "bj-glyphs";
  box.setAttribute("aria-hidden", "true");
  document.body.append(box);
  return box;
}
function glyph() {
  if (document.hidden) return;
  const s = document.createElement("span");
  s.textContent = gib();
  s.style.left = `${2 + Math.random() * 94}vw`;
  s.style.top = `${2 + Math.random() * 92}vh`;
  s.style.fontSize = `${10 + Math.random() * 13}px`;
  glyphBox().append(s);
  setTimeout(() => s.remove(), 420);
}

// Plays the broken jingle `plays` times. Resolves when the last note is done. stop() ends it at once.
export function playBrokenJingle({ plays = JINGLE.plays, timing = {}, onPlay = () => {} } = {}) {
  const T = { ...JINGLE, ...timing };
  const timers = [];
  let stopped = false, finish;
  const done = new Promise((r) => { finish = r; });
  if (!sound.ready() || !sound.master) { finish(false); return { done, stop() {} }; }
  const ctx = sound.ctx;
  let t = ctx.currentTime + 0.05;
  for (let n = 0; n < plays; n++) {
    timers.push(setTimeout(() => { if (!stopped) onPlay(n + 1); }, Math.max(0, (t - ctx.currentTime) * 1000)));
    for (let k = 0; k < MORPH_ALERTS; k++) {
      const p = k / MORPH_ALERTS;
      const alert = ALERTS[Math.floor(Math.random() * ALERTS.length)];
      const notes = morphNotes(p, alert, PIECES[k % PIECES.length]);
      let end = 0;
      for (const [dt, f, d, peak] of notes) {
        blip(t + dt, f, d, peak);
        timers.push(setTimeout(() => { if (!stopped) glyph(); }, Math.max(0, (t + dt - ctx.currentTime) * 1000)));
        end = Math.max(end, dt + d);
      }
      t += end + (k < MORPH_ALERTS - 1 ? lerp(T.gapFirst, T.gapLast, k / (MORPH_ALERTS - 2)) : 0);
    }
    if (n < plays - 1) t += T.pause;
  }
  timers.push(setTimeout(() => { if (!stopped) finish(true); }, (t - ctx.currentTime) * 1000 + 300));
  return {
    done,
    stop() { stopped = true; timers.forEach(clearTimeout); finish(false); },
  };
}
