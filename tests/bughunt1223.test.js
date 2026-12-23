// The bug hunt of 2026-12-23: the fixes, and Jason's rulings that came with it (DECISIONS.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { packFight, readFight, restoreFight } from "../public/js/engine/fightsave.js";
import { applyGear, undoGear } from "../public/js/engine/fightgear.js";
import { luckySevens, checkBonus } from "../public/js/engine/abilities.js";
import { addCatalogLine, colorName, wearItem } from "../public/js/engine/shop.js";
import { stopwatchSVG } from "../public/js/ui/stopwatch.js";
import { scriptPieces, moveSentMarks, mergeStory, cleanStory, findKeyword, renameKeywordChips } from "../public/js/engine/story.js";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const { keepForPlayer, playerGot, unconfirmed, firstTime } = await import("../public/js/net/outbox.js");

function seeded(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
function duel(rng = () => 0.25, setup = () => {}) {
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: 4 });
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: 3 });
  setup(john, op);
  const combat = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: [john, op], rng });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.begin();
  return combat;
}
// One step of an all-automatic fist fight.
function step(cb) {
  const p = cb.state.pending;
  if (cb.state.deathChoices?.length) return cb.deathChoice(cb.state.deathChoices[0], "knockout");
  if (p?.type === "decision") { if (!cb.choose(p.unitId, { id: "punch", targetId: p.unitId === "john" ? "op" : "john" }).ok) cb.hold(p.unitId); return null; }
  if (p?.type === "resolution") {
    if (p.step.endsWith("-exertion")) return cb.chooseExertion(0);
    if (p.step === "damage-confirm") return cb.confirmDamageRoll(0);
    if (p.step.startsWith("poise")) return cb.answerPoise({});
    const spec = cb.rollSpec();
    return cb.submitRoll(spec.sides.map((s) => 1 + Math.floor(cb.rng() * s)));
  }
  return cb.advance(0.4);
}

test("a refresh of the GM's page keeps the fight: it plays on exactly the same", () => {
  for (const seed of [3, 14, 159]) {
    const plain = duel(seeded(seed));
    let saved = duel(seeded(seed));
    for (let i = 0; i < 160; i += 1) {
      step(plain);
      step(saved);
      if (i % 7 === 0) {
        const next = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: [], rng: saved.rng });
        restoreFight(next, readFight(packFight(saved, { code: "ABCD" })));
        saved = next;
      }
    }
    assert.ok(plain.state.log.length > 10);
    assert.deepEqual(saved.state.log.map((l) => l.text), plain.state.log.map((l) => l.text));
    assert.deepEqual(saved.state.units.map((u) => u.character.hp), plain.state.units.map((u) => u.character.hp));
  }
});

test("a saved fight keeps endless numbers, and a broken save is ignored", () => {
  const cb = duel();
  cb.state.loose = [{ id: "g", explodeAt: Infinity }];
  assert.equal(readFight(packFight(cb)).state.loose[0].explodeAt, Infinity);
  assert.equal(readFight("{oops"), null);
  assert.equal(readFight(null), null);
});

test("the GM's Heal, Restore to 1 HP and Kill reach a fighter in the fight", () => {
  const cb = duel();
  const john = cb.unit("john"), c = john.character;
  c.hp = { stability: 0, core: 3 };
  assert.equal(cb.gmHp("john", "heal", 9), 9);
  assert.deepEqual(c.hp, { core: 10, stability: 2 });
  c.exertion.current = 0;
  cb.gmHp("john", "heal", Infinity);
  assert.deepEqual([c.hp.core, c.hp.stability, c.exertion.current], [10, 10, c.exertion.max]);
  c.hp = { stability: 0, core: 0 };
  cb.defeat(john);
  assert.equal(cb.gmHp("john", "revive"), 1);
  assert.equal(john.defeated, false);
  assert.ok(!cb.state.deathChoices?.length, "no death save left to answer");
  cb.gmHp("john", "kill");
  assert.ok(john.defeated && c.deceased && c.hp.core <= 0);
  assert.equal(cb.gmHp("john", "heal", 5), 0);
});

test("weapons that change hands in a fight change hands on the party's record, and a reset undoes it", () => {
  const cb = duel(undefined, (john, op) => { addCatalogLine(op, { id: "combat-rifle", name: "Combat Rifle", qty: 1, color: "Black" }, () => "it-gun"); wearItem(op, "back", "it-gun"); });
  const roster = { john: { items: [] }, op: { items: structuredClone(cb.unit("op").character.items) } };
  const events = [];
  cb.on((e) => { if (e.type.startsWith("gear")) events.push(e); });
  const op = cb.unit("op");
  op.defeated = true;
  cb.unit("john").pos = { ...op.pos };
  cb.lootBody(cb.unit("john"), "op");
  const moves = events.filter((e) => e.type === "gear");
  assert.ok(moves.length >= 1);
  for (const e of moves) applyGear((id) => roster[id], e.entry);
  assert.equal(roster.john.items.filter((i) => i.uid === "it-gun").length, 1);
  assert.equal(roster.op.items.filter((i) => i.uid === "it-gun").length, 0);
  undoGear((id) => roster[id], moves.map((e) => e.entry), { vitals: false });
  assert.equal(roster.john.items.length, 0);
  assert.equal(roster.op.items.filter((i) => i.uid === "it-gun").length, 1);
});

