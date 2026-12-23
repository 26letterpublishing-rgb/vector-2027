// Ghost Eyes hallucinations: the timing rules (engine/hallucinations.js).
import test from "node:test";
import assert from "node:assert/strict";
import { ghostPenalty, fadePenalty, happenChance, pickLeastSeen, seenFromClocks, waitMinutes, rollWaitMs, isPresent, newGhostClock, tickGhostQueue, pickAny, PresentTimers, pickHallucination, canPlayNow, ghostIntel, hasGhostEyes, ELABORATE, MIDDLE, tooEarly, GHOST_RULES, KINDS, KIND_LABELS, kindOf, kindPlays, WAKE_WAIT_MS } from "../public/js/engine/hallucinations.js";
import { stayAwake, RETRY_MS } from "../public/js/ui/stayawake.js";

const MIN = 60000;
const W = 3 * MIN; // one wait at Null 16 (Jason, 2026-12-16: 3 minutes)

test("the wait: Null 1 = 60 min, Null 16 = 3 min, in a straight line", () => {
  assert.equal(waitMinutes(1), 60);
  assert.equal(waitMinutes(16), 3);
  assert.ok(Math.abs(waitMinutes(4) - 48.6) < 1e-9);
  assert.equal(waitMinutes(0), 60);  // never below Null 1
  assert.equal(waitMinutes(40), 3); // never past Null 16
});

test("±25% at random", () => {
  assert.equal(rollWaitMs(1, () => 0), 60 * MIN * 0.75);
  assert.equal(rollWaitMs(1, () => 1), 60 * MIN * 1.25);
  assert.equal(rollWaitMs(16, () => 0.5), 3 * MIN);
});

test("present = page showing and touched in the last 2 minutes", () => {
  const now = 1_000_000;
  assert.equal(isPresent({ hidden: false, lastInput: now - 1000, now }), true);
  assert.equal(isPresent({ hidden: true, lastInput: now - 1000, now }), false);
  assert.equal(isPresent({ hidden: false, lastInput: now - GHOST_RULES.idleMs, now }), false);
});

const ids = () => { let n = 0; return () => `h${++n}`; };
const tick = (k, playMs, pick, rng = () => 0.5) => tickGhostQueue(k, { playMs, nul: 16, pick, rng });

test("the clock runs on play time; each one that comes due is picked at once and queued", () => {
  const k = newGhostClock(), pick = ids();
  assert.deepEqual(tick(k, null, pick), []); // no clock yet
  assert.deepEqual(tick(k, 0, pick), []);
  assert.deepEqual(tick(k, 9 * W / 10, pick), []);
  assert.deepEqual(tick(k, 10 * W / 10, pick), ["h1"]);
  assert.equal(k.left, 10 * W / 10); // the next wait has started
  assert.deepEqual(k.queue, ["h1"]);
  assert.deepEqual(tick(k, 15 * W / 10, pick), []);
});

test("a paused play clock holds the wait", () => {
  const k = newGhostClock(), pick = ids();
  tick(k, 5 * W / 10, pick);
  for (let i = 0; i < 100; i++) assert.deepEqual(tick(k, 5 * W / 10, pick), []);
  assert.equal(k.left, 10 * W / 10);
});

test("no limit: every one that comes due is picked and waits (Jason, 2026-12-15)", () => {
  const k = newGhostClock(), pick = ids();
  tick(k, 0, pick);
  assert.equal(tick(k, 100 * W / 10, pick).length, 10, "30 minutes at Null 16: 10 of them");
  assert.equal(k.queue.length, 10);
  assert.equal(tick(k, 100 * W / 10 + 1, pick).length, 0);
});

test("clocks saved before the queue keep what was waiting", () => {
  const k = { left: 5000, at: 0, pending: 2, held: ["skull"], scarecrow: true };
  const added = tick(k, 0, ids());
  assert.deepEqual(added, ["h1", "h2"], "the 2 not picked yet are picked now");
  assert.deepEqual(k.queue, ["skull", "scarecrow", "h1", "h2"]);
  assert.equal(k.pending, undefined);
  const old = { left: 0, at: 0, waiting: true };
  assert.equal(tick(old, 0, ids()).length, 1);
});

test("a clock that goes back (a new room) doesn't count negative time", () => {
  const k = newGhostClock(), pick = ids();
  tick(k, 100 * W / 10, pick);
  tick(k, 0, pick);
  assert.equal(k.left, 10 * W / 10);
});

test("every hallucination is equally likely, wherever the player is", () => {
  const list = ["a", "b", "c", "d"];
  const seen = list.map((_, i) => pickAny(list, () => (i + 0.5) / list.length));
  assert.deepEqual(seen, list);
  assert.equal(pickAny([], Math.random), null);
});

