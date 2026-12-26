// Solar Eclipse (Jason, 2026-12-26: "There is a 50% chance your hallucinations will instead send to another random PC."). Each
// one its owner's phone picks may go to another PC whose phone is connected, with or without Ghost Eyes. It's theirs from
// then on, prizes too, and it stops there. If nobody can have it, it stays. Only the GM is told (their Inbox).
// The way there, through the GM's computer (LobbyHost ghostSend): the owner's phone asks ("ghost-send"), the others are
// offered it one at a time ("ghost-offer", "ghost-answer"), then the owner's phone lets go of it ("ghost-result") and the other takes it ("ghost-take").
export const SOLAR_ECLIPSE = "solar-eclipse";
export const ECLIPSE = { nul: 15, score: 120, chance: 0.5, offerMs: 2500, allMs: 9000, waitMs: 14000 };
export const eclipsed = (c, rng = Math.random) => (c?.abilities || []).some((a) => (a.id || a.name) === SOLAR_ECLIPSE) && rng() < ECLIPSE.chance;

// Who may be offered one, in a random order. players: [{ id, online }].
export function eclipseTargets(from, players, characters, rng = Math.random) {
  const list = players.filter((p) => p.online && p.id !== from && characters[p.id] && !characters[p.id].deceased).map((p) => p.id);
  for (let i = list.length - 1; i > 0; i -= 1) { const k = Math.floor(rng() * (i + 1)); [list[i], list[k]] = [list[k], list[i]]; }
  return list;
}
