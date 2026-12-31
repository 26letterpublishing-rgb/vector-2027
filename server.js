// Vector local server. Serves the app from ./public to this PC and to phones
// on the same Wi-Fi. No internet connection or uploads are needed.
//
// It also relays multi-device rooms: the GM's browser runs the game and the
// server only passes messages between the GM and the players' phones, using
// Server-Sent Events (server -> browser) and small POSTs (browser -> server).
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { exec } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createGzip, constants as zlibConstants } from "node:zlib";
import { cleanScreen } from "./public/js/engine/phonescreen.js";

const ROOT = resolve(fileURLToPath(new URL("./public", import.meta.url)));
const FIRST_PORT = Number(process.env.PORT) || 3000;
const OPEN_BROWSER = !process.argv.includes("--no-open");
let activePort = FIRST_PORT;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

// ---------------------------------------------------------------- rooms ----
// code -> { code, gmToken, gm: response|null, players: Map(id -> {id, name, streams:Set}), created, touched }
const rooms = new Map();
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I or O (they look like 1 and 0)
const MAX_BODY = 256 * 1024;
const ROOM_IDLE_MS = 12 * 60 * 60 * 1000;
// Pictures and PDFs the GM sends through the inbox (2026-12-04). Kept in memory while the server runs.
const FILE_MAX = 10 * 1024 * 1024;
const ROOM_FILES_MAX = 120 * 1024 * 1024; // the oldest go first past this
const FILE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"]);
// The shared whiteboard on a picture: strokes live here, pushed to everyone looking at it.
const BOARD_FADE_MS = 25 * 1000;
const BOARD_STROKES_MAX = 600;
const BOARD_POINTS_MAX = 3000;

// Too big: the rest is read and dropped, so the browser still gets the "over 10 MB" answer.
function readRaw(request, max) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size <= max) chunks.push(chunk);
      else chunks.length = 0;
    });
    request.on("end", () => (size > max ? reject(new Error("too large")) : resolveBody(Buffer.concat(chunks))));
    request.on("error", reject);
  });
}

function board(room, id) {
  if (!room.files?.has(id) || room.files.get(id).type === "application/pdf") return null;
  room.boards ||= new Map();
  if (!room.boards.has(id)) room.boards.set(id, { strokes: new Map(), fade: true, streams: new Set() });
  return room.boards.get(id);
}
function boardStrokes(b) {
  const now = Date.now();
  if (b.fade) for (const [sid, s] of b.strokes) if (now - s.at > BOARD_FADE_MS) b.strokes.delete(sid);
  return [...b.strokes.values()].map((s) => ({ sid: s.sid, color: s.color, pts: s.pts, age: now - s.at }));
}
function boardSend(b, message) { for (const s of b.streams) send(s, message); }
function dropFiles(room, ids) {
  for (const id of ids) {
    room.files?.delete(id);
    const b = room.boards?.get(id);
    if (b) { boardSend(b, { type: "gone" }); for (const s of b.streams) s.end(); room.boards.delete(id); }
  }
}
const cleanPts = (pts) => (Array.isArray(pts) ? pts : []).slice(0, 200)
  .map((p) => [Number(p?.[0]), Number(p?.[1])])
  .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && x >= -0.1 && x <= 1.1 && y >= -0.1 && y <= 1.1)
  .map(([x, y]) => [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000]);

function newCode() {
  for (;;) {
    const bytes = randomBytes(4);
    const code = Array.from(bytes, (b) => CODE_LETTERS[b % CODE_LETTERS.length]).join("");
    if (!rooms.has(code)) return code;
  }
}

function send(stream, message) {
  if (!stream || stream.writableEnded || stream.destroyed) return;
  stream.write(`data: ${JSON.stringify(message)}\n\n`);
}

function json(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

function readBody(request) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("too large"));
        request.destroy();
      } else chunks.push(chunk);
    });
    request.on("end", () => {
      try {
        resolveBody(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
      } catch (error) {
        reject(error);
      }
    });
    request.on("error", reject);
  });
}

function playerList(room) {
  return [...room.players.values()].map((p) => ({ id: p.id, name: p.name, online: p.streams.size > 0 }));
}

