// "Level Up Endless" (Jason, 2026-11-28): a playtest in Explore Features'
// Display Animations tab. A random fresh character goes through Milestone
// after Milestone, so you can watch how their Ability lottery grows. It never
// touches the fight or any saved character.
//   - Milestone: the real MILESTONE COMPLETE! cards. Take an Ability or the XP.
//   - XP is spent at once on random upgrades (Attributes and Skills, real
//     prices), so the character keeps growing.
//   - ×10: ten Milestones in a row, each choosing at random (no cards).
// The lottery is shown here in full (players never see it; a later Ability
// will show it as a gumball machine).
import { ATTRIBUTES, ALL_SKILLS, ATTRIBUTE_NAMES } from "../engine/config.js";
import { RACES, CLASSES, STARTING_SKILLS, createCharacter } from "../engine/creation.js";
import { attributeOptions, skillOption, buy } from "../engine/advancement.js";
import { attributeRating, skillLevel } from "../engine/rules.js";
import { lottery, drawAbilities, abilityInfo } from "../engine/abilities.js";
import { ATTRIBUTE_COLORS } from "./attrcolors.js";
import { abilityIcon } from "./abilityicons.js";
import { escapeHtml } from "./history.js";

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const NAMES = ["Rook", "Vesper", "Kit", "Juno", "Ash", "Moss", "Pike", "Wren", "Sable", "Onyx", "Lark", "Quill"];

export function newEndless() {
  const skills = [];
  while (skills.length < STARTING_SKILLS) {
    const s = pick(ALL_SKILLS);
    if (!skills.includes(s)) skills.push(s);
  }
  const c = createCharacter({ id: "endless", name: pick(NAMES), race: pick(RACES), className: pick(CLASSES), skills });
  return { c, n: 0, log: [`Fresh ${c.race} ${c.className}: ${skills.join(", ")}.`] };
}

// Spend all the XP on random affordable upgrades.
export function spendXp(state) {
  const c = state.c;
  const bought = [];
  for (let guard = 0; guard < 200; guard += 1) {
    const options = [
      ...ATTRIBUTES.flatMap((k) => attributeOptions(c, k)),
      ...ALL_SKILLS.map((s) => skillOption(c, s)),
    ].filter((o) => o.cost <= (c.xp || 0));
    if (!options.length) break;
    const r = buy(c, pick(options));
    if (!r.ok) break;
    bought.push(r.text + (r.revealed ? ` (${r.revealed} revealed)` : ""));
  }
  return bought;
}

// One Milestone's reward. pickId: an Ability id or "xp".
export function takeReward(state, n, pickId) {
  const c = state.c;
  if (pickId === "xp") {
    c.xp = (c.xp || 0) + n;
    const bought = spendXp(state);
    state.log.unshift(`Milestone ${n}: +${n} XP${bought.length ? ` → ${bought.join(", ")}` : " (saved)"}`);
  } else {
    const info = abilityInfo(pickId);
    (c.abilities ||= []).push({ id: info.id, name: info.name, milestone: n });
    state.log.unshift(`Milestone ${n}: took ${info.name}`);
  }
  state.log = state.log.slice(0, 40);
}

// ×10: each Milestone picks at random between the drawn Abilities and the XP.
export function fastForward(state, times = 10) {
  for (let i = 0; i < times; i += 1) {
    const n = ++state.n;
    const options = drawAbilities(state.c);
    takeReward(state, n, pick([...options, "xp"]));
  }
}

export function endlessHTML(state, abilitiesHTML) {
  if (!state) {
    return `<div class="endless"><p class="fine">A random fresh character levels up Milestone after Milestone, so you can watch their Ability lottery grow. Nothing here touches the fight.</p>
      <button type="button" class="chip-btn go" data-endless="start">🏆 Level Up Endless</button></div>`;
  }
  const c = state.c;
  const pool = lottery(c).sort((a, b) => b.balls - a.balls);
  const total = pool.reduce((s, e) => s + e.balls, 0);
  const attrs = ATTRIBUTES.filter((k) => c.attributes[k].visible)
    .map((k) => `<span class="endless-attr" style="--a:${ATTRIBUTE_COLORS[k]}" title="${ATTRIBUTE_NAMES[k]}">${k} <b>${attributeRating(c, k)}</b></span>`).join("");
  const skills = Object.keys(c.skills || {}).filter((s) => skillLevel(c, s) > 0).sort()
    .map((s) => `${escapeHtml(s)} ${skillLevel(c, s)}`).join(" · ");
  const rows = pool.map((e) => {
    const a = abilityInfo(e.id);
    const color = ATTRIBUTE_COLORS[a.attr] || "#ffcf42";
    return `<div class="endless-ball" style="--ab:${color}"><span class="endless-ball-icon">${abilityIcon(a.kind)}</span><span class="endless-ball-name">${escapeHtml(a.name)}</span>
      <span class="endless-ball-bar"><i style="width:${((e.balls / total) * 100).toFixed(1)}%"></i></span><span class="endless-ball-n">${e.balls} ball${e.balls === 1 ? "" : "s"} · ${((e.balls / total) * 100).toFixed(0)}%</span></div>`;
  }).join("");
  return `<div class="endless">
    <div class="endless-head"><b>${escapeHtml(c.name)}</b> <small>${escapeHtml(c.race)} · ${escapeHtml(c.className)} · Milestone ${state.n} · ${c.xp || 0} XP left</small></div>
    <div class="endless-attrs">${attrs}</div>
    <small class="fine">${skills}</small>
    <div class="endless-btns">
      <button type="button" class="chip-btn go" data-endless="milestone">🏆 Milestone ${state.n + 1}</button>
      <button type="button" class="chip-btn" data-endless="ten">×10 (random picks)</button>
      <button type="button" class="chip-btn" data-endless="start">New character</button>
      <button type="button" class="chip-btn" data-endless="stop">Close</button>
    </div>
    <div class="equip-head">The lottery now <small>${pool.length} Abilit${pool.length === 1 ? "y" : "ies"} · ${total} balls · players never see this</small></div>
    ${pool.length ? `<div class="endless-pool">${rows}</div>` : `<small class="fine">Empty: no Attribute or Skill is high enough yet. Take the XP to grow.</small>`}
    ${abilitiesHTML(c)}
    <div class="equip-head">History</div>
    <div class="endless-log">${state.log.map((l) => `<div>${escapeHtml(l)}</div>`).join("")}</div>
  </div>`;
}
