// Disarm and Detain (Jason's rules, 2026-11-29; built 2026-12-01).
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { DETAIN_RULES } from "../public/js/engine/config.js";

// John and OP share a hex; Jane stands next to them. Everyone but `who` holds.
function fight({ john = {}, op = {}, opGun = false } = {}) {
  const board = createBoard({ cols: 8, rows: 5 });
  const J = makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 3 });
  Object.assign(J.skills, john);
  const O = makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 });
  Object.assign(O.skills, op);
  if (opGun) {
    O.items = [{ uid: "op-gun", kind: "Item", catalogId: "m2911", name: "M2911", weapon: "m2911", slot: "holster", amount: 1, mag: 7 }];
    O.worn = { "hip-left": "op-gun" };
  }
  const Ja = makeDuelFighter({ id: "jane", name: "Jane", team: "pc", rating: 3 });
  const combat = new Combat({ board, fighters: [J, O, Ja], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 1, row: 1 });
  combat.place("jane", { col: 2, row: 1 });
  combat.begin();
  if (opGun) combat.unit("op").hands = ["op-gun"];
  return { combat, john: combat.unit("john"), op: combat.unit("op"), jane: combat.unit("jane") };
}

function untilDecides(combat, who) {
  for (let t = 0; t < 300; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === who) return q;
    if (q?.type === "decision") {
      const u = combat.unit(q.unitId);
      if (u.detaining) combat.choose(q.unitId, { id: "keep-hold" });
      else if (u.detainedBy) combat.choose(q.unitId, { id: "break-free" });
      else combat.hold(q.unitId);
    } else if (q?.type === "resolution" && q.profile?.kind === "break-free") {
      // A held fighter's automatic Break Free try: it fails.
      contest(combat, 1, 4);
      continue;
    } else if (q?.type === "resolution") throw new Error(`a resolution got in the way: ${q.profile?.kind}`);
    combat.advance(0.05);
  }
  throw new Error(`${who} never got a turn`);
}
function untilResolution(combat) {
  for (let t = 0; t < 300 && combat.state.pending?.type !== "resolution"; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision") combat.hold(q.unitId);
    combat.advance(0.05);
  }
  return combat.state.pending;
}
const roll = (combat, value) => combat.submitRoll(combat.rollSpec().sides.map((s) => Math.min(s, value)));
// Play one contest: attacker's dice at a, defender's at d.
function contest(combat, a, d) {
  combat.chooseExertion(false);
  roll(combat, a);
  combat.chooseExertion(false);
  roll(combat, d);
}
function detain(combat) {
  untilDecides(combat, "john");
  assert.equal(combat.choose("john", { id: "detain", targetId: "op" }).ok, true);
  const p = untilResolution(combat);
  assert.equal(p.profile.kind, "detain");
  assert.equal(p.profile.stage, 1);
  assert.equal(p.profile.toHitAttr, "DEX", "1) DEX + Brawn");
  assert.equal(p.profile.defense.skill, "Dodge", "vs DEX + Dodge");
  contest(combat, 4, 1);
  assert.equal(combat.state.pending.profile.stage, 2, "then the strength contest");
  assert.equal(combat.state.pending.profile.toHitAttr, "STR", "2) STR + Brawn");
  assert.equal(combat.state.pending.profile.defense.skill, "Break Free", "vs STR + Break Free");
  contest(combat, 4, 1);
}

test("Wrestle: Detain at Break Free 2, Disarm at Thievery 2 when someone on your hex holds a weapon", () => {
  const plain = fight();
  untilDecides(plain.combat, "john");
  const wrestle = (c) => c.availableActions("john").filter((a) => a.group === "wrestle").map((a) => a.id);
  assert.deepEqual(wrestle(plain.combat), [], "nothing unlocked");
  plain.john.character.skills["Break Free"] = 2;
  plain.john.character.skills.Thievery = 2;
  assert.deepEqual(wrestle(plain.combat), ["detain"], "OP holds no weapon: no Disarm");
  const armed = fight({ john: { "Break Free": 2, Thievery: 2 }, opGun: true });
  untilDecides(armed.combat, "john");
  assert.deepEqual(wrestle(armed.combat), ["detain", "disarm"]);
  const t = armed.combat.previewTiming("john", "tackle");
  assert.equal(t.preparation.base + t.execution.base + t.recovery.base, 8, "same 2.5/2.5/3 phases as Tackle");
});

