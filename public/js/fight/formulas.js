// Insight formulas (Jason, 2026-12-15): "use shorthand language whenever possible. The formulas should never read like
// sentences. The sheet should look borderline confusing to players just starting, but players trying to min/max
// specific stats should get a general idea of what they should focus on. Its okay if the formulas are small,
// colorful, and look like crazy math equations." Every Ability, item and Cybernetic that changes a value shows as a
// tagged term (+4ᴾˡ), so the sum always adds up to the number the rules use. Each function mirrors one rule in
// engine/rules.js; keep them in step.
import { CONFIG, WEAPONS, MINI_RULES } from "../engine/config.js";
import { ATTRIBUTE_COLORS } from "../ui/attrcolors.js";
import { attributeRating, skillLevel, carrySpeedMod, hpThreshold, exertionMax, moveSpeed, commandWindowSeconds, decisionFillSeconds, corePenalty, coreMarksLost, tankyThreshold, phaseShareOff } from "../engine/rules.js";
import { mercuryFactor } from "../engine/planets.js";
import { platingThreshold, reflexFactor, legsFactor, lungsExertion, painEditor } from "../engine/cybernetics.js";
import { wornMoveMod } from "../engine/gearmove.js";
import { marbleSpeed } from "../engine/marble.js";
import { hasHurtMeMore } from "../engine/ninja.js";
import { skillFamily } from "../engine/creation.js";

const owns = (c, id) => (c?.abilities || []).some((a) => (a.id || a.name) === id);
const fmt = (n, d = 2) => String(Math.round(n * 10 ** d) / 10 ** d).replace(/^0\./, ".");
const colorOf = (key) => ATTRIBUTE_COLORS[key] || ATTRIBUTE_COLORS[skillFamily(key)] || "inherit";
// A value from an Attribute or Skill, in its colour: HTH₅, Res₄.
export const v = (key, label, n) => `<span class="fx-v" style="color:${colorOf(key)}">${label}<sub>${n}</sub></span>`;
// A modifier from an Ability, item or Cybernetic: +4ᴾˡ (the tag is its shorthand; the tooltip names it).
export const m = (text, tag, title) => `<span class="fx-m" title="${title}">${text}<sup>${tag}</sup></span>`;
const out = (n) => `<b class="fx-r">${n}</b>`;
export const fx = (html) => `<small class="fx">${html}</small>`;

// Threshold: (HTH × ½d + mods) × race + HTH × ⌊Res/2⌋ (Tanky), never below 1. GM-set NPCs: their number + stims.
export function thresholdFx(c) {
  const hth = c.attributes.HTH;
  if (!hth?.visible) return "";
  const mods = [];
  if (c.thresholdMod) mods.push(m(`${c.thresholdMod > 0 ? "+" : "−"}${Math.abs(c.thresholdMod)}`, "Lz", "Lazarus Fusion"));
  if (c.stimThreshold) mods.push(m(`+${c.stimThreshold}`, "Pw", "Patchwork"));
  const plating = platingThreshold(c);
  if (plating) mods.push(m(`+${plating}`, "Pl", "Subdermal Plating"));
  if (Number.isInteger(c.fixedThreshold)) return fx(`T = ${m(c.fixedThreshold, "GM", "Set by the GM")}${mods.join("")} = ${out(hpThreshold(c))}`);
  const r = attributeRating(c, "HTH");
  const die = Math.max(...hth.dice);
  let base = `${v("HTH", "HTH", r)}×½d${die}${mods.join("")}`;
  if (c.race === "Nordic Flaxen") base = `(${base})${m("×2", "NF", "Nordic Flaxen: Sturdy Frame")}`;
  const tanky = tankyThreshold(c);
  const tk = tanky ? ` + ${v("HTH", "HTH", r)}×⌊${v("Resilience", "Res", skillLevel(c, "Resilience"))}/2⌋${m("", "Tk", "Tanky")}` : "";
  const grey = (c.race === "Grey" || c.race === "Greys") ? ` · ✕ = ⌈T/2⌉${m("", "Gy", "Grey: Engineered Mind")}` : "";
  return fx(`T = ${base}${tk} = ${out(hpThreshold(c))}${grey} · marks/hit = ⌈dmg/T⌉ ≥1`);
}

// The HTH what-ifs, worked out with every modifier the real Threshold has (Nordic ×2, Plating, stims, Tanky).
export function thresholdWhatIfs(c, options) {
  return options.map((o) => {
    const copy = { ...c, attributes: { ...c.attributes, HTH: { ...c.attributes.HTH, dice: o.dice } } };
    return { ...o, threshold: hpThreshold(copy) };
  });
}

// Core penalty: max(0, ✕ − Res). Pain Editor: 0. Hurt Me More (with the Pain Editor): +1 per ✕.
export function corePenaltyFx(c) {
  const lost = coreMarksLost(c);
  if (hasHurtMeMore(c)) return fx(`pen = ${m(`+✕${lost}`, "HMM", "Hurt Me More")} = ${out(`+${-corePenalty(c)}`)}`);
  if (painEditor(c)) return fx(`pen = ✕${lost}${m("×0", "PE", "Pain Editor")} = ${out(0)}`);
  return fx(`pen = −max(0, ✕${lost} − ${v("Resilience", "Res", skillLevel(c, "Resilience"))}) = ${out(corePenalty(c) ? `−${corePenalty(c)}` : 0)} · Ex>0 ⇒ 0`);
}

