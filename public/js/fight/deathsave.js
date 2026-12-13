// Death saves on screen (Jason, 2026-12-11; the rules are in engine/deathsave.js).
// - The GM's screen: a PC goes down → "Death save / Knocked out / Instant death" (the clock waits).
// - Everyone: a countdown strip while someone is dying ("Jane: death save in 12 s"), so the party can rush in.
// - First Aid: the medic's own screen rolls INT + Medical, and shows SUCCESS! / FAILURE.
// - The dying fighter's own screen (their phone, or the GM's for a fighter nobody is seated in): the Willpower
//   roll when it comes due, and Game Over if they die. Nobody else sees the Game Over.
import { combat, app, guest, roller, remotePlayer, $ } from "../main.js";
import { openModal, diceLabel } from "../ui/playerui.js";
import { escapeHtml } from "../ui/history.js";
import { music } from "../ui/music.js";
import { showResultText } from "../ui/resulttext.js";
import { showRollConfirm } from "../ui/rollconfirm.js";
import { rerollCost, ownsAbility } from "../engine/abilities.js";
import { diceRun } from "../ui/dicerun.js";
import { deathSaveTotal } from "../engine/deathsave.js";

const MAGENTA = "#ff5fa2";
// This screen rolls (and sees the Game Over) for the fighter.
export const dyingHere = (unitId) => (guest ? guest.seat === unitId : !remotePlayer(unitId));

// The open cards: { id, layer }. A card closed without an answer (Escape) comes back next frame.
let choiceOpen = null;
let rollOpen = null;
let throwing = null; // the unit whose death save dice are rolling
let aidOpen = null;
let aidThrowing = null; // the medic whose First Aid dice are rolling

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
// A failed death save can be rerolled for Reverence, like any other roll (Jason, 2026-12-13): the same cost, only when
// the player can afford it. null: no reroll. spend() pays and says whether the dice can be thrown again.
export function deathReroll(unit) {
  const c = unit.character, cost = rerollCost(c, { check: true });
  if (c.team !== "pc" || !c.reverenceUnlocked || (c.reverence || 0) < cost) return null;
  const kismet = ownsAbility(c, "ce:kismet");
  return {
    cost, have: c.reverence, kismet,
    spend: () => {
      const r = combat.spendReverence(unit.id);
      // A phone's spend goes to the GM; its own count updates with the next sync
      if (guest) { c.reverence -= cost; if (cost === 1 && !kismet) c.practiceRollSpent = true; }
      return r?.ok !== false;
    },
  };
}
function openRoll(unit) {
  const spec = combat.deathSaveSpec(unit.id);
  if (!spec) return;
  const c = unit.character;
  let run = null;
  const start = () => { run = diceRun(c, "WIL", spec.sides); throwDice(); };
  const throwDice = () => { throwing = unit.id; roller.rollPool({
    sides: run.dice(), ...run.options(),
    title: "Death save",
    subtitle: run.note() || `Willpower ${diceLabel(spec.sides)}${best(spec.sides) ? " (best two)" : ""} + Resist Death ${spec.resistDeath} × 2 · need ${spec.difficulty}`,
    onSettled: (results) => {
      run.take(results);
      if (run.dice()) { throwDice(); return; } // Dice Explosions!
      const finish = () => { roller.stop(); throwing = null; combat.rollDeathSave(unit.id, run.throws()); app.sig = ""; };
      const total = deathSaveTotal(c, run.values()), again = total < spec.difficulty ? deathReroll(unit) : null;
      if (!again) { finish(); return; }
      showRollConfirm({
        host: $("diceRollActions"), total, label: "Death save", reverence: again.have, cost: again.cost, kismet: again.kismet,
        onConfirm: finish, onReroll: () => { if (again.spend()) start(); else finish(); },
      });
    },
  }); };
  const { layer } = card({
    kicker: "DEATH SAVE", title: `${c.name}: roll to live`,
    text: `Roll Willpower (${diceLabel(spec.sides)}${best(spec.sides)}) + Resist Death ${spec.resistDeath} × 2. You need ${spec.difficulty} or more.`,
    buttons: [{ label: "Roll", primary: true, onClick: start }],
  });
  rollOpen = { id: unit.id, layer };
}

