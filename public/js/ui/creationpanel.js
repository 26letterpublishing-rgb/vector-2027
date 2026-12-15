// The Race and Class panels in character creation (Jason, 2026-12-07; approved from creation-preview.html):
// picking one unfolds a panel with its picture, lore and mechanics, in its own colour.
// Pictures: assets/creation/<race|class>-<slug>.jpg (or .png), 1200 × 900 (4:3). Missing → the placeholder.
import { RACE_TEXT, RACE_ABILITY } from "../engine/creation.js";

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
// Jason (2026-12-07): describe each Race's starting Ability in general terms, no extra details ("mental attributes
// are slightly cheaper, and you are slightly more vulnerable to damage"); Classes with Abilities describe the theme of
// those Abilities without specifics. The exact rules stay on the sheet (RACE_ABILITY, the Ability cards).
export const RACE_PANEL_TEXT = {
  Human: "You start with a little extra experience.",
  "Nordic Flaxen": "You are much harder to hurt than most.",
  "Draco Prime": "You can change how you look whenever you like.",
  Grey: "Mental Attributes are slightly cheaper, and you are slightly more vulnerable to damage.",
};
// What the Class gives at the start, then (if it has Abilities) their theme.
export const CLASS_MECHANICS = {
  "Drone Shepherd": ["You start with <b>1 Drone</b>. It flies with you in fights.", "Your Abilities grow your flock and teach your drones new tricks: scouting, carrying, distracting and fighting."],
  Ghostwalker: ["You start with <b>Ghost Eyes</b> installed. They reveal <b>Null</b>, an Attribute nobody else can see."],
  "Signal Hunter": ["Your Abilities read people, follow what they leave behind and see a move coming before it's made."],
  "Cyborg Ninja": ["Choose <b>3 Cybernetics</b> to start with.", "Your Abilities come from the machine in you: hidden tricks, sharper senses and a body built to take punishment."],
  "Chaos Engineer": ["Your Abilities bend luck and confuse anyone, or anything, trying to predict you."],
  "Black Courier": ["Your Abilities open doors at Cart Mart and the Black Market, and get things (and you) across the city unseen."],
};

// *Each one's colour (red stays for game-wide pauses).
export const PANEL_COLORS = {
  Human: "#f3b75c", "Nordic Flaxen": "#f5e6a8", "Draco Prime": "#2dd4bf", Grey: "#a5b4cb",
  "Drone Shepherd": "#a3e635", Ghostwalker: "#7dd3fc", "Signal Hunter": "#f7d85b",
  "Cyborg Ninja": "#c084fc", "Chaos Engineer": "#ff3fa4", "Black Courier": "#fb923c",
};

const PERSON = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="20" r="11" fill="#4ade80"/><path d="M10 62c0-14 10-24 22-24s22 10 22 24z" fill="#4ade80"/></svg>`;
// The picture matches the character's Sex (Jason, 2026-12-08: "it would kick ass if it based them off your characters
// gender/lack thereof"): <kind>-<name>-male.jpg, -female.jpg or -other.jpg (or -ambiguous.jpg), else <kind>-<name>.jpg (.png).
const SEX_FILE = { Male: ["male"], Female: ["female"], Other: ["other", "ambiguous"] };
function picture(kind, name, sex, race) {
  const base = `assets/creation/${kind}-${slug(name)}`;
  // Jason (2026-12-14): a Grey sees the Grey Class pictures; every other Race sees the human ones.
  const grey = kind === "class" && race === "Grey" ? [`assets/creation/grey/class-${slug(name)}.jpg`] : [];
  const tries = [...grey, ...(SEX_FILE[sex] || []).map((v) => `${base}-${v}.jpg`), `${base}.jpg`, `${base}.png`];
  // The real picture covers the placeholder when it loads; until then (or if none exists) the placeholder shows.
  return `<div class="lp-img"><div class="lp-ph">${PERSON}<b>${esc(name.toUpperCase())}</b><small>PICTURE · 1200 × 900</small></div>
    <img src="${tries[0]}" alt="" data-next="${tries.slice(1).join("|")}" onerror="const n=this.dataset.next.split('|').filter(Boolean);if(n.length){this.dataset.next=n.slice(1).join('|');this.src=n[0]}else this.remove()" style="position:relative"></div>`;
}

export function creationPanelHTML(kind, name, { sex = null, race = null } = {}) {
  if (!name) return "";
  const lore = kind === "race" ? RACE_TEXT[name] : CLASS_LORE[name];
  let mech;
  if (kind === "race") {
    const a = RACE_ABILITY[name];
    mech = a ? `<p><b>${esc(a.name)}</b>: ${esc(RACE_PANEL_TEXT[name] || a.text)}</p>` : "";
  } else {
    mech = `<ul>${(CLASS_MECHANICS[name] || []).map((l) => `<li>${l}</li>`).join("")}</ul>`;
  }
  return `<div class="lp-card" style="--ac:${PANEL_COLORS[name] || "#4ade80"}"><span class="lp-corner tl"></span><span class="lp-corner tr"></span><span class="lp-corner bl"></span><span class="lp-corner br"></span>
    <div class="lp-strip"><i></i>NETWORK FILE · ${kind === "race" ? "RACE" : "CLASS"}</div>${picture(kind, name, sex, race)}<div class="lp-body">
      <h2 class="lp-title">${esc(name.toUpperCase())}</h2>
      <div class="lp-section"><h3>LORE</h3><p data-type-key="panel-lore">${esc(lore)}</p></div>
      <div class="lp-section"><h3>MECHANICS</h3><div class="lp-mech">${mech}</div></div>
    </div></div>`;
}
