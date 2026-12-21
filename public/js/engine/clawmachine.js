// The claw machine's rules (hallucination preview; Jason, 2026-12-21): "the claw grabs ability balls in their current
// pool. The player gets 3 chances, with a 25% chance of success each time. increase or decrease this chance by 5-10%
// depending on skill." Skill here is how well the claw is centred on the ball when it drops. The show: ui/clawmachine.js.
// "Don't show the odds. Also lets have the first attempt get -15% odds, and the 2nd attempt gets -5% odds" (Jason, same day).
// "Let's add a pity bonus of +10% to the final attempt." Then: "increase the odds of the second attempt by 10% and the third attempt gets an additional +15%".
// Then: "add an additional +5% to all odds. The 3rd attempt gets an additional +5% on top of that".
// "Once the claw starts moving from pushing the stick, start a 20 second timer. Once its up the claw goes down
// automatically with a -5% penalty." idle: *a stick nobody touches for this long starts the timer too, so it always ends.
export const CLAW = { tries: 3, base: 0.25, byTry: [-0.1, 0.1, 0.35], seconds: 20, late: -0.05, idle: 60 };

// How far off the ball's centre the claw came down, in ball radii: the chance changes by 5 or 10 points.
export const CLAW_AIM = [
  { within: 0.25, change: 0.10 },
  { within: 0.5, change: 0.05 },
  { within: 0.8, change: 0 },
  { within: 1.15, change: -0.05 },
  { within: Infinity, change: -0.10 },
];
// attempt: 1, 2 or 3. The chance never goes below 0 (a first try that's way off and late can't win).
export function clawGrip(offset, attempt, late = false) {
  const a = CLAW_AIM.find((x) => offset <= x.within) || CLAW_AIM[CLAW_AIM.length - 1];
  return { chance: Math.max(0, Math.round((CLAW.base + a.change + CLAW.byTry[attempt - 1] + (late ? CLAW.late : 0)) * 100) / 100) };
}
export const clawHolds = (offset, attempt, late, rng = Math.random) => rng() < clawGrip(offset, attempt, late).chance;

// The balls put in the machine: the pool in proportion, never more than `max`, at least one of each Ability.
export function clawBalls(pool, max = 64) {
  const total = pool.reduce((s, e) => s + e.balls, 0), k = total > max ? max / total : 1;
  return pool.flatMap((e) => Array(Math.max(1, Math.round(e.balls * k))).fill(e.id));
}
