// NPCs have Poise (Jason, 2026-12-06: "lets give npcs poise to prevent stun locks").
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildNpc, DEFAULT_NPCS, validateNpc } from "../public/js/engine/npcs.js";
import { poiseMax, npcPoiseAnswer } from "../public/js/engine/abilities.js";

const tpl = (id) => DEFAULT_NPCS.find((t) => t.id === id);

test("every NPC has Poise: 1 + Composure ÷ 2, or the GM's number", () => {
  assert.equal(poiseMax(buildNpc(tpl("street-thug"), "t1")), 1);          // Skill level 1
  assert.equal(poiseMax(buildNpc(tpl("network-enforcer"), "e1")), 2);     // Skill level 2
  assert.equal(poiseMax(buildNpc({ ...tpl("street-thug"), poise: 0 }, "t2")), 0);
  assert.equal(poiseMax(buildNpc({ ...tpl("street-thug"), poise: 5 }, "t3")), 5);
  assert.match(validateNpc({ ...tpl("street-thug"), poise: 11 }), /Poise is 0 to 10/);
  assert.equal(validateNpc({ ...tpl("street-thug"), poise: 3 }), null);
});

test("NPCs answer Poise by themselves: shrug off Staggers, interrupts and Tackles; keep it on the damage multiplier", () => {
  assert.deepEqual(npcPoiseAnswer("poise-hit", ["interrupt", "stagger"]), { ignore: ["interrupt", "stagger"] });
  assert.deepEqual(npcPoiseAnswer("poise-tackle"), { spend: true });
  assert.deepEqual(npcPoiseAnswer("poise-dodge"), { spend: false });
});
