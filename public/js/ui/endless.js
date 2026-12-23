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
import { PLAYABLE_RACES, CLASSES, STARTING_SKILLS, createCharacter } from "../engine/creation.js";
import { NINJA_CLASS, randomNinjaPicks } from "../engine/cybernetics.js";
import { addBigDice, attributeOptions, skillOption, buy } from "../engine/advancement.js";
import { attributeRating, skillLevel } from "../engine/rules.js";
import { lottery, drawWithLocks, applyMilestoneMarks, abilityInfo, TIER_WORD, wellRoundedXp, milestoneXp } from "../engine/abilities.js";
import { ATTRIBUTE_COLORS, POOL_COLORS, abilityColor } from "./attrcolors.js";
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
  const className = pick(CLASSES);
  const c = createCharacter({ id: "endless", name: pick(NAMES), race: pick(PLAYABLE_RACES), className, skills, ...(className === NINJA_CLASS ? { cybernetics: randomNinjaPicks() } : {}) });
  delete c.holdLocked; // Hold waits for a Milestone only in a campaign
  // Placeholder Class and Race pools (Jason, 2026-11-30), switchable here.
  c.testPools = true;
  // Like a focused player: two Attributes the character already shows.
  const shown = ATTRIBUTES.filter((k) => c.attributes[k].visible).sort(() => Math.random() - 0.5);
  const focus = shown.slice(0, 2);
  return { c, n: 0, focus, spent: { attr: 0, skill: 0 }, log: [`Fresh ${c.race} ${c.className}: ${skills.join(", ")}. Focus: ${focus.join(" and ")}.`] };
}

// Spend all the XP like a focused player (Jason: "focus around 75% of XP on
// attributes"): about 75% of all XP spent goes to Attributes, mostly the two
// focus Attributes; the rest to Skills, mostly in those Attributes' families.
// Anything else only when nothing focused is affordable.
export const ATTRIBUTE_SHARE = 0.75;
export function spendXp(state) {
  const c = state.c;
  state.spent ||= { attr: 0, skill: 0 };
  const focus = state.focus || [];
  const bought = [];
  const affordable = (list) => list.filter((o) => !o.blocked && o.cost <= (c.xp || 0));
  for (let guard = 0; guard < 200; guard += 1) {
    // Drop `from` (the die size on a die upgrade): buy() reads `from` as the Rating seen, and would refuse it.
    const attrs = affordable(ATTRIBUTES.flatMap((k) => attributeOptions(c, k))).map(({ from, ...o }) => o);
    const skills = affordable(ALL_SKILLS.map((s) => skillOption(c, s)));
    if (!attrs.length && !skills.length) break;
    const total = state.spent.attr + state.spent.skill;
    const wantAttr = state.spent.attr <= ATTRIBUTE_SHARE * total;
    const focused = (list, isAttr) => {
      const mine = list.filter((o) => (isAttr ? focus.includes(o.attr) : focus.includes(o.priceAttr)));
      return mine.length && Math.random() < 0.85 ? mine : list;
    };
    let choice;
    if (wantAttr && attrs.length) choice = pick(focused(attrs, true));
    else if (skills.length) choice = pick(focused(skills, false));
    else choice = pick(focused(attrs, true));
    const r = buy(c, choice);
    if (!r.ok) break;
    if (choice.type === "skill") state.spent.skill += r.cost; else state.spent.attr += r.cost;
    bought.push(r.text + (r.revealed ? ` (${r.revealed} revealed)` : ""));
  }
  return bought;
}

// One Milestone's reward. pickId: an Ability id or "xp".
// With Lock-On, options + locks (slot indices) set the locks for next time.
export function takeReward(state, n, pickId, { options, locks, bans } = {}) {
  const c = state.c;
  const bonusXp = wellRoundedXp(c, n, options || [], bans || []); // Well Rounded Master
  c.milestonesSeen = n; // Guard Up's balls go down Milestone by Milestone
  if (options) applyMilestoneMarks(c, options, pickId, { locks, bans });
  if (pickId === "xp") {
    c.xp = (c.xp || 0) + milestoneXp(n); addBigDice(c);
    const bought = spendXp(state);
    state.log.unshift(`Milestone ${n}: +${milestoneXp(n)} XP${bought.length ? ` → ${bought.join(", ")}` : " (saved)"}`);
  } else {
    const info = abilityInfo(pickId);
    (c.abilities ||= []).push({ id: info.id, name: info.name, milestone: n });
    if (bonusXp) {
      c.xp = (c.xp || 0) + milestoneXp(n); addBigDice(c);
      const bought = spendXp(state);
      state.log.unshift(`Milestone ${n}: took ${info.name} and +${milestoneXp(n)} XP${bought.length ? ` → ${bought.join(", ")}` : " (saved)"}`);
    } else state.log.unshift(`Milestone ${n}: took ${info.name}`);
  }
  state.log = state.log.slice(0, 40);
}

