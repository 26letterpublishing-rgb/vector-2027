// Drones can't fly through walls (Jason, 2026-12-24). They fly over people, cars and high ground, but reach a hex only
// if there's an open way to it: around the wall, through a doorway, an opened door, or a hole an explosion made.
// Used by the Drone Shepherd's flock and attack drones, and by Special Delivery. Sky Lift goes over walls (its own text).
import { hexCenter, hexDistance, sameHex } from "./hexgrid.js";
import { neighbors } from "./terrain.js";
import { hasWalls, crossings } from "./walls.js";

const key = (h) => `${h.col},${h.row}`;

// Can a drone starting at `from` fly to these hexes, in `max` hexes or fewer? Returns a function (hex) => true / false.
export function flightFrom(combat, from, max = Infinity) {
  const board = combat.board;
  if (!from || !hasWalls(board)) return (hex) => !from || hexDistance(from, hex) <= max;
  const opened = combat.state.openedDoors || {};
  const seen = new Set([key(from)]);
  let edge = [from];
  for (let n = 0; n < max && edge.length; n += 1) {
    const next = [];
    for (const a of edge) for (const b of neighbors(board, a)) {
      if (seen.has(key(b))) continue;
      const c = crossings(board, hexCenter(board, a), hexCenter(board, b), opened);
      if (c.blocked || c.doors.length) continue;
      seen.add(key(b));
      next.push(b);
    }
    edge = next;
  }
  return (hex) => sameHex(hex, from) || seen.has(key(hex));
}
export const WALLED_OFF = "Walls block the way: a drone can't fly there";
