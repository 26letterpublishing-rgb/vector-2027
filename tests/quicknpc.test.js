import { test } from "node:test";
import assert from "node:assert/strict";
import { QUICK_WEAPONS, QUICK_CHEST } from "../public/js/engine/npcgear.js";
import { npcLevelFor, npcSkillFor, randomNpcName, randomNpcColor, quickNpcTemplate, NPC_SWATCHES, buildEncounter, validateNpc } from "../public/js/engine/npcs.js";

test("Quick NPC Level: +1 every 5 Milestones, from 1, up to 16", () => {
  assert.deepEqual([0, 4, 5, 9, 10, 49, 75, 80, 95, 200].map(npcLevelFor), [1, 1, 2, 2, 3, 10, 16, 17, 20, 20]);
});

test("Quick NPC Skills: +1 every 15 Milestones, the first at 10, up to 6", () => {
  assert.deepEqual([0, 9, 10, 24, 25, 39, 40, 55, 70, 85, 300].map(npcSkillFor), [1, 1, 2, 2, 3, 3, 4, 5, 6, 6, 6]);
});

test("random names and colors skip the ones already in the fight", () => {
  let i = 0;
  const seq = [0, 0, 0, 0, 0.5, 0.5]; // first two tries give the same name
  const rng = () => seq[i++ % seq.length];
  const first = randomNpcName([], () => 0);
  assert.notEqual(randomNpcName([first], rng), first);
  const used = NPC_SWATCHES.slice(0, -1);
  assert.equal(randomNpcColor(used, Math.random), NPC_SWATCHES.at(-1));
  assert.ok(NPC_SWATCHES.includes(randomNpcColor(NPC_SWATCHES))); // all taken: any
});

test("a quick NPC is a valid template and joins an encounter as a one-off", () => {
  const t = quickNpcTemplate({ name: "  Rook Vance ", sprite: "Laborer", color: "#38bdf8", level: 3, skill: 2 });
  assert.equal(t.name, "Rook Vance");
  assert.equal(validateNpc(t), null);
  const { fighters } = buildEncounter({ pcs: [], npcs: [{ template: t, count: 2 }] });
  assert.deepEqual(fighters.map((f) => f.name), ["Rook Vance 1", "Rook Vance 2"]);
  assert.ok(fighters.every((f) => f.team === "npc" && f.skills.Medical === 2 && f.color === "#38bdf8"));
});

test("Quick NPC's basic gear: every weapon and chest armor on the menus reaches the fighter (Jason, 2026-12-28)", () => {
  const base = { name: "Rook", sprite: "Laborer", color: "#38bdf8", level: 3, skill: 2 };
  const make = (more) => { const t = quickNpcTemplate({ ...base, ...more }); assert.equal(validateNpc(t), null); return buildEncounter({ pcs: [], npcs: [{ template: t, count: 1 }] }).fighters[0]; };
  assert.equal(QUICK_WEAPONS.length, 9);
  for (const gun of QUICK_WEAPONS) assert.ok(JSON.stringify(make({ gun }).items || []).includes(gun), gun);
  for (const chest of QUICK_CHEST) assert.ok(JSON.stringify(make({ chest })).includes(chest), chest);
  const bare = quickNpcTemplate({ ...base, gun: "", chest: "" });
  assert.ok(!("weapon" in bare) && !("wear" in bare));
});
