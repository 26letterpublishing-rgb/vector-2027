// The Drone Shepherd's Drones on the fight screen (Jason, 2026-12-06): the action taps,
// hex picks, hints and roll windows. The rules are in engine/drones.js; the Drones on
// the map are ui/dronesmap.js. main.js calls these from small, commented hooks.
import { DRONE_RULES, DRONE_HEX_ACTIONS, DRONE_ACTION_NAMES } from "../engine/drones.js";
import { sameHex, hexDistance } from "../engine/hexgrid.js";
import { fmt } from "../engine/combat.js";
import { escapeHtml } from "../ui/history.js";
import { openPrompt } from "../ui/rollprompt.js";
import { setUpDroneMap } from "../ui/dronesmap.js";
import { app, board, combat, map } from "../main.js";
import { coreInfo, usePhysicalDice } from "./rollwindows.js";
import { rollForecast } from "./forecast.js"; // INT 18 Insight

export { DRONE_HEX_ACTIONS, DRONE_ACTION_NAMES };
export const isDroneHexPick = (id) => DRONE_HEX_ACTIONS.includes(id);

export function setUpDrones() { setUpDroneMap({ map, combat, board }); }

const optionOf = (unitId, id) => combat.availableActions(unitId).find((a) => a.id === id);
const unitOn = (hex, ids) => combat.state.units.find((u) => ids.includes(u.id) && u.pos && !u.defeated && sameHex(combat.hexOf(u), hex));
const warn = (unitId, text) => { combat.log(text, { kind: "warn", unitId }); app.sig = ""; };
const done = (unitId, result) => { if (result?.ok === false) warn(unitId, result.error); else app.sel = null; app.sig = ""; };

// Hook in onActionTap: the Drone actions that pick a hex or a fighter on the map.
// (Settings and Shoot Drone use the usual "tap again to confirm".) Returns true when handled.
export function droneActionTap(unitId, actionId) {
  if (!isDroneHexPick(actionId)) return false;
  // Tapping the button again confirms a picked hex.
  if (app.sel?.unitId === unitId && app.sel.actionId === actionId && app.sel.destHex) {
    if (["ds-kamikaze", "ds-emp", "ds-smoke"].includes(actionId)) done(unitId, combat.choose(unitId, { id: actionId, targetHex: { ...app.sel.destHex } }));
    else if (actionId === "ds-lift" && app.sel.liftId) done(unitId, combat.choose(unitId, { id: actionId, liftId: app.sel.liftId, targetHex: { ...app.sel.destHex } }));
    return true;
  }
  app.sel = { unitId, actionId, dest: null, destHex: null, liftId: null };
  app.sig = "";
  return true;
}

// Hook in onHexTap. Returns true when handled.
export function droneHexTap(hex) {
  const p = combat.state.pending;
  const sel = app.sel;
  if (!isDroneHexPick(sel?.actionId) || p?.type !== "decision" || p.unitId !== sel.unitId) return false;
  const unitId = p.unitId;
  const a = optionOf(unitId, sel.actionId);
  if (!a?.enabled) { app.sel = null; app.sig = ""; return true; }
  const h = { col: hex.col, row: hex.row };
  if (sel.actionId === "ds-swarm" || sel.actionId === "ds-hunter") {
    const T = unitOn(h, a.targets || []);
    if (!T) { warn(unitId, "Tap an enemy."); return true; }
    done(unitId, combat.choose(unitId, { id: sel.actionId, targetId: T.id }));
    return true;
  }
  if (sel.actionId === "ds-lift" && !sel.liftId) {
    const who = unitOn(h, a.targets || []);
    if (!who) { warn(unitId, "Sky Lift: tap yourself or an ally."); return true; }
    app.sel = { ...sel, liftId: who.id };
    document.getElementById("aimCallout")?.remove(); // the callout's text changes for step 2
    app.sig = "";
    return true;
  }
  if (sel.destHex && sameHex(sel.destHex, h)) return droneActionTap(unitId, sel.actionId);
  if (sel.actionId === "ds-kamikaze") {
    const from = combat.hexOf(combat.unit(unitId));
    if (hexDistance(from, h) > DRONE_RULES.kamikaze.range) { warn(unitId, `Kamikaze Drone: a hex up to ${DRONE_RULES.kamikaze.range} away.`); return true; }
  }
  app.sel = { ...sel, destHex: h };
  app.sig = "";
  return true;
}

