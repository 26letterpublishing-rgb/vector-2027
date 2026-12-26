// What the planets do in a fight (Jason, 2026-12-25; the numbers are in engine/planets.js).
import { PLANETS, hasPlanet } from "./planets.js";
import { hexDistance, sameHex } from "./hexgrid.js";
import { dormant } from "./fog.js";
import { isUnseen } from "./unseen.js";

// Unit state (per fight, freshCombatFields): struck (they have attacked), ringAt (when Saturn's ring is back; null: it's up),
// ringStop (the hit it is stopping), pressure { id, hits } (Neptune).

// ---- Venus: "Enemies can't attack you until you attack someone." ----
// Attacks on people. Drones that shoot by themselves aren't the Shepherd's attack (Jason, 2026-12-25).
const ATTACKS = new Set(["punch", "slash", "fire", "rocket", "throw", "throw-back", "throw-spear", "throw-object", "tackle", "detain", "disarm", "laser", "minigun", "mech-rockets", "ds-swarm", "ds-kamikaze"]);
const veiled = (u) => hasPlanet(u.character, "venus") && !u.struck;
const up = (u) => u.pos && !u.defeated && !u.left;
// Only while the attacker has someone else to attack: the last one standing can be attacked.
export function protectedFrom(cb, attacker, u) {
  if (!attacker || !u || cb.state.status !== "running" || !up(u) || !veiled(u) || !cb.isEnemy(attacker, u)) return false;
  return cb.state.units.some((o) => o !== u && up(o) && cb.isEnemy(attacker, o) && !veiled(o) && !dormant(cb, o));
}
// What `unit` can pick from: whoever Venus protects isn't there.
export function withoutProtected(cb, unit, fn) {
  const away = unit ? cb.state.units.filter((u) => protectedFrom(cb, unit, u)).map((u) => [u, u.pos]) : [];
  if (!away.length) return fn();
  for (const [u] of away) u.pos = null;
  try { return fn(); } finally { for (const [u, pos] of away) u.pos = pos; }
}
const aimedAt = (choice) => [choice?.targetId, ...(choice?.targets || []), ...(choice?.targetIds || [])].filter(Boolean);
// Why this choice can't be made, or null. An area attack can't be aimed at their hex, unless someone else to attack is on it.
export function refusesAttack(cb, unit, choice) {
  if (!unit || !ATTACKS.has(choice?.id)) return null;
  const stop = (u) => `Venus protects ${u.character.name} until they attack someone.`;
  for (const id of aimedAt(choice)) { const u = cb.unit(id); if (protectedFrom(cb, unit, u)) return stop(u); }
  if (choice.targetHex) {
    const here = cb.state.units.filter((u) => up(u) && !isUnseen(u) && cb.isEnemy(unit, u) && sameHex(cb.hexOf(u), choice.targetHex));
    if (here.length && here.every((u) => protectedFrom(cb, unit, u))) return stop(here[0]);
  }
  return null;
}
// They attacked: Venus is over for this fight.
export function struck(cb, unit) {
  if (!unit || unit.struck) return;
  const was = cb.state.units.some((e) => protectedFrom(cb, e, unit));
  unit.struck = true;
  if (was) cb.log(`${unit.character.name} attacks: Venus no longer protects them.`, { kind: "warn", unitId: unit.id });
}
// After every choice (combat.js choose). Smoke isn't an attack*.
export function chose(cb, unit, choice, smoke = false) {
  if (!ATTACKS.has(choice?.id) || smoke) return;
  struck(cb, unit);
  const ids = aimedAt(choice);
  if (unit.pressure && ids.length && !ids.includes(unit.pressure.id)) unit.pressure = null; // Neptune: attacking someone else
}

