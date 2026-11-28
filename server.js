// Vector local server. Serves the app from ./public to this PC and to phones
// on the same Wi-Fi. No internet connection or uploads are needed.
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { exec } from "node:child_process";

const ROOT = resolve(fileURLToPath(new URL("./public", import.meta.url)));
const FIRST_PORT = Number(process.env.PORT) || 3000;
const OPEN_BROWSER = !process.argv.includes("--no-open");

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

async function handle(request, response) {
  try {
    const url = new URL(request.url, "http://localhost");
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
    response.writeHead(500, { "Content-Type": "text/plain" }).end("Server error");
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
    const local = `http://localhost:${port}`;
    console.log("");
    console.log("  VECTOR is running.  Leave this window open while you play.");
    console.log("");
    console.log(`  On this PC:     ${local}`);
    for (const address of lanAddresses()) console.log(`  On your phone:  http://${address}:${port}   (same Wi-Fi)`);
    console.log("");
    console.log("  To stop VECTOR, close this window (or press Ctrl+C).");
    console.log("");
    if (OPEN_BROWSER && process.platform === "win32") exec(`start "" "${local}"`);
  });
}

listen(FIRST_PORT);
