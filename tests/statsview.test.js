// The Stats view and a character's Record (2026-12-23).
import { test } from "node:test";
import assert from "node:assert/strict";
import { hasStatsView, statCorners, statSkills, statTiles } from "../public/js/engine/statsview.js";
import { addRecord, cleanRecord, deathsCheated, recordFight, tallyCrit, tallyDown, tallyHit, tallyKey, totalMilestones } from "../public/js/engine/record.js";
import { addAward } from "../public/js/engine/milestoneoffers.js";
import { SKILLS } from "../public/js/engine/config.js";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

const attrs = (dice, hidden = []) => Object.fromEntries(Object.keys(SKILLS).map((k) => [k, { dice, visible: !hidden.includes(k) }]));

test("Skill rims: Melee counts for STR only, Firearms for PER only", () => {
  const max = Object.fromEntries(Object.keys(SKILLS).map((k) => [k, statSkills(k).length * 6]));
  assert.deepEqual(max, { STR: 18, DEX: 24, HTH: 12, WIL: 12, INT: 60, PER: 24, CHA: 48, REA: 12 });
});

test("corners: hidden ones tell nothing, Null only once it's there, both parts may pass the rim", () => {
  const c = { attributes: { ...attrs([10, 10, 10, 10], ["CHA"]), NUL: { dice: [4], visible: false } }, skills: { Athletics: 3, "Self-Control": 7, Resilience: 6, Deceive: 4, Melee: 2 } };
  const all = statCorners(c), of = (k) => all.find((x) => x.key === k);
  assert.equal(all.length, 8);
  assert.deepEqual(of("CHA"), { key: "CHA", hidden: true });
  assert.deepEqual([of("HTH").level, of("HTH").max], [3, 12]);
  assert.ok(of("WIL").skillPart > 1);
  assert.deepEqual([of("STR").level, of("DEX").level], [2, 0]);
  c.attributes.NUL.visible = true;
  const nul = statCorners(c).at(-1);
  assert.equal(nul.key, "NUL");
  assert.equal(nul.max, undefined);
});

test("it comes with INT 4's Insight card, not before", () => {
  const c = { attributes: { ...attrs([4]), INT: { dice: [10], visible: true } }, skills: {}, insightUnlocked: 1 };
  assert.equal(hasStatsView(c), false);
  c.insightUnlocked = 2;
  assert.equal(hasStatsView(c), true);
  assert.equal(hasStatsView(null), false);
});

test("a fight's numbers move over once, however often they're sent; Reset Combat takes them back", () => {
  const rc = { name: "A", record: { downs: 5, hit: 40, crits: 2 } }, state = {}, me = { name: "A", created: 7, team: "pc" };
  tallyDown(state, me); tallyCrit(state, me); tallyHit(state, me, 90.7); tallyHit(state, me, 12);
  tallyDown(state, { name: "N", team: "npc" });
  const t = state.tally[tallyKey(me)];
  recordFight(rc, t, 111); recordFight(rc, t, 111);
  addRecord(rc, "crits"); // a check from the GM Menu in between
  recordFight(rc, t, 111);
  assert.deepEqual([rc.record.downs, rc.record.hit, rc.record.crits], [6, 90, 4]);
  recordFight(rc, undefined, 111);
  assert.deepEqual([rc.record.downs, rc.record.hit, rc.record.crits], [5, 40, 3]);
  recordFight(rc, t, 222);
  assert.deepEqual([rc.record.downs, rc.record.hit, rc.record.crits], [6, 90, 4]);
  assert.deepEqual(cleanRecord(rc.record), { downs: 6, hit: 90, crits: 4 });
  assert.equal(cleanRecord({ hit: "x", downs: -3 }), null);
});

test("the fight counts a PC's hit and takedown of an enemy, once", () => {
  const make = (id, team) => ({ ...makeDuelFighter({ id, name: id, team, rating: 4 }), abilities: [] });
  const cb = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: [make("a", "pc"), make("b", "npc")] });
  const b = cb.unit("b");
  cb.defeat(b, "a"); cb.defeat(b, "a");
  cb.snowball(cb.unit("a"), true); cb.snowball(cb.unit("a"), false);
  assert.deepEqual(cb.state.tally[tallyKey(cb.unit("a").character)], { downs: 1, hit: 0, crits: 1 });
  cb.reset();
  assert.deepEqual(cb.state.tally, {});
});

test("Milestones: the party's and their own; deaths cheated; the boxes", () => {
  const c = { attributes: attrs([4]), skills: {}, milestonesSeen: 4, xpSpent: 120, deathSaves: 2, hp: { stability: 7, core: 10 }, exertion: { current: 1, max: 4 } };
  addAward(c, { n: 4 }); addAward(c, { n: 5, personal: true });
  assert.equal(totalMilestones(c), 5);
  assert.equal(deathsCheated(c), 2);
  assert.equal(deathsCheated({ ...c, deceased: true }), 1);
  const t = statTiles(c);
  assert.deepEqual(t.now.map((x) => x[0]), ["7○", "10✕", "1/4"]); // no Reverence before it's unlocked
  assert.deepEqual(t.record.slice(0, 2), [[5, "Milestones"], [120, "XP spent"]]);
});

// Hallucination #90: the numbers follow a pulled-in point; the character is never touched.
test("the web spider's lowered numbers: the point's share of the real one, never more, never under 1 for a Rating", async () => {
  const { lowered } = await import("../public/js/ui/statsview.js");
  assert.equal(lowered(12, 0.75, 0.75, 1), 12);
  assert.equal(lowered(12, 0.16, 0.75, 1), 3);
  assert.equal(lowered(12, 0.8, 0.75, 1), 12); // springing past home shows no more than the real one
  assert.equal(lowered(4, 0.01, 0.25, 1), 1);
  assert.equal(lowered(13, 0.01, 0.54), 0);
  assert.equal(lowered(0, 0.1, 0, 1), 0);
});