// ×10: each Milestone picks at random between the drawn Abilities and the XP.
export function fastForward(state, times = 10) {
  for (let i = 0; i < times; i += 1) {
    const n = ++state.n;
    state.c.milestonesSeen = n - 1;
    // Locks stay put until their Ability is taken.
    const { options, locked } = drawWithLocks(state.c);
    const xpOpen = !wellRoundedXp(state.c, n, options);
    takeReward(state, n, pick(xpOpen ? [...options, "xp"] : options), { options, locks: locked });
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
  // Class / Race / everything else, by balls.
  const ballsIn = (which) => pool.filter((e) => (abilityInfo(e.id).pool === which) === true).reduce((s, e) => s + e.balls, 0);
  const cls = ballsIn("class");
  const race = ballsIn("race");
  const split = [["Class", cls, POOL_COLORS.class], ["Race", race, POOL_COLORS.race], ["Other", total - cls - race, "#ffcf42"]];
  const rows = pool.map((e) => {
    const a = abilityInfo(e.id);
    const color = abilityColor(a);
    return `<div class="endless-ball" style="--ab:${color}"><span class="endless-ball-icon">${abilityIcon(a.kind, { color, rainbow: !a.attr })}</span><span class="endless-ball-name">${escapeHtml(a.name)}${a.tier && !a.name.endsWith(TIER_WORD[a.tier]) ? ` <small>· ${TIER_WORD[a.tier]}</small>` : ""}</span>
      <span class="endless-ball-bar"><i style="width:${((e.balls / total) * 100).toFixed(1)}%"></i></span><span class="endless-ball-n">${e.balls} ball${e.balls === 1 ? "" : "s"} · ${((e.balls / total) * 100).toFixed(0)}%</span></div>`;
  }).join("");
  return `<div class="endless">
    <div class="endless-head"><b>${escapeHtml(c.name)}</b> <small>${escapeHtml(c.race)} · ${escapeHtml(c.className)} · Milestone ${state.n} · ${c.xp || 0} XP left</small></div>
    <small class="fine">XP focus: ${(state.focus || []).join(" and ") || "none"} · spent ${state.spent?.attr || 0} XP on Attributes, ${state.spent?.skill || 0} on Skills${state.spent && state.spent.attr + state.spent.skill ? ` (${Math.round((100 * state.spent.attr) / (state.spent.attr + state.spent.skill))}% Attributes)` : ""}</small>
    <div class="endless-attrs">${attrs}</div>
    <small class="fine">${skills}</small>
    <div class="endless-btns">
      <button type="button" class="chip-btn go" data-endless="milestone">🏆 Milestone ${state.n + 1}</button>
      <button type="button" class="chip-btn" data-endless="ten">×10 (random picks)</button>
      <button type="button" class="chip-btn" data-endless="start">New character</button>
      <button type="button" class="chip-btn" data-endless="pools" aria-pressed="${c.testPools !== false}">Placeholder Class: ${c.testPools !== false ? "On" : "Off"}</button>
      <button type="button" class="chip-btn" data-endless="stop">Close</button>
    </div>
    <div class="equip-head">The lottery now <small>${pool.length} Abilit${pool.length === 1 ? "y" : "ies"} · ${total} balls · players never see this</small></div>
    ${total ? `<div class="endless-split">${split.map(([label, n, color]) => `<span style="--ab:${color}"><i></i>${label} <b>${Math.round((100 * n) / total)}%</b> <small>${n} ball${n === 1 ? "" : "s"}</small></span>`).join("")}</div>` : ""}
    ${pool.length ? `<div class="endless-pool">${rows}</div>` : `<small class="fine">Empty: no Attribute or Skill is high enough yet. Take the XP to grow.</small>`}
    ${abilitiesHTML(c)}
    <div class="equip-head">History</div>
    <div class="endless-log">${state.log.map((l) => `<div>${escapeHtml(l)}</div>`).join("")}</div>
  </div>`;
}
