// A check built throw by throw, for the death save and First Aid: Die Fusion and Dice Explosions! (engine/abilities.js)
// work on them as on any Attribute check (2026-12-13). The screen throws dice() until it's null; throws() is what goes
// to the GM's computer, which replays it (replayRun).
import { newDiceRun, addThrow, fusePartners, tableDice, hasAbility } from "../engine/abilities.js";
import { diceLabel } from "./playerui.js";
import { keptThrow, keepThrow } from "./keptroll.js";

// keep: this roll's name in ui/keptroll.js (a reload lands on the same faces).
export function diceRun(c, attr, pool, keep = null) {
  const run = newDiceRun(pool, pool.map(() => attr));
  const fuses = hasAbility(c, "fusion", attr);
  return {
    dice: () => run.pending?.sides || null,
    take: (results) => { addThrow(run, c, results); },
    values: () => run.values,
    sevens: () => run.sevens, // Lucky 7's: every 7 thrown, fused ones too
    throws: () => run.throws.map((t) => t.results),
    // What sprouted, and the pool it joins; null on the first throw
    note: () => (run.throws.length ? `Dice Explosion! ${diceLabel(run.pending.sides)} joins ${run.values.join(", ")}` : null),
    // For roller.rollPool
    options: () => ({
      onResolved: (results) => keepThrow(keep, run.throws.length, results),
      showValues: keep && run.pending ? keptThrow(keep, run.throws.length, run.pending.sides) : null,
      fusion: fuses, fuseGroups: fuses ? run.pending.sides.map(() => attr) : null,
      holdFused: (results) => Boolean(addThrow(JSON.parse(JSON.stringify(run)), c, results).pending),
      table: tableDice(run), fusePartners: fusePartners(run, c),
    }),
  };
}
