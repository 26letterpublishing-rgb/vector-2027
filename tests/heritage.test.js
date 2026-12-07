// Class and Race Abilities in the Milestone lottery (Jason, 2026-11-30):
// four tiers (common, rare, mid, power), about 75% Class / 25% Race by balls.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lottery, abilityInfo, heritagePools, heritageOpen, ownedFromPool, TIER_BALLS, MID_OPENS, CLASS_ABILITIES, RACE_ABILITIES,
} from "../public/js/engine/abilities.js";
import { createCharacter } from "../public/js/engine/creation.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";

const fresh = (extra = {}) => Object.assign(createCharacter({ id: "t", name: "T", race: "Grey", className: "Signal Hunter", skills: ["Athletics", "Brawn", "Melee", "Firearms"] }), { className: "Surveillance Specialist" }, extra); // every real Class has its Abilities now; an old Class name still draws placeholders
const heritage = (c) => lottery(c).filter((e) => ["class", "race"].includes(abilityInfo(e.id).pool));
const balls = (c, pool) => lottery(c).filter((e) => abilityInfo(e.id).pool === pool).reduce((s, e) => s + e.balls, 0);
const own = (c, ids) => { c.abilities = [...(c.abilities || []), ...ids.map((id) => ({ id, name: abilityInfo(id).name }))]; };

test("placeholder Class and Race Abilities are in every campaign character's pool; Level Up Endless can switch them off", () => {
  assert.equal(heritagePools(fresh()).length, 35);
  assert.equal(heritage(fresh()).length, 17); // open from the start: 5 + 5 Class, 4 + 3 Race
  assert.equal(heritage(fresh({ testPools: false })).length, 0);
});

test("tier balls: Class 4 / 2 / 2 / 1, Race 2 / 1 / 1 / 1", () => {
  assert.deepEqual(TIER_BALLS.class, { common: 4, rare: 2, mid: 2, power: 1 });
  assert.deepEqual(TIER_BALLS.race, { common: 2, rare: 1, mid: 1, power: 1 });
  assert.deepEqual(MID_OPENS, { class: 4, race: 2 });
});

test("placeholder pools: 20 Class and 15 Race; at the start 30 Class balls to 11 Race (73%)", () => {
  const c = fresh({ testPools: true });
  const pools = heritagePools(c);
  assert.equal(pools.filter((e) => e.pool === "class").length, 20);
  assert.equal(pools.filter((e) => e.pool === "race").length, 15);
  assert.equal(balls(c, "class"), 30);
  assert.equal(balls(c, "race"), 11);
});

test("the mid tier joins once 4 Class Abilities are owned", () => {
  const c = fresh({ testPools: true });
  const mids = heritagePools(c).filter((e) => e.pool === "class" && e.tier === "mid");
  const rares = heritagePools(c).filter((e) => e.pool === "class" && e.tier === "rare");
  own(c, rares.slice(0, 3).map((e) => e.id));
  assert.equal(ownedFromPool(c, "class"), 3);
  assert.ok(!lottery(c).some((e) => e.id === mids[0].id));
  own(c, [rares[3].id]);
  assert.equal(lottery(c).find((e) => e.id === mids[0].id)?.balls, 2);
  // Race Abilities don't count toward the Class mid tier.
  const d = fresh({ testPools: true });
  own(d, heritagePools(d).filter((e) => e.pool === "race" && e.tier !== "mid").slice(0, 5).map((e) => e.id));
  assert.ok(!lottery(d).some((e) => e.id === mids[0].id));
});

test("powerful tier: a chain on a Common, or an Attribute Rating", () => {
  const c = fresh({ testPools: true });
  const power = heritagePools(c).filter((e) => e.pool === "class" && e.tier === "power");
  const chained = power.find((e) => e.needs);
  const rated = power.find((e) => e.rating);
  assert.ok(chained && rated);
  assert.equal(abilityInfo(chained.needs).tier, "common");
  assert.ok(!lottery(c).some((e) => e.id === chained.id));
  own(c, [chained.needs]);
  assert.equal(lottery(c).find((e) => e.id === chained.id)?.balls, 1);
  const [attr, r] = Object.entries(rated.rating)[0];
  assert.equal(heritageOpen(c, rated), false);
  c.attributes[attr].dice = dicePoolForRating(r);
  assert.equal(heritageOpen(c, rated), true);
});

test("real Class and Race Abilities: tier balls, a per-Ability override, names kept", () => {
  CLASS_ABILITIES["Surveillance Specialist"] = [
    { id: "ds-flock", tier: "common", title: "Flock Call", attr: "INT", text: "Test." },
    { id: "ds-swarm", tier: "rare", title: "Swarm", attr: "INT", text: "Test.", balls: 8 },
  ];
  RACE_ABILITIES.Grey = [{ id: "gr-calm", tier: "power", title: "Grey Calm", attr: "WIL", text: "Test.", needs: "ds-flock" }];
  try {
    const c = fresh();
    assert.deepEqual(heritage(c).map((e) => [e.id, e.balls]), [["ds-flock", 4], ["ds-swarm", 8]]);
    assert.equal(abilityInfo("ds-flock").name, "Flock Call");
    assert.equal(abilityInfo("ds-flock").tag, "Surveillance Specialist Class");
    own(c, ["ds-flock"]);
    assert.deepEqual(heritage(c).map((e) => [e.id, e.balls]), [["ds-swarm", 8], ["gr-calm", 1]]);
  } finally {
    delete CLASS_ABILITIES["Surveillance Specialist"];
    delete RACE_ABILITIES.Grey;
  }
});

test("placeholder names read back from their ids", () => {
  assert.equal(abilityInfo("ph:class:surveillance-specialist:1").name, "Ability 1 Common");
  assert.equal(abilityInfo("ph:class:surveillance-specialist:1").tag, "Surveillance Specialist Class");
  assert.equal(abilityInfo("ph:class:surveillance-specialist:13").tier, "mid");
  assert.equal(abilityInfo("ph:race:nordic-flaxen:15").name, "Ability 4 Powerful");
  assert.equal(abilityInfo("ph:race:nordic-flaxen:16").kind, null);
});

test("Commons halve when the Mid-game tier opens (Class 4 -> 2, Race 2 -> 1); Rares keep theirs", () => {
  const c = fresh({ testPools: true });
  const pools = heritagePools(c);
  const tierOf = (pool, tier) => pools.filter((e) => e.pool === pool && e.tier === tier);
  const ballsOf = (id) => lottery(c).find((e) => e.id === id)?.balls;
  const [cc, rc] = [tierOf("class", "common"), tierOf("race", "common")];
  const [cr, rr] = [tierOf("class", "rare"), tierOf("race", "rare")];
  own(c, cr.slice(0, 3).map((e) => e.id));
  assert.equal(ballsOf(cc[0].id), 4);
  own(c, [cr[3].id]); // 4 Class owned: the Class Mid-game opens
  assert.equal(ballsOf(cc[0].id), 2);
  assert.equal(ballsOf(cr[4].id), 2);
  assert.equal(ballsOf(rc[0].id), 2); // Race counts its own
  own(c, rr.slice(0, 2).map((e) => e.id)); // 2 Race owned
  assert.equal(ballsOf(rc[0].id), 1);
  assert.equal(ballsOf(rr[2].id), 1);
});
