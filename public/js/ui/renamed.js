// Hallucination #33 (Jason, 2026-12-28): every Attribute goes by a similar word for 4 minutes, everywhere on this phone.
// Always whole words, never short ones ("Dont abbreviate the attribute alt names"). Approved preview: "03 Other
// Resources/Renamed Attributes Preview 2.html" (Charm became Charisma after it). It works on what is on the screen: the
// Attribute cards, the words ui/attrcolors.js has colored (.attr-tint), and "Null", which has no color of its own.
export const RENAMED = { STR: "Might", DEX: "Agility", HTH: "Constitution", WIL: "Resolve", INT: "Wits", PER: "Senses", CHA: "Charisma", REA: "Reflexes", NUL: "Void" };
export const RENAMED_MS = 4 * 60000;

const NULL_WORD = /\bNull\b/g;
// Returns { apply, undo }. apply() can run any number of times (a redraw brings the real names back).
export function renamer(root = document) {
  const changed = new Map(); // element or text node -> [what it said, what it says now]
  const put = (n, text) => {
    if (n.textContent === text) return;
    changed.set(n, [n.textContent, text]);
    n.textContent = text;
  };
  return {
    apply() {
      for (const n of changed.keys()) if (!n.isConnected) changed.delete(n);
      root.querySelectorAll(".character-attribute").forEach((card) => {
        const short = card.querySelector(".character-attribute-rating span"), h = card.querySelector("h3");
        const key = short?.textContent;
        if (!h || !RENAMED[key]) return; // (done already: the short name is blank)
        put(h, RENAMED[key]); put(short, "");
      });
      root.querySelectorAll(".attr-tint").forEach((el) => {
        const key = el.className.match(/\battr-([A-Z]{3})\b/)?.[1];
        if (RENAMED[key]) put(el, RENAMED[key]);
      });
      root.querySelectorAll("#sheetBody, .vector-modal").forEach((box) => {
        const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
        const found = [];
        while (walk.nextNode()) if (walk.currentNode.nodeValue.includes("Null") && !walk.currentNode.parentElement?.closest("script, style, textarea")) found.push(walk.currentNode);
        found.forEach((n) => put(n, n.nodeValue.replace(NULL_WORD, RENAMED.NUL)));
      });
    },
    // (Only what still says what was put there: anything the app has written since is right.)
    undo() {
      for (const [n, [was, now]] of changed) if (n.isConnected && n.textContent === now) n.textContent = was;
      changed.clear();
    },
  };
}
