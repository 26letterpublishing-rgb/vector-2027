// Using items in a fight, and the Stims (Jason, 2026-12-06).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter, hpThreshold, attributeRating } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { CONFIG } from "../public/js/engine/config.js";
import { useItem, undoUse, usable, OVERCLOCK, REDLINE } from "../public/js/engine/itemuse.js";
import { BM_ITEMS } from "../public/js/engine/blackmarket.js";

const bm = (id, name) => ({ name, blackMarket: id, amount: 1 });
const FAK = () => ({ name: "First Aid Kit", catalogId: "cm-first-aid", amount: 1 });
const DEFIB = () => ({ name: "Defibrillator", catalogId: "cm-defib", charges: 3 });

// John and Jane (allies) on one hex, an NPC far away.
function fight(items = [], { janeHex = { col: 1, row: 2 } } = {}) {
  const board = createBoard({ cols: 14, rows: 6 });
  const john = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 });
  const jane = makeDuelFighter({ id: "jane", name: "Jane", team: "pc", rating: 3 });
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  john.items = items;
  const combat = new Combat({ board, fighters: [john, jane, op], rng: () => 0.5 });
  combat.place("john", { col: 1, row: 2 });
  combat.place("jane", janeHex);
  combat.place("op", { col: 12, row: 2 });
  combat.begin();
  return { combat, john, jane, op };
}
function untilJohn(combat, limit = 400) {
  for (let t = 0; t < limit; t += 0.05) {
    const p = combat.state.pending;
    if (p?.type === "decision" && p.unitId !== "john") { combat.hold(p.unitId); continue; }
    if (p) return p;
    combat.advance(0.05);
  }
  return combat.state.pending;
}
// Run until John's action is done (back to Decision).
function finish(combat, limit = 30) {
  const unit = combat.unit("john");
  for (let t = 0; t < limit; t += 0.05) {
    const p = combat.state.pending;
    if (p?.type === "decision") { if (p.unitId === "john") return; combat.hold(p.unitId); continue; }
    if (unit.phase === "decision" && !unit.action) return;
    combat.advance(0.05);
  }
}
const use = (combat, index, name, targetId = null) => combat.choose("john", { id: "use-item", index, name, targetId });

test("Use Item: a First Aid Kit on an ally on your hex, 1.5 / 4 / 1.5 shortened by the 235-point rule", () => {
  const { combat, jane } = fight([FAK()]);
  untilJohn(combat);
  jane.hp = { stability: 1, core: 2 };
  const opt = combat.availableActions("john").find((a) => a.id === "use-item");
  assert.ok(opt?.enabled);
  assert.deepEqual(opt.items[0].targets.sort(), ["jane", "john"], "yourself or anyone on your hex (the enemy is far away)");
  const t = combat.previewTiming("john", "use-item", null, { index: 0 });
  assert.ok(t.preparation.base === 1.5 && t.execution.base === 4 && t.recovery.base === 1.5);
  assert.ok(t.total < 7, "the 235-point rule shortens it");
  assert.equal(use(combat, 0, "First Aid Kit", "jane").ok, true);
  assert.equal(combat.unit("john").character.items.length, 1, "used at the end of Execution, not before");
  finish(combat);
  assert.deepEqual(jane.hp, { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks });
  assert.equal(combat.unit("john").character.items.length, 0);
});

test("Not on your hex: no target; the target walks away: nothing is used", () => {
  const far = fight([FAK()], { janeHex: { col: 4, row: 2 } });
  untilJohn(far.combat);
  const opt = far.combat.availableActions("john").find((a) => a.id === "use-item");
  assert.deepEqual(opt.items[0].targets, ["john"]);
  const { combat, john } = fight([FAK()]);
  untilJohn(combat);
  use(combat, 0, "First Aid Kit", "jane");
  combat.unit("jane").pos = { ...combat.unit("op").pos };
  finish(combat);
  assert.equal(john.items.length, 1, "kept");
});

test("Defibrillator and Back-Alley Stim get someone down on your hex back up", () => {
  const { combat, john, jane } = fight([DEFIB(), bm("back-alley-stim", "Back-Alley Stim")]);
  untilJohn(combat);
  jane.hp = { stability: 0, core: 0 };
  combat.defeat(combat.unit("jane"));
  combat.deathChoice("jane", "save"); // the GM: a death save (engine/deathsave.js)
  const opt = combat.availableActions("john").find((a) => a.id === "use-item");
  assert.deepEqual(opt.items.map((i) => i.targets), [["jane"], ["jane"]]);
  assert.equal(use(combat, 0, "Defibrillator", "jane").ok, true);
  finish(combat);
  assert.equal(combat.unit("jane").defeated, false);
  assert.equal(jane.hp.core, 1);
  assert.equal(combat.unit("jane").deathSave, null, "healed in time: no death save");
  assert.equal(john.items[0].charges, 2);
  // Down again: the Back-Alley Stim, 1 s, full Core and Stability.
  untilJohn(combat);
  jane.hp = { stability: 0, core: 0 };
  combat.defeat(combat.unit("jane"));
  combat.deathChoice("jane", "save"); // the GM: a death save (engine/deathsave.js)
  assert.equal(combat.previewTiming("john", "use-item", null, { index: 1 }).total, 1);
  use(combat, 1, "Back-Alley Stim", "jane");
  finish(combat);
  assert.deepEqual(jane.hp, { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks });
  assert.equal(combat.unit("jane").defeated, false);
});