test("Disarm: only a critical takes the weapon, into your hands", () => {
  const miss = fight({ john: { Thievery: 2, Disarm: 0 }, opGun: true });
  untilDecides(miss.combat, "john");
  miss.combat.choose("john", { id: "disarm", targetId: "op" });
  const p = untilResolution(miss.combat);
  assert.equal(p.profile.kind, "disarm");
  assert.equal(p.profile.defense.attribute, "REA");
  assert.ok(p.profile.defense.bonus >= 2, "+ the higher of Composure or Break Free, +2");
  contest(miss.combat, 1, 4);
  assert.ok(miss.op.character.items.some((i) => i.uid === "op-gun"), "a miss leaves the gun");

  const hit = fight({ john: { Thievery: 2, Disarm: 30 }, opGun: true });
  untilDecides(hit.combat, "john");
  hit.combat.choose("john", { id: "disarm", targetId: "op" });
  untilResolution(hit.combat);
  contest(hit.combat, 4, 1);
  assert.ok(!hit.op.character.items.some((i) => i.uid === "op-gun"), "OP lost it");
  assert.ok(hit.john.character.items.some((i) => i.uid === "op-gun"), "John has it");
  assert.ok((hit.john.hands || []).includes("op-gun"), "in John's hands");
  assert.ok(!(hit.op.hands || []).includes("op-gun"));
});

test("Detain: two contests, then the held one can only Break Free and the holder Keep Holding or Release", () => {
  const { combat, john, op } = fight({ john: { "Break Free": 2, Brawn: 3 } });
  detain(combat);
  assert.equal(john.detaining, "op");
  assert.equal(op.detainedBy, "john");
  assert.deepEqual(combat.availableActions("op").map((a) => a.id), ["break-free"]);
  assert.deepEqual(combat.availableActions("john").map((a) => a.id), ["keep-hold", "release"]);
  // Facing (Jason): the holder faces the held one, who faces out.
  assert.ok(john.pos.x < op.pos.x, "holder behind (left), held in front (right)");
  assert.equal(john.facing, op.facing);
  assert.equal(Math.round(john.facing), 0, "both face right: John at OP, OP away from John");
  // Release at any time.
  assert.equal(combat.releaseDetain("john").ok, true);
  assert.equal(john.detaining, null);
  assert.equal(op.detainedBy, null);
});

test("Detain: a failed grab interrupts nothing and holds no one", () => {
  const { combat, john, op } = fight({ john: { "Break Free": 2 } });
  untilDecides(combat, "john");
  combat.choose("john", { id: "detain", targetId: "op" });
  untilResolution(combat);
  contest(combat, 1, 4);
  assert.ok(!john.detaining && !op.detainedBy);
});

test("Detain: Break Free rolls STR + Break Free vs the holder's STR + Brawn; winning ends the hold", () => {
  const { combat, john, op } = fight({ john: { "Break Free": 2, Brawn: 3 } });
  detain(combat);
  assert.equal(op.detainedBy, "john");
  // Now OP is much stronger at breaking free than John is at holding on.
  op.character.skills["Break Free"] = 30;
  john.character.skills.Brawn = 0;
  untilDecides(combat, "op");
  assert.equal(combat.choose("op", { id: "break-free" }).ok, true);
  const p = untilResolution(combat);
  assert.equal(p.profile.kind, "break-free");
  assert.equal(p.profile.toHitAttr, "STR");
  assert.equal(p.profile.skill, "Break Free");
  assert.equal(p.profile.defense.skill, "Brawn");
  contest(combat, 4, 1);
  assert.equal(op.detainedBy, null, "broke free");
  assert.equal(john.detaining, null);
});

test("Detain: someone else's attack can't be Dodged and splits 25% holder / 75% held", () => {
  const { combat, john, op } = fight({ john: { "Break Free": 2, Brawn: 3 } });
  detain(combat);
  const before = { john: john.character.hp.stability, op: op.character.hp.stability };
  if (combat.unit("jane").hold) combat.resumeHold("jane");
  untilDecides(combat, "jane");
  assert.equal(combat.choose("jane", { id: "punch", targetId: "op" }).ok, true);
  const p = untilResolution(combat);
  combat.chooseExertion(false);
  roll(combat, 4);
  assert.equal(p.defense.fixed, true, "no Dodge");
  for (let i = 0; i < 6 && combat.state.pending?.type === "resolution" && combat.state.pending.step !== "damage-roll"; i += 1) {
    const step = combat.state.pending.step;
    if (step === "damage-confirm") combat.confirmDamageRoll(0);
    else if (step === "showstopper") combat.answerShowstopper?.(1);
    else break;
  }
  if (combat.state.pending?.step === "damage-roll") roll(combat, 6);
  const lost = { john: before.john - john.character.hp.stability, op: before.op - op.character.hp.stability };
  assert.ok(lost.op > 0 && lost.john > 0, "both are hit");
  assert.ok(lost.op >= lost.john * 2, "the held one takes the bigger share");
  assert.equal(DETAIN_RULES.holderShare + DETAIN_RULES.heldShare, 1);
});
