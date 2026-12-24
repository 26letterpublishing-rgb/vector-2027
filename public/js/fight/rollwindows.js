// Roll windows: To-Hit, Dodge, damage, Showstopper, Sidestep, Poise, and syncPrompts (which one to show, Auto-roll).
// Split out of main.js (2026-11-29) so each part of the fight screen is its
// own smaller file; the code itself is unchanged.
import { PRACTICE_RULES } from "../engine/practice.js";
import { STAGGER_SECONDS, poiseMax, npcPoiseAnswer } from "../engine/abilities.js";
import { diceText, fmt } from "../engine/combat.js";
import { CONFIG, ROCKET_RULES, TACKLE_RULES } from "../engine/config.js";
import { hexCenter } from "../engine/hexgrid.js";
import { coreInfo, corePenalty, rollingDice } from "../engine/rules.js";
import { autoRollOn, rollWindowHasChoice } from "../ui/autoroll.js";
import { escapeHtml } from "../ui/history.js";
import { closePrompt, isPromptOpen, openPrompt, promptKey } from "../ui/rollprompt.js";
import { rollForecast } from "./forecast.js"; // INT 18 Insight
import { PHASE_NAMES } from "./actionwindows.js";
import { openDroneToHitPrompt, openDroneDamagePrompt } from "./drones.js"; // Drone Shepherd (fight/drones.js)
import { defenderTricksHTML, bindDefenderTricks, hasDefenderTrick, syncInvertPrompt } from "./dicetricks.js"; // Dice tricks (fight/dicetricks.js)
import { $, app, board, combat, controls, guest, map, maybeStartRoll, pendingKey, roller } from "../main.js";
// "keep 2" only once a pool has 3 or more dice: players don't learn it until it matters (Jason, 2026-12-04)
const keep2 = (dice) => (dice.length >= 3 ? " · keep 2" : "");

export function openDefensePrompt(p) {
  const target = combat.unit(p.targetId);
  const attacker = combat.unit(p.attackerId);
  const T = target.character;
  // Showstopper: the GM judges the attacker's narration here (GM's screen only).
  const show = !guest && combat.hasShowstopper(p) && p.showstopper == null;
  const setShow = (extra) => { if (show) combat.setShowstopper(extra ?? 1); };
  openPrompt({
    kind: "defense",
    urgent: true, // red: the game is waiting for this player
    key: `defense:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: "Defend now · game waiting",
    title: `${T.name} defends`,
    target: p.profile?.kind === "tackle" ? `${attacker.character.name} tries to Tackle you: ${p.attack.check.total}` : `${attacker.character.name} rolled To-Hit ${p.attack.check.total}`,
    lines: [
      [combat.defenseOf(p).skill === "Dodge" ? "Dodge" : `${combat.defenseOf(p).attribute} + ${combat.defenseOf(p).skill}`, combat.rollDescription()],
      ["Phase", `${PHASE_NAMES[p.targetPhase] || p.targetPhase}${target.prone ? " · prone (−4 vs Melee)" : ""}`],
    ],
    note: p.profile?.kind === "tackle" ? "Beat the Tackle to stay on your feet. Double it and the tackler falls instead." : "Beat the To-Hit to dodge. Double it and the attacker critically fails.",
    extraHTML: (show ? showstopperSliderHTML(attacker.character) : "") + defenderTricksHTML(p), // Second Guess / Lucky Glitch
    readExtra: show ? readShowstopper : undefined,
    exertion: T.exertion.max > 0 ? { current: T.exertion.current, max: T.exertion.max } : null,
    core: coreInfo(T, "Dodge roll"),
    confirmLabel: "Roll for Me",
    cancelLabel: null,
    onMount: (node) => { if (show) bindShowstopperSlider(node); bindDefenderTricks(node, p); },
    onConfirm: ({ option, negateCore, extra }) => { setShow(extra); combat.chooseExertion(option, { negateCore }); app.sig = ""; },
    onPhysical: ({ option, negateCore, extra }) => { setShow(extra); usePhysicalDice(p, "defense-roll"); combat.chooseExertion(option, { negateCore }); app.sig = ""; },
  });
}

// Showstopper: the GM's slider, ×1.0 to ×1.5 in steps of 0.1.
export function showstopperSliderHTML(A) {
  return `<div class="showstopper-block"><div class="skill-control-heading"><div><span>Showstopper</span><small>How well did ${escapeHtml(A.name)} narrate the attack? Bonus damage if it hits.</small></div><strong data-show-readout>×1.0</strong></div>
    <input type="range" min="1" max="1.5" step="0.1" value="1" data-show aria-label="Showstopper multiplier"></div>`;
}
export function readShowstopper(node) { return Number(node.querySelector("[data-show]")?.value || 1); }
export function bindShowstopperSlider(node) {
  const input = node.querySelector("[data-show]");
  input?.addEventListener("input", () => { node.querySelector("[data-show-readout]").textContent = `×${Number(input.value).toFixed(1)}`; });
}

// Showstopper with no GM Dodge window (a player's character defends, or a
// rocket): the GM gets this popup before the damage.
export function openShowstopperPrompt(p) {
  const A = combat.unit(p.attackerId).character;
  openPrompt({
    kind: "showstopper", urgent: true,
    key: `showstopper:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: "GM · Showstopper",
    title: `${A.name} hits: how good was the narration?`,
    target: "Pick a bonus for the damage. ×1.0 is no bonus.",
    extraHTML: showstopperSliderHTML(A),
    readExtra: readShowstopper,
    onMount: bindShowstopperSlider,
    confirmLabel: "Set the bonus",
    cancelLabel: null,
    onConfirm: ({ extra }) => { combat.setShowstopper(extra ?? 1); app.sig = ""; },
  });
}

