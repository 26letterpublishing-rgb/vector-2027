// The warning before a PC attacks their own side (Jason, 2026-12-24).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

const who = (id, team, extra = {}) => Object.assign(makeDuelFighter({ id, name: id, team, rating: 4 }), extra);
test("only a PC aiming at their own side is asked, and never in a free-for-all", () => {
  const fighters = () => [who("a", "pc"), who("b", "pc"), who("friend", "npc", { ally: true }), who("foe", "npc"), who("foe2", "npc")];
  const c = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: fighters(), freeForAll: false });
  const names = (unitId, choice, cb = c) => cb.ownSideTargets(unitId, choice).map((u) => u.id);
  assert.deepEqual(names("a", { targetId: "b" }), ["b"]);
  assert.deepEqual(names("a", { targetId: "friend" }), ["friend"]);
  assert.deepEqual(names("a", { targetId: "foe" }), []);
  assert.deepEqual(names("a", { targets: ["foe", "b"] }), ["b"]); // the Minigun
  assert.deepEqual(names("foe", { targetId: "foe2" }), []); // the GM knows
  assert.deepEqual(names("a", { targetId: "b" }, new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: fighters(), freeForAll: true })), []);
});
