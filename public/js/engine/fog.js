// Fog of war (Jason, 2026-12-24; Fog of War Preview.html): an option for large maps (the flat ones, where hexes can't be raised).
// "make it so that characters out of line of sight fade away and are no longer visible to the players... NPCs start off
// "holding" their turns at 0% of the ATB, and when they first "see" a player that hold ends." "NPCs not discovered yet (and are
// waiting behind walls) would not show up for the PCs Turn Puck."
//   found    unit.found: a PC has seen them (or they were hurt). Until then they're dormant: no turns, not on the players' puck.
//   hidden   out of every PC's sight right now: not on the players' map. Once found they keep taking turns and stay on the puck.
// The party shares its sight. The GM always sees everyone. Allied NPCs are never hidden and never wait.
import { fightSide } from "./rules.js";

export const FLAT_ABOVE_HEXES = 512; // bigger than 32 x 16
export const isLargeArena = (a) => (a?.cols || 0) * (a?.rows || 0) > FLAT_ABOVE_HEXES;
export const fogOn = (state) => Boolean(state?.arena?.fog && isLargeArena(state.arena));
const isFoe = (u) => fightSide(u.character) === "npc";

const lookouts = (combat) => combat.state.units.filter((u) => u.character.team === "pc" && u.pos && !u.defeated && !u.left);
const inSight = (combat, u, eyes = lookouts(combat)) => Boolean(u.pos) && eyes.some((p) => combat.sightTo(p, u).clear);

// Waiting to be found: no Decision, no target.
export const dormant = (combat, u) => Boolean(u && !u.found && fogOn(combat.state) && combat.state.status !== "setup" && isFoe(u));
// Not on the players' map right now.
export function hidden(combat, u) {
  if (!u || !fogOn(combat.state) || !isFoe(u)) return false;
  const eyes = lookouts(combat);
  if (!eyes.length && u.found) return false; // the whole party is down
  return !inSight(combat, u, eyes);
}
// On the players' Turn Puck.
export const known = (combat, u) => !fogOn(combat.state) || !isFoe(u) || (combat.state.status === "setup" ? !hidden(combat, u) : Boolean(u.found));

// Every step of the clock: anyone a PC can see now is found, and their Decision meter starts.
export function look(combat) {
  if (!fogOn(combat.state)) return;
  let eyes = null;
  for (const u of combat.state.units) {
    if (u.found || u.left || !isFoe(u)) continue;
    eyes ||= lookouts(combat);
    if (inSight(combat, u, eyes)) u.found = true;
  }
}
export const forget = (combat) => { for (const u of combat.state.units) delete u.found; };

// What `unit` can pick from: someone the party hasn't found isn't there.
export function withoutDormant(combat, unit, fn) {
  if (!unit || !fogOn(combat.state) || isFoe(unit)) return fn();
  const away = combat.state.units.filter((u) => u.pos && dormant(combat, u)).map((u) => [u, u.pos]);
  if (!away.length) return fn();
  for (const [u] of away) u.pos = null;
  try { return fn(); } finally { for (const [u, pos] of away) u.pos = pos; }
}
export const aimsAtDormant = (combat, unit, choice) => Boolean(unit && !isFoe(unit) && fogOn(combat.state)
  && [choice?.targetId, ...(choice?.targets || []), ...(choice?.targetIds || [])].some((id) => id && dormant(combat, combat.unit(id))));

// A history line only the GM reads: about someone the players can't see, unless it names a PC (they got hit by it).
export function secretLine(combat, unitId, text) {
  const s = combat.state;
  if (!fogOn(s)) return false;
  const u = unitId ? s.units.find((x) => x.id === unitId) : null;
  if (u) return hidden(combat, u) && (dormant(combat, u) || !s.units.some((x) => x.character.team === "pc" && text.includes(x.character.name)));
  return s.units.some((x) => dormant(combat, x) && text.includes(x.character.name));
}
// An event that only concerns characters the players can't see.
export function secretEvent(combat, event) {
  if (!fogOn(combat.state)) return false;
  const ids = [event.unitId, event.targetId, event.attackerId, event.heldId].filter(Boolean).map((id) => combat.unit(id)).filter(Boolean);
  return ids.length > 0 && ids.every((u) => hidden(combat, u));
}
