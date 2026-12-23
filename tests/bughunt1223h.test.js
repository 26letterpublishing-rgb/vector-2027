// Bug hunt, round eight (2026-12-23): crowded late-game fights with explosives and Mechs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard, hexCenter, hexDistance, sameHex } from "../public/js/engine/hexgrid.js";
import * as shop from "../public/js/engine/shop.js";

let uid = 0;
const at = (col, row) => ({ col, row });
function fighter(id, team, { mech = false, abilities = [] } = {}) {
  const c = makeDuelFighter({ id, name: id.toUpperCase(), team, rating: 9 });
  c.abilities = abilities.map((x) => ({ id: x }));
  if (mech) {
    shop.addCatalogLine(c, { id: "titan-mk1", name: shop.catalogItem("titan-mk1").name, qty: 1, color: null }, () => `m${++uid}`);
    shop.wearItem(c, "mech", c.items.at(-1).uid);
  }
  return c;
}
function fight(list, objects = []) {
  const cb = new Combat({ board: createBoard({ cols: 14, rows: 8 }), fighters: list.map(([c]) => c), rng: () => 0.5, freeForAll: false });
  const ids = objects.map(([type, hex]) => cb.placeMapObject(type, hex)).map((o, i) => o?.id || cb.state.objects[i].id);
  for (const [c, hex] of list) cb.place(c.id, hex);
  cb.begin();
  return { cb, ids };
}
const spot = (u) => `${Math.round(u.pos.x)},${Math.round(u.pos.y)}`;
// Everyone holds, except whoever has a plan.
function run(cb, secs, plan = {}, stop = () => false) {
  const end = cb.state.time + secs;
  for (let n = 0; n < 4000 && cb.state.time < end && !stop(); n += 1) {
    const p = cb.state.pending;
    if (p?.type === "decision") {
      const go = plan[p.unitId]; delete plan[p.unitId];
      if (!go || !cb.choose(p.unitId, go).ok) cb.hold(p.unitId);
    } else cb.advance(0.05);
  }
}

test("someone who arrives on a crowded hex stands beside the others, not on top of them", () => {
  const { cb } = fight([[fighter("a", "pc"), at(2, 3)], [fighter("b", "pc"), at(5, 3)], [fighter("o", "npc"), at(12, 6)]]);
  run(cb, 20, { a: { id: "move", dest: hexCenter(cb.board, at(5, 3)) } }, () => cb.state.log.some((l) => /A arrives/.test(l.text)));
  const a = cb.unit("a"), b = cb.unit("b");
  assert.ok(sameHex(cb.hexOf(a), cb.hexOf(b)));
  assert.notEqual(spot(a), spot(b));
});

test("a move cut short over a Mech's hex ends beside the Mech", () => {
  for (const how of ["interrupt", "defeat"]) {
    const { cb } = fight([[fighter("a", "pc"), at(2, 3)], [fighter("o", "npc", { mech: true }), at(5, 3)]]);
    const a = cb.unit("a");
    run(cb, 20, { a: { id: "move", dest: hexCenter(cb.board, at(8, 3)) } }, () => a.action?.id === "move");
    assert.equal(a.action?.id, "move");
    a.pos = hexCenter(cb.board, at(5, 3));
    cb[how](a);
    assert.ok(!cb.hexBlockedFor(a, cb.hexOf(a)), how);
  }
});

test("an empty Mech blocks another Mech, and a Mech never steps onto a body", () => {
  const { cb } = fight([[fighter("a", "pc", { mech: true }), at(3, 3)], [fighter("o", "npc", { mech: true }), at(6, 3)], ...["u", "v", "w", "x", "y", "z"].map((id, i) => [fighter(id, "npc"), [at(5, 2), at(5, 3), at(5, 4), at(6, 2), at(6, 4), at(7, 3)][i]])]);
  const a = cb.unit("a");
  cb.leave("o"); // their Mech stays, empty
  for (const id of ["u", "v", "w", "x", "y", "z"]) cb.defeat(cb.unit(id));
  a.pos = hexCenter(cb.board, at(6, 3));
  assert.ok(cb.hexBlockedFor(a, at(6, 3)));
  assert.ok(cb.stepOff(a));
  assert.ok(!cb.hexBlockedFor(a, cb.hexOf(a)));
});

