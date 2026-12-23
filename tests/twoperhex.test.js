// Two characters per hex, no more (Jason, 2026-12-23): "If someone is pushed to a full hex they slide to the next
// left or right hex. if thats not possible they simply don't get pushed".
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard, hexCenter, hexDistance, sameHex } from "../public/js/engine/hexgrid.js";
import { neighbors } from "../public/js/engine/terrain.js";
import { useFightAbility } from "../public/js/engine/fightabilities.js";

const at = (col, row) => ({ col, row });
const F = at(5, 3); // the middle of the map
function fight(spots, { start = true, abilities = {} } = {}) {
  const ids = Object.keys(spots);
  const cb = new Combat({
    board: createBoard({ cols: 12, rows: 8 }), rng: () => 0.5, freeForAll: false,
    fighters: ids.map((id) => Object.assign(makeDuelFighter({ id, name: id.toUpperCase(), team: id[0] === "o" ? "npc" : "pc", rating: 9 }), { abilities: (abilities[id] || []).map((x) => ({ id: x })) })),
  });
  for (const id of ids) assert.ok(cb.place(id, spots[id]), id);
  if (start) assert.ok(cb.begin() !== false);
  return cb;
}
const where = (cb, id) => cb.hexOf(cb.unit(id));
const run = (cb, secs, plan = {}, stop = () => false) => {
  const end = cb.state.time + secs;
  for (let n = 0; n < 4000 && cb.state.time < end && !stop(); n += 1) {
    const p = cb.state.pending;
    if (p?.type === "decision") { const go = plan[p.unitId]; delete plan[p.unitId]; if (!go || !cb.choose(p.unitId, go).ok) cb.hold(p.unitId); } else cb.advance(0.05);
  }
};
const move = (cb, hex) => ({ id: "move", dest: hexCenter(cb.board, hex) });
const said = (cb, re) => cb.state.log.some((l) => re.test(l.text));
// Someone on F pushed away from the hex next to it: where they'd land, and the hexes left and right of that.
function lane(cb) {
  const from = neighbors(cb.board, F)[0], c = hexCenter(cb.board, F), f = hexCenter(cb.board, from);
  const ahead = neighbors(cb.board, F).find((h) => { const p = hexCenter(cb.board, h); return Math.hypot(p.x - (2 * c.x - f.x), p.y - (2 * c.y - f.y)) < 1; });
  return { from: f, ahead, sides: neighbors(cb.board, F).filter((h) => hexDistance(h, ahead) === 1) };
}
const geo = lane({ board: createBoard({ cols: 12, rows: 8 }) });

test("setup: a third fighter can't be put on a hex; the fight's own starting spots find room next to it", () => {
  const cb = fight({ a: F, b: F, c: at(1, 1), o: at(9, 6) }, { start: false });
  assert.equal(cb.place("c", F), false);
  assert.ok(sameHex(where(cb, "c"), at(1, 1)));
  assert.ok(cb.place("a", F)); // moving within your own hex is fine
  assert.ok(cb.place("c", F, { near: true }));
  assert.equal(hexDistance(where(cb, "c"), F), 1);
});

test("nobody can choose to stop on a full hex, but they can walk across it", () => {
  const cb = fight({ a: at(2, 3), b: F, c: F, o: at(9, 6) });
  run(cb, 20, {}, () => cb.state.pending?.unitId === "a");
  const r = cb.choose("a", move(cb, F));
  assert.equal(r.ok, false);
  assert.match(r.error, /two characters are already there/);
  assert.ok(cb.choose("a", move(cb, at(8, 3))).ok);
  run(cb, 20, {}, () => said(cb, /A arrives/));
  assert.ok(sameHex(where(cb, "a"), at(8, 3)));
});

test("two people race for the last place: the later one stops beside it", () => {
  const cb = fight({ a: at(3, 3), b: F, c: at(8, 3), o: at(9, 6) });
  run(cb, 30, { a: move(cb, F), c: move(cb, F) }, () => said(cb, /A arrives/) && said(cb, /C arrives/));
  assert.equal(cb.standingOn(F).length, 2);
  assert.equal(["a", "c"].filter((id) => hexDistance(where(cb, id), F) === 1).length, 1);
});

