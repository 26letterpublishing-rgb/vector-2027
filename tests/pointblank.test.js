// Point blank (Jason, 2026-11-29): a Firearms gun gets +2 To-Hit against a
// target exactly 1 hex away.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { WEAPONS } from "../public/js/engine/config.js";

function combat() {
  const board = createBoard({ cols: 8, rows: 5 });
  const a = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 3 });
  const b = makeDuelFighter({ id: "b", name: "B", team: "npc", rating: 1 });
  return { c: new Combat({ board, fighters: [a, b] }), a };
}

test("+2 To-Hit at exactly 1 hex, for Firearms guns only", () => {
  const { c, a } = combat();
  const m = WEAPONS.m2911;
  const at = (distance, w = m) => c.gunProfile(a, w, { distance });
  assert.equal(at(1).mods.POINT, 2);
  assert.equal(at(1).modifier, 0 - 1 + 2, "M2911 ±0, one hand −1, point blank +2");
  assert.equal(at(0).mods.POINT, undefined, "same hex: no");
  assert.equal(at(2).mods.POINT, undefined, "2 away: no");
  assert.equal(at(1, WEAPONS["rocket-launcher"]).mods.POINT, undefined, "not the Rocket Launcher");
  assert.equal(at(1, WEAPONS.bearkiller).mods.POINT, undefined, "the Bearkiller's fixed table replaces it");
});
