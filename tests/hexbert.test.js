// Hallucination #93, H*xbert (Jason, 2026-12-28): the arcade game that plays itself on the map.
import test from "node:test";
import assert from "node:assert/strict";
import { makeGame } from "../public/js/ui/hexbert.js";

const seeded = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const until = (g, fn, max = 200) => { while (!fn() && g.t < max) g.step(1 / 60); return g.t < max; };

test("it always finishes by itself, all 28 lit, and he dies exactly once (3 lives to 2)", () => {
  for (let n = 1; n <= 80; n++) {
    let deaths = 0, before = 3;
    const g = makeGame({ rnd: seeded(n), sfx: () => {} });
    while (!g.over && g.t < 200) { g.step(1 / 60); if (g.lives !== before) { deaths += 1; before = g.lives; } }
    assert.ok(g.over, `game ${n}`); assert.equal(g.count(), 28); assert.equal(deaths, 1); assert.equal(g.lives, 2);
  }
});
test("a player who taps everything still sees him lose a life, and ends it sooner", () => {
  const g = makeGame({ rnd: seeded(3) }), r = seeded(9);
  until(g, () => g.phase === "play");
  while (!g.over && g.t < 200) { g.step(1 / 60); if (r() < 0.2) g.tap(20 + r() * 350, 380 + r() * 200); }
  assert.ok(g.over && g.lives === 2 && g.helped > 0 && g.t < 45);
});
test("taps: a hex lights, an enemy is squished, he only swears", () => {
  const g = makeGame({ rnd: seeded(5) });
  until(g, () => g.phase === "play" && g.foes.some((f) => f.state === "go"));
  const hex = g.at(6, 6); assert.equal(g.lit[6][6], false); assert.equal(g.tap(hex.x, hex.y), "hex"); assert.equal(g.lit[6][6], true); assert.equal(g.helped, 1);
  const foe = g.foes.find((f) => f.state === "go"), p = g.pos(foe);
  assert.equal(g.tap(p.x, p.y - 11), "foe"); assert.ok(foe.dead); assert.equal(g.squished, 1);
  until(g, () => g.hero.state === "go");
  const h = g.pos(g.hero), lives = g.lives; assert.equal(g.tap(h.x, h.y - 14), "hero"); assert.ok(g.hero.say > 0); assert.equal(g.lives, lives); assert.equal(g.hero.state, "go");
});
test("the flat board at the start is the real map: hexes 48 by 55.4 in its own units", () => {
  const g = makeGame({}), a = g.at(0, 0), b = g.at(1, 1), px = 390 / 408;
  assert.ok(Math.abs(b.x - a.x - 48 * px) < 0.1); assert.ok(Math.abs(b.y - a.y - 27.7 * px) < 0.1);
});
