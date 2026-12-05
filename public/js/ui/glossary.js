// Tap-to-read terms in character creation (Jason, 2026-12-04): "Karma" (and "Ghost Eyes") are underlined
// wherever they're mentioned; tapping the word opens its note right under that line, tapping again closes it.
// Inside something tappable (an answer, a Class) the word isn't underlined: the note shows once it's chosen.
import { LORE } from "../engine/backstory.js";
import { escapeHtml } from "./history.js";

export const TERMS = [
  { id: "karma", re: /\bKarma\b/, note: LORE.karma },
  { id: "ghostEyes", re: /\bGhost Eyes\b/, note: LORE.ghostEyes },
];
const ANY = new RegExp(TERMS.map((t) => t.re.source).join("|"), "g");
const HAS = new RegExp(TERMS.map((t) => t.re.source).join("|"));
// Not inside things you tap or type in, and not inside the term's own note (other notes do get it:
// the labor lease note mentions Karma, for one)
const SKIP = "button, a, label, input, select, option, textarea, .choice, .skill-pick, .term-note, [data-no-term], svg, canvas";
const ownNote = (node, term) => node.parentElement?.closest(".bs-lore")?.textContent.trim() === term.note;

export function markTerms(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (HAS.test(n.nodeValue) && !n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const frag = document.createDocumentFragment();
    let last = 0;
    const text = node.nodeValue;
    for (const m of text.matchAll(ANY)) {
      const term = TERMS.find((t) => t.re.test(m[0]));
      if (ownNote(node, term)) continue;
      if (m.index > last) frag.append(text.slice(last, m.index));
      const word = document.createElement("span");
      word.className = "term-word";
      word.dataset.term = term.id;
      word.setAttribute("role", "button");
      word.setAttribute("tabindex", "0");
      word.textContent = m[0];
      frag.append(word);
      last = m.index + m[0].length;
    }
    if (last < text.length) frag.append(text.slice(last));
    node.replaceWith(frag);
  }
}

// The note for a chosen thing that mentions a term (e.g. the Ghostwalker Class), or "".
export function termNotesFor(text) {
  return TERMS.filter((t) => t.re.test(text || "")).map((t) => `<p class="bs-lore term-note" data-no-type>${escapeHtml(t.note)}</p>`).join("");
}

function toggle(word) {
  const term = TERMS.find((t) => t.id === word.dataset.term);
  if (!term) return;
  const block = word.closest("p, li, .bs-label, .bs-intro, .fine, h1, h2, .bs-story, div") || word.parentElement;
  const next = block.nextElementSibling;
  if (next?.classList.contains("term-note") && next.dataset.term === term.id) { next.remove(); return; }
  const note = document.createElement("p");
  note.className = "bs-lore term-note";
  note.dataset.term = term.id;
  note.textContent = term.note;
  block.after(note);
}

let bound = false;
export function bindTerms() {
  if (bound || typeof document === "undefined") return;
  bound = true;
  document.addEventListener("click", (e) => {
    const word = e.target.closest?.(".term-word");
    if (word) { e.preventDefault(); toggle(word); }
  });
  document.addEventListener("keydown", (e) => {
    const word = e.target.closest?.(".term-word");
    if (word && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggle(word); }
  });
}
