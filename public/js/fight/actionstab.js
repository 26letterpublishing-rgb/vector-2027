// The Actions & Abilities tab: phase maths, weapons, Custom Strikes, Abilities.
// Split out of main.js (2026-11-29) so each part of the fight screen is its
// own smaller file; the code itself is unchanged.
import { milestoneForecast, poolLeanings, poolSources } from "../engine/abilitypool.js";
import { STRIKE_RULES, abilityInfo, ownsAbility, savedStrikes, strikeEffects, ABILITY_SECTIONS, SECTIONS_AT, abilitySection, SUPERIOR_COST, REVERED_COST } from "../engine/abilities.js";
import { ATTRIBUTES } from "../engine/config.js";
import { app } from "../main.js";
import { diceText, fmt } from "../engine/combat.js";
import { ABILITIES_REVEAL, ACTIONS, CONFIG, DETAIN_RULES, DISARM_RULES, GUN_RULES, PRONE_RULES, ROCKET_RULES, TACKLE_RULES, WEAPONS, WRESTLE_NEEDS } from "../engine/config.js";
import { averageDamage, punchDice } from "../engine/odds.js";
import { actionTiming, aimSecondsFor, attributeDice, rollingDice, attributeRating, canAim, drawSecondsOf, gunTiming, moveSpeed, phaseShareOff, reloadSecondsOf, skillLevel } from "../engine/rules.js";
import { CARRY_SLOTS, HOLSTER_NAMES, colorName, ammoCount, catalogItem, diceLabel, holsteredGuns, reachLabel } from "../engine/shop.js";
import { ATTRIBUTE_COLORS } from "../ui/attrcolors.js";
import { cartMartArt } from "../ui/cartmart.js";
import { bmArtURL } from "../ui/blackmarket.js";
import { escapeHtml } from "../ui/history.js";
import { REROLL_COST } from "../ui/rollconfirm.js";
import { MAGIC_8, eightActive, revCost } from "../engine/magic8.js";
import { BALL_15, poolActive } from "../engine/poolballs.js";
import { eightCardHTML, fameCardHTML, tokenCardHTML, logoCardHTML } from "../ui/magic8card.js";
import { GOLDEN_TOKEN } from "../engine/goldentoken.js";
import { FULL_MOON, moonNow } from "../engine/moon.js";
import { LOGO_BALL } from "../engine/secretballs.js";
import { nextPool } from "../engine/tokenpool.js";
import { PHASE_COLORS } from "../ui/stopwatch.js";
import { armorSeconds } from "./equipment.js";
import { calc, feeds, percent, viewerInt, viewerTier } from "./vitals.js";
import { phaseFx, multFx } from "./formulas.js";
import { raceAbilityHTML } from "./shapeshift.js";
import { abilityWatch, watchHTML, weaponWatch } from "./actionwatches.js";

// What this tab shows the viewer (ABILITIES_REVEAL): reveal(c).times etc.
// The point math (INT 7) waits for its own Insight.
function reveal(c) {
  const int = viewerInt(c);
  return { times: int >= ABILITIES_REVEAL.times, rows: int >= ABILITIES_REVEAL.rows, all: int >= ABILITIES_REVEAL.all, tier: viewerTier(c) };
}
// Below INT 5: no small explanation text; below INT 3: no numbers either.
function trimmed(c, html) {
  const r = reveal(c);
  let out = r.all ? html : html.replace(/<small class="calc">[\s\S]*?<\/small>/g, "");
  if (!r.times) out = out.replace(/<b>[\s\S]*?<\/b>/g, "");
  return out;
}
import { $, combat, map } from "../main.js";
// ---------- Actions & Abilities tab ----------
// Each phase shows the 235-point math that produces its time.
export function phaseMathHTML(c, phase) {
  const spec = ACTIONS.punch.phases[phase];
  const { pointsPerAttributeLevel: pa, pointsPerSkillLevel: ps, benchmarkPoints: bp, minimumSeconds: min } = CONFIG.phaseReduction;
  const a = attributeRating(c, spec.attribute);
  const s = c.skills[spec.skill] ?? 0;
  const points = pa * (a - 1) + ps * Math.max(0, s - 1);
  // A share of the phase (2026-11-28): 235 points = 99.5% off.
  const share = phaseShareOff(points);
  const reduction = spec.base * share;
  const raw = spec.base - reduction;
  const final = Math.max(min, raw);
  const floored = raw < min;
  const label = { preparation: "Preparation", execution: "Execution", recovery: "Recovery" }[phase];
  const tier = reveal(c).tier;
  // INT 3 shows what drives each phase; INT 7 the full point math.
  return `<div class="phase-math">
    <div class="pm-head"><i style="background:${PHASE_COLORS[phase]}"></i>${label}<span>${tier >= 1 ? `${spec.attribute} ${attrNum(spec.attribute, a)} · ${spec.skill} ${s}` : ""}</span><b>${fmt(final, 3)}s</b></div>
    ${tier >= 5 ? `<div class="pm-line fx">${phaseFx(c, spec)}</div>` : ""}
  </div>`;
}

