// The character sheet (filing-cabinet tabs on the right edge): Stats, XP spending.
// Split out of main.js (2026-11-29) so each part of the fight screen is its
// own smaller file; the code itself is unchanged.
import { lottery, savedStrikes } from "../engine/abilities.js";
import { attributeOptions, skillOption } from "../engine/advancement.js";
import { ALL_SKILLS, ATTRIBUTES, ATTRIBUTE_NAMES } from "../engine/config.js";
import { SKILL_TEXT, skillFamily } from "../engine/creation.js";
import { attributeDice, attributeRating } from "../engine/rules.js";
import { ATTRIBUTE_COLORS } from "../ui/attrcolors.js";
import { escapeHtml } from "../ui/history.js";
import { networkProfileHTML, startProfileFx } from "../ui/networkprofile.js";
import { confirmBox } from "../ui/playerui.js";
import { openVendingMachine } from "../ui/vending.js";
import { actionsHTML, attrNum } from "./actionstab.js";
import { setCustomStrikes } from "./actionwindows.js";
import { DAMAGE_PREVIEWS, animTabAllowed, animationsHTML, bindAnimations, demoNetwork, previewDamage } from "./animtab.js";
import { changeArmor, changeAttachment, equipmentHTML, openShop, repairGear } from "./equipment.js";
import { viewerTier, vitalsHTML } from "./vitals.js";
import { $, ENCOUNTER, app, atHome, combat, guest, lobbyClient, map, ring, setAtbColor, viewUnitId } from "../main.js";
// ---------- character sheet (filing-cabinet tabs, right edge) ----------
// Attribute colours from the Codex prototype; CHA takes Charisma's pink and
// REA takes Luck's amber (the old sheet had Luck and Charisma instead).
// (Attribute colours now live in ui/attrcolors.js and are shared app-wide.)
export const PHYSICAL = ["STR", "DEX", "HTH", "WIL"];
export const MENTAL = ["INT", "PER", "CHA", "REA"];

export function sheetUnit() {
  return combat.unit(viewUnitId());
}

// Header names: full names up to 6 visible Attributes, "Strength (STR)" at 7,
// abbreviations only at 8 (Character Sheet and Attribute Unlocks r112526).
export function attributeHeader(key, visibleCount) {
  if (visibleCount >= 8) return key;
  if (visibleCount === 7) return `${ATTRIBUTE_NAMES[key]} (${key})`;
  return ATTRIBUTE_NAMES[key];
}

// spend: { xp } when this player may spend XP on this sheet right now.
export function attributeCard(c, key, visibleCount, spend = null) {
  const pool = attributeDice(c, key);
  const rating = attributeRating(c, key);
  const atMax = rating >= 16;
  const options = spend ? attributeOptions(c, key) : [];
  const buyAttrs = (o) => (spend && o && spend.xp >= o.cost
    ? `data-buy="${o.type}" data-attr="${key}" data-index="${o.index ?? ""}" data-cost="${o.cost}" data-from="${rating}"` : "disabled");
  const dice = pool.map((sides, index) => {
    const canUpgrade = !atMax && sides < 10;
    const o = options.find((x) => x.type === "die-up" && x.index === index);
    const tip = canUpgrade ? `Upgrade d${sides} to d${sides + 2}: ${sides + 2} XP` : "Maximum die";
    return `<button type="button" class="character-die-choice${canUpgrade ? "" : " at-max"}${spend && o && spend.xp >= o.cost ? " can-buy" : ""}" ${buyAttrs(o)} title="${tip}"><svg class="character-die d${sides}" aria-hidden="true"><use href="assets/vector-dice-icons.svg#d${sides}"></use></svg><small>${canUpgrade ? `${sides + 2} XP` : "MAX"}</small></button>`;
  }).join("");
  const addOption = options.find((x) => x.type === "die-add");
  const addDie = pool.length < 4 ? `<button type="button" class="character-die-choice add-die${spend && addOption && spend.xp >= addOption.cost ? " can-buy" : ""}" ${buyAttrs(addOption)} title="Add d4: 4 XP"><strong>+</strong><small>4 XP</small></button>` : "";
  return `<article class="character-attribute" style="--attribute-accent:${ATTRIBUTE_COLORS[key]}">
    <header><h3>${attributeHeader(key, visibleCount)}</h3><div class="character-attribute-rating"><strong>${rating}</strong><span>${key}</span></div></header>
    <div class="character-dice" aria-label="${ATTRIBUTE_NAMES[key]} dice pool">${dice}${addDie}</div>
  </article>`;
}

