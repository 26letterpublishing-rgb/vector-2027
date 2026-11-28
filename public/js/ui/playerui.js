// Player popups shared by the main menu and the fight screen (the player's
// home): a modal layer, the NEW ATTRIBUTE UNLOCKED / "UP!" cards, GM-prompted
// checks (3D or physical dice, Reverence reroll), gifts and GM messages.
// Styles: css/celebrate.css.
import { ATTRIBUTE_NAMES } from "../engine/config.js";
import { attributeCardData } from "../engine/attributeinfo.js";
import { checkTotal } from "../engine/dice.js";
import { attributeDice, skillLevel, corePenalty } from "../engine/rules.js";
import { ATTRIBUTE_COLORS } from "./attrcolors.js";
import { spinDice } from "./die3d.js";
import { sound } from "./sound.js";
import { escapeHtml } from "./history.js";
import { openPrompt, openPhysicalDice } from "./rollprompt.js";
import { showRollConfirm, REROLL_COST } from "./rollconfirm.js";

export function openModal(html, { onClose } = {}) {
  const layer = document.createElement("div");
  layer.className = "modal-layer";
  layer.innerHTML = html;
  document.body.appendChild(layer);
  const close = () => {
    if (!layer.isConnected) return;
    layer.classList.add("closing");
    document.removeEventListener("keydown", onKey);
    setTimeout(() => { layer.remove(); onClose?.(); }, 180);
  };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  return { layer, close };
}

export const diceLabel = (pool) => {
  const counts = {};
  for (const d of pool) counts[d] = (counts[d] || 0) + 1;
  return Object.entries(counts).sort((a, b) => b[0] - a[0]).map(([d, n]) => `${n}D${d}`).join(" + ");
};

