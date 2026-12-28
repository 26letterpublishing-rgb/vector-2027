// The Network ratings rise by themselves (Jason, 2026-12-27): "some way that the Network stats raise on their own, based on
// the characters stats and their Vector score. Never Elimination ... slooooowly ... after Vector score 50+ ... around 80
// Milestones or 20 sessions before any of them go over 50%".
// At each Begin Session, from a Vector Score of 50%: one of the five is drawn like a ball from the machine (1 ball, +1 for
// every 2 levels in the better of its two Skills), then a secret 1D10 has to beat its number for it to rise by 1.
// So each point is harder to get than the last. Nobody is told; the GM sees the numbers on the Network tab.
import { NETWORK_STATS, clampRating } from "./network.js";
import { skillLevel } from "./rules.js";
import { lockNetwork } from "./poolballs.js";

export const GROWTH = { from: 50, die: 10, perBall: 2 };
export const GROWTH_SKILLS = {
  finance: ["Gambling", "Mathematics"], punctuality: ["Vehicles", "Navigate"], criminality: ["Thievery", "Firearms"],
  observation: ["Computers", "Awareness"], reputation: ["Deceive", "Intimidate"],
};
export const growthBalls = (c, key) => 1 + Math.floor(Math.max(...GROWTH_SKILLS[key].map((s) => skillLevel(c, s))) / GROWTH.perBall);

// Returns the rating that rose, or null. Call it once the session's Vector Score has moved.
export function growRating(c, random = Math.random) {
  const net = c?.network;
  if (!net || c.deceased || !(net.vectorScore >= GROWTH.from)) return null;
  const keys = NETWORK_STATS.map((s) => s.key), balls = keys.map((k) => growthBalls(c, k));
  let at = random() * balls.reduce((a, b) => a + b, 0);
  const key = keys.find((k, i) => (at -= balls[i]) < 0) || keys.at(-1);
  net.ratings ||= {};
  const now = Number(net.ratings[key]) || 0;
  if (1 + Math.floor(random() * GROWTH.die) <= now) return null;
  net.ratings[key] = clampRating(now + 1);
  return lockNetwork(c) ? null : key; // the Cue Ball: they all stay at 0
}
