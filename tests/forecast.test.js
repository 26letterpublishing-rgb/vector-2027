// The INT 18 and INT 20 Insights (Jason, 2026-12-24): rough chances before a roll, and what the target will be doing when it lands.
// Both are checked against the fight itself: thousands of real rolls, and real fights played on until the hit lands.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { packFight, readFight, restoreFight } from "../public/js/engine/fightsave.js";
import { attackChances, checkChances, landsIn, phaseWhen } from "../public/js/engine/forecast.js";
import { CHANCES_TIER, INSIGHT_LEVELS, TIMING_TIER, insightTier } from "../public/js/engine/insight.js";
import { oddsHTML, roughPercent, timingHTML } from "../public/js/ui/forecast.js";

function seeded(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
function duel(rng, setup = () => {}, ratings = [4, 3]) {
  const john = makeDuelFighter({ id: "john", name: "John Doe", team: "pc", rating: ratings[0] });
  const op = makeDuelFighter({ id: "op", name: "OP Johnson", team: "npc", rating: ratings[1] });
  setup(john, op);
  const combat = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: [john, op], rng });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  combat.begin();
  return combat;
}
const throwDice = (cb) => cb.submitRoll(cb.rollSpec().sides.map((s) => 1 + Math.floor(cb.rng() * s)));
function step(cb) {
  const p = cb.state.pending;
  if (cb.state.deathChoices?.length) return cb.deathChoice(cb.state.deathChoices[0], "knockout");
  if (p?.type === "decision") return cb.choose(p.unitId, { id: "punch", targetId: p.unitId === "john" ? "op" : "john" }).ok || cb.hold(p.unitId);
  if (p?.type === "resolution") {
    if (p.step.endsWith("-exertion")) return cb.chooseExertion(0);
    if (p.step === "damage-confirm") return cb.confirmDamageRoll(0);
    if (p.step.startsWith("poise")) return cb.answerPoise({});
    return throwDice(cb);
  }
  return cb.advance(0.05);
}
const johnsRoll = (cb) => { for (let i = 0; i < 4000; i += 1) { const p = cb.state.pending; if (p?.type === "resolution" && p.attackerId === "john" && p.step === "attack-exertion") return p; step(cb); } return null; };

test("INT 18 and INT 20 each open a layer", () => {
  assert.equal(INSIGHT_LEVELS[CHANCES_TIER - 1].int, 18);
  assert.equal(INSIGHT_LEVELS[TIMING_TIER - 1].int, 20);
  const c = (dice) => ({ insightUnlocked: 99, attributes: { INT: { dice, visible: true } } });
  assert.equal(insightTier(c([10, 10, 10, 10])), 14);
  assert.equal(insightTier(c([12, 12, 10, 10])), CHANCES_TIER);
  assert.equal(insightTier(c([12, 12, 12, 12])), TIMING_TIER);
});

const own = (...ids) => ids.map((id) => ({ id }));
for (const [name, setup, exertion] of [
  ["plain dice", () => {}, 0],
  ["Exertion, and a Core penalty it ignores", (j) => { j.hp.core = Math.max(1, (j.hp.core || 3) - 2); j.exertion = { current: 3, max: 3 }; }, 2],
  ["a Core penalty", (j) => { j.hp.core = Math.max(1, (j.hp.core || 3) - 2); }, 0],
  ["Die Fusion, Dice Explosions! and Lucky 7's", (j) => { j.abilities = own("fusion:DEX", "explode:DEX", "ce:lucky-sevens"); }, 0],
  ["a defender with Dice Explosions!", (j, o) => { o.abilities = own("explode:REA"); }, 0],
]) test(`the chances match real rolls: ${name}`, () => {
  for (const seed of [5, 77]) {
    const cb = duel(seeded(seed), setup, [5, 5]);
    const p = johnsRoll(cb);
    assert.ok(p, "john got to roll");
    const said = attackChances(cb, p, { exertion });
    assert.ok(Math.abs(said.hit + said.miss - 1) < 1e-6);
    const saved = packFight(cb), real = { hit: 0, crit: 0, miss: 0, critFail: 0 }, N = 1200, rng = seeded(seed + 1);
    for (let n = 0; n < N; n += 1) {
      const c = new Combat({ board: cb.board, fighters: [], rng });
      restoreFight(c, readFight(saved));
      const q = c.state.pending;
      c.chooseExertion(exertion);
      for (let i = 0; i < 60 && !q.outcome; i += 1) { if (q.step.endsWith("-exertion")) c.chooseExertion(0); else throwDice(c); }
      real[q.outcome.winner === "attacker" ? "hit" : "miss"] += 1 / N;
      if (q.outcome.critical) real.crit += 1 / N;
      if (q.outcome.criticalFailure) real.critFail += 1 / N;
    }
    for (const k of Object.keys(real)) assert.ok(Math.abs(real[k] - said[k]) < 0.055, `${k}: said ${said[k].toFixed(3)}, rolled ${real[k].toFixed(3)}`);
  }
});

