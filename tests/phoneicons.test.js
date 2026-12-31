// The stream overlay's phone icons (Jason, 2026-12-30): what they may name, and who is told.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { phoneScreen, cleanScreen, PHONE_SCREENS } from "../public/js/engine/phonescreen.js";
import { phoneIcon } from "../public/js/ui/phoneicons.js";
import { cleanStreamShow } from "../public/js/engine/streamlayout.js";

const app = ["app", "app", "app"], sheet = ["sheet", "sheet", "sheet"];
test("off until the GM turns it on", () => assert.equal(cleanStreamShow(null).phones, false));

test("the screens that are named", () => {
  assert.equal(phoneScreen({ zones: app, fight: true }), "map");
  assert.equal(phoneScreen({ zones: app }), "phone", "the home page between fights");
  for (const [tab, want] of [["attributes", "sheet"], ["vitals", "sheet"], ["actions", "sheet"], ["equipment", "gear"], ["network", "net"], ["animations", "phone"]])
    assert.equal(phoneScreen({ zones: sheet, tab, fight: true }), want);
  assert.equal(phoneScreen({ zones: ["shop", "shop", "shop"], tab: "equipment" }), "gear");
  assert.equal(phoneScreen({ zones: ["app", "dice", "dice"], fight: true }), "dice");
  assert.equal(phoneScreen({ hidden: true, zones: app, fight: true }), "off");
});

test("anything not known, and every private roll, is a plain phone", () => {
  assert.equal(phoneScreen({ zones: ["app", "?", "app"], fight: true }), "phone");
  assert.equal(phoneScreen({ zones: ["?", "?", "?"], tab: "equipment" }), "phone", "the Black Market over the Equipment tab");
  assert.equal(phoneScreen({ zones: ["dice", "?", "dice"], fight: true }), "phone");
  assert.equal(phoneScreen({ zones: [] }), "phone");
  const roll = (check) => phoneScreen({ zones: ["dice", "dice", "dice"], check });
  assert.equal(roll({ attr: "PER" }), "dice");
  for (const c of [{ attr: "PER", self: true }, { attr: "NUL" }, { attr: "PER", quiet: true, kicker: "Insight" }]) assert.equal(roll(c), "phone");
  assert.equal(roll(null), "phone", "dice outside a fight that no check asked for");
  assert.equal(cleanScreen("black market"), "phone");
  for (const s of PHONE_SCREENS) assert.match(phoneIcon(s), /^<svg/);
  assert.notEqual(phoneIcon("skull"), phoneIcon("phone"));
  assert.equal(cleanScreen("skull"), "phone", "a phone can't say its player is dead");
});

test("the server tells stream overlays, and never the GM or another player", async () => {
  const PORT = 3900 + Math.floor(Math.random() * 90), base = `http://127.0.0.1:${PORT}`;
  const proc = spawn(process.execPath, [fileURLToPath(new URL("../server.js", import.meta.url)), "--no-open"], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
  const post = (path, body) => fetch(base + path, { method: "POST", body: JSON.stringify(body) });
  const listen = async (path) => {
    const ctl = new AbortController(), r = await fetch(base + path, { signal: ctl.signal }), got = { text: "", close: () => ctl.abort() };
    (async () => { const d = new TextDecoder(); try { for await (const b of r.body) got.text += d.decode(b); } catch { /* closed */ } })();
    return got;
  };
  const until = async (fn) => { for (let i = 0; i < 100; i++) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 50)); } return false; };
  try {
    assert.ok(await until(() => fetch(base + "/ping").then((r) => r.ok, () => false)));
    const { code, gmToken } = await (await post("/api/room", {})).json(), at = `/api/room/${code}`;
    const gm = await listen(`${at}/stream?token=${gmToken}`), one = await listen(`${at}/stream?player=player-one&name=Jo`), two = await listen(`${at}/stream?player=player-two&name=Al`);
    assert.equal((await post(`${at}/screen`, { player: "player-one", screen: "map" })).status, 200);
    assert.equal((await post(`${at}/screen`, { player: "nobody-here", screen: "map" })).status, 403);
    const watch = await listen(`${at}/stream?watch=watch-abcdefghij`);
    assert.ok(await until(() => watch.text.includes('"screens":{"player-one":"map"}')), "a new overlay hears where everyone is");
    await post(`${at}/screen`, { player: "player-two", screen: "secret stuff" });
    assert.ok(await until(() => watch.text.includes('{"player-two":"phone"}')), "an unknown word is a plain phone");
    one.close();
    assert.ok(await until(() => watch.text.includes('{"player-one":"off"}')), "left: asleep");
    for (const who of [gm, one, two]) assert.ok(!who.text.includes("stream-screens"));
    assert.ok(gm.text.includes("player-one"), "(the GM's own stream was open)");
  } finally { proc.kill(); }
});
