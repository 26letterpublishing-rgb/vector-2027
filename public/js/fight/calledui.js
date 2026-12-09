// Called Shot in the Punch, melee weapon and Fire Gun windows (Jason, 2026-12-08: "make sure that when the player
// chooses Called Shot they see that their damage gets a huge nerf"). A row of targets (Off, each armored slot,
// Exposed area) and, while one is picked, a magenta warning: the damage before and after, the critical it needs,
// and the doubled Preparation.
import { calledTargets, canCall, CALLED_RULES, EXPOSED } from "../engine/calledshot.js";
import { ARMOR_SLOTS, SLOT_NAMES } from "../engine/armor.js";
import { markIconSVG } from "../ui/rings.js";
import { wornArmor } from "../engine/shop.js";
import { diceText, fmt } from "../engine/combat.js";
import { attributeRating } from "../engine/rules.js";
import { escapeHtml } from "../ui/history.js";
import { combat } from "../main.js";

export const calledRowHTML = () => `<div class="fire-row called-row" data-called-row hidden><span class="fire-label">Called Shot<small>aim at one armor piece, or a gap in their armor</small></span><div class="fire-seg called-seg" data-called></div></div>
  <div class="called-map" data-called-map hidden></div>
  <div class="called-warn" data-called-warn hidden></div>`;

const avg = (dice) => dice.reduce((sum, s) => sum + (s + 1) / 2, 0);
const attrMult = (c, attr) => { const r = attributeRating(c, attr); return 1 + 0.1 * r * (r - 1); };

// Redraw the row and the warning. o = { character, kind ("punch" | "slash" | "fire"), target (unit), dice,
// attr (the damage Attribute), extra (other multipliers on a normal hit, e.g. a strike), critMult, multi }.
// Clears pick.called when a Called Shot isn't possible here.
export function updateCalled(node, pick, o) {
  const row = node.querySelector("[data-called-row]");
  const warn = node.querySelector("[data-called-warn]");
  if (!row || !warn) return;
  const T = o.target?.character;
  const open = canCall(o.character, o.kind) && T && !combat.inMech(o.target) && !o.multi;
  const spots = open ? calledTargets(T) : [];
  if (!open || !spots.some((s) => s.slot === pick.called)) pick.called = null;
  row.hidden = !open;
  const map = node.querySelector("[data-called-map]");
  if (map) { map.hidden = !open; if (open) map.innerHTML = armorMapHTML(T, pick.called); }
  if (!open) { warn.hidden = true; return; }
  // The body parts below are the choices; this row only turns it off.
  row.querySelector("[data-called]").innerHTML = `<button type="button" data-cs="" class="${pick.called ? "" : "on"}">Off</button>`;
  warn.hidden = !pick.called;
  if (!pick.called) return;
  const dice = o.dice || [];
  const mult = attrMult(o.character, o.attr) * (o.extra || 1);
  const crit = (o.critMult || 2) * mult;
  const plain = avg(dice);
  const normalCrit = plain * crit;
  const cut = normalCrit > 0 ? Math.round((1 - plain / normalCrit) * 100) : 0;
  const where = pick.called === EXPOSED
    ? "It slips past their armor: all of it goes to the body."
    : `It hits only their ${spots.find((s) => s.slot === pick.called)?.name} armor. Anything left goes to the body.`;
  warn.innerHTML = `<div class="called-head">⚠ HUGE DAMAGE CUT${cut > 0 ? ` <b>−${cut}%</b>` : ""}</div>
    <div class="called-compare"><span>Critical hit<b>${diceText(dice)} × ${fmt(crit, 1)}<small>about ${Math.round(normalCrit)}</small></b></span><i>→</i><span class="called-now">Called Shot<b>${diceText(dice)} × 1<small>about ${Math.round(plain)}</small></b></span></div>
    <ul>
      <li><b>No multipliers at all:</b> no ${escapeHtml(o.attr)}, no critical ×${fmt(o.critMult || 2, 1)}, no phase or Amp bonus. Just the dice.</li>
      <li><b>Only a critical hits:</b> your To-Hit must be at least double their Dodge, or it misses.</li>
      <li><b>Preparation ×${CALLED_RULES.prepFactor}.</b> ${where}</li>
    </ul>`;
}

// What each body part wears (Jason, 2026-12-08: "when the players choose a body part just show the next 5 hp icons that
// are targeted" ... "don't bother listing thresholds. i want it basic" ... "instead of saying 'exposed' show 5 circles").
// Each part: the first 5 marks a hit there would meet: its intact armor (□ Shell, △ Shield), Natural Square Armor if
// any, then the body's Stability ○ and Core ✕. Tap a part to aim there.
const PREVIEW_MARKS = 5;
function nextMarks(T, worn, slot) {
  const types = [...(worn[slot] || []), ...(worn.skin || [])].filter((p) => !p.broken).map((p) => p.shape);
  for (let i = 0; i < (T.hp?.stability || 0) && types.length < PREVIEW_MARKS; i++) types.push("S");
  for (let i = 0; i < (T.hp?.core || 0) && types.length < PREVIEW_MARKS; i++) types.push("C");
  return types.slice(0, PREVIEW_MARKS);
}
function armorMapHTML(T, picked) {
  const worn = wornArmor(T) || {};
  const rows = ARMOR_SLOTS.map((slot) => {
    const aim = (worn[slot] || []).some((p) => !p.broken) ? slot : EXPOSED;
    const on = picked && picked === aim;
    return `<button type="button" class="cm-row ${on ? "on" : ""}" data-cs="${aim}"><span class="cm-slot">${SLOT_NAMES[slot]}</span><span class="cm-pts">${nextMarks(T, worn, slot).map((t) => markIconSVG(t, false, 16)).join("")}</span></button>`;
  }).join("");
  return `<div class="cm-head">Aim at <small>what a hit there meets first</small></div>${rows}`;
}

// Clicks on the row: pick a spot (or Off), then redraw through onChange.
export function bindCalled(node, pick, onChange) {
  for (const el of [node.querySelector("[data-called-row]"), node.querySelector("[data-called-map]")]) el?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cs]");
    if (!b || b.disabled) return;
    pick.called = b.dataset.cs || null;
    onChange();
  });
}
