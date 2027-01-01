// Player popups shared by the main menu and the fight screen (the player's
// home): a modal layer, the NEW ATTRIBUTE UNLOCKED / "UP!" cards, GM-prompted
// checks (3D or physical dice, Reverence reroll), gifts and GM messages.
// Styles: css/celebrate.css.
import { ATTRIBUTE_NAMES, CONFIG } from "../engine/config.js";
import { attributeCardData } from "../engine/attributeinfo.js";
import { verdictText, checkTotal } from "../engine/dice.js";
import { showResultText, resultKind } from "./resulttext.js";
import { playRollReveal, revealOn } from "./rollreveal.js";
import { audioPrefs } from "./audioprefs.js";
import { showNetResult } from "./netachievement.js";
import { showGmGift } from "./giftcards.js";
import { attributeDice, skillLevel, skillForRolls, gearSkillNames, corePenalty, coreInfo, exertionMax, rollingDice } from "../engine/rules.js";
import { milestoneXp, coinFlipsLeft, useCoinFlip, coinTotal, tossCoin, coinReflipCost, checkBonus, luckySevens, newDiceRun, checkOwners, addThrow, hasAbility, abilityInfo, fusePartners, tableDice, rerollCost, usesPracticeRoll, THE_ONE, ownsAbility, bansLeft, BAN_LIMIT, rarityWord, wellRoundedXp } from "../engine/abilities.js";
import { ballColor, ballSkin, bigSkin, kindOf, openVendingMachine } from "./vending.js";
import { ballFlight } from "./ballflight.js";
import { eightRoll } from "../engine/magic8.js";
import { poolOf } from "../engine/tokenpool.js";
import { checkLuck, fameOn } from "../engine/poolballs.js";
import { showAttributeAward } from "./attraward.js";
import { unlockedAttributes } from "../engine/attrawards.js";
import { abilityIcon, cardIcon } from "./abilityicons.js";
import { ATTRIBUTE_COLORS, abilityColor } from "./attrcolors.js";
import { diceColorsOn, colorsForRoll, tintTable, NULL_DIE_TINT } from "./dicecolors.js";
import { addExtraDie } from "../engine/extradie.js"; // hallucination #76
import { slotTaken } from "./ghostslot.js";
import { impLaugh, loadImpLaugh } from "./hallucinations-extra.js";
import { spinDice } from "./die3d.js";
import { sound } from "./sound.js";
import { flipCoin } from "./coinflip.js";
import { escapeHtml } from "./history.js";
import { openPrompt, openPhysicalDice, openManualTotal, isPromptOpen, promptKey } from "./rollprompt.js";
import { CHANCES_TIER, insightTier } from "../engine/insight.js";
import { checkChances } from "../engine/forecast.js";
import { oddsHTML } from "./forecast.js";
import { showRollConfirm, REROLL_COST } from "./rollconfirm.js";
import { keptRoll, keptThrow, keepThrow, forgetRoll } from "./keptroll.js";
import { checkTrickOptions, markTrick, maxFaces, invertTotal, WEIGHTED_DICE, PROBABILITY_BEND, LUCKY_GLITCH, INVERTED_OUTCOME, INVERT_COST } from "../engine/dicetricks.js"; // Dice tricks
import { pickDieFace, listenForTrickOffers, styleTricks } from "./dicetricks.js";
import { abilityDetails } from "../engine/abilitydetails.js";

