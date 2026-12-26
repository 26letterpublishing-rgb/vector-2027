// The two secret balls (Jason, 2026-12-26): at a Vector Score of 70 or more, each Milestone has a 5% chance that one is in the
// pool, as 1 ball: "Telepathy" for every Race but Human, "26letterpublishing" for Humans. "Mention them nowhere": not in the
// pool lists, the chances, the Golden Token, the Handbook, or the GM's menus.
export const TELEPATHY = "telepathy", LOGO_BALL = "26letterpublishing";
export const SECRETS = [TELEPATHY, LOGO_BALL];
export const SECRET = { score: 70, chance: 0.05, karma: 1111, yomi: 77, calls: 2, backMs: 15000 };
const owns = (c, id) => (c?.abilities || []).some((a) => (a.id || a.name) === id);

// Which one this character could get (score: their Vector Score), or null.
export function secretBallFor(c, score) {
  if (!c?.race || score < SECRET.score) return null;
  const id = c.race === "Human" ? LOGO_BALL : TELEPATHY;
  if (owns(c, id) || (c.bannedAbilities || []).includes(id) || (id === LOGO_BALL && c.logoCall !== undefined)) return null;
  return id;
}

// 26letterpublishing: tap the logo, it vanishes, and the phone rings (ui/logocall.js). Declined, they call back once more.
// c.logoCall = how many calls are left; 0 = over (it never comes back).
// step: "start" | "answered" | "declined"; left: the call it is about, so a message that arrives twice counts once.
export function logoStep(c, step, left = 0) {
  const no = { ok: false, error: "That's already used." };
  if (!c) return no;
  if (step === "start") {
    if (!owns(c, LOGO_BALL) || c.logoCall !== undefined) return no;
    c.abilities = c.abilities.filter((a) => (a.id || a.name) !== LOGO_BALL);
    c.logoCall = SECRET.calls;
    return { ok: true };
  }
  if (!c.logoCall || c.logoCall !== left) return no;
  if (step === "answered") { c.logoCall = 0; return { ok: true, reward: true }; }
  if (step === "declined") { c.logoCall -= 1; return { ok: true }; }
  return no;
}
// The Skills a GM can pick for a check: a secret one only once somebody has it.
export const pickableSkills = (every, secret, characters = [], keep = "") => every.filter((s) => !secret.includes(s) || s === keep || characters.some((c) => c?.skills?.[s] > 0));
