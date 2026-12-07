// Network task requesters (Jason, 2026-12-06): More Info shows who asked.
import test from "node:test";
import assert from "node:assert/strict";
import { makeTask, rollRequester, CORPORATIONS, SMALL_BUSINESSES, playerTasksView } from "../public/js/engine/networktasks.js";

test("anonymous half the time, corporations and small businesses a quarter each", () => {
  let seed = 7;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const n = { anonymous: 0, corporation: 0, business: 0 };
  for (let i = 0; i < 20000; i++) n[rollRequester(rng).kind]++;
  assert.ok(Math.abs(n.anonymous / 20000 - 0.5) < 0.02);
  assert.ok(Math.abs(n.corporation / 20000 - 0.25) < 0.02);
  assert.ok(Math.abs(n.business / 20000 - 0.25) < 0.02);
});

test("corporate jobs pay +15% Karma; the GM's own tasks keep their Karma", () => {
  const seq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };
  // makeTask uses rng for the id first; feed enough values that the requester roll lands on a corporation.
  const corp = makeTask({ teaser: "t", text: "x", karma: 100 }, { now: 0, words: {}, rng: seq([0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6]) });
  assert.ok(CORPORATIONS.includes(corp.requester));
  assert.equal(corp.karma, 115);
  const small = makeTask({ teaser: "t", text: "x", karma: 100 }, { now: 0, words: {}, rng: () => 0.9 });
  assert.ok(SMALL_BUSINESSES.includes(small.requester));
  assert.equal(small.karma, 100);
  const gm = makeTask({ teaser: "t", text: "x", karma: 100 }, { now: 0, words: {}, rng: () => 0.6, gm: true });
  assert.equal(gm.requester, "Anonymous User");
  assert.equal(gm.karma, 100);
  const view = playerTasksView({ netTasks: [corp] }, 0);
  assert.equal(view.tasks[0].requester, corp.requester);
  assert.equal(view.tasks[0].corporate, true);
});
