// The Golden Token (Jason, 2026-12-25; engine/goldentoken.js, engine/tokenpool.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { GOLDEN_TOKEN, TOKEN_LEAVES_OUT, tokenLeavesOut } from "../public/js/engine/goldentoken.js";
import { nextPool, notePool, tokenPool, useGoldenToken } from "../public/js/engine/tokenpool.js";
import { CLASS_ABILITIES, abilityInfo, lottery, ownsAbility, rerollOptions } from "../public/js/engine/abilities.js";
import { addAward, rollOffer } from "../public/js/engine/milestoneoffers.js";
import { milestoneForecast } from "../public/js/engine/abilitypool.js";
import { applyMilestoneChoice } from "../public/js/net/lobby.js";
import { cleanCharacter } from "../public/js/engine/charfile.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { dicePoolForRating } from "../public/js/engine/dice.js";
import { newToken, tokenMove } from "../public/js/ui/goldentokenball.js";

function hero({ cha = 17, score = 180, owns = [GOLDEN_TOKEN] } = {}) {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 6 });
  c.className = "Black Courier";
  c.attributes.CHA = { ...c.attributes.CHA, visible: true, dice: cha === 17 ? [12, 10, 10, 10] : dicePoolForRating(cha) };
  c.network = { ...(c.network || {}), vectorScore: score };
  c.abilities = owns.map((id) => ({ id, name: abilityInfo(id).name, milestone: 1 }));
  return c;
}
const ids = (pool) => pool.map((e) => e.id);

test("it needs Charm 17 and a Vector Score of 180, and is 1 ball", () => {
  const balls = (o) => lottery(hero({ owns: [], ...o })).find((e) => e.id === GOLDEN_TOKEN)?.balls;
  assert.equal(balls({}), 1);
  assert.equal(balls({ cha: 16 }), undefined);
  assert.equal(balls({ score: 179 }), undefined);
});

test("its pool: only Abilities never in theirs, 1 ball each, other Classes' too", () => {
  const c = hero(), mine = new Set(ids(lottery(c))), pool = tokenPool(c);
  assert.ok(pool.length > 40, String(pool.length));
  assert.equal(new Set(ids(pool)).size, pool.length);
  for (const { id, balls } of pool) {
    assert.equal(balls, 1);
    assert.ok(!mine.has(id) && !ownsAbility(c, id) && !tokenLeavesOut(id), id);
    assert.ok(abilityInfo(id).kind, id);
  }
  for (const name of ["Chaos Engineer", "Signal Hunter"]) assert.ok(CLASS_ABILITIES[name].some((e) => ids(pool).includes(e.id)), name);
});

test("left out: upgrades, and anything that does nothing without another Ability, gear, Drones, or Cybernetics", () => {
  const pool = ids(tokenPool(hero()));
  for (const id of ["the-bowling-ball", "quick-aim-2", "killing-edge-3", "ce:coin-flip-2", "eye-ball", "ds:tiny-guns", "cn:heat-vision", "sh:nerve-read", "ge:static-touch"]) assert.ok(!pool.includes(id), id);
  for (const id of Object.values(TOKEN_LEAVES_OUT).flat()) assert.ok(abilityInfo(id).kind, `${id} is not an Ability`);
  assert.ok(!pool.some((id) => / (II|III|IV|V)$/.test(abilityInfo(id).name)));
});

test("an Ability that was in their pool once never counts as new again", () => {
  const c = hero();
  const before = ids(tokenPool(c));
  c.className = "Chaos Engineer"; const seen = ids(lottery(c)).filter((id) => before.includes(id)); notePool(c); c.className = "Black Courier";
  assert.ok(seen.length > 0);
  const now = ids(tokenPool(c)), saved = cleanCharacter(JSON.parse(JSON.stringify(c))).hadInPool;
  for (const id of seen) assert.ok(!now.includes(id) && saved.includes(id), id);
});

