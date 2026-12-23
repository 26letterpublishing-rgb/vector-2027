// Bug hunt, round five (2026-12-23): the fight's connection and the server's rooms.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; } };
globalThis.sessionStorage = globalThis.localStorage;
globalThis.addEventListener ||= () => {};
const every = globalThis.setInterval;
globalThis.setInterval = (f, ms) => { const t = every(f, ms); t.unref?.(); return t; };
const { HostRoom } = await import("../public/js/net/room.js");
const { LobbyHost } = await import("../public/js/net/lobby.js");

function room() {
  const r = new HostRoom({ combat: { state: { log: [], units: [] }, on() {}, onEvent() {}, addEventListener() {} }, onIntent: () => null, onChange: () => {} });
  r.code = "ABCD"; r.token = "t"; r.status = "live";
  r.sent = [];
  r.works = true;
  r.toPlayers = (m, to) => { if (r.works) r.sent.push([m.type, to]); return Promise.resolve(r.works ? { ok: true } : undefined); };
  return r;
}
const flush = () => new Promise((r) => setTimeout(r, 5));

test("the GM's own dropout: everyone gets the whole game again, once", () => {
  const r = room(), hello = [];
  r.onHello = (id) => hello.push(id);
  const players = [{ id: "p1", online: true }, { id: "p2", online: false }];
  r.receive({ type: "players", players });
  r.sent.length = 0;
  r.receive({ type: "players", players });
  assert.deepEqual([r.sent, hello], [[], []]);
  r.cameBack = true;
  r.receive({ type: "players", players });
  r.receive({ type: "players", players });
  assert.deepEqual([r.sent, hello], [[["full", "p1"]], ["p1"]]);
});

test("a lost update is followed by the whole game; an ended fight sends no more", async () => {
  const r = room();
  r.players = [{ id: "p1", online: true }];
  r.works = false;
  r.tick(1000); await flush();
  r.works = true;
  r.tick(2000); await flush();
  assert.deepEqual(r.sent.map(([t]) => t), ["sync", "full"]);
  r.over = true;
  r.tick(3000); await flush();
  assert.equal(r.sent.length, 2);
});

test("the lobby says whether a fight is running", () => {
  const h = new LobbyHost({});
  h.code = "HBFI"; h.characters = {};
  const sent = [];
  h.send = (m) => { sent.push(m); return Promise.resolve(); };
  h.broadcast(); h.embedded = true; h.broadcast();
  assert.deepEqual(sent.map((m) => m.fight), [false, true]);
});

test("asking for a room's code twice gives the same room; without its key, another", async () => {
  const port = 3987;
  const srv = spawn(process.execPath, ["server.js", "--no-open"], { cwd: new URL("..", import.meta.url), env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  after(() => srv.kill());
  const ask = (body) => fetch(`http://127.0.0.1:${port}/api/room`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());
  let first = null;
  const key = "0123456789abcdef0123456789abcdef";
  for (let i = 0; i < 50 && !first; i += 1) { try { first = await ask({ code: "WXYZ", token: key }); } catch { await new Promise((r) => setTimeout(r, 100)); } }
  assert.deepEqual(first, { code: "WXYZ", gmToken: key });
  assert.deepEqual(await ask({ code: "WXYZ", token: key }), first);
  assert.notEqual((await ask({ code: "WXYZ" })).code, "WXYZ");
  srv.kill();
});