const POPUP_GRACE_MS = 300;
export function openModal(html, { onClose } = {}) {
  const layer = document.createElement("div");
  layer.className = "modal-layer";
  layer.innerHTML = html;
  document.body.appendChild(layer);
  // One answer per window (2026-12-23): taps on a window that is closing do nothing (mashing Yes used to do it
  // four times, and No then Yes still did it). Nor do taps in its first moment: a double tap on the window
  // before would answer this one unread.
  const born = performance.now();
  let closing = false;
  const guard = (e) => {
    const early = e.isTrusted && performance.now() - born < POPUP_GRACE_MS;
    if (closing || (e.type === "click" && early) || (e.key === "Enter" && e.repeat)) { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  for (const type of ["click", "submit", "keydown"]) layer.addEventListener(type, guard, true);
  const close = () => {
    if (closing || !layer.isConnected) return;
    closing = true;
    layer.classList.add("closing");
    document.removeEventListener("keydown", onKey);
    setTimeout(() => { layer.remove(); onClose?.(); }, 180);
  };
  // Only the window on top closes (a confirm window over the Milestone cards).
  const onKey = (e) => { if (e.key === "Escape" && [...document.querySelectorAll(".modal-layer:not(.closing)")].pop() === layer) { e.stopImmediatePropagation(); close(); } };
  document.addEventListener("keydown", onKey);
  return { layer, close };
}

export const diceLabel = (pool) => {
  const counts = {};
  for (const d of pool) counts[d] = (counts[d] || 0) + 1;
  return Object.entries(counts).sort((a, b) => b[0] - a[0]).map(([d, n]) => `${n}D${d}`).join(" + ");
};

// Every unlock popup and tutorial is kept for the inbox's "Tutorial
// Notifications" (the doc: tutorials never delete).
// Kept per character (Jason, 2026-12-02: a new INT 2 character's inbox showed "Insight: Formulas (INT 3)",
// left by an earlier character on the same phone). The owner is set once the player's character is known
// (main.js); before that, the device-wide list is used.
let noteOwner = "";
export function setNoteOwner(c) { noteOwner = c?.id ? `${c.id}.${String(c.created || "").replace(/\D/g, "").slice(-14)}` : ""; }
const notesKey = () => (noteOwner ? `vector.tutorials.${noteOwner}` : "vector.tutorials");
export function saveNote({ key, title, tagline = "", text }) {
  try {
    const list = loadNotes();
    if (!list.some((t) => t.key === key)) {
      list.push({ key, title, tagline, text, at: new Date().toISOString(), unread: true });
      localStorage.setItem(notesKey(), JSON.stringify(list));
    }
  } catch { /* storage may be blocked */ }
}
// GM messages that arrive while the character is still being made wait (Jason, 2026-12-04): kept for the
// home screen, which shows them once creation and the first-run tutorial are done.
const HELD = "vector.heldMessages";
// msg: the text, or { text, file } (a picture or PDF from the GM).
export function holdMessage(msg) {
  try { const list = JSON.parse(sessionStorage.getItem(HELD) || "[]"); list.push(typeof msg === "string" ? msg : { text: String(msg?.text || ""), file: msg?.file || null }); sessionStorage.setItem(HELD, JSON.stringify(list.slice(-20))); } catch { /* storage blocked */ }
}
export function takeHeldMessages() {
  try { const list = JSON.parse(sessionStorage.getItem(HELD) || "[]"); sessionStorage.removeItem(HELD); return Array.isArray(list) ? list : []; } catch { return []; }
}
export function loadNotes() {
  try { return JSON.parse(localStorage.getItem(notesKey()) || "[]"); } catch { return []; }
}
// Messages with the GM (Jason, 2026-11-29), kept on this device per room.
const messagesKey = (room) => `vector.messages.${room}`;
export function loadMessages(room) {
  try { return JSON.parse(localStorage.getItem(messagesKey(room)) || "[]"); } catch { return []; }
}
export function saveMessage(room, { from, text, file = null, who = "" }) {
  try {
    const list = loadMessages(room);
    list.push({ from, text: String(text || "").slice(0, 400), at: new Date().toISOString(), unread: from !== "me", ...(file ? { file } : {}), ...(who ? { who: String(who).slice(0, 40) } : {}) });
    localStorage.setItem(messagesKey(room), JSON.stringify(list.slice(-100)));
  } catch { /* storage may be blocked */ }
}
// End Session: pictures and PDFs the GM sent as "auto-delete" leave the inbox (pinned ones stay).
export function clearAutoFiles(room) {
  try { localStorage.setItem(messagesKey(room), JSON.stringify(loadMessages(room).filter((m) => m.file?.keep !== "auto"))); } catch { /* ignore */ }
}
export function markMessagesRead(room) {
  try { localStorage.setItem(messagesKey(room), JSON.stringify(loadMessages(room).map((m) => ({ ...m, unread: false })))); } catch { /* ignore */ }
}
export function markNotesRead() {
  try { localStorage.setItem(notesKey(), JSON.stringify(loadNotes().map((n) => ({ ...n, unread: false })))); } catch { /* ignore */ }
}
const saveTutorial = (data) => saveNote({ key: data.key, title: `${data.name} (${data.key})`, tagline: data.tagline, text: data.text });

// A purple brain seen from the side (Jason: "a side view of the brain"):
// cerebrum with its folds, the lateral and central grooves, the cerebellum
// at the lower back and the brain stem. It glows and pulses, with sparks
// running along the main grooves.
const BRAIN_SVG = `<svg class="brain" viewBox="0 0 220 165" aria-hidden="true">
  <defs>
    <radialGradient id="brainFill" cx="42%" cy="38%" r="70%">
      <stop offset="0%" stop-color="#eadfff"/><stop offset="45%" stop-color="#b28aff"/><stop offset="100%" stop-color="#5b2fc4"/>
    </radialGradient>
    <linearGradient id="cerebellumFill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#9b72f0"/><stop offset="100%" stop-color="#4b2499"/>
    </linearGradient>
    <filter id="brainGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <g filter="url(#brainGlow)">
    <!-- brain stem -->
    <path d="M128 112c3 14 5 28 2 46h13c2-16 1-31-3-46z" fill="#5b2fc4" stroke="#d9c7ff" stroke-width="2"/>
    <!-- cerebellum (lower back) -->
    <path d="M146 108c16-2 36 2 40 14 3 12-10 22-26 22-14 0-24-8-24-18 0-8 3-15 10-18z" fill="url(#cerebellumFill)" stroke="#d9c7ff" stroke-width="2"/>
    <!-- cerebrum: frontal lobe on the left, occipital on the right -->
    <path d="M36 92C24 72 26 46 44 30 60 15 90 8 120 11c32 3 58 18 70 42 10 20 6 40-10 50-10 6-22 6-32 3-10 9-30 13-48 11-14-1-26-6-36-12-12 0-22-4-28-13z" fill="url(#brainFill)" stroke="#f1e8ff" stroke-width="2.5"/>
  </g>
  <g fill="none" stroke-linecap="round">
    <!-- cerebellum ridges -->
    <path d="M150 118c10-2 22-1 32 3M150 126c10-1 20 0 30 4M152 134c8 0 16 1 24 3" stroke="#d9c7ff" stroke-width="1.6" opacity=".6"/>
    <!-- lateral (Sylvian) groove and central groove -->
    <path class="groove" d="M66 96c18-8 40-12 62-8 8 2 14 5 20 9" stroke="#3d1a8a" stroke-width="3.4"/>
    <path class="groove" d="M118 13c-6 18-2 32-10 48-4 9-3 18-6 28" stroke="#3d1a8a" stroke-width="3.4"/>
    <!-- folds (gyri) -->
    <g stroke="#4a1f9e" stroke-width="2.6" opacity=".8">
      <path d="M50 40c8 4 10 12 4 18M40 62c10-2 18 4 18 12M60 26c6 8 14 10 22 6M76 46c-6 8-2 18 8 20M88 22c2 10 10 14 18 10M92 54c-8 4-8 14 0 18M48 84c8-6 18-6 24 0"/>
      <path d="M132 24c4 10 14 12 22 8M150 40c-6 8-2 18 8 20M168 50c-8 6-6 16 4 20M138 58c8 2 12 10 8 18M178 76c-10-2-18 4-18 12M124 72c6 6 14 6 20 2M150 86c6-6 16-6 22 0"/>
      <path d="M86 106c8-6 20-6 28 0M60 104c6 4 14 4 20 0"/>
    </g>
  </g>
  <g class="sparks" fill="#ffffff">
    <circle r="2.6"><animateMotion dur="2.6s" repeatCount="indefinite" path="M66 96c18-8 40-12 62-8 8 2 14 5 20 9"/></circle>
    <circle r="2.6"><animateMotion dur="2.4s" begin=".7s" repeatCount="indefinite" path="M118 13c-6 18-2 32-10 48-4 9-3 18-6 28"/></circle>
    <circle r="2.2"><animateMotion dur="2s" begin="1.2s" repeatCount="indefinite" path="M76 46c-6 8-2 18 8 20"/></circle>
    <circle r="2.2"><animateMotion dur="2.2s" begin=".3s" repeatCount="indefinite" path="M150 40c-6 8-2 18 8 20"/></circle>
  </g>
</svg>`;

// "INSIGHT UNLOCKED!": the character's Intellect now reveals another layer
// of how the game works (engine/insight.js).
export function showInsightCard(character, level, onDone = () => {}) {
  const color = ATTRIBUTE_COLORS.INT;
  const title = "INSIGHT UNLOCKED!";
  let n = 0;
  const letters = title.split(" ").map((word) => `<span class="word">${[...word].map((ch) => `<span style="--i:${n++}">${escapeHtml(ch)}</span>`).join("")}</span>`).join(" ");
  const confetti = Array.from({ length: 40 }, (_, i) => {
    const colors = [color, "#ffffff", "#cdb8ff", "#48c8ff", "#ffcf42"];
    return `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.6).toFixed(2)}s;--t:${(1.6 + Math.random() * 1.4).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[i % colors.length]};--w:${(5 + Math.random() * 6).toFixed(1)}px"></i>`;
  }).join("");
  const { layer, close } = openModal(`
    <div class="celebrate unlocked insight" style="--attr:${color}" role="dialog" aria-label="${title}">
      <div class="rays" aria-hidden="true"></div>
      <div class="confetti" aria-hidden="true">${confetti}</div>
      <div class="celebrate-card">
        <h2 class="burst-title">${letters}</h2>
        <div class="brain-stage">${cardIcon("unlock-insight", color, BRAIN_SVG)}</div>
        <div class="attr-title"><span class="attr-name">${escapeHtml(level.name)}</span> <span class="attr-key">INT ${level.int}</span></div>
        <p class="attr-text">${escapeHtml(level.text)}</p>
        <p class="tagline">Look for it on your character sheet.</p>
        <button class="menu-btn primary" data-ok type="button">Got it</button>
      </div>
    </div>`, { onClose: onDone });
  layer.querySelector("[data-ok]").addEventListener("click", close);
  layer.querySelector("[data-ok]").focus({ preventScroll: true });
  sound.unlockFanfare();
  // (tier 0: the fake one of hallucination #81, ui/cosmos-card.js. It isn't kept.)
  if (level.tier) saveNote({ key: `insight-card${level.tier}`, title: `Insight: ${level.name} (INT ${level.int})`, text: level.text });
  return { layer, close };
}

// A short "how this works" tutorial, shown when something first matters.
export function showTutorial({ key, title, text, html = "", color = "#48c8ff" }, onDone = () => {}) {
  saveNote({ key, title, text });
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in tutorial-card" style="--attr:${color}" role="dialog" aria-label="${escapeHtml(title)}">
      <div class="kicker">tutorial · saved to your inbox</div>
      <h2>${escapeHtml(title)}</h2>
      ${html || text.split("\n").map((p) => `<p>${escapeHtml(p)}</p>`).join("")}
      <div class="confirm-actions"><button class="menu-btn primary" data-ok type="button">Got it</button></div>
    </div>`, { onClose: onDone });
  layer.querySelector("[data-ok]").addEventListener("click", close);
  layer.querySelector("[data-ok]").focus();
}

// "NEW ATTRIBUTE UNLOCKED!" (or "<ATTRIBUTE> UP!") with a spinning 3D die.
// skill: what the player just did; via: what caused this Attribute change.
export function showAttributeCard(character, { key, unlocked, from, via }, skill, onDone = () => {}) {
  const data = attributeCardData(character, key);
  const color = ATTRIBUTE_COLORS[key];
  const title = unlocked ? "NEW ATTRIBUTE UNLOCKED!" : `${data.name.toUpperCase()} UP!`;
  // Each letter hops in on its own, but words never break in the middle.
  let n = 0;
  const letters = title.split(" ").map((word) => `<span class="word">${[...word].map((ch) => `<span style="--i:${n++}">${escapeHtml(ch)}</span>`).join("")}</span>`).join(" ");
  const confetti = Array.from({ length: unlocked ? 46 : 18 }, (_, i) => {
    const colors = [color, "#ffffff", "#ffcf42", "#4ade80", "#48c8ff", "#ff7ac8"];
    return `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.6).toFixed(2)}s;--t:${(1.6 + Math.random() * 1.4).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[i % colors.length]};--w:${(5 + Math.random() * 6).toFixed(1)}px"></i>`;
  }).join("");
  // Melee/Firearms can shift to DEX when a later pick covers STR/PER.
  const knockOn = via !== skill ? `<div class="via-note">Learning ${escapeHtml(skill)} moved ${escapeHtml(via)} over to ${escapeHtml(data.name)}.</div>` : "";
  let spinner = null;
  const { layer, close } = openModal(`
    <div class="celebrate ${unlocked ? "unlocked" : "raised"}" style="--attr:${color}" role="dialog" aria-label="${escapeHtml(title)}">
      <div class="rays" aria-hidden="true"></div>
      <div class="confetti" aria-hidden="true">${confetti}</div>
      <div class="celebrate-card">
        <h2 class="burst-title">${letters}</h2>
        <div class="attr-title"><span class="attr-name">${escapeHtml(data.name)}</span> <span class="attr-key">${key}</span></div>
        <div class="die-stage" aria-label="${data.dice.length}d${data.dice[0]}"></div>
        <div class="attr-rating">${unlocked ? `Rating <b>${data.rating}</b>` : `Rating <b>${from}</b> → <b>${data.rating}</b>`} · <b>${diceLabel(data.dice)}</b></div>
        <p class="tagline">${escapeHtml(data.tagline)}</p>
        <p class="attr-text">${escapeHtml(data.text)}</p>
        <div class="affects">${data.affects.map(([label, value]) => `<div><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`).join("")}</div>
        <div class="via">${unlocked ? "Unlocked" : "Raised"} by <b>${escapeHtml(via)}</b></div>
        ${knockOn}
        <button class="menu-btn primary" data-ok type="button">${unlocked ? "Awesome!" : "Nice!"}</button>
      </div>
    </div>`, {
    onClose: () => {
      spinner?.stop();
      // Jason, 2026-11-28: unlocking Willpower unlocks Exertion, so its own
      // EXERTION UNLOCKED card (with the Exertion rules) comes straight after.
      if (unlocked && key === "WIL" && exertionMax(character) > 0) {
        const shown = { ...character, exertion: { ...character.exertion, max: exertionMax(character) } };
        showExertionCard(shown, { showSource: true }, onDone);
      } else onDone();
    },
  });
  spinner = spinDice(layer.querySelector(".die-stage"), data.dice, color);
  layer.querySelector("[data-ok]").addEventListener("click", close);
  layer.querySelector("[data-ok]").focus({ preventScroll: true });
  if (unlocked) sound.unlockFanfare(); else sound.raiseChime();
  if (unlocked) saveTutorial(data);
}

