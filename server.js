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

function newCode() {
  for (;;) {
    const bytes = randomBytes(4);
    const code = Array.from(bytes, (b) => CODE_LETTERS[b % CODE_LETTERS.length]).join("");
    if (!rooms.has(code)) return code;
  }
}

function send(stream, message) {
  if (!stream || stream.writableEnded) return;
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

function openStream(request, response) {
  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-store",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  response.write("retry: 1500\n\n");
  const keepAlive = setInterval(() => response.write(": keepalive\n\n"), 15000);
  request.on("close", () => clearInterval(keepAlive));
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
    let wanted = "";
    try { wanted = String((await readBody(request)).code || "").toUpperCase(); } catch { /* no body: a new code */ }
    const reopen = /^[A-Z]{4}$/.test(wanted) && [...wanted].every((ch) => CODE_LETTERS.includes(ch)) && !rooms.has(wanted);
    const code = reopen ? wanted : newCode();
    const room = { code, gmToken: randomBytes(16).toString("hex"), gm: null, players: new Map(), touched: Date.now() };
    rooms.set(code, room);
    return json(response, 200, { code, gmToken: room.gmToken });
  }

  const room = rooms.get(String(parts[2] || "").toUpperCase());
  if (parts[1] !== "room" || !room) return json(response, 404, { error: "No room with that code." });
  room.touched = Date.now();
  const action = parts[3];

  if (action === "check" && request.method === "GET") return json(response, 200, { ok: true, gm: Boolean(room.gm) });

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
      openStream(request, response);
      room.gm = response;
      send(response, { type: "players", players: playerList(room) });
      request.on("close", () => {
        if (room.gm === response) room.gm = null;
        for (const p of room.players.values()) for (const s of p.streams) send(s, { type: "gm", online: false });
      });
      for (const p of room.players.values()) for (const s of p.streams) send(s, { type: "gm", online: true });
      return;
    }
    const id = String(url.searchParams.get("player") || "").slice(0, 64);
    if (!/^[a-zA-Z0-9_-]{6,64}$/.test(id)) return json(response, 400, { error: "Bad player id." });
    const name = String(url.searchParams.get("name") || "Player").slice(0, 24);
    let player = room.players.get(id);
    if (!player) {
      player = { id, name, streams: new Set() };
      room.players.set(id, player);
    }
    player.name = name;
    openStream(request, response);
    player.streams.add(response);
    send(response, { type: "gm", online: Boolean(room.gm) });
    tellGm(room, { type: "players", players: playerList(room) });
    tellGm(room, { type: "hello", from: id, name });
    request.on("close", () => {
      player.streams.delete(response);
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

  // GM -> players. body: { token, to?: playerId | playerId[], message }
  if (action === "to-players") {
    if (body.token !== room.gmToken) return json(response, 403, { error: "Wrong GM token." });
    const targets = body.to == null ? null : new Set([].concat(body.to));
    for (const p of room.players.values()) {
      if (targets && !targets.has(p.id)) continue;
      for (const s of p.streams) send(s, body.message);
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
    if (!live && now - room.touched > ROOM_IDLE_MS) rooms.delete(code);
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
    const body = await readFile(file);
    response.writeHead(200, {
      "Content-Type": TYPES[extname(file).toLowerCase()] || "application/octet-stream",
      // Always serve the newest code while playtesting.
      "Cache-Control": "no-store",
    });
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