// A number that comes from an Attribute, shown in that Attribute's colour
// (Jason: "show those numbers in the same color as that attribute").
export const attrNum = (key, text) => `<span class="attr-num" style="color:${ATTRIBUTE_COLORS[key]}">${text}</span>`;

// Reverence, as Spaceship Architect shows it: a heading with the count and a
// row of 10 slots. Only once the GM has awarded the first point.
export function reverenceCardHTML(c) {
  if (!c.reverenceUnlocked) return "";
  const r = c.reverence || 0;
  const slots = Array.from({ length: 10 }, (_, i) => `<span class="reverence-slot ${i < r ? "filled" : ""}"></span>`).join("");
  return `<div class="reverence-card" aria-label="Reverence ${r}">
    <div class="reverence-heading"><span>Reverence</span><strong>${r}</strong></div>
    <div class="reverence-meter" aria-hidden="true">${slots}</div>
    <small class="reverence-note">Spend ${revCost(c, REROLL_COST)} to reroll all the dice of a roll (Exertion dice too). ${r >= revCost(c, REROLL_COST) ? "You can reroll." : `You need ${revCost(c, REROLL_COST)} to reroll.`} Only the GM awards it.</small>
    ${ownsAbility(c, "ge:superior-reverence") ? `<button type="button" class="chip-btn" data-superior ${r < revCost(c, SUPERIOR_COST) || c.superiorUsed ? "disabled" : ""}>${c.superiorUsed ? "Superior Reverence: used this session" : `Superior Reverence: spend ${revCost(c, SUPERIOR_COST)} for a Milestone`}</button>` : ""}
    ${ownsAbility(c, "revered-advancement") ? `<button type="button" class="chip-btn" data-revered ${r < revCost(c, REVERED_COST) ? "disabled" : ""}>Revered Advancement: spend ${revCost(c, REVERED_COST)} for a Milestone</button>` : ""}
  </div>`;
}

// Insight "The odds" (INT 8) and "Damage over time" (INT 10): an attack's average damage, and that per second.
function averageRowsHTML(c, dice, mult, seconds) {
  const { tier } = reveal(c);
  if (tier < 6) return "";
  const average = averageDamage(c, dice, mult);
  return `<div>Average damage <b>${fmt(average, 1)}</b><small class="calc">A plain hit: no critical, and the target is between actions.</small></div>
          ${tier >= 8 ? `<div>Damage per second <b>${fmt(average / seconds, 2)}</b><small class="calc">${fmt(average, 1)} ÷ ${fmt(seconds, 2)}s, from Preparation to the end of Recovery, if every attack hits.</small></div>` : ""}`;
}
// Insight "Attack matchups" (INT 11): what the target is doing when the attack lands.
export function matchupsHTML() {
  const times = { decision: "Deciding", preparation: "Preparation", execution: "Execution", recovery: "Recovery" };
  const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0");
  const rows = Object.entries(times).map(([phase, name]) => `<tr><th>${name}</th><td>${signed(CONFIG.dodgeModifierByPhase[phase])}${phase === "recovery" ? "*" : ""}</td><td><b>×${CONFIG.damageMultiplierByPhase[phase]}</b></td></tr>`).join("");
  return `<div class="vital"><div class="vital-head"><strong>Attack matchups</strong></div>
      <table class="insight-table"><thead><tr><th>your target is in</th><th>their Dodge</th><th>your damage</th></tr></thead><tbody>${rows}</tbody></table>
      ${calc("* In Recovery they also lose their highest die. What counts is what they're doing when your attack lands, not when you start it. The same goes for you when you're the target.")}</div>`;
}

