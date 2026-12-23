// Buying Willpower gives its new Exertion at once (Jason, 2026-12-23).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buy } from "../public/js/engine/advancement.js";
import { gainAbility } from "../public/js/engine/clawprize.js";
import { PLAYABLE_RACES, createCharacter } from "../public/js/engine/creation.js";
import { exertionMax } from "../public/js/engine/rules.js";

const made = (dice, current) => {
  const c = createCharacter({ id: "x", name: "Test", race: PLAYABLE_RACES[0], className: "Drone Shepherd", skills: ["Gambling", "Dodge", "Mechanics", "Incognito"] });
  c.attributes.WIL = { ...c.attributes.WIL, visible: true, dice };
  c.exertion = { current, max: exertionMax(c) };
  c.xp = 999;
  return c;
};

test("the new point comes filled, and spent points stay spent", () => {
  const c = made([4, 4, 4], 0); // Rating 3: 1 Exertion, already spent
  assert.ok(buy(c, { type: "die-add", attr: "WIL" }).ok);
  assert.deepEqual(c.exertion, { current: 1, max: 2 });
  assert.ok(buy(c, { type: "die-up", attr: "WIL", index: 0 }).ok); // Rating 5: still 2
  assert.deepEqual(c.exertion, { current: 1, max: 2 });
});

test("other purchases don't touch Exertion", () => {
  const c = made([6, 6, 6, 6], 1);
  c.attributes.STR = { ...c.attributes.STR, visible: true, dice: [4] };
  assert.ok(buy(c, { type: "die-add", attr: "STR" }).ok);
  assert.deepEqual(c.exertion, { current: 1, max: 4 });
});

test("four d12s of Willpower are 10; Energy still adds its own", () => {
  const c = made([12, 12, 12, 12], 3);
  assert.equal(c.exertion.max, 10);
  gainAbility(c, "energy", 1);
  assert.deepEqual(c.exertion, { current: 4, max: 11 });
});

test("Self-Control reveals a hidden Willpower and its Exertion", () => {
  const c = made([4, 4], 0);
  c.attributes.WIL.visible = false;
  c.exertion = { current: 0, max: 0 };
  const r = buy(c, { type: "skill", skill: "Self-Control" });
  assert.equal(r.revealed, "WIL");
  assert.deepEqual(c.exertion, { current: 1, max: 1 });
});
