// Class and Race Abilities in the Milestone lottery (Jason, 2026-11-30):
// 75% Class / 25% Race by balls, flat balls, later Abilities behind a chain
// or an Attribute Rating.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lottery, abilityInfo, heritagePools, heritageOpen, HERITAGE_BALLS, CLASS_ABILITIES, RACE_ABILITIES, PLACEHOLDER_POOLS,
} from "../public/js/engine/abilities.js";
import { createCharacter } from "../public/js/engine/creation.js";

const fresh = (extra = {}) => Object.assign(createCharacter({ id: "t", name: "T", race: "Greys", className: "Drone Shepherd", skills: ["Athletics", "Brawn", "Melee", "Firearms"] }), extra);
const heritage = (c) => lottery(c).filter((e) => ["class", "race"].includes(abilityInfo(e.id).pool));
const balls = (c, pool) => lottery(c).filter((e) => abilityInfo(e.id).pool === pool).reduce((s, e) => s + e.balls, 0);

test("no Class or Race Abilities in a campaign until real ones are written", () => {
  assert.equal(heritage(fresh()).length, 0);
});

test("placeholder pools: 16 Class x 2 balls and 11 Race x 1 ball at the start (74% Class)", () => {
  const c = fresh({ testPools: true });
  assert.equal(balls(c, "class"), 32);
  assert.equal(balls(c, "race"), 11);
  assert.equal(HERITAGE_BALLS.class, 2);
  assert.equal(HERITAGE_BALLS.race, 1);
  const total = PLACEHOLDER_POOLS.class.early + PLACEHOLDER_POOLS.class.chain + PLACEHOLDER_POOLS.class.rating;
  assert.equal(total, 20);
  assert.equal(heritagePools(c).filter((e) => e.pool === "race").length, 15);
});

test("a chained later Ability joins once its earlier one is owned; owned ones leave", () => {
  const c = fresh({ testPools: true });
  const later = heritagePools(c).find((e) => e.pool === "class" && e.needs);
  assert.ok(!lottery(c).some((e) => e.id === later.id));
  c.abilities = [{ id: later.needs, name: "x" }];
  assert.ok(lottery(c).some((e) => e.id === later.id));
  assert.ok(!lottery(c).some((e) => e.id === later.needs));
});

test("a rating-gated later Ability joins at its Attribute Rating", () => {
  const c = fresh({ testPools: true });
  const later = heritagePools(c).find((e) => e.pool === "race" && e.rating);
  assert.equal(heritageOpen(c, later), false);
  const [attr, r] = Object.entries(later.rating)[0];
  c.attributes[attr].rating = r;
  c.attributes[attr].visible = true;
  assert.equal(heritageOpen(c, { rating: { [attr]: r } }), heritageOpen(c, later));
});

test("real Class and Race Abilities are drawn and keep their names", () => {
  CLASS_ABILITIES["Drone Shepherd"] = [{ id: "ds-flock", title: "Flock Call", attr: "INT", text: "Test." }];
  RACE_ABILITIES.Greys = [{ id: "gr-calm", title: "Grey Calm", attr: "WIL", text: "Test.", needs: "ds-flock" }];
  try {
    const c = fresh();
    assert.deepEqual(heritage(c).map((e) => [e.id, e.balls]), [["ds-flock", 2]]);
    assert.equal(abilityInfo("ds-flock").name, "Flock Call");
    assert.equal(abilityInfo("ds-flock").tag, "Drone Shepherd Class");
    c.abilities = [{ id: "ds-flock", name: "Flock Call" }];
    assert.deepEqual(heritage(c).map((e) => [e.id, e.balls]), [["gr-calm", 1]]);
  } finally {
    delete CLASS_ABILITIES["Drone Shepherd"];
    delete RACE_ABILITIES.Greys;
  }
});

test("placeholder names read back from their ids", () => {
  assert.equal(abilityInfo("ph:class:drone-shepherd:3").name, "Drone Shepherd Class Ability 3");
  assert.equal(abilityInfo("ph:race:nordic-flaxen:15").name, "Nordic Flaxen Race Ability 15");
  assert.equal(abilityInfo("ph:race:nordic-flaxen:16").kind, null);
});
