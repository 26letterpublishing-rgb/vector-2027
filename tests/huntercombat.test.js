// Signal Hunter fight Abilities (engine/huntercombat.js, engine/fightabilities.js, engine/combat.js hooks).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { poiseMax } from "../public/js/engine/abilities.js";
import { fightAbilityOptions, useFightAbility } from "../public/js/engine/fightabilities.js";
import { habitsDodge, noteAttack, SH_RULES } from "../public/js/engine/huntercombat.js";
import { SIGNAL_HUNTER, REAL_CLASS_ABILITIES } from "../public/js/engine/classabilities.js";

const give = (f, ids) => { f.abilities = [...(f.abilities || []), ...ids.map((id) => ({ id, name: id }))]; };

function duel({ john = [], op = [], rng = () => 0.5, extra = false } = {}) {
  const board = createBoard({ cols: 12, rows: 6 });
  const fighters = [makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 4 }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })];
  if (extra) fighters.push(makeDuelFighter({ id: "amy", name: "Amy", team: "pc", rating: 2 }));
  give(fighters[0], john);
  give(fighters[1], op);
  const combat = new Combat({ board, fighters, rng });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 2, row: 1 });
  if (extra) combat.place("amy", { col: 1, row: 3 });
  combat.begin();
  return combat;
}

// John punches OP up to the To-Hit; returns the pending resolution.
function punch(combat) {
  combat.unit("john").atb = 99.9;
  combat.unit("op").atb = 0;
  for (let t = 0; t < 60 && combat.state.pending?.type !== "resolution"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "john") combat.choose("john", { id: "punch", targetId: "op" });
    else if (q?.type === "decision" && q.commandRemaining != null) q.commandRemaining = q.commandTotal;
    combat.advance(0.05);
  }
  combat.chooseExertion(false);
  return combat.state.pending;
}

test("the Signal Hunter has 26 Class Abilities, open ones and gated ones as in the Sheet", () => {
  assert.equal(SIGNAL_HUNTER.length, 27); // 2026-12-24: Ping (26), Signal to Noise (27)
  assert.equal(REAL_CLASS_ABILITIES["Signal Hunter"], SIGNAL_HUNTER);
  assert.equal(new Set(SIGNAL_HUNTER.map((e) => e.id)).size, 27);
  const open = SIGNAL_HUNTER.filter((e) => e.from.start === 1 && !e.needs && !e.rating && !e.ownClass && !e.skills);
  assert.equal(open.length, 10);
  for (const e of SIGNAL_HUNTER) for (const n of e.needs || []) assert.ok(SIGNAL_HUNTER.some((x) => x.id === n), `${e.id} needs ${n}`);
});

test("Composed: Poise without Poise Under Pressure (1 per 2 Composure), doubled", () => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 1 });
  c.skills = { ...(c.skills || {}), Composure: 4 };
  assert.equal(poiseMax(c), 0);
  give(c, ["sh:composed"]);
  assert.equal(poiseMax(c), 4);
  give(c, ["poise"]);
  assert.equal(poiseMax(c), 4, "the same with Poise Under Pressure");
});

test("Habits: +1 Dodge per attack that enemy made on you, up to +5", () => {
  const combat = duel({ op: ["sh:habits"] });
  const op = combat.unit("op"), john = combat.unit("john");
  assert.equal(habitsDodge(op, "john"), 0);
  for (let i = 0; i < 7; i += 1) noteAttack(john, op);
  assert.equal(habitsDodge(op, "john"), SH_RULES.habitsMax);
  const p = punch(combat);
  combat.submitRoll([1, 1, 1]);
  assert.equal(p.step, "defense-exertion");
  assert.ok(combat.dodgeModifier(p) >= 5 + combat.phaseDodge(p));
});

test("Predictive Model: the named enemy's first attack misses, with no Dodge", () => {
  const combat = duel({ op: ["sh:predictive-model"] });
  combat.unit("op").predicted = "john";
  const p = punch(combat);
  combat.submitRoll([6, 6, 6]);
  assert.equal(p.outcome.winner, "defender");
  assert.equal(p.defense.fixed, true);
  assert.equal(combat.unit("op").predicted, null);
});

test("The Opening: the next hit is a critical; Mark: that hit ×2", () => {
  const combat = duel({ john: ["sh:the-opening"] });
  combat.unit("john").openingArmed = true;
  combat.unit("op").mark = { by: "amy", mult: 2 };
  const p = punch(combat);
  combat.submitRoll([3, 3, 3]); // a plain hit
  combat.chooseExertion(false);
  combat.submitRoll([1]);
  assert.equal(p.outcome.winner, "attacker");
  assert.equal(p.outcome.critical, true);
  assert.equal(combat.unit("john").openingArmed, false);
  assert.equal(p.markMult, 2);
  assert.equal(combat.unit("op").mark, null, "the Mark is spent");
  assert.equal(combat.attackDamage(combat.unit("john").character, p, 4).mark, 2);
});

test("Counter-Read: a Dodge against its owner sets the highest die aside", () => {
  const combat = duel({ john: ["sh:counter-read"] });
  const p = punch(combat);
  combat.submitRoll([1, 1, 1]);
  assert.equal(combat.dropsHighDie(combat.unit("op"), p.targetPhase), true);
  assert.equal(combat.dropsHighDie(combat.unit("john"), p.targetPhase), false);
});

