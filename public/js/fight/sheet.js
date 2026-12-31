// The character sheet (filing-cabinet tabs on the right edge): Stats, XP spending.
// Split out of main.js (2026-11-29) so each part of the fight screen is its
// own smaller file; the code itself is unchanged.
import { SKILL_ABILITIES, abilityInfo, savedStrikes } from "../engine/abilities.js";
import { nextPool } from "../engine/tokenpool.js";
import { checkTotal } from "../engine/dice.js";
import { MONTHS } from "../engine/playclock.js";
import { limitNote } from "../ui/limitnote.js";
import { attributeOptions, bigDiceFull, bigDiceLeft, bigDiceName, skillOption } from "../engine/advancement.js";
import { ALL_SKILLS, EVERY_SKILL, NULL_ATTR, ATTRIBUTES, ATTRIBUTE_NAMES } from "../engine/config.js";
import { SKILL_TEXT, skillFamily } from "../engine/creation.js";
import { attributeDice, attributeRating, corePenalty, rollingDice, skillLevel, skillForRolls, gearSkillBonus, gearSkillNames } from "../engine/rules.js";
import { ATTRIBUTE_COLORS } from "../ui/attrcolors.js";
import { diceColorsOn, colorsForRoll } from "../ui/dicecolors.js";
import { playRollReveal, revealOn } from "../ui/rollreveal.js";
import { escapeHtml } from "../ui/history.js";
import { networkProfileHTML, startProfileFx } from "../ui/networkprofile.js";
import { netSectionHTML, bindNetSection } from "../ui/netsection.js";
import { showNetResult } from "../ui/netachievement.js";
import { seedExploreTasks, playerTasksView, networkTick, claimTask, dismissTask, abandonTask, finishTask, approveTask, makeRequest, answerPrice, DEMO_WORDS } from "../engine/networktasks.js";
import { BACKSTORY_MAX } from "../engine/backstory.js";
import { confirmBox, showNotice, showRestPicker } from "../ui/playerui.js";
import { REST_RULES, restText } from "../engine/rest.js";
import { openVendingMachine } from "../ui/vending.js";
import { actionsHTML, attrNum } from "./actionstab.js";
import { setCustomStrikes } from "./actionwindows.js";
import { DAMAGE_PREVIEWS, animTabAllowed, animationsHTML, bindAnimations, demoNetwork, previewDamage } from "./animtab.js";
import { changeArmor, changeAttachment, equipmentHTML, openShop, openBlackMarketFor, repairGear, sellGear, useItemFor, mandelaFor, giveAway, courierAct } from "./equipment.js";
import { openShapeshift } from "./shapeshift.js"; // Draco Prime
import { stampDead } from "./graveyard.js"; // a dead character's Network card
import { viewerTier, vitalsHTML } from "./vitals.js";
import { priceFx } from "./formulas.js";
import { poolGrowth } from "../engine/abilitypool.js";
import { $, ENCOUNTER, PRACTICE, app, atHome, combat, guest, isMine, lobbyClient, map, ring, roller, setAtbColor, atbColorTaken, viewUnitId } from "../main.js";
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

// Insight "Ability growth" (INT 15): how many Abilities this purchase would add to their pool.
function growthHTML(c, purchase) {
  const n = viewerTier(c) >= 13 ? poolGrowth(c, purchase) : 0;
  return n ? `<small class="pool-growth">+${n} ${n === 1 ? "Ability" : "Abilities"}</small>` : "";
}

