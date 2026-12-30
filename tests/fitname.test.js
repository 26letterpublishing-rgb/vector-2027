import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fitName } from "../public/js/ui/fitname.js";
const six = (w) => w.length * 6;
test("a word that fits keeps the usual size; a long one shrinks until it fits on one line", () => {
  assert.equal(fitName("Fire Gun", six), "");
  assert.equal(fitName("", six), "");
  const size = Number(/font-size:([\d.]+)px/.exec(fitName("Nullification", six))[1]);
  assert.ok(size < 10.5 && (13 * 6 * size) / 10.5 <= 54);
});
test("the Network's status lines never split a word that would fit on a line", () => {
  const rule = /^\.term-status \{.*$/m.exec(readFileSync(new URL("../public/css/terminal.css", import.meta.url), "utf8"))[0];
  assert.doesNotMatch(rule, /break-all|anywhere/);
});