// Lost Core marks for a roll window: the crosses and the penalty they cause.
export { coreInfo };

// "Enter Physical Dice": remember that the next roll for this attack should
// be typed in rather than thrown on screen (see maybeStartRoll).
export const rollKey = (p, step = p.step) => `${p.attackerId}:${p.targetId}:${p.batchId}:${step}`;
export function usePhysicalDice(p, rollStep) {
  app.physicalRoll = rollKey(p, rollStep);
}

export function openToHitPrompt(p) {
  if (p.droneTarget) return openDroneToHitPrompt(p); // Drone Shepherd: Shoot Drone
  const attacker = combat.unit(p.attackerId);
  const target = combat.unit(p.targetId);
  const A = attacker.character;
  // Grenade: no Dodge either; the roll decides where it lands.
  if (p.profile?.kind === "grenade") {
    const need = p.profile.targetNumber;
    openPrompt({
      kind: "tohit", urgent: true,
      key: `tohit:${p.attackerId}:${p.targetId}:${p.batchId}`,
      kicker: `${p.profile.name} · roll to throw`,
      title: `${A.name} → hex ${p.targetHex.col + 1}, ${p.targetHex.row + 1}`,
      target: `No Dodge. ${need}+ lands on the hex · a miss bounces 1 hex (2 if you miss by 4+)`,
      forecast: ({ exertion }) => rollForecast(p, exertion, need),
      lines: [["Throw", combat.rollDescription()]],
      note: "It lands, then goes off when the fuse runs out (an Impact Grenade goes off as it lands).",
      exertion: A.exertion.max > 0 ? { current: A.exertion.current, max: A.exertion.max } : null,
      core: coreInfo(A, "throw"),
      confirmLabel: "Roll for Me", cancelLabel: null,
      onConfirm: ({ option, negateCore }) => { combat.chooseExertion(option, { negateCore }); app.sig = ""; },
      onPhysical: ({ option, negateCore }) => { usePhysicalDice(p, "attack-roll"); combat.chooseExertion(option, { negateCore }); app.sig = ""; },
    });
    return;
  }
  // Hit Object (engine/objectcombat.js): an object can't Dodge, so the To-Hit needs a fixed number.
  if (p.objectTarget) {
    const need = p.profile.targetNumber;
    const pf = p.profile;
    openPrompt({
      kind: "tohit", urgent: true,
      key: `tohit:${p.attackerId}:${p.targetId}:${p.batchId}`,
      kicker: `${pf.kind === "gun" ? `${pf.name} fires` : pf.kind === "melee" ? `${pf.name} strikes` : "Punch"} · roll To-Hit`,
      title: `${A.name} → the ${pf.objectName}`,
      target: `It can't Dodge. ${need}+ hits · ${need * 2}+ is a critical`,
      forecast: ({ exertion }) => rollForecast(p, exertion, need),
      lines: [["To-Hit", combat.rollDescription()]],
      note: "On a hit the damage rolls itself, and the object's △ Triangles take it.",
      exertion: A.exertion.max > 0 ? { current: A.exertion.current, max: A.exertion.max } : null,
      core: coreInfo(A, "To-Hit roll"),
      confirmLabel: "Roll for Me", cancelLabel: null,
      onConfirm: ({ option, negateCore }) => { combat.chooseExertion(option, { negateCore }); app.sig = ""; },
      onPhysical: ({ option, negateCore }) => { usePhysicalDice(p, "attack-roll"); combat.chooseExertion(option, { negateCore }); app.sig = ""; },
    });
    return;
  }
  // Rocket: no target to Dodge; the roll decides where it lands.
  if (p.profile?.rocket) {
    const need = p.profile.targetNumber;
    openPrompt({
      kind: "tohit", urgent: true,
      key: `tohit:${p.attackerId}:${p.targetId}:${p.batchId}`,
      kicker: `${p.profile.name} fires · roll To-Hit`,
      title: `${A.name} → hex ${p.targetHex.col + 1}, ${p.targetHex.row + 1}`,
      target: `No Dodge. ${need}+ lands on the hex · ${need * 2}+ is a critical · ${p.profile.mech ? "a miss veers 2-4 hexes" : `a miss drifts 1 hex (2 if you miss by ${ROCKET_RULES.driftFarMiss}+)`}`,
      forecast: ({ exertion }) => rollForecast(p, exertion, need),
      lines: [["To-Hit", combat.rollDescription()]],
      note: "The rocket then flies to where it lands, and explodes.",
      exertion: A.exertion.max > 0 ? { current: A.exertion.current, max: A.exertion.max } : null,
      core: coreInfo(A, "To-Hit roll"),
      confirmLabel: "Roll for Me", cancelLabel: null,
      onConfirm: ({ option, negateCore }) => { combat.chooseExertion(option, { negateCore }); app.sig = ""; },
      onPhysical: ({ option, negateCore }) => { usePhysicalDice(p, "attack-roll"); combat.chooseExertion(option, { negateCore }); app.sig = ""; },
    });
    return;
  }
  const phase = p.targetPhase;
  const dodgeMod = combat.dodgeModifier(p); // phase, Sprint (+2 while running), prone (−4 vs Melee)
  const def = combat.defenseOf(p);
  const tackle = p.profile?.kind === "tackle";
  const hold = p.profile?.wrestle ? p.profile : null; // Detain (two rolls), Disarm, Break Free
  const defName = def.skill === "Dodge" ? "Dodge" : `${def.attribute} + ${def.skill}`;
  const dummy = target.character.trainingDummy; // Practice (engine/practice.js): a flat 6, no roll
  openPrompt({
    kind: "tohit",
    urgent: true, // red: the game is waiting for this player
    key: `tohit:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: hold ? `${hold.name} · roll ${hold.toHitAttr} + ${hold.skill}` : tackle ? "Tackle · roll STR + Brawn" : p.profile?.kind === "gun" ? `${p.profile.name} fires${p.profile.burst ? " a burst" : ""} · roll To-Hit` : p.profile?.kind === "melee" ? `${p.profile.name} slashes · roll To-Hit` : "Punch lands · roll To-Hit",
    title: `${A.name} → ${target.character.name}`,
    forecast: ({ exertion }) => rollForecast(p, exertion),
    target: dummy ? `Always dodges ${PRACTICE_RULES.dummyDodge}. No roll.` : `${target.character.name} is in ${PHASE_NAMES[phase] || phase}${target.prone ? " and prone" : ""} (${defName} ${dodgeMod >= 0 ? "+" : ""}${dodgeMod}${combat.dropsHighDie(target, phase) ? ", drops high die" : ""})`,
    lines: [
      [hold ? hold.name : tackle ? "Tackle" : "To-Hit", combat.rollDescription()],
      dummy ? ["vs Dummy", `${PRACTICE_RULES.dummyDodge}`] : [`vs ${defName}`, `${def.attribute} ${diceText(rollingDice(target.character, def.attribute))}${keep2(rollingDice(target.character, def.attribute))} + ${def.skill} ${target.character.skills[def.skill] || 0}`],
    ],
    note: hold ? { disarm: "Only a critical (double their roll) takes the weapon.", detain: hold.stage === 1 ? "Beat them to grab hold. Then one more roll to keep it: STR + Brawn." : "Beat them to hold them.", "break-free": "Beat their hold to get loose." }[hold.kind] : tackle ? "Beat them and you both go down (prone). Double them and only they go down. If they double you, you go down." : "Beat their Dodge to hit. Double it for a critical hit.",
    exertion: A.exertion.max > 0 ? { current: A.exertion.current, max: A.exertion.max } : null,
    core: coreInfo(A, "To-Hit roll"),
    confirmLabel: "Roll for Me",
    cancelLabel: null,
    onConfirm: ({ option, negateCore }) => { combat.chooseExertion(option, { negateCore }); app.sig = ""; },
    onPhysical: ({ option, negateCore }) => { usePhysicalDice(p, "attack-roll"); combat.chooseExertion(option, { negateCore }); app.sig = ""; },
  });
}

export function openDamagePrompt(p) {
  if (p.profile?.drone) return openDroneDamagePrompt(p); // Drone Shepherd: Swarm Strike, Kamikaze
  const attacker = combat.unit(p.attackerId);
  const target = combat.unit(p.targetId);
  const A = attacker.character;
  // The rocket exploded: one damage roll for everyone in the blast.
  if (p.blast) {
    const who = p.blast.victims.map((v) => `${combat.unit(v.id).character.name} ${Math.round(v.share * 100)}%${v.distance ? ` (${v.distance} hex${v.distance === 1 ? "" : "es"} away)` : " (same hex)"}`).join(" · ");
    openPrompt({
      kind: "damage", urgent: true,
      key: `damage:${p.attackerId}:${p.targetId}:${p.batchId}`,
      kicker: p.outcome.critical ? "Critical blast · roll damage" : "Blast · roll damage",
      kickerHTML: p.outcome.critical ? `<span class="crit-rainbow">Critical blast</span> · roll damage` : null,
      title: `💥 ${A.name}'s ${p.profile?.kind === "grenade" ? p.profile.name : "rocket"} explodes`,
      target: `Caught: ${who}`,
      lines: [["Damage", combat.rollDescription()]],
      note: "One roll for the whole blast; each person takes their share, and anyone not in the centre is blown back.",
      option: null, confirmLabel: "Roll for Me", cancelLabel: null,
      onConfirm: () => { combat.confirmDamageRoll(); app.sig = ""; },
      onPhysical: () => { usePhysicalDice(p, "damage-roll"); combat.confirmDamageRoll(); app.sig = ""; },
    });
    return;
  }
  const vs = `To-Hit ${p.attack.check.total} vs Dodge ${p.defense.check.total}`;
  // Broken Vessel Shot / Mega-Power Melee: Exertion powers up the multiplier.
  const power = combat.damagePowerFor(p);
  const powerPicker = power && A.exertion.current > 0 ? {
    current: A.exertion.current, max: A.exertion.max,
    title: power.name, sub: "Its own damage multiplier: 1 point ×1.5, 2 points ×2, 3 points ×2.5…",
    readout: (n) => `×${fmt(1 + n * 0.5, 1)} damage`,
  } : null;
  openPrompt({
    kind: "damage",
    urgent: true, // red: the game is waiting for this player
    key: `damage:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: p.outcome.critical ? "Critical hit · roll damage" : "Hit · roll damage",
    // CRITICAL HIT gets the rainbow treatment.
    kickerHTML: p.outcome.critical ? `<span class="crit-rainbow">Critical hit</span> · roll damage` : null,
    title: `${A.name} → ${target.character.name}`,
    target: vs,
    lines: [
      ["Damage", combat.rollDescription()],
      ["Target", `${target.character.name} · ${PHASE_NAMES[p.targetPhase] || p.targetPhase}`],
    ],
    note: "You confirm the dice; the multipliers slam down in the damage show.",
    option: null,
    exertion: powerPicker,
    confirmLabel: "Roll for Me",
    cancelLabel: null,
    onConfirm: ({ option } = {}) => { combat.confirmDamageRoll(option || 0); app.sig = ""; },
    onPhysical: ({ option } = {}) => { usePhysicalDice(p, "damage-roll"); combat.confirmDamageRoll(option || 0); app.sig = ""; },
  });
}

// Sidestep (Ability): after a successful Dodge, hop 1 hex (or stay). Only the
// open hexes are offered: no walls, closed doors or steep climbs.
export const COMPASS = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
export const ARROWS = { E: "→", SE: "↘", S: "↓", SW: "↙", W: "←", NW: "↖", N: "↑", NE: "↗" };
export function openSidestepPrompt(p) {
  const target = combat.unit(p.targetId);
  const hexes = combat.sidestepHexes(target);
  const options = hexes.map((h) => {
    const to = hexCenter(board, h);
    const deg = (Math.atan2(to.y - target.pos.y, to.x - target.pos.x) * 180) / Math.PI;
    const dir = COMPASS[(Math.round(deg / 45) + 8) % 8];
    return { h, dir };
  });
  const CLOCKWISE = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  options.sort((a, b) => CLOCKWISE.indexOf(a.dir) - CLOCKWISE.indexOf(b.dir));
  openPrompt({
    kind: "sidestep", urgent: true,
    key: `sidestep:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: "Sidestep",
    title: `${target.character.name} dodges: hop 1 hex?`,
    target: "Pick a direction, or stay where you are. Your stopwatch and action carry on.",
    extraHTML: `<div class="sidestep-dirs">${options.map((o) => `<button type="button" class="chip-btn go" data-side="${o.h.col},${o.h.row}">${ARROWS[o.dir]} ${o.dir}</button>`).join("")}</div>`,
    onMount: (node) => node.querySelectorAll("[data-side]").forEach((b) => b.addEventListener("click", () => {
      const [col, row] = b.dataset.side.split(",").map(Number);
      closePrompt();
      combat.answerSidestep({ col, row });
      app.sig = "";
    })),
    confirmLabel: "Stay",
    cancelLabel: null,
    onConfirm: () => { combat.answerSidestep(null); app.sig = ""; },
  });
}

