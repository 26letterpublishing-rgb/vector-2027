// Ghost Eyes, Null and the real Class Abilities (Jason, 2026-12-05/06).
import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter } from "../public/js/engine/creation.js";
import { cleanCharacter } from "../public/js/engine/charfile.js";
import { installCyber } from "../public/js/engine/cybernetics.js";
import { lottery, abilityInfo, abilitySection, formulaBalls, heritageOpen, CLASS_ABILITIES } from "../public/js/engine/abilities.js";
import { GHOST_EYES, DRONE_SHEPHERD, CHAOS_ENGINEER, BLACK_COURIER } from "../public/js/engine/classabilities.js";
import { costOf, buy } from "../public/js/engine/advancement.js";
import { attributeRating } from "../public/js/engine/rules.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";

const make = (className, skills = ["Athletics", "Brawn", "Melee", "Firearms"]) => createCharacter({ id: "t", name: "T", race: "Human", className, skills });

test("Ghostwalkers start with Ghost Eyes and Null at 1d4; others don't", () => {
  const g = make("Ghostwalker");
  assert.equal(g.cybernetics["ghost-eye"], 1);
  assert.deepEqual(g.attributes.NUL, { dice: [4], visible: true });
  const d = make("Drone Shepherd");
  assert.equal(d.cybernetics, undefined);
  assert.equal(d.attributes.NUL, undefined);
});

test("installing Ghost Eyes reveals Null; files keep Null and Cybernetics; old Ghostwalkers get theirs", () => {
  const c = make("Drone Shepherd");
  installCyber(c, "ghost-eye");
  assert.equal(c.attributes.NUL.dice[0], 4);
  c.attributes.NUL.dice = [6, 4];
  const back = cleanCharacter(JSON.parse(JSON.stringify(c)));
  assert.deepEqual(back.attributes.NUL.dice, [6, 4]);
  assert.equal(back.cybernetics["ghost-eye"], 1);
  const old = make("Ghostwalker");
  delete old.cybernetics; delete old.attributes.NUL;
  const loaded = cleanCharacter(JSON.parse(JSON.stringify(old)));
  assert.equal(loaded.cybernetics["ghost-eye"], 1);
  assert.equal(attributeRating(loaded, "NUL"), 1);
});

test("XP raises Null only for characters who have it", () => {
  const c = make("Ghostwalker");
  c.xp = 100;
  assert.equal(costOf(c, { type: "die-add", attr: "NUL" }), 4);
  assert.equal(buy(c, { type: "die-add", attr: "NUL" }).ok, true);
  assert.equal(attributeRating(c, "NUL"), 2);
  const other = make("Drone Shepherd");
  other.xp = 100;
  assert.equal(costOf(other, { type: "die-add", attr: "NUL" }), null);
});

test("Ghost Eyes Abilities: five from the start, the rest at their Null", () => {
  const c = make("Ghostwalker");
  const ids = () => lottery(c).filter((e) => e.id.startsWith("ge:"));
  assert.deepEqual(ids().map((e) => [e.id, e.balls]), [["ge:blind-spot", 6], ["ge:static-touch", 5], ["ge:lucky-glitch", 7], ["ge:unobserved", 6], ["ge:afterimage", 8], ["ge:digital-invisibility", 5], ["ge:reality-bending", 5]]);
  c.attributes.NUL.dice = dicePoolForRating(7);
  assert.ok(ids().some((e) => e.id === "ge:collapse" && e.balls === 4));
  assert.ok(!ids().some((e) => e.id === "ge:mandela-effect"));
  assert.equal(abilityInfo("ge:afterimage").attr, "NUL");
  assert.equal(abilitySection("ge:afterimage"), "Null");
  assert.equal(lottery(make("Drone Shepherd")).filter((e) => e.id.startsWith("ge:")).length, 0);
  assert.equal(GHOST_EYES.length, 20); // 2026-12-08: Overwrite (Null 9); 2026-12-16: Unseen Movement; 2026-12-23: Digital Invisibility, Reality Bending
});

test("Ghostwalkers have no placeholder Class Abilities", () => {
  const c = make("Ghostwalker");
  assert.equal(lottery(c).filter((e) => e.id.startsWith("ph:class:")).length, 0);
});

test("the three Classes: their Abilities, the +4 Class bonus and doubling balls", () => {
  assert.equal(DRONE_SHEPHERD.length, 26); // 2026-12-24: Flyover (26). // 2026-12-07: Birds Aren't Real and Flight Recorder merged in; Wireless Takeover built (25)
  assert.equal(CHAOS_ENGINEER.length, 28); // 2026-12-27: Chaotic Nature (28). // 2026-12-08: Double or Nothing and Critical Mass (27). // Signal Jam built (25). 2026-12-07: Weak Point and Outcome Foresight moved to the Signal Hunter;
  assert.equal(BLACK_COURIER.length, 27); // 2026-12-08: Aftermarket (26). 2026-12-24: White Phosphorus (27).
  assert.equal(CLASS_ABILITIES["Drone Shepherd"], DRONE_SHEPHERD);
  const c = make("Drone Shepherd", ["Navigate", "Firearms", "Dodge", "Mechanics"]);
  c.skills.Navigate = 1;
  assert.equal(formulaBalls(c, { skill: "Navigate", start: 1 }), 5);
  c.skills.Navigate = 3;
  assert.equal(formulaBalls(c, { skill: "Navigate", start: 1 }), 8);
  c.skills.Navigate = 9;
  assert.equal(formulaBalls(c, { skill: "Navigate", start: 1 }), 20);
  assert.equal(formulaBalls(c, { skill: "Ordnance", start: 1 }), 4);
  const pool = lottery(c).filter((e) => e.id.startsWith("ds:"));
  assert.ok(pool.some((e) => e.id === "ds:lay-of-the-land" && e.balls === 4 + 16));
  assert.ok(!pool.some((e) => e.id === "ds:flock-plus")); // needs Eye in the Sky
  assert.equal(abilityInfo("ds:tiny-guns").tag, "Drone Shepherd Class");
  assert.equal(abilitySection("ds:tiny-guns"), "Class");
  // Needs: other Abilities, Ratings, Skills, and owning N of the Class.
  const ex = CHAOS_ENGINEER.find((e) => e.id === "ce:false-trail");
  const ce = make("Chaos Engineer");
  assert.equal(heritageOpen(ce, { ...ex, pool: "class" }), false);
  ce.abilities = ["ce:coin-flip", "ce:planted-glitch", "ce:hard-to-read", "ce:lost-in-a-crowd"].map((id) => ({ id, name: id }));
  assert.equal(heritageOpen(ce, { ...ex, pool: "class" }), true);
  // Every "needs" names a real Ability of the same Class.
  for (const list of [DRONE_SHEPHERD, CHAOS_ENGINEER, BLACK_COURIER]) {
    const ids = new Set(list.map((e) => e.id));
    for (const e of list) for (const n of [].concat(e.needs || [])) assert.ok(ids.has(n), `${e.id} needs ${n}`);
  }
});