test("First Aid Kit on someone down: back up with 5 Core, no death save (Jason, 2026-12-12)", () => {
  const { combat, john, jane } = fight([FAK()]);
  untilJohn(combat);
  jane.hp = { stability: 0, core: 0 };
  combat.defeat(combat.unit("jane"));
  combat.deathChoice("jane", "save");
  const opt = combat.availableActions("john").find((a) => a.id === "use-item");
  assert.deepEqual([...opt.items[0].targets].sort(), ["jane", "john"]);
  assert.equal(use(combat, 0, "First Aid Kit", "jane").ok, true);
  finish(combat);
  assert.deepEqual(jane.hp, { stability: 0, core: 5 });
  assert.equal(combat.unit("jane").defeated, false);
  assert.equal(combat.unit("jane").deathSave, null);
  assert.equal(john.items.length, 0, "used up");
});

test("First Aid Kit: an ally who goes down while it's being used gets 5 Core, not full", () => {
  const { combat, jane } = fight([FAK()]);
  untilJohn(combat);
  jane.hp = { stability: 1, core: 2 };
  use(combat, 0, "First Aid Kit", "jane");
  jane.hp = { stability: 0, core: 0 };
  combat.defeat(combat.unit("jane"));
  combat.deathChoice("jane", "save");
  finish(combat);
  assert.equal(jane.hp.core, 5);
  assert.equal(combat.unit("jane").defeated, false);
});

test("First Aid Kit between fights: the same 5 Core for someone down, and Undo puts it back", () => {
  const party = { a: { name: "A", hp: { stability: 10, core: 10 }, items: [FAK()] }, b: { name: "B", hp: { stability: 0, core: 0 }, items: [] } };
  const r = useItem({ party, userId: "a", index: 0, target: "b" });
  assert.equal(r.text, "B is back up with 5 Core.");
  assert.equal(party.b.hp.core, 5);
  undoUse(party, r.use);
  assert.equal(party.b.hp.core, 0);
  assert.equal(party.a.items.length, 1);
});

test("Second Wind: Exertion full, +2 per Exertion spent this fight", () => {
  const { combat, john } = fight([bm("second-wind", "Second Wind")]);
  untilJohn(combat);
  john.exertion.current = 0;
  use(combat, 0, "Second Wind");
  finish(combat);
  assert.equal(john.exertion.current, john.exertion.max);
  assert.equal(combat.stimRollMod(combat.unit("john"), { exertion: 3 }), 6);
  assert.equal(combat.stimRollMod(combat.unit("john"), { exertion: 0 }), 0);
});

test("Overclock: +5 for 30 s, then −4 for 40 s; Redline ×1.5 for 30 s, then ×0.5 for 60 s", () => {
  const { combat } = fight([bm("overclock", "Overclock"), bm("redline", "Redline")]);
  untilJohn(combat);
  use(combat, 0, "Overclock");
  finish(combat);
  const u = combat.unit("john");
  const at = u.overclockAt;
  assert.equal(combat.stimRollMod(u), OVERCLOCK.boost);
  combat.state.time = at + 31;
  assert.equal(combat.stimRollMod(u), OVERCLOCK.crash);
  combat.state.time = at + 71;
  assert.equal(combat.stimRollMod(u), 0);
  u.redlineAt = combat.state.time;
  assert.equal(combat.redlineMult(u), REDLINE.boost);
  combat.state.time += 45;
  assert.equal(combat.redlineMult(u), REDLINE.crash);
  combat.state.time += 50;
  assert.equal(combat.redlineMult(u), 1);
});

