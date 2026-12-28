// Colour-coded Attributes, applied everywhere text mentions one.
// Uses the Attribute card colours from the character sheet (originally the
// Codex prototype's colours; CHA = old Charisma pink, REA = old Luck amber).
// Text is tinted automatically as the screen updates, so anything new that
// mentions an Attribute picks up its colour without extra work.

const NORMAL = {
  STR: "#ff6673", DEX: "#45d7ff", HTH: "#6de293", WIL: "#e09aff",
  INT: "#ad86ff", PER: "#f7d85b", CHA: "#ff82bd", REA: "#f3b75c",
  NUL: "#7dd3fc", // Null: the Ghost Eyes' pale blue
};
// Read at draw time everywhere, so Colorblind Options can swap the values in place.
export const ATTRIBUTE_COLORS = { ...NORMAL };
// Settings > Dice colors: damage dice red, Exertion dice gold (also swapped by Colorblind Options).
const NORMAL_DICE = { damage: "#ff3b4e", exertion: "#ffcf42" };
export const DIE_COLORS = { ...NORMAL_DICE };

// Colorblind Options (Jason, 2026-12-21; approved on colorblind-preview.html): per device, in Settings.
// One set per kind of colorblindness (and one for all three), each picked so every Attribute and the damage
// and Exertion dice stay apart for that kind of eye (DMG = damage die, EXR = Exertion die).
export const COLORBLIND_SETS = {
  prot: {STR: "#f5a69f", DEX: "#a3c8fb", HTH: "#b8febc", WIL: "#c463c1", INT: "#c355f9", PER: "#e65e04", CHA: "#fd3b84", REA: "#f8c452", NUL: "#c5fcfe", DMG: "#f82b41", EXR: "#fef03a"},
  deut: {STR: "#db6659", DEX: "#2489cb", HTH: "#86f07c", WIL: "#d6a2fd", INT: "#e0d2f5", PER: "#e8f456", CHA: "#c86ca4", REA: "#f7f4d1", NUL: "#407dfb", DMG: "#fc799a", EXR: "#f17531"},
  trit: {STR: "#ee5e75", DEX: "#c5fcfc", HTH: "#3ae74f", WIL: "#b24ffd", INT: "#8b6cf2", PER: "#fbe006", CHA: "#fb76eb", REA: "#98b630", NUL: "#209bf9", DMG: "#fe2410", EXR: "#ae8241"},
  all: {STR: "#cd684d", DEX: "#bef3f9", HTH: "#35d99c", WIL: "#9e6ccb", INT: "#b3b9fe", PER: "#eaaa0f", CHA: "#f43e9e", REA: "#d5c168", NUL: "#017ff9", DMG: "#ec481e", EXR: "#ebfe6d"},
};
export const COLORBLIND_MODES = [["off", "Off"], ["prot", "Protanopia"], ["deut", "Deuteranopia"], ["trit", "Tritanopia"], ["all", "All types"]];
const CB_KEY = "vector.colorblind";
export function colorblindMode() {
  try { const v = localStorage.getItem(CB_KEY); return COLORBLIND_SETS[v] ? v : "off"; } catch { return "off"; }
}
function applyColorblind(mode) {
  const set = COLORBLIND_SETS[mode];
  for (const k of Object.keys(NORMAL)) ATTRIBUTE_COLORS[k] = set?.[k] || NORMAL[k];
  DIE_COLORS.damage = set?.DMG || NORMAL_DICE.damage;
  DIE_COLORS.exertion = set?.EXR || NORMAL_DICE.exertion;
  // text already tinted keeps its span: recolour it
  if (typeof document !== "undefined") document.querySelectorAll(".attr-tint").forEach((el) => { const k = el.className.match(/attr-([A-Z]{3})/)?.[1]; if (k) el.style.color = ATTRIBUTE_COLORS[k]; });
}
export function setColorblind(mode) {
  try { localStorage.setItem(CB_KEY, mode); } catch { /* storage may be blocked */ }
  applyColorblind(mode);
}
applyColorblind(colorblindMode());

// Class and Race Abilities have no Attribute: their own ball colours.
export const POOL_COLORS = { class: "#f1f5f9", race: "#c08457" };
// An Ability's ball colour (info from abilityInfo).
export const abilityColor = (info) => info?.color || POOL_COLORS[info?.pool] || ATTRIBUTE_COLORS[info?.attr] || "#ffcf42";

const FULL_NAMES = {
  Strength: "STR", Dexterity: "DEX", Health: "HTH", Willpower: "WIL",
  Intellect: "INT", Perception: "PER", Charm: "CHA", Reaction: "REA",
};

