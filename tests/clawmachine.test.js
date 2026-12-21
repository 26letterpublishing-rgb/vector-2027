import test from "node:test";
import assert from "node:assert/strict";
import { CLAW, clawGrip, clawHolds, clawBalls } from "../public/js/engine/clawmachine.js";

test("the claw: 3 tries, 25%, up or down 5 or 10 points by aim; 10 less on the first try, 10 more on the second, 35 more on the last", () => {
  assert.equal(CLAW.tries, 3);
  const at = (n) => [0, 0.4, 0.7, 1, 3].map((d) => clawGrip(d, n).chance);
  assert.deepEqual(at(1), [0.25, 0.2, 0.15, 0.1, 0.05]);
  assert.deepEqual(at(2), [0.45, 0.4, 0.35, 0.3, 0.25]);
  assert.deepEqual(at(3), [0.7, 0.65, 0.6, 0.55, 0.5]);
  assert.equal(clawHolds(0.7, 1, false, () => 0.149), true);
  assert.equal(clawHolds(0.7, 1, false, () => 0.15), false);
  assert.equal(clawHolds(3, 1, true, () => 0), false);
  assert.deepEqual([1, 2, 3].map((n) => clawGrip(0.7, n, true).chance), [0.1, 0.3, 0.55]); // time ran out: 5 less
  assert.equal(clawGrip(3, 1, true).chance, 0);
});
test("the claw machine holds every Ability of the pool", () => {
  assert.deepEqual(clawBalls([{ id: "a", balls: 2 }, { id: "b", balls: 1 }]), ["a", "a", "b"]);
  const big = clawBalls([{ id: "a", balls: 200 }, { id: "b", balls: 1 }]);
  assert.ok(big.length <= 66 && big.includes("b"));
});

test("the claw's ball is a real Ability: from their pool only, the GM's computer gives it, only to a Ghostwalker", async () => {
  globalThis.addEventListener ||= () => {};
  const store = new Map();
  globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.sessionStorage ||= globalThis.localStorage;
  const realInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const { lottery, ownsAbility, abilityInfo } = await import("../public/js/engine/abilities.js");
  const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
  const h = new LobbyHost({});
  h.code = "RCLAWS"; h.send = () => Promise.resolve();
  h.players = [{ id: "p1", name: "Jo", online: true }, { id: "p2", name: "Al", online: true }];
  const mk = (name) => createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] });
  const gw = mk("Gw"), al = mk("Al"); gw.cybernetics = { ...(gw.cybernetics || {}), "ghost-eye": 1 };
  h.characters = { p1: gw, p2: al };
  const [a, b, c, d] = lottery(gw).map((e) => e.id);
  gw.pendingMilestones = [{ n: 1, options: [a, b, c] }];
  h.fromPlayer("p2", { type: "claw-prize", id: a });
  assert.equal(ownsAbility(al, a), false);
  h.fromPlayer("p1", { type: "claw-prize", id: "not-a-real-one" });
  assert.equal((gw.abilities || []).length, 0);
  h.fromPlayer("p1", { type: "claw-prize", id: a });
  h.fromPlayer("p1", { type: "claw-prize", id: a }); // sent twice: once
  assert.equal(gw.abilities.filter((x) => x.id === a).length, 1);
  assert.ok(!gw.pendingMilestones[0].options.includes(a) && gw.pendingMilestones[0].options.length === 3); // the offer of it was swapped
  assert.ok(!lottery(gw).some((e) => e.id === a) && d);
  assert.ok(h.playerView(gw).abilities.some((x) => x.id === a));
  assert.ok(h.inbox.some((e) => e.kind === "hallucination" && e.text.includes(abilityInfo(a).name)));
});
