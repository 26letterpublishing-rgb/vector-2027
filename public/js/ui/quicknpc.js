// Quick NPC card (Jason, 2026-12-06; approved preview: npcadd-preview.html).
// One card, used in two places: the GM's Encounter tab (before a fight) and the
// fight's "+ Fighter" menu (mid-fight: then tap a hex for each one).
// It opens filled in: a random name, color and icon, and a Level and Skills
// from the room's Milestones. Each has a 🎲; any can be typed or picked by hand.
// "Also save to the NPC list" keeps it for later; off (the default*), it's a one-off.
import { TOP_RATING } from "../engine/dice.js";
import { SPRITES } from "./sprites.js";
import { spriteHTML } from "./sheetview.js";
import { escapeHtml } from "./history.js";
import { NPC_SWATCHES, npcLevelFor, npcSkillFor, randomNpcName, randomNpcColor, buildNpc, quickNpcTemplate, NPC_SKILL_SUGGESTED } from "../engine/npcs.js";
import { actionTiming, decisionFillSeconds, hpThreshold } from "../engine/rules.js";
import { QUICK_WEAPONS, QUICK_CHEST } from "../engine/npcgear.js";
import { catalogItem } from "../engine/shop.js";
import { WEAPONS } from "../engine/config.js";

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// ctx: { milestones, usedNames: [], usedColors: [], where: "enc" | "fight" }
export function newQuickCard(ctx) {
  return {
    name: randomNpcName(ctx.usedNames), color: randomNpcColor(ctx.usedColors), sprite: pick(SPRITES),
    level: npcLevelFor(ctx.milestones), skill: npcSkillFor(ctx.milestones), levelSet: false, count: 1, save: false, icons: false, gun: "", chest: "",
  };
}

function statsLine(k) {
  const c = buildNpc({ id: "quick", name: k.name || "NPC", sprite: k.sprite, color: k.color, rating: k.level, skill: k.skill }, "quick");
  const counts = {};
  for (const d of c.attributes.STR.dice) counts[d] = (counts[d] || 0) + 1;
  const dice = Object.entries(counts).sort((a, b) => b[0] - a[0]).map(([d, n]) => `${n}d${d}`).join(" + ");
  return `Every Attribute ${dice} · Decides in ${decisionFillSeconds(c).toFixed(1)} s · Punch ${actionTiming(c, "punch").total.toFixed(1)} s · Threshold ${hpThreshold(c) ?? "—"}`;
}

// Weapon and Chest armor (Jason, 2026-12-28; approved preview: ../03 Other Resources/Quick NPC Gear Preview.html).
const GUN_NOTE = { "combat-rifle": "3-round burst", "shortstop-bullpup": "sniper rifle", "combat-shotgun": "weaker farther away" };
const diceText = (dice) => [...new Set(dice)].map((d) => `${dice.filter((x) => x === d).length}d${d}`).join(" + ");
function gunNote(id) {
  const w = WEAPONS[catalogItem(id)?.weapon];
  if (!w) return "";
  return [`${diceText(w.damageDice)} damage`, `${w.toHit < 0 ? "−" : "+"}${Math.abs(w.toHit)} To-Hit`, w.kind === "melee" ? "melee" : id === "combat-shotgun" ? null : `range ${w.range}`, GUN_NOTE[id]].filter(Boolean).join(" · ");
}
const chestNote = (id) => (catalogItem(id)?.armor || []).map((p) => `<i class="${p.shape}">${p.shape === "shell" ? "□" : "△"}${p.threshold}</i>`).join(" ");
const gearHTML = (k) => {
  const menu = (key, label, none, ids) => `<label><span>${label}</span><select data-qc="${key}"><option value="">${none}</option>${ids.map((id) => `<option value="${id}" ${k[key] === id ? "selected" : ""}>${escapeHtml(catalogItem(id).name)}</option>`).join("")}</select></label>`;
  return `<div class="qn-gear">${menu("gun", "Weapon", "None", QUICK_WEAPONS)}<small>${gunNote(k.gun)}</small>${menu("chest", "Chest armor", "None", QUICK_CHEST)}<small>${chestNote(k.chest)}</small></div>`;
};