const ATTR_WORDS = [...Object.keys(ATTRIBUTE_COLORS), ...Object.keys(FULL_NAMES)].join("|");
// Damage numbers come in two kinds (Jason, 2026-12-08, damagecolors-preview.html, option A with the badge):
// multipliers ("×2") in gold, Amp ("Amp ×2", "Amp rounds ×1.25", "AMP ×2") on a magenta badge.
export const MULT_COLOR = "#ffc23d";
export const AMP_COLOR = "#ff2bd6";
const PATTERN = new RegExp(`\\b(?:${ATTR_WORDS})\\b|\\b(?:Amp|AMP)(?: rounds)? ×\\d+(?:\\.\\d+)?|×\\d+(?:\\.\\d+)?(?![\\d.])`, "g");
const ATTR_EXACT = new RegExp(`^(?:${ATTR_WORDS})$`);
// A "×N" counts as a damage multiplier only in text about damage, and never as a speed, a time, an Aim or a count.
const DAMAGE_TEXT = /damage|multiplier|critical|\bhits?\b|\bdeals?\b|backstab|\bmark\b|redline|joker|recovery|preparation|execution/i;
const NOT_AFTER = /^\s*(?:move speed|speed|s\b|sec|seconds?\b|rounds?\b|hex)/i;
const NOT_BEFORE = /(?:aim|draw)\s*$/i;

// Where tinting applies. The map, the ring, dropdowns and the (already
// coloured) attribute cards are left alone.
const ROOTS = "#actionBox, #sheetBody, .vector-modal, #historyLines, #diceRollTitle, #diceRollSubtitle, #ringCaption, #gmBar, .menu-sheet, .preview, .effects";
const SKIP = "svg, select, option, textarea, input, script, style, .attr-tint, .mult-tint, .amp-tint, .character-attribute, .dmg-mults, .dmg-amp, [data-no-tint]";

function tintTextNode(node) {
  const text = node.nodeValue;
  PATTERN.lastIndex = 0;
  if (!PATTERN.test(text)) return;
  PATTERN.lastIndex = 0;
  const damageText = DAMAGE_TEXT.test(text);
  const frag = document.createDocumentFragment();
  let last = 0;
  let changed = false;
  for (const match of text.matchAll(PATTERN)) {
    const word = match[0];
    const span = document.createElement("span");
    if (ATTR_EXACT.test(word)) {
      const key = FULL_NAMES[word] || word;
      span.className = `attr-tint attr-${key}`;
      span.style.color = ATTRIBUTE_COLORS[key];
    } else if (/^amp/i.test(word)) {
      span.className = "amp-tint";
      span.style.cssText = `display:inline-block;padding:0 5px;border-radius:5px;background:${AMP_COLOR};color:#fff;font-weight:800;line-height:1.3;box-shadow:0 0 8px rgba(255,43,214,.55)`;
    } else {
      const after = text.slice(match.index + word.length), before = text.slice(0, match.index);
      if (!damageText || NOT_AFTER.test(after) || NOT_BEFORE.test(before)) continue;
      span.className = "mult-tint";
      span.style.cssText = `color:${MULT_COLOR};font-weight:800`;
    }
    if (match.index > last) frag.append(text.slice(last, match.index));
    span.textContent = word;
    frag.append(span);
    changed = true;
    last = match.index + word.length;
  }
  if (!changed) return;
  if (last < text.length) frag.append(text.slice(last));
  node.replaceWith(frag);
}

export function tintAttributes(root) {
  if (!root || root.nodeType !== 1 || root.closest?.(SKIP)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) tintTextNode(n);
}

// Watch the page and tint new or changed text inside the allowed areas.
export function startAttributeTinting() {
  const pending = new Set();
  let scheduled = false;
  const flush = () => {
    scheduled = false;
    for (const el of pending) if (el.isConnected) tintAttributes(el);
    pending.clear();
  };
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      const el = m.type === "characterData" ? m.target.parentElement : m.target;
      if (!el) continue;
      // New elements (e.g. a roll popup appended to the page) may themselves be a tint area.
      for (const added of m.addedNodes || []) {
        if (added.nodeType !== 1) continue;
        if (added.matches?.(ROOTS) || added.closest?.(ROOTS)) pending.add(added);
        else added.querySelectorAll?.(ROOTS).forEach((r) => pending.add(r));
      }
      if (el.closest?.(SKIP)) continue;
      if (el.closest?.(ROOTS)) pending.add(el);
    }
    if (pending.size && !scheduled) { scheduled = true; queueMicrotask(flush); }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  for (const root of document.querySelectorAll(ROOTS)) tintAttributes(root);
}