// Exertion: base + ⌊WIL/2⌋ + Energy + Energy II + Synthetic Lungs.
export function exertionFx(c) {
  if (!c.attributes.WIL?.visible) return "";
  const { base, perWillpower } = CONFIG.exertion;
  const mods = [];
  if (owns(c, "energy")) mods.push(m("+1", "En", "Energy"));
  if (owns(c, "energy-2")) mods.push(m("+1", "En²", "Energy II"));
  const lungs = lungsExertion(c);
  if (lungs) mods.push(m(`+${lungs}`, "SL", "Synthetic Lungs"));
  return fx(`Ex = ${base ? `${base} + ` : ""}⌊${v("WIL", "WIL", attributeRating(c, "WIL"))}/${perWillpower}⌋${mods.join("")} = ${out(exertionMax(c))} · +1d12/pt`);
}

// Decision fill: k × (REA + Ini + o)^−p, floor, ÷ Reflex Wiring.
export function decisionFx(c) {
  const { scale, offset, power, minimumSeconds } = CONFIG.decisionFill;
  const rw = reflexFactor(c), me = mercuryFactor(c);
  return fx(`t = max(${fmt(minimumSeconds, 1)}, ${fmt(scale, 1)}·(${v("REA", "REA", attributeRating(c, "REA"))}+${v("Initiative", "Ini", skillLevel(c, "Initiative"))}${offset ? `+${fmt(offset)}` : ""})<sup>−${fmt(power)}</sup>)${rw !== 1 ? m(`÷${rw}`, "RW", "Reflex Wiring") : ""}${me !== 1 ? m(`÷${me}`, "Me", "Mercury") : ""} = ${out(`${fmt(decisionFillSeconds(c))}s`)}`);
}

// Command Window: INT × w + Awareness × w + Cool Head + the GM's bonus.
export function commandWindowFx(c, gmBonus = 0) {
  const { attributeWeight, skillWeight } = CONFIG.commandWindow;
  const cool = owns(c, "cool-head") ? m(`+${MINI_RULES.coolHeadSeconds}`, "CH", "Cool Head") : "";
  const gm = gmBonus ? m(`+${gmBonus}`, "GM", "The GM's bonus") : "";
  return fx(`CW = ${v("INT", "INT", attributeRating(c, "INT"))}·${attributeWeight} + ${v("Awareness", "Awr", skillLevel(c, "Awareness"))}·${skillWeight}${cool}${gm} = ${out(`${fmt(commandWindowSeconds(c) + gmBonus, 1)}s`)}`);
}

// Move Speed: (⌈DEX/2⌉ + Athletics + carried guns + footwear), ÷2 with the Lawnmower Minigun, × Hydraulic Legs, ≥1.
export function moveFx(c) {
  const carry = carrySpeedMod(c), foot = wornMoveMod(c), marble = marbleSpeed(c);
  const carried = new Set(Object.values(c?.worn || {}));
  const halve = (c?.items || []).some((i) => i.uid && carried.has(i.uid) && WEAPONS[i.weapon]?.moveFactor);
  const legs = legsFactor(c);
  const sign = (n) => (n > 0 ? `+${n}` : `−${-n}`);
  let s = `⌈${v("DEX", "DEX", attributeRating(c, "DEX"))}/2⌉+${v("Athletics", "Ath", skillLevel(c, "Athletics"))}${carry ? m(sign(carry), "Hv", "Heavy gun carried") : ""}${foot ? m(sign(foot), "Ft", "Footwear") : ""}${marble ? m(sign(marble), "Mb", "The Marble") : ""}`;
  if (halve) s = `⌊(${s})${m("/2", "LM", "Lawnmower Minigun")}⌋`;
  if (legs !== 1) s = `(${s})${m(`×${legs}`, "HL", "Hydraulic Legs")}`;
  const speed = moveSpeed(c);
  return fx(`MS = ${s} = ${out(speed)} ≥1 · hex = ${CONFIG.secondsPerMoveSpeed}/MS = ${out(`${fmt(CONFIG.secondsPerMoveSpeed / speed)}s`)}`);
}

// One phase of an action: base × (1 − .995 × min(pts, 235)/235), floor .1; pts = pa(A−1) + ps(S−1).
export function phaseFx(c, spec) {
  const { pointsPerAttributeLevel: pa, pointsPerSkillLevel: ps, benchmarkPoints: bp, minimumSeconds: min } = CONFIG.phaseReduction;
  const a = attributeRating(c, spec.attribute), s = skillLevel(c, spec.skill);
  const pts = pa * (a - 1) + ps * Math.max(0, s - 1);
  const t = Math.max(min, spec.base * (1 - phaseShareOff(pts)));
  return `pts = ${pa}(${v(spec.attribute, spec.attribute, a)}−1)+${ps}(${v(spec.skill, spec.skill.slice(0, 3), s)}−1) = ${out(pts)} · t = ${fmt(spec.base)}·(1−.995·${Math.min(pts, bp)}/${bp}) = ${out(`${fmt(t, 3)}s`)} ≥${fmt(min)}`;
}

// The Attribute damage multiplier: 1 + .1·r·(r−1).
export function multFx(key, r) {
  return `×m = 1+.1·${v(key, key, r)}·(${v(key, key, r)}−1) = ${out(fmt(1 + 0.1 * r * (r - 1), 1))} · ⌊dice×m⌋`;
}

// A Skill's XP price: lvl × k, k from the governing Attribute A against C.
export function priceFx(o, d) {
  return `${o.to}×k${d.multiplier} = ${out(o.cost)} · ${v(o.priceAttr, o.priceAttr, d.A)} vs C${d.C} (${d.rule.replace(/ /g, "").replace(/</g, "&lt;")})`;
}
