// Roll reveal (Jason, 2026-12-04): after the 3D dice settle, while they're still on screen:
//   1. the Difficulty slaps down ("UNKNOWN DIFFICULTY" when there isn't one)
//   2. "RESULT" (the top two dice), then "SKILL" and any other modifiers slap down one by one
//   3. those go away and the total counts up quickly
//   4. SUCCESS! / FAILURE / the criticals play (resulttext.js), only when there's a difficulty
// Then the roll goes on: the Reverence reroll screen if it's affordable, otherwise straight through.
// Every roll but damage (damage has its own show). Settings: "Roll results" / "Roll results in a fight"
// turn the whole thing off; it always plays in full otherwise.
import { sound } from "./sound.js";
import { audioPrefs } from "./audioprefs.js";
import { showResultText, RESULT_LENGTH } from "./resulttext.js";

const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const signed = (n) => (n < 0 ? `−${-n}` : `+${n}`);

// Is the reveal on here? (the player's own Settings; in a fight, the fight switch)
export const revealOn = (inFight) => {
  const p = audioPrefs();
  return inFight ? p.resultTextFight !== false : p.resultText !== false;
};

function thunk() { sound.uiTone(120, 0.13, 0.16, "square", 55); sound.uiTone(240, 0.05, 0.05, "triangle", 90); }
function tick(i) { sound.uiTone(1300 + (i % 6) * 90, 0.018, 0.025, "square", 1100); }

// opts: { host (the dice overlay), difficulty (number|null), kept ([a, b]), skill ({ name, value }|null),
//         mods ([[label, value]]), total, kind ("win" | "lose" | "crit-win" | "crit-lose" | null) }
// Resolves when it's all done.
// speed (optional, default 1): plays it that many times faster (the GM's x2/x4/x8 for NPC rolls).
// silent: no sounds (the GM's Mute NPC dice).
// hideDifficulty: no Difficulty line at all (a secret Difficulty); the result word still plays if there's a kind.
// wordHost: put SUCCESS! / FAILURE in this element instead of over the whole screen (the stream overlay's cameras).
// kept null: only the total (typed-in physical dice).
export async function playRollReveal({ host, difficulty = null, kept = [], skill = null, mods = [], total = 0, kind = null, speed = 1, silent = false, hideDifficulty = false, wordHost = null }) {
  if (!host) return;
  const fast = speed > 1 ? speed : 1;
  const wait = (ms) => waitMs(ms / fast);
  const el = document.createElement("div");
  el.className = "rr";
  el.setAttribute("role", "status");
  host.append(el);
  const slap = (html, cls = "") => {
    const line = document.createElement("div");
    line.className = `rr-line ${cls}`;
    line.innerHTML = html;
    el.append(line);
    if (fast > 1) for (const a of line.getAnimations({ subtree: true })) a.playbackRate = fast;
    if (!silent) thunk();
    return line;
  };
  try {
    if (!hideDifficulty) slap(difficulty ? `DIFFICULTY <b>${difficulty}</b>` : "UNKNOWN DIFFICULTY", "rr-diff");
    await wait(hideDifficulty ? 200 : 650);
    const parts = !kept ? [] : [slap(`RESULT <b>${kept.length ? kept.join(" + ") : 0}</b>`)];
    await wait(380);
    if (skill && skill.value) { parts.push(slap(`SKILL <small>${esc(skill.name)}</small> <b>${signed(skill.value)}</b>`)); await wait(380); }
    for (const [label, value] of mods) {
      if (!value) continue;
      parts.push(slap(`${esc(label).toUpperCase()} <b>${signed(value)}</b>`));
      await wait(380);
    }
    if (parts.length) await wait(650);
    parts.forEach((p) => { p.classList.add("rr-out"); if (fast > 1) for (const a of p.getAnimations()) a.playbackRate = fast; });
    await wait(280);
    parts.forEach((p) => p.remove());
    // The total counts up quickly to match
    const line = slap("<b>0</b>", "rr-total");
    const num = line.querySelector("b");
    const steps = Math.min(total, 18);
    for (let i = 1; i <= steps; i++) {
      await wait(560 / Math.max(steps, 1));
      num.textContent = String(Math.round((total * i) / steps));
      if (!silent) tick(i);
    }
    num.textContent = String(total);
    line.classList.add("rr-done");
    if (fast > 1) for (const a of line.getAnimations({ subtree: true })) a.playbackRate = fast;
    await wait(450);
    if ((difficulty || hideDifficulty) && kind && RESULT_LENGTH[kind]) {
      showResultText(kind, { speed: fast, silent, host: wordHost });
      await wait(RESULT_LENGTH[kind] * 1000 + 150);
    } else await wait(500);
  } finally {
    el.remove();
  }
}
