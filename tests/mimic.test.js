// Hallucination #94, the Mimic: ui/mimic.js (the drawing itself runs on a pretend canvas).
import test from "node:test";
import assert from "node:assert/strict";
import { model, pose, draw, T } from "../public/js/ui/mimic.js";
import { ringSVG } from "../public/js/ui/rings.js";

const unit = (id, hp, more = {}) => ({ id, phase: "decision", atb: 40, character: { name: id, team: "pc", color: "#14b8a6", colorDark: "#0a3a35", hp: { stability: hp[0], core: hp[1] }, armorView: [], attributes: { HTH: { sides: 4, rating: 1 } }, ...more } });
const count = (m, up) => m.teeth.filter((k) => k.up === up).map((k) => k.type).join("");

test("the HP marks are its teeth, and lost ones are gaps", () => {
  assert.equal(count(model([unit("a", [10, 10])], 0), true), "S".repeat(10));
  assert.equal(count(model([unit("a", [10, 10])], 0), false), "C".repeat(10));
  const hurt = model([unit("a", [3, 4])], 0);
  assert.equal(count(hurt, true), "SSSCCCC"); assert.equal(count(hurt, false), "");
  const armor = [{ shape: "shell", broken: true }, { shape: "shell" }, { shape: "shield" }].map((p) => ({ broken: false, ...p }));
  assert.deepEqual(model([unit("a", [1, 1], { armorView: armor })], 0).teeth.map((k) => k.type), ["shell", "shield", "S", "C"]);
  assert.equal(model([{ ...unit("a", [0, 0]), defeated: true }], 0).teeth.length, 0);
});

test("its slices are where the puck's are", () => {
  const m = model([unit("a", [10, 10]), unit("b", [10, 10])], 30, { a: 1, b: 0.5 });
  assert.deepEqual(m.slices.map((s) => [Math.round(s.a), Math.round(s.b)]), [[-60, 180], [180, 300]]);
});

test("it starts and ends as the puck, bites in between, and turns exactly once", () => {
  for (const calm of [false, true]) {
    const a = pose(0, calm), z = pose(T.end, calm);
    for (const p of [a, z]) { assert.equal(p.open, 0); assert.ok(p.teeth < 0.001 && p.eyes < 0.001 && p.lunge < 0.001); }
    assert.equal(a.yaw, 0); assert.equal(z.yaw, 360);
    let yaw = 0, widest = 0;
    for (let t = 0; t <= T.end; t += 0.01) { const p = pose(t, calm); assert.ok(p.yaw >= yaw); yaw = p.yaw; widest = Math.max(widest, p.open); if (p.yaw >= 180) assert.ok(p.open === 0 && p.teeth < 0.01 && p.eyes < 0.01, "a plain puck by the time it has its back to you"); }
    assert.ok(widest > 38); assert.equal(pose(T.snap, calm).open, 0);
  }
});

test("every moment can be drawn, whatever the puck shows", () => {
  let nan = 0;
  const g = new Proxy({}, { get: (_, k) => (/Gradient$/.test(String(k)) ? (...a) => { if (a.some((v) => !Number.isFinite(v))) nan += 1; return { addColorStop() {} }; } : (...a) => { if (a.some((v) => typeof v === "number" && !Number.isFinite(v))) nan += 1; }), set: () => true });
  const sets = [[unit("a", [10, 10])], [unit("a", [0, 1]), { ...unit("b", [0, 0]), defeated: true }, unit("c", [10, 10], { team: "npc" })], Array.from({ length: 9 }, (_, i) => unit(String(i), [i, 10]))];
  for (const units of sets) { const m = model(units, 45); for (let t = 0; t < T.end; t += 0.05) draw(g, m, pose(t, false), { x: 40, y: 120 }); assert.ok(ringSVG(units, { rotation: 45 + 270 }).length > 500); }
  assert.equal(nan, 0);
});