export function actionsHTML(c) {
  const punch = actionTiming(c, "punch");
  const impact = punch.preparation.seconds + punch.execution.seconds;
  const str = attributeRating(c, "STR");
  const dexDice = diceText(rollingDice(c, "DEX"));
  const strDice = diceText(attributeDice(c, "STR"));
  const melee = c.skills.Melee ?? 0;
  const mult = 1 + 0.1 * str * (str - 1);
  const adv = ACTIONS.punch.toHitAdvantage;
  const r = reveal(c);
  const tier = r.tier;
  // INT 1-2 the stopwatch; INT 3 the times; INT 4 To-Hit, Damage, Reach; INT 5
  // the explanations (ABILITIES_REVEAL); INT 7 the point math and the multiplier's formula.
  return `${reverenceCardHTML(c)}
    <div class="vital"><div class="vital-head"><strong>Punch</strong>${r.times ? `<span>${fmt(punch.total, 2)}s total · lands at ${fmt(impact, 2)}s</span>` : ""}</div>
      <div class="punch-demo"><svg viewBox="0 -22 100 122" data-vital="punch"></svg>
        ${r.rows ? `<div class="rows">
          <div>To-Hit <b>DEX ${attrNum("DEX", dexDice)} + Melee ${attrNum("DEX", melee)} + ${adv}</b>
            ${r.all ? `<small class="calc">roll ${attrNum("DEX", dexDice)}${attributeDice(c, "DEX").length >= 3 ? ", keep the two highest," : ""} + Melee ${attrNum("DEX", melee)} + Punch ${adv}</small>` : ""}</div>
          <div>Damage <b>STR ${attrNum("STR", strDice)} × ${attrNum("STR", fmt(mult, 1))}</b>
            ${tier >= 5 ? `<small class="calc fx">${multFx("STR", str)}</small>` : ""}</div>
          <div>Reach <b>same or adjacent hex</b></div>
          ${averageRowsHTML(c, punchDice(c), mult, punch.total)}
          ${r.all ? `<small>Second hand runs at real speed and pauses where the punch lands.</small>` : ""}</div>` : ""}</div>
      ${r.times ? `${phaseMathHTML(c, "preparation")}${phaseMathHTML(c, "execution")}${phaseMathHTML(c, "recovery")}` : ""}
      ${tier >= 5 ? `<small class="fx">${CONFIG.phaseReduction.pointsPerAttributeLevel}/Attr↑ · ${CONFIG.phaseReduction.pointsPerSkillLevel}/Skill↑ · ${CONFIG.phaseReduction.benchmarkPoints}pts ⇒ −99.5% · ≥${CONFIG.phaseReduction.minimumSeconds}s</small>` : ""}</div>
    ${tier >= 9 ? matchupsHTML() : ""}
    ${moveCardHTML(c)}
    ${weaponCardsHTML(c)}
    ${otherActionsHTML(c)}
    ${customStrikesHTML(c)}
    ${raceAbilityHTML(c)}
    ${abilitiesHTML(c)}`;
}