// spend: { xp } when this player may spend XP on this sheet right now.
export function attributeCard(c, key, visibleCount, spend = null) {
  const pool = attributeDice(c, key);
  const rating = attributeRating(c, key);
  const options = spend ? attributeOptions(c, key) : [];
  const buyAttrs = (o) => (spend && o && !o.blocked && spend.xp >= o.cost
    ? `data-buy="${o.type}" data-attr="${key}" data-index="${o.index ?? ""}" data-cost="${o.cost}" data-from="${rating}"` : spend && o?.blocked ? `data-limit aria-disabled="true"` : "disabled"); // (at the limit it still takes a tap: the note says when)
  const dice = pool.map((sides, index) => {
    const o = options.find((x) => x.type === "die-up" && x.index === index);
    const canUpgrade = spend ? Boolean(o) : sides < 10, shown = sides;
    const tip = o?.blocked ? bigDiceFull(o.to) : canUpgrade ? `Upgrade d${sides} to d${sides + 2}: ${o?.cost ?? sides + 2} XP` : "Maximum die";
    return `<button type="button" class="character-die-choice${canUpgrade ? "" : " at-max"}${spend && o && !o.blocked && spend.xp >= o.cost ? " can-buy" : ""}" ${buyAttrs(o)} title="${spend ? tip : `d${shown}`}"><svg class="character-die d${shown}" aria-hidden="true"><use href="assets/vector-dice-icons.svg#d${shown}"></use></svg>${spend ? `<small>${canUpgrade ? `${o.cost} XP` : "MAX"}</small>` : ""}</button>`;
  }).join("");
  const addOption = options.find((x) => x.type === "die-add");
  const addDie = spend && pool.length < 4 ? `<button type="button" class="character-die-choice add-die${spend && addOption && spend.xp >= addOption.cost ? " can-buy" : ""}" ${buyAttrs(addOption)} title="Add d4: ${addOption?.cost ?? 4} XP"><strong>+</strong><small>${addOption?.cost ?? 4} XP</small></button>` : "";
  return `<article class="character-attribute${key === "NUL" ? " null-attr" : ""}" style="--attribute-accent:${ATTRIBUTE_COLORS[key]}">
    <header><h3>${attributeHeader(key, visibleCount)}</h3><div class="character-attribute-rating"><strong>${rating}</strong><span>${key}</span></div></header>
    <div class="character-dice" aria-label="${ATTRIBUTE_NAMES[key]} dice pool">${dice}${addDie}</div>${spend && options.length ? growthHTML(c, { attr: key }) : ""}
  </article>`;
}

// Skills on the player's own sheet: raise one they have, or learn a new one.
// Prices follow the Deep Dive (level × a multiplier set by the governing
// Attribute's Rating), so a stronger Attribute makes its Skills cheaper.
export function skillsXpHTML(c, spend) {
  const owned = EVERY_SKILL.filter((s) => (c.skills[s] || 0) > 0);
  const row = (s) => {
    const o = skillOption(c, s);
    const ok = spend && spend.xp >= o.cost;
    const d = o.detail;
    // INT 3: which Attribute sets the price. INT 5: how good a deal it is.
    // INT 7: the exact price formula.
    const deal = tier >= 3 ? `<span class="deal ${d.label === "Efficient" ? "good" : d.label === "Expensive" ? "meh" : "bad"}">${d.label}</span>` : "";
    const formula = tier >= 5 && d.C != null ? `<small class="price-math fx">${priceFx(o, d)}</small>` : "";
    return `<div class="skill-xp-row"${hue(s)}><span>${skillNameButton(s, `<b>${escapeHtml(s)}</b>`)} <span class="lvl">${o.from}</span>${tier >= 1 ? `<small>${o.priceAttr}</small>` : ""}${deal}${spend ? growthHTML(c, { skill: s }) : ""}${formula}</span>
      ${spend ? `<button type="button" class="chip-btn ${ok ? "go" : ""}" ${ok ? `data-buy="skill" data-skill="${escapeHtml(s)}" data-cost="${o.cost}" data-from="${o.from}"` : "disabled"}>+1 · ${o.cost} XP</button>` : ""}</div>${skillInfoHTML(c, s)}`;
  };
  const tier = viewerTier(c);
  // Jason, 2026-11-28: Skills take their Attribute's colour with the second Insight (tier 2, now INT 4).
  const hue = (s) => tier >= 2 ? ` style="--attr:${ATTRIBUTE_COLORS[skillFamily(s)]}"` : "";
  const learnable = ALL_SKILLS.filter((s) => !(c.skills[s] > 0)).map((s) => ({ s, o: skillOption(c, s) }));
  // A fold-out list (phones ignore colours in a plain dropdown): each Skill
  // in its governing Attribute's colour, grouped by Attribute.
  // Grouped by Attribute only once they wear its colour (tier 2); until then plain A to Z (Jason, 2026-12-15: "Until
  // skills are color coded by their attributes, list them alphabetically").
  const order = (s) => (tier >= 2 ? [...ATTRIBUTES, NULL_ATTR].indexOf(skillFamily(s)) : 0);
  owned.sort((a, b) => order(a) - order(b) || a.localeCompare(b));
  learnable.sort((a, b) => order(a.s) - order(b.s) || a.s.localeCompare(b.s));
  const learn = spend ? `<details class="skill-learn" ${app.learnOpen ? "open" : ""}><summary>Learn a new Skill…</summary><div class="learn-list">${learnable.map(({ s, o }) => {
    const ok = spend.xp >= o.cost;
    return `<button type="button" class="learn-skill"${hue(s)} ${ok ? `data-learn="${escapeHtml(s)}"` : "disabled"}><b>${escapeHtml(s)}</b>${tier >= 1 ? `<small>${o.priceAttr}</small>` : ""}${growthHTML(c, { skill: s })}<span>${o.cost} XP</span></button>`;
  }).join("")}</div></details>` : "";
  return `<h4 class="sheet-h">Skills</h4><div class="skill-xp-list">${owned.map(row).join("")}</div>${learn}`;
}

