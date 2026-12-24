// The pool balls: extremely rare Abilities, 1 ball each. "If a Pool Ball is chosen as a Milestone Award, all pool balls are
// removed from the gumball machine for the next 10 Milestone awards" (Jason, 2026-12-24).
// character.poolWait: how many more Milestone awards they stay out of that player's machine. Taking the XP counts as an
// award too*. A pool ball from the claw machine isn't a Milestone award: it starts no wait*.
import { SIX_BALL } from "./sixball.js";
import { MAGIC_8 } from "./magic8.js";

export const POOL_BALLS = new Set(["the-one", SIX_BALL, MAGIC_8]);
export const POOL_WAIT = 10;
export const isPoolBall = (id) => POOL_BALLS.has(id);
export const poolBallsOut = (c) => c?.poolWait > 0;

// A Milestone award was answered with this pick.
export function countPoolWait(c, pick) {
  if (isPoolBall(pick)) {
    c.poolWait = POOL_WAIT;
    // Any others they had locked (Lock-On) go too.
    for (const [slot, id] of Object.entries(c.lockedAbilities || {})) if (isPoolBall(id)) delete c.lockedAbilities[slot];
    if (c.lockedAbilities && !Object.keys(c.lockedAbilities).length) delete c.lockedAbilities;
  } else if (c.poolWait > 0) {
    c.poolWait -= 1;
    if (!c.poolWait) delete c.poolWait;
  }
}
