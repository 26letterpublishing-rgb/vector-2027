// Preview (Jason, 2026-12-07): "For character creation, when races and classes are selected, a new window will expand
// showing the lore, mechanics, and an image. I don't have the images yet. Use placeholders for now."
// Standalone: creation-preview.html. Once approved, the panel moves into menu.js's Race and Class steps.
// Pictures: assets/creation/<race|class>-<slug>.jpg (or .png), 1200 × 900 (4:3). Missing → the placeholder.
import { RACE_TEXT, RACE_ABILITY, PLAYABLE_RACES, CLASSES } from "../engine/creation.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// *Class lore: my drafts from the Class themes (CLASS_TEXT, the Races and Classes handoff, DECISIONS.md).
export const CLASS_LORE = {
  "Drone Shepherd": "Somewhere above every street, a Drone Shepherd's flock is listening. Shepherds build, mend and fly small drones that map the city, carry what needs carrying and keep watch while their owner stays out of sight. Most people never look up.",
  Ghostwalker: "Ghostwalkers see the world through Ghost Eyes: grey irises with a pale blue glow. The eyes perceive reality in a way reality doesn't quite notice, so cameras and Networks lose track of the one wearing them. Ghostwalkers leave no trace behind. Some say the eyes show them things that aren't there.",
  "Signal Hunter": "Signal Hunters watch people, places and the Network, and connect what they find. A receipt, a camera angle, a nervous glance: every trace points somewhere. They don't need luck. They need a minute and a good look.",
  "Cyborg Ninja": "Part machine, all blade. Cyborg Ninjas traded flesh for rare, black-market Cybernetics and turned them into speed, steel and strikes nobody sees coming. People wonder how they got the permits. Nobody asks twice.",
  "Chaos Engineer": "In a world run on prediction, the Chaos Engineer is the bad input. They flip coins, take the long way home and buy forty rubber ducks, and the Network's forecasts come apart around them. Luck isn't an accident for them. It's a tool.",
  "Black Courier": "Black Couriers move what must cross the city out of public view. They know the back alleys, the dead drops, which guard looks away and who owes whom. Cart Mart knows their name, and so does the Black Market.",
};
// What the Class gives at the start (only what's true now).
const CLASS_AWARD = "Its own Abilities join the ones you may be offered after an award.";
export const CLASS_MECHANICS = {
  "Drone Shepherd": ["You start with <b>1 Drone</b>. It flies with you in fights.", CLASS_AWARD],
  Ghostwalker: ["You start with <b>Ghost Eyes</b> installed. They reveal <b>Null</b>, an Attribute nobody else can see.", CLASS_AWARD],
  "Signal Hunter": ["Watching, tracking and reading people.", CLASS_AWARD],
  "Cyborg Ninja": ["Choose <b>3 Cybernetics</b> to start with.", CLASS_AWARD],
  "Chaos Engineer": ["Luck, odds and doing what nobody expects.", CLASS_AWARD],
  "Black Courier": ["Cart Mart, the Black Market and getting things across the city.", CLASS_AWARD],
};

// *Each one's colour (red stays for game-wide pauses).
export const PANEL_COLORS = {
  Human: "#f3b75c", "Nordic Flaxen": "#f5e6a8", "Draco Prime": "#2dd4bf", Grey: "#a5b4cb",
  "Drone Shepherd": "#a3e635", Ghostwalker: "#7dd3fc", "Signal Hunter": "#f7d85b",
  "Cyborg Ninja": "#c084fc", "Chaos Engineer": "#ff3fa4", "Black Courier": "#fb923c",
};

const PERSON = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="20" r="11" fill="#4ade80"/><path d="M10 62c0-14 10-24 22-24s22 10 22 24z" fill="#4ade80"/></svg>`;
function picture(kind, name) {
  const base = `assets/creation/${kind}-${slug(name)}`;
  // The real picture covers the placeholder when it loads; until then (or if it's missing) the placeholder shows.
  return `<div class="lp-img"><div class="lp-ph">${PERSON}<b>${esc(name.toUpperCase())}</b><small>PICTURE · 1200 × 900</small></div>
    <img src="${base}.jpg" alt="" onerror="if(!this.dataset.png){this.dataset.png=1;this.src='${base}.png'}else{this.remove()}" style="position:relative"></div>`;
}

function panel(kind, name) {
  if (!name) return "";
  const lore = kind === "race" ? RACE_TEXT[name] : CLASS_LORE[name];
  let mech;
  if (kind === "race") {
    const a = RACE_ABILITY[name];
    mech = a ? `<p><b>${esc(a.name)}</b> (starting Ability): ${esc(a.text)}</p>` : "";
  } else {
    mech = `<ul>${(CLASS_MECHANICS[name] || []).map((l) => `<li>${l}</li>`).join("")}</ul>`;
  }
  return `<div class="lp-card" style="--ac:${PANEL_COLORS[name] || "#4ade80"}"><span class="lp-corner tl"></span><span class="lp-corner tr"></span><span class="lp-corner bl"></span><span class="lp-corner br"></span>
    <div class="lp-strip"><i></i>NETWORK FILE · ${kind === "race" ? "RACE" : "CLASS"}</div>${picture(kind, name)}<div class="lp-body">
      <h2 class="lp-title">${esc(name.toUpperCase())}</h2>
      <div class="lp-section"><h3>LORE</h3><p>${esc(lore)}</p></div>
      <div class="lp-section"><h3>MECHANICS</h3><div class="lp-mech">${mech}</div></div>
    </div></div>`;
}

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
