// The Marble (Jason, 2026-12-25): an extremely rare Ability, 1 ball, at Athletics 5 and a Vector Score of 80 or more.
// "+5 Move Speed." Hydraulic Legs double it too.
export const MARBLE = "the-marble";
export const MARBLE_RULES = { athletics: 5, score: 80, speed: 5 };
export const marbleSpeed = (c) => ((c?.abilities || []).some((a) => (a.id || a.name) === MARBLE) ? MARBLE_RULES.speed : 0);