// Counterattack (Ability, a buff to Guard Up): a melee attack against you
// critically failed while you guard. Strike back, or keep guarding.
export function openCounterPrompt(p) {
  const target = combat.unit(p.targetId);
  const attacker = combat.unit(p.attackerId);
  openPrompt({
    kind: "counter", urgent: true,
    key: `counter:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: "Counterattack",
    title: `${attacker.character.name} critically failed! Counterattack?`,
    target: "Guard Up ends and you act now. Start with a melee attack and time freezes for everyone else for 3 seconds: attack as much as you can, but you can't move.",
    confirmLabel: "Counterattack!",
    cancelLabel: "Keep Guarding",
    onConfirm: () => { combat.answerCounter(true); app.sig = ""; },
    onCancel: () => { combat.answerCounter(false); app.sig = ""; },
  });
}

// Poise Under Pressure: the target chooses whether to spend a Poise point.
export function openPoisePrompt(p) {
  const attacker = combat.unit(p.attackerId);
  const target = combat.unit(p.targetId);
  const T = target.character;
  const left = combat.poiseLeft(target);
  const pips = `${"◆".repeat(left)}${"◇".repeat(Math.max(0, poiseMax(T) - left))}`;
  const base = {
    kind: "poise", urgent: true,
    key: `poise:${p.attackerId}:${p.targetId}:${p.batchId}:${p.step}`,
    kicker: T.team === "npc" ? "Poise" : "Poise Under Pressure",
    cancelLabel: "Keep my Poise",
  };
  if (p.step === "poise-tackle") {
    const cost = TACKLE_RULES.poiseCost;
    openPrompt({
      ...base,
      title: `${T.name}: spend ${cost} Poise?`,
      target: `${attacker.character.name}'s Tackle lands: ${p.outcome?.critical ? "you go down" : "you both go down"} and your action is interrupted.`,
      lines: [["Poise left", `${pips} ${left}`], ["Cost", `${cost} Poise points`]],
      note: `Spend ${cost} Poise to keep your footing: the Tackle is cancelled.`,
      confirmLabel: `Spend ${cost} Poise`,
      onConfirm: () => { combat.answerPoise({ spend: true }); app.sig = ""; },
      onCancel: () => { combat.answerPoise({ spend: false }); app.sig = ""; },
    });
    return;
  }
  if (p.step === "poise-dodge") {
    const mult = CONFIG.damageMultiplierByPhase[p.targetPhase];
    openPrompt({
      ...base,
      title: `${T.name}: spend 1 Poise point?`,
      target: `${attacker.character.name}'s hit lands while you're in ${PHASES_TEXT(p.targetPhase)}.`,
      lines: [["Phase multiplier", `×${fmt(mult, 1)} damage for being in ${PHASES_TEXT(p.targetPhase)}`], ["Poise left", `${pips} ${left}`]],
      note: "Spend 1 Poise point and this hit's damage has no phase multiplier.",
      confirmLabel: "Spend 1 Poise",
      onConfirm: () => { combat.answerPoise({ spend: true }); app.sig = ""; },
      onCancel: () => { combat.answerPoise({ spend: false }); app.sig = ""; },
    });
    return;
  }
  const offer = p.poiseOffer || [];
  const what = { interrupt: ["Ignore the interrupt", "keep your action going (no Decision → 0%)"], stagger: ["Ignore the Stagger", `your stopwatch keeps running (no ${STAGGER_SECONDS}s stop)`], knockdown: ["Stay on your feet", "don't get knocked prone"] };
  openPrompt({
    ...base,
    title: `${T.name}: spend Poise?`,
    target: `${attacker.character.name}'s hit would ${offer.map((w) => (w === "interrupt" ? "interrupt your action" : w === "knockdown" ? "knock you prone" : `Stagger you for ${STAGGER_SECONDS}s`)).join(" and ")}.`,
    lines: [["Poise left", `${pips} ${left}`], ["Cost", "1 Poise point each"]],
    extraHTML: `<div class="poise-picks">${offer.map((w, i) => `<label class="vector-roll-option"><input type="checkbox" data-poise="${w}" ${i < left ? "checked" : ""}> <b>${what[w][0]}</b> <small>${what[w][1]}</small></label>`).join("")}</div>`,
    readExtra: (node) => [...node.querySelectorAll("[data-poise]:checked")].map((b) => b.dataset.poise),
    confirmLabel: "Spend Poise",
    onConfirm: ({ extra }) => { combat.answerPoise({ ignore: extra || [] }); app.sig = ""; },
    onCancel: () => { combat.answerPoise({ ignore: [] }); app.sig = ""; },
  });
  // Any of them, but no more than the points left: one tick too many takes another one off.
  const boxes = [...document.querySelectorAll(".poise-picks [data-poise]")];
  for (const box of boxes) box.addEventListener("change", () => {
    const others = boxes.filter((b) => b !== box && b.checked);
    if (box.checked && others.length >= left) others.at(-1).checked = false;
  });
}
export const PHASES_TEXT = (phase) => PHASE_NAMES[phase] || phase;

