// The running fight, kept in the GM's tab (2026-12-23), so refreshing the page picks it up where it was instead of
// starting the fight over. The state is plain data; only Infinity needs help on its way through JSON.
const INF = "__infinity__";

export function packFight(combat, extra = {}) {
  return JSON.stringify({ ...extra, at: Date.now(), gearLog: combat.gearLog || [], state: combat.state }, (k, v) => (v === Infinity ? INF : v));
}
export function readFight(text) {
  try {
    const saved = JSON.parse(text || "null", (k, v) => (v === INF ? Infinity : v));
    return saved?.state?.units?.length && ["setup", "running", "ended"].includes(saved.state.status) ? saved : null;
  } catch { return null; }
}
// Put a saved fight into this Combat. The board and the state share the map (heights, walls), as in a new fight.
export function restoreFight(combat, saved) {
  saved.state.freeForAll ??= combat.freeForAll; // (a save from before the state had it)
  combat.state = saved.state;
  combat.gearLog = saved.gearLog || [];
  const a = saved.state.arena, b = combat.board;
  b.cols = a.cols; b.rows = a.rows;
  b.heights = a.heights ||= {};
  b.walls = a.walls = Array.isArray(a.walls) ? a.walls : [];
  b.objectHeights = a.objectHeights ||= {};
  // A Mech's armor is one list, shared by the Mech, its item and its pilot; JSON made three copies of it.
  const units = combat.state.units;
  for (const m of combat.state.mechs || []) {
    const item = m.itemUid && units.flatMap((u) => u.character.items || []).find((i) => i.uid === m.itemUid);
    if (item?.points) item.points = m.points;
    const pilot = units.find((u) => u.mechId === m.id);
    if (pilot?.character.mechArmor) pilot.character.mechArmor = m.points;
  }
}