test("fight buttons: Mark and Call Out roll; Nerve Read takes Poise; once per fight", () => {
  // rng 0.99: every die rolls high for both sides; John's rating 4 beats OP's 1.
  const combat = duel({ john: ["sh:mark", "sh:call-out", "sh:nerve-read", "sh:the-opening", "sh:predictive-model"], rng: () => 0.99 });
  const op = combat.unit("op");
  op.character.npcPoise = 3;
  const ids = fightAbilityOptions(combat, "john").map((a) => a.id);
  assert.deepEqual(ids, ["sh:mark", "sh:call-out", "sh:the-opening", "sh:predictive-model"]);
  assert.equal(useFightAbility(combat, "john", "sh:mark", { targetId: "op" }).ok, true);
  assert.ok([SH_RULES.mark, SH_RULES.markCritical].includes(op.mark?.mult));
  assert.equal(useFightAbility(combat, "john", "sh:mark", { targetId: "op" }).ok, false, "once per fight");
  assert.equal(useFightAbility(combat, "john", "sh:call-out", { targetId: "op" }).ok, true);
  assert.ok(combat.poiseLeft(op) < 3, "Nerve Read took Poise");
  assert.equal(useFightAbility(combat, "john", "sh:the-opening").ok, true);
  assert.equal(combat.unit("john").openingArmed, true);
  assert.equal(useFightAbility(combat, "john", "sh:predictive-model", { targetId: "op" }).ok, true);
  assert.equal(combat.unit("john").predicted, "op");
});

test("Talk Them Through: 1 Poise to an ally any number of times; 1 Reverence refills once", () => {
  const combat = duel({ john: ["sh:talk-them-through", "sh:composed"], extra: true });
  const john = combat.unit("john"), amy = combat.unit("amy");
  john.character.skills = { ...(john.character.skills || {}), Composure: 4 };
  john.character.reverenceUnlocked = true;
  john.character.reverence = 2;
  assert.equal(combat.poiseLeft(john), 4);
  assert.equal(useFightAbility(combat, "john", "sh:talk-them-through", { targetId: "amy" }).ok, true);
  assert.equal(useFightAbility(combat, "john", "sh:talk-them-through", { targetId: "amy" }).ok, true);
  assert.equal(combat.poiseLeft(john), 2);
  assert.equal(combat.poiseLeft(amy), 2);
  amy.poiseUsed = 5;
  assert.equal(useFightAbility(combat, "john", "sh:talk-them-through:refill", { targetId: "amy" }).ok, true);
  assert.equal(amy.poiseUsed, 0);
  assert.equal(john.character.reverence, 1);
  assert.equal(useFightAbility(combat, "john", "sh:talk-them-through:refill", { targetId: "amy" }).ok, false, "once per fight");
  assert.equal(useFightAbility(combat, "john", "sh:talk-them-through", { targetId: "op" }).ok, false, "allies only");
});

test("Kill Window (replaced Full Picture): hitting someone Staggered or in Recovery doubles the multipliers", () => {
  const combat = duel({ john: ["sh:kill-window"] });
  const p = punch(combat);
  combat.submitRoll([3, 3, 3]);
  combat.chooseExertion(false);
  combat.submitRoll([1]);
  const A = combat.unit("john").character, op = combat.unit("op");
  const plain = combat.attackDamage(A, p, 10);
  assert.equal(plain.amp, undefined, "not Staggered, not in Recovery");
  op.staggerUntil = combat.state.time + 2;
  const staggered = combat.attackDamage(A, p, 10);
  assert.equal(staggered.amp, 2);
  assert.equal(staggered.ampName, "Kill Window");
  assert.ok(staggered.exact >= plain.exact * 2);
  op.staggerUntil = null;
  assert.equal(combat.attackDamage(A, { ...p, targetPhase: "recovery" }, 10).amp, 2);
  assert.ok(!SIGNAL_HUNTER.some((e) => e.id === "sh:full-picture"));
  assert.ok(SIGNAL_HUNTER.some((e) => e.id === "sh:kill-window" && e.rating?.INT === 8));
});

test("Mark is its own multiplier: the Amp scales it apart from Backstab and Detain", async () => {
  const { computeDamage, damageMultipliers } = await import("../public/js/engine/rules.js");
  const base = { raw: 10, strRating: 1, critical: false, targetPhase: null, amp: 2 };
  // Mark ×2 and Backstab ×2, Amp ×2: (2×2) × (2×2) = ×16 (a ×1 Attribute isn't Amped)
  assert.equal(computeDamage({ ...base, mark: 2, mults: [{ key: "backstab", label: "Backstab", value: 2 }] }).exact, 160);
  // Mark ×2 and Detain holder 25%: the Mark is Amped, the 25% isn't: (2×2) × 0.25 = ×1
  assert.equal(computeDamage({ ...base, mark: 2, mults: [{ key: "detain", label: "Detain: holder 25%", value: 0.25 }] }).exact, 10);
  const d = computeDamage({ ...base, mark: 2.5 });
  assert.equal(d.mark, 2.5);
  assert.equal(damageMultipliers(d, null).find((m) => m.key === "mark").amped, 5);
});

test("A burst halves every multiplier the same way, Mark and named ones too", async () => {
  const { computeDamage } = await import("../public/js/engine/rules.js");
  const d = computeDamage({ raw: 10, strRating: 1, critical: false, targetPhase: null, halve: true, mark: 2, stim: 1.5, mults: [{ key: "backstab", label: "Backstab", value: 2 }] });
  assert.equal(d.mark, 1.5);
  assert.equal(d.stim, 1.25);
  assert.equal(d.mults[0].value, 1.5);
});
