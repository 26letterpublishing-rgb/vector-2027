// Unseen Movement (Ghostwalker, Jason 2026-12-16; unseen-movement-preview.html): "When you use the Move action only
// you can see where you move to until you take another non-move action. Characters that attack your previous position
// that hit deal no damage but reveal your true location. Not even the gm can see your real location."
// "if you take damage from anything it goes away (on fire would also reveal)"; "not even your allies can see".
//
// The engine keeps the real spot in unit.pos (blasts, fire and anything else that hits an area use it). unit.unseen
// holds where everyone else sees them: { pos, facing }. Whatever someone else picks or aims at (their action list,
// their choice, the reach and sight checks when it lands) runs inside asSeen(), which stands hidden characters on
// that old spot for the moment. The screens draw the old spot to everyone but the Ghostwalker (seenUnits).
import { ownsAbility } from "./abilities.js";
import { hexAt, sameHex, hexDistance, SQRT3 } from "./hexgrid.js";
import { attributeRating } from "./rules.js";

// Jason 2026-12-16 (so it isn't too strong): "the invisibility doesn't trigger until after the second hex has been
// moved from... If you move 2 hexes away, it will look like you only moved 1 hex away. And then additional movement
// after that, you remain invisible." "the amount of seconds that it can last has a maximum equal to your null rating
// times 1.25."
export const UNSEEN_RULES = { shownHexes: 1, secondsPerNul: 1.25 };
export const unseenSeconds = (unit) => (unit?.character?.attributes?.NUL ? attributeRating(unit.character, "NUL") : 0) * UNSEEN_RULES.secondsPerNul;

export const UNSEEN_ID = "ge:unseen-movement";
export const MOVE_CHOICES = ["move", "sprint", "rocket-feet"];
export const canGoUnseen = (unit) => Boolean(unit?.character && ownsAbility(unit.character, UNSEEN_ID));
export const isUnseen = (unit) => Boolean(unit?.unseen && unit.pos && !unit.defeated);

// Run fn as `viewerId` sees the map: every other hidden character stands where they were last seen.
const REAL = new WeakMap(); // where they really stand, while asSeen() has them on the old spot
export const realPos = (unit) => REAL.get(unit) || unit.pos;
export function asSeen(combat, viewerId, fn) {
  const swapped = [];
  for (const u of combat.state.units || []) {
    if (u.id === viewerId || !isUnseen(u)) continue;
    const seen = { ...u.unseen.pos };
    const first = !REAL.has(u);
    if (first) REAL.set(u, u.pos);
    swapped.push([u, u.pos, u.facing, seen, first]);
    u.pos = seen;
    u.facing = u.unseen.facing ?? u.facing;
  }
  if (!swapped.length) return fn();
  try {
    return fn();
  } finally {
    for (const [u, pos, facing, seen, first] of swapped) {
      if (first) REAL.delete(u);
      if (u.pos !== seen) continue; // something really moved them meanwhile: keep that
      u.pos = pos;
      u.facing = facing;
    }
  }
}