// Skill levels for anyone looking at a sheet that isn't their own to spend on
// (the GM, Explore Features, a fight). Jason, 2026-11-29: "I don't see skill
// levels in the side panels. I think these should show below attributes."
// Grouped by governing Attribute, in its colour.
export function skillsListHTML(c) {
  const owned = EVERY_SKILL.filter((s) => (c.skills?.[s] || 0) > 0);
  if (!owned.length) return `<h4 class="sheet-h">Skills</h4><div class="sub" style="color:var(--muted)">No Skills yet.</div>`;
  const groups = [...ATTRIBUTES, NULL_ATTR].map((k) => ({ k, skills: owned.filter((s) => skillFamily(s) === k).sort() })).filter((g) => g.skills.length);
  return `<h4 class="sheet-h">Skills</h4><div class="skill-groups">${groups.map((g) => `<div class="skill-group" style="--attr:${ATTRIBUTE_COLORS[g.k]}">
      <span class="skill-group-attr">${g.k}</span>
      <span class="skill-chips">${g.skills.map((s) => skillNameButton(s, `${escapeHtml(s)} <b>${c.skills[s]}</b>`, "skill-chip")).join("")}</span>
    </div>${g.skills.map((s) => skillInfoHTML(c, s)).join("")}`).join("")}</div>`;
}

// ---- Skill info (Jason, 2026-11-29): "hovering (or clicking) a skill to show
// it's definition and what owned abilities it affects. Clicking the skill
// again will offer the player a self-imposed check, which will then send to
// the GM automatically as an inbox notification."
function skillNameButton(s, inner, cls = "skill-name") {
  return `<button type="button" class="${cls}${app.skillInfo === s ? " on" : ""}" data-skill-info="${escapeHtml(s)}" title="${escapeHtml(SKILL_TEXT[s] || "")}" aria-expanded="${app.skillInfo === s}">${inner}</button>`;
}

// The owned Abilities a Skill feeds (its own Skill Ability, a lottery source, or named in the text).
export function skillAbilities(c, s) {
  const word = new RegExp(`\\b${s.replace(/[-]/g, "\\-")}\\b`);
  return (c.abilities || []).map((a) => abilityInfo(a.id || a.name))
    .filter((info) => info.skill === s || (SKILL_ABILITIES[info.id]?.sources || []).some((x) => x.skill === s) || word.test(info.text || ""))
    .map((info) => info.name);
}

// Who can roll a self-check from this sheet: the player on their own
// character (it goes to the GM), or anyone in Explore Features (rolled here).
function selfCheckMode(c) {
  if (isMine(c)) return "gm";
  return !guest && !ENCOUNTER ? "local" : null;
}

function skillInfoHTML(c, s) {
  if (app.skillInfo !== s) return "";
  const list = skillAbilities(c, s);
  const mode = selfCheckMode(c);
  const hue = ATTRIBUTE_COLORS[skillFamily(s)];
  return `<div class="skill-info fade-in" style="--attr:${hue}">
    <p>${escapeHtml(SKILL_TEXT[s] || "")}</p>
    ${list.length ? `<p class="skill-info-abilities"><b>Your Abilities that use it:</b> ${list.map(escapeHtml).join(", ")}</p>` : ""}
    ${mode ? `<small>Tap ${escapeHtml(s)} again for a self-check${mode === "gm" ? " (the GM sees the result)" : ""}.</small>` : ""}</div>`;
}

// Tap once: show the info. Tap again: offer the self-check.
export function bindSkillInfo(rootEl, c) {
  rootEl.querySelectorAll("[data-skill-info]").forEach((b) => b.addEventListener("click", () => {
    const s = b.dataset.skillInfo;
    if (app.skillInfo !== s) { app.skillInfo = s; renderSheet(); return; }
    const mode = selfCheckMode(c);
    if (!mode) { app.skillInfo = null; renderSheet(); return; }
    const attr = skillFamily(s);
    confirmBox({
      kicker: "self-check", title: `Roll ${s}?`,
      text: mode === "gm" ? `Roll your ${s} on your own, without the GM asking. The result goes to the GM's inbox.` : `Roll ${attr} + ${s} here (Explore Features: no GM).`,
      yes: "Roll it", no: "Not now", color: hue(attr),
      onYes: () => (mode === "gm" ? lobbyClient.selfCheck(s) : localSelfCheck(c, s, attr)),
    });
  }));
}
const hue = (attr) => ATTRIBUTE_COLORS[attr] || "#4ade80";

