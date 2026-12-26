// The Bowling Ball (Jason, 2026-12-25): an extremely rare Ability, 1 ball, for owners of Momentum Attack at STR 16, HTH 16
// and a Vector Score of 100 or more. "Momentum Attack movement adds +0.75 per hex instead of +0.25" (a Rocket Hammer's
// own 2 hexes too), and "doubles the drift distance": the slide after a Sprint, in the same Recovery time.
export const BOWLING_BALL = "the-bowling-ball";
export const BOWLING = { str: 16, hth: 16, score: 100, perHex: 0.75, drift: 2 };
export const MOMENTUM_PER_HEX = 0.25;
const owns = (c) => (c?.abilities || []).some((a) => (a.id || a.name) === BOWLING_BALL);
export const momentumPerHex = (c) => (owns(c) ? BOWLING.perHex : MOMENTUM_PER_HEX);
export const driftFar = (c) => (owns(c) ? BOWLING.drift : 1);