// Hook in renderMap: what to light up while picking.
export function droneHighlights(unitId) {
  const sel = app.sel;
  if (!isDroneHexPick(sel?.actionId)) return null;
  const a = optionOf(unitId, sel.actionId);
  const hexes = (ids) => (ids || []).map((id) => combat.hexOf(combat.unit(id))).filter(Boolean);
  if (sel.actionId === "ds-swarm" || sel.actionId === "ds-hunter") return { targets: hexes(a?.targets), dest: null };
  if (sel.actionId === "ds-lift" && !sel.liftId) return { targets: hexes(a?.targets), dest: null };
  return { targets: sel.liftId ? hexes([sel.liftId]) : [], dest: sel.destHex || null };
}

// Hook in renderAimCallout: the line under "Now tap a hex on the map".
export function droneAimText(sel) {
  const id = sel?.actionId;
  const again = sel?.destHex ? "then tap it again (Confirm)" : null;
  if (id === "ds-kamikaze") return again || `for the Kamikaze Drone to dive into (up to ${DRONE_RULES.kamikaze.range} hexes · it hits after 5 s · half damage 1 hex around it)`;
  if (id === "ds-emp") return again || `for the EMP Burst (enemies within ${DRONE_RULES.emp.radius} hexes)`;
  if (id === "ds-smoke") return again || `to drop smoke on (it hides ${DRONE_RULES.smoke.radius} hexes around it)`;
  if (id === "ds-swarm") return "with the enemy to swarm";
  if (id === "ds-hunter") return "with the enemy to mark";
  if (id === "ds-lift") return !sel.liftId ? "with you or the ally to carry" : again || `to fly them to (up to ${DRONE_RULES.lift.range} hexes, over anything)`;
  return undefined;
}

// Hook in decisionHTML: the hint under the actions.
export function droneHint(unit, actions) {
  const id = app.sel?.actionId;
  const a = actions.find((x) => x.id === id);
  if (!a) return null;
  if (["ds-observe", "ds-offense", "ds-defense"].includes(id)) {
    const what = { "ds-observe": "Observe: the Drones only watch, and enemies can't target them.", "ds-offense": "Offense: each Drone shoots a random enemy on its own timer.", "ds-defense": "Defense: the Drones hover over you; each one may throw off enemy gunfire (−1 To-Hit, 50% each)." }[id];
    return `<b>Tap ${escapeHtml(a.label)} again</b> to switch the whole flock (${fmt(DRONE_RULES.settingSeconds * 3, 1)}s). ${what} In Offense or Defense enemies can shoot your Drones (not with Melee).`;
  }
  if (id === "ds-shoot") return `<b>Tap Shoot Drone again</b> to fire at one of the enemy Drones. It rolls its own Defense (4D8 + 4). The first hit only breaks its Shield; after that it takes ${DRONE_RULES.shell}+ to bring one down.`;
  if (id === "ds-kamikaze") return app.sel.destHex ? "<b>Tap the green Confirm hex</b> (or Kamikaze again) to send it." : `<b>Tap a hex on the map</b> (up to ${DRONE_RULES.kamikaze.range} away). No Dodge: 6d10 × INT on the hex, half 1 hex around it. That Drone is gone for good. Once per fight.`;
  if (id === "ds-emp") return app.sel.destHex ? "<b>Tap the green Confirm hex</b> (or EMP Burst again) to set it off." : `<b>Tap a hex on the map.</b> Enemies within ${DRONE_RULES.emp.radius} hexes are Staggered ${DRONE_RULES.emp.staggerSeconds}s and their guns can't fire for ${DRONE_RULES.emp.jamSeconds}s (Mechs too). Once per fight.`;
  if (id === "ds-smoke") return app.sel.destHex ? "<b>Tap the green Confirm hex</b> (or Smoke Drop again) to drop it." : `<b>Tap a hex on the map.</b> Nobody sees into or through the ${DRONE_RULES.smoke.radius} hexes around it for ${DRONE_RULES.smoke.seconds}s.`;
  if (id === "ds-swarm") return `<b>Tap an enemy on the map.</b> ${DRONE_RULES.swarm.hits} hits of 1d${DRONE_RULES.swarm.die} × INT: no To-Hit, no Dodge. Once per fight.`;
  if (id === "ds-hunter") return `<b>Tap an enemy on the map</b> to mark them (no time). Your shots at them get +${DRONE_RULES.hunterToHit} To-Hit for the rest of the fight.`;
  if (id === "ds-lift") {
    if (!app.sel.liftId) return "<b>Tap yourself or an ally</b> for the cargo Drone to carry.";
    const who = combat.unit(app.sel.liftId)?.character.name || "";
    return app.sel.destHex ? `<b>Tap the green Confirm hex</b> (or Sky Lift again) to fly ${escapeHtml(who)} there.` : `<b>Tap where to land</b> ${escapeHtml(who)} (up to ${DRONE_RULES.lift.range} hexes, over anything). It counts as a Move.`;
  }
  return null;
}