// Explore Features' hallucination previews (#22, #23): a real self-check, as a tap on a Skill would roll.
export const exploreSelfCheck = (c, s) => localSelfCheck(c, s, skillFamily(s));
function localSelfCheck(c, s, attr) {
  const sides = rollingDice(c, attr);
  const reveal = revealOn(combat.state.status === "running");
  roller.rollPool({
    sides, title: `${c.name} · ${attr} + ${s}`, colors: diceColorsOn() ? colorsForRoll({ sides, attribute: attr }) : null, keepDice: reveal,
    onSettled: async (results) => {
      const r = checkTotal({ results, skill: skillForRolls(c, s), corePenalty: corePenalty(c) });
      // The roll reveal (Jason, 2026-12-04): a self-check has no difficulty
      if (reveal) await playRollReveal({ host: document.getElementById("diceRollShell"), kept: r.kept, skill: { name: s, value: skillForRolls(c, s) }, mods: corePenalty(c) ? [["Core", -corePenalty(c)]] : [], total: r.total });
      roller.stop();
      showNotice(`${s}: ${r.total}`, `${attr} dice ${results.join(", ")}${results.length >= 3 ? " · keep the two highest," : ""} + ${s} ${skillForRolls(c, s)}${gearSkillBonus(c, s) ? ` (${gearSkillNames(c, s)})` : ""}.`, hue(attr), c.name);
    },
  });
}

// Tapping a buyable die/Skill asks to confirm, then the GM's computer applies it.
export function bindXpButtons(rootEl) {
  const buy = (purchase, title, text, cost) => confirmBox({
    kicker: `spend ${cost} XP`, title, text, yes: `Spend ${cost} XP`, no: "Not now", color: "#4ade80",
    onYes: () => {
      app.purchase = purchase;
      // from: the level/Rating it was bought at, so a repeat (a double tap, or
      // taps that waited while the GM's screen was paused) applies only once.
      lobbyClient.spendXp({ ...purchase.send, from: purchase.from });
      // The GM's computer applies the purchase. If its screen is asleep (e.g.
      // the GM tab is in the background on a phone, which the phone pauses),
      // no answer comes: say so instead of doing nothing (bug, 2026-11-30).
      // A late answer still goes through as normal.
      setTimeout(() => {
        if (app.purchase !== purchase || purchase.result) return;
        showNotice("No answer from the GM", "Nothing was spent yet: the GM's screen hasn't answered. If the GM's tab is in the background or the screen is asleep, bring it back up, then try again.", "#ff3fa4");
      }, 8000);
    },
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
      const who = sheetUnit().character, to = type === "die-up" ? attributeDice(who, attr)[index] + 2 : 0;
      const what = type === "die-add" ? "add a d4" : `grow a d${attributeDice(sheetUnit().character, attr)[index]} into a d${attributeDice(sheetUnit().character, attr)[index] + 2}`;
      buy({ attr, from, send: { type, attr, index } }, `${ATTRIBUTE_NAMES[attr]} ${from} → ${from + 1}`, `Spend ${cost} XP to ${what}.${to >= 8 ? ` ${bigDiceName(to)} upgrades left for this Attribute: ${bigDiceLeft(who, attr, to)}.` : ""}`, cost);
    }
  }));
  rootEl.querySelectorAll("[data-limit]").forEach((b) => b.addEventListener("click", (e) => limitNote(b, e)));
  const learnBox = rootEl.querySelector(".skill-learn");
  learnBox?.addEventListener("toggle", () => { app.learnOpen = learnBox.open; });
  rootEl.querySelectorAll("[data-learn]").forEach((b) => b.addEventListener("click", () => {
    const skill = b.dataset.learn;
    const o = skillOption(sheetUnit().character, skill);
    buy({ skill, from: 0, send: { type: "skill", skill } }, `Learn ${skill}`, `${SKILL_TEXT[skill] || ""} Starts at Level 1.`, o.cost);
  }));
}

