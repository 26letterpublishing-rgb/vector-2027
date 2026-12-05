// Save failsafes, End Session, and the GM's pictures / PDFs with the shared whiteboard (Jason, 2026-12-04).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const store = new Map();
globalThis.localStorage ||= {
  getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; },
};
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { inboxEntry, cleanInbox, fileKind, cleanFile } = await import("../public/js/engine/inbox.js");
const { snapshotsToDrop, roomData, SNAP_KEEP } = await import("../public/js/ui/snapshots.js");
const { isRunning, beginSession } = await import("../public/js/engine/playclock.js");

function host() {
  const h = new LobbyHost({});
  h.code = `S${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.broadcast = () => {};
  h.players = [{ id: "p1", name: "Jo" }, { id: "p2", name: "Al" }];
  return h;
}

test("only pictures and PDFs can be attached; a file's keep is auto unless pinned", () => {
  assert.equal(fileKind("image/png"), "image");
  assert.equal(fileKind("application/pdf"), "pdf");
  assert.equal(fileKind("video/mp4"), "");
  assert.equal(fileKind("audio/mpeg"), "");
  assert.equal(cleanFile({ id: "abc123def", name: "map.png", kind: "image" }).keep, "auto");
  assert.equal(cleanFile({ id: "abc123def", kind: "pdf", keep: "pin" }).keep, "pin");
  assert.equal(cleanFile({ id: "../etc" }), null);
  const e = inboxEntry({ from: "gm", to: "all", text: "", file: { id: "abc123def", name: "map.png", kind: "image", keep: "pin" } });
  assert.deepEqual(cleanInbox([e])[0].file, { id: "abc123def", name: "map.png", kind: "image", keep: "pin" });
});

test("a GM message can carry just a file, to everyone or one player", () => {
  const h = host();
  const file = { id: "f00000001", name: "clue.pdf", kind: "pdf", keep: "auto" };
  assert.equal(h.message("all", "", file), 2);
  assert.deepEqual(h.sent.map((m) => [m.to, m.file?.id]), [["p1", "f00000001"], ["p2", "f00000001"]]);
  assert.equal(h.message("p2", "", null), 0, "nothing to send");
  assert.equal(h.message("p2", "Look", { ...file, id: "f00000002" }), 1);
  assert.equal(h.inbox.filter((e) => e.file).length, 2);
});

test("End Session pauses the clock and clears auto-delete files only", () => {
  const h = host();
  beginSession(h.clock);
  h.message("all", "pinned map", { id: "pin000001", name: "map.png", kind: "image", keep: "pin" });
  h.message("all", "", { id: "auto00001", name: "note.pdf", kind: "pdf", keep: "auto" });
  h.message("all", "plain text stays");
  h.sent = [];
  assert.equal(h.endSession(), 1);
  assert.equal(isRunning(h.clock), false);
  assert.deepEqual(h.inbox.map((e) => e.file?.id || e.text), ["pin000001", "plain text stays"]);
  assert.ok(h.sent.some((m) => m.type === "clear-auto" && m.to === undefined), "every player is told");
});

test("a Milestone calls the snapshot hook", () => {
  const h = host();
  h.characters = {};
  let got = 0;
  h.onMilestone = (n) => { got = n; };
  h.milestoneComplete();
  assert.equal(got, 1);
});

test("snapshots: the newest 24 timed ones stay, and this session's Milestone ones", () => {
  const list = [];
  for (let i = 0; i < 30; i++) list.push({ id: `t${i}`, at: i, reason: "timed", session: 2 });
  list.push({ id: "m-old", at: 5, reason: "milestone", session: 1 }, { id: "m-now", at: 6, reason: "milestone", session: 2 });
  const drop = snapshotsToDrop(list, 2);
  assert.equal(drop.filter((id) => id.startsWith("t")).length, 30 - SNAP_KEEP);
  assert.ok(drop.includes("t0") && !drop.includes("t29"));
  assert.ok(drop.includes("m-old") && !drop.includes("m-now"));
});

test("a snapshot holds the room's keys, the NPCs and the Command Window bonus, not other rooms", () => {
  localStorage.setItem("vector.roster.ABCD", "{}");
  localStorage.setItem("vector.inbox.ABCD", "[]");
  localStorage.setItem("vector.roster.WXYZ", "{}");
  localStorage.setItem("vector.npcs", "[]");
  localStorage.setItem("vector.commandWindowBonus", "5");
  localStorage.setItem("vector.lastBackup.ABCD", "1");
  assert.deepEqual(Object.keys(roomData("ABCD")).sort(), ["vector.commandWindowBonus", "vector.inbox.ABCD", "vector.npcs", "vector.roster.ABCD"]);
});

// The server's routes: upload, download, the whiteboard stream, and End Session's delete.
test("server: files up to 10 MB, the whiteboard relays strokes, End Session deletes", async () => {
  const port = 3900 + Math.floor(Math.random() * 90);
  const server = spawn(process.execPath, [fileURLToPath(new URL("../server.js", import.meta.url)), "--no-open"], { env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  const base = `http://localhost:${port}`;
  try {
    for (let i = 0; i < 50; i++) {
      try { if ((await fetch(`${base}/ping`)).ok) break; } catch { /* starting */ }
      await new Promise((r) => setTimeout(r, 100));
    }
    const { code, gmToken } = await (await fetch(`${base}/api/room`, { method: "POST" })).json();
    const up = (type, body, token = gmToken) => fetch(`${base}/api/room/${code}/file?token=${token}&name=map.png`, { method: "POST", headers: { "Content-Type": type }, body });
    assert.equal((await up("video/mp4", "x")).status, 415);
    assert.equal((await up("image/png", "x", "wrong")).status, 403);
    assert.equal((await up("image/png", Buffer.alloc(10 * 1024 * 1024 + 1))).status, 413);
    const { id } = await (await up("image/png", Buffer.from([137, 80, 78, 71]))).json();
    const got = await fetch(`${base}/api/room/${code}/file/${id}`);
    assert.equal(got.headers.get("content-type"), "image/png");
    assert.equal((await got.arrayBuffer()).byteLength, 4);

    // A player joins, opens the board, and sees the GM's stroke live.
    const stream = await fetch(`${base}/api/room/${code}/stream?player=player1&name=Jo`);
    const board = await fetch(`${base}/api/room/${code}/board/${id}?player=player1`);
    assert.equal(board.status, 200);
    const reader = board.body.getReader();
    const events = [];
    const read = async (n) => {
      let buf = "";
      while (events.length < n) {
        const { value } = await reader.read();
        buf += Buffer.from(value).toString();
        const parts = buf.split("\n\n");
        buf = parts.pop();
        for (const p of parts) if (p.startsWith("data: ")) events.push(JSON.parse(p.slice(6)));
      }
    };
    await read(1);
    assert.equal(events[0].type, "state");
    const post = (body) => fetch(`${base}/api/room/${code}/board`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ board: id, ...body }) });
    await post({ token: gmToken, op: "seg", sid: "gm1", color: "#ffffff", pts: [[0.1, 0.1], [0.2, 0.2]] });
    await post({ player: "player1", op: "clear" }); // players can't clear
    await post({ player: "stranger", op: "seg", sid: "x", color: "#ff0000", pts: [[0.5, 0.5]] });
    await post({ token: gmToken, op: "fade", on: false });
    await read(3);
    assert.deepEqual(events.slice(0, 3).map((e) => e.type), ["state", "seg", "fade"]);
    assert.equal(events[1].sid, "gm1");
    assert.ok(!events.some((e) => e.type === "clear"));
    assert.ok(!events.some((e) => e.sid === "x"));

    await fetch(`${base}/api/room/${code}/file-delete`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: gmToken, ids: [id] }) });
    assert.equal((await fetch(`${base}/api/room/${code}/file/${id}`)).status, 404);
    reader.cancel().catch(() => {});
    stream.body.cancel().catch(() => {});
  } finally { server.kill(); }
});