test("a push into a full hex slides left or right of it", () => {
  const cb = fight({ a: F, b: geo.ahead, c: geo.ahead, o: at(11, 7) });
  cb.pushBack(cb.unit("a"), geo.from, 1, null);
  assert.ok(geo.sides.some((h) => sameHex(h, where(cb, "a"))));
  assert.ok(said(cb, /A is blown back 1 hex, sliding past a full hex/));
});

test("the other side is used when the first is full too; with no room at all they aren't pushed", () => {
  const [l, r] = geo.sides;
  const one = fight({ a: F, b: geo.ahead, c: geo.ahead, d: l, e: l, o: at(11, 7) });
  one.pushBack(one.unit("a"), geo.from, 1, null);
  assert.ok(sameHex(where(one, "a"), r));
  const none = fight({ a: F, b: geo.ahead, c: geo.ahead, d: l, e: l, g: r, h: r, o: at(11, 7) });
  const before = { ...none.unit("a").pos };
  none.pushBack(none.unit("a"), geo.from, 1, null);
  assert.deepEqual(none.unit("a").pos, before);
  assert.ok(said(none, /A isn't pushed/));
});

test("a far push flies over a full hex and lands behind it", () => {
  const cb = fight({ a: F, b: geo.ahead, c: geo.ahead, o: at(11, 7) });
  cb.pushBack(cb.unit("a"), geo.from, 2, null);
  assert.equal(hexDistance(where(cb, "a"), F), 2);
  assert.ok(!said(cb, /sliding/));
});

test("a body on the ground doesn't take a place; someone who gets up on a full hex steps aside", () => {
  const cb = fight({ a: F, o3: F, c: at(2, 3), o: at(9, 6) });
  cb.defeat(cb.unit("o3"));
  assert.equal(cb.hexFull(F, cb.unit("c")), false);
  run(cb, 30, { c: move(cb, F) }, () => said(cb, /C arrives/));
  assert.ok(sameHex(where(cb, "c"), F));
  cb.unit("o3").character.hp.core = 1;
  cb.revive(cb.unit("o3"));
  assert.equal(cb.standingOn(F).length, 2);
  assert.equal(hexDistance(where(cb, "o3"), F), 1);
});

test("a hold stays together: the third one there makes room", () => {
  const cb = fight({ a: F, o: F, b: at(2, 3), o2: at(9, 6) });
  const a = cb.unit("a"), o = cb.unit("o"), b = cb.unit("b");
  a.detaining = "o"; o.detainedBy = "a";
  b.pos = hexCenter(cb.board, F);
  cb.stepOff(a);
  assert.ok(sameHex(where(cb, "a"), F) && sameHex(where(cb, "o"), F));
  assert.ok(!sameHex(where(cb, "b"), F));
});

test("Sidestep doesn't offer a full hex, and joining a fight finds room", () => {
  const next = neighbors(createBoard({ cols: 12, rows: 8 }), F)[0];
  const cb = fight({ a: F, b: next, c: next, o: at(9, 6) }, { abilities: { a: ["sidestep"] } });
  const hexes = cb.sidestepHexes(cb.unit("a"));
  assert.ok(hexes.length && !hexes.some((h) => sameHex(h, next)));
  assert.ok(cb.join(makeDuelFighter({ id: "late", name: "LATE", team: "pc", rating: 4 }), next).ok);
  assert.equal(cb.standingOn(next).length, 2);
});

test("a hidden character isn't given away by a full hex: the choice goes by what the player sees", () => {
  const cb = fight({ a: at(2, 3), b: F, o: F, o2: at(9, 6) });
  cb.unit("o").unseen = { pos: hexCenter(cb.board, at(8, 6)), facing: 0, until: 999 };
  run(cb, 20, {}, () => cb.state.pending?.unitId === "a");
  assert.ok(cb.choose("a", move(cb, F)).ok);
  run(cb, 20, {}, () => said(cb, /A arrives/));
  assert.equal(cb.standingOn(F, { real: true }).length, 2);
});

test("Mandela Teleport swaps places without breaking the rule", () => {
  const cb = fight({ a: F, b: F, o: at(8, 3), o2: at(8, 3) }, { abilities: { a: ["ge:mandela-teleport"] } });
  Object.assign(cb.unit("a").character, { reverence: 9, reverenceUnlocked: true });
  run(cb, 20, {}, () => cb.state.pending?.unitId === "a");
  const r = useFightAbility(cb, "a", "ge:mandela-teleport", { targetId: "o" });
  assert.ok(r.ok, r.error);
  assert.equal(cb.standingOn(F).length, 2);
  assert.equal(cb.standingOn(at(8, 3)).length, 2);
});

// Jason, 2026-12-23: "Test issues where three players attempt to enter the same hex at the same time."
const ring = neighbors(createBoard({ cols: 12, rows: 8 }), F);
function race(who, spots, opts) {
  const cb = fight({ ...Object.fromEntries(who.map((id, i) => [id, spots[i]])), ozz: at(11, 7) }, opts);
  run(cb, 40, Object.fromEntries(who.map((id) => [id, move(cb, F)])), () => who.every((id) => said(cb, new RegExp(`^${id.toUpperCase()} arrives`))));
  assert.ok(who.every((id) => said(cb, new RegExp(`^${id.toUpperCase()} arrives`))), "everyone arrives");
  return cb;
}
test("three players reach the same empty hex at the same moment: two get it, the third stops next to it, the fight goes on", () => {
  const cb = race(["a", "b", "c"], [ring[0], ring[2], ring[4]]);
  const times = cb.state.log.filter((l) => / arrives/.test(l.text)).map((l) => l.time ?? l.t ?? l.at);
  assert.ok(Math.max(...times) - Math.min(...times) < 1e-6, "the same moment");
  assert.equal(cb.standingOn(F).length, 2);
  assert.equal(["a", "b", "c"].filter((id) => hexDistance(where(cb, id), F) === 1).length, 1);
  assert.equal(cb.state.log.filter((l) => /stops next to that hex: two characters are already there/.test(l.text)).length, 1);
  // Each of them still gets their turn, once, and the clock runs on.
  const asked = [], t = cb.state.time;
  for (let n = 0; n < 200 && cb.state.time < t + 5; n += 1) {
    const p = cb.state.pending;
    if (p?.type === "decision") { asked.push(p.unitId); cb.hold(p.unitId); } else cb.advance(0.05);
  }
  for (const id of ["a", "b", "c"]) assert.equal(asked.filter((x) => x === id).length, 1, id);
  assert.ok(cb.state.time >= t + 5);
});

test("six people reach one hex at the same moment: two stay, four spread out, never three on a hex", () => {
  const who = ["a", "b", "c", "o1", "o2", "o3"];
  const cb = race(who, ring);
  assert.equal(cb.standingOn(F).length, 2);
  for (const id of who) assert.ok(cb.standingOn(where(cb, id)).length <= 2);
  assert.ok(cb.standingOn(F).every((u) => u.character.team === "pc")); // ties: players first, as everywhere in the game
});

test("three reach a hex at the same moment while everything around it is full", () => {
  const rest = Object.fromEntries(ring.flatMap((h, i) => (i % 2 ? [[`n${i}`, h], [`m${i}`, h]] : [[`n${i}`, h]])));
  const cb = fight({ a: ring[0], b: ring[2], c: ring[4], ...rest, ozz: at(11, 7) });
  run(cb, 40, { a: move(cb, F), b: move(cb, F), c: move(cb, F) }, () => ["A", "B", "C"].every((x) => said(cb, new RegExp(`^${x} arrives`))));
  for (const u of cb.state.units) assert.ok(cb.standingOn(cb.hexOf(u)).length <= 2);
  assert.equal(cb.standingOn(F).length, 2);
});
