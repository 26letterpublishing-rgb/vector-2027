// Plays random fights in random buildings with fog of war on, and checks after every step that nobody hidden leaks out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard, hexCenter, hexAt } from "../public/js/engine/hexgrid.js";
import { dormant, hidden, known, secretEvent } from "../public/js/engine/fog.js";
import { snapshotOf } from "../public/js/net/room.js";
import { placeOrder, deliverDue, wearItem } from "../public/js/engine/shop.js";

const seeded = (seed) => { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
function arm(c) {
  c.karma = 1000;
  placeOrder(c, [{ id: "my-first-glock", qty: 1, color: "Pink" }, { id: "ammo-pst", qty: 2 }], 0);
  deliverDue(c, 1e12);
  wearItem(c, "hip-left", c.items.find((i) => i.weapon).uid);
}

function play(seed) {
  const rand = seeded(seed), pick = (n) => Math.floor(rand() * n);
  const board = createBoard({ cols: 33 + pick(8), rows: 16 + pick(6) });
  const fighters = [], where = {};
  for (let i = 0; i < 3; i += 1) { fighters.push(makeDuelFighter({ id: `p${i}`, name: `Hero${i}x`, team: "pc", rating: 10 + pick(6) })); where[`p${i}`] = { col: 1, row: 3 + i * 3 }; }
  const n = 4 + pick(6);
  for (let i = 0; i < n; i += 1) {
    const c = makeDuelFighter({ id: `n${i}`, name: `Foe${i}x`, team: "npc", rating: 1 + pick(6) });
    if (i === 0 && rand() < 0.3) c.ally = true;
    fighters.push(c); where[c.id] = { col: 3 + pick(board.cols - 4), row: 1 + pick(board.rows - 2) };
  }
  for (const c of fighters) if (rand() < 0.5) arm(c);
  const combat = new Combat({ board, fighters, rng: rand });
  const X = (col) => 12 + 48 * col, H = 4 + 55.43 * board.rows + 28;
  for (let col = 5; col < board.cols - 2; col += 5 + pick(4)) { // walls right across the map, each with a door or a doorway
    const y = 60 + rand() * (H - 160), type = rand() < 0.7 ? "door" : "open";
    combat.drawWall({ x: X(col), y: 0 }, { x: X(col), y }); combat.drawWall({ x: X(col), y }, { x: X(col), y: y + 60 }, type); combat.drawWall({ x: X(col), y: y + 60 }, { x: X(col), y: H });
  }
  combat.setFog(true);
  for (const c of fighters) combat.place(c.id, where[c.id], { near: true });
  const found = new Set(); let waited = 0, shots = 0;
  combat.on((e) => {
    if (e.type !== "log" || e.entry.fog || combat.state.status === "setup") return;
    for (const u of combat.state.units) if (dormant(combat, u) && e.entry.text.includes(u.character.name)) assert.fail(`seed ${seed}: "${e.entry.text}"`);
  });
  combat.begin();
  const phone = new Combat({ board, fighters: [] });
  let steps = 0;
  while (!combat.state.victory && steps < 30000) {
    steps += 1;
    const p = combat.state.pending;
    if (p?.type === "decision") {
      const unit = combat.unit(p.unitId), pc = unit.character.team === "pc";
      assert.ok(!dormant(combat, unit), "nobody gets a turn before they're found");
      const actions = combat.availableActions(unit.id);
      if (pc) for (const a of actions) for (const id of a.targets || []) assert.ok(!combat.unit(id) || !dormant(combat, combat.unit(id)), `seed ${seed}: ${a.id} offers ${id}`);
      for (const u of combat.state.units) assert.ok(u.pos, "everyone is back on the map");
      const foes = combat.state.units.filter((u) => !u.defeated && combat.isEnemy(unit, u));
      const target = foes.filter((u) => !dormant(combat, u)).sort((a, b) => Math.hypot(a.pos.x - unit.pos.x, a.pos.y - unit.pos.y) - Math.hypot(b.pos.x - unit.pos.x, b.pos.y - unit.pos.y))[0];
      let r = { ok: false };
      if (target && rand() < 0.4) r = combat.choose(unit.id, { id: "fire", targetId: target.id, aims: 1 });
      if (r.ok && combat.unit(unit.id).action?.id === "fire") shots += 1;
      if (!r.ok && target && rand() < 0.9) r = combat.choose(unit.id, { id: "punch", targetId: target.id });
      if (!r.ok) { const goal = target && rand() < 0.8 ? target.pos : foes.length && rand() < 0.6 ? foes[pick(foes.length)].pos : hexCenter(board, { col: pick(board.cols), row: pick(board.rows) }); r = combat.choose(unit.id, { id: "move", dest: hexCenter(board, hexAt(board, goal)) }); }
      if (!r.ok) r = combat.choose(unit.id, { id: "move", dest: hexCenter(board, { col: pick(board.cols), row: pick(board.rows) }) });
      if (!r.ok) combat.advance(30);
    } else if (p?.type === "resolution") {
      if (p.step.endsWith("-exertion")) combat.chooseExertion(0);
      else if (p.step === "damage-confirm") combat.confirmDamageRoll();
      else combat.submitRoll(combat.rollSpec().sides.map((s) => 1 + pick(s)));
    } else combat.advance(0.05 + rand() * 0.3);
    for (const u of combat.state.units) {
      if (dormant(combat, u)) {
        waited += 1;
        assert.equal(u.atb, 0); assert.equal(u.action, null); assert.ok(!u.ready && !u.defeated); assert.ok(!found.has(u.id), "nobody is forgotten");
        assert.equal(known(combat, u), false);
      } else if (u.character.team === "npc") found.add(u.id);
      if (u.character.team === "pc" || u.character.ally) assert.ok(!hidden(combat, u) && known(combat, u));
    }
    // A phone works out the same thing from the GM's update.
    if (steps % 40 === 0) {
      phone.state = snapshotOf(combat.state);
      for (const u of combat.state.units) { const v = phone.unit(u.id); assert.equal(hidden(phone, v), hidden(combat, u)); assert.equal(known(phone, v), known(combat, u)); }
      for (const u of combat.state.units) if (dormant(combat, u) && hidden(combat, u)) assert.ok(secretEvent(combat, { type: "x", unitId: u.id }));
    }
  }
  return { victory: combat.state.victory, waited, shots };
}

test("150 random fights in fogged buildings: nobody leaks, nobody stalls", () => {
  let done = 0, waited = 0, shots = 0;
  for (let seed = 1; seed <= 150; seed += 1) { const r = play(seed); if (r.victory) done += 1; if (r.waited) waited += 1; shots += r.shots; }
  assert.ok(shots > 100, `only ${shots} shots fired`);
  assert.ok(done >= 145, `${done} of 150 finished`);
  assert.ok(waited >= 140, `${waited} of 150 had someone waiting`);
});
