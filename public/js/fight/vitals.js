// The Vitals tab: live demonstrations at the character's real timings.
// Split out of main.js (2026-11-29) so each part of the fight screen is its
// own smaller file; the code itself is unchanged.
import { attributeOptions } from "../engine/advancement.js";
import { armorTrack } from "../engine/armor.js";
import { fmt } from "../engine/combat.js";
import { ATTRIBUTES, CONFIG, SHEET_REVEAL, attributeKeys } from "../engine/config.js";
import { skillFamily } from "../engine/creation.js";
import { ratingForDice } from "../engine/dice.js";
import { MAX_TIER, insightTier, insightInt } from "../engine/insight.js";
import { attributeDice, rollingDice, skillLevel, attributeRating, commandWindowSeconds, corePenalty, decisionSpeed, exertionMax, hpThreshold, coreThreshold, moveSpeed, tankyThreshold } from "../engine/rules.js";
import { averageOf, chanceOf, checkSpread, deathSavesAhead } from "../engine/odds.js";
import { canRest } from "../engine/rest.js";
import { wornArmor } from "../engine/shop.js";
import { ATTRIBUTE_COLORS } from "../ui/attrcolors.js";
import { armorChipsHTML } from "../ui/cartmart.js";
import { poiseMax } from "../engine/abilities.js";
import { extraLeft } from "../engine/extrastability.js";
import { sixOver } from "../engine/sixball.js";
import { markIconSVG } from "../ui/rings.js";
import { attrNum } from "./actionstab.js";
import { thresholdFx, corePenaltyFx, exertionFx, decisionFx, commandWindowFx, moveFx, v as fxv, fx } from "./formulas.js";
import { $, app, combat, guest, isMine, lobbyClient, map } from "../main.js";
// ---------- Vitals tab: live demonstrations at the character's real timings ----------
export const DEMO_HEX_R = 17;
export const DEMO_HEXES = 10;

// Exertion meter copied from the Spaceship Architect sheet (exertionMeterMarkup):
// at least 5 slots; slots beyond the maximum are dimmed.
export function exertionMeterHTML(current, maximum) {
  const slots = Math.max(5, maximum);
  return Array.from({ length: slots }, (_, i) => {
    const capacity = i < maximum;
    const filled = capacity && i < current;
    return `<span class="exertion-unit ${capacity ? "has-capacity" : "inactive"} ${filled ? "filled" : ""}" aria-hidden="true"><span class="exertion-charge"></span><span class="exertion-capacity"></span></span>`;
  }).join("");
}

// What the Health Threshold would become after each Health purchase, so a
// player can see which one helps most (e.g. growing a die beats adding one).
export function thresholdChoices(c) {
  const hth = c.attributes.HTH;
  if (!hth?.visible) return [];
  return attributeOptions(c, "HTH").map((o) => {
    const dice = o.type === "die-add" ? [...hth.dice, 4] : hth.dice.map((d, i) => (i === o.index ? d + 2 : d));
    const rating = ratingForDice(dice);
    return { label: o.type === "die-add" ? "+d4" : `d${o.from}→d${o.to}`, cost: o.cost, rating, largest: Math.max(...dice), threshold: hpThreshold({ ...c, attributes: { ...c.attributes, HTH: { ...hth, dice } } }) };
  });
}

// Small "how it's worked out" lines under each vital (Jason: the system's
// nuances should be on the sheet for players who look for them).
export const calc = (html) => `<small class="calc">${html}</small>`;

// The GM's view of an NPC in a fight: Poise left, and a tiny button that stops the NPC from spending it by itself
// (Jason, 2026-12-24: "a veeery tiny toggle the GM can click 'Turn off Poise'... tactically spend poise in epic boss battles").
export function npcPoiseHTML(c) {
  const unit = !guest && c.team === "npc" ? combat.state.units.find((u) => u.character === c) : null;
  const max = unit ? poiseMax(c) : 0;
  if (!max) return "";
  const left = combat.poiseLeft(unit);
  return `<div class="npc-poise"><span>Poise <b>${"◆".repeat(left)}${"◇".repeat(Math.max(0, max - left))}</b></span>
    <button type="button" data-poise-toggle title="${c.poiseManual ? "You're asked each time. Turn on: they spend it by themselves again." : "They spend it by themselves. Turn off: you're asked each time instead."}">${c.poiseManual ? "Turn on Poise" : "Turn off Poise"}</button></div>`;
}

