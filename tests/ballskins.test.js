// Every Ability has its own Jidōhanbaiki ball (Jason, 2026-12-22).
import { test } from "node:test";
import assert from "node:assert/strict";
import { DESIGNS, EFFECTS, FAMILY, FX, PATTERNS } from "../public/js/ui/ballskins.js";
import { SKILL_ABILITIES, UNIVERSAL, abilityInfo } from "../public/js/engine/abilities.js";
import { GHOST_EYES, REAL_CLASS_ABILITIES } from "../public/js/engine/classabilities.js";

const kinds = [...Object.keys(UNIVERSAL), ...Object.keys(SKILL_ABILITIES), ...Object.values(REAL_CLASS_ABILITIES).flat().map((e) => e.id), ...GHOST_EYES.map((e) => e.id)];

test("every Ability has a ball, drawn with a pattern that exists", () => {
  for (const kind of kinds) assert.ok(PATTERNS[DESIGNS[FAMILY(kind)]?.[0]], kind);
  for (const [kind, list] of Object.entries(FX)) { assert.ok(DESIGNS[kind], kind); for (const f of list) assert.ok(EFFECTS[f], f); }
});

test("no two look the same, except I, II, III...", () => {
  const seen = new Map();
  for (const kind of new Set(kinds.map(FAMILY))) {
    const info = abilityInfo(UNIVERSAL[kind] ? `${kind}:STR` : kind), look = DESIGNS[kind].map((x) => (x === "@" ? `${info.pool}:${info.attr}` : x)).join();
    assert.equal(seen.get(look), undefined, `${kind} looks like ${seen.get(look)}`);
    seen.set(look, kind);
  }
});
