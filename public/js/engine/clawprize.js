// The claw machine's ball is a real Ability (hallucination #80; Jason, 2026-12-21: "If a ball is obtained, the player
// actually gets the new ability!"). In a room the GM's computer gives it. The game itself: engine/clawmachine.js.
import { lottery, abilityInfo } from "./abilities.js";
import { exertionMax, growExertion } from "./rules.js";

// Adds an Ability to character c (Milestone rewards use this too).
export function gainAbility(c, id, milestone) {
  const info = abilityInfo(id);
  const exertion = exertionMax(c);
  (c.abilities ||= []).push(info.kind ? { id: info.id, name: info.name, milestone } : { name: id, milestone });
  // Energy: the new point of Exertion is there to use straight away.
  growExertion(c, exertion);
  return info;
}
// The won ball: only an Ability that's in their pool right now. Returns its info, or null.
export function applyClawPrize(c, id) {
  if (!c || !lottery(c).some((e) => e.id === id)) return null;
  return gainAbility(c, id, c.milestonesSeen || 0);
}
