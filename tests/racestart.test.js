// Race starting Abilities (Jason, 2026-12-07): Nordic Flaxen ×2 Threshold, Grey cheaper INT/PER/REA/WIL dice and a
// half Core Threshold, Human 20 XP, Draco Prime Shapeshift (tests/shapeshift.test.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCharacter, applyRaceStart, HUMAN_START_XP } from "../public/js/engine/creation.js";
import { hpThreshold, coreThreshold, applyDamage } from "../public/js/engine/rules.js";
import { attributeOptions } from "../public/js/engine/advancement.js";
import { heritagePools } from "../public/js/engine/abilities.js";

const SKILLS = ["Athletics", "Brawn", "Resilience", "Firearms"];
const make = (race) => createCharacter({ id: "t", name: "T", race, className: "Signal Hunter", skills: SKILLS });

test("Nordic Flaxen: the Threshold doubles for Stability and Core", () => {
  const human = make("Human"), flaxen = make("Nordic Flaxen");
  assert.ok(hpThreshold(human) > 0);
  assert.equal(hpThreshold(flaxen), hpThreshold(human) * 2);
  assert.equal(coreThreshold(flaxen), hpThreshold(flaxen));
});

test("Grey: Core marks soak half the Threshold (rounded up); Stability keeps all of it", () => {
  const grey = make("Grey");
  const t = hpThreshold(grey);
  assert.equal(coreThreshold(grey), Math.ceil(t / 2));
  // 0 Stability left: a hit of t breaks 2 Core marks (half each).
  const hp = applyDamage({ stability: 0, core: 10 }, t, t, coreThreshold(grey));
  assert.equal(hp.coreLost, 2);
  // Stability still takes t per mark.
  assert.equal(applyDamage({ stability: 10, core: 10 }, t, t, coreThreshold(grey)).stabilityLost, 1);
});

test("Grey: INT, PER, REA and WIL dice cost 2 XP less; other Attributes don't", () => {
  const grey = make("Grey"), human = make("Human");
  for (const key of ["INT", "PER", "REA", "WIL", "STR", "HTH"]) {
    grey.attributes[key].visible = true;
    human.attributes[key].visible = true;
  }
  const add = (c, k) => attributeOptions(c, k).find((o) => o.type === "die-add").cost;
  const up = (c, k) => attributeOptions(c, k).find((o) => o.type === "die-up")?.cost;
  assert.equal(add(grey, "INT"), 2);
  assert.equal(add(human, "INT"), 4);
  assert.equal(up(grey, "WIL"), up(human, "WIL") - 2);
  assert.equal(add(grey, "STR"), 4);
});

test("Human: starts with 20 XP; older characters get it once when their room loads", () => {
  assert.equal(make("Human").xp, HUMAN_START_XP);
  assert.equal(make("Grey").xp, 0);
  const old = { team: "pc", race: "Human", xp: 5, abilities: [{ id: "ph:race:human:1" }, { id: "fusion-STR" }] };
  applyRaceStart(old);
  assert.equal(old.xp, 25);
  assert.deepEqual(old.abilities.map((a) => a.id), ["fusion-STR"], "the blank Race cards go");
  applyRaceStart(old);
  assert.equal(old.xp, 25, "only once");
  const fresh = make("Human");
  applyRaceStart(fresh);
  assert.equal(fresh.xp, 20, "a new Human isn't paid twice");
});

test("Races left the Milestone draws", () => {
  const c = make("Nordic Flaxen");
  assert.equal(heritagePools(c).filter((e) => e.pool === "race").length, 0);
});

test("Draco Prime: Shapeshift in a fight copies anyone's icon, any number of times, and back; others can't", async () => {
  const { Combat } = await import("../public/js/engine/combat.js");
  const { makeDuelFighter } = await import("../public/js/engine/rules.js");
  const { createBoard } = await import("../public/js/engine/hexgrid.js");
  const { fightAbilityOptions, useFightAbility } = await import("../public/js/engine/fightabilities.js");
  const { shapeshift } = await import("../public/js/engine/creation.js");
  const d = makeDuelFighter({ id: "d", name: "Dee", team: "pc", rating: 2, sprite: "Analyst" });
  d.race = "Draco Prime";
  const o = makeDuelFighter({ id: "o", name: "Op", team: "npc", rating: 2, sprite: "Laborer" });
  const combat = new Combat({ board: createBoard({ cols: 8, rows: 4 }), fighters: [d, o], rng: () => 0.5 });
  combat.place("d", { col: 0, row: 0 });
  combat.place("o", { col: 7, row: 3 });
  combat.begin();
  assert.ok(!fightAbilityOptions(combat, "o").some((a) => a.id === "race:shapeshift"), "only a Draco Prime");
  assert.equal(useFightAbility(combat, "d", "race:shapeshift", { targetId: "o" }).ok, true);
  assert.equal(combat.unit("d").character.sprite, "Laborer");
  assert.equal(combat.unit("d").character.name, "Dee", "the name stays");
  assert.equal(useFightAbility(combat, "d", "race:shapeshift", { sprite: "Xithx" }).ok, true, "any icon from the sheet");
  assert.equal(useFightAbility(combat, "d", "race:shapeshift", { targetId: "d" }).ok, true, "back to their own");
  assert.equal(combat.unit("d").character.sprite, "Analyst");
  assert.equal(combat.unit("d").character.trueSprite, undefined);
  assert.equal(useFightAbility(combat, "d", "race:shapeshift", { sprite: "Not-A-Sprite" }).ok, false);
  const c = { sprite: "Analyst" };
  assert.equal(shapeshift(c, "Tourist"), true);
  assert.deepEqual(c, { sprite: "Tourist", trueSprite: "Analyst" });
});