function openAid(unit) {
  const spec = combat.firstAidSpec(unit.id);
  if (!spec) return;
  const who = combat.unit(spec.targetId).character.name;
  const extra = [spec.modifier ? `Stims ${spec.modifier > 0 ? "+" : "−"}${Math.abs(spec.modifier)}` : "", spec.corePenalty ? `wounds ${spec.corePenalty > 0 ? "−" : "+"}${Math.abs(spec.corePenalty)}` : ""].filter(Boolean).map((t) => `, ${t}`).join("");
  const run = diceRun(unit.character, "INT", spec.sides);
  const throwDice = () => { aidThrowing = unit.id; roller.rollPool({
    sides: run.dice(), ...run.options(),
    title: "First Aid",
    subtitle: run.note() || `INT ${diceLabel(spec.sides)}${best(spec.sides) ? " (best two)" : ""} + Medical ${spec.medical}${extra} · need ${spec.difficulty}`,
    onSettled: (results) => {
      run.take(results);
      if (run.dice()) { throwDice(); return; } // Dice Explosions!
      roller.stop(); aidThrowing = null; combat.rollFirstAid(unit.id, run.throws()); app.sig = ""; },
  }); };
  const { layer } = card({
    kicker: "FIRST AID", title: `${unit.character.name} helps ${who}`,
    text: `Roll INT (${diceLabel(spec.sides)}${best(spec.sides)}) + Medical ${spec.medical}${extra}. ${spec.difficulty} or more makes ${who}'s death save 1 easier; ${spec.difficulty * 2} or more, 2 easier. ${Math.floor(spec.difficulty / 2)} or less makes it 1 harder.`,
    buttons: [{ label: "Roll", primary: true, onClick: throwDice }],
  });
  aidOpen = { id: unit.id, layer };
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
  // First Aid: the medic rolls on their own screen.
  const medic = s.units.find((u) => u.firstAid && dyingHere(u.id) && combat.firstAidSpec(u.id));
  if (aidOpen && (!aidOpen.layer.isConnected || aidOpen.id !== medic?.id)) { if (aidOpen.layer.isConnected) aidOpen.layer.remove(); aidOpen = null; }
  if (aidThrowing && aidThrowing !== medic?.id) aidThrowing = null;
  if (medic && !aidOpen && !aidThrowing && !document.querySelector(".modal-layer")) openAid(medic);
  // A death save comes due on the dying fighter's own screen.
  const due = s.units.find((u) => u.deathSave?.due && dyingHere(u.id));
  if (rollOpen && (!rollOpen.layer.isConnected || rollOpen.id !== due?.id)) { if (rollOpen.layer.isConnected) rollOpen.layer.remove(); rollOpen = null; }
  if (throwing && throwing !== due?.id) throwing = null;
  if (due && !rollOpen && !throwing && !document.querySelector(".modal-layer")) openRoll(due);
  // The countdown, for everyone.
  const lines = [];
  for (const id of s.deathChoices || []) lines.push(`💀 ${combat.unit(id)?.character.name}: down, the GM is deciding`);
  for (const u of s.units) {
    if (u.firstAid && combat.firstAidSpec(u.id)) lines.push(`🩹 ${u.character.name}: rolling First Aid on ${combat.unit(u.firstAid.targetId).character.name}`);
    if (!u.deathSave) continue;
    lines.push(u.deathSave.due ? `💀 ${u.character.name}: rolling the death save` : `💀 ${u.character.name}: death save (${combat.deathDifficulty(u)}) in ${Math.ceil(Math.max(0, u.deathSave.at - s.time - 1e-6))} s · heal them!`);
  }
  const el = strip();
  const html = lines.map((l) => `<div>${escapeHtml(l)}</div>`).join("");
  if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
  el.classList.toggle("hidden", !lines.length);
}

// The Game Over plays only on the dying player's own screen.
export function deathEvent(event) {
  if (event.type === "first-aid" && dyingHere(event.unitId)) showResultText(event.critical === "success" ? "crit-win" : event.critical === "fail" ? "crit-lose" : event.success ? "win" : "lose");
  if (event.type !== "death" || !dyingHere(event.unitId)) return;
  music.end("lose", { sound: true, card: true });
}