// Custom Strikes: the saved moves (built and saved in the Punch or blade window).
export function customStrikesHTML(c) {
  if (!ownsAbility(c, "custom-strikes")) return "";
  const moves = savedStrikes(c);
  const pct = (v) => `${v > 0 ? "+" : ""}${v * 10}%`;
  const rows = moves.map((m, i) => {
    const fx = strikeEffects(m);
    const base = actionTiming(c, "punch");
    const total = ["preparation", "execution", "recovery"].reduce((s, ph) => s + base[ph].seconds * fx.factor[ph], 0);
    return `<div class="strike-saved"><span><b>${escapeHtml(m.name || `Move ${i + 1}`)}</b><small>Wind-up ${pct(m.prep)} · Swing ${pct(m.exec)} · Follow-through ${pct(m.rec)}</small></span>
      <span class="strike-fx">${fx.toHit >= 0 ? "+" : ""}${fx.toHit} To-Hit · ×${fmt(fx.damage, 1)} dmg · Punch ${fmt(total, 1)}s</span>
      <button type="button" class="chip-btn" data-strike-del="${i}" aria-label="Delete ${escapeHtml(m.name || "move")}">✕</button></div>`;
  }).join("");
  return `<div class="vital"><div class="vital-head"><strong>Custom Strikes</strong><span>${moves.length} of ${STRIKE_RULES.maxSaved} saved</span></div>
    ${rows || `<small>No saved moves yet.</small>`}
    <small>Build a move in the Melee (Punch) or blade window: Wind-up ±1 To-Hit per 10%, Swing ±×0.1 damage per 10%, and a big bonus needs at least as much Follow-through. Save it there with a name. It works with every melee weapon, stretching that weapon's own times.</small></div>`;
}

