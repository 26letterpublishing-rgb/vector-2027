// The characters picked at the top of Prompt & Give (Jason, 2026-12-30). Plain data, no page.
// Who a check, a gift or a message goes to: null = everyone (new players included), else the ones picked who still have a character.
export function pickedWho(g, characters) {
  if (!Array.isArray(g?.who)) return "all";
  return g.who.filter((pid) => characters[pid]);
}
// One tap on a character. Everyone means everyone alive; picking the last one of them by hand is Everyone again.
export function tapWho(who, pid, characters) {
  const alive = Object.keys(characters).filter((id) => !characters[id].deceased);
  const now = Array.isArray(who) ? who.filter((id) => characters[id]) : alive;
  const next = now.includes(pid) ? now.filter((id) => id !== pid) : [...now, pid];
  return next.length === alive.length && alive.every((id) => next.includes(id)) ? null : next;
}
