// Every Ability has its own Jidōhanbaiki ball (Jason, 2026-12-22).
import { test } from "node:test";
import assert from "node:assert/strict";
import { DESIGNS, FAMILY, PATTERNS } from "../public/js/ui/ballskins.js";
import { RARE, ballSize } from "../public/js/ui/ballfx.js";
import { SKILL_ABILITIES, UNIVERSAL, abilityInfo } from "../public/js/engine/abilities.js";
import { GHOST_EYES, REAL_CLASS_ABILITIES } from "../public/js/engine/classabilities.js";

const kinds = [...Object.keys(UNIVERSAL), ...Object.keys(SKILL_ABILITIES), ...Object.values(REAL_CLASS_ABILITIES).flat().map((e) => e.id), ...GHOST_EYES.map((e) => e.id)];

test("every Ability has a ball, drawn with a pattern that exists", () => {
  for (const kind of kinds) assert.ok(PATTERNS[DESIGNS[FAMILY(kind)]?.[0]], kind);
});

test("every rare ball has its own skin, and what flies off it is always a number", () => {
  assert.equal(new Set(Object.values(RARE).map((r) => r.skin)).size, Object.keys(RARE).length);
  for (const [kind, rare] of Object.entries(RARE)) {
    assert.ok(DESIGNS[kind], kind);
    let count = 0;
    for (let t = 0; t < 12; t += 0.13) rare.off((shape, ...rest) => { count += 1; for (const v of rest.flat()) assert.ok(Number.isFinite(v), `${kind} at ${t}`); }, t, [1, 0.5, 0.2]);
    assert.ok(count > 0, kind);
  }
  assert.equal(ballSize("vector"), 1);
});

test("no two look the same, except I, II, III...", () => {
  const seen = new Map();
  for (const kind of new Set(kinds.map(FAMILY))) {
    const info = abilityInfo(UNIVERSAL[kind] ? `${kind}:STR` : kind), look = DESIGNS[kind].map((x) => (x === "@" ? `${info.pool}:${info.attr}` : x)).join();
    assert.equal(seen.get(look), undefined, `${kind} looks like ${seen.get(look)}`);
    seen.set(look, kind);
  }
});