// Every gun the character owns gets a card on this tab (Jason, 2026-11-28:
// "When characters have new weapons and combat actions those need to be
// displayed in that tab").
export function weaponCardsHTML(c) {
  const guns = (c.items || []).filter((i) => i.uid && i.weapon && WEAPONS[i.weapon]);
  const holsters = holsteredGuns(c);
  const where = (uid) => { const slot = CARRY_SLOTS.find((s) => holsters[s]?.uid === uid); return slot ? `carried · ${HOLSTER_NAMES[slot].toLowerCase()}` : "in your bag (put it on to use it)"; };
  const signed = (n) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n)}`;
  const per = attributeRating(c, "PER");
  const perMult = 1 + 0.1 * per * (per - 1);
  const str = attributeRating(c, "STR");
  const strMult = 1 + 0.1 * str * (str - 1);
  return guns.map((item) => {
    const w = WEAPONS[item.weapon];
    const t = gunTiming(c, w);
    const aims = canAim(c) ? [1, 2, 3, 4].map((a) => `×${a} ${fmt(gunTiming(c, w, { aims: a }).total, 1)}s`).join(" · ") : "";
    const dice = diceLabel(w.damageDice);
    const pic = w.blackMarket ? `<img class="bm-equip-art" src="${bmArtURL(w.name, 3)}" alt="">` : cartMartArt(catalogItem(item.weapon), item.color || undefined); // Black Market weapons: their pixel picture
    const name = `${escapeHtml(item.color ? `${colorName(item.color)} ` : "")}${escapeHtml(w.name)}`;
    const timing = `<div>Timing <b>Prep ${fmt(t.preparation.seconds, 2)}s · Exec ${fmt(t.execution.seconds, 2)}s · Rec ${fmt(t.recovery.seconds, 2)}s</b><small class="calc">Not in hand yet: +${drawSecondsOf(w)}s Preparation to draw it (or Draw it first) · ${where(item.uid)}.</small></div>`;
    const special = w.special ? `<div>Special <b>${escapeHtml(w.special)}</b></div>` : "";
    // The Katana: Slash takes the place of Punch.
    const rv = reveal(c);
    const head = (title) => `<div class="vital-head"><strong>${pic}${title}</strong>${rv.times ? `<span>${fmt(t.total, 2)}s · lands at ${fmt(t.preparation.seconds + t.execution.seconds, 2)}s</span>` : ""}</div>`;
    // INT 1-3: the weapon's name (and its times at INT 3); its rows at INT 4.
    const watch = watchHTML(weaponWatch(c, w), rv.times);
    if (!rv.rows) return `<div class="vital weapon-card">${head(w.kind === "melee" ? `Slash · ${name}` : `${w.splash ? "Fire Rocket" : "Fire Gun"} · ${name}`)}${watch}</div>`;
    if (w.kind === "melee") {
      return trimmed(c, `<div class="vital weapon-card"><div class="vital-head"><strong>${pic}Slash · ${name}</strong><span>${fmt(t.total, 2)}s · lands at ${fmt(t.preparation.seconds + t.execution.seconds, 2)}s</span></div>${watch}
        <div class="rows">${timing}
          <div>To-Hit <b>DEX ${attrNum("DEX", diceText(rollingDice(c, "DEX")))} + Melee ${c.skills?.Melee || 0} ${signed(w.toHit)}</b><small class="calc">Reach: ${reachLabel(w)}, within 1 level. Carrying it replaces Punch.</small></div>
          <div>Damage <b>${dice} × ${attrNum("STR", fmt(strMult, 1))} STR (two hands)</b><small class="calc">${w.hands === 2 ? "Two hands only." : `One hand: ${diceLabel(w.oneHandDice || w.damageDice)}.`}${w.critExtra ? ` A critical adds ×${w.critExtra} on top of the ×2.` : ""}</small></div>
          ${averageRowsHTML(c, w.damageDice, strMult, t.total)}
          ${special}</div></div>`);
    }
    const action = w.splash ? "Fire Rocket" : "Fire Gun";
    const hands = w.hands === 2 ? "Two hands only" : `One hand ${w.oneHandMod ? signed(w.oneHandMod) : "no change"} · two hands ${w.twoHandBonus ? signed(w.twoHandBonus) : "no change"}`;
    return trimmed(c, `<div class="vital weapon-card"><div class="vital-head"><strong>${pic}${action} · ${name}</strong><span>${fmt(t.total, 2)}s · lands at ${fmt(t.preparation.seconds + t.execution.seconds, 2)}s</span></div>${watch}
      <div class="rows">${timing}
        <div>To-Hit <b>DEX ${attrNum("DEX", diceText(rollingDice(c, "DEX")))} + ${w.skill || "Firearms"} ${c.skills?.[w.skill || "Firearms"] || 0} ${signed(w.toHit)} ${w.splash ? `vs ${ROCKET_RULES.targetNumber}` : "gun"}</b><small class="calc">${hands} · −1 per ${w.range} hex${w.range === 1 ? "" : "es"} between you and the target</small></div>
        <div>Damage <b>${dice} × ${attrNum("PER", fmt(perMult, 1))} PER${w.splash ? " · blast" : ""}</b></div>
        ${averageRowsHTML(c, w.damageDice, perMult, t.total)}
        ${w.burst ? `<div>3-Round Burst <b>+${w.burst.toHit} To-Hit · Recovery ×${w.burst.recoveryFactor}</b><small class="calc">Uses 3 rounds; multipliers keep half their bonus; hits 3 times if the Dodge misses by 6+, twice by 2-5, once by 0-1.</small></div>` : ""}
        <div>Aim <b>+${w.aimBonus} To-Hit and +1 PER die each, +${aimSecondsFor(c)}s Prep</b><small class="calc">${aims}</small></div>
        <div>Magazine <b>${item.mag ?? 0}/${w.magazine} ${escapeHtml(w.ammo)} · ${ammoCount(c, w.ammo)} spare</b><small class="calc">Reload ${reloadSecondsOf(w)}s (counts as Recovery)</small></div>
        ${special}
      </div></div>`);
  }).join("");
}

// Move (Jason, 2026-11-29): its own card with a stopwatch, like Punch.
export function moveCardHTML(c) {
  const speed = moveSpeed(c);
  const perHex = CONFIG.secondsPerMoveSpeed / speed;
  const r = reveal(c);
  return `<div class="vital"><div class="vital-head"><strong>Move</strong>${r.times ? `<span>${fmt(perHex, 2)}s per hex</span>` : ""}</div>
      <div class="punch-demo"><svg viewBox="0 -22 100 122" data-vital="move"></svg>
        ${r.rows ? `<div class="rows">
          <div>Move Speed <b>${speed}</b></div>
          <div>One hex <b>${fmt(perHex, 2)}s</b></div>
          ${r.all ? `<small>Tap Move, then a hex: in a straight line or around walls. The stopwatch shows one hex.</small>` : ""}</div>` : ""}</div></div>`;
}

// The other combat options and what they cost. Only what this character can
// actually do (Jason, 2026-11-29): Hold after the first Milestone, Armor once
// they own some, Draw and Reload with a gun, Prone and Tackle when unlocked.
export function otherActionsHTML(c) {
  const hasGun = (c.items || []).some((i) => i.weapon && WEAPONS[i.weapon]);
  const hasArmor = (c.items || []).some((i) => i.uid && Array.isArray(i.points) && i.points.length && !i.weapon && !i.mech);
  const rows = [
    hasGun ? `<div>Draw <b>${GUN_RULES.drawSeconds}s (UltraLight 0.25s) · counts as Recovery</b><small class="calc">Get a holstered gun into your hand early, so Fire Gun skips the draw time.</small></div>` : "",
    hasGun ? `<div>Put Away <b>same time as Draw · counts as Recovery</b><small class="calc">Puts what you're holding back where it's carried, so your hands are free.</small></div>` : "",
    hasGun ? `<div>Reload <b>${GUN_RULES.reloadSeconds}s · counts as Recovery</b><small class="calc">Or tick "Reload after" when you fire to add it to that shot's Recovery.</small></div>` : "",
    c.holdLocked ? "" : `<div>Hold <b>wait at ${CONFIG.holdDecisionPercent}%</b><small class="calc">Let others act first; End Hold to choose.</small></div>`,
    hasArmor ? `<div>Armor <b>${armorSeconds(c)}s per piece mid-fight · counts as Recovery</b><small class="calc">Put on or take off armor from the Equipment tab on your turn. Instant between fights.</small></div>` : "",
    attributeRating(c, "DEX") >= PRONE_RULES.unlockDEX ? `<div>Prone <b>${PRONE_RULES.dropSeconds}s · counts as Recovery</b><small class="calc">Lie down: shots from ${PRONE_RULES.gunMinDistance}+ hexes get ${PRONE_RULES.gunToHit} To-Hit on you; Melee gets −${-TACKLE_RULES.proneMeleeDefense} to your Defense. Stand Up (${TACKLE_RULES.standSeconds}s) before moving.</small></div>` : "",
    skillLevel(c, TACKLE_RULES.needsSkill) >= TACKLE_RULES.needsLevel ? (() => { const t = actionTiming(c, "tackle"); return `<div>Wrestle · Tackle <b>${fmt(t.total, 1)}s · STR + Brawn vs DEX + Composure</b><small class="calc">Same hex. Win: you both go prone, both interrupted. Critical: only they go down. They can spend ${TACKLE_RULES.poiseCost} Poise to cancel it.</small></div>`; })() : "",
    skillLevel(c, WRESTLE_NEEDS.detain.skill) >= WRESTLE_NEEDS.detain.level ? (() => { const t = actionTiming(c, "tackle"); return `<div>Wrestle · Detain <b>${fmt(t.total, 1)}s · DEX + Brawn vs DEX + Dodge, then STR + Brawn vs STR + Break Free</b><small class="calc">Same hex. Win both and they're held: they can only try to Break Free; you can Keep Holding or Release. Anyone else's attacks hit you both (no Dodge, ${DETAIN_RULES.holderShare * 100}% you / ${DETAIN_RULES.heldShare * 100}% them).</small></div>`; })() : "",
    skillLevel(c, WRESTLE_NEEDS.disarm.skill) >= WRESTLE_NEEDS.disarm.level ? (() => { const t = actionTiming(c, "tackle"); return `<div>Wrestle · Disarm <b>${fmt(t.total, 1)}s · DEX + Disarm vs REA + Dodge + (Composure or Break Free) + ${DISARM_RULES.defenseBonus}</b><small class="calc">Same hex, someone holding a weapon. Only a critical (double their total) takes it, into your hands.</small></div>`; })() : "",
  ].filter(Boolean);
  if (!rows.length) return "";
  return trimmed(c, `<div class="vital"><div class="vital-head"><strong>Other actions</strong></div><div class="rows">${rows.join("")}</div></div>`);
}

