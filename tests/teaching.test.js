// Mentor (Teaching 4+, 1 ball; Jason, 2026-12-11; engine/teaching.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { teachAtMilestone, teachable } from "../public/js/engine/teaching.js";
import { lottery } from "../public/js/engine/abilities.js";

const pc = (name, skills, abilities = []) => ({ name, skills: { ...skills }, abilities, attributes: {} });

test("Mentor joins the draw at Teaching 4, 1 ball", () => {
  const ball = (lv) => Object.fromEntries(lottery({ skills: { Teaching: lv }, attributes: {}, abilities: [] }).map((e) => [e.id, e.balls]));
  assert.equal(ball(3).mentor, undefined);
  assert.equal(ball(4).mentor, 1);
});

test("a random PC gets +1 in a Skill the teacher has higher", () => {
  const ann = pc("Ann", { Teaching: 4, Melee: 3, Stealth: 1 }, [{ id: "mentor" }]);
  const bo = pc("Bo", { Melee: 1, Stealth: 2 });
  const cy = pc("Cy", { Melee: 5, Stealth: 5, Teaching: 5 });
  const out = teachAtMilestone({ a: ann, b: bo, c: cy }, 3, () => 0);
  // Cy has every Skill as high as Ann or higher, so Bo is the only one Ann can teach.
  assert.deepEqual(out, [{ teacher: "a", student: "b", skill: teachable(ann, { skills: { Melee: 1, Stealth: 2 } })[0] }]);
  assert.ok(["Melee", "Teaching"].includes(out[0].skill));
  assert.deepEqual(bo.taught, [{ n: 3, skill: out[0].skill, by: "Ann" }]);
  assert.deepEqual(ann.teaching, [{ n: 3, skill: out[0].skill, to: "Bo" }]);
  assert.equal(bo.skills[out[0].skill], out[0].skill === "Melee" ? 2 : 1);
});

test("nobody to teach, the dead and no Mentor: nothing happens", () => {
  const ann = pc("Ann", { Teaching: 4 }, [{ id: "mentor" }]);
  const dead = { ...pc("Dee", {}), deceased: true };
  assert.deepEqual(teachAtMilestone({ a: ann, d: dead }, 1, () => 0), []);
  assert.deepEqual(teachAtMilestone({ a: pc("Ann", { Teaching: 4 }), b: pc("Bo", {}) }, 1, () => 0), []);
});