// "EXERTION UNLOCKED!" once a character first has Exertion (Willpower
// revealed), with a spinning gold d12, the Exertion die.
export const EXERTION_GOLD = "#ffcf42";
export function showExertionCard(character, { showSource = false } = {}, onDone = () => {}) {
  const color = EXERTION_GOLD;
  const title = "EXERTION UNLOCKED!";
  const max = character.exertion?.max || 0;
  let n = 0;
  const letters = title.split(" ").map((word) => `<span class="word">${[...word].map((ch) => `<span style="--i:${n++}">${escapeHtml(ch)}</span>`).join("")}</span>`).join(" ");
  const confetti = Array.from({ length: 44 }, (_, i) => {
    const colors = [color, "#ffffff", "#ffe680", "#fb923c", "#4ade80"];
    return `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.6).toFixed(2)}s;--t:${(1.6 + Math.random() * 1.4).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[i % colors.length]};--w:${(5 + Math.random() * 6).toFixed(1)}px"></i>`;
  }).join("");
  const text = "Dig deep when it counts. Spend a point of Exertion to add a d12 to a To-Hit roll, a Dodge or any other check. Spending any Exertion on a roll also pushes through the pain: the penalty from lost Core marks is ignored for that roll.";
  let spinner = null;
  const { layer, close } = openModal(`
    <div class="celebrate unlocked exertion" style="--attr:${color}" role="dialog" aria-label="${title}">
      <div class="rays" aria-hidden="true"></div>
      <div class="confetti" aria-hidden="true">${confetti}</div>
      <div class="celebrate-card">
        <h2 class="burst-title">${letters}</h2>
        <div class="attr-title"><span class="attr-name">Exertion</span> <span class="attr-key">d12</span></div>
        <div class="die-stage" aria-label="d12"></div>
        <div class="attr-rating">Maximum <b>${max}</b> · refills when you rest</div>
        <p class="tagline">Your reserve for the moments that matter.</p>
        <p class="attr-text">${escapeHtml(text)}</p>
        <div class="affects">
          <div><span>Each point spent</span><b>+1d12 to any check</b></div>
          <div><span>Or</span><b>Ignore the lost-✕ penalty</b></div>
          <div><span>Maximum</span><b>${max}${showSource ? " (from Willpower)" : ""}</b></div>
        </div>
        <button class="menu-btn primary" data-ok type="button">Let's go!</button>
      </div>
    </div>`, { onClose: () => { spinner?.stop(); onDone(); } });
  spinner = spinDice(layer.querySelector(".die-stage"), [12], color);
  layer.querySelector("[data-ok]").addEventListener("click", close);
  layer.querySelector("[data-ok]").focus({ preventScroll: true });
  sound.unlockFanfare();
  saveNote({ key: "exertion-unlocked", title: "Exertion unlocked", text: `${text}\nYour maximum is ${max}. Spent Exertion stays spent from fight to fight until you rest.` });
}

// "REVERENCE UNLOCKED!" the first time the GM awards Reverence: Spaceship
// Architect's silver 10-slot meter fills up to what was awarded.
export function showReverenceCard(character, onDone = () => {}) {
  const color = "#2bd8ff"; // Spaceship Architect's cyan
  const title = "REVERENCE UNLOCKED!";
  const r = Math.min(10, character.reverence || 0);
  let n = 0;
  const letters = title.split(" ").map((word) => `<span class="word">${[...word].map((ch) => `<span style="--i:${n++}">${escapeHtml(ch)}</span>`).join("")}</span>`).join(" ");
  const confetti = Array.from({ length: 44 }, (_, i) => {
    const colors = [color, "#ffffff", "#d7e1e7", "#aab6c0", "#3ee6a1"];
    return `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.6).toFixed(2)}s;--t:${(1.6 + Math.random() * 1.4).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[i % colors.length]};--w:${(5 + Math.random() * 6).toFixed(1)}px"></i>`;
  }).join("");
  const slots = Array.from({ length: 10 }, (_, i) => `<span class="reverence-slot ${i < r ? "filled pop" : ""}" style="--i:${i}"></span>`).join("");
  const text = "A rare reward that only the GM gives. When a roll goes badly, spend 2 Reverence to reroll all of its dice (Exertion dice too). Whenever you have 2 or more, each roll asks you to confirm its result or reroll it.";
  const { layer, close } = openModal(`
    <div class="celebrate unlocked reverence" style="--attr:${color}" role="dialog" aria-label="${title}">
      <div class="rays" aria-hidden="true"></div>
      <div class="confetti" aria-hidden="true">${confetti}</div>
      <div class="celebrate-card">
        <h2 class="burst-title">${letters}</h2>
        <div class="attr-title"><span class="attr-name">Reverence</span> <span class="attr-key">${r} / 10</span></div>
        <div class="reverence-meter big" aria-label="${r} of 10 Reverence">${slots}</div>
        <p class="tagline">The GM has noticed you.</p>
        <p class="attr-text">${escapeHtml(text)}</p>
        <div class="affects">
          <div><span>Spend 2</span><b>Reroll all of a roll's dice</b></div>
          <div><span>Maximum</span><b>10</b></div>
          <div><span>Earned from</span><b>The GM only</b></div>
        </div>
        <p class="via">Find it at the top of your <b>Abilities</b> tab.</p>
        <button class="menu-btn primary" data-ok type="button">Awesome!</button>
      </div>
    </div>`, { onClose: onDone });
  layer.querySelector("[data-ok]").addEventListener("click", close);
  layer.querySelector("[data-ok]").focus({ preventScroll: true });
  sound.unlockFanfare();
  saveNote({ key: "reverence-unlocked", title: "Reverence unlocked", text: `${text}\nIt maxes out at 10. You'll find it at the top of your Abilities tab.` });
}

// "AIMING UNLOCKED!" (Jason, 2026-11-28): when Perception reaches 4, Fire Gun
// gains its Aim option. A gold crosshair slowly closes in on the bullseye.
export function showAimingCard(character, onDone = () => {}) {
  const color = ATTRIBUTE_COLORS.PER;
  const title = "AIMING UNLOCKED!";
  let n = 0;
  const letters = title.split(" ").map((word) => `<span class="word">${[...word].map((ch) => `<span style="--i:${n++}">${escapeHtml(ch)}</span>`).join("")}</span>`).join(" ");
  const confetti = Array.from({ length: 44 }, (_, i) => {
    const colors = [color, "#ffffff", "#ffe680", "#38bdf8", "#4ade80"];
    return `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.6).toFixed(2)}s;--t:${(1.6 + Math.random() * 1.4).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[i % colors.length]};--w:${(5 + Math.random() * 6).toFixed(1)}px"></i>`;
  }).join("");
  const text = "Take your time and make the shot count. When you Fire Gun, choose to Aim up to 4 times. Each Aim adds 1.5 seconds of Preparation, gives the gun's Aim bonus To-Hit, and adds one of your Perception dice (largest first) to the To-Hit roll.";
  const { layer, close } = openModal(`
    <div class="celebrate unlocked aiming" style="--attr:${color}" role="dialog" aria-label="${title}">
      <div class="rays" aria-hidden="true"></div>
      <div class="confetti" aria-hidden="true">${confetti}</div>
      <div class="celebrate-card">
        <h2 class="burst-title">${letters}</h2>
        <div class="attr-title"><span class="attr-name">Aim</span> <span class="attr-key">PER 4</span></div>
        ${cardIcon("unlock-aiming", color, `<svg class="aim-scope" viewBox="-60 -60 120 120" aria-hidden="true">
          <circle r="44" fill="none" stroke="${color}" stroke-width="2" opacity=".35"/>
          <circle r="28" fill="none" stroke="${color}" stroke-width="2" opacity=".55"/>
          <circle r="12" fill="${color}" opacity=".85"/><circle r="5" fill="#fff"/>
          <g class="aim-cross"><circle r="20" fill="none" stroke="#fff" stroke-width="2.5"/>
            <path d="M0-34V-10M0 10V34M-34 0H-10M10 0H34" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></g>
        </svg>`)}
        <p class="tagline">Steady. Breathe. Squeeze.</p>
        <p class="attr-text">${escapeHtml(text)}</p>
        <div class="affects">
          <div><span>Each Aim</span><b>+1.5s Preparation · +Aim bonus · +1 PER die</b></div>
          <div><span>UltraLight Pistol</span><b>+1 To-Hit per Aim</b></div>
          <div><span>Maximum</span><b>4 Aims (4 extra dice)</b></div>
        </div>
        <button class="menu-btn primary" data-ok type="button">Lock on!</button>
      </div>
    </div>`, { onClose: onDone });
  layer.querySelector("[data-ok]").addEventListener("click", close);
  layer.querySelector("[data-ok]").focus({ preventScroll: true });
  sound.unlockFanfare();
  saveNote({ key: "aiming-unlocked", title: "Aiming unlocked", text: `${text}\nYou'll find it in the Fire Gun window.` });
}

