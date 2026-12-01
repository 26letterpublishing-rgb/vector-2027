// Xithx are NPCs only (Jason, 2026-11-30).
import { test } from "node:test";
import assert from "node:assert/strict";
import { PLAYABLE_RACES, RACES, validateChoices } from "../public/js/engine/creation.js";
import { buildNpc, validateNpc } from "../public/js/engine/npcs.js";

const choices = { name: "Z", className: "Drone Shepherd", skills: ["Brawn", "Composure", "Disarm", "Dodge"] };

test("players can't choose Xithx; the other four Races stay", () => {
  assert.deepEqual(PLAYABLE_RACES, ["Human", "Nordic Flaxen", "Draco Prime", "Greys"]);
  assert.equal(validateChoices({ ...choices, race: "Xithx" }), "Choose a Race.");
  for (const race of PLAYABLE_RACES) assert.equal(validateChoices({ ...choices, race }), null);
});

test("the GM can make a Xithx NPC; a Race is optional", () => {
  const t = { id: "x", name: "Watcher", sprite: "Analyst", color: "#a855f7", rating: 6, skill: 3, race: "Xithx" };
  assert.ok(RACES.includes("Xithx"));
  assert.equal(validateNpc(t), null);
  assert.equal(buildNpc(t, "n1").race, "Xithx");
  assert.equal(validateNpc({ ...t, race: "" }), null);
  assert.equal(validateNpc({ ...t, race: "Bugbear" }), "Unknown Race.");
});

test("players can't pick the Xithx icon; NPCs still can", async () => {
  const { SPRITES, PC_SPRITES } = await import("../public/js/ui/sprites.js");
  assert.ok(SPRITES.includes("Xithx"));
  assert.ok(!PC_SPRITES.includes("Xithx"));
  assert.equal(PC_SPRITES.length, SPRITES.length - 1);
});

test("every playable Race explains what it is", async () => {
  const { RACE_TEXT, PLAYABLE_RACES } = await import("../public/js/engine/creation.js");
  for (const r of PLAYABLE_RACES) assert.ok(RACE_TEXT[r]?.length > 150, r);
});
