// Jason, 2026-12-12: the GM tapped Menu, then Return to room, and got a new empty room instead of theirs.
import test from "node:test";
import assert from "node:assert/strict";

const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() }; };
globalThis.localStorage = store();
globalThis.sessionStorage = store();
globalThis.addEventListener ||= () => {};
globalThis.EventSource = class { static CLOSED = 2; constructor(url) { this.url = url; } close() {} };
const CODES = ["HENJ", "XDMT", "KPRS"];
let made = 0, gate = null, taken = new Set();
globalThis.fetch = async (url, opts) => {
  let body = {};
  if (String(url).endsWith("/api/room")) {
    const wanted = JSON.parse(opts?.body || "{}").code;
    const code = wanted && !taken.has(wanted) ? wanted : CODES[made++];
    const wait = gate; gate = null; if (wait) await wait;
    body = { code, gmToken: "t-" + code };
  }
  return { ok: true, status: 200, json: async () => body };
};
globalThis.setInterval = () => 0; // the rooms' one-second checks aren't needed here
const { LobbyHost } = await import("../public/js/net/lobby.js");
const fresh = () => { localStorage.clear(); sessionStorage.clear(); made = 0; taken = new Set(); };

test("Return to room opens the same room with its party, not a new one", async () => {
  fresh();
  const a = new LobbyHost({});
  await a.open();
  assert.equal(a.code, "HENJ");
  a.characters = { p1: { id: "pc-1", name: "Ava", skills: {}, attributes: {} } };
  localStorage.setItem("vector.roster.HENJ", JSON.stringify(a.characters));
  a.close({ keep: true }); // what Return to room does first
  assert.equal(LobbyHost.saved().code, "HENJ");
  const b = new LobbyHost({});
  await b.open();
  assert.equal(b.code, "HENJ");
  assert.equal(Object.values(b.characters)[0].name, "Ava");
  assert.equal(made, 1); // the server was never asked for another room
});
test("Close room still forgets it in this tab, and the party stays saved", async () => {
  fresh();
  const a = new LobbyHost({});
  await a.open();
  localStorage.setItem("vector.roster.HENJ", JSON.stringify({ p1: { name: "Ava" } }));
  a.close();
  assert.equal(LobbyHost.saved(), null);
  assert.equal(LobbyHost.lastHosted().code, "HENJ");
  assert.equal(LobbyHost.hasSaved("HENJ"), true);
  assert.equal(LobbyHost.hasSaved("QQQQ"), false);
});
test("Host tapped twice: a slow answer for the first room never replaces the second one's code", async () => {
  fresh();
  let answer; gate = new Promise((r) => { answer = r; });
  const first = new LobbyHost({});
  const opening = first.open().catch((e) => e.message);
  await new Promise((r) => setTimeout(r, 5));
  first.close();
  const second = new LobbyHost({});
  await second.open();
  answer();
  assert.equal(await opening, "This room was closed.");
  assert.equal(LobbyHost.saved().code, second.code);
  assert.equal(LobbyHost.lastHosted().code, second.code);
});
test("reopening a saved room: same code if it's free, or everything moves to the new code", async () => {
  fresh();
  localStorage.setItem("vector.roster.HENJ", JSON.stringify({ p1: { name: "Ava", skills: {}, attributes: {} } }));
  localStorage.setItem("vector.blackmarket.HENJ", "1");
  const a = new LobbyHost({});
  await a.open({ reopenCode: "HENJ" });
  assert.equal(a.code, "HENJ");
  a.close();
  taken.add("HENJ"); made = 1;
  localStorage.removeItem("vector.lastHostedRoom");
  const b = new LobbyHost({});
  await b.open({ reopenCode: "HENJ" });
  assert.equal(b.code, "XDMT");
  assert.equal(Object.values(b.characters)[0].name, "Ava");
  assert.equal(b.bmUnlocked, true);
});