export function quickCardHTML(k, ctx) {
  const taken = new Set(ctx.usedColors.map((c) => String(c || "").toLowerCase()));
  const dflt = npcLevelFor(ctx.milestones);
  const ms = ctx.milestones || 0;
  const levelNote = k.levelSet ? `<a data-qc="level-reset" href="#">Back to the Milestone level (${dflt})</a>` : `From ${ms} Milestone${ms === 1 ? "" : "s"}`;
  return `<div class="qn-card" style="--c:${k.color}">
    <div class="qn-who">
      <button type="button" class="qn-face" data-qc="icons" title="Change icon">${spriteHTML(k.sprite, 52)}</button>
      <div class="qn-name"><input data-qc="name" maxlength="32" value="${escapeHtml(k.name)}" aria-label="NPC name"><button type="button" class="qn-dice" data-qc="roll-name" title="New random name">🎲</button></div>
      <button type="button" class="qn-dice" data-qc="roll-all" title="Reroll name, color and icon">🔀</button>
    </div>
    <div class="qn-two"><div class="qn-grid">
      <span>Level</span>
      <div><span class="qn-step"><button type="button" data-qc="level" data-d="-1" aria-label="Lower Level">−</button><b>${k.level}</b><button type="button" data-qc="level" data-d="1" aria-label="Higher Level">+</button></span> <span class="qn-hint">${levelNote}</span></div>
      <span>Skills</span>
      <div><span class="qn-step"><button type="button" data-qc="skill" data-d="-1" aria-label="Lower Skills">−</button><b>${k.skill}</b><button type="button" data-qc="skill" data-d="1" aria-label="Higher Skills">+</button></span> <span class="qn-hint">${NPC_SKILL_SUGGESTED} or less suggested</span></div>
      <span>Color</span>
      <div class="qn-sw">${NPC_SWATCHES.map((c) => `<button type="button" class="${c === k.color ? "on" : ""}${taken.has(c) && c !== k.color ? " taken" : ""}" data-qc="color" data-v="${c}" style="--c:${c}" title="${taken.has(c) ? "Already in this fight" : c}" aria-label="Color ${c}"></button>`).join("")}<button type="button" class="qn-dice" data-qc="roll-color" title="New random color">🎲</button></div>
      <span>Icon</span>
      <div><button type="button" class="qn-btn" data-qc="icons">${k.icons ? "Hide icons" : "Pick an icon"}</button> <button type="button" class="qn-dice" data-qc="roll-icon" title="New random icon">🎲</button></div>
      <span>How many</span>
      <div><span class="qn-step"><button type="button" data-qc="count" data-d="-1" aria-label="One fewer">−</button><b>${k.count}</b><button type="button" data-qc="count" data-d="1" aria-label="One more">+</button></span> <span class="qn-hint">${k.count > 1 ? `${escapeHtml(k.name)} 1 … ${k.count}` : ""}</span></div>
    </div>${gearHTML(k)}</div>
    ${k.icons ? `<div class="qn-icons">${SPRITES.map((s) => `<button type="button" class="${s === k.sprite ? "on" : ""}" data-qc="sprite" data-v="${s}" title="${s.replaceAll("-", " ")}">${spriteHTML(s, 38)}</button>`).join("")}</div>` : ""}
    <div class="qn-stats">${escapeHtml(statsLine(k))}</div>
    <div class="qn-actions">
      <label><input type="checkbox" data-qc="ally" ${k.ally ? "checked" : ""}> Ally</label>
      <label><input type="checkbox" data-qc="save" ${k.save ? "checked" : ""}> Also save to the NPC list</label>
      <button type="button" class="qn-btn" data-qc="cancel">Cancel</button>
      <button type="button" class="qn-btn go" data-qc="add">${ctx.where === "fight" ? "Place on the map" : "Add to this fight"}</button>
    </div>
  </div>`;
}

// Draws the card into host and handles it. onAdd(template, count, save); onCancel().
export function mountQuickCard(host, k, ctx, { onAdd, onCancel }) {
  const draw = () => {
    const focused = document.activeElement?.dataset?.qc === "name" && host.contains(document.activeElement);
    host.innerHTML = quickCardHTML(k, ctx);
    if (focused) { const i = host.querySelector('[data-qc="name"]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  };
  host.oninput = (ev) => { if (ev.target.dataset.qc === "name") k.name = ev.target.value; };
  host.onchange = (ev) => {
    if (ev.target.dataset.qc === "save") k.save = ev.target.checked;
    if (ev.target.dataset.qc === "ally") k.ally = ev.target.checked; // fights on the players' side
    if (["gun", "chest"].includes(ev.target.dataset.qc)) { k[ev.target.dataset.qc] = ev.target.value; draw(); }
    if (ev.target.dataset.qc === "name") draw(); // the stats line and "Name 1 … n"
  };
  host.onclick = (ev) => {
    const el = ev.target.closest("[data-qc]");
    if (!el || el.tagName === "INPUT" || el.tagName === "SELECT") return;
    ev.preventDefault();
    const c = el.dataset.qc;
    if (c === "roll-name") k.name = randomNpcName(ctx.usedNames);
    else if (c === "roll-color") k.color = randomNpcColor(ctx.usedColors);
    else if (c === "roll-icon") k.sprite = pick(SPRITES);
    else if (c === "roll-all") Object.assign(k, { name: randomNpcName(ctx.usedNames), color: randomNpcColor(ctx.usedColors), sprite: pick(SPRITES) });
    else if (c === "color") k.color = el.dataset.v;
    else if (c === "sprite") { k.sprite = el.dataset.v; k.icons = false; }
    else if (c === "icons") k.icons = !k.icons;
    else if (c === "level") { k.level = Math.max(1, Math.min(TOP_RATING, k.level + Number(el.dataset.d))); k.levelSet = k.level !== npcLevelFor(ctx.milestones); }
    else if (c === "level-reset") { k.level = npcLevelFor(ctx.milestones); k.levelSet = false; }
    else if (c === "skill") k.skill = Math.max(0, k.skill + Number(el.dataset.d));
    else if (c === "count") k.count = Math.max(1, Math.min(12, k.count + Number(el.dataset.d)));
    else if (c === "cancel") return onCancel();
    else if (c === "add") {
      if (!k.name.trim()) k.name = randomNpcName(ctx.usedNames);
      return onAdd(quickNpcTemplate(k), k.count, k.save);
    }
    draw();
  };
  draw();
}