// Skills on the player's own sheet: raise one they have, or learn a new one.
// Prices follow the Deep Dive (level × a multiplier set by the governing
// Attribute's Rating), so a stronger Attribute makes its Skills cheaper.
export function skillsXpHTML(c, spend) {
  const owned = ALL_SKILLS.filter((s) => (c.skills[s] || 0) > 0);
  const row = (s) => {
    const o = skillOption(c, s);
    const ok = spend && spend.xp >= o.cost;
    const d = o.detail;
    // INT 2: which Attribute sets the price. INT 4: how good a deal it is.
    // INT 8: the exact price formula.
    const deal = tier >= 3 ? `<span class="deal ${d.label === "Efficient" ? "good" : d.label === "Expensive" ? "meh" : "bad"}">${d.label}</span>` : "";
    const formula = tier >= 5 && d.C != null ? `<small class="price-math">level ${o.to} × ${d.multiplier} = ${o.cost}: ${o.priceAttr} ${attrNum(o.priceAttr, d.A)} vs C ${d.C} (${d.rule})</small>` : "";
    return `<div class="skill-xp-row"${hue(s)}><span><b>${escapeHtml(s)}</b> <span class="lvl">${o.from}</span>${tier >= 1 ? `<small>${o.priceAttr}</small>` : ""}${deal}${formula}</span>
      <button type="button" class="chip-btn ${ok ? "go" : ""}" ${ok ? `data-buy="skill" data-skill="${escapeHtml(s)}" data-cost="${o.cost}" data-from="${o.from}"` : "disabled"}>+1 · ${o.cost} XP</button></div>`;
  };
  const tier = viewerTier(c);
  // Jason, 2026-11-28: Skills take their Attribute's colour from INT 3 (tier 2).
  const hue = (s) => tier >= 2 ? ` style="--attr:${ATTRIBUTE_COLORS[skillFamily(s)]}"` : "";
  const learnable = ALL_SKILLS.filter((s) => !(c.skills[s] > 0)).map((s) => ({ s, o: skillOption(c, s) }));
  // A fold-out list (phones ignore colours in a plain dropdown): each Skill
  // in its governing Attribute's colour, grouped by Attribute.
  const order = (s) => ATTRIBUTES.indexOf(skillFamily(s));
  owned.sort((a, b) => order(a) - order(b) || a.localeCompare(b));
  learnable.sort((a, b) => order(a.s) - order(b.s) || a.s.localeCompare(b.s));
  const learn = spend ? `<details class="skill-learn" ${app.learnOpen ? "open" : ""}><summary>Learn a new Skill…</summary><div class="learn-list">${learnable.map(({ s, o }) => {
    const ok = spend.xp >= o.cost;
    return `<button type="button" class="learn-skill"${hue(s)} ${ok ? `data-learn="${escapeHtml(s)}"` : "disabled"}><b>${escapeHtml(s)}</b>${tier >= 1 ? `<small>${o.priceAttr}</small>` : ""}<span>${o.cost} XP</span></button>`;
  }).join("")}</div></details>` : "";
  return `<h4 class="sheet-h">Skills</h4><div class="skill-xp-list">${owned.map(row).join("")}</div>${learn}`;
}

// Skill levels for anyone looking at a sheet that isn't their own to spend on
// (the GM, Explore Features, a fight). Jason, 2026-11-29: "I don't see skill
// levels in the side panels. I think these should show below attributes."
// Grouped by governing Attribute, in its colour.
export function skillsListHTML(c) {
  const owned = ALL_SKILLS.filter((s) => (c.skills?.[s] || 0) > 0);
  if (!owned.length) return `<h4 class="sheet-h">Skills</h4><div class="sub" style="color:var(--muted)">No Skills yet.</div>`;
  const groups = ATTRIBUTES.map((k) => ({ k, skills: owned.filter((s) => skillFamily(s) === k).sort() })).filter((g) => g.skills.length);
  return `<h4 class="sheet-h">Skills</h4><div class="skill-groups">${groups.map((g) => `<div class="skill-group" style="--attr:${ATTRIBUTE_COLORS[g.k]}">
      <span class="skill-group-attr">${g.k}</span>
      <span class="skill-chips">${g.skills.map((s) => `<span class="skill-chip" title="${escapeHtml(SKILL_TEXT[s] || "")}">${escapeHtml(s)} <b>${c.skills[s]}</b></span>`).join("")}</span>
    </div>`).join("")}</div>`;
}

