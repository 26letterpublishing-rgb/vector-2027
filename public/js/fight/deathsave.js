// Death saves on screen (Jason, 2026-12-11; the rules are in engine/deathsave.js).
// - The GM's screen: a PC goes down → "Death save / Knocked out / Instant death" (the clock waits).
// - Everyone: a countdown strip while someone is dying ("Jane: death save in 12 s"), so the party can rush in.
// - The dying fighter's own screen (their phone, or the GM's for a fighter nobody is seated in): the Willpower
//   roll when it comes due, and Game Over if they die. Nobody else sees the Game Over.
import { combat, app, guest, roller, remotePlayer, $ } from "../main.js";
import { openModal, diceLabel } from "../ui/playerui.js";
import { escapeHtml } from "../ui/history.js";
import { music } from "../ui/music.js";

const MAGENTA = "#ff5fa2";
// This screen rolls (and sees the Game Over) for the fighter.
export const dyingHere = (unitId) => (guest ? guest.seat === unitId : !remotePlayer(unitId));

// The open cards: { id, layer }. A card closed without an answer (Escape) comes back next frame.
let choiceOpen = null;
let rollOpen = null;
let throwing = null; // the unit whose death save dice are rolling

function card({ kicker, title, text, buttons }) {
  const { layer, close } = openModal(`<div class="confirm-card pop-in" style="--attr:${MAGENTA}" role="dialog" aria-label="${escapeHtml(title)}">
    <div class="kicker">${escapeHtml(kicker)}</div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(text)}</p>
    <div class="confirm-actions death-actions">${buttons.map((b, i) => `<button class="menu-btn${b.primary ? " primary" : ""}" data-i="${i}" type="button">${escapeHtml(b.label)}</button>`).join("")}</div></div>`);
  layer.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("click", () => { close(); buttons[Number(b.dataset.i)].onClick(); app.sig = ""; }));
  return { layer, close };
}

function openChoice(unit) {
  const c = unit.character;
  const pick = (choice) => () => { choiceOpen = null; combat.deathChoice(unit.id, choice); };
  const { layer } = card({
    kicker: "DOWN", title: `${c.name} is down`,
    text: `${c.name} hit 0 Core. What happens to them? (The clock waits for you.)`,
    buttons: [
      { label: "Knocked out", onClick: pick("knockout") },
      { label: "Instant death", onClick: pick("kill") },
      { label: "Death save", primary: true, onClick: pick("save") },
    ],
  });
  choiceOpen = { id: unit.id, layer };
}

// "best two" only once a roll has 3 or more dice (DECISIONS.md).
const best = (sides) => (sides.length >= 3 ? ", best two" : "");
function openRoll(unit) {
  const spec = combat.deathSaveSpec(unit.id);
  if (!spec) return;
  const c = unit.character;
  const throwDice = () => { throwing = unit.id; roller.rollPool({
    sides: spec.sides,
    title: "Death save",
    subtitle: `Willpower ${diceLabel(spec.sides)}${best(spec.sides) ? " (best two)" : ""} + Resist Death ${spec.resistDeath} × 2 · need ${spec.difficulty}`,
    onSettled: (results) => { roller.stop(); throwing = null; combat.rollDeathSave(unit.id, results); app.sig = ""; },
  }); };
  const { layer } = card({
    kicker: "DEATH SAVE", title: `${c.name}: roll to live`,
    text: `Roll Willpower (${diceLabel(spec.sides)}${best(spec.sides)}) + Resist Death ${spec.resistDeath} × 2. You need ${spec.difficulty} or more.`,
    buttons: [{ label: "Roll", primary: true, onClick: throwDice }],
  });
  rollOpen = { id: unit.id, layer };
}

function strip() {
  let el = $("deathStrip");
  if (!el) {
    el = document.createElement("div");
    el.id = "deathStrip";
    el.className = "death-strip hidden";
    document.body.appendChild(el);
  }
  return el;
}

// Every frame (main.js), after syncPrompts.
export function syncDeathSaves() {
  const s = combat.state;
  // The GM decides, one fighter at a time.
  const next = s.deathChoices?.[0];
  if (choiceOpen && (!choiceOpen.layer.isConnected || choiceOpen.id !== next)) { if (choiceOpen.layer.isConnected) choiceOpen.layer.remove(); choiceOpen = null; }
  if (!guest && next && !choiceOpen && !document.querySelector(".modal-layer")) openChoice(combat.unit(next));
  // A death save comes due on the dying fighter's own screen.
  const due = s.units.find((u) => u.deathSave?.due && dyingHere(u.id));
  if (rollOpen && (!rollOpen.layer.isConnected || rollOpen.id !== due?.id)) { if (rollOpen.layer.isConnected) rollOpen.layer.remove(); rollOpen = null; }
  if (throwing && throwing !== due?.id) throwing = null;
  if (due && !rollOpen && !throwing && !document.querySelector(".modal-layer")) openRoll(due);
  // The countdown, for everyone.
  const lines = [];
  for (const id of s.deathChoices || []) lines.push(`💀 ${combat.unit(id)?.character.name}: down, the GM is deciding`);
  for (const u of s.units) {
    if (!u.deathSave) continue;
    lines.push(u.deathSave.due ? `💀 ${u.character.name}: rolling the death save` : `💀 ${u.character.name}: death save in ${Math.ceil(Math.max(0, u.deathSave.at - s.time))} s · heal them!`);
  }
  const el = strip();
  const html = lines.map((l) => `<div>${escapeHtml(l)}</div>`).join("");
  if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
  el.classList.toggle("hidden", !lines.length);
}

// The Game Over plays only on the dying player's own screen.
export function deathEvent(event) {
  if (event.type !== "death" || !dyingHere(event.unitId)) return;
  music.end("lose", { sound: true, card: true });
}
