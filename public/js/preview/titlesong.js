// Preview (Jason, 2026-12-07): the title song easter egg, part 1. Standalone: titlesong-preview.html.
// The background (static, glyphs, hum, alerts) and the VECTOR logo are the real ones from ui/terminal.js.
import { sound } from "../ui/sound.js";
import { startBackground, startAmbience, logoCanvas, formSignature, resetSignature } from "../ui/terminal.js";
import { startTitleSong, skipTitleSongWait, skipToTitleSong, stopTitleSong, MORPH_ALERTS, LOOPS_BEFORE_SONG } from "../ui/titlesong.js";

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
      onStage: (s, n) => {
        const was = stageEl.dataset.stage;
        stageEl.dataset.stage = s;
        if (s !== "waiting") clearInterval(countdown);
        if (s === "morph") stageEl.textContent = `Morphing: alert ${n} of ${MORPH_ALERTS} (alert 1 is an ordinary one)`;
        if (s === "locked") stageEl.textContent = n ? `Locked in: ${n} of ${LOOPS_BEFORE_SONG} times round` : "Locked in: the chorus in tempo";
        if (s === "song") stageEl.textContent = "The full song is playing";
        if (s === "done") stageEl.textContent = "The song has ended: the normal alerts are back";
        if (s === "stopped" && was === "done") stageEl.dataset.stage = "done";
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
$("[data-tosong]").addEventListener("click", () => { clearInterval(countdown); skipToTitleSong(); });