// "TACKLE UNLOCKED!" / "PRONE UNLOCKED!" (Jason, 2026-11-29): new combat
// options get their own card when their condition is met, like Aiming.
//   info = { key, title, name, req, attr, tagline, text, affects: [[label, value]], button, art }
export function showActionUnlockCard(character, info, onDone = () => {}) {
  const color = info.color || ATTRIBUTE_COLORS[info.attr] || "#ffcf42";
  let n = 0;
  const letters = info.title.split(" ").map((word) => `<span class="word">${[...word].map((ch) => `<span style="--i:${n++}">${escapeHtml(ch)}</span>`).join("")}</span>`).join(" ");
  const confetti = Array.from({ length: 44 }, (_, i) => {
    const colors = [color, "#ffffff", "#ffe680", "#38bdf8", "#4ade80"];
    return `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.6).toFixed(2)}s;--t:${(1.6 + Math.random() * 1.4).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[i % colors.length]};--w:${(5 + Math.random() * 6).toFixed(1)}px"></i>`;
  }).join("");
  const { layer, close } = openModal(`
    <div class="celebrate unlocked action-unlock" style="--attr:${color}" role="dialog" aria-label="${escapeHtml(info.title)}">
      <div class="rays" aria-hidden="true"></div>
      <div class="confetti" aria-hidden="true">${confetti}</div>
      <div class="celebrate-card">
        <h2 class="burst-title">${letters}</h2>
        <div class="attr-title"><span class="attr-name">${escapeHtml(info.name)}</span> <span class="attr-key">${escapeHtml(info.req)}</span></div>
        <div class="unlock-art" aria-hidden="true">${cardIcon(info.icon, color, info.art || "")}</div>
        <p class="tagline">${escapeHtml(info.tagline)}</p>
        <p class="attr-text">${escapeHtml(info.text)}</p>
        <div class="affects">${info.affects.map(([k, v]) => `<div><span>${escapeHtml(k)}</span><b>${escapeHtml(v)}</b></div>`).join("")}</div>
        <button class="menu-btn primary" data-ok type="button">${escapeHtml(info.button)}</button>
      </div>
    </div>`, { onClose: onDone });
  layer.querySelector("[data-ok]").addEventListener("click", close);
  layer.querySelector("[data-ok]").focus({ preventScroll: true });
  sound.unlockFanfare();
  saveNote({ key: info.key, title: `${info.name} unlocked`, text: `${info.text}\n${info.where || "You'll find it in your combat options."}` });
}

// "MILESTONE COMPLETE!" (the GM's end-of-session award): choose one of up to
// three Abilities drawn from the hidden lottery, or the
// Milestone's XP (milestoneXp). Only the drawn Abilities are shown, never the lottery.
// onPick(pick) with "xp" or the ability name; closing without a choice leaves
// it waiting (onLater).
export function showMilestoneCard(character, entry, handlers) {
  // Jidōhanbaiki (Ability): the draws drop out of the vending machine first.
  if (ownsAbility(character, "jidohanbaiki") && entry.options?.length) {
    openVendingMachine({ character, pool: poolOf(character, entry).concat(entry.options.filter((id) => !poolOf(character, entry).some((e) => e.id === id)).map((id) => ({ id, balls: 1 }))), drawn: entry.options, onDone: (flight) => milestoneCards(character, entry, handlers, flight) });
    return;
  }
  milestoneCards(character, entry, handlers);
}

// 6 / 8 Attributes unlocked: the drumroll card with its XP (engine/attrawards.js).
export function showAttributeAwardCard(character, { count, xp }, onDone = () => {}) {
  const attributes = unlockedAttributes(character).slice(0, count).map((key) => ({ key, color: ATTRIBUTE_COLORS[key] }));
  return showAttributeAward({ openModal, count, xp, attributes, play: () => sound.attributeAward(), onDone });
}

// Examine Balls (ui/ballgallery.js): one Ability on a Milestone card, as Jidōhanbaiki shows it. Nothing is given.
export function previewMilestoneCard(character, id, { balls = 1, needs = [], from, onDone = () => {} } = {}) {
  const flight = ballFlight({ skin: ballSkin, bigSkin, kind: kindOf, color: ballColor, reduced: matchMedia("(prefers-reduced-motion: reduce)").matches, sound: { fly: () => sound.ballsFly(), land: (i) => sound.blip(620 + i * 140) }, balls: [{ id, ...from }] });
  const own = { ...character, abilities: [{ id: "jidohanbaiki" }] }, n = (character?.milestonesSeen || 0) + 1;
  const layer = milestoneCards(own, { n, options: [id], balls: { [id]: balls } }, { onPick: onDone, onLater: onDone }, flight);
  layer.querySelector(".tagline").textContent = `Needs: ${needs.join(" · ")}`;
}

