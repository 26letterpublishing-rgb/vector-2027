// Hot Delivery and Care Package on the fight screen (Black Courier, engine/couriertricks.js).
// The engine changes the fighter and emits { type: "courier", unitId, change }. Everyone sees a callout where a
// drone drops something; the GM's computer makes the same change to the party roster in an encounter and tells
// that player's phone (like a Cart Mart order mid-fight).
import { applyCourierChange } from "../engine/couriertricks.js";
import { ENCOUNTER, app, combat, guest, host, map, playerViewOf, readRoster, writeRoster } from "../main.js";
import { refreshEquipment } from "./equipment.js";
import { rosterFor } from "./partysync.js";

export function courierEvent(event) {
  if (event?.type !== "courier") return;
  const unit = combat.unit(event.unitId);
  if (event.change?.add && unit?.pos) map.callout(unit.pos, "DROP!", 1100);
  app.sig = "";
  if (!guest && ENCOUNTER && host) {
    const pid = (ENCOUNTER.seats || {})[event.unitId];
    const roster = pid ? readRoster() : null;
    const rc = roster && rosterFor(roster, event.unitId);
    if (rc && applyCourierChange(rc, event.change)) {
      writeRoster(roster);
      host.toPlayers({ type: "shop-update", character: playerViewOf(rc) }, pid);
    }
  }
  refreshEquipment();
}