export function renderSheet() {
  // Typing a backstory: a redraw (a lobby update) would take the cursor away.
  if (app.backstoryEdit && document.activeElement?.matches?.("[data-bs-edit]")) return;
  const tab = app.sheetTab || "attributes";
  // Ghost Eyes #15 (ui/hallucinations.js): someone else's Stats tab shows as if it were yours.
  const c = tab === "attributes" && app.ghostSheet ? app.ghostSheet : sheetUnit().character;
  const tabNames = { attributes: "stats", vitals: "vitals", actions: "abilities", network: "network", equipment: "equipment", animations: "display animations" };
  $("sheetTitle").textContent = `${c.name} · ${c.team === "pc" ? "PC" : c.ally ? "Ally NPC" : "NPC"} · ${tabNames[tab] || tab}`;
  document.querySelectorAll("#cabinetTabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab && $("cabinet").classList.contains("open")));
  let html = "";
  if (tab === "attributes") {
    const visible = PHYSICAL.concat(MENTAL).filter((k) => c.attributes[k]?.visible);
    // The first-run tutorial shows only the Skills until "Something new!" unlocks the Attributes.
    const rows = app.tutHideAttrs ? [] : PHYSICAL.map((k, i) => [k, MENTAL[i]]).flat().filter((k) => c.attributes[k]?.visible);
    // Null (Ghost Eyes): a 9th card on its own row.
    if (!app.tutHideAttrs && c.attributes.NUL?.visible) { if (rows.length % 2) rows.push(null); rows.push("NUL"); }
    // A player at home spends XP on their own sheet; in a fight it waits.
    const mine = isMine(c);
    // Nothing about spending shows until there is XP to spend (Jason, 2026-11-29).
    const xp = mine ? lobbyClient.character.xp || 0 : 0;
    const spend = mine && atHome() && xp > 0 ? { xp } : null;
    const xpLine = spend
      ? `<div class="xp-bar"><b class="xp-num">${spend.xp} XP</b> to spend · tap a die to grow it (+1 Rating) or <b>+</b> to add a d4.</div>`
      : mine && xp > 0 ? `<div class="xp-bar locked"><b>${xp} XP</b> · spend XP between fights.</div>` : "";
    const footer = mine ? skillsXpHTML(c, spend)
      : guest || ENCOUNTER ? skillsListHTML(c)
        : `${skillsListHTML(c)}<div class="sub" style="color:var(--muted);margin-top:10px;font-family:var(--mono);font-size:11px">Playtest fighter: no XP to spend in the duel.</div>`;
    html = `${xpLine}<div class="character-attribute-grid">${rows.map((k) => (k ? attributeCard(c, k, visible.length, spend) : `<div class="attr-gap"></div>`)).join("")}</div>${footer}`;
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
        <input type="range" min="35" max="110" step="1" value="${c.network.vectorScore}" data-np-preview aria-label="Preview Vector Score"><b class="np-preview-num">${c.network.vectorScore}%</b></div>` : "";
    html = `${netSectionFor(c, explore)}${networkProfileHTML(c)}${previewer}
      <div class="setting"><div>ATB Color<small>The ring around ${escapeHtml(c.name)} on the map and their slice of the Turn Puck.</small></div>
        <label class="atb-color"><input type="color" data-atb-color value="${c.color}" aria-label="${escapeHtml(c.name)} ATB color"/><span style="background:${c.color}"></span></label></div>
      ${c.birthday ? `<div class="setting"><div>Birthday</div><b>${MONTHS[c.birthday.month - 1]} ${c.birthday.day}</b></div>` : ""}
      ${backstoryHTML(c)}`;
  } else if (tab === "animations" && animTabAllowed()) {
    html = animationsHTML(c);
  } else {
    // Practice (Jason, 2026-12-15): "going to the equipment tab would warn 'exit practice mode to use/equip items first'".
    html = (PRACTICE ? `<div class="practice-warn" role="note">⚠ Exit practice mode to use or equip items first.</div>` : "") + equipmentHTML(c);
  }
  $("sheetBody").innerHTML = `<div class="fade-in">${html}</div>`;
  bindAnimations($("sheetBody"));
  $("sheetBody").querySelector("[data-shop]")?.addEventListener("click", openShop);
  $("sheetBody").querySelector("[data-blackmarket]")?.addEventListener("click", openBlackMarketFor);
  $("sheetBody").querySelector("[data-shapeshift]")?.addEventListener("click", openShapeshift); // Draco Prime (fight/shapeshift.js)
  $("sheetBody").querySelectorAll("[data-use-item]").forEach((b) => b.addEventListener("click", () => useItemFor(Number(b.dataset.useItem))));
  $("sheetBody").querySelectorAll("[data-give]").forEach((b) => b.addEventListener("click", () => giveAway(b.dataset.give, Number(b.dataset.index))));
  $("sheetBody").querySelectorAll("[data-mandela]").forEach((b) => b.addEventListener("click", () => mandelaFor(Number(b.dataset.mandela))));
  $("sheetBody").querySelectorAll("[data-fence]").forEach((b) => b.addEventListener("click", () => courierAct("fence", { index: Number(b.dataset.fence), name: b.dataset.name })));
  $("sheetBody").querySelectorAll("[data-exchange]").forEach((b) => b.addEventListener("click", () => courierAct("exchange", { dir: b.dataset.exchange })));
  $("sheetBody").querySelectorAll("[data-wear]").forEach((b) => b.addEventListener("click", () => changeArmor(b.dataset.slot, b.dataset.wear)));
  $("sheetBody").querySelectorAll("[data-unwear]").forEach((b) => b.addEventListener("click", () => changeArmor(b.dataset.unwear, null)));
  // Rest: pick the hours, the request goes to the GM's inbox.
  $("sheetBody").querySelector("[data-rest]")?.addEventListener("click", () => {
    if (app.fightLive) { showNotice("Not during a fight", "You can ask the GM for a rest once the fight is over.", "#ff3fa4"); return; }
    showRestPicker({
      hours: REST_RULES.hours,
      describe: (h) => `Everyone in the party: ${restText(h)}.`,
      onPick: (hours) => lobbyClient.request("rest", { hours })
        .then((r) => r?.held || showNotice("Rest requested", `Your request to rest ${hours} hour${hours === 1 ? "" : "s"} is in the GM's inbox.`, "#7dd3fc"))
        .catch(() => showNotice("Not sent", "The GM's computer isn't reachable right now. Try again in a moment.", "#ff3fa4")),
    });
  });
  // The GM's "Turn off Poise" for this NPC (fight/vitals.js).
  $("sheetBody").querySelector("[data-poise-toggle]")?.addEventListener("click", () => {
    if (c.poiseManual) delete c.poiseManual; else c.poiseManual = true;
    app.sig = "";
    renderSheet();
  });
  // HP: tap to show (or hide) Threshold and Core penalty.
  const hpBox = $("sheetBody").querySelector("[data-hp-toggle]");
  const toggleHp = () => { app.hpOpen = !app.hpOpen; renderSheet(); };
  hpBox?.addEventListener("click", toggleHp);
  hpBox?.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleHp(); } });
  $("sheetBody").querySelectorAll("[data-repair]").forEach((b) => b.addEventListener("click", () => repairGear(b.dataset.repair)));
  $("sheetBody").querySelectorAll("[data-sell]").forEach((b) => b.addEventListener("click", () => sellGear(b.dataset.sell)));
  $("sheetBody").querySelectorAll("[data-discard]").forEach((b) => b.addEventListener("click", () => sellGear(b.dataset.discard, true)));
  $("sheetBody").querySelectorAll("[data-attach]").forEach((b) => b.addEventListener("click", () => changeAttachment(b.dataset.attach, b.dataset.att, false)));
  $("sheetBody").querySelectorAll("[data-detach]").forEach((b) => b.addEventListener("click", () => changeAttachment(b.dataset.detach, b.dataset.att, true)));
  bindXpButtons($("sheetBody"));
  bindSkillInfo($("sheetBody"), c);
  // Jidōhanbaiki (Ability): tap it to look inside the machine (the Level Up
  // Endless panel shows its own character's machine).
  // Custom Strikes: delete a saved move.
  $("sheetBody").querySelectorAll("[data-strike-del]").forEach((b) => b.addEventListener("click", () => {
    const unit = sheetUnit();
    const list = savedStrikes(unit.character).filter((_, i) => i !== Number(b.dataset.strikeDel));
    setCustomStrikes(unit.id, list);
    renderSheet();
  }));
  // Superior Reverence (Ghost Eyes): the GM's computer takes the Reverence and sends the Milestone card.
  $("sheetBody").querySelectorAll("[data-superior]").forEach((b) => {
    if (!lobbyClient) { b.remove(); return; }
    b.addEventListener("click", () => { b.disabled = true; lobbyClient.superiorReverence(); });
  });
  $("sheetBody").querySelectorAll("[data-eight]").forEach((b) => { // the Magic 8 Ball: the GM's computer rolls the award
    if (!lobbyClient) { b.disabled = true; return; }
    b.addEventListener("click", () => { b.disabled = true; lobbyClient.shakeEight(); });
  });
  $("sheetBody").querySelectorAll("[data-fame]").forEach((b) => { // 15 Minutes of Fame
    if (!lobbyClient) { b.disabled = true; return; }
    b.addEventListener("click", () => { b.disabled = true; lobbyClient.startFame(); });
  });
  $("sheetBody").querySelectorAll("[data-logo]").forEach((b) => { // 26letterpublishing: it vanishes, then the phone rings
    if (!lobbyClient) { b.disabled = true; return; }
    b.addEventListener("click", () => { b.disabled = true; b.classList.add("gone"); setTimeout(() => lobbyClient.logoCall("start"), 900); });
  });
  $("sheetBody").querySelectorAll("[data-token]").forEach((b) => { // the Golden Token: once, so ask first
    if (!lobbyClient) { b.disabled = true; return; }
    b.addEventListener("click", () => confirmBox({ kicker: "one time only", title: "Use the Golden Token?", text: "At your next Milestone, you choose only from Abilities you've never had a chance of being offered.",
      yes: "Use it", no: "Cancel", color: "#ffc93c", safe: true, onYes: () => { b.disabled = true; lobbyClient.useToken(); } }));
  });
  $("sheetBody").querySelectorAll("[data-revered]").forEach((b) => { // Revered Advancement: the same way
    if (!lobbyClient) { b.remove(); return; }
    b.addEventListener("click", () => { b.disabled = true; lobbyClient.reveredAdvancement(); });
  });
  $("sheetBody").querySelectorAll("[data-machine]").forEach((b) => b.addEventListener("click", () => {
    const who = b.closest(".endless") ? app.endless?.c : c;
    if (who) openVendingMachine({ character: who, pool: nextPool(who) });
  }));
  startProfileFx($("sheetBody"));
  if (tab === "network" && guest) stampDead($("sheetBody"), c); // a dead character's card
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
  bindBackstory($("sheetBody"));
  if (tab === "network") bindNetSection($("sheetBody"), netHooks(c));
  const picker = $("sheetBody").querySelector("[data-atb-color]");
  picker?.addEventListener("input", () => {
    const id = sheetUnit().id, taken = atbColorTaken(id, picker.value);
    picker.title = taken ? `${taken} already has that color` : "";
    if (taken || !setAtbColor(id, picker.value)) return;
    picker.nextElementSibling.style.background = picker.value;
  });
}

