import test from "node:test";
import assert from "node:assert/strict";
import { RENAMED } from "../public/js/ui/renamed.js";
import { attributeKeys, ATTRIBUTE_NAMES } from "../public/js/engine/config.js";

test("renamed Attributes: a different whole word for each of the nine", () => {
  const keys = attributeKeys({ attributes: { NUL: {} } });
  assert.deepEqual(Object.keys(RENAMED).sort(), [...keys].sort());
  assert.equal(new Set(Object.values(RENAMED)).size, 9);
  for (const k of keys) { assert.ok(RENAMED[k].length > 3); assert.ok(!Object.values(ATTRIBUTE_NAMES).includes(RENAMED[k])); }
});