test("what the target will be doing matches the fight, and nothing shows when they act first", () => {
  const seen = {};
  for (let seed = 1; seed <= 60; seed += 1) {
    const extra = [[], own("anticipation"), own("anticipation-2")][seed % 3];
    const cb = duel(seeded(seed * 7919), (j, o) => { o.abilities = extra; for (const c of [j, o]) c.hp.stability = 500; }, [3 + (seed % 6), 2 + (seed % 7)]);
    for (let i = 0, looks = 0; i < 1500 && looks < 6 && !cb.state.winner; i += 1) {
      const d = cb.state.pending;
      if (d?.type !== "decision" || d.unitId !== "john") { step(cb); continue; }
      if (seed % 4 === 0) cb.stagger(cb.unit("op"), cb.unit("john"));
      const doing = cb.unit("op");
      if (seed % 5 === 0 && doing.phase === "preparation") doing.action.timing.preparation += 4; // a slow wind-up
      const when = phaseWhen(cb, cb.unit("op"), landsIn(cb.previewTiming("john", "punch")));
      if (!cb.choose("john", { id: "punch", targetId: "op" }).ok) break;
      looks += 1;
      const mine = cb.unit("john").action;
      let acted = false, landed = null;
      for (let k = 0; k < 3000 && !landed && !acted && cb.unit("john").action === mine; k += 1) { // (interrupted: this punch never lands)
        const p = cb.state.pending;
        if (p?.type === "decision" && p.unitId === "op") acted = true;
        else if (p?.type === "resolution" && p.attackerId === "john") landed = p.targetPhase;
        else step(cb);
      }
      if (cb.unit("john").action !== mine) continue;
      if (acted) { assert.equal(when, null, `seed ${seed}: they acted first`); seen.none = (seen.none || 0) + 1; }
      else if (landed) { assert.equal(when?.phase, landed, `seed ${seed}`); seen[landed] = (seen[landed] || 0) + 1; }
    }
  }
  for (const k of ["none", "decision", "preparation", "execution", "recovery"]) assert.ok(seen[k] > 0, `${k} came up: ${JSON.stringify(seen)}`);
});

test("held turns, a full meter, Moves and the Training Dummy show no timing", () => {
  const cb = duel(seeded(1)), op = cb.unit("op");
  Object.assign(op, { phase: "decision", atb: 10, ready: false, hold: null });
  assert.equal(phaseWhen(cb, op, 0.01).phase, "decision");
  assert.equal(phaseWhen(cb, { ...op, hold: {} }, 0.01), null);
  assert.equal(phaseWhen(cb, { ...op, ready: true }, 0.01), null);
  const moving = { ...op, phase: "execution", elapsed: 0.2, action: { id: "move", timing: { preparation: 0.1, execution: 1, recovery: 0 } } };
  assert.equal(phaseWhen(cb, moving, 0.5).phase, "execution");
  assert.equal(phaseWhen(cb, moving, 0.9), null, "they can act as soon as they arrive");
  assert.equal(phaseWhen(cb, { ...op, defeated: true }, 0.01), null);
});

test("a check's chances: against its Difficulty, Exertion ignoring the Core penalty", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 2 });
  c.attributes.INT.dice = [4, 4];
  const all = checkChances(c, { attr: "INT", skill: 2, dc: 5 }); // 2d4 + 2: 5 or more = 3 or more on the dice, 10 is double
  assert.ok(Math.abs(all.hit - 15 / 16) < 1e-9);
  assert.ok(Math.abs(all.crit - 1 / 16) < 1e-9);
  assert.equal(all.critFail, 0);
  assert.ok(checkChances(c, { attr: "INT", skill: 0, dc: 9 }, { exertion: 1 }).hit > 0);
});

test("how they read", () => {
  assert.deepEqual([0, 0.004, 0.655, 0.997, 1].map(roughPercent), ["0%", "<1%", "66%", ">99%", "100%"]);
  const html = oddsHTML({ hit: 0.65, crit: 0.1, miss: 0.35, critFail: 0.02 }, { foot: "Rough chances" });
  for (const bit of ["65%", "10%", "35%", "2%", "Rough chances"]) assert.ok(html.includes(bit), bit);
  const watch = timingHTML({ phase: "recovery", timing: { preparation: 1, execution: 1, recovery: 2 }, from: 1.5, at: 3 });
  assert.match(watch, /Hits during <b>Recovery/);
  assert.ok(watch.includes("now") && watch.includes("your hit"));
  assert.ok(!timingHTML({ phase: "decision", timing: null, from: null, at: 0.4 }).includes("</i>now"));
  assert.ok(!/NaN|undefined/.test(watch));
});
