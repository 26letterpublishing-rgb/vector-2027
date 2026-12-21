// The extra die (hallucination #76; Jason, 2026-12-21): "Make it a D12, with a 25% chance to be a D20." It joins the
// player's next check outside a fight, after their own dice have settled, and its number is real: it goes in the pool.
// The GM's computer arms it and picks its size: c.extraDie = { id, sides }; used up when that check's result is in.
import { addThrow, newDiceRun, replayRun } from "./abilities.js";

export const EXTRA_DIE = { sides: 12, rare: 20, chance: 0.25 };
const OWNER = "extra"; // no Attribute: it never fuses or explodes

export function armExtraDie(c, rng = Math.random, id = Date.now()) {
  if (!c || c.extraDie) return false;
  c.extraDie = { id, sides: rng() < EXTRA_DIE.chance ? EXTRA_DIE.rare : EXTRA_DIE.sides };
  return true;
}
// Put the die into a finished dice run (engine/abilities.js newDiceRun).
export function addExtraDie(run, sides, value) {
  run.pending = { sides: [sides], owners: [OWNER] };
  run.extra = sides;
  return addThrow(run, null, [value]);
}
// The GM's computer: a check came back with the extra die as its last throw. Returns { run, own } (own: the run without
// it), or null when the throws don't fit. A die that wasn't armed is left out: run is the player's own dice.
export function replayExtra(c, pool, owners, throws) {
  const mine = throws.slice(0, -1), value = throws.at(-1)?.[0], sides = c.extraDie?.sides;
  const own = replayRun(c, pool, owners, mine);
  if (!own) return null;
  if (!sides) return { run: own, own, mine };
  if (throws.at(-1).length !== 1 || !Number.isInteger(value) || value < 1 || value > sides) return null;
  const run = newDiceRun(pool, owners);
  for (const t of mine) addThrow(run, c, t);
  addExtraDie(run, sides, value);
  c.extraDie = null;
  return { run, own, mine, sides, value };
}