// Hook in openToHitPrompt: Shoot Drone (the Drone's Defense is rolled for it).
export function openDroneToHitPrompt(p) {
  const A = combat.unit(p.attackerId).character;
  const owner = combat.unit(p.droneTarget.ownerId)?.character;
  openPrompt({
    kind: "tohit", urgent: true,
    key: `tohit:${p.attackerId}:${p.targetId}:${p.batchId}`, // the key syncPrompts expects
    kicker: `${p.profile?.name || "Gun"} fires · roll To-Hit`,
    title: `${A.name} → ${owner?.name || "a"}'s Drone`,
    target: "The Drone's Defense is rolled for it: 4D8 + 4",
    forecast: ({ exertion }) => rollForecast(p, exertion),
    lines: [["To-Hit", combat.rollDescription()], ["vs Drone", "4D8 · keep 2 · +4"]],
    note: `The first hit breaks its Shield. After that a hit of ${DRONE_RULES.shell}+ destroys it; smaller hits bounce off.`,
    exertion: A.exertion.max > 0 ? { current: A.exertion.current, max: A.exertion.max } : null,
    core: coreInfo(A, "To-Hit roll"),
    confirmLabel: "Roll for Me", cancelLabel: null,
    onConfirm: ({ option, negateCore }) => { combat.chooseExertion(option, { negateCore }); app.sig = ""; },
    onPhysical: ({ option, negateCore }) => { usePhysicalDice(p, "attack-roll"); combat.chooseExertion(option, { negateCore }); app.sig = ""; },
  });
}

// Hook in openDamagePrompt: Swarm Strike and the Kamikaze Drone (no To-Hit, no Dodge).
export function openDroneDamagePrompt(p) {
  const A = combat.unit(p.attackerId).character;
  const kamikaze = p.profile.drone === "kamikaze";
  const who = kamikaze
    ? (p.blast?.victims || []).map((v) => `${combat.unit(v.id).character.name} ${Math.round(v.share * 100)}%`).join(" · ")
    : combat.unit(p.targetId)?.character.name || "";
  openPrompt({
    kind: "damage", urgent: true,
    key: `damage:${p.attackerId}:${p.targetId}:${p.batchId}`,
    kicker: kamikaze ? "Kamikaze Drone · roll damage" : "Swarm Strike · roll damage",
    title: kamikaze ? `💥 ${A.name}'s Kamikaze Drone` : `${A.name}'s swarm → ${who}`,
    target: kamikaze ? `Caught: ${who}` : `${DRONE_RULES.swarm.hits} hits: no To-Hit, no Dodge`,
    lines: [["Damage", combat.rollDescription()]],
    note: kamikaze ? "6d10 × INT on the hex, half for anyone 1 hex away." : `Each d${DRONE_RULES.swarm.die} is its own hit, × INT.`,
    option: null, confirmLabel: "Roll for Me", cancelLabel: null,
    onConfirm: () => { combat.confirmDamageRoll(); app.sig = ""; },
    onPhysical: () => { usePhysicalDice(p, "damage-roll"); combat.confirmDamageRoll(); app.sig = ""; },
  });
}
