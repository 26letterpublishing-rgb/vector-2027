// NPCs with a Rating of 7 or higher Stagger with critical Firearms hits; one attack never stops someone twice (Jason, 2026-12-24).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../public/js/engine/combat.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";
import { createBoard } from "../public/js/engine/hexgrid.js";
import { buildNpc } from "../public/js/engine/npcs.js";
import { applyNpcGear } from "../public/js/engine/npcgear.js";

// `shots` attacks by one shooter: every To-Hit roll is the best and every Dodge the worst, so every hit is a critical.
function shoot({ rating = 7, weapon = "my-first-glock", from = "cm", auto = false, shots = 1, pc = false, poise = 0, far = 3 }) {
  const gun = { weapon: { from, id: weapon } };
  const S = pc ? makeDuelFighter({ id: "s", name: "S", team: "pc", rating }) : buildNpc({ id: "t", name: "S", color: "#64748b", rating, skill: 2, ...gun }, "s", "S");
  if (pc) applyNpcGear(S, gun);
  const T = makeDuelFighter({ id: "t", name: "T", team: pc ? "npc" : "pc", rating: 1 });
  T.fixedThreshold = 100000; // stays up
  if (poise) { T.abilities = [{ id: "poise", name: "Poise", milestone: 1 }]; T.skills.Composure = poise * 2; }
  const cb = new Combat({ board: createBoard({ cols: 10, rows: 5 }), fighters: [S, T], rng: () => 0.5 });
  cb.place("s", { col: 1, row: 2 }); cb.place("t", { col: 1 + far, row: 2 });
  let staggers = 0, longest = 0, crits = 0, fired = 0, offers = 0;
  cb.on((e) => { if (e.type === "stagger" && e.unitId === "t") { staggers += 1; longest = Math.max(longest, cb.unit("t").staggerUntil - cb.state.time); } });
  cb.begin();
  for (let i = 0; i < 20000; i += 1) {
    const p = cb.state.pending;
    if (p?.type === "decision" && p.unitId === "s") {
      if (fired === shots) break;
      const r = cb.choose("s", { id: "fire", targetId: "t", auto, aims: 0 });
      assert.ok(r.ok, r.error);
      fired += 1;
    } else if (p?.type === "decision") cb.hold(p.unitId);
    else if (p?.type === "resolution") {
      if (p.step === "poise-dodge") cb.answerPoise({ spend: false });
      else if (p.step === "poise-hit") { offers += 1; cb.answerPoise({ ignore: [...p.poiseOffer] }); }
      else if (p.step.endsWith("-exertion")) cb.chooseExertion(0);
      else if (p.step === "damage-confirm") { if (p.outcome.critical) crits += 1; cb.confirmDamageRoll(); }
      else cb.submitRoll(cb.rollSpec().sides.map((n) => (p.step.startsWith("defense") ? 1 : n)));
    } else cb.advance(0.05);
  }
  assert.equal(fired, shots);
  return { staggers, longest, crits, offers };
}

test("Rating 7+: a critical Firearms hit Staggers for 2 s; Rating 6 and players don't", () => {
  const seven = shoot({});
  assert.equal(seven.crits, 1);
  assert.equal(seven.staggers, 1);
  assert.ok(Math.abs(seven.longest - 2) < 1e-6);
  const six = shoot({ rating: 6 });
  assert.deepEqual([six.crits, six.staggers], [1, 0]);
  const player = shoot({ rating: 10, pc: true });
  assert.deepEqual([player.crits, player.staggers], [1, 0]);
});

test("Full Auto: several critical bursts, one 2 s Stagger; the next attack can Stagger again", () => {
  const one = shoot({ weapon: "tempest-smg", auto: true });
  assert.ok(one.crits > 1, `${one.crits} critical bursts`);
  assert.equal(one.staggers, 1);
  assert.ok(one.longest <= 2 + 1e-6);
  assert.equal(shoot({ shots: 2 }).staggers, 2);
});

test("1 Poise covers the whole Full Auto attack", () => {
  const r = shoot({ weapon: "tempest-smg", auto: true, poise: 2 });
  assert.ok(r.crits > 1);
  assert.deepEqual([r.offers, r.staggers], [1, 0]);
});

test("the Sonic Shotgun's own Stagger isn't doubled by a critical", async () => {
  const { NPC_BM_WEAPONS } = await import("../public/js/engine/npcgear.js");
  const id = NPC_BM_WEAPONS.find((w) => /Sonic Shotgun/.test(w.name)).id;
  const r = shoot({ weapon: id, from: "bm", far: 1 });
  assert.equal(r.crits, 1);
  assert.equal(r.staggers, 1);
  assert.ok(r.longest <= 2 + 1e-6);
});