// Every unlock popup is kept for the inbox's "Tutorial Notifications"
// (the doc: tutorials never delete).
function saveTutorial(data) {
  try {
    const list = JSON.parse(localStorage.getItem("vector.tutorials") || "[]");
    if (!list.some((t) => t.key === data.key)) {
      list.push({ key: data.key, title: `${data.name} (${data.key})`, tagline: data.tagline, text: data.text, at: new Date().toISOString() });
      localStorage.setItem("vector.tutorials", JSON.stringify(list));
    }
  } catch { /* storage may be blocked */ }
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
    </div>`, { onClose: () => { spinner?.stop(); onDone(); } });
  spinner = spinDice(layer.querySelector(".die-stage"), data.dice, color);
  layer.querySelector("[data-ok]").addEventListener("click", close);
  layer.querySelector("[data-ok]").focus({ preventScroll: true });
  if (unlocked) sound.unlockFanfare(); else sound.raiseChime();
  if (unlocked) saveTutorial(data);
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
export function confirmBox({ kicker = "", title, text = "", yes = "Yes", no = "Not now", color = "#4ade80", onYes }) {
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in" style="--attr:${color}" role="dialog" aria-label="${escapeHtml(title)}">
      <div class="kicker">${escapeHtml(kicker)}</div>
      <h2>${escapeHtml(title)}</h2>
      ${text ? `<p>${escapeHtml(text)}</p>` : ""}
      <div class="confirm-actions">
        <button class="menu-btn" data-answer="no" type="button">${escapeHtml(no)}</button>
        <button class="menu-btn primary" data-answer="yes" type="button">${escapeHtml(yes)}</button>
      </div>
    </div>`);
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  layer.querySelector('[data-answer="no"]').addEventListener("click", close);
  const button = layer.querySelector('[data-answer="yes"]');
  button.addEventListener("click", () => { sound.blip(1046); close(); onYes(); });
  button.focus();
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
export function createPlayerPopups({ getCharacter, lobby, getRoller }) {
  const $ = (id) => document.getElementById(id);

  // The GM asked for a check. Roll the 3D dice or enter physical dice;
  // confirm (or spend 2 Reverence to reroll) when a reroll is affordable.
  function openCheck(check) {
    const c = getCharacter();
    if (!c) return;
    const pool = attributeDice(c, check.attr);
    const skillLv = check.skill ? skillLevel(c, check.skill) : 0;
    const total = (results) => checkTotal({ results, skill: skillLv, corePenalty: corePenalty(c) }).total;
    const title = `${ATTRIBUTE_NAMES[check.attr]}${check.skill ? ` + ${check.skill}` : ""}`;
    const describe = `${check.attr} ${poolText(pool)} · keep 2${check.skill ? ` · ${check.skill} +${skillLv}` : ""}${corePenalty(c) ? ` · Core −${corePenalty(c)}` : ""}`;
    const submit = (results) => {
      lobby.sendCheckResult(check.id, results);
      const t = total(results);
      const verdict = check.dc ? (t >= check.dc ? `Success (needed ${check.dc})` : `Failed (needed ${check.dc})`) : "Sent to the GM";
      showNotice(`${title}: ${t}`, verdict, check.dc ? (t >= check.dc ? "#4ade80" : "#ff3fa4") : "#4ade80", c.name);
    };
    const canReroll = () => (reverenceOf(getCharacter()) ?? 0) >= REROLL_COST;
    const rollForMe = () => {
      const r = getRoller();
      r.rollPool({
        sides: pool, fusion: false, title: `${c.name} · ${title}`, subtitle: describe,
        onResolved: (results) => { $("diceRollTitle").textContent = `${title} ${total(results)}`; },
        onSettled: (results) => {
          if (!canReroll()) { r.stop(); submit(results); return; }
          showRollConfirm({
            host: $("diceRollActions"), total: total(results), label: title, reverence: reverenceOf(getCharacter()),
            onConfirm: () => { r.stop(); submit(results); },
            onReroll: () => { lobby.spendReverence(REROLL_COST, `reroll ${title}`); rollForMe(); },
          });
        },
      });
    };
    const physical = () => openPhysicalDice({
      key: `check:${check.id}`, title: `${c.name} · ${title}`, subtitle: describe, sides: pool,
      preview: (results) => `${title} ${total(results)}`,
      describe: (results) => results.map((v, i) => `d${pool[i]} = ${v}`).join(" · "),
      reverence: canReroll() ? reverenceOf(getCharacter()) : null,
      onReroll: () => lobby.spendReverence(REROLL_COST, `reroll ${title}`),
      onSubmit: submit, onAuto: rollForMe,
    });
    openPrompt({
      kind: "check", key: `check:${check.id}`, urgent: false,
      kicker: "The GM asks for a check", title, target: check.text || "",
      lines: [["Roll", describe], ["Difficulty", check.dc ? String(check.dc) : "open roll"]],
      note: "Keep your two highest dice, add the Skill.",
      confirmLabel: "Roll for Me", cancelLabel: null,
      onConfirm: rollForMe, onPhysical: physical,
    });
  }

  function showGift({ kind, amount, text }) {
    const what = kind === "XP" ? `+${amount} XP` : kind === "Karma" ? `+${amount} Karma` : kind === "Reverence" ? `+${amount} Reverence` : `${text || kind}${amount > 1 ? ` ×${amount}` : ""}`;
    const extra = kind === "Reverence" ? "Spend 2 Reverence to reroll any of your rolls."
      : kind === "XP" ? "Spend XP on the Attributes tab of your character sheet." : kind === "Item" || kind === "Award" ? kind : "";
    sound.raiseChime();
    showNotice(`The GM gave you ${what}`, extra || text || "", "#ffcf42", getCharacter()?.name || "");
  }

  return {
    // Let any unlock celebration or GM notice be dismissed first.
    onCheck: (check) => {
      const tryOpen = () => (document.querySelector(".modal-layer") ? setTimeout(tryOpen, 300) : openCheck(check));
      setTimeout(tryOpen, 400);
    },
    onGift: showGift,
    onMessage: (text) => showNotice("Message from the GM", text, "#4ade80", getCharacter()?.name || ""),
  };
}