export function vitalsHTML(c) {
  const lostS = CONFIG.stabilityMarks - c.hp.stability;
  const lostC = CONFIG.coreMarks - c.hp.core;
  // A boss's extra Stability (extrastability.js): how many are left, over the usual rows.
  const six = c.sixBall ? sixOver(c) : null; // the Existential 6 Ball, on the next one
  const marks = `${extraLeft(c) ? `<span class="mark-row extra">${markIconSVG(six === "extra" ? "six" : "S")}<b>+${extraLeft(c)}</b></span>` : ""}<span class="mark-row">${Array.from({ length: CONFIG.stabilityMarks }, (_, i) => markIconSVG(six === "S" && i === c.hp.stability - 1 ? "six" : "S", i >= c.hp.stability)).join("")}</span>
    <span class="mark-row">${Array.from({ length: CONFIG.coreMarks }, (_, i) => markIconSVG(six === "C" && i === c.hp.core - 1 ? "six" : "C", i >= c.hp.core)).join("")}</span>`;
  const fillSeconds = CONFIG.atbThreshold / Math.max(0.01, decisionSpeed(c));
  const baseCommand = commandWindowSeconds(c);
  const cwBonus = combat.state.commandWindowBonus || 0;
  const command = baseCommand + cwBonus;
  const speed = moveSpeed(c);
  const hthShown = c.attributes.HTH?.visible;
  const hth = attributeRating(c, "HTH");
  const hthDice = attributeDice(c, "HTH");
  const largest = Math.max(...hthDice);
  const threshold = hpThreshold(c);
  const core = coreThreshold(c);
  const t = threshold ?? 1;
  // Race starting Abilities (Jason, 2026-12-07): Nordic Flaxen ×2, Grey's Core ✕ marks at half.
  const raceLine = c.race === "Nordic Flaxen" ? calc(`Nordic Flaxen: your Threshold is doubled, for Stability ○ and Core ✕ alike.`)
    : core !== threshold ? calc(`Grey: your Core ✕ marks take only <b>${core ?? 1}</b> damage each (half, rounded up).`) : "";
  const example = t * 2 + 1;
  const resilience = c.skills.Resilience || 0;
  const choices = thresholdChoices(c);
  // Insight: how much of the math this viewer's INT reveals (see engine/insight.js).
  const tier = viewerTier(c);
  const at = (n, html) => (tier >= n ? html : "");
  const thresholdBlock = hthShown
    ? `<div class="vital-head"><strong>Threshold</strong><span>${attrNum("HTH", threshold)} damage per mark${core !== threshold ? ` · ✕ ${core}` : ""}</span></div>${raceLine}
      ${calc(`Each mark absorbs up to ${threshold} damage. Stability ○ marks break first, then Core ✕.${at(1, ` ${feeds("HTH")}`)}`)}
      ${at(4, thresholdFx(c))}
      ${at(4, choices.length ? `<div class="what-if fx">${choices.map((o) => `<span>${o.label} ·${o.cost}xp → ${fxv("HTH", "HTH", o.rating)} T=<b>${o.threshold}</b></span>`).join("")}</div>` : "")}`
    : `<div class="vital-head"><strong>Threshold</strong><span>${t} damage per mark</span></div>${raceLine}
      ${calc("Every point of damage breaks one mark. Stability ○ marks break first, then Core ✕.")}`;
  const exertionMath = c.attributes.WIL?.visible
    ? tier >= 2 ? "" : at(1, `${feeds("WIL")}. `)
    : "";
  const rea = attributeRating(c, "REA");
  const init = c.skills.Initiative || 0;
  const { scale, offset, power, minimumSeconds } = CONFIG.decisionFill;
  const nextFill = Math.max(minimumSeconds, scale * Math.pow(rea + init + 1 + offset, -power));
  const intR = attributeRating(c, "INT");
  const aware = c.skills.Awareness || 0;
  const dex = attributeRating(c, "DEX");
  const ath = c.skills.Athletics || 0;
  // A straight row of pointy-top hexes (flat-top rotated 90°) so they line up horizontally.
  const w = Math.sqrt(3) * DEMO_HEX_R;
  const rowW = w * DEMO_HEXES + 8;
  const hexes = Array.from({ length: DEMO_HEXES }, (_, i) => {
    const cx = 4 + w / 2 + i * w;
    const pts = Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k + Math.PI / 6;
      return `${(cx + DEMO_HEX_R * Math.cos(a)).toFixed(1)},${(DEMO_HEX_R + 3 + DEMO_HEX_R * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
    return `<polygon class="mh" points="${pts}"/>`;
  }).join("");
  // Worn armor, in the order a hit meets it (before Stability and Core).
  const armor = armorTrack({ ...wornArmor(c), extra: null, six: null }); // a boss's extra Stability shows with the HP
  const armorIntact = armor.filter((pt) => !pt.broken).length;
  const armorBlock = armor.length
    ? `<div class="vital"><div class="vital-head"><strong>Armor</strong><span>${armorIntact} of ${armor.length} intact</span></div>
      <div class="armor-track">${armorChipsHTML(armor, { broken: true })}</div>
      ${viewerInt(c) >= SHEET_REVEAL.hpText ? calc("Hits meet your armor first: Chest, then Arms and Legs (Shields △ first, then Shells □), then Head, then Feet. □ Shell: a hit below its number is absorbed; at or above, it breaks and the rest carries on. △ Shield: at or above, it breaks and stops the rest of the hit. Broken armor stays broken until repaired.") : ""}</div>`
    : "";
  // INT reveals the sheet (SHEET_REVEAL; Jason, 2026-11-29): a low-INT player
  // sees the HP marks, Move and little else. The GM and Explore see it all.
  const int = viewerInt(c);
  const shows = (key) => int >= SHEET_REVEAL[key];
  // HP: Threshold and Core penalty live here, behind a tap (the text fades
  // out after 2 lines until it's opened).
  const thresholdText = thresholdBlock.replace(/^\s*<div class="vital-head">[\s\S]*?<\/div>/, "");
  const hpMore = `${calc(`${CONFIG.stabilityMarks + (c.extraStability?.max || 0)} Stability ○ and ${CONFIG.coreMarks} Core ✕. ${lostS || lostC || c.extraStability?.lost ? `Lost: ${lostS + (c.extraStability?.lost || 0)} ○, ${lostC} ✕.` : "None lost."} Lost marks stay lost from fight to fight until you rest.`)}
      <div class="hp-sub"><b>Threshold</b> <span>${hthShown ? `${attrNum("HTH", threshold)} damage per mark${core !== threshold ? ` · ✕ ${core}` : ""}` : `${t} damage per mark`}</span></div>${thresholdText}
      <div class="hp-sub"><b>${corePenalty(c) < 0 ? "Hurt Me More" : "Core penalty"}</b> <span>${corePenalty(c) ? `${corePenalty(c) > 0 ? "−" : "+"}${Math.abs(corePenalty(c))}` : "none"}</span></div>
      ${calc(`Lost ✕ Core marks make every roll you make worse, damage included. Spending any Exertion on a check, an attack or a Dodge ignores it for that roll (and that attack's damage).${at(1, ` ${feeds("Resilience")} cancels some of it.`)}`)}
      ${at(2, corePenaltyFx(c))}`;
  const hpBox = shows("hpText")
    ? `<div class="vital hp-vital ${app.hpOpen ? "open" : ""}" data-hp-toggle role="button" tabindex="0" aria-expanded="${Boolean(app.hpOpen)}"><div class="vital-head"><strong>HP</strong><span>${c.hp.stability + extraLeft(c)} ○ · ${c.hp.core} ✕</span></div>
      <div class="marks">${marks}</div>
      <div class="hp-more">${hpMore}</div>${app.hpOpen ? "" : `<small class="hp-more-hint">tap for more</small>`}</div>`
    // Low INT: the marks, plus the Threshold once Health is unlocked (Jason, 2026-11-30).
    : `<div class="vital"><div class="vital-head"><strong>HP</strong></div><div class="marks">${marks}</div>${hthShown ? `<div class="hp-sub"><b>Threshold</b> <span>${attrNum("HTH", threshold)}</span></div>` : ""}</div>`;
  // Exertion shows once the character has some (it comes with Willpower);
  // INT 4 adds its numbers and text. Rest sits under it (Willpower 4, the
  // player's own sheet in a game room).
  const restBtn = canRest(c) && isMine(c)
    ? `<button type="button" class="chip-btn rest-btn" data-rest>Rest</button>` : "";
  const exertionBox = exertionMax(c) > 0 ? `<div class="vital"><div class="vital-head"><strong>Exertion</strong>${shows("exertion") ? `<span>${c.exertion.current}/${c.exertion.max}</span>` : ""}</div>
      <div class="exertion-meter" aria-label="Exertion ${c.exertion.current} of ${c.exertion.max}">${exertionMeterHTML(c.exertion.current, c.exertion.max)}</div>
      ${shows("exertion") ? calc(`${exertionMath}Each point adds a d12 to a To-Hit roll, a Dodge or any other check, and ignores the Core penalty for that roll. Spent Exertion stays spent until you rest.`) : ""}${shows("exertion") ? at(2, exertionFx(c)) : ""}${restBtn}</div>` : "";
  const decisionBox = shows("decision") ? `<div class="vital"><div class="vital-head"><strong>Decision speed</strong><span>fills in ${fmt(fillSeconds, 1)}s</span></div>
      <div class="vital-meter fill"><div data-vital="decision"></div><span class="readout" data-vital="decisionText"></span></div>
      ${calc(`How long until you can act again. Shown at real speed.${at(1, ` ${feeds("REA", "Initiative")}`)}`)}
      ${at(3, fx(`+1 ${fxv("REA", "REA", "↑")}|${fxv("Initiative", "Ini", "↑")} → ${fmt(nextFill, 2)}s`))}${at(5, decisionFx(c))}</div>` : "";
  const commandBox = shows("command") ? `<div class="vital"><div class="vital-head"><strong>Command Window</strong><span>${c.team === "pc" ? `${command}s to choose` : "no time limit"}</span></div>
      ${c.team === "pc" ? `<div class="vital-meter drain"><div data-vital="command"></div><span class="readout" data-vital="commandText"></span></div>` : ""}
      ${calc(c.team === "pc"
        ? `When your Decision meter fills, the fight freezes and this timer starts. It is how long you have, in real seconds, to pick your action. Pick in time and the fight carries on from where it stopped. If the timer runs out, the fight starts moving again at ${CONFIG.expiredCommandSlowdown}× speed; you can still pick until the next thing happens in the fight, and then your turn is lost and your Decision meter starts over. Holding saves the time you have left for when you resume.${at(1, ` ${feeds("INT", "Awareness")}`)}`
        : "When this character's Decision meter fills, the fight freezes while the GM picks their action. There is no timer: the fight waits as long as the GM needs.")}
      ${c.team === "pc" && cwBonus ? calc(`Includes the GM's bonus: +${cwBonus}s for every PC.`) : ""}
      ${c.team === "pc" ? at(2, commandWindowFx(c, cwBonus)) : ""}</div>` : "";
  const moveText = shows("moveText");
  return `${armorBlock}
    ${hpBox}
    ${npcPoiseHTML(c)}
    ${tier >= 7 ? deathSaveBoxHTML(c) : ""}
    ${exertionBox}
    ${decisionBox}
    ${commandBox}
    ${tier >= 6 ? oddsBoxHTML(c) : ""}
    <div class="vital"><div class="vital-head"><strong>Move Speed${moveText ? ` ${speed}` : ""}</strong>${moveText ? `<span>${fmt(CONFIG.secondsPerMoveSpeed / speed, 2)}s per hex</span>` : ""}</div>
      <svg class="move-demo" viewBox="0 0 ${rowW.toFixed(1)} ${DEMO_HEX_R * 2 + 6}">${hexes}
        <g data-vital="walker"><g transform="rotate(0)"><svg x="-14" y="-14" width="28" height="28" viewBox="0 0 64 64" overflow="hidden" data-vital="walkerFrame"><image href="assets/sprites/${c.sprite}-256x64.png" width="256" height="64" preserveAspectRatio="none"/></svg></g></g>
      </svg>
      ${moveText ? calc(`Walking ten hexes at real speed.${at(1, ` ${feeds("DEX", "Athletics")}`)}`) : ""}
      ${moveText ? at(2, moveFx(c)) : ""}</div>`;
}

export const percent = (p) => (p <= 0 ? "0%" : p >= 1 ? "100%" : p < 0.01 ? "<1%" : p > 0.99 ? ">99%" : `${Math.round(p * 100)}%`);

// Insight "The odds" (INT 8): what each unlocked Attribute's dice usually roll.
export function oddsBoxHTML(c) {
  const keys = attributeKeys(c).filter((k) => c.attributes[k]?.visible);
  if (!keys.length) return "";
  const rows = keys.map((k) => {
    const spread = checkSpread(c, k);
    return `<tr><th>${attrNum(k, k)}</th><td><b>${fmt(averageOf(spread), 1)}</b></td>${[10, 15, 20].map((n) => `<td>${percent(chanceOf(spread, n))}</td>`).join("")}</tr>`;
  }).join("");
  return `<div class="vital"><div class="vital-head"><strong>The odds</strong></div>
      <table class="insight-table"><thead><tr><th></th><th>average</th><th>10+</th><th>15+</th><th>20+</th></tr></thead><tbody>${rows}</tbody></table>
      ${calc("Your dice alone, keeping the two highest. A Skill adds its level on top: with a Skill of 3, look for 3 less than the number you need.")}</div>`;
}

// Insight "Cheating death" (INT 9): the death saves ahead. Willpower still hidden: no chance to live shown.
export function deathSaveBoxHTML(c) {
  const known = Boolean(c.attributes.WIL?.visible);
  const resist = skillLevel(c, "Resist Death");
  const rows = deathSavesAhead(c).map((s, i) => `<tr><th>${i ? `+${i}` : "next"}</th><td>${s.wait}s</td><td>${s.difficulty}+</td>${known ? `<td><b>${percent(s.chance)}</b></td>` : ""}</tr>`).join("");
  return `<div class="vital"><div class="vital-head"><strong>Death saves</strong><span>${c.deathSaves ? `${c.deathSaves} rolled so far` : "none rolled"}</span></div>
      <table class="insight-table"><thead><tr><th></th><th>time left</th><th>you need</th>${known ? "<th>you live</th>" : ""}</tr></thead><tbody>${rows}</tbody></table>
      ${calc(`If your last ✕ Core mark goes, you have this long to be healed before you roll ${known ? `Willpower ${attrNum("WIL", rollingDice(c, "WIL").map((d) => `d${d}`).join(" + "))} (two highest)` : "Willpower"} + Resist Death ${resist} × 2. Every death save you ever roll makes the next one shorter and harder. It never resets.`)}</div>`;
}

// Is this the viewer's own character? On a player's device: their lobby
// character, or (right after a reload mid-fight, before the lobby data
// arrives) the fighter they're seated as.
export function ownSheet(c) {
  if (!guest || !c) return false;
  return lobbyClient?.character ? isMine(c) : c.id === guest.seat;
}

// The INT the sheet counts for its viewer: a player's own character's INT
// (0 while hidden) on their own phone; everything (99) for the GM and Explore.
export function viewerInt(c) {
  return ownSheet(c) ? insightInt(c) : 99; // held back until a Milestone or session (Jason, 2026-12-11)
}

// How much of the system's math a sheet shows (engine/insight.js). A phone
// player sees what their own character's INT reveals; the GM and Explore
// Features see everything.
export function viewerTier(c) {
  return ownSheet(c) ? insightTier(c) : MAX_TIER;
}

// "← HTH + Resilience": what feeds a value, each in its Attribute's colour
// (a Skill takes its governing Attribute's colour).
export function feeds(...names) {
  const tag = (n) => {
    const key = ATTRIBUTES.includes(n) ? n : skillFamily(n);
    return `<span class="attr-num" style="color:${ATTRIBUTE_COLORS[key]}">${n}</span>`;
  };
  return `<span class="feeds">← ${names.map(tag).join(" + ")}</span>`;
}