// ---- The Network (Jason, 2026-12-04/05: ui/netsection.js, engine/networktasks.js) ----
// A player's own sheet at home talks to the GM's computer. Explore Features plays it out on this device:
// every PC starts with 5 tasks (Jason, 2026-12-05), Done pays at once (no GM), and the clock is real time.
const exploreNet = { words: DEMO_WORDS, roll5: null, roll7: null, queue: [], log: [], chains: {} };
const exploreStart = Date.now();
const exploreClock = () => Date.now() - exploreStart;
const explorePcs = () => Object.fromEntries(combat.state.units.filter((u) => u.character.team === "pc").map((u) => [u.id, u.character]));
function ownNet(c) { return isMine(c) && atHome(); }
function netSectionFor(c, explore) {
  if (explore && c.team === "pc") {
    const pcs = explorePcs();
    for (const x of Object.values(pcs)) seedExploreTasks(x, pcs, exploreClock());
    exploreTimeouts(networkTick(exploreNet, pcs, exploreClock(), { online: Object.keys(pcs) }));
    return netSectionHTML(playerTasksView(c, exploreClock()), { karma: c.karma || 0, now: exploreClock() });
  }
  if (explore || !ownNet(c)) return "";
  const me = lobbyClient.character;
  return netSectionHTML(me.net || { tasks: [], request: null }, { karma: me.karma || 0, now: lobbyClient.clockMs ?? 0 });
}
function netHooks(c) {
  if (!guest && !ENCOUNTER) {
    const act = (op, f) => {
      const now = exploreClock();
      const pcs = explorePcs();
      const unit = Object.entries(pcs).find(([, x]) => x === c);
      let error = "";
      if (op === "claim") error = claimTask(c, f.id, pcs, now);
      else if (op === "dismiss") error = dismissTask(c, f.id);
      else if (op === "abandon") abandonTask(c, f.id);
      else if (op === "done") {
        error = finishTask(c, f.id, f.answer, now);
        const done = !error && unit ? approveTask(exploreNet, pcs, unit[0], f.id, now) : null;
        // NEW ACHIEVEMENT (Jason, 2026-12-16): Explore has no GM, so it plays at once.
        if (done) { renderSheet(); showNetResult(exploreResult("done", done.task)); }
      }
      else if (op === "request") error = makeRequest(c, f.text, f.karma, now);
      else if (op === "price") error = answerPrice(c, f.pay);
      if (error) showNotice("The Network", error, "#ff3fa4");
    };
    return { act, redraw: renderSheet, clock: exploreClock };
  }
  return {
    act: (op, f) => lobbyClient.net(op, f).catch(() => showNotice("Not sent", "The GM's computer isn't reachable right now. Try again in a moment.", "#ff3fa4")),
    redraw: renderSheet,  // More Info, the answer box and messages at once; the GM's computer sends the new tasks back
    clock: () => lobbyClient.clockMs ?? 0,
  };
}
// Explore Features' Network results on this screen (Jason, 2026-12-16).
const exploreResult = (result, t, reason = "") => ({ result, task: t.text || t.teaser || "", karma: Number(t.karma) || 0, ...(t.yomi != null ? { yomi: Number(t.yomi) || 0 } : {}), ...(reason ? { reason } : {}) });
function exploreTimeouts(events) {
  for (const e of events || []) if (e.type === "timeout") showNetResult(exploreResult("fail", e.task, "Time ran out"));
}
// Explore Features: the clock keeps running (CLAIMED by others, timers) while the Network tab is open.
setInterval(() => {
  if (guest || ENCOUNTER || app.sheetTab !== "network" || !document.querySelector("#sheetBody .nw-app")) return;
  const pcs = explorePcs();
  const look = () => JSON.stringify(Object.values(pcs).map((x) => (x.netTasks || []).map((t) => t.status)));
  const before = look();
  exploreTimeouts(networkTick(exploreNet, pcs, exploreClock(), { online: Object.keys(pcs) }));
  if (look() !== before || document.querySelector("#sheetBody .nw-task.taken, #sheetBody .nw-task.expired")) renderSheet();
}, 5000);

