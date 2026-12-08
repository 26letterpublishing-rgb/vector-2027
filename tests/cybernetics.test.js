// Cybernetics (Jason, 2026-12-06): Black Market implants.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDuelFighter, hpThreshold, exertionMax, decisionFillSeconds, moveSpeed, corePenalty, computeDamage, damageMultipliers, damageAmp } from "../public/js/engine/rules.js";
import { armAmp, platingThreshold, cyberBlocked, installCyber, cyberOwned } from "../public/js/engine/cybernetics.js";
import { BM_ITEMS, bmItem, bmState, cleanBmRoom, placeBmOrder } from "../public/js/engine/blackmarket.js";
import { useItem } from "../public/js/engine/itemuse.js";
import { Combat } from "../public/js/engine/combat.js";
import { createBoard } from "../public/js/engine/hexgrid.js";

const pc = (extra = {}) => Object.assign(makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 4 }), extra);

test("eight Cybernetics are sold, Ghost Eyes among them, at Jason's prices", () => {
  const cyber = BM_ITEMS.filter((i) => i.kind === "cyber");
  assert.deepEqual(Object.fromEntries(cyber.map((i) => [i.id, i.price])), {
    "ghost-eye": 25, "cyber-arm": 60, "cyber-arm-2": 60, "subdermal-plating": 50, "reflex-wiring": 45, "hydraulic-legs": 50, "synthetic-lungs": 35, "pain-editor": 25, "targeting-eye": 40,
  });
  assert.equal(bmItem("ghost-eye").name, "Ghost Eyes");
});

test("arms: Amp 1 + 0.1 per Milestone, two arms 1 + 0.15; Amp scales the multipliers", () => {
  assert.equal(armAmp(pc({ milestonesSeen: 10 })), 1);
  assert.equal(armAmp(pc({ milestonesSeen: 10, cybernetics: { "cyber-arm": 1 } })), 2);
  assert.equal(armAmp(pc({ milestonesSeen: 10, cybernetics: { "cyber-arm": 2 } })), 2.5);
  const d = computeDamage({ raw: 10, strRating: 3, critical: false, targetPhase: null, amp: 2, ampName: "Cybernetic Arm" });
  assert.equal(d.applied, Math.floor(10 * d.str * 2 + 1e-9));
  // A ×1 Attribute (rating 1) is like any ×1: the Amp leaves it alone (Jason, 2026-12-08: one rule for every multiplier).
  assert.equal(computeDamage({ raw: 10, strRating: 1, critical: false, targetPhase: null, amp: 2 }).applied, 10);
  // Amp scales the Attribute multiplier (and any other ×1-and-up one): shown as what it becomes, plus one AMPLIFIED value.
  assert.ok(damageMultipliers(d, null).some((m) => m.key === "str" && m.amped === d.str * 2));
  assert.deepEqual(damageAmp(d), { value: 2, name: "Cybernetic Arm", before: Math.floor(10 * d.str + 1e-9) });
});

test("Plating, Reflex Wiring, Hydraulic Legs, Synthetic Lungs and the Pain Editor", () => {
  const base = pc({ milestonesSeen: 5 });
  const plated = pc({ milestonesSeen: 5, cybernetics: { "subdermal-plating": 1 } });
  assert.equal(platingThreshold(plated), 2);
  assert.equal(hpThreshold(plated), hpThreshold(base) + 2);
  assert.equal(platingThreshold(pc({ milestonesSeen: 1, cybernetics: { "subdermal-plating": 1 } })), 0);
  assert.equal(decisionFillSeconds(pc({ cybernetics: { "reflex-wiring": 1 } })), decisionFillSeconds(base) / 2);
  assert.equal(moveSpeed(pc({ cybernetics: { "hydraulic-legs": 1 } })), moveSpeed(base) * 2);
  assert.equal(exertionMax(pc({ cybernetics: { "synthetic-lungs": 1 } })), exertionMax(base) + 2);
  const hurt = pc({ cybernetics: { "pain-editor": 1 } });
  hurt.hp.core = 2;
  const hurtBase = pc();
  hurtBase.hp.core = 2;
  assert.ok(corePenalty(hurtBase) > 0);
  assert.equal(corePenalty(hurt), 0);
});

