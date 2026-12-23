// Bug hunt, round nine (2026-12-23): players mashing, pinching and dragging everything.
import test from "node:test";
import assert from "node:assert/strict";
import { doubleTap } from "../public/js/ui/doubletap.js";

test("a second tap right after the first is a slip; another button, or a later tap, counts", () => {
  assert.equal(doubleTap("give", { now: 1000 }), false);
  assert.equal(doubleTap("give", { now: 1200 }), true);
  assert.equal(doubleTap("message", { now: 1200 }), false);
  assert.equal(doubleTap("give", { now: 1700 }), false, "700 ms after the first");
});

// A page just big enough for openModal: elements with capture listeners.
function fakePage() {
  const make = () => {
    const caps = [];
    const el = {
      isConnected: false, className: "", innerHTML: "", classes: new Set(),
      classList: { add: (c) => el.classes.add(c) },
      addEventListener: (type, fn, capture) => { if (capture) caps.push([type, fn]); },
      remove() { el.isConnected = false; },
      // An event through the layer's guard; true if it got past.
      send(type, extra = {}) {
        let stopped = false;
        const e = { type, isTrusted: true, preventDefault() {}, stopImmediatePropagation() { stopped = true; }, ...extra };
        for (const [t, fn] of caps) if (t === type && !stopped) fn(e);
        return !stopped;
      },
    };
    return el;
  };
  return { createElement: make, body: { appendChild(el) { el.isConnected = true; } }, addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [] };
}

test("a popup answers once: nothing in its first moment, nothing while it closes, and it closes once", async () => {
  const { openModal } = await import("../public/js/ui/playerui.js");
  const before = globalThis.document;
  globalThis.document = fakePage();
  try {
    let closed = 0;
    const { layer, close } = openModal("", { onClose: () => { closed += 1; } });
    assert.equal(layer.send("click"), false, "a double tap on the window before must not answer this one");
    await new Promise((r) => setTimeout(r, 340));
    assert.equal(layer.send("keydown", { key: "Enter", repeat: true }), false, "a held Enter doesn't answer it");
    assert.equal(layer.send("click"), true);
    close(); close(); close();
    assert.equal(layer.send("click"), false, "No, then Yes while it fades");
    assert.equal(layer.send("submit"), false);
    await new Promise((r) => setTimeout(r, 260));
    assert.equal(closed, 1);
  } finally { globalThis.document = before; }
});

test("the magnifier leaves screens that need two fingers alone", async () => {
  const { readFileSync } = await import("node:fs");
  const read = (f) => readFileSync(new URL(`../public/js/ui/${f}.js`, import.meta.url), "utf8");
  const list = read("magnifier").match(/TWO_FINGERS = "([^"]+)"/)[1];
  for (const [file, layer] of [["whiteboard", "wb-view"], ["escape", "en-layer"], ["maze096", "h9-maze"], ["clawmachine", "claw-layer"]]) {
    assert.ok(list.includes(`.${layer}`), layer);
    assert.ok(read(file).includes(layer), `${file} still uses that name`);
  }
});
