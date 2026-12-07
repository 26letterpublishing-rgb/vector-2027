// Read-only character sheet for the main menu (creation preview, lobby
// roster). Uses the same attribute-card look as the duel's sheet (sheet.css).
import { ATTRIBUTE_NAMES, CONFIG } from "../engine/config.js";
import { attributeRating, hpThreshold, rollingDice } from "../engine/rules.js";
import { installedCybernetics } from "../engine/cybernetics.js";
import { ATTRIBUTE_COLORS } from "./attrcolors.js";
import { escapeHtml } from "./history.js";

const PHYSICAL = ["STR", "DEX", "HTH", "WIL"];
const MENTAL = ["INT", "PER", "CHA", "REA"];

// Header naming rule: full names up to 6 visible, "Strength (STR)" at 7,
// abbreviations only at 8.
function header(key, visibleCount) {
  if (visibleCount >= 8) return key;
  if (visibleCount === 7) return `${ATTRIBUTE_NAMES[key]} (${key})`;
  return ATTRIBUTE_NAMES[key];
}

export function attributeGridHTML(c) {
  const visible = PHYSICAL.concat(MENTAL).filter((k) => c.attributes[k]?.visible);
  // Two columns: physical on the left, mental on the right, hidden ones skipped.
  const left = PHYSICAL.filter((k) => c.attributes[k]?.visible);
  const right = MENTAL.filter((k) => c.attributes[k]?.visible);
  const card = (key) => {
    // (Attribute) Mastery!: the size actually rolled (Jason, 2026-12-06).
    const dice = rollingDice(c, key).map((sides) => `<span class="character-die-choice"><svg class="character-die d${sides}" aria-hidden="true"><use href="assets/vector-dice-icons.svg#d${sides}"></use></svg><small>d${sides}</small></span>`).join("");
    return `<article class="character-attribute fade-in" style="--attribute-accent:${ATTRIBUTE_COLORS[key]}">
      <header><h3>${header(key, visible.length)}</h3><div class="character-attribute-rating"><strong>${attributeRating(c, key)}</strong><span>${key}</span></div></header>
      <div class="character-dice" aria-label="${ATTRIBUTE_NAMES[key]} dice pool">${dice}</div></article>`;
  };
  if (!visible.length) return `<div class="sheet-empty">No Attributes showing yet. Your Skills reveal them.</div>`;
  const nul = c.attributes.NUL?.visible ? `<div class="menu-attr-cols"><div>${card("NUL")}</div><div></div></div>` : "";
  return `<div class="menu-attr-cols"><div>${left.map(card).join("")}</div><div>${right.map(card).join("")}</div></div>${nul}`;
}

export function vitalsLineHTML(c) {
  const threshold = hpThreshold(c);
  const hp = threshold == null
    ? `<b>HP 20</b>`
    : `<b>${CONFIG.stabilityMarks}</b> Stability ○ · <b>${CONFIG.coreMarks}</b> Core ✕ · Threshold <b>${threshold}</b>`;
  const exertion = c.exertion?.max ? ` · Exertion <b>${c.exertion.max}</b>` : "";
  return `<div class="menu-vitals">${hp}${exertion}</div>`;
}

export function skillsHTML(c) {
  const entries = Object.entries(c.skills || {});
  if (!entries.length) return "";
  return `<div class="menu-skills">${entries.map(([name, level]) => `<span class="skill-chip">${escapeHtml(name)} <b>${level}</b></span>`).join("")}</div>`;
}

// XP, Karma, Reverence (only once the GM has awarded some) and items.
export function resourcesHTML(c) {
  const parts = [];
  if (c.xp) parts.push(`XP <b>${c.xp}</b>`);
  if (c.karma) parts.push(`Karma <b>${c.karma}</b>`);
  if (c.reverenceUnlocked) parts.push(`<span class="reverence">Reverence <b>${c.reverence || 0}</b></span>`);
  const items = (c.items || []).map((i) => `${escapeHtml(i.name)}${i.amount > 1 ? ` ×${i.amount}` : ""}`);
  if (items.length) parts.push(`Items: ${items.join(", ")}`);
  const cyber = installedCybernetics(c).map((x) => `${escapeHtml(x.name)}${x.count > 1 ? ` ×${x.count}` : ""}`);
  if (cyber.length) parts.push(`Cybernetics: ${cyber.join(", ")}`);
  return parts.length ? `<div class="menu-vitals resources">${parts.join(" · ")}</div>` : "";
}

export function sheetHTML(c) {
  return `<div class="vsheet menu-sheet">${attributeGridHTML(c)}${vitalsLineHTML(c)}${resourcesHTML(c)}${skillsHTML(c)}</div>`;
}

export function spriteHTML(sprite, size = 48, cls = "") {
  return `<span class="sprite-frame ${cls}" style="--size:${size}px;background-image:url('assets/sprites/${encodeURIComponent(sprite)}-256x64.png')" aria-hidden="true"></span>`;
}
