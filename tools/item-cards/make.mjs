// Saves a picture of every weapon and item for sale, with its stats and cost, to "../Item Cards" (and two PDFs: the weapons, and everything else;
// one file of all of them is too big to send to a phone).
// Run from the app folder: node tools/item-cards/make.mjs [--check] [--only=text] [--pdf]  (--pdf: just the PDFs, from the pictures already there)
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import os from "node:os";
import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)); const app = path.resolve(here, "../.."); const out = path.resolve(app, "../Item Cards");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, "http://x").pathname);
  const root = u.startsWith("/item-cards/") ? here : u.startsWith("/out/") ? out : path.join(app, "public");
  const f = path.join(root, u.replace(/^\/(item-cards|out)\//, "/"));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base = `http://127.0.0.1:${server.address().port}`;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "item-cards-"));
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((res) => { let s = ""; chrome.stderr.on("data", (d) => { s += d; const m = /ws:\/\/\S+/.exec(s); if (m) res(m[0]); }); });
const ws = new WebSocket(wsUrl); await new Promise((r) => { ws.onopen = r; });
let id = 0; const wait = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (wait.has(m.id)) { const [ok, no] = wait.get(m.id); wait.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); } };
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
try {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const S = (m, p) => send(m, p, sessionId);
  const run = async (expression) => { const r = await S("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const until = async (e) => { for (let i = 0; i < 200; i += 1) { if (await run(e).catch(() => false)) return; await new Promise((r) => setTimeout(r, 100)); } throw new Error(`Timed out: ${e}`); };
  await S("Emulation.setDeviceMetricsOverride", { width: 900, height: 1400, deviceScaleFactor: 2, mobile: false });
  await S("Page.enable"); await S("Page.navigate", { url: `${base}/item-cards/page.html` }); await until("window.ready");
  const c = await run("check()"); console.log("check", JSON.stringify(c)); if (c.wrong.length) throw new Error("A card doesn't match the game");
  if (!process.argv.includes("--check")) {
    const cards = await run("cards"); const files = []; const used = new Set();
    const pdfOnly = process.argv.includes("--pdf");
    for (let i = 0; i < cards.length; i += 1) {
      const k = cards[i]; if (only && !`${k.folder}/${k.name}`.includes(only)) continue;
      const rel = `${k.folder}/${k.name.replace(/[\\/:*?"<>|]/g, "")}.png`; if (used.has(rel)) throw new Error(`Two cards named ${rel}`); used.add(rel);
      if (pdfOnly) { files.push([rel, fs.readFileSync(path.join(out, rel)).readUInt32BE(20) / 2]); continue; } // a PNG's height; pictures are 2x
      const b = await run(`show(${i})`); if (b.over || b.noArt || b.untinted) console.log("look at", k.name, JSON.stringify(b));
      const shot = await S("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: b.w, height: b.h, scale: 1 } });
      fs.mkdirSync(path.join(out, k.folder), { recursive: true }); fs.writeFileSync(path.join(out, rel), Buffer.from(shot.data, "base64")); files.push([rel, b.h]);
    }
    console.log("pictures", files.length);
    if (!only) {
      const last = files.findLastIndex(([f]) => f.startsWith("Black Market/Weapons/")) + 1; // weapons come first
      for (const [title, list] of [["Weapon Cards", files.slice(0, last)], ["Gear and Item Cards", files.slice(last)]]) {
        // Each page is as tall as its own card.
        const hs = [...new Set(list.map((f) => f[1]))];
        fs.writeFileSync(path.join(out, "_all.html"), `<!doctype html><meta charset=utf-8><style>${hs.map((h) => `@page p${h}{size:520px ${h}px;margin:0}.p${h}{page:p${h};height:${h}px}`).join("")}html,body{margin:0;background:#050807}div{width:520px;overflow:hidden;background:#050807;-webkit-print-color-adjust:exact}img{width:520px;display:block}</style>${list.map(([f, h]) => `<div class="p${h}"><img src="/out/${f.split("/").map(encodeURIComponent).join("/")}"></div>`).join("")}`);
        await S("Page.navigate", { url: `${base}/out/_all.html` }); await until(`document.images.length===${list.length}&&[...document.images].every(i=>i.complete&&i.naturalWidth)`);
        const pdf = await S("Page.printToPDF", { printBackground: true, preferCSSPageSize: true });
        fs.writeFileSync(path.join(out, `${title}.pdf`), Buffer.from(pdf.data, "base64")); fs.rmSync(path.join(out, "_all.html"));
        console.log(title, list.length, "cards, MB", (pdf.data.length * 0.75 / 1e6).toFixed(1));
      }
    }
  }
} finally { try { await send("Browser.close"); } catch {} server.close(); ws.close(); }