test("timed ones count down only while the player is present", () => {
  const t = new PresentTimers();
  let done = 0;
  t.add(() => { done += 1; }, 8 * W / 10);
  t.step(5 * W / 10, true);
  t.step(60 * W / 10, false); // away for an hour: nothing moves
  assert.equal(done, 0);
  t.step(3 * W / 10, true);
  assert.equal(done, 1);
  assert.equal(t.size, 0);
  const id = t.add(() => { done += 1; }, 10);
  t.cancel(id);
  t.step(100, true);
  assert.equal(done, 1);
});

test("where each can play: in a fight, out of one, anywhere", () => {
  const list = [{ n: 1, fight: "any" }, { n: 2, fight: "out" }, { n: 3, fight: "in" }];
  assert.equal(canPlayNow(list[1], true), false);
  assert.equal(canPlayNow(list[2], false), false);
  const inFight = new Set(Array.from({ length: 50 }, (_, i) => pickHallucination(list, { inFight: true }, () => i / 50).n));
  assert.deepEqual([...inFight].sort(), [1, 3]);
  const out = new Set(Array.from({ length: 50 }, (_, i) => pickHallucination(list, { inFight: false }, () => i / 50).n));
  assert.deepEqual([...out].sort(), [1, 2]);
  assert.equal(pickHallucination(list, { inFight: false, can: () => false }), null);
});

test("the GM's computer adds real hidden information only for Ghost Eyes", () => {
  const plain = { network: { ratings: { finance: 3 } } };
  assert.equal(hasGhostEyes(plain), false);
  assert.equal(ghostIntel(plain), undefined);
  const c = {
    cybernetics: { "ghost-eye": 1 },
    network: { vectorScore: 60, ratings: { finance: 3, criminality: 7 }, elimination: 2 },
    bmOrders: [{ id: "o1", status: "placed", outcome: "fake", dealer: "Ace" }, { id: "o2", status: "done", outcome: "ghost", dealer: "Bo" }],
    bm: { showing: [{ id: "x", dealer: "Cy" }] },
    netTasks: [{ id: "t1", text: "Make sure the courier is dead by midnight." }, { id: "t2", text: "Buy two coffees." }],
  };
  const honesty = (n) => ({ Ace: "Crooked", Cy: "Honest" }[n] || "");
  const story = { chapters: [{ id: "a", name: "One" }, { id: "b", name: "The Drowned Arcade" }], active: "a" };
  const g = ghostIntel(c, { honesty, story, chapterOn: true });
  assert.deepEqual(g.ratings, { finance: 3, criminality: 7, elimination: 2 });
  assert.deepEqual(g.fates, { o1: "it's a fake" });
  assert.deepEqual(g.dealers, { Ace: "Crooked", Cy: "Honest" });
  assert.deepEqual(g.dies, { t1: true, t2: false });
  assert.equal(g.chapter, "The Drowned Arcade");
  // The GM's switch off, or no next chapter: no chapter.
  assert.equal(ghostIntel(c, { honesty, story, chapterOn: false }).chapter, undefined);
  assert.equal(ghostIntel(c, { honesty, story: { ...story, active: "b" } }).chapter, undefined);
});

test("hallucinations count only real play time: Skip ahead and rests don't add any (Jason, 2026-12-15)", async () => {
  const { newClock, beginSession, passTime, clockView, viewMs, realViewMs } = await import("../public/js/engine/playclock.js");
  const clock = newClock();
  beginSession(clock, 0);
  passTime(clock, 8 * 31800000); // the GM skips 8 hours
  const view = clockView(clock, 180000); // 3 minutes of real play
  assert.equal(viewMs(view, 180000, 180000), 8 * 31800000 + 180000);
  assert.equal(realViewMs(view, 180000, 180000), 180000);
  const k = newGhostClock();
  tick(k, 0, ids());
  assert.equal(tick(k, realViewMs(view, 180000, 180000), ids()).length, 1, "Null 16: one for the 3 real minutes, none for the 8 hours");
});

