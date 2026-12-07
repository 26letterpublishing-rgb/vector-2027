// Colour-coded Attributes, applied everywhere text mentions one.
// Uses the Attribute card colours from the character sheet (originally the
// Codex prototype's colours; CHA = old Charisma pink, REA = old Luck amber).
// Text is tinted automatically as the screen updates, so anything new that
// mentions an Attribute picks up its colour without extra work.

export const ATTRIBUTE_COLORS = {
  STR: "#ff6673", DEX: "#45d7ff", HTH: "#6de293", WIL: "#e09aff",
  INT: "#ad86ff", PER: "#f7d85b", CHA: "#ff82bd", REA: "#f3b75c",
  NUL: "#7dd3fc", // Null: the Ghost Eyes' pale blue
};

// Class and Race Abilities have no Attribute: their own ball colours.
export const POOL_COLORS = { class: "#f1f5f9", race: "#c08457" };
// An Ability's ball colour (info from abilityInfo).
export const abilityColor = (info) => POOL_COLORS[info?.pool] || ATTRIBUTE_COLORS[info?.attr] || "#ffcf42";

const FULL_NAMES = {
  Strength: "STR", Dexterity: "DEX", Health: "HTH", Willpower: "WIL",
  Intellect: "INT", Perception: "PER", Charm: "CHA", Reaction: "REA",
};

const PATTERN = new RegExp(`\\b(${[...Object.keys(ATTRIBUTE_COLORS), ...Object.keys(FULL_NAMES)].join("|")})\\b`, "g");

// Where tinting applies. The map, the ring, dropdowns and the (already
// coloured) attribute cards are left alone.
const ROOTS = "#actionBox, #sheetBody, .vector-modal, #historyLines, #diceRollTitle, #diceRollSubtitle, #ringCaption, #gmBar, .menu-sheet, .preview, .effects";
const SKIP = "svg, select, option, textarea, input, script, style, .attr-tint, .character-attribute, [data-no-tint]";

function tintTextNode(node) {
  const text = node.nodeValue;
  PATTERN.lastIndex = 0;
  if (!PATTERN.test(text)) return;
  PATTERN.lastIndex = 0;
  const frag = document.createDocumentFragment();
  let last = 0;
  for (const match of text.matchAll(PATTERN)) {
    if (match.index > last) frag.append(text.slice(last, match.index));
    const word = match[0];
    const key = FULL_NAMES[word] || word;
    const span = document.createElement("span");
    span.className = `attr-tint attr-${key}`;
    span.style.color = ATTRIBUTE_COLORS[key];
    span.textContent = word;
    frag.append(span);
    last = match.index + word.length;
  }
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
