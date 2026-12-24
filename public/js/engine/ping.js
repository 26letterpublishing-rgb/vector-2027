// Ping (Signal Hunter; Jason, 2026-12-24): once per fight, for 30 s of fight time, the whole party sees where every enemy
// on the map is, and smoke doesn't block the party's sight.
// Someone the party hasn't found (engine/fog.js) shows as a signal dot only: it doesn't find them, so they keep waiting
// at 0% and can't be targeted. A hidden Ghostwalker (Unseen Movement) and anyone Erased give no signal.
// combat.state.pings = [{ by: unitId, until }]
import { hidden } from "./fog.js";
import { isUnseen } from "./unseen.js";

export const PING_ID = "sh:ping";
export const PING_SECONDS = 30;

const running = (combat) => (combat.state.pings || []).filter((p) => p.until > combat.state.time);
// Is this fighter in a party with a Ping running?
export const pinged = (combat, unit) => Boolean(unit && running(combat).some((p) => { const by = combat.unit(p.by); return by && (by.id === unit.id || !combat.isEnemy(by, unit)); }));

export function sendPing(combat, unit) {
  combat.state.pings = [...running(combat), { by: unit.id, until: combat.state.time + PING_SECONDS }];
}
// The dots on the players' map: [{ id, pos, left }], left = seconds the Ping still runs.
export function signalDots(combat) {
  const left = Math.max(0, ...running(combat).filter((p) => combat.unit(p.by)?.character.team === "pc").map((p) => p.until - combat.state.time));
  if (!left || combat.state.status !== "running") return [];
  return combat.state.units.filter((u) => u.pos && !u.defeated && !u.left && !u.bm?.erased && !isUnseen(u) && hidden(combat, u)).map((u) => ({ id: u.id, pos: { ...u.pos }, left }));
}
