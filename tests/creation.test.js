import test from "node:test";
import assert from "node:assert/strict";
import { startingRatings, createCharacter, validateChoices, SKILL_TEXT, CLASSES, CLASS_TEXT, upgradeClassName, upgradeSkills } from "../public/js/engine/creation.js";
import { ALL_SKILLS, ACTIONS } from "../public/js/engine/config.js";
import { cleanCharacter } from "../public/js/engine/charfile.js";

test("the Poise Skill is gone: old Poise levels add to Composure, which now speeds up Recovery", () => {
  assert.ok(!ALL_SKILLS.includes("Poise"));
  assert.deepEqual(upgradeSkills({ Poise: 2, Composure: 3, Dodge: 2 }), { Composure: 5, Dodge: 2 });
  assert.deepEqual(upgradeSkills({ Poise: 2 }), { Composure: 2 });
  const old = createCharacter({ id: "p", name: "Old", race: "Human", className: "Drone Shepherd", skills: ["Brawn", "Composure", "Disarm", "Dodge"] });
  const loaded = cleanCharacter({ ...old, skills: { ...old.skills, Poise: 2 }, startingSkills: ["Brawn", "Poise", "Disarm", "Dodge"] });
  assert.equal(loaded.skills.Composure, 4);
  assert.equal(loaded.skills.Poise, undefined);
  assert.deepEqual(loaded.startingSkills, ["Brawn", "Composure", "Disarm", "Dodge"]);
  assert.equal(ACTIONS.punch.phases.recovery.skill, "Composure");
});

test("6 Classes (Jason, 2026-12-06), each with a one-line theme; old names move to the Class they joined", () => {
  assert.deepEqual(CLASSES, ["Drone Shepherd", "Ghostwalker", "Signal Hunter", "Cyborg Ninja", "Chaos Engineer", "Black Courier"]);
  for (const [from, to] of [["Surveillance Specialist", "Signal Hunter"], ["Pattern Breaker", "Signal Hunter"], ["Data Auditor", "Signal Hunter"], ["Trace Eraser", "Ghostwalker"], ["Future Broker", "Black Courier"], ["Overlay Tactician", "Drone Shepherd"]]) assert.equal(upgradeClassName(from), to);
  for (const c of CLASSES) assert.ok(CLASS_TEXT[c], c);
  assert.ok(!CLASSES.some((c) => /ghost/i.test(c) && c !== "Ghostwalker"), "only Ghostwalker says ghost");
  assert.equal(upgradeClassName("Class 3"), "Ghostwalker", "Class 3 was Trace Eraser, which joined the Ghostwalker");
  assert.equal(upgradeClassName("Class 12"), "Black Courier");
  assert.equal(upgradeClassName("Ghostwalker"), "Ghostwalker");
  assert.equal(upgradeClassName("Class 13"), "Class 13");
  const old = createCharacter({ id: "p", name: "Old", race: "Human", className: "Drone Shepherd", skills: ["Brawn", "Composure", "Disarm", "Dodge"] });
  assert.equal(cleanCharacter({ ...old, className: "Class 5" }).className, "Ghostwalker");
});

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
  const c = createCharacter({ id: "p1", name: "Ana", race: "Human", className: "Drone Shepherd", skills: ["Medical", "Mechanics", "Dodge", "Composure"] });
  assert.equal(c.skills.Medical, 2);
  assert.equal(c.attributes.INT.visible, true);
  assert.deepEqual(c.attributes.INT.dice, [4, 4]);
  assert.equal(c.attributes.REA.visible, true);
  assert.equal(c.attributes.STR.visible, false);
  assert.equal(c.hp.stability + c.hp.core, 20);
});

test("validation", () => {
  assert.match(validateChoices({ name: "", race: "Human", className: "Drone Shepherd", skills: [] }), /name/);
  assert.match(validateChoices({ name: "A", race: "Human", className: "Drone Shepherd", skills: ["Dodge", "Dodge", "Melee", "Brawn"] }), /once/);
  assert.equal(validateChoices({ name: "A", race: "Grey", className: "Black Courier", skills: ["Dodge", "Stealth", "Melee", "Brawn"] }), null);
});

test("ATB color is validated and stored with its dark tint", () => {
  const base = { name: "A", race: "Human", className: "Drone Shepherd", skills: ["Dodge", "Stealth", "Melee", "Brawn"] };
  assert.match(validateChoices({ ...base, color: "red" }), /color/);
  const c = createCharacter({ ...base, id: "p", color: "#ec4899" });
  assert.equal(c.color, "#ec4899");
  assert.match(c.colorDark, /^#[0-9a-f]{6}$/);
});

test("every Attribute has a definition and live effects", async () => {
  const { ATTRIBUTE_INFO, attributeCardData } = await import("../public/js/engine/attributeinfo.js");
  const { ATTRIBUTES } = await import("../public/js/engine/config.js");
  const c = createCharacter({ name: "A", race: "Human", className: "Drone Shepherd", skills: ["Brawn", "Composure", "Resilience", "Self-Control"], id: "p" });
  for (const key of ATTRIBUTES) {
    assert.ok(ATTRIBUTE_INFO[key], key);
    const card = attributeCardData(c, key);
    assert.ok(card.affects.length > 0 && card.affects.every(([l, v]) => l && v && !String(v).includes("NaN")), key);
  }
  assert.equal(attributeCardData(c, "HTH").affects.find(([l]) => l.startsWith("Threshold"))[1], "4");
});

test("every Skill has a description", () => {
  for (const s of ALL_SKILLS) assert.ok(SKILL_TEXT[s], s);
});

import { raceName } from "../public/js/engine/creation.js";
import { cleanSetup } from "../public/js/engine/roomsetup.js";
test("the race Greys is now Grey; old saves are renamed", () => {
  assert.equal(raceName("Greys"), "Grey");
  assert.equal(raceName("Human"), "Human");
  assert.ok(cleanSetup({ races: ["Human", "Greys"] }).races.includes("Grey"));
});
