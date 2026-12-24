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

test("everyone gets 1 Poise back per 30 s of fight time, never past the usual number (Jason, 2026-12-24)", async () => {
  const { Combat } = await import("../public/js/engine/combat.js");
  const { createBoard } = await import("../public/js/engine/hexgrid.js");
  const { makeDuelFighter } = await import("../public/js/engine/rules.js");
  const pc = makeDuelFighter({ id: "p", name: "P", team: "pc", rating: 3 });
  pc.abilities = [{ id: "poise", name: "Poise", milestone: 1 }]; pc.skills.Composure = 4;
  const cb = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: [pc, buildNpc({ ...tpl("street-thug"), poise: 3 }, "n")], rng: () => 0.5 });
  cb.place("p", { col: 1, row: 1 }); cb.place("n", { col: 6, row: 3 }); cb.begin();
  const back = []; cb.on((e) => { if (e.type === "poise") back.push(`${e.unitId}${e.left}`); });
  const run = (until) => { while (cb.state.time < until - 1e-6) { const p = cb.state.pending; if (p?.type === "decision") cb.hold(p.unitId); else cb.advance(Math.min(0.5, until - cb.state.time)); } };
  const P = cb.unit("p"), N = cb.unit("n");
  run(10);
  P.poiseUsed = 1; N.poiseUsed = 3;
  run(39.5); assert.deepEqual([cb.poiseLeft(P), cb.poiseLeft(N)], [1, 0]);
  run(40.5); assert.deepEqual([cb.poiseLeft(P), cb.poiseLeft(N)], [2, 1]);
  run(75); assert.deepEqual([cb.poiseLeft(P), cb.poiseLeft(N)], [2, 2]);
  P.poiseUsed = -1; // a point given to them (Talk Them Through) stays
  run(150); assert.deepEqual([cb.poiseLeft(P), cb.poiseLeft(N)], [3, 3]);
  assert.deepEqual(back, ["p2", "n1", "n2", "n3"]);
  N.poiseUsed = 2; cb.recoverPoise(20); cb.reset();
  assert.deepEqual([N.poiseUsed, N.poiseClock], [0, 0]);
});