test("buy once (arms twice); Ghost Eyes and the Targeting Eye rule each other out; ordered ones count", () => {
  const c = pc();
  assert.equal(cyberBlocked(c, "cyber-arm"), "");
  assert.match(cyberBlocked(c, "cyber-arm-2"), /installed first/);
  installCyber(c, "cyber-arm");
  // One arm at a time: the first listing goes, the second arm shows instead.
  assert.match(cyberBlocked(c, "cyber-arm"), /already have one/);
  assert.equal(cyberBlocked(c, "cyber-arm-2"), "");
  c.bmOrders = [{ itemId: "cyber-arm-2", status: "placed" }];
  assert.equal(cyberOwned(c, "cyber-arm"), 2);
  assert.match(cyberBlocked(c, "cyber-arm-2"), /only have 2/);
  c.bmOrders = [];
  assert.equal(installCyber(c, "cyber-arm-2").ok, true);
  assert.equal(c.cybernetics["cyber-arm"], 2);
  assert.equal(installCyber(c, "cyber-arm-2").ok, false);
  c.items = [{ name: "Ghost Eyes", blackMarket: "ghost-eye", amount: 1 }];
  assert.match(cyberBlocked(c, "ghost-eye"), /already have one/);
  assert.match(cyberBlocked(c, "targeting-eye"), /Not compatible with Ghost Eyes/);
});

test("a blocked Cybernetic isn't listed and can't be ordered", () => {
  const room = cleanBmRoom(null);
  const c = pc({ yomi: 999, cybernetics: { "targeting-eye": 1 } });
  c.bm = { showing: [{ id: "ghost-eye", dealer: room.online[0], chance: 1 }] };
  const s = bmState(c, room, 0);
  assert.ok(!s.showing.some((l) => l.id === "ghost-eye" || l.id === "targeting-eye"));
  s.showing.push({ id: "ghost-eye", dealer: room.online[0], chance: 1 });
  const r = placeBmOrder(c, room, "ghost-eye", 0);
  assert.equal(r.ok, false);
});

test("installing: Use puts it in for good; a fake does nothing; Lungs top up Exertion", () => {
  const c = pc({ items: [{ name: "Synthetic Lungs", blackMarket: "synthetic-lungs", amount: 1 }, { name: "Pain Editor", blackMarket: "pain-editor", amount: 1, fake: true }] });
  const before = c.exertion.max;
  const r = useItem({ party: { a: c }, userId: "a", index: 0 });
  assert.equal(r.ok, true);
  assert.equal(c.cybernetics["synthetic-lungs"], 1);
  assert.equal(c.exertion.max, before + 2);
  assert.equal(c.exertion.current, before + 2);
  const f = useItem({ party: { a: c }, userId: "a", index: 0 });
  assert.equal(f.counterfeit, true);
  assert.ok(!c.cybernetics["pain-editor"]);
  // Not in a fight.
  c.items.push({ name: "Reflex Wiring", blackMarket: "reflex-wiring", amount: 1 });
  assert.equal(useItem({ party: { a: c }, userId: "a", index: 0, fight: { time: 0 } }).ok, false);
});

test("in a fight: arm Amp on a Punch, not on a gun; the Targeting Eye adds +1 per earlier shot, up to +8", () => {
  const john = pc({ id: "john", name: "John", milestonesSeen: 10, cybernetics: { "cyber-arm": 1, "targeting-eye": 1 } });
  const jane = makeDuelFighter({ id: "jane", name: "Jane", team: "npc", rating: 4 });
  const combat = new Combat({ board: createBoard({ cols: 8, rows: 4 }), fighters: [john, jane], rng: () => 0.25 });
  const unit = combat.unit("john");
  assert.equal(combat.armAmpFor(unit.character, { damageAttr: "STR", kind: "punch" }).amp, 2);
  assert.deepEqual(combat.armAmpFor(unit.character, { damageAttr: "PER", kind: "gun" }), {});
  const p = { attackerId: "john", targetId: "jane", profile: { kind: "gun", damageAttr: "PER" } };
  assert.equal(combat.eyeBonus(p), 0);
  unit.eyeShots = { jane: 3 };
  assert.equal(combat.eyeBonus(p), 3);
  unit.eyeShots = { jane: 20 };
  assert.equal(combat.eyeBonus(p), 8);
  assert.equal(combat.eyeBonus({ ...p, profile: { kind: "punch", damageAttr: "STR" } }), 0);
});