// Tapping a buyable die/Skill asks to confirm, then the GM's computer applies it.
export function bindXpButtons(rootEl) {
  const buy = (purchase, title, text, cost) => confirmBox({
    kicker: `spend ${cost} XP`, title, text, yes: `Spend ${cost} XP`, no: "Not now", color: "#4ade80",
    onYes: () => { app.purchase = purchase; lobbyClient.spendXp(purchase.send); },
  });
  rootEl.querySelectorAll("[data-buy]").forEach((b) => b.addEventListener("click", () => {
    const type = b.dataset.buy;
    const cost = Number(b.dataset.cost);
    const from = Number(b.dataset.from);
    if (type === "skill") {
      const skill = b.dataset.skill;
      buy({ skill, from, send: { type, skill } }, `${skill} ${from} → ${from + 1}`, SKILL_TEXT[skill] || "", cost);
    } else {
      const attr = b.dataset.attr;
      const index = b.dataset.index === "" ? undefined : Number(b.dataset.index);
      const what = type === "die-add" ? "add a d4" : `grow a d${attributeDice(sheetUnit().character, attr)[index]} into a d${attributeDice(sheetUnit().character, attr)[index] + 2}`;
      buy({ attr, from, send: { type, attr, index } }, `${ATTRIBUTE_NAMES[attr]} ${from} → ${from + 1}`, `Spend ${cost} XP to ${what}.`, cost);
    }
  }));
  const learnBox = rootEl.querySelector(".skill-learn");
  learnBox?.addEventListener("toggle", () => { app.learnOpen = learnBox.open; });
  rootEl.querySelectorAll("[data-learn]").forEach((b) => b.addEventListener("click", () => {
    const skill = b.dataset.learn;
    const o = skillOption(sheetUnit().character, skill);
    buy({ skill, from: 0, send: { type: "skill", skill } }, `Learn ${skill}`, `${SKILL_TEXT[skill] || ""} Starts at Level 1.`, o.cost);
  }));
}