// Abilities chosen at milestones, each as a card in its Attribute's colour.
// Insights about the Ability pool: "Ability leanings" (INT 12), "Ability sources" (13), "Milestone forecast" (14).
function poolHTML(c, tier) {
  if (tier < 10) return "";
  const leanings = poolLeanings(c);
  const sources = tier >= 11 ? poolSources(c) : null;
  const forecast = tier >= 12 ? milestoneForecast(c) : [];
  return `${leanings.length ? `<div class="hp-sub"><b>Your pool leans towards</b></div>
    <div class="pool-lean">${leanings.map((keys) => keys.map((k) => attrNum(k, k)).join(" = ")).join(" › ")}</div>` : ""}
    ${sources ? `<div class="hp-sub"><b>Where your pool comes from</b></div>
    <table class="insight-table"><tbody>${[["Your Class", sources.class], ["Your Race", sources.race], ["Everything else", sources.other]].filter(([, p]) => p > 1e-9).map(([name, p]) => `<tr><th>${name}</th><td><b>${percent(p)}</b></td></tr>`).join("")}</tbody></table>` : ""}
    ${forecast.length ? `<div class="hp-sub"><b>Your next Milestone</b></div>
    <table class="insight-table"><thead><tr><th>type of Ability</th><th>chance of at least one</th></tr></thead><tbody>${forecast.map((r) => `<tr><th>${r.section}</th><td><b>${percent(r.chance)}</b></td></tr>`).join("")}</tbody></table>` : ""}`;
}

