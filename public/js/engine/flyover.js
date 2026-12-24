// Flyover (Drone Shepherd; Jason, 2026-12-24: "a Drone Shepherd ability that reveals the Fog of War as well").
// While the Drones are on Observe, the whole party sees where every enemy they can fly to is: 10 hexes of flight for each
// Drone in the air. Walls and closed doors stop them (engine/droneflight.js). Like Ping (engine/ping.js) it shows signal
// dots only: nobody is found by it, so they keep waiting at 0% and can't be targeted.
import { flightFrom } from "./droneflight.js";

export const FLYOVER = { id: "ds:flyover", hexesPerDrone: 10 };
const owns = (c) => (c?.abilities || []).some((a) => (a.id || a.name) === FLYOVER.id);

// The map asks every frame, so how far they can fly is worked out again only when something about it changed.
const cache = new WeakMap(); // combat -> Map(shepherd id -> { key, canFly })
export function flyoverSees(combat, unit) {
  for (const { owner, f } of combat.activeFlocks()) {
    if (f.setting !== "observe" || owner.character.team !== "pc" || !owner.pos || !owns(owner.character)) continue;
    const range = combat.airDrones(owner).length * FLYOVER.hexesPerDrone;
    if (!range || combat.inSmoke(unit)) continue;
    const from = combat.hexOf(owner), known = cache.get(combat) || new Map();
    const key = [from.col, from.row, range, combat.board.cols, combat.board.rows, combat.board.walls?.length || 0, Object.keys(combat.state.openedDoors || {}).join()].join("|");
    let mine = known.get(owner.id);
    if (mine?.key !== key) { mine = { key, canFly: flightFrom(combat, from, range) }; known.set(owner.id, mine); cache.set(combat, known); }
    if (mine.canFly(combat.hexOf(unit))) return true;
  }
  return false;
}
