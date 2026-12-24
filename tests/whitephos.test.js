// White Phosphorus (Black Courier; Jason, 2026-12-24): fire weapons bought from now on have no Fire Intensity cap.
import { test } from "node:test";
import assert from "node:assert/strict";
import { addFire, fireAfter, canBurn, WHITE_PHOS } from "../public/js/engine/whitephos.js";
import { placeOrder, deliverDue, repairItem } from "../public/js/engine/shop.js";
import { receiveBmOrder } from "../public/js/engine/blackmarket.js";
import { WEAPONS, FIRE_RULES } from "../public/js/engine/config.js";
import { BLACK_COURIER } from "../public/js/engine/classabilities.js";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { applyNpcGear } from "../public/js/engine/npcgear.js";

const own = [{ id: WHITE_PHOS }];

test("White Phosphorus: Aftermarket, Black Market Arsenal, Ordnance 5 and 10 other Black Courier Abilities", () => {
  const e = BLACK_COURIER.find((x) => x.id === WHITE_PHOS);
  assert.deepEqual([e.needs, e.skills, e.ownClass], [["bc:aftermarket", "bc:black-market-arsenal"], { Ordnance: 5 }, 10]);
});

test("fire adds up past 5 only from a White Phosphorus weapon; a normal one never lowers a bigger fire", () => {
  assert.deepEqual([addFire(3, 4, false), addFire(3, 4, true), addFire(26, 3, false), addFire(26, 3, true), addFire(0, 9, false)], [5, 7, 26, 29, 5]);
});

test("above 5 a fire halves after each burn, then drops by 1 (3 if prone)", () => {
  const run = [26];
  while (run.at(-1) > 0) run.push(fireAfter(run.at(-1), false));
  assert.deepEqual(run, [26, 13, 6, 3, 2, 1, 0]);
  assert.deepEqual([fireAfter(5, false), fireAfter(5, true), fireAfter(12, true)], [4, 2, 6]);
});

test("which weapons: fire weapons, lasers and the Hydra, not grenades or plain guns", () => {
  const fire = Object.keys(WEAPONS).filter((id) => canBurn(WEAPONS[id], WEAPONS));
  assert.ok(fire.includes("hydra-pattern-rifle"), String(fire));
  assert.ok(!fire.includes("combat-rifle") && !fire.includes("incendiary"));
  assert.ok(fire.length >= 6);
});

test("Cart Mart: only weapons its owner buys afterwards, kept through a repair", () => {
  const id = Object.keys(WEAPONS).find((k) => WEAPONS[k].fire && WEAPONS[k].tankBurst);
  const c = { karma: 1e6, items: [], orders: [], abilities: [] };
  const buy = () => { const r = placeOrder(c, [{ id, qty: 1 }], 0, undefined, { fixedDeliveryMs: 0 }); assert.ok(r.ok, r.error); deliverDue(c, 1); };
  buy(); c.abilities = own; buy();
  assert.deepEqual(c.items.filter((i) => i.weapon === id).map((i) => Boolean(i.whitePhos)), [false, true]);
  const it = c.items.find((i) => i.whitePhos); it.broken = true;
  const r = repairItem(c, it.uid, 0, { fixedDeliveryMs: 0 });
  assert.ok(r.ok, r.error); deliverDue(c, 1);
  assert.ok(c.items.at(-1).whitePhos);
});

test("Black Market: marked on pickup; a fake isn't", () => {
  const c = { items: [], bmOrders: [] };
  for (const outcome of ["clean", "fake"]) { const o = { id: outcome, itemId: "hydra-pattern-rifle", name: "Hydra", status: "told", outcome, wp: true }; c.bmOrders.push(o); receiveBmOrder(c, o, () => 0.5); }
  assert.deepEqual(c.items.map((i) => Boolean(i.whitePhos)), [true, false]);
});

function burn(whitePhos) {
  const A = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 12 }), T = makeDuelFighter({ id: "t", name: "T", team: "npc", rating: 1 });
  T.fixedThreshold = 100000;
  applyNpcGear(A, { weapon: { from: "cm", id: "pyroclastic-katana" } });
  if (whitePhos) A.items.find((i) => i.weapon === "pyroclastic-katana").whitePhos = true;
  const cb = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: [A, T], rng: () => 0.5 });
  cb.place("a", { col: 1, row: 2 }); cb.place("t", { col: 2, row: 2 });
  cb.begin();
  const g = cb.guns(cb.unit("a"))[0]; if (g && !g.drawn) cb.draw?.("a", g.uid);
  let swung = false;
  for (let i = 0; i < 20000 && !cb.unit("t").fire; i += 1) {
    const p = cb.state.pending;
    if (p?.type === "decision" && p.unitId === "a" && !swung) { let r = cb.choose("a", { id: "slash", targetId: "t", gunUid: g.uid }); if (!r.ok) r = cb.choose("a", { id: "draw", gunUid: g.uid }); else swung = true; assert.ok(r.ok, r.error); }
    else if (p?.type === "decision") cb.hold(p.unitId);
    else if (p?.type === "resolution") {
      if (p.step.startsWith("poise")) cb.answerPoise({ spend: false, ignore: [] });
      else if (p.step.endsWith("-exertion")) cb.chooseExertion(0);
      else if (p.step === "damage-confirm") cb.confirmDamageRoll();
      else cb.submitRoll(cb.rollSpec().sides.map((n) => (p.step.startsWith("defense") ? 1 : n)));
    } else cb.advance(0.05);
  }
  return cb;
}
test("in a fight: a Pyroclastic Katana burns past 5 with it, stops at 5 without", () => {
  assert.equal(burn(false).unit("t").fire.intensity, FIRE_RULES.max);
  const cb = burn(true), big = cb.unit("t").fire.intensity;
  assert.ok(big > 5, String(big));
  cb.unit("t").fire.nextAt = 0; cb.tickFire();
  assert.equal(cb.unit("t").fire.intensity, Math.floor(big / 2));
});