function milestoneCards(character, { n: entryN, xp = null, options, locked = [], rerolled = false, more = 0, balls = null, token = false }, { onPick, onLater = () => {}, onReroll = null }, flight = null) {
  const n = xp ?? entryN; // Superior Reverence: worth the party's Milestone
  const reward = milestoneXp(n);
  // Rarity Detector (Jason, 2026-12-02): a rarity word on each card, from its balls in this lottery.
  const pool = ownsAbility(character, "rarity-detector") ? poolOf(character, { token }) : null;
  const rarityOf = (id) => rarityWord(pool?.find((e) => e.id === id)?.balls ?? (pool ? 1 : 0));
  const rarityHTML = (id) => {
    const word = rarityOf(id);
    if (!word) return "";
    // "Rare" waves letter by letter with a rainbow gleam (Jason).
    const inner = word === "Rare" ? [...word].map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join("") : word;
    return `<span class="ability-rarity r-${word.toLowerCase()}">${inner}</span>`;
  };
  // Jidōhanbaiki (Jason, 2026-12-22): each card's ball, and how many the machine held when it was drawn.
  const machine = ownsAbility(character, "jidohanbaiki");
  const inMachine = machine ? poolOf(character, { token }) : [];
  const ballsOf = (id) => balls?.[id] ?? inMachine.find((e) => e.id === id)?.balls ?? 1;
  // One Free Reroll (Jason, 2026-12-02): once per award; locked cards (Lock-On) stay.
  const canReroll = Boolean(onReroll) && ownsAbility(character, "one-free-reroll") && !rerolled && options.length > 0;
  // Lock-On (Ability): a 🔒 on each card keeps it in its slot next Milestone.
  const canLock = ownsAbility(character, "lock-on");
  const locks = new Set(canLock ? locked : []);
  // Ban Hammer (Ability): a 🔨 smashes a card; it can't be taken and leaves
  // the lottery. Tap again to undo before choosing.
  const canBan = ownsAbility(character, "ban-hammer");
  const bans = new Set();
  const banRoom = canBan ? bansLeft(character) : 0;
  const color = "#ffcf42";
  const title = "MILESTONE COMPLETE!";
  let k = 0;
  const letters = title.split(" ").map((word) => `<span class="word">${[...word].map((ch) => `<span style="--i:${k++}">${escapeHtml(ch)}</span>`).join("")}</span>`).join(" ");
  const confetti = Array.from({ length: 50 }, (_, i) => {
    const colors = [color, "#ffffff", "#ffe680", "#4ade80", "#48c8ff", "#ff7ac8"];
    return `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.6).toFixed(2)}s;--t:${(1.6 + Math.random() * 1.4).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[i % colors.length]};--w:${(5 + Math.random() * 6).toFixed(1)}px"></i>`;
  }).join("");
  let picked = false;
  const { layer, close } = openModal(`
    <div class="celebrate unlocked milestone${options.length ? " has-cards" : ""}" style="--attr:${color}" role="dialog" aria-label="${title}">
      <div class="rays" aria-hidden="true"></div>
      <div class="confetti" aria-hidden="true">${confetti}</div>
      <div class="celebrate-card">
        <button type="button" class="milestone-later" data-later aria-label="Close and choose later"><b aria-hidden="true">✕</b><small>choose later</small></button>
        <h2 class="burst-title">${letters}</h2>
        <div class="attr-title"><span class="attr-name">Milestone ${n}</span> <span class="attr-key">reward</span></div>
        <p class="tagline">${escapeHtml(character?.name || "You")}, choose your reward.</p>
        <div class="milestone-choices">
          ${options.length ? `<div class="ability-cards">${options.map((id, i) => {
            const a = abilityInfo(id);
            const color = abilityColor(a);
            const on = locks.has(i);
            return `<button type="button" class="ability-pick${on ? " locked" : ""}" data-pick="${escapeHtml(id)}" style="--ab:${color};--i:${i}" title="${escapeHtml(a.text)}">
              ${canLock ? `<span class="ability-lock" role="switch" tabindex="0" data-lock="${i}" aria-checked="${on}" aria-label="Lock ${escapeHtml(a.name)} for next Milestone" title="Lock-On: keep this card in its slot">${on ? "🔒" : "🔓"}</span>` : ""}
              ${canBan ? `<span class="ability-ban" role="switch" tabindex="0" data-ban="${escapeHtml(id)}" aria-checked="false" aria-label="Ban ${escapeHtml(a.name)}" title="Ban Hammer: smash this card">🔨</span><span class="ability-banned-stamp" aria-hidden="true">BANNED</span>` : ""}
              ${machine ? `<span class="ability-ball${flight ? "" : " in"}"><span class="ability-ball-spot"></span><b>x${ballsOf(id)}*</b></span>` : ""}
              <span class="ability-pick-tag">${escapeHtml(a.tag || "Ability")}</span>
              <span class="ability-pick-icon">${abilityIcon(a.kind, { color, rainbow: !a.attr, sheen: true })}</span>
              <b class="ability-pick-name">${escapeHtml(a.name)}</b>
              ${pool ? rarityHTML(id) : ""}
              ${(a.rules || [a.text]).filter(Boolean).length ? `<ul class="ability-pick-rules">${(a.rules || [a.text]).filter(Boolean).map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>` : ""}
            </button>`;
          }).join("")}</div>
          ${machine ? `<p class="ball-note"><b lang="ja" aria-hidden="true">玉</b><span>* The higher the number, the more common the pick! Choose an Ability and all its balls are removed.</span><b lang="ja" aria-hidden="true">運</b></p>` : ""}
          <div class="milestone-or" aria-hidden="true">
            <svg class="or-word" viewBox="0 0 70 40"><text x="35" y="31" text-anchor="middle">OR</text></svg>
            <svg class="or-arrow" viewBox="0 0 110 70"><path class="or-swoosh" d="M2 40 Q 40 -6 84 36 L 94 30 L 98 66 L 66 50 L 76 44 Q 40 12 2 40 Z"/></svg>
          </div>` : `<p class="fine">No Abilities came up this time.</p>`}
          <button type="button" class="milestone-choice xp" data-pick="xp"><span class="xp-shine" aria-hidden="true"></span><b class="xp-big" data-xp-count data-text="+0 XP">+0 XP</b><small data-xp-note>to spend on Attributes and Skills</small></button>
        </div>
        ${canReroll ? `<button type="button" class="chip-btn milestone-reroll" data-reroll>🎲 Reroll</button>` : ""}
        ${canBan && options.length ? `<p class="fine ban-count" data-ban-count></p>` : ""}
        <p class="fine">${options.length ? "Tap a reward to read more. Nothing is chosen until you confirm. " : ""}You can close this and choose later; it waits for you.${more > 0 ? ` ${more} more reward${more === 1 ? "" : "s"} after this one.` : ""}</p>
      </div>
    </div>`, { onClose: () => { flight?.stop(); if (!picked) onLater(); } });
  flight?.land(layer, [...layer.querySelectorAll(".ability-ball-spot")]);
  const banCount = layer.querySelector("[data-ban-count]");
  // Well Rounded Master (Jason, 2026-12-05): every 5th Milestone the XP is greyed out and comes with the
  // Ability instead. It opens again if every offered card is banned.
  const xpButton = layer.querySelector(".milestone-choice.xp");
  const showXpLock = () => {
    const lockedXp = wellRoundedXp(character, entryN, options, [...bans]);
    xpButton.disabled = lockedXp;
    xpButton.classList.toggle("wr-locked", lockedXp);
    xpButton.querySelector("[data-xp-note]").textContent = lockedXp ? "Well Rounded Master: comes with the Ability you choose" : "to spend on Attributes and Skills";
  };
  const showBans = () => {
    showXpLock();
    const left = banRoom - bans.size;
    if (banCount) banCount.textContent = `🔨 Bans left: ${left} of ${BAN_LIMIT}`;
    layer.querySelectorAll("[data-ban]").forEach((el) => {
      const off = left <= 0 && !bans.has(el.dataset.ban);
      el.classList.toggle("spent", off);
      el.setAttribute("aria-disabled", String(off));
    });
  };
  showBans();
  layer.querySelectorAll("[data-lock]").forEach((el) => {
    const toggle = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const i = Number(el.dataset.lock);
      if (el.closest(".ability-pick").classList.contains("banned")) return;
      if (locks.has(i)) locks.delete(i); else locks.add(i);
      setLock(el, locks.has(i));
      sound.blip?.(locks.has(i) ? 660 : 440);
    };
    el.addEventListener("click", toggle);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") toggle(e); });
  });
  function setLock(el, on) {
    el.textContent = on ? "🔒" : "🔓";
    el.setAttribute("aria-checked", String(on));
    el.closest(".ability-pick").classList.toggle("locked", on);
  }
  layer.querySelectorAll("[data-ban]").forEach((el) => {
    const toggle = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const id = el.dataset.ban;
      const card = el.closest(".ability-pick");
      if (bans.has(id)) bans.delete(id);
      else if (bans.size < banRoom) bans.add(id);
      else { sound.blip?.(200); return; }
      showBans();
      const on = bans.has(id);
      el.setAttribute("aria-checked", String(on));
      card.classList.toggle("banned", on);
      card.setAttribute("aria-disabled", String(on));
      // A banned card can't stay locked.
      const lock = card.querySelector("[data-lock]");
      if (on && lock) { locks.delete(Number(lock.dataset.lock)); setLock(lock, false); }
      if (on) { card.classList.remove("smash"); void card.offsetWidth; card.classList.add("smash"); sound.hit({ critical: true }); }
      else sound.blip?.(520);
    };
    el.addEventListener("click", toggle);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") toggle(e); });
  });
  // The way out on a phone (Jason, 2026-12-20): before this only Escape closed it. The choice waits (onLater).
  layer.querySelector("[data-later]").addEventListener("click", () => { sound.blip?.(440); close(); });
  layer.querySelector("[data-reroll]")?.addEventListener("click", () => {
    picked = true;
    sound.blip?.(660);
    close();
    onReroll([...locks]);
  });
  layer.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => {
    if (b.classList.contains("banned") || b.disabled) return;
    // A tap only opens the details (Jason, 2026-12-14: "Players will probably click an ability assuming it will offer
    // more detailed information, but it would count as their selection"). Confirming is what chooses it.
    sound.blip?.(660);
    const pick = b.dataset.pick;
    const onYes = () => {
      if (picked || !layer.isConnected) return;
      picked = true;
      sound.unlockFanfare();
      onPick(pick, { locks: [...locks], bans: [...bans] });
      close();
    };
    if (pick === "xp") confirmXp({ character, n, reward, hasAbilities: options.length > 0, onYes });
    else confirmAbility({ id: pick, character, bonusXp: wellRoundedXp(character, entryN, options, [...bans]) ? reward : 0, onYes });
  }));
  sound.raiseChime();
  // The XP reward counts up (big), then pops, once the cards have landed.
  const count = layer.querySelector("[data-xp-count]");
  const xpBtn = layer.querySelector(".milestone-choice.xp");
  const delay = options.length ? 900 : 500;
  const ms = Math.min(1400, 500 + reward * 40);
  const t0 = performance.now() + delay;
  const tick = (now) => {
    if (!count.isConnected) return;
    const t = Math.max(0, Math.min(1, (now - t0) / ms));
    const text = `+${Math.round(reward * (1 - (1 - t) ** 3)).toLocaleString()} XP`;
    if (count.textContent !== text) { count.textContent = text; count.dataset.text = text; }
    if (t < 1) requestAnimationFrame(tick);
    else { xpBtn.classList.add("xp-landed"); sound.raiseChime?.(); }
  };
  requestAnimationFrame(tick);
  return layer;
}

