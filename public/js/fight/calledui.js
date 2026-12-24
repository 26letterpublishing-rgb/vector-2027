// Called Shot in the Punch, melee weapon and Fire Gun windows.
import { sixOver } from "../engine/sixball.js";
import { canCall, CALLED_RULES, EXPOSED } from "../engine/calledshot.js";
import { ARMOR_SLOTS, SLOT_NAMES } from "../engine/armor.js";
import { wornArmor } from "../engine/shop.js";
import { diceText, fmt } from "../engine/combat.js";
import { damageAttrMult } from "../engine/rules.js";
import { combat } from "../main.js";
import { markIconSVG } from "../ui/rings.js";

// Compact (Jason, 2026-12-08: "keep the called shot interface very compact and minimal, like 'Arms OOOOO' in a dropdown
// menu"): one dropdown (Off, then each body part with the next 5 HP icons a hit there meets) and, when one is picked,
// one magenta line saying how much damage it costs.
export const calledRowHTML = () => `<div class="fire-row called-row" data-called-row hidden><span class="fire-label">Called Shot</span><div class="cs-dd" data-called-dd></div></div>
  <div class="called-warn" data-called-warn hidden></div>`;

const avg = (dice) => dice.reduce((sum, s) => sum + (s + 1) / 2, 0);
// The GM's NPC multiplier counts too (rules.js); "fire" is a gun, "slash" a melee weapon.
const attrMult = (c, attr, kind) => damageAttrMult(c, attr, { kind: kind === "fire" ? "gun" : kind === "slash" ? "melee" : kind });

// The next 5 marks a hit on this part meets: its intact armor, Natural Square Armor if any, then Stability and Core.
// (Jason: "just show the next 5 hp icons that are targeted", "don't bother listing thresholds", "instead of saying
// 'exposed' show 5 circles".)
const PREVIEW_MARKS = 5;
// Jason's picture (2026-12-08): the game's own coloured icons, "like this but in a dropdown menu".
function nextMarks(T, worn, slot) {
  const types = [...(worn[slot] || []), ...(worn.skin || []), ...(worn.six || []), ...(worn.extra || [])].filter((p) => !p.broken).map((p) => (p.shape === "stability" ? "S" : p.shape));
  const own = worn.six ? sixOver(T) : null; // the 6 Ball stands on one of these
  for (let i = own === "S" ? 1 : 0; i < (T.hp?.stability || 0) && types.length < PREVIEW_MARKS; i++) types.push("S");
  for (let i = own === "C" ? 1 : 0; i < (T.hp?.core || 0) && types.length < PREVIEW_MARKS; i++) types.push("C");
  return types.slice(0, PREVIEW_MARKS).map((t) => markIconSVG(t, false, 15)).join("");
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
  // A small dropdown of our own (a plain <select> can't show the icons): the choice, then the list while open.
  const line = (part) => part ? `<span class="cs-part">${SLOT_NAMES[part]}</span><span class="cs-marks">${nextMarks(T, worn, part)}</span>` : `<span class="cs-part">Off</span>`;
  row.querySelector("[data-called-dd]").innerHTML = `<button type="button" class="cs-dd-btn" data-cs-toggle aria-expanded="${pick.csOpen ? "true" : "false"}">${line(pick.calledPart)}<i>▾</i></button>`
    + (pick.csOpen ? `<div class="cs-dd-list" role="listbox">${[null, ...ARMOR_SLOTS].map((part) => `<button type="button" class="cs-dd-item ${(pick.calledPart || null) === part ? "on" : ""}" data-cs-part="${part || ""}" role="option">${line(part)}</button>`).join("")}</div>` : "");
  warn.hidden = !pick.called;
  if (!pick.called) return;
  const dice = o.dice || [];
  const crit = (o.critMult || 2) * attrMult(o.character, o.attr, o.kind) * (o.extra || 1);
  const plain = avg(dice);
  const cut = plain * crit > 0 ? Math.round((1 - 1 / crit) * 100) : 0;
  warn.innerHTML = `⚠ Damage <b>−${cut}%</b>: ${diceText(dice)} × 1, no multipliers · critical only · Prep ×${CALLED_RULES.prepFactor}`;
}

export function bindCalled(node, pick, onChange) {
  node.querySelector("[data-called-dd]")?.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-cs-toggle")) pick.csOpen = !pick.csOpen;
    else if (b.dataset.csPart !== undefined) { pick.calledPart = b.dataset.csPart || null; pick.csOpen = false; } // updateCalled works out pick.called
    onChange();
  });
}
