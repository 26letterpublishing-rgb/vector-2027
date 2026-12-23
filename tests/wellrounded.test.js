// Well Rounded Master (Jason, 2026-12-05).
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= {
  getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; },
};
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { lottery, wellRoundedXp, ratingTotal, abilityInfo, abilitySection } = await import("../public/js/engine/abilities.js");
const { milestoneXp } = await import("../public/js/engine/abilities.js");
const { dicePoolForRating } = await import("../public/js/engine/dice.js");
const { makeDuelFighter } = await import("../public/js/engine/rules.js");
const { ATTRIBUTES } = await import("../public/js/engine/config.js");
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { newEndless, takeReward, spendXp } = await import("../public/js/ui/endless.js");
const { attributeRating } = await import("../public/js/engine/rules.js");

const pc = () => { const c = makeDuelFighter({ id: "x", name: "X", team: "pc", rating: 1 }); c.abilities = []; return c; };
// Set the 8 Ratings so they add up to `total` (as evenly as possible).
const setTotal = (c, total) => ATTRIBUTES.forEach((a, i) => { c.attributes[a].dice = dicePoolForRating(Math.floor(total / 8) + (i < total % 8 ? 1 : 0)); c.attributes[a].visible = true; });
const ballsOf = (c) => lottery(c).find((e) => e.id === "well-rounded")?.balls;

test("balls by the total of all 8 Ratings: 56-75: 2, 76-95: 4, 96+: 6", () => {
  const c = pc();
  for (const [total, balls] of [[55, undefined], [56, 2], [75, 2], [76, 4], [95, 4], [96, 6], [128, 6]]) {
    setTotal(c, total);
    assert.equal(ratingTotal(c), total);
    assert.equal(ballsOf(c), balls, `total ${total}`);
  }
  c.abilities = [{ id: "well-rounded" }];
  assert.equal(ballsOf(c), undefined, "owned: out of the lottery");
});

test("a Milestone card for it: no Attribute (rainbow sheen), Milestones section", () => {
  const info = abilityInfo("well-rounded");
  assert.equal(info.name, "Well Rounded Master");
  assert.equal(info.attr, null);
  assert.equal(abilitySection("well-rounded"), "Milestones");
});

test("the XP is greyed out only at multiples of 5, only with an Ability to take", () => {
  const c = pc();
  assert.equal(wellRoundedXp(c, 5, ["sprint"]), false, "needs the Ability");
  c.abilities = [{ id: "well-rounded" }];
  assert.equal(wellRoundedXp(c, 5, ["sprint"]), true);
  assert.equal(wellRoundedXp(c, 10, ["sprint", "poise"]), true);
  assert.equal(wellRoundedXp(c, 4, ["sprint"]), false);
  assert.equal(wellRoundedXp(c, 6, ["sprint"]), false);
  assert.equal(wellRoundedXp(c, 5, []), false, "no Abilities came up");
  assert.equal(wellRoundedXp(c, 5, ["sprint", "poise"], ["sprint", "poise"]), false, "every card banned");
  assert.equal(wellRoundedXp(c, 5, ["sprint", "poise"], ["sprint"]), true);
});

function host(c) {
  c.attrAwards = [6, 8]; // these have all eight Attributes: that XP is had already (engine/attrawards.js)
  const h = new LobbyHost({});
  h.code = `W${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.players = [{ id: "p1", name: "Jo", online: true }];
  h.characters = { p1: c };
  return h;
}

test("GM: at Milestone 5 the XP alone is refused; the Ability comes with the XP", () => {
  const c = { ...pc(), xp: 0, abilities: [{ id: "well-rounded" }], pendingMilestones: [{ n: 5, options: ["sprint", "poise"] }, { n: 6, options: ["momentum"] }] };
  const h = host(c);
  h.chooseMilestone("p1", { n: 5, pick: "xp" });
  assert.equal(c.xp, 0);
  assert.equal(c.pendingMilestones.length, 2, "still waiting");
  h.chooseMilestone("p1", { n: 5, pick: "sprint" });
  assert.equal(c.xp, 8);
  assert.ok(c.abilities.some((a) => a.id === "sprint"));
  assert.match(h.sent.find((m) => m.type === "milestone-done").text, /Sprint and \+8 XP/);
  h.chooseMilestone("p1", { n: 6, pick: "xp" });
  assert.equal(c.xp, 17, "other Milestones as usual");
});

test("GM: no Abilities, or every card banned, leaves the XP open", () => {
  const c = { ...pc(), xp: 0, abilities: [{ id: "well-rounded" }, { id: "ban-hammer" }], pendingMilestones: [{ n: 5, options: [] }, { n: 10, options: ["sprint"] }] };
  const h = host(c);
  h.chooseMilestone("p1", { n: 5, pick: "xp" });
  assert.equal(c.xp, 8);
  h.chooseMilestone("p1", { n: 10, pick: "xp", bans: ["sprint"] });
  assert.equal(c.xp, 21);
});

test("Level Up Endless keeps spending XP past the first die upgrade (bug fix)", () => {
  const st = newEndless();
  for (let n = 1; n <= 30; n += 1) { st.n = n; takeReward(st, n, "xp", {}); }
  const total = ATTRIBUTES.reduce((s, a) => s + attributeRating(st.c, a), 0);
  assert.ok(total >= 40, `Ratings add up to ${total}`);
  assert.ok((st.c.xp || 0) < 30, `XP left: ${st.c.xp}`);
  assert.equal(typeof spendXp, "function");
});

// Jason, 2026-12-14: Milestone 1 pays 4 XP, then 1 more each Milestone.
test("Milestone XP starts at 4; the GM's computer pays it, Superior Reverence too", () => {
  assert.deepEqual([1, 2, 3, 10].map(milestoneXp), [4, 5, 6, 13]);
  const c = { ...pc(), xp: 0, abilities: [], pendingMilestones: [{ n: 1, options: [] }, { n: 2.01, xp: 2, superior: true, options: [] }] };
  const h = host(c);
  h.chooseMilestone("p1", { n: 1, pick: "xp" });
  assert.equal(c.xp, 4);
  h.chooseMilestone("p1", { n: 2.01, pick: "xp" });
  assert.equal(c.xp, 9, "worth the party's Milestone 2: 5 XP");
});
