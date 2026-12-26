// The Soccer Ball (Jason, 2026-12-25): an extremely rare Ability, 1 ball, at DEX 10, Athletics 3, Composure 3 and a Vector
// Score of 50 or more. "Reduce the time it takes to throw back a grenade by 80%". Every phase; none goes below the usual 0.1 s.
import { CONFIG } from "./config.js";
export const SOCCER_BALL = "the-soccer-ball";
export const SOCCER = { dex: 10, skill: 3, skills: ["Athletics", "Composure"], score: 50, off: 0.8 };
export const hasSoccerBall = (c) => (c?.abilities || []).some((a) => (a.id || a.name) === SOCCER_BALL);

// timing: a throw-back's phases (combat.js grenadeTiming), changed in place.
export function soccerTiming(c, timing) {
  if (!hasSoccerBall(c)) return timing;
  timing.total = 0;
  for (const phase of ["preparation", "execution", "recovery"]) {
    const p = timing[phase];
    p.seconds = Math.max(CONFIG.phaseReduction.minimumSeconds, p.seconds * (1 - SOCCER.off));
    p.reduction = p.base - p.seconds;
    p.causes.push("The Soccer Ball −80%");
    timing.total += p.seconds;
  }
  return timing;
}