test("used once: the next Milestone draws three new ones, the one after is normal", () => {
  const c = hero();
  assert.deepEqual(useGoldenToken(c), { ok: true });
  assert.equal(useGoldenToken(c).ok, false);
  assert.equal(cleanCharacter(JSON.parse(JSON.stringify(c))).goldenToken, "ready");
  const mine = new Set(ids(lottery(c))), fresh = new Set(ids(nextPool(c)));
  assert.ok(milestoneForecast(c).length > 0);
  addAward(c, { n: 2 }, () => 0.3); addAward(c, { n: 3 }, () => 0.7);
  const copy = JSON.parse(JSON.stringify(c)); // a phone the GM's computer can't reach draws the same three
  rollOffer(c, c.pendingMilestones[0]); rollOffer(copy, copy.pendingMilestones[0]);
  const [first, second] = c.pendingMilestones;
  assert.deepEqual(copy.pendingMilestones[0].options, first.options);
  assert.equal(new Set(first.options).size, 3);
  for (const id of first.options) assert.ok(fresh.has(id) && !mine.has(id), id);
  assert.equal(c.goldenToken, "spent");
  assert.equal(applyMilestoneChoice(c, { n: 2, pick: first.options[0] }).ok, true);
  rollOffer(c, second);
  assert.ok(!second.token);
  const normal = new Set(ids(lottery(c)));
  for (const id of second.options) assert.ok(normal.has(id), id);
  assert.equal(useGoldenToken(c).ok, false);
  assert.ok(!ids(lottery(c)).includes(GOLDEN_TOKEN));
});

test("Lock-On keeps the other two for the Milestones after, and older locks wait instead of taking a slot", () => {
  const c = hero({ owns: [GOLDEN_TOKEN, "lock-on"] });
  const old = ids(lottery(c))[0];
  c.lockedAbilities = { 1: old };
  useGoldenToken(c);
  addAward(c, { n: 2 }, () => 0.3); addAward(c, { n: 3 }, () => 0.7); addAward(c, { n: 4 }, () => 0.1);
  rollOffer(c, c.pendingMilestones[0]);
  const three = [...c.pendingMilestones[0].options];
  assert.ok(!three.includes(old) && three.length === 3);
  applyMilestoneChoice(c, { n: 2, pick: three[0], locks: [1, 2] });
  assert.deepEqual(c.lockedAbilities, { 0: old, 1: three[1], 2: three[2] });
  rollOffer(c, c.pendingMilestones[0]);
  assert.deepEqual(c.pendingMilestones[0].options, [old, three[1], three[2]]);
  assert.equal(applyMilestoneChoice(c, { n: 3, pick: three[1], locks: [0, 2] }).ok, true);
  rollOffer(c, c.pendingMilestones[0]);
  assert.equal(c.pendingMilestones[0].options[2], three[2]);
  assert.equal(applyMilestoneChoice(c, { n: 4, pick: three[2] }).ok, true);
  for (const id of three) assert.ok(ownsAbility(c, id), id);
});

test("One Free Reroll at that Milestone draws from the same pool", () => {
  const c = hero({ owns: [GOLDEN_TOKEN, "one-free-reroll"] });
  useGoldenToken(c); addAward(c, { n: 2 }, () => 0.3); rollOffer(c, c.pendingMilestones[0]);
  const entry = c.pendingMilestones[0], mine = new Set(ids(lottery(c)));
  const out = rerollOptions(c, entry, [], Math.random, [], tokenPool(c));
  assert.equal(out.options.length, 3);
  for (const id of out.options) assert.ok(!mine.has(id) && !entry.options.includes(id), id);
});

test("the gold token never leaves its ball", () => {
  let s = 7; const t = newToken(() => (s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 6000; i += 1) { tokenMove(t, 1 / 60); assert.ok(Math.hypot(...t.at) < 0.9, `${i}: ${t.at}`); }
});

test("tapping Use on a phone reaches the GM's computer", async () => {
  const store = new Map();
  globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.sessionStorage ||= globalThis.localStorage;
  globalThis.addEventListener ||= () => {};
  const realInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const h = new LobbyHost({}); h.code = "TOKN"; h.sent = []; h.players = [{ id: "p1", name: "Jo" }];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  const c = hero(); c.playerId = "p1"; h.characters = { p1: c };
  h.fromPlayer("p1", { type: "golden-token" });
  assert.equal(c.goldenToken, "ready");
  addAward(c, { n: 2 }, () => 0.3);
  h.openMilestone("p1", 2);
  assert.equal(c.pendingMilestones[0].token, true);
  h.fromPlayer("p1", { type: "golden-token" });
  assert.equal(c.goldenToken, "spent");
});