// What a changing Ability gives right now (Full Moon).
const nowOf = (info, c) => { const now = info.kind === FULL_MOON ? moonNow(c) : ""; return now ? `<small><b>${escapeHtml(now)}</b></small>` : ""; };
export function abilitiesHTML(c) {
  const list = c.abilities || [];
  const waiting = c.pendingMilestones?.length || 0;
  // Not shown until there's an Ability (or a Milestone reward to choose).
  // Insight "Unlearned Ability number" (INT 16): how many different Abilities the next Milestone could draw from.
  const { tier, times } = reveal(c);
  const watchOf = (a) => watchHTML(abilityWatch(c, a.id || a.name, combat.session ?? null), times);
  const unlearned = tier >= 14 ? nextPool(c).length : null;
  // The Magic 8 Ball's awards, on everyone's tab while they last.
  const awards = eightActive(c).map((a) => `<div class="eight-now"><b>Magic 8 Ball</b><small>${escapeHtml(a.text)}</small></div>`).join("")
    + poolActive(c).map((a) => `<div class="eight-now"><b>${escapeHtml(a.name)}</b><small>${escapeHtml(a.text)}</small></div>`).join("");
  if (!list.length && !waiting && tier < 10) return awards ? `<div class="vital">${awards}</div>` : "";
  const card = (a) => {
    const info = abilityInfo(a.id || a.name);
    const color = ATTRIBUTE_COLORS[info.attr] || "#9fb3a8";
    // Jidōhanbaiki: the card is a button that opens the machine.
    const machine = info.kind === "jidohanbaiki";
    if (info.kind === MAGIC_8) return eightCardHTML(c, info, a.milestone); // tap to shake
    if (info.kind === BALL_15) return fameCardHTML(c, info, a.milestone); // tap to start
    if (info.kind === LOGO_BALL) return logoCardHTML(c, info, a.milestone, combat.state.status === "running"); // tap the logo
    if (info.kind === GOLDEN_TOKEN) return tokenCardHTML(c, info, a.milestone); // tap to use
    return `<${machine ? `button type="button" data-machine` : "div"} class="ability-row ability-card${machine ? " ability-machine" : ""}" style="--ab:${color}"><b>${escapeHtml(info.kind ? info.name : a.name)}${machine ? " · tap to look inside" : ""}</b>${info.text ? `<small>${escapeHtml(info.text)}</small>` : ""}${watchOf(a)}${nowOf(info, c)}<small class="ability-meta">Milestone ${a.milestone}${info.pool ? ` · ${info.pool}` : ""}</small></${machine ? "button" : "div"}>`;
  };
  // 10 or more (Jason, 2026-12-01): dropdown sections. Inside each, names
  // only, by Attribute colour, then A-Z; tap a name to read its rules.
  const sectioned = list.length >= SECTIONS_AT;
  const open = app.abOpen || {};
  const item = (a) => {
    const info = abilityInfo(a.id || a.name);
    const color = ATTRIBUTE_COLORS[info.attr] || "#9fb3a8";
    const key = `ab:${a.id || a.name}`;
    const machine = info.kind === "jidohanbaiki";
    return `<details class="ab-item" data-ab-open="${escapeHtml(key)}" style="--ab:${color}"${open[key] ? " open" : ""}><summary>${escapeHtml(info.kind ? info.name : a.name)}</summary>${info.text ? `<small>${escapeHtml(info.text)}</small>` : ""}${watchOf(a)}${nowOf(info, c)}<small class="ability-meta">Milestone ${a.milestone}${info.pool ? ` · ${info.pool}` : ""}</small>${machine ? `<button type="button" class="chip-btn" data-machine>Look inside</button>` : ""}${info.kind === LOGO_BALL ? logoCardHTML(c, info, a.milestone, combat.state.status === "running") : ""}${info.kind === MAGIC_8 ? `<button type="button" class="chip-btn" data-eight ${c.eightUsed ? "disabled" : ""}>${c.eightUsed ? "Used this session" : "Shake it"}</button>` : ""}${info.kind === BALL_15 ? `<button type="button" class="chip-btn" data-fame ${c.fameUsed ? "disabled" : ""}>${c.fameUsed ? "Used this session" : "Start"}</button>` : ""}${info.kind === GOLDEN_TOKEN ? `<button type="button" class="chip-btn" data-token ${c.goldenToken ? "disabled" : ""}>${c.goldenToken ? (c.goldenToken === "ready" ? "Ready" : "Used") : "Use it"}</button>` : ""}</details>`;
  };
  const rank = (a) => { const i = ATTRIBUTES.indexOf(abilityInfo(a.id || a.name).attr); return i < 0 ? ATTRIBUTES.length : i; };
  const name = (a) => abilityInfo(a.id || a.name).name || a.name || "";
  const sections = sectioned ? ABILITY_SECTIONS.map((sec) => {
    const mine = list.filter((a) => abilitySection(a.id || a.name) === sec).sort((x, y) => rank(x) - rank(y) || name(x).localeCompare(name(y)));
    if (!mine.length) return "";
    const key = `sec:${sec}`;
    return `<details class="ab-section" data-ab-open="${key}"${open[key] ? " open" : ""}><summary>${sec}<b>${mine.length}</b></summary><div class="ab-items">${mine.map(item).join("")}</div></details>`;
  }).join("") : "";
  return `<div class="vital"><div class="vital-head"><strong>Abilities</strong><span>${list.length ? `${list.length} earned` : ""}</span></div>${awards}
    ${!list.length ? "" : sectioned ? `<div class="ab-sections">${sections}</div>` : `<div class="ability-list">${list.map(card).join("")}</div>`}
    ${poolHTML(c, tier)}
    ${unlearned == null ? "" : `<div class="hp-sub"><b>Unlearned Ability number</b> <span>${unlearned}</span></div>`}
    <small>${waiting ? `🏆 ${waiting} milestone reward${waiting === 1 ? "" : "s"} waiting to be chosen. ` : ""}When the GM completes a milestone, you choose a new ability or XP.</small></div>`;
}