test("a blast whose thrower has left the fight still pushes people", () => {
  const cb = duel();
  cb.leave("op");
  assert.doesNotThrow(() => cb.pushBack(cb.unit("john"), { ...cb.unit("john").pos }, 1, cb.unit("op")));
});

test("Lucky 7's (Jason: \"Each 7 rolled should count. It should work for all checks\")", () => {
  const c = makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 3 });
  c.abilities = [{ id: "ce:lucky-sevens" }];
  assert.equal(luckySevens(c, 3), 6);
  assert.equal(checkBonus(c, [14], { sevens: 2, inFight: true }), 4);
  c.abilities = [];
  assert.equal(luckySevens(c, 3), 0);
});

test("a message is sent again until the phone has it, and shown once", () => {
  const sent = keepForPlayer("ABCD", "p1", { type: "message", text: "hi" });
  assert.ok(sent.mid);
  assert.equal(keepForPlayer("ABCD", "p1", { type: "sync" }).mid, undefined);
  assert.deepEqual(unconfirmed("ABCD", "p2"), []);
  assert.equal(unconfirmed("ABCD", "p1")[0].text, "hi");
  assert.equal(firstTime("ABCD", "p1", sent.mid), true);
  assert.equal(firstTime("ABCD", "p1", sent.mid), false);
  playerGot("ABCD", "p1", sent.mid);
  assert.deepEqual(unconfirmed("ABCD", "p1"), []);
});

const chips = (ch) => scriptPieces(ch).filter((p) => p.chip);
test("script chips: a new chip before a sent one leaves the ✓ where it was", () => {
  const ch = { id: "a", text: "x ::PER / 5:: y ::DEX / 6:: z" };
  const story = { sent: { "a#1": true } };
  const before = ch.text;
  ch.text = "::INT / 9:: x ::PER / 5:: y ::DEX / 6:: z";
  moveSentMarks(story, ch, before);
  assert.deepEqual(story.sent, { "a#2": true });
  const b2 = ch.text;
  ch.text = "x ::DEX / 6:: z";
  moveSentMarks(story, ch, b2);
  assert.deepEqual(story.sent, { "a#0": true });
});
test("script chips: one stray :: doesn't break the chapter, and a real mistake still shows", () => {
  assert.equal(chips({ id: "a", text: "odd :: here\nthen ::PER / 5:: and ::DEX::" }).length, 2);
  assert.equal(chips({ id: "a", text: "odd :: here then ::PER / 5:: and ::DEX::" }).length, 2);
  assert.ok(scriptPieces({ id: "a", text: "::FOO + Bar::" })[0].bad);
  const text = "a :: b ::PER:: c ::";
  assert.equal(scriptPieces({ id: "a", text }).map((p) => p.raw ?? p.text).join(""), text);
});
test("Keywords: a colon at the end, a rename typed in lower case, and long names loaded twice", () => {
  const story = cleanStory({ chapters: [{ id: "a", name: "A", text: "" }], keywords: [{ id: "k", keyword: "SPOT:", attr: "PER", dc: 5 }] });
  assert.ok(findKeyword(story, chips({ id: "a", text: "::Keyword:SPOT:::" })[0].chip.keyword));
  assert.equal(renameKeywordChips("go ::keyword: spot van:: now", { "spot van": "SEE VAN" }), "go ::Keyword:SEE VAN:: now");
  const long = "A".repeat(40), kw = [{ id: "k", keyword: long, attr: "PER", dc: 5 }];
  const { story: twice } = mergeStory(cleanStory({ chapters: [{ id: "a", name: "A", text: "" }], keywords: kw }), { chapters: [{ name: "B", text: `::Keyword:${long}::` }], keywords: kw });
  const names = cleanStory(twice).keywords.map((k) => k.keyword);
  assert.equal(new Set(names).size, 2);
  assert.ok(chips(twice.chapters[1])[0].chip.keyword === names[1]);
});

test("Gray is the color, Grey is the Race; a typed stopwatch name can't break its picture", () => {
  assert.equal(colorName("Grey Camo"), "Gray Camo");
  const svg = stopwatchSVG({ timing: { preparation: 1, execution: 1, recovery: 1 }, label: "<b>&" });
  assert.ok(!svg.includes("<b>") && svg.includes("&lt;b&gt;"));
});

test("the GM takes 1 Exertion in a fight, never below 0 (Jason, 2026-12-23)", () => {
  const cb = duel(), c = cb.unit("john").character;
  c.exertion = { ...c.exertion, current: 1 };
  const max = c.exertion.max, hp = { ...c.hp };
  assert.equal(cb.gmHp("john", "exert"), 1);
  assert.equal(cb.gmHp("john", "exert"), 0);
  assert.deepEqual([c.exertion.current, c.exertion.max, c.hp], [0, max, hp]);
});