test("a Car's blast reaches what stands beside either of its hexes", () => {
  const { cb, ids: [car, one, two] } = fight([[fighter("a", "pc"), at(1, 1)], [fighter("o", "npc"), at(12, 6)]], [["car", at(6, 3)], ["propane-tank", at(4, 3)], ["propane-tank", at(8, 3)]]);
  const c = cb.mapObject(car), seen = [];
  assert.ok(c.roof);
  // A tank right beside the roof, away from the hood.
  const beside = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((row) => [...Array(14).keys()].map((col) => at(col, row))).find((h) => hexDistance(h, c.roof) === 1 && hexDistance(h, c.hex) === 2);
  cb.mapObject(one).hex = beside; cb.mapObject(two).hex = at(12, 1);
  cb.blastObjects = (list) => seen.push(...list.map((v) => v.id));
  cb.hitMapObject(car, 999, { byId: "a" }); cb.hitMapObject(car, 999, { byId: "a" }); // (one △ a hit)
  run(cb, 3);
  assert.ok(seen.includes(one));
  assert.ok(!seen.includes(two));
});

test("the history of an exploding tank has no empty Attribute in it", () => {
  const { cb, ids } = fight([[fighter("a", "pc"), at(1, 1)], [fighter("o", "npc"), at(6, 3)]], [["propane-tank", at(5, 3)]]);
  cb.hitMapObject(ids[0], 99, { byId: "a" });
  run(cb, 2);
  const text = cb.state.log.map((l) => `${l.text} ${(l.detail || []).join(" ")}`).join("\n");
  assert.match(text, /the Propane Tank blast/);
  assert.doesNotMatch(text, /null|undefined|NaN/);
});

test("Overwrite counts for the objects in a blast too", () => {
  const taken = (amp) => {
    const { cb } = fight([[fighter("a", "pc"), at(1, 1)], [fighter("o", "npc"), at(12, 6)]]);
    let hit = 0;
    cb.blastObjects = (list, f) => { for (const v of list) hit = f(v); };
    cb.profileOf = () => ({ damageAttr: "STR", noPush: true });
    cb.unit("a").overwriteAmp = amp;
    const p = { attackerId: "a", attack: {}, outcome: { critical: true }, blast: { hex: at(5, 3), victims: [], objects: [{ id: "t", share: 1 }] } };
    cb.state.pending = p;
    cb.resolveBlast(p, [6, 6]);
    return hit;
  };
  assert.ok(taken(2) > taken(null));
});

test("someone who joins a running fight in a Mech comes in piloting it, on a hex of its own", () => {
  const { cb } = fight([[fighter("a", "pc"), at(5, 3)], [fighter("o", "npc"), at(12, 6)]]);
  assert.ok(cb.join(fighter("p", "npc", { mech: true }), at(5, 3)).ok);
  const p = cb.unit("p");
  assert.ok(cb.inMech(p) && p.character.mechArmor?.length);
  assert.ok(!sameHex(cb.hexOf(p), cb.hexOf(cb.unit("a"))));
  // Leaving leaves it on the map; coming back doesn't make a second one.
  cb.leave("p");
  assert.ok(cb.join(p.character, at(2, 6)).ok);
  assert.equal(cb.state.mechs.length, 1);
  assert.ok(!cb.inMech(cb.unit("p")));
  // Reset Combat, then a new fight: they start in it again.
  cb.reset();
  cb.place("a", at(5, 3)); cb.place("o", at(12, 6)); cb.place("p", at(2, 6));
  cb.begin();
  assert.equal(cb.state.mechs.length, 1);
  assert.ok(cb.inMech(cb.unit("p")));
});