function tellGm(room, message) {
  send(room.gm, message);
}
// Stream overlays (stream-overlay.html): watch-only screens. They get what every player gets, take no seat and never
// show up as players. id -> Set of streams.
function watchersOf(room) { return (room.watchers ||= new Map()); }
function watcherCount(room) { return [...watchersOf(room).values()].reduce((n, set) => n + set.size, 0); }

function setScreen(room, player, screen) {
  if (player.screen === screen) return;
  player.screen = screen;
  for (const set of watchersOf(room).values()) for (const s of set) send(s, { type: "stream-screens", screens: { [player.id]: screen } });
}

// Returns what to write messages to. When the browser accepts gzip (they all do), the stream is
// compressed and flushed after every message, so nothing waits in a buffer. A fight update is about
// 23 KB of JSON; compressed it is about a tenth of that, and repeated updates shrink further
// (Jason, 2026-12-14: a 30-player test sent about 8 GB per table per hour of fighting uncompressed).
function openStream(request, response) {
  const gzip = /\bgzip\b/.test(String(request.headers["accept-encoding"] || ""));
  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-store, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
    ...(gzip ? { "Content-Encoding": "gzip", Vary: "Accept-Encoding" } : {}),
  });
  let out = response;
  if (gzip) {
    out = createGzip({ flush: zlibConstants.Z_SYNC_FLUSH, level: 6 });
    out.pipe(response);
    out.on("error", () => response.destroy());
    response.on("close", () => out.destroy());
  }
  out.write("retry: 1500\n\n");
  const keepAlive = setInterval(() => { if (!out.destroyed && !out.writableEnded) out.write('data: {"type":"beat"}\n\n'); }, 15000); // a message, not a comment: the page can tell a dead connection (net/watchdog.js)
  request.on("close", () => clearInterval(keepAlive));
  return out;
}