// ---- Backstory (Network Profile, Jason 2026-11-30) ----
// Written from the backstory questions at creation (or by the player). The
// player edits their own freely; the GM reads it on the player's Network tab.
function backstoryHTML(c) {
  const mine = isMine(c);
  if (guest && !mine) return "";
  const text = (mine ? lobbyClient.character.backstory : c.backstory) || "";
  if (!text && !mine) return "";
  if (mine && app.backstoryEdit) {
    return `<section class="np-backstory"><h3>Backstory</h3>
      <textarea class="bs-edit" data-bs-edit maxlength="${BACKSTORY_MAX}" rows="14" aria-label="Your backstory">${escapeHtml(app.backstoryDraft ?? text)}</textarea>
      <div class="bs-edit-actions"><button type="button" class="chip-btn" data-bs-cancel>Cancel</button><button type="button" class="chip-btn go" data-bs-save>Save</button></div></section>`;
  }
  const body = text ? text.split(/\n{2,}/).map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("") : `<p class="np-bs-empty">No backstory yet.</p>`;
  return `<section class="np-backstory"><h3>Backstory</h3>${body}${mine ? `<button type="button" class="chip-btn" data-bs-open>${text ? "Edit backstory" : "Write a backstory"}</button>` : ""}</section>`;
}
function bindBackstory(box) {
  box.querySelector("[data-bs-open]")?.addEventListener("click", () => { app.backstoryEdit = true; renderSheet(); box.querySelector("[data-bs-edit]")?.focus(); });
  // A lobby update redraws the sheet: the draft survives it.
  box.querySelector("[data-bs-edit]")?.addEventListener("input", (e) => { app.backstoryDraft = e.target.value; });
  box.querySelector("[data-bs-cancel]")?.addEventListener("click", () => { app.backstoryEdit = false; app.backstoryDraft = null; renderSheet(); });
  box.querySelector("[data-bs-save]")?.addEventListener("click", () => {
    const text = box.querySelector("[data-bs-edit]").value;
    lobbyClient.setBackstory(text)
      .then(() => { lobbyClient.character.backstory = text; app.backstoryEdit = false; app.backstoryDraft = null; renderSheet(); showNotice("Backstory saved", "Your backstory is updated on your Network Profile.", "#4ade80"); })
      .catch(() => showNotice("Not saved", "The GM's computer isn't reachable right now. Try again in a moment.", "#ff3fa4"));
  });
}
