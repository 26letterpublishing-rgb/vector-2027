// Preview (Jason, 2026-12-07): the title song easter egg, part 1. Standalone: titlesong-preview.html.
// The background (static, glyphs, hum, alerts) and the VECTOR logo are the real ones from ui/terminal.js.
import { sound } from "../ui/sound.js";
import { startBackground, startAmbience, logoCanvas, formSignature, resetSignature } from "../ui/terminal.js";
import { startTitleSong, skipTitleSongWait, stopTitleSong } from "../ui/titlesong.js";

const $ = (s) => document.querySelector(s);
const stageEl = $("[data-stage]");
let countdown = null;

function begin() {
  stopTitleSong();
  clearInterval(countdown);
  stageEl.textContent = "The logo is forming…";
  const slot = $(".logo-slot, .term-logo");
  resetSignature();
  const cv = logoCanvas(() => {
    // Like the real menu: the ZOMBIEMOUSE byline and the 26 Letter Publishing mark form 3 s later (Jason noticed it was missing).
    setTimeout(() => { if (cv.isConnected) formSignature(); }, 3000);
    let left = 30;
    stageEl.textContent = `Logo done. The tune starts in ${left} s`;
    countdown = setInterval(() => { left -= 1; if (left > 0 && stageEl.dataset.stage === "waiting") stageEl.textContent = `Logo done. The tune starts in ${left} s`; }, 1000);
    startTitleSong(() => true, {
      onStage: (s) => {
        stageEl.dataset.stage = s;
        if (s === "pieces") { clearInterval(countdown); stageEl.textContent = "The blips are playing pieces of the hook…"; }
        if (s === "locked") stageEl.textContent = "Locked in: the full hook, looping in tempo";
      },
    });
  });
  slot.replaceWith(cv);
}

$("[data-start]").addEventListener("click", (e) => {
  sound.unlock();
  e.currentTarget.remove();
  startBackground();
  startAmbience();
  begin();
});
$("[data-skip]").addEventListener("click", () => { clearInterval(countdown); skipTitleSongWait(); });
$("[data-restart]").addEventListener("click", begin);
// Tuck the panel into the corner so the 26 Letter Publishing mark (centred near the bottom) can be seen.
$("[data-hide]").addEventListener("click", (e) => {
  const tucked = $(".ts-panel").classList.toggle("tucked");
  e.currentTarget.textContent = tucked ? "Show panel" : "Hide this panel";
});
// The real song at the hook (bar 49, 80.2 s): four bars. Decoded in memory (the local server can't seek in a file).
let songBuf = null, songSrc = null;
$("[data-ab]").addEventListener("click", async () => {
  sound.unlock();
  const ctx = sound.ctx;
  if (!songBuf) songBuf = await ctx.decodeAudioData(await (await fetch("assets/music/half-time-pulse.m4a")).arrayBuffer());
  try { songSrc?.stop(); } catch { /* already stopped */ }
  songSrc = ctx.createBufferSource(); songSrc.buffer = songBuf;
  const g = ctx.createGain(); g.gain.value = 0.8; songSrc.connect(g).connect(ctx.destination);
  songSrc.start(0, 80.2, 6.7);
});
