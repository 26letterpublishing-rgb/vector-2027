import test from "node:test";
import assert from "node:assert/strict";
import { startingRatings, createCharacter, validateChoices, SKILL_TEXT } from "../public/js/engine/creation.js";
import { ALL_SKILLS } from "../public/js/engine/config.js";

// The three worked examples in "Character Sheet and Attribute Unlocks r112526".
test("Awareness, Intuition, Investigate, Firearms -> PER 3, DEX 1", () => {
  assert.deepEqual(startingRatings(["Awareness", "Intuition", "Investigate", "Firearms"]).ratings, { PER: 3, DEX: 1 });
});

test("Composure, Disarm, Melee, Firearms -> DEX 2, STR 1, PER 1", () => {
  assert.deepEqual(startingRatings(["Composure", "Disarm", "Melee", "Firearms"]).ratings, { DEX: 2, STR: 1, PER: 1 });
});

test("Melee, Brawn, Firearms, Awareness -> STR 1, PER 1, DEX 2", () => {
  assert.deepEqual(startingRatings(["Melee", "Brawn", "Firearms", "Awareness"]).ratings, { STR: 1, PER: 1, DEX: 2 });
});

test("four Skills always give four Rating points", () => {
  for (let i = 0; i < 200; i += 1) {
    const pool = [...ALL_SKILLS].sort(() => Math.random() - 0.5).slice(0, 4);
    const total = Object.values(startingRatings(pool).ratings).reduce((a, b) => a + b, 0);
    assert.equal(total, 4, pool.join(", "));
  }
});

test("createCharacter: Skills at Level 2, hidden Attributes stay hidden, HP 20", () => {
  const c = createCharacter({ id: "p1", name: "Ana", race: "Human", className: "Class 1", skills: ["Medical", "Mechanics", "Dodge", "Poise"] });
  assert.equal(c.skills.Medical, 2);
  assert.equal(c.attributes.INT.visible, true);
  assert.deepEqual(c.attributes.INT.dice, [4, 4]);
  assert.equal(c.attributes.REA.visible, true);
  assert.equal(c.attributes.STR.visible, false);
  assert.equal(c.hp.stability + c.hp.core, 20);
});

test("validation", () => {
  assert.match(validateChoices({ name: "", race: "Human", className: "Class 1", skills: [] }), /name/);
  assert.match(validateChoices({ name: "A", race: "Human", className: "Class 1", skills: ["Dodge", "Dodge", "Melee", "Brawn"] }), /once/);
  assert.equal(validateChoices({ name: "A", race: "Greys", className: "Class 12", skills: ["Dodge", "Stealth", "Melee", "Brawn"] }), null);
});

test("every Skill has a description", () => {
  for (const s of ALL_SKILLS) assert.ok(SKILL_TEXT[s], s);
});
