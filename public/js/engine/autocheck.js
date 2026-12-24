// A check the game rolls by itself in a fight (Mark, Call Out, Wireless Takeover, Purge Nanites, a Dodge against a Drone).
// Jason, 2026-12-23: every in-fight roll that isn't damage is a check, so these follow the same rules as one rolled by hand:
// Die Fusion, Dice Explosions!, lost Core or Hurt Me More, and Lucky 7's.
import { newDiceRun, addThrow, checkBonus } from "./abilities.js";
import { checkTotal } from "./dice.js";
import { rollingDice, skillLevel, corePenalty } from "./rules.js";

export function autoCheck(rng, character, attribute, skill, { modifier = 0, discardHighest = false, luck = null } = {}) { // luck: the 13 and 14 Balls (engine/poolfight.js)
  const sides = rollingDice(character, attribute);
  const run = newDiceRun(sides, sides.map(() => attribute));
  for (let guard = 0; run.pending && guard < 40; guard += 1) addThrow(run, character, run.pending.sides.map((s) => 1 + Math.floor(rng() * s)));
  const check = checkTotal({ results: run.values, skill: skill ? skillLevel(character, skill) : 0, corePenalty: corePenalty(character), discardHighest, modifier: modifier + checkBonus(character, run.values, { inFight: true, sevens: run.sevens }) });
  return { ...(luck ? luck(check) : check), results: run.values };
}
