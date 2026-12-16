// Ghost Eyes hallucinations: the timing rules (engine/hallucinations.js).
import test from "node:test";
import assert from "node:assert/strict";
import { waitMinutes, rollWaitMs, isPresent, newGhostClock, tickGhostClock, PresentTimers, pickHallucination, canPlayNow, ghostIntel, hasGhostEyes, GHOST_RULES } from "../public/js/engine/hallucinations.js";

const MIN = 60000;

test("the wait: Null 1 = 90 min, Null 16 = 1 min, in a straight line", () => {
  assert.equal(waitMinutes(1), 90);
  assert.equal(waitMinutes(16), 1);
  assert.ok(Math.abs(waitMinutes(4) - 72.2) < 1e-9);
  assert.equal(waitMinutes(0), 90);  // never below Null 1
  assert.equal(waitMinutes(40), 1); // never past Null 16
});

test("±25% at random", () => {
  assert.equal(rollWaitMs(1, () => 0), 90 * MIN * 0.75);
  assert.equal(rollWaitMs(1, () => 1), 90 * MIN * 1.25);
  assert.equal(rollWaitMs(16, () => 0.5), 1 * MIN);
});

test("present = page showing and touched in the last 2 minutes", () => {
  const now = 1_000_000;
  assert.equal(isPresent({ hidden: false, lastInput: now - 1000, now }), true);
  assert.equal(isPresent({ hidden: true, lastInput: now - 1000, now }), false);
  assert.equal(isPresent({ hidden: false, lastInput: now - GHOST_RULES.idleMs, now }), false);
});

test("the clock runs on play time and fires when the wait is over", () => {
  const k = newGhostClock();
  const rng = () => 0.5; // exactly the wait
  assert.equal(tickGhostClock(k, { playMs: null, nul: 16, present: true, rng }), 0); // no clock yet
  assert.equal(tickGhostClock(k, { playMs: 0, nul: 16, present: true, rng }), 0);
  assert.equal(tickGhostClock(k, { playMs: 9 * MIN / 10, nul: 16, present: true, rng }), 0);
  assert.equal(tickGhostClock(k, { playMs: 10 * MIN / 10, nul: 16, present: true, rng }), 1);
  assert.equal(k.left, 10 * MIN / 10); // the next wait has started
  assert.equal(tickGhostClock(k, { playMs: 15 * MIN / 10, nul: 16, present: true, rng }), 0);
});

test("a paused play clock holds the wait", () => {
  const k = newGhostClock();
  const rng = () => 0.5;
  tickGhostClock(k, { playMs: 5 * MIN / 10, nul: 16, present: true, rng });
  for (let i = 0; i < 100; i++) assert.equal(tickGhostClock(k, { playMs: 5 * MIN / 10, nul: 16, present: true, rng }), 0);
  assert.equal(k.left, 10 * MIN / 10);
});

test("away: they stack up while one waits (up to 3), then all play once the player is back", () => {
  const k = newGhostClock();
  const rng = () => 0.5;
  tickGhostClock(k, { playMs: 0, nul: 16, present: false, rng });
  assert.equal(tickGhostClock(k, { playMs: 10 * MIN / 10, nul: 16, present: false, rng }), 0);
  assert.equal(k.pending, 1);
  assert.equal(k.left, 10 * MIN / 10, "the clock keeps going while one waits");
  assert.equal(tickGhostClock(k, { playMs: 25 * MIN / 10, nul: 16, present: false, rng }), 0);
  assert.equal(k.pending, 2);
  assert.equal(tickGhostClock(k, { playMs: 90 * MIN / 10, nul: 16, present: false, rng }), 0);
  assert.equal(k.pending, 3, "never more than 3");
  // Back: all three play; the wait that was running carries on.
  assert.equal(tickGhostClock(k, { playMs: 91 * MIN / 10, nul: 16, present: true, rng }), 3);
  assert.equal(tickGhostClock(k, { playMs: 91 * MIN / 10 + 1, nul: 16, present: true, rng }), 0);
  assert.equal(tickGhostClock(k, { playMs: 100 * MIN / 10 + 1, nul: 16, present: true, rng }), 1);
});

test("a clock saved while one waited (before stacking) still plays it", () => {
  const k = { left: 0, at: 0, waiting: true };
  assert.equal(tickGhostClock(k, { playMs: 0, nul: 16, present: true, rng: () => 0.5 }), 1);
});

test("a clock that goes back (a new room) doesn't count negative time", () => {
  const k = newGhostClock();
  const rng = () => 0.5;
  tickGhostClock(k, { playMs: 100 * MIN / 10, nul: 16, present: true, rng });
  tickGhostClock(k, { playMs: 0, nul: 16, present: true, rng });
  assert.equal(k.left, 10 * MIN / 10);
});

test("timed ones count down only while the player is present", () => {
  const t = new PresentTimers();
  let done = 0;
  t.add(() => { done += 1; }, 8 * MIN / 10);
  t.step(5 * MIN / 10, true);
  t.step(60 * MIN / 10, false); // away for an hour: nothing moves
  assert.equal(done, 0);
  t.step(3 * MIN / 10, true);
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
