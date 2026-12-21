// The claw machine's rules (hallucination preview; Jason, 2026-12-21): "the claw grabs ability balls in their current
// pool. The player gets 3 chances, with a 25% chance of success each time. increase or decrease this chance by 5-10%
// depending on skill." Skill here is how well the claw is centred on the ball when it drops. The show: ui/clawmachine.js.
// "Don't show the odds. Also lets have the first attempt get -15% odds, and the 2nd attempt gets -5% odds" (Jason, same day).
export const CLAW = { tries: 3, base: 0.25, byTry: [-0.15, -0.05, 0], seconds: 20 };

// How far off the ball's centre the claw came down, in ball radii: the chance changes by 5 or 10 points.
export const CLAW_AIM = [
  { within: 0.25, change: 0.10, word: "DEAD CENTER" },
  { within: 0.5, change: 0.05, word: "GOOD AIM" },
  { within: 0.8, change: 0, word: "A FAIR GRAB" },
  { within: 1.15, change: -0.05, word: "OFF CENTER" },
  { within: Infinity, change: -0.10, word: "WAY OFF" },
];
// attempt: 1, 2 or 3. The chance never goes below 0 (a first try that's way off can't win).
export function clawGrip(offset, attempt) {
  const a = CLAW_AIM.find((x) => offset <= x.within) || CLAW_AIM[CLAW_AIM.length - 1];
  return { word: a.word, change: a.change, chance: Math.max(0, Math.round((CLAW.base + a.change + CLAW.byTry[attempt - 1]) * 100) / 100) };
}
export const clawHolds = (offset, attempt, rng = Math.random) => rng() < clawGrip(offset, attempt).chance;

// The balls put in the machine: the pool in proportion, never more than `max`, at least one of each Ability.
export function clawBalls(pool, max = 64) {
  const total = pool.reduce((s, e) => s + e.balls, 0), k = total > max ? max / total : 1;
  return pool.flatMap((e) => Array(Math.max(1, Math.round(e.balls * k))).fill(e.id));
}
