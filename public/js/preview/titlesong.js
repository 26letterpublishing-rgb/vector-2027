// Preview (Jason, 2026-12-07): the title song easter egg. Standalone: titlesong-preview.html.
// The background (static, glyphs, hum, alerts), the VECTOR logo and the 26 Letter Publishing mark are the real ones
// from ui/terminal.js. The timing boxes change ui/titlesong.js's TIMING for this page only (Jason: "The timing is
// critical so I may have multiple fine adjustments"); "Restart" uses them.
import { sound } from "../ui/sound.js";
import { startBackground, startAmbience, logoCanvas, formSignature, resetSignature, resetTitleLooks } from "../ui/terminal.js";
import { startTitleSong, skipTitleSongWait, skipToTitleSong, jumpTitleSong, stopTitleSong, MORPH_ALERTS, TIMING } from "../ui/titlesong.js";

const $ = (s) => document.querySelector(s);
const stageEl = $("[data-stage]");
const STORE = "vector.titleSongTiming";
let countdown = null;

// m:ss ⇄ seconds
const mmss = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(s % 1 ? 1 : 0).padStart(s % 1 ? 4 : 2, "0")}`;
const secs = (v) => { const m = /^(\d+):(\d+(?:\.\d+)?)$/.exec(String(v).trim()); return m ? +m[1] * 60 + +m[2] : +v; };
const FIELDS = [
  ["wait", "Wait after the logo (s)", (v) => +v, (v) => v],
  ["songRound", "Song comes in on time round", (v) => +v, (v) => v],
  ["songBar", "…on bar (1-4)", (v) => +v, (v) => v],
  ["songNudge", "Nudge the song start (ms, − = earlier)", (v) => +v / 1000, (v) => Math.round(v * 1000)],
  ["fadeIn", "Song fade-in (s)", (v) => +v, (v) => v],
  ["redFadeAt", "Start fading to red at (song time)", secs, mmss],
  ["brightRedAt", "Bright red + craziness at (song time)", secs, mmss],
  ["blipRounds", "Blips play the chorus (times round)", (v) => +v, (v) => v],
  ["slowDown", "Last round slows by (0.6 = 60%)", (v) => +v, (v) => v],
  ["glitchMax", "Glitches at their most (6 = six times)", (v) => +v, (v) => v],
  ["glitchUpAt", "Glitches start building at", secs, mmss],
  ["glitchUpTo", "…at their most by", secs, mmss],
  ["glitchDipAt", "Glitches start back to normal at", secs, mmss],
  ["glitchDipLow", "…normal by", secs, mmss],
  ["glitchDipBack", "…at their most again by", secs, mmss],
  ["glitchDownAt", "Glitches back to normal from", secs, mmss],
  ["glitchDownTo", "…normal by", secs, mmss],
  ["redBgUntil", "Brighter red background until", secs, mmss],
  ["greenAt", "Back to green from (song time)", secs, mmss],
  ["cleanMarkAt", "Clean 26 Letter mark at (song time)", secs, mmss],
  ["logoStillAt", "VECTOR stops glitching at (song time)", secs, mmss],
];
function loadTiming() { try { return { ...TIMING, ...JSON.parse(localStorage.getItem(STORE)) }; } catch { return { ...TIMING }; } }
function drawFields() {
  const t = loadTiming();
  $("[data-timing]").innerHTML = FIELDS.map(([k, label, , show]) => `<label>${label} <input data-t="${k}" value="${show(t[k])}" /></label>`).join("");
  $("[data-timing]").querySelectorAll("[data-t]").forEach((el) => el.addEventListener("change", saveFields));
  summary();
}
function readFields() {
  const out = {};
  $("[data-timing]").querySelectorAll("[data-t]").forEach((el) => {
    const f = FIELDS.find(([k]) => k === el.dataset.t), v = f[2](el.value);
    if (Number.isFinite(v)) out[f[0]] = v;
  });
  return out;
}
function saveFields() { localStorage.setItem(STORE, JSON.stringify(readFields())); summary(); }
function summary() {
  const t = loadTiming();
  const changed = FIELDS.filter(([k]) => t[k] !== TIMING[k]).map(([k, label, , show]) => `${label}: ${show(t[k])}`);
  $("[data-summary]").textContent = changed.length ? `Your changes (Restart to hear them; tell me these when they're right): ${changed.join(" · ")}` : "Using my timings.";
}