test("Patchwork: heals all, +6 threshold for the rest of the fight; a second dose costs a Rating", () => {
  const { combat, john } = fight([{ ...bm("patchwork", "Patchwork"), amount: 2 }]);
  const base = hpThreshold(john) ?? 1;
  const ratings = () => Object.keys(john.attributes).reduce((s, k) => s + attributeRating(john, k), 0);
  const before = ratings();
  untilJohn(combat);
  john.hp = { stability: 0, core: 1 };
  use(combat, 0, "Patchwork");
  finish(combat);
  assert.deepEqual(john.hp, { stability: CONFIG.stabilityMarks, core: CONFIG.coreMarks });
  assert.equal(hpThreshold(john), base + 6);
  assert.equal(ratings(), before, "one dose: no cost");
  untilJohn(combat);
  use(combat, 0, "Patchwork");
  finish(combat);
  assert.equal(ratings(), before - 1, "second dose: one Rating −1");
  combat.end();
  assert.equal(john.stimThreshold, undefined, "gone after the fight");
});

test("Lazarus (before a fight) and Lazarus Fusion (every fight, threshold −1)", () => {
  const c = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 });
  c.items = [bm("lazarus", "Lazarus"), bm("lazarus-fusion", "Lazarus Fusion"), bm("overclock", "Overclock")];
  assert.equal(usable(c.items[2]), false, "Overclock only works in a fight");
  assert.equal(usable(c.items[0], { fight: true }), true, "Lazarus can be taken in a fight too (Jason)");
  const base = hpThreshold(c) ?? 1;
  assert.equal(useItem({ party: { john: c }, userId: "john", index: 0, name: "Lazarus" }).ok, true);
  assert.equal(useItem({ party: { john: c }, userId: "john", index: 0, name: "Lazarus Fusion" }).ok, true);
  assert.equal(c.lazarus && c.lazarusFusion, true);
  assert.equal(hpThreshold(c), Math.max(1, base - 1));
  const board = createBoard({ cols: 14, rows: 6 });
  const op = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  const combat = new Combat({ board, fighters: [c, op], rng: () => 0.5 });
  combat.place("john", { col: 1, row: 2 });
  combat.place("op", { col: 9, row: 2 });
  combat.begin();
  const u = combat.unit("john");
  c.hp = { stability: 0, core: 0 };
  combat.defeat(u);
  assert.equal(u.defeated, false, "Lazarus first (Jason)");
  assert.equal(c.lazarus, undefined);
  assert.equal(u.fusionUsed, false);
  c.hp = { stability: 0, core: 0 };
  combat.defeat(u);
  assert.equal(u.defeated, false, "then Fusion");
  assert.equal(u.fusionUsed, true);
  c.hp = { stability: 0, core: 0 };
  combat.defeat(u);
  assert.equal(u.defeated, true);
});

test("DNRoid: lose a random HTH die (never the last), gain a random STR die; Undo puts it back", () => {
  const c = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 });
  c.items = [{ ...bm("dnroid", "DNRoid"), amount: 2 }];
  const hth = c.attributes.HTH.dice.length, str = c.attributes.STR.dice.length;
  const r = useItem({ party: { john: c }, userId: "john", index: 0, name: "DNRoid", rng: () => 0.5 });
  assert.equal(r.ok, true);
  assert.equal(c.attributes.HTH.dice.length, Math.max(1, hth - 1));
  assert.equal(c.attributes.STR.dice.length, str + 1);
  assert.equal(undoUse({ john: c }, r.use), true);
  assert.equal(c.attributes.HTH.dice.length, hth);
  assert.equal(c.attributes.STR.dice.length, str);
  c.attributes.HTH.dice = [4];
  useItem({ party: { john: c }, userId: "john", index: 0, name: "DNRoid" });
  assert.deepEqual(c.attributes.HTH.dice, [4], "the last die stays");
});

test("The Black Market lists the Back-Alley Stim and the 7 Stims", () => {
  const names = BM_ITEMS.map((i) => i.name);
  for (const n of ["Back-Alley Stim", "Second Wind", "Patchwork", "Lazarus", "Overclock", "Redline", "DNRoid", "Lazarus Fusion"]) assert.ok(names.includes(n), n);
  assert.equal(BM_ITEMS.filter((i) => i.kind === "stim").length, 7);
});

test("Second Wind: 4 doses in a fight are safe, the 5th and later cost a Rating (Jason)", () => {
  const { combat, john } = fight([{ ...bm("second-wind", "Second Wind"), amount: 6 }]);
  const ratings = () => Object.keys(john.attributes).reduce((s, k) => s + attributeRating(john, k), 0);
  const before = ratings();
  const dose = () => { untilJohn(combat); use(combat, 0, "Second Wind"); finish(combat); };
  for (let i = 0; i < 4; i++) dose();
  assert.equal(ratings(), before, "4 doses: no cost");
  dose();
  assert.equal(ratings(), before - 1, "the 5th costs");
  dose();
  assert.equal(ratings(), before - 2, "and every one after");
});

