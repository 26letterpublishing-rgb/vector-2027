import test from "node:test";
import assert from "node:assert/strict";
import { newNetwork, creditTick, creditKarmaLift, clampCredit, playerNetworkView, CREDIT_START } from "../public/js/engine/network.js";

const fixed = (v) => () => v; // random() always returns v (0.5 = no luck either way)

test("Credit Score starts at 720 and players can see it", () => {
  const n = newNetwork();
  assert.equal(n.creditScore, CREDIT_START);
  assert.equal(playerNetworkView(n).creditScore, 720);
  assert.equal(playerNetworkView(n).ratings, undefined, "the secret ratings still stay hidden");
});

test("Finance and Reputation drag it down; unspent Karma lifts it", () => {
  const plain = newNetwork();
  assert.equal(creditTick(plain, 0, fixed(0.5)), 0);
  const watched = newNetwork();
  watched.ratings.finance = 10; watched.ratings.reputation = 10;
  assert.equal(creditTick(watched, 0, fixed(0.5)), -50);
  assert.equal(watched.creditChange, -50);
  const saver = newNetwork();
  assert.equal(creditTick(saver, 31, fixed(0.5)), 30);
  assert.ok(creditKarmaLift(1) < creditKarmaLift(7) && creditKarmaLift(1000) === 30);
});

test("luck moves it both ways and it stays in 300-850", () => {
  const n = newNetwork();
  assert.ok(creditTick(n, 0, fixed(0.99)) > 0);
  assert.ok(creditTick(n, 0, fixed(0)) < 0);
  assert.equal(clampCredit(9999), 850);
  assert.equal(clampCredit(5), 300);
  const low = newNetwork();
  low.creditScore = 310; low.ratings.finance = 10; low.ratings.reputation = 10;
  creditTick(low, 0, fixed(0));
  assert.equal(low.creditScore, 300);
});