function begin() {
  stopTitleSong();
  clearInterval(countdown);
  const T = loadTiming();
  stageEl.textContent = "The logo is forming…";
  const slot = $(".logo-slot, .term-logo");
  resetTitleLooks(); // pixel VECTOR, pixel 26 mark and green ZOMBIEMOUSE again (before they are rebuilt)
  resetSignature();
  const cv = logoCanvas(() => {
    // Like the real menu: the ZOMBIEMOUSE byline and the 26 Letter Publishing mark form 3 s later.
    setTimeout(() => { if (cv.isConnected) formSignature(); }, 3000);
    let left = T.wait;
    const show = () => { stageEl.textContent = `Logo done. The tune starts in ${Math.ceil(left)} s`; };
    show();
    countdown = setInterval(() => { left -= 1; if (left > 0 && stageEl.dataset.stage === "waiting") show(); }, 1000);
    startTitleSong(() => true, {
      timing: T,
      onStage: (s, n) => {
        const was = stageEl.dataset.stage;
        stageEl.dataset.stage = s;
        if (s !== "waiting") clearInterval(countdown);
        if (s === "morph") stageEl.textContent = `Morphing: alert ${n} of ${MORPH_ALERTS} (alert 1 is an ordinary one)`;
        if (s === "locked") stageEl.textContent = n ? `Locked in: ${n} time${n > 1 ? "s" : ""} round done (the song comes in on bar ${T.songBar} of round ${T.songRound})` : "Locked in: the chorus in tempo";
        if (s === "song") {
          const t = n ?? 0;
          const what = t < T.fadeIn ? `fading in (${Math.round((t / T.fadeIn) * 100)}%)` : t < T.redFadeAt ? `red fade at ${mmss(T.redFadeAt)}` : t < T.brightRedAt ? `fading to red… bright red at ${mmss(T.brightRedAt)}` : t < T.greenAt ? "bright red" : "fading back to green";
          stageEl.textContent = `Song ${mmss(Math.floor(t))} · ${what}`;
        }
        if (s === "done") stageEl.textContent = "The song has ended: green and the normal alerts are back";
        if (s === "stopped" && was === "done") stageEl.dataset.stage = "done";
      },
    });
  }, { late: T.logoLate });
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
$("[data-tosong]").addEventListener("click", () => { clearInterval(countdown); skipToTitleSong(); });
$("[data-tored]").addEventListener("click", () => { clearInterval(countdown); jumpTitleSong(Math.max(0, loadTiming().redFadeAt - 6)); });
// Jump to any moment of the song (m:ss), at full volume, with no blips
$("[data-jump]").addEventListener("click", () => { clearInterval(countdown); const t = secs($("[data-jumpto]").value); if (Number.isFinite(t)) jumpTitleSong(Math.max(0, t)); });
$("[data-reset]").addEventListener("click", () => { localStorage.removeItem(STORE); drawFields(); });
// Tuck the panel into the corner so the 26 Letter Publishing mark (centred near the bottom) can be seen.
$("[data-hide]").addEventListener("click", (e) => {
  const tucked = $(".ts-panel").classList.toggle("tucked");
  e.currentTarget.textContent = tucked ? "Show panel" : "Hide this panel";
});
// Leaving the title screen and coming back (Jason: "if the back button or Main menu button is clicked, it takes you
// back to the screen totally reset, so the song and sequence will play again"): a menu item stops everything and shows
// a stand-in screen; its Back / Main Menu starts the title screen over from the logo forming.
$("[data-menu]").addEventListener("click", (e) => {
  const item = e.target.closest("span");
  if (!item) return;
  clearInterval(countdown);
  stopTitleSong();
  resetSignature();
  $(".ts-wrap").hidden = true;
  $("[data-away-name]").textContent = item.textContent.replace(/^s*>s*/, "");
  $("[data-away]").hidden = false;
  stageEl.textContent = "Left the title screen";
});
document.querySelectorAll("[data-back]").forEach((b) => b.addEventListener("click", () => {
  $("[data-away]").hidden = true;
  $(".ts-wrap").hidden = false;
  begin();
}));
drawFields();