test("Lazarus: counted per play session; the 5th in a session costs a Rating, Undo puts it back", () => {
  const c = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 });
  c.items = [{ ...bm("lazarus", "Lazarus"), amount: 9 }];
  const ratings = () => Object.keys(c.attributes).reduce((s, k) => s + attributeRating(c, k), 0);
  const before = ratings();
  const take = (session) => useItem({ party: { john: c }, userId: "john", index: 0, name: "Lazarus", session });
  for (let i = 0; i < 4; i++) { assert.equal(take(1).cost, null); delete c.lazarus; } // each one spent before the next
  assert.equal(ratings(), before);
  const fifth = take(1);
  delete c.lazarus;
  assert.ok(fifth.cost);
  assert.match(fifth.text, /Too many doses this session/);
  assert.equal(ratings(), before - 1);
  assert.equal(undoUse({ john: c }, fifth.use), true);
  assert.equal(ratings(), before, "Undo gives the Rating back");
  assert.equal(c.stimDoses.session === 1 && c.stimDoses["bm:lazarus"], 4, "and the count");
  assert.equal(take(2).cost, null, "a new session starts the count again");
  assert.equal(take(2).ok, false, "one at a time: the last one hasn't been used yet");
});

test("Lazarus in a fight: only once the last one was spent; it counts toward the session's doses", () => {
  const { combat, john, op } = fight([{ ...bm("lazarus", "Lazarus"), amount: 3 }]);
  combat.session = 7;
  untilJohn(combat);
  assert.equal(combat.fightItems(combat.unit("john"))[0].enabled, true);
  use(combat, 0, "Lazarus");
  finish(combat);
  assert.equal(john.lazarus, true);
  assert.deepEqual(john.stimDoses, { session: 7, "bm:lazarus": 1 });
  untilJohn(combat);
  const it = combat.fightItems(combat.unit("john"))[0];
  assert.equal(it.enabled, false, "still waiting: one at a time");
  assert.equal(use(combat, 0, "Lazarus").ok, false);
  // It saves John; now another can be taken.
  john.hp = { stability: 0, core: 0 };
  combat.defeat(combat.unit("john"));
  assert.equal(combat.unit("john").defeated, false);
  assert.equal(combat.fightItems(combat.unit("john"))[0].enabled, true);
  assert.ok(op);
});

test("DNRoid with STR Mastery: the new STR die is rolled at its own size, like the others", async () => {
  const { rollingDice } = await import("../public/js/engine/rules.js");
  const c = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 });
  c.abilities = [{ id: "mastery:STR" }];
  c.items = [bm("dnroid", "DNRoid")];
  const r = useItem({ party: { john: c }, userId: "john", index: 0, name: "DNRoid", rng: () => 0.99 }); // gains a d10
  assert.equal(r.ok, true);
  assert.ok(c.attributes.STR.dice.includes(10), "stored at its own size");
  assert.deepEqual(rollingDice(c, "STR"), c.attributes.STR.dice);
});

test("First Aid Kit and Defibrillator work on anyone on your hex, enemies too; the Back-Alley Stim only on allies (Jason, 2026-12-28)", () => {
  const { combat, john, jane, op } = fight([FAK(), DEFIB(), bm("back-alley-stim", "Back-Alley Stim")], { janeHex: { col: 4, row: 2 } });
  untilJohn(combat);
  const john0 = combat.unit("john"), foe = combat.unit("op");
  foe.pos = { ...john0.pos };
  const items = () => combat.fightItems(john0).map((i) => i.targets);
  assert.deepEqual(items(), [["john", "op"], [], []], "a standing enemy: the Kit; yourself comes first");
  op.hp = { stability: 0, core: 0 };
  foe.defeated = true;
  assert.deepEqual(items(), [["john", "op"], ["op"], []], "a downed enemy: the Kit and the Defibrillator, not the Stim");
  assert.equal(use(combat, 1, "Defibrillator", "op").ok, true);
  finish(combat);
  assert.equal(foe.defeated, false);
  assert.equal(op.hp.core, 1);
  assert.equal(john.items[1].charges, 2);
  op.hp = { stability: 0, core: 0 };
  foe.defeated = true;
  foe.bm = { erased: true };
  assert.deepEqual(items()[1], [], "nothing left to revive");
  assert.equal(combat.firstAidTargets(john0).length, 0);
  assert.ok(jane);
});

test("Free For All: a rival who is down can be revived", () => {
  const { combat, jane } = fight([DEFIB()]);
  combat.state.freeForAll = true;
  untilJohn(combat);
  jane.hp = { stability: 0, core: 0 };
  combat.unit("jane").defeated = true;
  assert.deepEqual(combat.fightItems(combat.unit("john"))[0].targets, ["jane"]);
  assert.equal(use(combat, 0, "Defibrillator", "jane").ok, true);
  finish(combat);
  assert.equal(combat.unit("jane").defeated, false);
});