async function handleApi(request, response, url) {
  const parts = url.pathname.split("/").filter(Boolean); // ["api", ...]

  if (parts[1] === "info" && request.method === "GET") {
    // Online (Render) there's no Wi-Fi to share: players use the site's own address.
    return json(response, 200, { port: activePort, addresses: process.env.RENDER ? [] : lanAddresses() });
  }

  if (parts[1] === "room" && parts.length === 2 && request.method === "POST") {
    // A GM can ask for a room code back (the server restarted or slept, so
    // its rooms were forgotten): same code, same party, same invite links.
    // With the room's own key: asked twice (the first answer got lost), it's the same room.
    let wanted = "", key = "";
    try { const body = await readBody(request); wanted = String(body.code || "").toUpperCase(); key = String(body.token || ""); } catch { /* no body: a new code */ }
    if (!/^[0-9a-f]{32}$/.test(key)) key = "";
    if (key && rooms.get(wanted)?.gmToken === key) return json(response, 200, { code: wanted, gmToken: key });
    const reopen = /^[A-Z]{4}$/.test(wanted) && [...wanted].every((ch) => CODE_LETTERS.includes(ch)) && !rooms.has(wanted);
    const code = reopen ? wanted : newCode();
    const room = { code, gmToken: (reopen && key) || randomBytes(16).toString("hex"), gm: null, players: new Map(), touched: Date.now() };
    rooms.set(code, room);
    return json(response, 200, { code, gmToken: room.gmToken });
  }

  const room = rooms.get(String(parts[2] || "").toUpperCase());
  if (parts[1] !== "room" || !room) return json(response, 404, { error: "No room with that code." });
  room.touched = Date.now();
  const action = parts[3];

  if (action === "check" && request.method === "GET") return json(response, 200, { ok: true, gm: Boolean(room.gm) });

  // A file the GM sent: GET /api/room/CODE/file/ID (the id is the key: long and random).
  if (action === "file" && request.method === "GET") {
    const f = room.files?.get(String(parts[4] || ""));
    if (!f) return json(response, 404, { error: "That file is no longer on the server." });
    response.writeHead(200, {
      "Content-Type": f.type,
      "Content-Length": f.buf.length,
      "Content-Disposition": `inline; filename="${f.name.replace(/[^\w .()-]/g, "_") || "file"}"`,
      "Cache-Control": "private, max-age=86400",
    });
    return response.end(f.buf);
  }
  // The GM uploads one: POST /api/room/CODE/file?token=…&name=…, the raw bytes as the body.
  if (action === "file" && request.method === "POST") {
    if (url.searchParams.get("token") !== room.gmToken) return json(response, 403, { error: "Wrong GM token." });
    const type = String(request.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (!FILE_TYPES.has(type)) return json(response, 415, { error: "Only pictures (PNG, JPG, WEBP, GIF) and PDFs can be sent." });
    if (Number(request.headers["content-length"]) > FILE_MAX * 2) { response.setHeader("Connection", "close"); return json(response, 413, { error: "That file is over 10 MB." }); }
    let buf;
    try { buf = await readRaw(request, FILE_MAX); } catch { return json(response, 413, { error: "That file is over 10 MB." }); }
    if (!buf.length) return json(response, 400, { error: "That file is empty." });
    room.files ||= new Map();
    const id = randomBytes(12).toString("hex");
    room.files.set(id, { type, name: String(url.searchParams.get("name") || "").slice(0, 80), buf, at: Date.now() });
    let total = 0;
    const newestFirst = [...room.files.entries()].reverse();
    const old = [];
    for (const [fid, f] of newestFirst) { total += f.buf.length; if (total > ROOM_FILES_MAX) old.push(fid); }
    dropFiles(room, old);
    return json(response, 200, { id });
  }

  // The whiteboard's live strokes: GET /api/room/CODE/board/ID?player=…|token=… (its own stream).
  if (action === "board" && request.method === "GET") {
    const b = board(room, String(parts[4] || ""));
    if (!b) return json(response, 404, { error: "That picture is no longer on the server." });
    const token = url.searchParams.get("token");
    if (token ? token !== room.gmToken : !room.players.has(String(url.searchParams.get("player") || ""))) return json(response, 403, { error: "Join the room first." });
    const out = openStream(request, response);
    b.streams.add(out);
    send(out, { type: "state", strokes: boardStrokes(b), fade: b.fade, fadeMs: BOARD_FADE_MS });
    request.on("close", () => b.streams.delete(out));
    return;
  }

  // Live stream for the GM (token) or a player (player id + name).
  if (action === "stream" && request.method === "GET") {
    const token = url.searchParams.get("token");
    if (token) {
      if (token !== room.gmToken) return json(response, 403, { error: "Wrong GM token." });
      // A second GM page took over (another tab or device). Tell the old one
      // so it stops reconnecting; otherwise the two would keep taking the
      // room from each other every second and players' screens would flicker.
      if (room.gm && !room.gm.writableEnded) {
        send(room.gm, { type: "replaced" });
        room.gm.end();
      }
      const out = openStream(request, response);
      room.gm = out;
      send(out, { type: "players", players: playerList(room) });
      send(out, { type: "watchers", count: watcherCount(room) });
      request.on("close", () => {
        // The old stream of a GM who already reconnected closes late: the GM is still here (2026-12-22; it used to
        // tell every player "GM offline" right after a reconnect, and nothing put it right).
        if (room.gm !== out) return;
        room.gm = null;
        for (const p of room.players.values()) for (const s of p.streams) send(s, { type: "gm", online: false });
        for (const set of watchersOf(room).values()) for (const s of set) send(s, { type: "gm", online: false });
      });
      for (const p of room.players.values()) for (const s of p.streams) send(s, { type: "gm", online: true });
      for (const set of watchersOf(room).values()) for (const s of set) send(s, { type: "gm", online: true });
      return;
    }
    // A stream overlay: ?watch=ID (no name, no seat).
    const watch = url.searchParams.get("watch");
    if (watch != null) {
      const wid = String(watch).slice(0, 64);
      if (!/^watch-[a-zA-Z0-9_-]{6,58}$/.test(wid)) return json(response, 400, { error: "Bad watcher id." });
      const out = openStream(request, response);
      const set = watchersOf(room).get(wid) || new Set();
      watchersOf(room).set(wid, set);
      set.add(out);
      send(out, { type: "gm", online: Boolean(room.gm) });
      send(out, { type: "stream-screens", screens: Object.fromEntries([...room.players.values()].filter((p) => p.screen).map((p) => [p.id, p.screen])) });
      tellGm(room, { type: "watchers", count: watcherCount(room) });
      tellGm(room, { type: "hello", from: wid, watch: true });
      request.on("close", () => {
        set.delete(out);
        if (!set.size) watchersOf(room).delete(wid);
        tellGm(room, { type: "watchers", count: watcherCount(room) });
      });
      return;
    }
    const id = String(url.searchParams.get("player") || "").slice(0, 64);
    if (!/^[a-zA-Z0-9_-]{6,64}$/.test(id) || id in {}) return json(response, 400, { error: "Bad player id." });
    const name = String(url.searchParams.get("name") || "Player").slice(0, 24);
    let player = room.players.get(id);
    if (!player) {
      player = { id, name, streams: new Set() };
      room.players.set(id, player);
    }
    player.name = name;
    const out = openStream(request, response);
    player.streams.add(out);
    send(out, { type: "gm", online: Boolean(room.gm) });
    tellGm(room, { type: "players", players: playerList(room) });
    tellGm(room, { type: "hello", from: id, name });
    request.on("close", () => {
      player.streams.delete(out);
      if (!player.streams.size) setScreen(room, player, "off");
      tellGm(room, { type: "players", players: playerList(room) });
    });
    return;
  }

  if (request.method !== "POST") return json(response, 405, { error: "Use POST." });
  let body;
  try {
    body = await readBody(request);
  } catch {
    return json(response, 400, { error: "Bad message." });
  }

  // Whiteboard: body { board, token | player, op: "seg" (sid, color, pts, done) | "clear" | "fade" (on) }.
  if (action === "board") {
    const b = board(room, String(body.board || ""));
    if (!b) return json(response, 404, { error: "That picture is no longer on the server." });
    const gm = body.token != null && body.token === room.gmToken;
    if (!gm && !room.players.has(String(body.player || ""))) return json(response, 403, { error: "Join the room first." });
    if (body.op === "seg") {
      const sid = String(body.sid || "").slice(0, 40);
      const color = /^#[0-9a-fA-F]{6}$/.test(body.color) ? body.color : "#ffffff";
      const pts = cleanPts(body.pts);
      if (!sid || !pts.length) return json(response, 200, { ok: true });
      let s = b.strokes.get(sid);
      if (!s) {
        s = { sid, color, pts: [] };
        b.strokes.set(sid, s);
        if (b.strokes.size > BOARD_STROKES_MAX) b.strokes.delete(b.strokes.keys().next().value);
      }
      if (s.pts.length >= BOARD_POINTS_MAX) return json(response, 200, { ok: true });
      s.pts.push(...pts);
      s.at = Date.now();
      boardSend(b, { type: "seg", sid, color: s.color, pts });
    } else if (gm && body.op === "clear") {
      b.strokes.clear();
      boardSend(b, { type: "clear" });
    } else if (gm && body.op === "fade") {
      b.fade = Boolean(body.on);
      // Turning fading back on: what's on the board now starts its 25 s from here.
      if (b.fade) for (const s of b.strokes.values()) s.at = Date.now();
      boardSend(b, { type: "fade", on: b.fade });
    }
    return json(response, 200, { ok: true });
  }

  // The GM's End Session clears auto-delete files. body: { token, ids }
  if (action === "file-delete") {
    if (body.token !== room.gmToken) return json(response, 403, { error: "Wrong GM token." });
    dropFiles(room, [].concat(body.ids || []).map(String));
    return json(response, 200, { ok: true });
  }

  // GM -> players. body: { token, to?: playerId | playerId[], message }
  if (action === "to-players") {
    if (body.token !== room.gmToken) return json(response, 403, { error: "Wrong GM token." });
    const targets = body.to == null ? null : new Set([].concat(body.to));
    for (const p of room.players.values()) {
      if (targets && !targets.has(p.id)) continue;
      for (const s of p.streams) send(s, body.message);
    }
    for (const [wid, set] of watchersOf(room)) {
      if (targets && !targets.has(wid) && !targets.has("watch")) continue; // to: "watch" = stream overlays only, never a player
      for (const s of set) send(s, body.message);
    }
    return json(response, 200, { ok: true });
  }

  // GM removes a player. body: { token, player }
  if (action === "kick") {
    if (body.token !== room.gmToken) return json(response, 403, { error: "Wrong GM token." });
    const player = room.players.get(body.player);
    if (player) {
      for (const s of player.streams) {
        send(s, { type: "kicked" });
        s.end();
      }
      room.players.delete(body.player);
    }
    tellGm(room, { type: "players", players: playerList(room) });
    return json(response, 200, { ok: true });
  }

  // What kind of screen a player has open: the phone icon on stream overlays (engine/phonescreen.js). Only overlays get it.
  // body: { player, screen }
  if (action === "screen") {
    const player = room.players.get(body.player);
    if (!player) return json(response, 403, { error: "Join the room first." });
    setScreen(room, player, cleanScreen(body.screen));
    return json(response, 200, { ok: true });
  }

  // Player -> GM. body: { player, message }
  if (action === "to-gm") {
    const player = room.players.get(body.player);
    if (!player) return json(response, 403, { error: "Join the room first." });
    if (!room.gm) return json(response, 409, { error: "The GM is not connected." });
    tellGm(room, { type: "from-player", from: player.id, name: player.name, message: body.message });
    return json(response, 200, { ok: true });
  }

  return json(response, 404, { error: "Unknown room action." });
}

// Forget rooms nobody has used for a long time.
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    const live = room.gm || [...room.players.values()].some((p) => p.streams.size);
    if (!live && now - room.touched > ROOM_IDLE_MS) {
      rooms.delete(code);
      // A stream overlay left open would go on listening to a room that's gone: let it connect again.
      for (const set of watchersOf(room).values()) for (const s of [...set]) s.end();
    }
  }
}, 10 * 60 * 1000).unref();

