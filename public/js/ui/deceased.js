// Ghost Eyes hallucination: the Deceased ID (Jason, 2026-12-08). "the next time the player goes to the Network tab,
// their icon is replaced by this, and their name is replaced with DECEASED. Their age number will show "RIP (current
// date in game)" Their Aliases will change to DEAD. After they change tabs it will go back to normal." The skull picture
// is Jason's (Art Handoff 3/network-id-skull.png). Nothing real changes: this only rewrites what's on the screen.
export const DECEASED_PICTURE = "assets/hallucinations/network-id-skull.png";

// The in-game date without the weekday: "Sun, Jan 1, 2082" → "Jan 1, 2082".
export const ripDate = (gameDateText) => String(gameDateText || "").replace(/^[A-Za-z]{3},\s*/, "").trim();

// A fresh copy of an element with new text, so the ID's glitch effect (which remembers the old text) can't bring the
// real name back while it shows.
function swapText(el, text) {
  if (!el) return;
  const fresh = el.cloneNode(false);
  fresh.removeAttribute("data-glitch");
  fresh.textContent = text;
  el.replaceWith(fresh);
}

// Rewrites the Network ID card inside root. Returns false if there's no card there.
export function deceasedPatch(root, date) {
  const card = root?.querySelector(".np-card");
  if (!card) return false;
  const sil = card.querySelector(".np-sil");
  if (sil) sil.innerHTML = `<img class="portrait" src="${DECEASED_PICTURE}" alt="" draggable="false">`;
  swapText(card.querySelector(".np-name"), "DECEASED");
  for (const field of card.querySelectorAll(".np-field")) {
    const label = field.querySelector("span")?.textContent.trim();
    if (label === "Aliases") swapText(field.querySelector("b"), "DEAD");
    else if (label === "Age") swapText(field.querySelector("b"), date ? `RIP ${date}` : "RIP");
  }
  return true;
}