// Open, keep or close prompts to match what the game is waiting for.
export function syncPrompts() {
  if (app.revealHold) return; // a NEW ATTRIBUTE UNLOCKED card comes first (fightReveal)
  const p = combat.state.pending;
  const paused = combat.state.paused;
  // Guest: after answering, keep the prompt shut until the GM's game moves on.
  if (guest && app.answeredKey) {
    if (app.answeredKey === pendingKey(p)) { if (isPromptOpen()) closePrompt(); return; }
    app.answeredKey = null;
  }
  if (isPromptOpen("attack")) {
    const key = promptKey();
    if (p?.type !== "decision" || `attack:${p.unitId}` !== key || !controls(combat.unit(p.unitId)) || paused) closePrompt();
  }
  const keyFor = (kind) => `${kind}:${p.attackerId}:${p.targetId}:${p.batchId}`;
  // Auto-roll (Settings): skip a roll window that has nothing to choose in it.
  const autoSkip = (kind, roller, extra, act) => {
    if (!autoRollOn() || rollWindowHasChoice(kind, roller, extra)) return false;
    const key = `${keyFor(kind)}:${p.step}:${p.rollRound ?? ""}:${p.profile?.stage ?? ""}`; // (stage: Detain rolls twice)
    if (app.autoRolledKey !== key) { app.autoRolledKey = key; if (isPromptOpen()) closePrompt(); act(); app.sig = ""; }
    return true;
  };
  if (p?.type === "resolution" && p.step === "attack-exertion" && controls(combat.unit(p.attackerId)) && !paused) {
    if (!autoSkip("tohit", combat.unit(p.attackerId).character, {}, () => combat.chooseExertion(0)) && promptKey() !== keyFor("tohit")) openToHitPrompt(p);
  } else if (p?.type === "resolution" && p.step === "defense-exertion" && controls(combat.unit(p.targetId)) && !paused) {
    const showstopper = !guest && combat.hasShowstopper(p) && p.showstopper == null;
    if (!autoSkip("defense", combat.unit(p.targetId).character, { showstopper, trick: hasDefenderTrick(p) }, () => combat.chooseExertion(0)) && promptKey() !== keyFor("defense")) openDefensePrompt(p);
  } else if (p?.type === "resolution" && p.step === "damage-confirm" && controls(combat.unit(p.attackerId)) && !paused) {
    if (!autoSkip("damage", combat.unit(p.attackerId).character, { power: !p.blast && Boolean(combat.damagePowerFor(p)) }, () => combat.confirmDamageRoll(0)) && promptKey() !== keyFor("damage")) openDamagePrompt(p);
  } else if (p?.type === "resolution" && ["poise-dodge", "poise-hit", "poise-tackle"].includes(p.step) && controls(combat.unit(p.targetId)) && !paused && combat.unit(p.targetId)?.character?.team === "npc" && !combat.unit(p.targetId).character.poiseManual && !guest) {
    // NPCs answer their own Poise prompts (no window for the GM), unless the GM pressed "Turn off Poise" (then the GM is asked, below).
    const key = `npcpoise:${p.attackerId}:${p.targetId}:${p.batchId}:${p.step}`;
    if (app.autoRolledKey !== key) { app.autoRolledKey = key; if (isPromptOpen()) closePrompt(); combat.answerPoise(npcPoiseAnswer(p.step, p.poiseOffer)); app.sig = ""; }
  } else if (p?.type === "resolution" && ["poise-dodge", "poise-hit", "poise-tackle"].includes(p.step) && controls(combat.unit(p.targetId)) && !paused) {
    if (promptKey() !== `poise:${p.attackerId}:${p.targetId}:${p.batchId}:${p.step}`) openPoisePrompt(p);
  } else if (p?.type === "resolution" && p.step === "showstopper" && !guest && !paused) {
    if (promptKey() !== `showstopper:${p.attackerId}:${p.targetId}:${p.batchId}`) openShowstopperPrompt(p);
  } else if (p?.type === "resolution" && p.step === "counter" && controls(combat.unit(p.targetId)) && !paused) {
    if (promptKey() !== `counter:${p.attackerId}:${p.targetId}:${p.batchId}`) openCounterPrompt(p);
  } else if (p?.type === "resolution" && p.step === "sidestep" && controls(combat.unit(p.targetId)) && !paused) {
    if (promptKey() !== `sidestep:${p.attackerId}:${p.targetId}:${p.batchId}`) openSidestepPrompt(p);
  } else if (p?.type === "resolution" && p.step === "invert") {
    syncInvertPrompt(p, paused); // Inverted Outcome (fight/dicetricks.js)
  } else if (isPromptOpen("invert") || isPromptOpen("tohit") || isPromptOpen("defense") || isPromptOpen("damage") || isPromptOpen("poise") || isPromptOpen("sidestep") || isPromptOpen("counter") || isPromptOpen("showstopper")) closePrompt();
}
