// Strikes on their way to a hex (Jason, 2026-12-13): Special Delivery (Black Courier) and the Kamikaze Drone (Drone
// Shepherd) land 5 seconds after they're sent. Everyone sees the hex marked, so people can move out of the way.
// Pure rules, no DOM; combat.js calls these from small hooks. Claude Code's calls are marked *.
//   *The hex is fixed when it's sent: it doesn't follow anyone.
//   *The 5 seconds are fight time, so they stop whenever the fight does.
//   *It lands even if the sender goes down first, and a diving Drone can't be shot down.
// combat.state.strikes = [{ id, kind: "package" | "kamikaze", unitId, hex, at, n? (which Drone) }]
import { withEightAmp } from "./magic8.js"; // the Magic 8 Ball's ×2 Amp
import { attributeRating, computeDamage } from "./rules.js";
import { hexCenter, hexDistance } from "./hexgrid.js";
import { ownsAbility } from "./abilities.js";

export const STRIKE_SECONDS = 5;
export const PACKAGE = { dice: 8, sides: 10, range: 10, nearShare: 0.5 };
const EPS = 1e-9;

export function sendStrike(cb, unit, kind, hex, extra = {}) {
  const strike = { id: ++cb.state.seq, kind, unitId: unit.id, hex: { col: hex.col, row: hex.row }, at: cb.state.time + STRIKE_SECONDS, ...extra };
  (cb.state.strikes ||= []).push(strike);
  return strike;
}
export const nextStrikeDelay = (cb) => (cb.state.strikes || []).reduce((best, s) => Math.min(best, Math.max(0, s.at - cb.state.time)), Infinity);
// Strikes that land now join the attacks waiting to be worked out, like a rocket reaching its hex.
export function takeDueStrikes(cb) {
  const s = cb.state;
  const due = (s.strikes || []).filter((x) => x.at <= s.time + EPS);
  if (!due.length) return;
  s.strikes = s.strikes.filter((x) => !due.includes(x));
  for (const strike of due) s.resolutions.push({ strike, batchId: ++s.seq });
}
// Returns true when a damage roll is now waiting, false when it's done.
export function landStrike(cb, strike, batchId) {
  const unit = cb.unit(strike.unitId);
  if (!unit) return false;
  if (strike.kind === "kamikaze") return cb.landKamikaze(unit, strike, batchId); // engine/drones.js
  return landPackage(cb, unit, strike);
}

function landPackage(cb, unit, { hex }) {
  const results = Array.from({ length: PACKAGE.dice }, () => 1 + Math.floor(cb.rng() * PACKAGE.sides));
  const raw = results.reduce((a, b) => a + b, 0);
  const pf = { kind: "blast", name: "Special Delivery", damageAttr: "INT" };
  const objects = cb.objectsInBlast(hex, [1, PACKAGE.nearShare]); // barrels, tanks and cars too (Jason, 2026-12-23)
  const caught = cb.state.units.filter((u) => u.pos && !u.defeated && !u.left && hexDistance(hex, cb.hexOf(u)) <= 1).map((u) => ({ u, d: hexDistance(hex, cb.hexOf(u)) }));
  cb.emit({ type: "explosion", attackerId: unit.id, at: hexCenter(cb.board, hex), hex, reach: 1 });
  cb.log(`BOOM! ${unit.character.name}'s Special Delivery lands on hex ${hex.col + 1},${hex.row + 1}: ${PACKAGE.dice}d${PACKAGE.sides} = ${raw}${caught.length ? `, catching ${caught.map(({ u }) => u.character.name).join(", ")}` : " (no one there)"}.`, { kind: "crit", unitId: unit.id, detail: [results.join(" + ")] });
  for (const { u, d } of caught) {
    const phase = cb.effectivePhase(u);
    const damage = computeDamage({ raw, strRating: attributeRating(unit.character, "INT"), attr: "INT", critical: false, targetPhase: phase, phaseMult: cb.phaseDamage(unit, u, phase), blast: d ? PACKAGE.nearShare : 1, ...cb.splashMults(unit, u), ...withEightAmp(unit.character), joker: ownsAbility(unit.character, "joker") });
    const r = cb.dealDamage(unit, u, damage, { results, raw, pf, critical: false, targetPhase: phase, label: d ? "package, 1 hex away" : "package, same hex" });
    if (!u.defeated && r?.reachedHp && ["preparation", "execution"].includes(u.phase) && !u.awaitingResolution && !u.finishedExecution) cb.interrupt(u);
  }
  cb.blastObjects(objects, (v) => computeDamage({ raw, strRating: attributeRating(unit.character, "INT"), attr: "INT", critical: false, targetPhase: "decision", blast: v.share, ...cb.redline(unit), ...withEightAmp(unit.character) }).applied, unit.id);
  if (objects.length) cb.objectsChanged();
  return false;
}