export function renderSheet() {
  const c = sheetUnit().character;
  const tab = app.sheetTab || "attributes";
  const tabNames = { attributes: "stats", vitals: "vitals", actions: "abilities", network: "network", equipment: "equipment", animations: "display animations" };
  $("sheetTitle").textContent = `${c.name} · ${c.team === "pc" ? "PC" : "NPC"} · ${tabNames[tab] || tab}`;
  document.querySelectorAll("#cabinetTabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab && $("cabinet").classList.contains("open")));
  let html = "";
  if (tab === "attributes") {
    const visible = PHYSICAL.concat(MENTAL).filter((k) => c.attributes[k]?.visible);
    const rows = PHYSICAL.map((k, i) => [k, MENTAL[i]]).flat().filter((k) => c.attributes[k]?.visible);
    // A player at home spends XP on their own sheet; in a fight it waits.
    const mine = guest && lobbyClient?.character && c.id === lobbyClient.character.id;
    const spend = mine && atHome() ? { xp: lobbyClient.character.xp || 0 } : null;
    const xpLine = spend
      ? `<div class="xp-bar"><b>${spend.xp} XP</b> to spend · tap a die to grow it (+1 Rating) or <b>+</b> to add a d4.</div>`
      : mine ? `<div class="xp-bar locked"><b>${c.xp || 0} XP</b> · spend XP between fights.</div>` : "";
    const footer = mine ? skillsXpHTML(c, spend)
      : guest || ENCOUNTER ? skillsListHTML(c)
        : `${skillsListHTML(c)}<div class="sub" style="color:var(--muted);margin-top:10px;font-family:var(--mono);font-size:11px">Playtest fighter: no XP to spend in the duel.</div>`;
    html = `${xpLine}<div class="character-attribute-grid">${rows.map((k) => attributeCard(c, k, visible.length, spend)).join("")}</div>${footer}`;
  } else if (tab === "vitals") {
    html = vitalsHTML(c);
    if (!guest && !ENCOUNTER) {
      html += `<div class="setting dmg-preview"><div>Preview damage show<small>Explore Features only: plays a sample hit on ${escapeHtml(c.name)} (no HP is lost).</small></div>
        <div class="dmg-preview-btns">${DAMAGE_PREVIEWS.map((p, i) => `<button type="button" class="chip-btn" data-dmg-preview="${i}">${p.label}</button>`).join("")}</div></div>`;
    }
    app.vitalsStart = performance.now();
  } else if (tab === "actions") {
    html = actionsHTML(c);
    app.vitalsStart = performance.now();
  } else if (tab === "network") {
    // Explore Features: the playtest fighters get a made-up ID and demo
    // ratings, and a slider previews the profile at any Vector Score.
    const explore = !guest && !ENCOUNTER;
    if (explore) demoNetwork(c);
    const previewer = explore ? `<div class="setting np-preview"><div>Preview Vector Score<small>Explore Features only: drag to see the profile at any score. In a real game the GM sets it.</small></div>
        <input type="range" min="-10" max="65" step="1" value="${c.network.vectorScore}" data-np-preview aria-label="Preview Vector Score"><b class="np-preview-num">${c.network.vectorScore}%</b></div>` : "";
    html = `${networkProfileHTML(c)}${previewer}
      <div class="setting"><div>ATB Color<small>The ring around ${escapeHtml(c.name)} on the map and their slice of the Decision ring.</small></div>
        <label class="atb-color"><input type="color" data-atb-color value="${c.color}" aria-label="${escapeHtml(c.name)} ATB color"/><span style="background:${c.color}"></span></label></div>`;
  } else if (tab === "animations" && animTabAllowed()) {
    html = animationsHTML(c);
  } else {
    html = equipmentHTML(c);
  }
  $("sheetBody").innerHTML = `<div class="fade-in">${html}</div>`;
  bindAnimations($("sheetBody"));
  $("sheetBody").querySelector("[data-shop]")?.addEventListener("click", openShop);
  $("sheetBody").querySelectorAll("[data-wear]").forEach((b) => b.addEventListener("click", () => changeArmor(b.dataset.slot, b.dataset.wear)));
  $("sheetBody").querySelectorAll("[data-unwear]").forEach((b) => b.addEventListener("click", () => changeArmor(b.dataset.unwear, null)));
  // HP: tap to show (or hide) Threshold and Core penalty.
  const hpBox = $("sheetBody").querySelector("[data-hp-toggle]");
  const toggleHp = () => { app.hpOpen = !app.hpOpen; renderSheet(); };
  hpBox?.addEventListener("click", toggleHp);
  hpBox?.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleHp(); } });
  $("sheetBody").querySelectorAll("[data-repair]").forEach((b) => b.addEventListener("click", () => repairGear(b.dataset.repair)));
  $("sheetBody").querySelectorAll("[data-attach]").forEach((b) => b.addEventListener("click", () => changeAttachment(b.dataset.attach, b.dataset.att, false)));
  $("sheetBody").querySelectorAll("[data-detach]").forEach((b) => b.addEventListener("click", () => changeAttachment(b.dataset.detach, b.dataset.att, true)));
  bindXpButtons($("sheetBody"));
  // Jidōhanbaiki (Ability): tap it to look inside the machine (the Level Up
  // Endless panel shows its own character's machine).
  // Custom Strikes: delete a saved move.
  $("sheetBody").querySelectorAll("[data-strike-del]").forEach((b) => b.addEventListener("click", () => {
    const unit = sheetUnit();
    const list = savedStrikes(unit.character).filter((_, i) => i !== Number(b.dataset.strikeDel));
    setCustomStrikes(unit.id, list);
    renderSheet();
  }));
  $("sheetBody").querySelectorAll("[data-machine]").forEach((b) => b.addEventListener("click", () => {
    const who = b.closest(".endless") ? app.endless?.c : c;
    if (who) openVendingMachine({ character: who, pool: lottery(who) });
  }));
  startProfileFx($("sheetBody"));
  for (const btn of $("sheetBody").querySelectorAll("[data-dmg-preview]")) {
    btn.addEventListener("click", () => previewDamage(sheetUnit(), DAMAGE_PREVIEWS[Number(btn.dataset.dmgPreview)]));
  }
  const preview = $("sheetBody").querySelector("[data-np-preview]");
  preview?.addEventListener("input", () => {
    c.network.vectorScore = Number(preview.value);
    const num = $("sheetBody").querySelector(".np-preview-num");
    if (num) num.textContent = `${preview.value}%`;
    const card = $("sheetBody").querySelector(".np-card");
    card.outerHTML = networkProfileHTML(c);
    startProfileFx($("sheetBody"));
  });
  const picker = $("sheetBody").querySelector("[data-atb-color]");
  picker?.addEventListener("input", () => {
    setAtbColor(sheetUnit().id, picker.value);
    picker.nextElementSibling.style.background = picker.value;
  });
}