// The confirm windows over the Milestone cards. The choose button ignores the first moment, so a double tap on a
// card can't choose it.
const CONFIRM_GUARD_MS = 400;
function bindConfirm({ layer, close }, onYes) {
  const opened = performance.now();
  layer.addEventListener("click", (e) => { if (e.target === layer && performance.now() - opened > CONFIRM_GUARD_MS) close(); });
  layer.querySelector('[data-answer="no"]').addEventListener("click", close);
  let done = false;
  layer.querySelector('[data-answer="yes"]').addEventListener("click", () => {
    if (done || performance.now() - opened < CONFIRM_GUARD_MS) return;
    done = true;
    close();
    onYes();
  });
  layer.querySelector('[data-answer="no"]').focus({ preventScroll: true });
}
function confirmAbility({ id, character, bonusXp = 0, onYes }) {
  const d = abilityDetails(id, character);
  const color = abilityColor(d.info);
  const part = (title, html) => (html ? `<section><h3>${title}</h3>${html}</section>` : "");
  const p = (t) => (t ? `<p>${escapeHtml(t)}</p>` : "");
  bindConfirm(openModal(`
    <div class="confirm-card ability-confirm pop-in" style="--attr:${color};--ab:${color}" role="dialog" aria-modal="true" aria-label="${escapeHtml(d.info.name)}">
      <div class="ability-confirm-head">
        <span class="ability-pick-icon">${abilityIcon(d.info.kind, { color, rainbow: !d.info.attr, sheen: true })}</span>
        <div><div class="kicker">${escapeHtml(d.info.tag || "Ability")}</div><h2>${escapeHtml(d.info.name)}</h2></div>
      </div>
      <div class="ability-confirm-body" tabindex="0">
        ${p(d.text)}
        ${part("How you use it", p(d.use))}
        ${part("Example", p(d.example))}
        ${part("For you", p(d.you))}
        ${part("Words to know", d.words.length ? `<dl>${d.words.map(([w, m]) => `<div><dt>${escapeHtml(w)}</dt><dd>${escapeHtml(m)}</dd></div>`).join("")}</dl>` : "")}
        ${bonusXp ? p(`You also get +${bonusXp} XP with it (Well Rounded Master).`) : ""}
      </div>
      <div class="confirm-actions">
        <button class="menu-btn" data-answer="no" type="button">Cancel</button>
        <button class="menu-btn primary" data-answer="yes" type="button">Choose this</button>
      </div>
    </div>`), onYes);
}
function confirmXp({ character, n, reward, hasAbilities, onYes }) {
  const have = character?.xp || 0;
  bindConfirm(openModal(`
    <div class="confirm-card pop-in" style="--attr:#4ade80" role="dialog" aria-modal="true" aria-label="Take ${reward} XP">
      <div class="kicker">Milestone ${n}</div>
      <h2>Take +${reward} XP?</h2>
      <p>XP makes you better at what you already do. Spend it on your sheet's Stats tab to grow an Attribute's dice, raise a Skill or learn a new one. Save it up if you like: it doesn't run out.</p>
      ${have ? `<p>You have ${have} XP now, so you'd have <b>${have + reward}</b>.</p>` : ""}
      ${hasAbilities ? "<p>If you take the XP, you don't get an Ability from this Milestone.</p>" : ""}
      <div class="confirm-actions">
        <button class="menu-btn" data-answer="no" type="button">Cancel</button>
        <button class="menu-btn primary" data-answer="yes" type="button">Take +${reward} XP</button>
      </div>
    </div>`), onYes);
}

// A simple popup (GM message, gift, check result).
export function showNotice(title, text, color = "#4ade80", kicker = "") {
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in" style="--attr:${color}" role="dialog" aria-label="${escapeHtml(title)}">
      <div class="kicker">${escapeHtml(kicker)}</div>
      <h2>${escapeHtml(title)}</h2>
      ${text ? `<p>${escapeHtml(text)}</p>` : ""}
      <div class="confirm-actions"><button class="menu-btn primary" data-ok type="button">OK</button></div>
    </div>`);
  layer.querySelector("[data-ok]").addEventListener("click", close);
  layer.querySelector("[data-ok]").focus();
}

// Ask yes/no in the same card style. onYes runs after a yes.
// Rest (Jason, 2026-11-29): "rest for X hours?", 1, 4, 6 or 8; the request
// goes to the GM for approval.
export function showRestPicker({ hours, describe, onPick }) {
  let pick = hours[0];
  const { layer, close } = openModal(`
    <div class="confirm-card rest-card pop-in" style="--attr:#7dd3fc" role="dialog" aria-label="Rest">
      <div class="kicker">rest</div>
      <h2>Rest for <span data-rest-n>${pick}</span> hour<span data-rest-s>${pick === 1 ? "" : "s"}</span>?</h2>
      <div class="rest-hours" role="radiogroup" aria-label="Hours of rest">${hours.map((h) => `<button type="button" role="radio" class="rest-hour ${h === pick ? "on" : ""}" data-rest-h="${h}" aria-checked="${h === pick}">${h} h</button>`).join("")}</div>
      <p class="rest-what" data-rest-what>${escapeHtml(describe(pick))}</p>
      <small class="rest-note">Request will be sent to the GM for approval.</small>
      <div class="confirm-actions">
        <button class="menu-btn" data-answer="no" type="button">Not now</button>
        <button class="menu-btn primary" data-answer="yes" type="button">Send request</button>
      </div>
    </div>`);
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  layer.querySelectorAll("[data-rest-h]").forEach((b) => b.addEventListener("click", () => {
    pick = Number(b.dataset.restH);
    layer.querySelectorAll("[data-rest-h]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", String(x === b)); });
    layer.querySelector("[data-rest-n]").textContent = pick;
    layer.querySelector("[data-rest-s]").textContent = pick === 1 ? "" : "s";
    layer.querySelector("[data-rest-what]").textContent = describe(pick);
  }));
  layer.querySelector('[data-answer="no"]').addEventListener("click", close);
  layer.querySelector('[data-answer="yes"]').addEventListener("click", () => { close(); onPick(pick); });
}

// safe: a warning (Jason, 2026-12-14): the stay-safe button (no) is the green one and has the focus.
export function confirmBox({ kicker = "", title, text = "", yes = "Yes", no = "Not now", color = "#4ade80", safe = false, onYes }) {
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in" style="--attr:${color}" role="dialog" aria-label="${escapeHtml(title)}">
      <div class="kicker">${escapeHtml(kicker)}</div>
      <h2>${escapeHtml(title)}</h2>
      ${text ? `<p>${escapeHtml(text)}</p>` : ""}
      <div class="confirm-actions">
        <button class="menu-btn${safe ? " primary" : ""}" data-answer="no" type="button">${escapeHtml(no)}</button>
        <button class="menu-btn${safe ? " small" : " primary"}" data-answer="yes" type="button">${escapeHtml(yes)}</button>
      </div>
    </div>`);
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  layer.querySelector('[data-answer="no"]').addEventListener("click", close);
  const button = layer.querySelector('[data-answer="yes"]');
  button.addEventListener("click", () => { sound.blip(1046); close(); onYes(); });
  (safe ? layer.querySelector('[data-answer="no"]') : button).focus();
}

// A popup that asks for a line of text (the GM's name for the end credits). Enter or yes answers with the text.
export function textBox({ kicker = "", title, text = "", value = "", placeholder = "", max = 40, yes = "OK", no = "Cancel", color = "#4ade80", onYes }) {
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in" style="--attr:${color}" role="dialog" aria-label="${escapeHtml(title)}">
      <div class="kicker">${escapeHtml(kicker)}</div>
      <h2>${escapeHtml(title)}</h2>
      ${text ? `<p>${escapeHtml(text)}</p>` : ""}
      <input class="confirm-input" type="text" maxlength="${max}" autocomplete="off" spellcheck="false" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" aria-label="${escapeHtml(title)}">
      <div class="confirm-actions">
        <button class="menu-btn" data-answer="no" type="button">${escapeHtml(no)}</button>
        <button class="menu-btn primary" data-answer="yes" type="button">${escapeHtml(yes)}</button>
      </div>
    </div>`);
  const input = layer.querySelector(".confirm-input");
  const answer = () => { sound.blip(1046); close(); onYes(input.value.trim()); };
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  layer.querySelector('[data-answer="no"]').addEventListener("click", close);
  layer.querySelector('[data-answer="yes"]').addEventListener("click", answer);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); answer(); } });
  input.focus(); input.select();
}

const poolText = (pool) => {
  const n = {};
  for (const d of pool) n[d] = (n[d] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[0] - a[0]).map(([d, k]) => `${k}d${d}`).join(" + ");
};
// Reverence is hidden until the GM awards the first point.
export const reverenceOf = (c) => (c?.reverenceUnlocked ? c.reverence || 0 : null);

