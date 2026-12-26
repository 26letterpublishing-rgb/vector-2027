// Base Ball (Jason, 2026-12-25): an extremely rare Ability, 1 ball, at STR 13 and a Vector Score of 70 or more.
// "Double your Throw Range and Thrown Weapon/Object damage." Grenades count too, and the ×2 is its own multiplier, so an
// Amp raises it (thrown objects never use Amps: a plain ×2).
export const BASE_BALL = "base-ball";
export const BASE = { str: 13, score: 70, range: 2, damage: 2 };
const owns = (c) => (c?.abilities || []).some((a) => (a.id || a.name) === BASE_BALL);
export const throwFar = (c) => (owns(c) ? BASE.range : 1);
// The multiplier for this attack, as a list for computeDamage's `mults` (empty when it isn't a throw).
export const throwMults = (c, pf) => (owns(c) && (pf?.thrown || pf?.kind === "grenade" || pf?.kind === "thrown-object") ? [{ key: "base-ball", label: "Base Ball", value: BASE.damage }] : []);