// ---- Jupiter: enemies within 5 hexes move at half speed, unless they're moving toward you. ----
const pulls = (cb, unit) => cb.state.units.filter((u) => up(u) && hasPlanet(u.character, "jupiter") && cb.isEnemy(u, unit));
const walking = (u) => u.action?.id === "move" && u.phase === "execution" && Boolean(u.pos);
// How fast their Move runs right now: 1 or 0.5. (Where they'd be a moment later tells which way they're going.)
export function moveRate(cb, unit) {
  if (!walking(unit)) return 1;
  const list = pulls(cb, unit);
  if (!list.length) return 1;
  const next = cb.movePoint(unit, unit.elapsed + 0.05), here = cb.hexOf(unit), far = (p, u) => Math.hypot(p.x - u.pos.x, p.y - u.pos.y);
  return list.some((u) => hexDistance(here, cb.hexOf(u)) <= PLANETS.jupiter.hexes && far(next, u) >= far(unit.pos, u) - 1e-6) ? PLANETS.jupiter.speed : 1;
}
// Someone is moving near a Jupiter: the clock takes small steps, so the slowdown starts and stops at the right spot.
export const pulling = (cb) => cb.state.units.some((u) => walking(u) && !u.defeated && pulls(cb, u).length > 0);

// ---- Saturn: a ring stops one hit completely, and comes back 60 seconds later. ----
// Everything that lands at that same moment is the same hit (a burst's three). Damage over time isn't a hit.
export function ringStops(cb, attacker, target, tick) {
  if (tick || !hasPlanet(target.character, "saturn")) return false;
  const now = cb.state.time, s = target.ringStop;
  if (s && s.by === attacker.id && s.at === now) return true;
  if (target.ringAt != null) return false;
  target.ringStop = { by: attacker.id, at: now };
  target.ringAt = now + PLANETS.saturn.seconds;
  cb.log(`${target.character.name}'s ring stops ${attacker.character.name}'s hit! It comes back in ${PLANETS.saturn.seconds} seconds.`, { kind: "miss", unitId: target.id });
  return true;
}
export function planetTick(cb) {
  for (const u of cb.state.units) if (u.ringAt != null && u.ringAt <= cb.state.time + 1e-6) {
    u.ringAt = null;
    if (!u.defeated && !u.left) cb.log(`${u.character.name}'s ring is back.`, { kind: "action", unitId: u.id });
  }
}
export function nextPlanetDelay(cb) {
  let best = pulling(cb) ? 0.05 : Infinity;
  for (const u of cb.state.units) if (u.ringAt != null) best = Math.min(best, Math.max(0, u.ringAt - cb.state.time));
  return best;
}

// ---- Uranus: critical hits knock people prone (never a Mech). ----
export function tipOver(cb, attacker, target, critical) {
  if (critical && hasPlanet(attacker?.character, "uranus") && !target.defeated && !target.prone) cb.knockProne(target);
}

// ---- Neptune: Pressure. The first hit is plain; each one after it on the same enemy adds +0.25. ----
export function pressureMults(attacker, targetId) {
  const n = hasPlanet(attacker?.character, "neptune") && attacker.pressure?.id === targetId ? attacker.pressure.hits : 0;
  return n ? [{ key: "pressure", label: "Pressure", value: 1 + PLANETS.neptune.step * n }] : [];
}
// An attack hit these people (one attack counts once, however many of its bullets land).
export function pressOn(cb, attacker, ids) {
  if (!ids.length || !hasPlanet(attacker?.character, "neptune")) return;
  const same = ids.includes(attacker.pressure?.id), foe = ids.find((id) => cb.isEnemy(attacker, cb.unit(id)));
  attacker.pressure = same ? { id: attacker.pressure.id, hits: attacker.pressure.hits + 1 } : foe ? { id: foe, hits: 1 } : null;
}

// ---- Mars: every enemy you defeat. ----
export function marsDown(cb, taker) {
  const c = taker.character;
  if (!hasPlanet(c, "mars")) return;
  c.marsDowns = (c.marsDowns || 0) + 1;
  cb.log(`Mars: ${c.name}'s Amp goes up to ×${1 + PLANETS.mars.amp * c.marsDowns}.`, { kind: "action", unitId: taker.id });
}

// Begin Combat, or joining in the middle of it.
export function planetStart(cb, unit) {
  const n = unit.character.name;
  if (hasPlanet(unit.character, "saturn")) cb.log(`${n} has a ring: it stops the next hit that would damage them.`, { kind: "action", unitId: unit.id });
  if (cb.state.units.some((e) => protectedFrom(cb, e, unit))) cb.log(`Venus: enemies can't attack ${n} until ${n} attacks someone.`, { kind: "action", unitId: unit.id });
}