// GM-prompted checks, gifts and messages for a player.
//   getCharacter() -> this player's character; lobby: LobbyGuest (sends);
//   getRoller() -> a PhysicalDiceRoller using the page's dice overlay.
// A small choice card (Coin Flip II's "flip again?").
const ask = ({ kicker, title, text = "", color = "#4ade80", buttons }) => new Promise((resolve) => {
  const { layer, close } = openModal(`<div class="confirm-card pop-in" style="--attr:${color}" role="dialog" aria-label="${escapeHtml(title)}">
    <div class="kicker">${escapeHtml(kicker)}</div><h2>${escapeHtml(title)}</h2>${text ? `<p>${escapeHtml(text)}</p>` : ""}
    <div class="confirm-actions">${buttons.map((b, i) => `<button class="menu-btn${b.primary ? " primary" : ""}" data-i="${i}" type="button">${escapeHtml(b.label)}</button>`).join("")}</div></div>`, { onClose: () => resolve(undefined) });
  layer.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("click", () => { resolve(buttons[Number(b.dataset.i)].value); close(); }));
});
// A GM check's dice are on the screen: a fight roll waits for them (each new throw stops the one before it).
let checkTurn = null;
export const checkNow = () => (checkTurn && !checkTurn.done ? checkTurn.check : null); // the GM's check being answered
export const checkRolling = () => Boolean(checkTurn && !checkTurn.done && checkTurn.step === "rolling");
const extraUsed = new Set(); // extra dice (#76) already spent here: an older copy of the sheet can still show one
export function createPlayerPopups({ getCharacter, lobby, getRoller, inFight = () => false }) {
  // Result text after a check the GM sent with a target number (players' settings decide).
  const flashResult = (t, dc) => {
    const kind = resultKind(t, dc, fameOn(getCharacter()));
    const p = audioPrefs();
    if (kind && (inFight() ? p.resultTextFight : p.resultText)) showResultText(kind);
  };
  const $ = (id) => document.getElementById(id);

  // The GM asked for a check. Roll the 3D dice or enter physical dice;
  // confirm (or spend 2 Reverence to reroll) when a reroll is affordable.
  function openCheck(check, turn = {}) {
    const c = getCharacter();
    if (!c) { turn.done = true; return; }
    turn.step = "window";
    // The GM sends the exact dice (Mastery! makes them bigger); older GMs don't.
    const own = Array.isArray(check.pool) && check.pool.length ? check.pool : rollingDice(c, check.attr);
    // Exertion outside a fight (Jason, 2026-12-23), as in one: a d12 per point, and any spend ignores the Core penalty.
    let pool = own, exertion = 0;
    const core = () => (exertion ? Math.min(0, corePenalty(c)) : corePenalty(c)); // (never Hurt Me More's bonus)
    const skillLv = check.skill ? skillForRolls(c, check.skill) : 0;
    const bonus = (values, sevens) => checkBonus(c, values, { inFight: inFight(), sevens }); // Lucky 7's (each 7 thrown), Agent of Chaos
    const luck = (values, sevens) => checkLuck(c, check.id, values, checkTotal({ results: values, skill: skillLv, corePenalty: core(), modifier: bonus(values, sevens) }).total); // the 14 Ball
    const total = (values, sevens) => { const t = checkTotal({ results: values, skill: skillLv, corePenalty: core(), modifier: bonus(values, sevens) }).total; return t + luck(values, sevens); };
    const runTotal = (r) => total(r.values, r.sevens);
    const title = `${ATTRIBUTE_NAMES[check.attr]}${check.skill ? ` + ${check.skill}` : ""}`;
    // Keep-two is only mentioned once a pool has 3 or more dice (Jason, 2026-12-04: not until it matters)
    let many = pool.length >= 3;
    const describeRoll = () => `${check.attr} ${poolText(own)}${exertion ? ` + ${exertion}d12 Exertion` : ""}${many ? " · keep 2" : ""}${check.skill ? ` · ${check.skill} +${skillLv}${gearSkillNames(c, check.skill) ? ` (${gearSkillNames(c, check.skill)})` : ""}` : ""}${core() ? ` · Core ${core() > 0 ? "−" : "+"}${Math.abs(core())}` : ""}`;
    // Die Fusion and Dice Explosions! build the pool throw by throw.
    let describe = describeRoll();
    let run = newDiceRun(pool, pool.map(() => check.attr));
    const useExertion = (n) => {
      exertion = Math.min(Math.max(0, Number(n) || 0), getCharacter()?.exertion?.current || 0);
      pool = [...own, ...Array(exertion).fill(CONFIG.exertion.dieSides)];
      many = pool.length >= 3;
      describe = describeRoll();
      run = newDiceRun(pool, checkOwners({ attribute: check.attr, count: own.length, exertion }), { exertion });
    };
    // Spent when the result goes to the GM; the GM's computer keeps the real count.
    const paid = () => { const e = getCharacter()?.exertion; if (e && exertion) e.current = Math.max(0, (e.current || 0) - exertion); return exertion; };
    let revealed = false; // the roll reveal already showed SUCCESS!/FAILURE
    const fuses = hasAbility(c, "fusion", check.attr);
    const peek = (results) => addThrow(JSON.parse(JSON.stringify(run)), c, results);
    // Dice tricks used on this check (engine/dicetricks.js); the GM's computer counts them.
    const tricksUsed = [];
    let inverted = false;
    // The extra die (hallucination #76, engine/extradie.js): one that isn't theirs joins once their dice have settled.
    const extraDie = () => { const e = getCharacter()?.extraDie; return e?.sides && !inFight() && !extraUsed.has(e.id) && !slotTaken() ? e : null; }; // (never while another hallucination is active)
    const keepKey = `check:${check.id}`; // a reload keeps the first roll (ui/keptroll.js)
    const submit = () => {
      turn.done = true;
      forgetRoll(keepKey);
      lobby.sendCheckResult(check.id, run.values, run.throws.map((t) => t.results), null, { tricks: tricksUsed, invert: inverted, extra: Boolean(run.extra), exertion: paid(), inFight: inFight() });
      const t = inverted ? invertTotal(runTotal(run), check.dc, fameOn(c)) ?? runTotal(run) : runTotal(run);
      const verdict = verdictText(t, check.dc, check.secret, fameOn(c)) || "Sent to the GM";
      // Insight (Black Market): no result card; the roll reveal said it (Jason, 2026-12-06).
      if (check.quiet) { if (!revealed) flashResult(t, check.dc); return; }
      // (Inverted, the total is exactly double or half the Difficulty: a secret one only says how it went.)
      showNotice(inverted && check.secret ? title : `${title}: ${t}`, verdict, check.dc ? (t >= check.dc ? "#4ade80" : "#ff3fa4") : "#4ade80", c.name);
      if (!revealed) flashResult(t, check.dc);
    };
    // One throw is settled: keep it, then throw any dice that exploded.
    const take = (results, again) => {
      addThrow(run, c, results);
      if (run.pending) again(); else submit();
    };
    // Practice Roll (Ability): the first check reroll each session costs 1.
    const cost = () => rerollCost(getCharacter());
    // Kismet (Chaos Engineer): every reroll costs 1, and it isn't the Practice Roll.
    const kismet = () => ownsAbility(getCharacter(), "ce:kismet");
    const spend = () => { const n = cost(); lobby.spendReverence(n, `reroll ${title}`, usesPracticeRoll(getCharacter())); };
    const canReroll = () => (reverenceOf(getCharacter()) ?? 0) >= cost();
    const throwTitle = () => `${c.name} · ${title}${run.throws.length ? " 💥" : ""}`;
    // Settings > Dice colors (Jason, 2026-12-02: checks were still all green): each die in its Attribute's colour
    const checkColors = () => (diceColorsOn() ? colorsForRoll({ sides: run.pending.sides, sprouts: run.throws.length > 0, owners: run.pending.owners, attribute: check.attr, exertion }) : null);
    const rollForMe = () => {
      turn.step = "rolling";
      const r = getRoller();
      const sides = run.pending.sides;
      const reveal = revealOn(inFight());
      const visitor = extraDie();
      if (visitor) loadImpLaugh();
      r.rollPool({
        showValues: keptThrow(keepKey, run.throws.length, sides),
        keepDice: reveal || Boolean(visitor),
        sides, colors: checkColors(), fusion: fuses, fuseGroups: fuses ? [...run.pending.owners] : null, title: throwTitle(),
        holdFused: (results) => Boolean(addThrow(JSON.parse(JSON.stringify(run)), c, results).pending),
        table: diceColorsOn() ? tintTable(tableDice(run)) : tableDice(run),
        fusePartners: fusePartners(run, c),
        subtitle: run.throws.length ? `Dice Explosion! ${poolText(sides)} sprouted` : describe,
        onResolved: (results) => { keepThrow(keepKey, run.throws.length, results, exertion); $("diceRollTitle").textContent = reveal && !visitor ? title : `${title} ${runTotal(peek(results))}`; },
        onSettled: async (results) => {
          // The roll reveal (Jason, 2026-12-04), on the last throw (not while Dice Explosions! are still coming)
          const after = addThrow(JSON.parse(JSON.stringify(run)), c, results);
          let extra = null; // what the extra die rolled
          if (visitor && !after.pending) {
            const shown = (values, v = 0) => `${title} ${total(values, after.sevens + (v === 7 ? 1 : 0))}`;
            await new Promise((done) => { setTimeout(done, 600); }); // their own total first
            impLaugh();
            [extra] = await new Promise((done) => {
              r.rollPool({
                keepDice: true, fusion: false, sides: [visitor.sides], colors: [NULL_DIE_TINT], title: shown(after.values), subtitle: describe,
                table: diceColorsOn() ? tintTable(tableDice(after)) : tableDice(after),
                onResolved: ([v]) => { $("diceRollTitle").textContent = shown([...after.values, v], v); }, onSettled: done,
              });
            });
            addExtraDie(after, visitor.sides, extra);
          }
          // Keep this throw (and the extra die with it, once no Dice Explosions! are left to throw).
          const keep = (values = results, joined = extra) => {
            r.stop();
            if (joined == null) { take(values, rollForMe); return; }
            addThrow(run, c, values);
            if (run.pending) { rollForMe(); return; }
            addExtraDie(run, visitor.sides, joined);
            extraUsed.add(visitor.id);
            const sheet = getCharacter();
            if (sheet) sheet.extraDie = null;
            submit();
          };
          if (reveal && !after.pending) {
            const ct = checkTotal({ results: after.values, skill: skillLv, corePenalty: core(), modifier: bonus(after.values, after.sevens) }), ball = luck(after.values, after.sevens), sum = ct.total + ball;
            await playRollReveal({
              host: $("diceRollShell"), difficulty: check.dc || null, hideDifficulty: Boolean(check.secret), kept: ct.kept,
              skill: check.skill ? { name: check.skill, value: skillLv } : null,
              mods: [["Core", -core()], ["Lucky 7's", luckySevens(c, after.sevens)], ["Agent of Chaos", bonus([], 0) - eightRoll(c)], ["Magic 8 Ball", eightRoll(c)], ["14 Ball", ball]].filter(([, v]) => v),
              total: sum, kind: resultKind(sum, check.dc, fameOn(c)),
            });
            revealed = true;
          }
          // Dice tricks (engine/dicetricks.js): Weighted Dice (first throw), Probability Bend, Lucky Glitch,
          // Inverted Outcome (the final result is a critical).
          const me = getCharacter();
          const tSession = me?.bmRoom?.session ?? null;
          const tricks = checkTrickOptions(me, { first: !run.throws.length, final: !after.pending, kind: after.pending ? null : resultKind(runTotal(after), check.dc, fameOn(c)), session: tSession });
          if (!canReroll() && !tricks.length) { keep(); return; }
          const confirmRow = () => showRollConfirm({
            host: $("diceRollActions"), total: runTotal(after), label: title, reverence: reverenceOf(getCharacter()), cost: cost(), kismet: kismet(), practice: usesPracticeRoll(getCharacter()),
            onConfirm: () => keep(),
            onReroll: () => { forgetRoll(keepKey, run.throws.length); spend(); rollForMe(); }, // (the extra die comes back after a reroll)
            tricks,
            onTrick: async (id) => {
              const use = () => { markTrick(me, id, tSession); tricksUsed.push(id); };
              if (id === LUCKY_GLITCH) { use(); forgetRoll(keepKey, run.throws.length); rollForMe(); return; }
              if (id === WEIGHTED_DICE) { use(); r.stop(); take(maxFaces(run.pending.sides), rollForMe); return; }
              if (id === PROBABILITY_BEND) {
                const pick = await pickDieFace({ host: $("diceRollActions"), sides: extra == null ? run.pending.sides : [...run.pending.sides, visitor.sides], results: extra == null ? results : [...results, extra] });
                if (!pick) { confirmRow(); return; }
                use();
                if (pick.die === results.length) { keep(results, pick.face); return; }
                const bent = [...results];
                bent[pick.die] = pick.face;
                keep(bent);
                return;
              }
              if (id === INVERTED_OUTCOME) { markTrick(me, id, tSession); me.reverence = (me.reverence || 0) - INVERT_COST; inverted = true; keep(); }
            },
          });
          styleTricks();
          confirmRow();
        },
      });
    };
    // Physical dice: the player does all the math and types one number.
    const physical = () => (turn.step = "window", openManualTotal({
      key: `check:${check.id}:manual`, title: `${c.name} · ${title}`, subtitle: describe,
      // How to roll: dice, rules, modifiers and their sum (Jason, 2026-11-30).
      guide: {
        dice: `${poolText(own)} ${check.attr}${exertion ? ` + ${exertion}d12 Exertion` : ""}`,
        rules: [many ? "Keep your two highest dice." : "Add your dice together.", ...(ownsAbility(c, "ce:lucky-sevens") ? ["Lucky 7's: add +2 for each 7 you roll (a 7 that fused counts too)."] : []), ...(hasAbility(c, "explode", check.attr) ? [`Dice Explosions! (${check.attr}): ${abilityInfo(`explode:${check.attr}`).text}`, ...(ownsAbility(c, THE_ONE) ? [`The One: ${abilityInfo(THE_ONE).text}`] : [])] : []), ...(fuses ? [`Die Fusion (${check.attr}): ${abilityInfo(`fusion:${check.attr}`).text}`] : [])],
        mods: [...(check.skill ? [[check.skill, skillLv]] : []), ...(core() ? [["Core penalty", -core()]] : []), ...(bonus([], 0) - eightRoll(c) ? [["Agent of Chaos", bonus([], 0) - eightRoll(c)]] : []), ...(eightRoll(c) ? [["Magic 8 Ball", eightRoll(c)]] : [])],
        sum: skillLv - core() + bonus([], 0),
      },
      reverence: canReroll() ? reverenceOf(getCharacter()) : null, cost, onReroll: spend,
      onSubmit: (t) => {
        turn.done = true;
        lobby.sendCheckResult(check.id, null, null, t, { exertion: paid(), inFight: inFight() });
        const verdict = verdictText(t, check.dc, check.secret, fameOn(c)) || "Sent to the GM";
        if (check.quiet) { flashResult(t, check.dc); return; }
        showNotice(`${title}: ${t}`, verdict, check.dc ? (t >= check.dc ? "#4ade80" : "#ff3fa4") : "#4ade80", c.name);
        flashResult(t, check.dc);
      },
      onAuto: rollForMe,
    }));
    const physicalDice = () => {
      const sides = run.pending.sides;
      openPhysicalDice({
        key: `check:${check.id}:${run.throws.length}`, title: throwTitle(), subtitle: run.throws.length ? `Dice Explosion! Roll ${poolText(sides)}` : describe, sides, colors: checkColors(),
        preview: (results) => `${title} ${runTotal(peek(results))}`,
        describe: (results) => results.map((v, i) => `d${sides[i]} = ${v}`).join(" · "),
        reverence: canReroll() ? reverenceOf(getCharacter()) : null,
        cost,
        onReroll: spend,
        onSubmit: (results) => take(results, physical), onAuto: rollForMe,
      });
    };
    // Coin Flip (Chaos Engineer): outside a fight, flip a coin instead of rolling (three times a session; II: five).
    const session = c.bmRoom?.session ?? 0;
    const canCoin = check.dc > 0 && !inFight() && coinFlipsLeft(c, session) > 0;
    const coin = async () => {
      turn.step = "coin";
      let toss = tossCoin(c);
      await flipCoin({ ...toss, title: toss.gold ? "Coin Flip II" : "Coin Flip" });
      // Coin Flip II: tails can be flipped again for Reverence.
      const again = coinReflipCost(c);
      if (!toss.heads && ownsAbility(c, "ce:coin-flip-2") && (reverenceOf(getCharacter()) ?? 0) >= again && c.reverenceUnlocked) {
        const yes = await ask({ kicker: "Coin Flip II", title: "Tails. Flip again?", text: `Spend ${again} Reverence to flip once more.`, buttons: [{ label: "Keep tails", value: false }, { label: `Spend ${again}`, value: true, primary: true }] });
        if (yes) { lobby.spendReverence(again, "Coin Flip II"); toss = tossCoin(c); await flipCoin({ ...toss, title: "Coin Flip II" }); }
      }
      const { heads } = toss;
      const t = coinTotal(check.dc, heads);
      turn.done = true;
      useCoinFlip(getCharacter() || c, session); // counted here too: the GM's computer may be a while
      lobby.sendCheckResult(check.id, null, null, t, { coin: heads ? "heads" : "tails" });
      showNotice(`${title}: ${heads ? "Heads" : "Tails"}`, verdictText(t, check.dc, check.secret, fameOn(c)) || "Sent to the GM", heads ? "#4ade80" : "#ff3fa4", c.name);
    };
    // The page reloaded while this check's dice showed: the same roll again.
    const kept = keptRoll(keepKey);
    if (kept?.throws.length) { useExertion(kept.extra); rollForMe(); return; }
    openPrompt({
      kind: "check", key: `check:${check.id}`, urgent: false,
      // INT 18 Insight: the chances, unless the Difficulty is a secret (they'd give it away).
      forecast: ({ exertion: spend }) => (check.dc > 0 && !check.secret && insightTier(c) >= CHANCES_TIER
        ? oddsHTML(checkChances(c, { attr: check.attr, dice: own, skill: skillLv, dc: check.dc }, { exertion: spend, inFight: inFight() }), { good: "Pass", bad: "Fail", foot: "Rough chances" }) : ""),
      extraHTML: canCoin ? `<div class="vector-roll-actions"><button class="secondary" type="button" data-prompt-extra>🪙 Coin Flip (${coinFlipsLeft(c, session)} left)</button></div>` : "",
      onExtra: coin,
      kicker: check.kicker || (check.self ? "Your self-check · the GM sees the result" : "The GM asks for a check"), title, target: check.kicker ? check.text || "" : check.self ? "" : check.text || "",
      lines: [["Roll", describe], ["Difficulty", check.secret ? "secret" : check.dc ? String(check.dc) : "open roll"]],
      note: many || (!inFight() && own.length > 1 && c.exertion?.current > 0 && exertionMax(c) > 0) ? "Keep your two highest dice, add the Skill." : "Add your dice and the Skill.",
      confirmLabel: "Roll for Me", cancelLabel: null,
      // (*Not during a fight: the fight keeps the Exertion then.)
      exertion: !inFight() && exertionMax(c) > 0 ? { current: c.exertion?.current || 0, max: Math.max(exertionMax(c), c.exertion?.current || 0) } : null,
      core: !inFight() && exertionMax(c) > 0 ? coreInfo(c, "check") : null,
      onConfirm: ({ option }) => { useExertion(option); rollForMe(); },
      onPhysical: ({ option }) => { useExertion(option); physical(); },
    });
  }

  // Every GM gift (and the Party tab's Heal and Revive) has its own card and sound (ui/giftcards.js;
  // Jason, 2026-12-16), one at a time.
  // (what the Magic 8 Ball gives waits until its award has been read and closed)
  function showGift(msg) { if (document.querySelector(".eight-layer")) setTimeout(() => showGift(msg), 300); else showGmGift(msg); }

  // Inverted Outcome on another player's critical check (the GM's computer offers it; engine/dicetricks.js).
  if (lobby?.invertCheck) listenForTrickOffers({ confirmBox, showNotice, invertCheck: (id) => lobby.invertCheck(id) });

  // Checks wait in line, one at a time: for an unlock celebration, a GM notice, a fight's own window or dice on the screen.
  // One whose window was replaced before it was answered (the fight needed them) comes back afterwards.
  const line = [];
  let turn = null, ticking = false;
  const screenTaken = () => Boolean(document.querySelector(".modal-layer")) || isPromptOpen() || !($("diceRollShell")?.hidden ?? true);
  const tick = () => {
    if (turn && !turn.done) {
      const mine = String(promptKey() || "").startsWith(`check:${turn.check.id}`);
      // Its dice were cut off (the screen is gone and nothing came in): ask again.
      turn.gone = turn.step === "rolling" && ($("diceRollShell")?.hidden ?? true) ? (turn.gone || 0) + 1 : 0;
      if (turn.gone >= 5) turn.step = "window";
      if (turn.step === "window" && !mine && !screenTaken()) openCheck(turn.check, turn);
    } else if (!line.length) { turn = null; ticking = false; return; }
    else if (!screenTaken()) { turn = checkTurn = { check: line.shift() }; openCheck(turn.check, turn); }
    setTimeout(tick, 300);
  };
  return {
    onCheck: (check) => {
      line.push(check);
      if (!ticking) { ticking = true; setTimeout(tick, 400); }
    },
    onGift: showGift,
    // A Network task's result: the full-screen NEW ACHIEVEMENT / OBJECTIVE FAILED card (Jason, 2026-12-16).
    onMessage: (text, msg) => (msg?.net ? showNetResult(msg.net) : showNotice(msg?.from === "network" ? "The Network" : msg?.from === "player" ? `From ${msg.who}` : "Message from the GM", text, "#4ade80", getCharacter()?.name || "")),
  };
}
