// Bug hunt, round three (2026-12-23): the fight's odd corners, items and the Network.
import test from "node:test";
import assert from "node:assert/strict";
import { useItem, undoUse } from "../public/js/engine/itemuse.js";
import { asSeen, realPos } from "../public/js/engine/unseen.js";
import { practiceSnapshot, practiceRefill } from "../public/js/engine/practice.js";
import { undoGear } from "../public/js/engine/fightgear.js";

test("a counterfeit undone gives the item back and touches nothing else", () => {
  const c = { id: "p", name: "P", hp: { stability: 10, core: 10 }, exertion: { current: 2, max: 2 }, attributes: { STR: { dice: [4] } }, items: [{ name: "First Aid Kit", catalogId: "cm-first-aid", amount: 1, fake: true }], created: "2026-01-01T00:00:00.000Z" };
  const party = { p: c };
  const r = useItem({ party, userId: "p", index: 0, name: "First Aid Kit", target: "p" });
  if (!r.ok) return assert.fail(r.error);
  assert.ok(r.counterfeit);
  c.hp = { stability: 1, core: 2 }; c.attributes.STR.dice = [4, 6];
  assert.ok(undoUse(party, r.use));
  assert.deepEqual([c.hp, c.attributes.STR.dice, c.items.length], [{ stability: 1, core: 2 }, [4, 6], 1]);
});

test("an Undo never reaches the character made after the one who used it", () => {
  const use = { playerId: "p", made: { p: "2026-01-01T00:00:00.000Z" }, before: { p: { hp: { stability: 0, core: 1 } } }, after: { p: { hp: { stability: 10, core: 10 } } }, item: { name: "Kit" }, single: true };
  const c = { hp: { stability: 10, core: 10 }, items: [], created: "2026-02-01T00:00:00.000Z" };
  assert.equal(undoUse({ p: c }, use), false);
  assert.deepEqual([c.hp.core, c.items.length], [10, 0]);
});

test("a hidden character's real spot is known while someone else looks", () => {
  const g = { id: "g", pos: { x: 5, y: 5 }, unseen: { pos: { x: 1, y: 1 } } };
  asSeen({ state: { units: [g] } }, "a", () => { assert.equal(g.pos.x, 1); assert.equal(realPos(g).x, 5); });
  assert.equal(g.pos.x, 5);
  assert.equal(realPos(g).x, 5);
});

test("practice gives a lost Drone back; Reset Combat gives Lazarus back", () => {
  const c = { hp: { stability: 1, core: 1 }, items: [], drones: { have: 3, broken: 0 }, lazarus: true };
  const snap = practiceSnapshot(c);
  c.drones.have = 2; delete c.lazarus;
  practiceRefill(c, snap);
  assert.deepEqual([c.drones.have, c.lazarus], [3, true]);
  delete c.lazarus;
  undoGear(() => c, [{ kind: "lazarus", unitId: "x" }]);
  assert.equal(c.lazarus, true);
});
