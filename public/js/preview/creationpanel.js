// Preview (Jason, 2026-12-07): "For character creation, when races and classes are selected, a new window will expand
// showing the lore, mechanics, and an image. I don't have the images yet. Use placeholders for now."
// Standalone: creation-preview.html. Approved; the panel itself lives in ui/creationpanel.js (used by menu.js).
// Pictures: assets/creation/<race|class>-<slug>.jpg (or .png), 1200 × 900 (4:3). Missing → the placeholder.
import { PLAYABLE_RACES, CLASSES } from "../engine/creation.js";
import { creationPanelHTML as panel, PANEL_COLORS } from "../ui/creationpanel.js";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const state = { step: "race", race: null, className: null };
const root = document.getElementById("step");

function render() {
  const race = state.step === "race";
  const list = race ? PLAYABLE_RACES : CLASSES;
  const chosen = race ? state.race : state.className;
  root.innerHTML = `<div style="display:grid;gap:12px">
    <p class="term-line" style="max-width:none">${race ? "Choose a Race" : "Choose a Class"}</p>
    <div class="choice-grid">${list.map((n) => `<button type="button" class="choice ${chosen === n ? "on" : ""}" style="--ac:${PANEL_COLORS[n]}" data-pick="${esc(n)}">${esc(n)}</button>`).join("")}</div>
    <div class="lore-panel" data-panel><div class="lp-inner">${panel(state.step, chosen)}</div></div>
  </div>`;
  const p = root.querySelector("[data-panel]");
  if (chosen) requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add("open")));
  root.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => {
    if (race) state.race = b.dataset.pick; else state.className = b.dataset.pick;
    // Close, swap, then open again so a new pick unfolds fresh.
    const was = p.classList.contains("open");
    p.classList.remove("open");
    setTimeout(render, was ? 220 : 0);
  }));
}
document.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => {
  state.step = b.dataset.step;
  document.querySelectorAll("[data-step]").forEach((x) => x.classList.toggle("on", x === b));
  render();
}));
render();
