// Bug hunt, round seven (2026-12-23).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { deathsCheated } from "../public/js/engine/record.js";

const fighter = (id, team) => makeDuelFighter({ id, name: id.toUpperCase(), team, rating: 4 });
function fight() {
  const cb = new Combat({ board: createBoard({ cols: 14, rows: 6 }), fighters: [fighter("a", "pc"), fighter("b", "pc"), fighter("o", "npc")], rng: () => 0.5, freeForAll: false });
  cb.place("a", { col: 1, row: 2 }); cb.place("b", { col: 1, row: 3 }); cb.place("o", { col: 12, row: 2 });
  cb.begin();
  return cb;
}

test("a blast works out its thrower's Core penalty once, before anyone is hurt by it", () => {
  const cb = fight(), a = cb.unit("a"), seen = [];
  cb.rollPenalty = (c) => { seen.push(c.hp.core); return -seen.length; };
  const real = cb.dealDamage.bind(cb);
  cb.dealDamage = (from, to, damage, more) => { hits.push(damage.core ?? damage.total); if (to === a) a.character.hp.core -= 1; return real(from, to, damage, more); };
  const hits = [];
  cb.profileOf = () => ({ damageAttr: "STR", noPush: true });
  const p = { attackerId: "a", attack: {}, outcome: { critical: false }, blast: { hex: { col: 1, row: 2 }, victims: ["a", "b", "o"].map((id) => ({ id, distance: 0, factor: 1, mult: 1 })), objects: [] } };
  cb.state.pending = p;
  cb.resolveBlast(p, [6, 6]);
  assert.equal(hits.length, 3);
  assert.equal(seen.length, 1);
});

test("Stop Combat while someone is dying: no countdown, choice or First Aid is left behind", () => {
  for (const how of ["save", "due", "choice"]) {
    const cb = fight(), a = cb.unit("a");
    a.character.hp = { stability: 0, core: 0 };
    cb.defeat(a, "o");
    if (how !== "choice") cb.deathChoice("a", "save");
    if (how === "due") a.deathSave.due = true;
    cb.unit("b").firstAid = { targetId: "a" };
    cb.end();
    assert.equal(cb.deathSaveSpec("a"), null);
    assert.ok(!a.deathSave && !cb.unit("b").firstAid && !cb.state.deathChoices.length, how);
    assert.ok(!a.character.deceased);
  }
});

test("Deaths cheated: only a failed save is taken off", () => {
  assert.equal(deathsCheated({ deathSaves: 3 }), 3);
  assert.equal(deathsCheated({ deathSaves: 3, deceased: true }), 2);
  assert.equal(deathsCheated({ deathSaves: 3, deceased: true, diedHow: "instant" }), 3);
  const cb = fight(), a = cb.unit("a");
  cb.die(a, "instant"); assert.equal(a.character.diedHow, "instant");
  cb.reset(); assert.ok(!a.character.deceased && !a.character.diedHow);
});

test("a phone may spend Poise against every effect the window offers", () => {
  const main = readFileSync(new URL("../public/js/main.js", import.meta.url), "utf8");
  const line = main.split("\n").find((l) => l.includes("combat.answerPoise({ spend: Boolean(args.spend)"));
  for (const w of ["interrupt", "stagger", "knockdown"]) assert.ok(line.includes(`"${w}"`), w);
});
