// Called Shot in the Punch, melee weapon and Fire Gun windows.
import { canCall, CALLED_RULES, EXPOSED } from "../engine/calledshot.js";
import { ARMOR_SLOTS, SLOT_NAMES } from "../engine/armor.js";
import { wornArmor } from "../engine/shop.js";
import { diceText, fmt } from "../engine/combat.js";
import { attributeRating } from "../engine/rules.js";
import { combat } from "../main.js";

// Compact (Jason, 2026-12-08: "keep the called shot interface very compact and minimal, like 'Arms OOOOO' in a dropdown
// menu"): one dropdown (Off, then each body part with the next 5 HP icons a hit there meets) and, when one is picked,
// one magenta line saying how much damage it costs.
export const calledRowHTML = () => `<div class="fire-row called-row" data-called-row hidden><span class="fire-label">Called Shot</span><select class="called-select" data-called-select aria-label="Called Shot"></select></div>
  <div class="called-warn" data-called-warn hidden></div>`;

const avg = (dice) => dice.reduce((sum, s) => sum + (s + 1) / 2, 0);
const attrMult = (c, attr) => { const r = attributeRating(c, attr); return 1 + 0.1 * r * (r - 1); };

// The next 5 marks a hit on this part meets: its intact armor, Natural Square Armor if any, then Stability and Core.
// (Jason: "just show the next 5 hp icons that are targeted", "don't bother listing thresholds", "instead of saying
// 'exposed' show 5 circles".)
const PREVIEW_MARKS = 5;
const MARK = { shell: "□", shield: "△", S: "○", C: "✕" };
function nextMarks(T, worn, slot) {
  const types = [...(worn[slot] || []), ...(worn.skin || [])].filter((p) => !p.broken).map((p) => p.shape);
  for (let i = 0; i < (T.hp?.stability || 0) && types.length < PREVIEW_MARKS; i++) types.push("S");
  for (let i = 0; i < (T.hp?.core || 0) && types.length < PREVIEW_MARKS; i++) types.push("C");
  return types.slice(0, PREVIEW_MARKS).map((t) => MARK[t]).join("");
}
// The part a choice aims at: the slot, or the exposed area when it has no intact armor.
const aimOf = (worn, slot) => ((worn[slot] || []).some((p) => !p.broken) ? slot : EXPOSED);

// Redraw. o = { character, kind ("punch" | "slash" | "fire"), target (unit), dice, attr (the damage Attribute),
// extra (other multipliers on a normal hit, e.g. a strike), critMult, multi }. pick.called is what the engine gets
// (a slot or "exposed"); pick.calledPart is the body part picked. Both clear when a Called Shot isn't possible.
export function updateCalled(node, pick, o) {
  const row = node.querySelector("[data-called-row]");
  const warn = node.querySelector("[data-called-warn]");
  if (!row || !warn) return;
  const T = o.target?.character;
  const open = Boolean(canCall(o.character, o.kind) && T && !combat.inMech(o.target) && !o.multi);
  const worn = open ? wornArmor(T) || {} : {};
  if (!open || !ARMOR_SLOTS.includes(pick.calledPart)) pick.calledPart = null;
  pick.called = pick.calledPart ? aimOf(worn, pick.calledPart) : null;
  row.hidden = !open;
  if (!open) { warn.hidden = true; return; }
  row.querySelector("[data-called-select]").innerHTML = `<option value="">Off</option>`
    + ARMOR_SLOTS.map((slot) => `<option value="${slot}" ${pick.calledPart === slot ? "selected" : ""}>${SLOT_NAMES[slot]} ${nextMarks(T, worn, slot)}</option>`).join("");
  warn.hidden = !pick.called;
  if (!pick.called) return;
  const dice = o.dice || [];
  const crit = (o.critMult || 2) * attrMult(o.character, o.attr) * (o.extra || 1);
  const plain = avg(dice);
  const cut = plain * crit > 0 ? Math.round((1 - 1 / crit) * 100) : 0;
  warn.innerHTML = `⚠ Damage <b>−${cut}%</b>: ${diceText(dice)} × 1, no multipliers · critical only · Prep ×${CALLED_RULES.prepFactor}`;
}

export function bindCalled(node, pick, onChange) {
  node.querySelector("[data-called-select]")?.addEventListener("change", (e) => {
    pick.calledPart = e.target.value || null; // updateCalled works out pick.called from it
    onChange();
  });
}
