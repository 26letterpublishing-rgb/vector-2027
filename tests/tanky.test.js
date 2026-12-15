import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter } from "../public/js/engine/creation.js";
import { hpThreshold, coreThreshold } from "../public/js/engine/rules.js";
import { lottery } from "../public/js/engine/abilities.js";

const make = (race = "Human") => createCharacter({ id: "t", name: "T", race, className: "Signal Hunter", skills: ["Resilience", "Athletics", "Resist Death", "Firearms"], color: "#ec4899", sprite: "Commuter" });
const setHth = (c, dice) => { c.attributes.HTH.dice = dice; c.attributes.HTH.visible = true; };

test("Threshold is half the biggest Health die x HTH Rating (Jason, 2026-12-15)", () => {
  const c = make(); setHth(c, [6, 4, 4, 4]); // Rating 5
  assert.equal(hpThreshold(c), 15);
  setHth(c, [8, 8, 8, 8]); // Rating 12
  assert.equal(hpThreshold(c), 48);
});

test("Tanky adds half Resilience (rounded down) to the half die; Nordic does not double it", () => {
  const c = make(); setHth(c, [6, 4, 4, 4]); c.skills.Resilience = 5;
  assert.equal(hpThreshold(c), 15, "no Tanky, no bonus");
  c.abilities = [...(c.abilities || []), { id: "tanky" }];
  assert.equal(hpThreshold(c), (3 + 2) * 5);
  const n = make("Nordic Flaxen"); setHth(n, [6, 4, 4, 4]); n.skills.Resilience = 4; n.abilities = [...(n.abilities || []), { id: "tanky" }];
  assert.equal(hpThreshold(n), 15 * 2 + 2 * 5);
  const g = make("Grey"); setHth(g, [6, 4, 4, 4]); g.skills.Resilience = 4; g.abilities = [...(g.abilities || []), { id: "tanky" }];
  assert.equal(coreThreshold(g), Math.ceil((15 + 10) / 2), "Grey halves the whole Core Threshold");
});

test("Tanky is drawn from Resilience 2, with more balls for Resilience and WIL", () => {
  const ballsOf = (c) => lottery(c).find((e) => e.id === "tanky")?.balls || 0;
  const c = make(); c.skills.Resilience = 1;
  assert.equal(ballsOf(c), 0, "Resilience 1: not offered");
  c.skills.Resilience = 2;
  const two = ballsOf(c);
  assert.ok(two >= 4);
  c.skills.Resilience = 4;
  assert.ok(ballsOf(c) > two);
});
