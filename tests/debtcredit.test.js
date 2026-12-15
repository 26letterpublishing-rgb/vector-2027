import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter } from "../public/js/engine/creation.js";
import { applyStart } from "../public/js/engine/roomsetup.js";
import { CREDIT_START } from "../public/js/engine/network.js";

const make = () => createCharacter({ id: "d", name: "D", race: "Human", className: "Signal Hunter", skills: ["Resilience", "Athletics", "Resist Death", "Firearms"], color: "#ec4899", sprite: "Commuter" });

test("Debt Jail campaigns start every PC at the 300 Credit Score floor (Jason, 2026-12-15)", () => {
  assert.equal(applyStart(make(), { meetup: "debt" }).network.creditScore, 300);
  assert.equal(applyStart(make(), { meetup: "agency" }).network.creditScore, CREDIT_START);
});