// Jason, 2026-12-22: "start at 20% and increase 6%".
test("the chance that anything happens: 20% at Null 1, +6% a point, never past 100%", () => {
  assert.deepEqual([0, 1, 2, 6, 14, 15, 16, 40].map((n) => happenChance(n)), [0.2, 0.2, 0.26, 0.5, 0.98, 1, 1, 1]);
  const run = (roll) => { const k = newGhostClock(); let i = 0; const rng = () => (i++ % 2 ? roll : 0.5); tickGhostQueue(k, { playMs: 0, nul: 1, pick: () => "x", rng }); return [tickGhostQueue(k, { playMs: 60 * MIN, nul: 1, pick: () => "x", rng }).length, k.left > 0]; };
  assert.deepEqual(run(0.19), [1, true]);
  assert.deepEqual(run(0.2), [0, true]); // nothing happens, and the next wait has begun
});
// Jason, 2026-12-22: "Chances of a hallucination showing gets -16%. This percentage goes down by the players NUL each milestone".
// Then: "let's do 30%".
test("the -30% fades by the player's Null each Milestone, to zero", async () => {
  const c = { cybernetics: { "ghost-eye": 1 } }, left = [ghostPenalty(c, 4)];
  for (let i = 0; i < 9; i++) { fadePenalty(c, 4); left.push(ghostPenalty(c, 4)); }
  assert.deepEqual(left, [30, 26, 22, 18, 14, 10, 6, 2, 0, 0]);
  const up = { cybernetics: { "ghost-eye": 1 } }; // Null raised on the way: each Milestone takes what it is then
  for (const n of [1, 1, 3, 5]) fadePenalty(up, n);
  assert.equal(up.ghostPenalty, 20);
  assert.equal(happenChance(1, 30), 0);
  assert.equal(happenChance(4, 30), 0.08);
  assert.equal(happenChance(16, 30), 0.7);
  assert.equal(ghostPenalty({ milestonesSeen: 5 }, 2), 20); // a character from before the rule
  const other = {}; fadePenalty(other, 1); assert.equal(other.ghostPenalty, undefined); // no Ghost Eyes: nothing
  const { installCyber } = await import("../public/js/engine/cybernetics.js");
  const late = { milestonesSeen: 30 }; installCyber(late, "ghost-eye");
  assert.equal(ghostPenalty(late, 1), 30); // Ghost Eyes bought later start at -30 too
  const { cleanCharacter, characterFile } = await import("../public/js/engine/charfile.js");
  const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
  const g = createCharacter({ name: "Gw", race: RACES[0], className: "Ghostwalker", skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  assert.equal(ghostPenalty(g, 1), 30);
  g.ghostPenalty = 7;
  assert.equal(cleanCharacter(characterFile(g).character).ghostPenalty, 7);
});
// "a player who plays two short campaigns [...] isn't going to likely see the same hallucination twice".
test("the pick: always one this phone has shown the least, never one already waiting", () => {
  const ids = ["a", "b", "c"], seen = {}, got = [];
  for (let i = 0; i < 9; i++) { const id = pickLeastSeen(ids, seen); got.push(id); seen[id] = (seen[id] || 0) + 1; }
  for (let i = 0; i < 9; i += 3) assert.equal(new Set(got.slice(i, i + 3)).size, 3);
  assert.equal(pickLeastSeen(ids, { a: 2, b: 1, c: 1 }, ["b"]), "c");
  assert.equal(pickLeastSeen(ids, { a: 1, b: 5, c: 5 }, ["a", "b", "c"]), "a"); // all waiting: still one
  assert.equal(pickLeastSeen([], {}), null);
  assert.ok(ids.includes(pickLeastSeen(ids, null)));
  assert.deepEqual(seenFromClocks([{ used: ["a", "b"], queue: ["b"] }, { used: ["a", "c"], queue: [], hidden: ["c"] }, null, {}]), { a: 1 });
});

test("the hallucinations are numbered from 1 with no gaps, each with its own id", async () => {
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("../public/js/ui/hallucinations.js", import.meta.url), "utf8");
  const nums = [...s.matchAll(/^\s*\{ n: (\d+), name:/gm)].map((m) => Number(m[1])).sort((a, b) => a - b);
  assert.deepEqual(nums, nums.map((_, i) => i + 1));
  const ids = [...s.slice(s.indexOf("const IDS")).split("};")[0].matchAll(/(\d+): \["([^"]+)"/g)];
  assert.deepEqual(ids.map((m) => Number(m[1])).sort((a, b) => a - b), nums);
  assert.equal(new Set(ids.map((m) => m[2])).size, nums.length);
});

test("a question mark nobody taps goes back in line, until it has been ignored 3 times", async () => {
  const { markIgnored, markDone } = await import("../public/js/engine/hallucinations.js");
  const { readFileSync } = await import("node:fs");
  let clock = { ...newGhostClock(), queue: ["skull"] };
  assert.equal(markIgnored(clock, "claw-machine"), true);
  assert.deepEqual(clock.queue, ["skull", "claw-machine"]); // the back of the line
  clock = JSON.parse(JSON.stringify(clock)); // the count survives closing the app
  clock.queue = [];
  assert.equal(markIgnored(clock, "claw-machine"), true);
  clock.queue = [];
  assert.equal(markIgnored(clock, "claw-machine"), false); // the 3rd time: over
  assert.deepEqual(clock.queue, []);
  assert.equal(markIgnored(clock, "claw-machine"), true); // picked again another round: 3 new chances
  markDone(clock, "claw-machine");
  assert.equal(clock.ignored["claw-machine"], undefined);
  // The ids used by the question marks are the real ones of #75 and #80.
  const s = readFileSync(new URL("../public/js/ui/hallucinations.js", import.meta.url), "utf8");
  const used = [...s.matchAll(/markOver\(own, "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(used, [75, 80].map((n) => s.match(new RegExp(n + ': \\["([^"]+)"'))[1]));
});

// Jason, 2026-12-22: the five categories.
test("categories: every hallucination, 1 to 91, in exactly one", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../public/js/ui/hallucinations.js", import.meta.url), "utf8");
  const all = [...src.matchAll(/^  \{ n: (\d+), name/gm)].map((m) => Number(m[1])).sort((a, b) => a - b);
  assert.deepEqual(Object.values(KINDS).flat().sort((a, b) => a - b), all);
  assert.ok(all.every((n) => KIND_LABELS[kindOf(n)]));
});
test("categories: what can play while away, and just after the touch that ends it", () => {
  const can = (o) => Object.keys(KINDS).filter((k) => kindPlays(k, o));
  assert.deepEqual(can({}), ["free", "triggered", "waits", "change"]);
  assert.deepEqual(can({ away: true }), ["free", "triggered", "wake", "change"]);
  assert.deepEqual(can({ sinceWoke: WAKE_WAIT_MS - 1 }), ["free", "triggered", "change"]);
  assert.deepEqual(can({ sinceWoke: WAKE_WAIT_MS }), ["free", "triggered", "waits", "change"]);
});

test("the elaborate ones wait for session 4 or Milestone 20, either", async () => {
  assert.deepEqual(ELABORATE, [42, 69, 75, 80, 82, 87, 88, 89]);
  for (const n of ELABORATE) {
    for (const at of [undefined, { session: 3, milestone: 19 }]) assert.equal(tooEarly(n, at), true);
    for (const at of [{ session: 4 }, { milestone: 20 }]) assert.equal(tooEarly(n, at), false);
  }
  // The ones in between: 10 Milestones or 2 sessions, either.
  assert.equal(MIDDLE.length, 23);
  assert.ok(MIDDLE.every((n) => !ELABORATE.includes(n) && kindOf(n)));
  for (const n of MIDDLE) {
    for (const at of [undefined, { session: 1, milestone: 9 }]) assert.equal(tooEarly(n, at), true);
    for (const at of [{ session: 2 }, { milestone: 10 }]) assert.equal(tooEarly(n, at), false);
  }
  const simple = Object.values(KINDS).flat().filter((n) => !tooEarly(n)); // the simple ones play from the start (and #81, by its own rule)
  assert.equal(simple.length, 60);
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("../public/js/ui/hallucinations.js", import.meta.url), "utf8");
  assert.match(s, /pickLeastSeen\(H\.filter\(\(h\) => !h\.follows && !locked\(h\)\)/); // never picked
  assert.match(s, /h\.practice \|\| locked\(h\)\) return false/);                      // nor played from the queue
});

test("the screen stays on: asked once, again after the page was hidden, let go when not wanted", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["js/menu.js", "js/main.js", "stream-overlay.html"]) assert.match(readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8"), /^keepAwake\(\);/m); // every page
  const locks = []; let want = true, hidden = false, t = 0, refuse = false;
  const nav = { wakeLock: { request: async () => { if (refuse) throw new Error("no"); const l = { off: null, released: false, addEventListener: (_, f) => { l.off = f; }, release: async () => { l.released = true; l.off?.(); } }; locks.push(l); return l; } } };
  const step = stayAwake(() => want, { nav, hidden: () => hidden, now: () => t });
  const tick = async () => { step(); await new Promise((r) => setTimeout(r)); };
  await tick(); await tick();
  assert.equal(locks.length, 1);
  hidden = true; locks[0].off(); await tick();
  assert.equal(locks.length, 1); // not while hidden
  hidden = false; await tick();
  assert.equal(locks.length, 2);
  want = false; await tick();
  assert.equal(locks[1].released, true);
  want = true; refuse = true; await tick(); refuse = false; await tick();
  assert.equal(locks.length, 2); // refused: not at once again
  t += RETRY_MS; await tick();
  assert.equal(locks.length, 3);
  refuse = true; locks[2].off(); await tick(); refuse = false; await tick();
  assert.equal(locks.length, 3);
  step(true); await new Promise((r) => setTimeout(r)); // a tap asks at once
  assert.equal(locks.length, 4);
  stayAwake(() => true, { nav: {}, hidden: () => false })(); // a phone that can't: nothing happens
});
