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
import { hexAt, sameHex } from "./hexgrid.js";

export const UNSEEN_ID = "ge:unseen-movement";
export const MOVE_CHOICES = ["move", "sprint", "rocket-feet"];
export const canGoUnseen = (unit) => Boolean(unit?.character && ownsAbility(unit.character, UNSEEN_ID));
export const isUnseen = (unit) => Boolean(unit?.unseen && unit.pos && !unit.defeated);

// Run fn as `viewerId` sees the map: every other hidden character stands where they were last seen.
export function asSeen(combat, viewerId, fn) {
  const swapped = [];
  for (const u of combat.state.units || []) {
    if (u.id === viewerId || !isUnseen(u)) continue;
    const seen = { ...u.unseen.pos };
    swapped.push([u, u.pos, u.facing, seen]);
    u.pos = seen;
    u.facing = u.unseen.facing ?? u.facing;
  }
  if (!swapped.length) return fn();
  try {
    return fn();
  } finally {
    for (const [u, pos, facing, seen] of swapped) {
      if (u.pos !== seen) continue; // something really moved them meanwhile: keep that
      u.pos = pos;
      u.facing = facing;
    }
  }
}

// A move was chosen: from now on only they see where they go (the old spot stays the first one).
export function startUnseen(combat, unit, from, facing) {
  if (!canGoUnseen(unit) || unit.unseen || !from) return;
  unit.unseen = { pos: { ...from }, facing: facing ?? unit.facing ?? 0 };
}

const WHY = {
  action: (n) => `${n} appears somewhere else!`,
  hit: (n) => `${n} appears somewhere else!`,
  damage: (n) => `${n} is hurt, and appears somewhere else!`,
  fire: (n) => `${n} catches fire, and appears somewhere else!`,
  bump: (n) => `Someone walks into ${n}: they were here all along!`,
};
// Seen again: everyone else's screen plays the "teleport" from the old spot to the real one.
export function reveal(combat, unit, why = "action") {
  if (!unit?.unseen) return false;
  const from = unit.unseen.pos;
  unit.unseen = null;
  if (!unit.pos) return false;
  const moved = Math.hypot(from.x - unit.pos.x, from.y - unit.pos.y) > 1;
  if (moved) combat.log((WHY[why] || WHY.action)(unit.character.name), { kind: "action", unitId: unit.id });
  combat.emit({ type: "unseen-reveal", unitId: unit.id, from: { ...from }, to: { ...unit.pos }, why, moved });
  return true;
}
export const revealById = (combat, id, why) => reveal(combat, combat.unit(id), why);

// An attack on their old spot hit: nobody there. No damage, but now everyone knows where they really are.
export function hitOldSpot(combat, attacker, target) {
  combat.log(`${attacker.character.name} hits where ${target.character.name} was... nobody there. No damage.`, { kind: "miss", unitId: attacker.id });
  reveal(combat, target, "hit");
  combat.afterAttack(attacker);
  return true;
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
  return units.map((u) => (!isUnseen(u) || u.id === ownId ? u : {
    ...u, pos: { ...u.unseen.pos }, facing: u.unseen.facing ?? u.facing,
    action: u.action?.id === "move" ? null : u.action, phase: u.action?.id === "move" ? "decision" : u.phase,
  }));
}
