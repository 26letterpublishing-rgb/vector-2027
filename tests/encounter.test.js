// GM encounters (party + library NPCs) and Reverence rerolls.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildNpc, buildEncounter, startingHexes, validateNpc, cleanNpc, quickNpcTemplate, DEFAULT_NPCS, OP_JOHNSON, loadNpcs, retireOpJohnson } from "../public/js/engine/npcs.js";
import { createCharacter } from "../public/js/engine/creation.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { attributeDice } from "../public/js/engine/rules.js";

const ana = createCharacter({ id: "pc-ana", name: "Ana", race: "Human", className: "Drone Shepherd", skills: ["Melee", "Brawn", "Dodge", "Composure"], color: "#ec4899" });

test("an NPC template builds a full fighter at its Rating and Skill level", () => {
  const t = { id: "thug", name: "Thug", sprite: "Laborer", color: "#f43f5e", rating: 4, skill: 2 };
  const npc = buildNpc(t, "npc-thug-1");
  assert.equal(npc.team, "npc");
  assert.deepEqual(attributeDice(npc, "DEX"), [4, 4, 4, 4]);
  assert.equal(npc.skills.Melee, 2);
  assert.equal(npc.colorDark.length, 7);
  assert.equal(validateNpc(t), null);
  assert.match(validateNpc({ ...t, name: " " }), /name/);
});

test("the built-in Street Thug starts with Threshold 1 (Jason, 2026-12-20)", async () => {
  const { hpThreshold } = await import("../public/js/engine/rules.js");
  const thug = buildNpc(DEFAULT_NPCS.find((n) => n.id === "street-thug"), "npc-street-thug-1");
  assert.equal(hpThreshold(thug), 1);
  assert.equal(validateNpc(DEFAULT_NPCS[0]), null);
});

test("the third built-in NPC is the Corporate Soldier; OP Johnson is Explore only (Jason, 2026-12-21)", () => {
  const cs = DEFAULT_NPCS.at(-1);
  assert.deepEqual([cs.id, cs.name, cs.rating, cs.skill], ["corporate-soldier", "Corporate Soldier", 10, 3]);
  assert.equal(validateNpc(cs), null);
  const f = buildNpc(cs, "npc-cs-1");
  assert.ok(Object.values(f.skills).every((v) => v === 3));
  assert.ok(!DEFAULT_NPCS.some((n) => n.id === "op-johnson"));
  assert.deepEqual([OP_JOHNSON.rating, OP_JOHNSON.skill], [16, 6]);
  assert.equal(validateNpc(OP_JOHNSON), null);
});

test("an old saved library swaps OP Johnson for the Corporate Soldier", () => {
  const mem = { v: JSON.stringify([DEFAULT_NPCS[0], OP_JOHNSON, { id: "mine", name: "Mine" }]), getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
  assert.deepEqual(loadNpcs(mem).map((n) => n.id), ["street-thug", "corporate-soldier", "mine"]);
  assert.deepEqual(retireOpJohnson([DEFAULT_NPCS[2], OP_JOHNSON]).map((n) => n.id), ["corporate-soldier"]);
});

test("one character plus NPCs makes an encounter; repeated NPCs are numbered", () => {
  const enc = buildEncounter({ pcs: [{ character: ana, playerId: "p1" }], npcs: [{ template: DEFAULT_NPCS[0], count: 2 }], mode: "teams" });
  assert.deepEqual(enc.fighters.map((f) => f.name), ["Ana", "Street Thug 1", "Street Thug 2"]);
  assert.deepEqual(enc.seats, { "pc-ana": "p1" });
  assert.equal(enc.mode, "teams");
  const hexes = startingHexes(enc.fighters);
  assert.equal(hexes["pc-ana"].col, 1);
  assert.equal(hexes["npc-street-thug-1"].col, 6);
  assert.notDeepEqual(hexes["npc-street-thug-1"], hexes["npc-street-thug-2"]);
});

function fightTo(step, { reverence }) {
  const enc = buildEncounter({ pcs: [{ character: ana, playerId: "p1" }], npcs: [{ template: { ...DEFAULT_NPCS.find((n) => n.id === "corporate-soldier"), rating: 1, skill: 1 }, count: 1 }] });
  const c = new Combat({ board: createBoard({ cols: 8, rows: 4 }), fighters: enc.fighters, rng: () => 0.25 });
  c.place("pc-ana", { col: 1, row: 1 });
  c.place("npc-corporate-soldier-1", { col: 2, row: 1 });
  c.begin();
  const pc = c.unit("pc-ana").character;
  if (reverence != null) Object.assign(pc, { reverence, reverenceUnlocked: true });
  c.beginResolution({ attackerId: "pc-ana", targetId: "npc-corporate-soldier-1", batchId: 1 });
  if (step === "attack-roll") c.chooseExertion(0);
  return { c, pc };
}

test("a PC with Reverence spends 2 to reroll their own roll", () => {
  const { c, pc } = fightTo("attack-roll", { reverence: 3 });
  assert.equal(c.spendReverence("pc-ana").ok, true);
  assert.equal(pc.reverence, 1);
  assert.equal(c.spendReverence("pc-ana").ok, false, "only 1 left");
});

test("no Reverence until the GM awards it; NPCs never have it", () => {
  const { c } = fightTo("attack-roll", { reverence: null });
  assert.equal(c.spendReverence("pc-ana").ok, false);
  assert.equal(c.spendReverence("npc-corporate-soldier-1").ok, false);
});

test("Reverence only rerolls a roll that is actually happening", () => {
  const { c } = fightTo("attack-exertion", { reverence: 5 });
  assert.equal(c.spendReverence("pc-ana").ok, false, "still choosing Exertion: nothing rolled yet");
});

test("an Ally NPC fights on the party's side (Jason, 2026-12-21)", () => {
  const friend = { ...DEFAULT_NPCS[0], id: "friend", name: "Friend", ally: true };
  assert.equal(validateNpc(friend), null);
  assert.equal(cleanNpc(friend).ally, true);
  assert.equal(cleanNpc(DEFAULT_NPCS[0]).ally, undefined);
  assert.equal(quickNpcTemplate({ name: "Q", sprite: "Commuter", color: "#22c55e", level: 2, skill: 1, ally: true }).ally, true);
  const enc = buildEncounter({ pcs: [{ character: ana, playerId: "p1" }], npcs: [{ template: friend, count: 1 }, { template: DEFAULT_NPCS[0], count: 1 }] });
  const hexes = startingHexes(enc.fighters);
  assert.equal(hexes["npc-friend-1"].col, 1, "allies start with the party");
  assert.equal(hexes["npc-street-thug-1"].col, 6);
  const c = new Combat({ board: createBoard({ cols: 8, rows: 4 }), fighters: enc.fighters, rng: () => 0.25 });
  for (const [id, hex] of Object.entries(hexes)) c.place(id, hex);
  c.begin();
  const [pc, ally, thug] = ["pc-ana", "npc-friend-1", "npc-street-thug-1"].map((id) => c.unit(id));
  assert.equal(ally.character.team, "npc", "the GM still plays it");
  assert.equal(c.isEnemy(pc, ally), false);
  assert.equal(c.isEnemy(ally, thug), true);
  assert.equal(c.isEnemy(thug, ally), true);
  // The party and its ally win once the thug is down, even with the PC down too.
  pc.defeated = true; c.updateVictory();
  assert.equal(c.state.victory, null, "the ally is still fighting");
  thug.defeated = true; c.updateVictory();
  assert.equal(c.state.victory, "pc");
});