// --------------------------------------------------------------- static ----
async function handle(request, response) {
  try {
    const url = new URL(request.url, "http://localhost");
    // Render's health check (the existing vector-atb service probes /ping).
    if (url.pathname === "/ping" || url.pathname === "/healthz") return json(response, 200, { ok: true, app: "vector" });
    if (url.pathname.startsWith("/api/")) return await handleApi(request, response, url);
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith("/")) path += "index.html";
    const file = normalize(join(ROOT, path));
    if (file !== ROOT && !file.startsWith(ROOT + sep)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) {
      response.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
      return;
    }
    // Always serve the newest code while playtesting, but let the browser keep a copy and only ask "changed?" each
    // time (Jason, 2026-12-17: the credits song came in late; the 5.8 MB song was downloaded again on every roll).
    const modified = new Date(Math.floor(info.mtimeMs / 1000) * 1000);
    const since = Date.parse(request.headers["if-modified-since"] || "");
    const type = TYPES[extname(file).toLowerCase()] || "application/octet-stream";
    if (!Number.isNaN(since) && since >= modified.getTime()) {
      response.writeHead(304, { "Cache-Control": "no-cache", "Last-Modified": modified.toUTCString() }).end();
      return;
    }
    const body = await readFile(file);
    response.writeHead(200, { "Content-Type": type, "Content-Length": body.length, "Cache-Control": "no-cache", "Last-Modified": modified.toUTCString() });
    response.end(body);
  } catch (error) {
    if (!response.headersSent) response.writeHead(500, { "Content-Type": "text/plain" }).end("Server error");
    console.error(error);
  }
}

function lanAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((entry) => entry && entry.family === "IPv4" && !entry.internal)
    .map((entry) => entry.address);
}

function listen(port, attemptsLeft = 10) {
  const server = http.createServer(handle);
  server.once("error", (error) => {
    if (error.code === "EADDRINUSE" && attemptsLeft > 0) listen(port + 1, attemptsLeft - 1);
    else {
      console.error(`Could not start the server: ${error.message}`);
      process.exitCode = 1;
    }
  });
  server.listen(port, "0.0.0.0", () => {
    activePort = port;
    const local = `http://localhost:${port}`;
    console.log("");
    console.log("  VECTOR is running.  Leave this window open while you play.");
    console.log("");
    console.log(`  On this PC:     ${local}`);
    for (const address of lanAddresses()) console.log(`  On your phone:  http://${address}:${port}   (same Wi-Fi)`);
    console.log("");
    console.log("  To play on several devices: Settings > Host room on the GM's screen.");
    console.log("  To stop VECTOR, close this window (or press Ctrl+C).");
    console.log("");
    if (OPEN_BROWSER && process.platform === "win32") exec(`start "" "${local}"`);
  });
}

listen(FIRST_PORT);
