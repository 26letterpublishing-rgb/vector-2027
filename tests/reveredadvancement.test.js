// Revered Advancement (Jason, 2026-12-24): 100 XP earned = 2 balls, 150 = 4, 200 = 8; 8 Reverence buy a Milestone.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCharacter } from "../public/js/engine/creation.js";
import { abilityInfo, abilitySection, lottery } from "../public/js/engine/abilities.js";
import { buy } from "../public/js/engine/advancement.js";
import { LobbyHost } from "../public/js/net/lobby.js";

const made = () => createCharacter({ id: "g", name: "G", race: "Human", className: "Chaos Engineer", skills: ["Athletics", "Brawn", "Firearms", "Dodge"] });
const balls = (c) => lottery(c).find((e) => e.id === "revered-advancement")?.balls;

test("its balls follow the XP they've earned, spent or not", () => {
  const c = made();
  for (const [xp, want] of [[0, undefined], [99, undefined], [100, 2], [149, 2], [150, 4], [199, 4], [200, 8], [5000, 8]]) {
    c.xp = xp; c.xpSpent = 0;
    assert.equal(balls(c), want, `${xp} unspent`);
    c.xp = xp % 10; c.xpSpent = xp - (xp % 10);
    assert.equal(balls(c), want, `${xp} mostly spent`);
  }
  c.xp = 100; c.xpSpent = 0;
  assert.equal(buy(c, { type: "skill", skill: "Athletics" }).ok, true);
  assert.equal(balls(c), 2, "spending XP doesn't take it away");
  c.abilities = [{ id: "revered-advancement" }];
  assert.equal(balls(c), undefined, "owned: out of the machine");
  assert.equal(abilitySection("revered-advancement"), "Milestones");
  assert.equal(abilityInfo("revered-advancement").text, "You may spend 8 Reverence to gain 1 Milestone.");
});

test("8 Reverence buy a Milestone; less, or without the Ability, nothing happens", () => {
  const c = made(), inbox = [];
  const host = { characters: { p: c }, bmRoom: { session: 1 }, milestones: 4, toInbox: (m) => inbox.push(m), save() {}, broadcast() {}, onChange() {}, send() {} };
  const go = () => LobbyHost.prototype.reveredAdvancement.call(host, "p", () => 0.5);
  c.reverence = 10; go();
  assert.equal(c.reverence, 10);
  c.abilities = [{ id: "revered-advancement" }];
  c.reverence = 7; go();
  assert.equal(c.reverence, 7);
  assert.equal(c.pendingMilestones, undefined);
  c.reverence = 10; go();
  assert.equal(c.reverence, 2);
  assert.equal(c.pendingMilestones.length, 1);
  assert.equal(c.pendingMilestones[0].xp, 4, "worth the party's Milestone");
  assert.equal(c.record.own, 1);
  assert.match(inbox[0].text, /spent 8 Reverence on a Milestone \(Revered Advancement\)/);
  go();
  assert.equal(c.pendingMilestones.length, 1, "a second tap can't pay");
  c.reverence = 8; go();
  assert.equal(c.pendingMilestones.length, 2, "again in the same session");
  assert.notEqual(c.pendingMilestones[0].n, c.pendingMilestones[1].n);
});
