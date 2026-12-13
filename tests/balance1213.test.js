// Jason's balance fixes after the item card review (2026-12-13).
import { test } from "node:test";
import assert from "node:assert/strict";
import { WEAPONS } from "../public/js/engine/config.js";
import { CATALOG, diceLabel } from "../public/js/engine/shop.js";

test("the five buffed weapons and two new prices", () => {
  const dice = { "sunrise-launcher": "16d12", "heavy-top-sniper": "7d10", "lance-rail-sniper": "6d12", "elephant-cannon": "7d12", "skyshot-flak-gun": "4d10" };
  for (const [id, d] of Object.entries(dice)) assert.equal(diceLabel(WEAPONS[id].damageDice), d, id);
  const price = (id) => CATALOG.find((i) => i.id === id).price;
  assert.deepEqual([price("combat-boots"), price("leather-jacket"), price("cm-first-aid")], [15, 35, 25]);
});
test("the Elephant Cannon is the biggest single hit of any carried gun (launchers apart), as its card says", () => {
  const avg = (w) => w.damageDice.reduce((s, d) => s + (d + 1) / 2, 0);
  for (const w of Object.values(WEAPONS)) if (w.kind === "gun" && w.type !== "Rocket Launcher" && w.id !== "elephant-cannon") assert.ok(avg(w) < avg(WEAPONS["elephant-cannon"]), w.name);
});
