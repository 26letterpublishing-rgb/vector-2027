// A check built throw by throw, for the death save and First Aid: Die Fusion and Dice Explosions! (engine/abilities.js)
// work on them as on any Attribute check (2026-12-13). The screen throws dice() until it's null; throws() is what goes
// to the GM's computer, which replays it (replayRun).
import { newDiceRun, addThrow, fusePartners, hasAbility } from "../engine/abilities.js";
import { diceLabel } from "./playerui.js";

export function diceRun(c, attr, pool) {
  const run = newDiceRun(pool, pool.map(() => attr));
  const fuses = hasAbility(c, "fusion", attr);
  return {
    dice: () => run.pending?.sides || null,
    take: (results) => { addThrow(run, c, results); },
    values: () => run.values,
    throws: () => run.throws.map((t) => t.results),
    // What sprouted, and the pool it joins; null on the first throw
    note: () => (run.throws.length ? `Dice Explosion! ${diceLabel(run.pending.sides)} joins ${run.values.join(", ")}` : null),
    // For roller.rollPool
    options: () => ({
      fusion: fuses, fuseGroups: fuses ? run.pending.sides.map(() => attr) : null,
      holdFused: (results) => Boolean(addThrow(JSON.parse(JSON.stringify(run)), c, results).pending),
      carryFused: run.throws.length > 0, fusePartners: fusePartners(run, c),
    }),
  };
}