// A move was chosen. Everyone still watches the first hex of it; once they leave the second hex, only they see where
// they go, and everyone else sees them 1 hex from where they started. Already hidden: they stay on the old spot.
export function startUnseen(combat, unit, from, facing) {
  if (!canGoUnseen(unit) || unit.unseen || !from || unit.action?.id !== "move") return;
  unit.action.unseenArm = { from: { ...from }, facing: facing ?? unit.facing ?? 0, mark: null };
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Each step of a Move: find the point 1 hex along it, then hide once they leave the second hex.
export function moveStep(combat, unit, prev) {
  const arm = unit.action?.unseenArm;
  if (!arm || unit.unseen || !unit.pos) return;
  const step = SQRT3 * combat.board.radius * UNSEEN_RULES.shownHexes;
  if (!arm.mark && dist(unit.pos, arm.from) >= step) {
    const p = prev || arm.from, d0 = dist(p, arm.from), d1 = dist(unit.pos, arm.from);
    const t = d1 - d0 > 1e-9 ? Math.min(1, Math.max(0, (step - d0) / (d1 - d0))) : 1;
    arm.mark = { x: p.x + (unit.pos.x - p.x) * t, y: p.y + (unit.pos.y - p.y) * t };
    arm.markFacing = unit.facing ?? arm.facing;
  }
  if (arm.mark && hexDistance(hexAt(combat.board, arm.from), hexAt(combat.board, unit.pos)) > UNSEEN_RULES.shownHexes) {
    unit.unseen = { pos: arm.mark, facing: arm.markFacing, until: combat.state.time + unseenSeconds(unit) };
    delete unit.action.unseenArm;
  }
}
// The time limit: seconds until the first one runs out.
export function nextUnseenDelay(combat) {
  let best = Infinity;
  for (const u of combat.state.units || []) if (isUnseen(u) && u.unseen.until != null) best = Math.min(best, Math.max(0, u.unseen.until - combat.state.time));
  return best;
}
export function tickUnseen(combat) {
  for (const u of combat.state.units || []) if (isUnseen(u) && u.unseen.until != null && u.unseen.until <= combat.state.time + 1e-6) reveal(combat, u, "time");
}

const WHY = {
  action: (n) => `${n} appears somewhere else!`,
  hit: (n) => `${n} appears somewhere else!`,
  damage: (n) => `${n} is hurt, and appears somewhere else!`,
  fire: (n) => `${n} catches fire, and appears somewhere else!`,
  time: (n) => `${n}'s Unseen Movement runs out: they appear somewhere else!`,
  bump: (n) => `Someone walks into ${n}: they were here all along!`,
};
// Seen again: everyone else's screen plays the "teleport" from the old spot to the real one.
export function reveal(combat, unit, why = "action") {
  if (!unit?.unseen) return false;
  const from = unit.unseen.pos;
  unit.unseen = null;
  if (!unit.pos) return false;
  if (REAL.has(unit)) unit.pos = { ...REAL.get(unit) }; // found while someone else is choosing or attacking
  const moved = Math.hypot(from.x - unit.pos.x, from.y - unit.pos.y) > 1;
  if (moved) combat.log((WHY[why] || WHY.action)(unit.character.name), { kind: "action", unitId: unit.id });
  combat.emit({ type: "unseen-reveal", unitId: unit.id, from: { ...from }, to: { ...unit.pos }, why, moved });
  return true;
}
export const revealById = (combat, id, why) => reveal(combat, combat.unit(id), why);

// An attack on their old spot hit: nobody there. No damage, but now everyone knows where they really are.
export function hitOldSpot(combat, attacker, target) {
  missOldSpot(combat, attacker, target);
  combat.afterAttack(attacker);
  return true;
}
export function missOldSpot(combat, attacker, target) {
  combat.log(`${attacker.character.name} hits where ${target.character.name} was... nobody there. No damage.`, { kind: "miss", unitId: attacker.id });
  reveal(combat, target, "hit");
}

// Someone else stopped on a hidden character's real hex: they bump into them.
export function bumpCheck(combat, unit) {
  if (!unit?.pos) return;
  const here = hexAt(combat.board, unit.pos);
  for (const u of combat.state.units || []) {
    if (u !== unit && isUnseen(u) && sameHex(hexAt(combat.board, u.pos), here)) reveal(combat, u, "bump");
  }
}

// What one screen draws: hidden characters at their old spot, except for the one who is hidden (ownId).
// Their move is not shown either (no path, no walking).
export function seenUnits(units, ownId) {
  return units.map((u) => {
    if (u.id === ownId) return u;
    const arm = u.action?.unseenArm;
    if (arm && !u.unseen && u.pos && !u.defeated) {
      // Still on the first hex they're shown: no path past it; past the point, they stop there.
      if (arm.mark) return { ...u, pos: { ...arm.mark }, facing: arm.markFacing ?? u.facing, action: null, phase: "decision" };
      return { ...u, action: { ...u.action, path: null, to: { ...u.pos } } };
    }
    return !isUnseen(u) ? u : {
    ...u, pos: { ...u.unseen.pos }, facing: u.unseen.facing ?? u.facing,
    action: u.action?.id === "move" ? null : u.action, phase: u.action?.id === "move" ? "decision" : u.phase,
  };
  });
}
