// The Black Market terminal (Jason, 2026-12-01): an old green IBM-style
// screen. Nonsense types out, the red-eyed skull and crossbones draws in
// among ASCII noise, then "access available transactions Y/N?". Y lists
// what's for sale (paid in Yomi). Only the dealer's own pictures use red.
//
// openBlackMarket(adapter) where adapter = {
//   character()  the shopper (yomi, bmOrders)
//   buy(itemId)  send the order; answer with blackMarketRefresh / blackMarketError
// }
import { BM_ITEMS, bmItem, glyph } from "../engine/blackmarket.js";
import { sound } from "./sound.js";

const GREEN = "#3ce15f", RED = "#ff3434";
// 16-wide pixel art; "#" green, "R" red.
const ART = {
  skull: ["....########....", "...##########...", "..############..", "..##R######R##..", "..##RRR##RRR##..", "..####R##R####..", "...####..####...", "....########....", "....#.#..#.#....", "....########....", "......####......", "................", "##............##", "###..........###", "..###......###..", "....###..###....", "......####......", "....###..###....", "..###......###..", "###..........###", "##............##"],
  eye: ["......####......", "....##....##....", "...#..####..#...", "..#..#....#..#..", ".#..#..RR..#..#.", "#..#..RRRR..#..#", "#..#..RRRR..#..#", ".#..#..RR..#..#.", "..#..#....#..#..", "...#..####..#...", "....##....##....", "......####......"],
};
const PX = 8;
// The skull as an SVG of square pixels (the Black Market unlock card).
export function skullSVG() {
  const rows = ART.skull;
  const cells = rows.flatMap((row, y) => [...row].map((ch, x) => (ch === "." ? "" : `<rect x="${x}" y="${y}" width=".86" height=".86" fill="${ch === "R" ? RED : GREEN}"/>`))).join("");
  return `<svg viewBox="-1 -1 18 ${rows.length + 2}" shape-rendering="crispEdges" aria-hidden="true" style="background:#031a0a;border-radius:6px">${cells}</svg>`;
}
const pixelArt = (rows, px = PX) => {
  const cv = document.createElement("canvas");
  cv.width = 16 * px; cv.height = rows.length * px;
  const g = cv.getContext("2d");
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ".") { g.fillStyle = ch === "R" ? RED : GREEN; g.fillRect(x * px, y * px, px - 1, px - 1); } }));
  return cv.toDataURL();
};
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const NOISE = "/\\-()[]+*#%=~:;<>|^";
const noise = (n) => Array.from({ length: n }, () => NOISE[Math.floor(Math.random() * NOISE.length)]).join("");
// 0-2 letters per line in a darker green.
function dimSome(line) {
  const chars = [...line];
  const letters = chars.map((c, i) => (/\p{L}/u.test(c) ? i : -1)).filter((i) => i >= 0);
  const pick = new Set();
  const n = Math.floor(Math.random() * 3);
  for (let k = 0; k < n && letters.length; k++) pick.add(letters[Math.floor(Math.random() * letters.length)]);
  return chars.map((c, i) => (pick.has(i) ? `<span class="bm-d">${esc(c)}</span>` : esc(c))).join("");
}
const BOOT = [
  "//[0x7F3A] ΗΛΝÐЅΗΛҜΣ ..... ΘҜ",
  "ЯΘЦΓΙΝG ΓΗЯΘЦGΗ 9 ЯΣΛУЅ :: ΣЅΓ 0.31s",
  "Ѕ±Ѕ+Σ[М] Ƒ0ЯGΣΓ.ΣΧΣ /q /Ѕ -ΝΘĿΘG",
  "ЅΙGΝΛΓЦЯΣ ΜΛΓСΗ ¥ :: ++ΓЯЦЅΓ_ΝΘ_ΘΝΣ++",
  "[=====---] ÐΣСЯУΡΓΙΝG ĿΣÐGΣЯ",
  "[========] ΘҜ",
];

let bm = null; // { layer, out, adapter, lines, view, timers, error, confirm }

export function openBlackMarket(adapter) {
  closeBlackMarket();
  const layer = document.createElement("div");
  layer.className = "bm-app";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", "Black Market");
  layer.innerHTML = `<button type="button" class="bm-x" aria-label="Disconnect">[Χ]</button><div class="bm-screen"><pre class="bm-out"></pre></div>`;
  document.body.append(layer);
  bm = { layer, out: layer.querySelector(".bm-out"), adapter, lines: [], view: "boot", error: "", confirm: null, alive: true };
  layer.querySelector(".bm-x").addEventListener("click", closeBlackMarket);
  layer.addEventListener("click", onClick);
  boot(bm);
}
export function closeBlackMarket() {
  if (!bm) return;
  bm.alive = false;
  const layer = bm.layer;
  layer.classList.add("closing");
  setTimeout(() => layer.remove(), 220);
  bm = null;
}
export const blackMarketOpen = () => Boolean(bm);
// The GM's computer answered (an order booked, a drop told, Yomi given).
export function blackMarketRefresh() { if (bm && bm.view === "list") { bm.confirm = null; renderList(); } }
export function blackMarketError(text) { if (bm) { bm.error = text; bm.confirm = null; if (bm.view === "list") renderList(); } }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function type(s, text, speed) {
  let shown = "";
  for (const c of [...text]) {
    if (!s.alive) return;
    shown += c;
    if (speed && c.trim()) sound.terminalTink?.(); // a tink per character (not spaces)
    s.out.innerHTML = s.lines.join("\n") + (s.lines.length ? "\n" : "") + esc(shown) + '<span class="bm-cur"></span>';
    await sleep(speed + Math.random() * 25);
  }
  s.lines.push(dimSome(text));
}
function skullBlock(shown) {
  const h = ART.skull.length * PX, rows = Math.round(h / 19);
  const col = () => esc(Array.from({ length: Math.round(rows * shown) }, () => noise(6)).join("\n"));
  return `<span class="bm-skullrow"><span class="bm-nz bm-d">${col()}</span><img class="bm-skull" src="${SKULL_URL()}" width="${16 * PX}" height="${h}" alt="" style="clip-path:inset(0 0 ${Math.round((1 - shown) * 100)}% 0)"><span class="bm-nz bm-d">${col()}</span></span>`;
}
let skullUrl = null;
const SKULL_URL = () => (skullUrl ||= pixelArt(ART.skull));
async function boot(s) {
  const quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const speed = (n) => (quick ? 0 : n);
  sound.blip?.(220);
  await type(s, glyph("░▒▓ secure link :: established ▓▒░"), speed(30));
  for (const l of BOOT) await type(s, l, speed(14));
  s.lines.push("", "");
  for (let r = 1; r <= ART.skull.length && s.alive; r++) {
    s.lines[s.lines.length - 1] = skullBlock(r / ART.skull.length);
    s.out.innerHTML = s.lines.join("\n");
    if (/[#R]/.test(ART.skull[r - 1])) sound.skullRow?.(r / ART.skull.length); // a low pulse per row (blank rows stay quiet)
    await sleep(speed(55));
  }
  if (s.alive) sound.skullDone?.();
  s.lines.push("");
  await type(s, glyph("welcome back. the dealer is listening."), speed(28));
  await type(s, glyph("no names. no refunds. no karma."), speed(28));
  s.lines.push("");
  await type(s, glyph("access available transactions y/n?"), speed(34));
  if (!s.alive) return;
  const q = s.lines.pop();
  s.lines.push(`${q}  <button class="bm-yes" type="button" data-bm-yes aria-label="Yes, show the transactions">Υ</button>`);
  s.out.innerHTML = s.lines.join("\n");
}

function renderList() {
  const s = bm;
  const c = s.adapter.character() || {};
  const yomi = Math.floor(c.yomi || 0);
  const orders = c.bmOrders || [];
  const status = { placed: "ΡΛΙÐ :: ШΛΙΓΙΝG ƑΘЯ ΛΝ ΛÐÐЯΣЅЅ", scheduled: "ΡΛΙÐ :: ΓΗΣ ÐЯΘΡ ΙЅ ΣΝ ЯΘЦΓΣ", told: "ÐЯΘΡ ЅΣΓ :: GΘ GΣΓ ΙΓ" };
  const items = BM_ITEMS.map((it) => {
    const can = yomi >= it.price;
    const asking = s.confirm === it.id;
    return `<div class="bm-item"><img class="bm-art" src="${pixelArt(ART[it.art] || ART.eye, 6)}" alt="">
      <div>${dimSome(glyph(it.name))}
${dimSome(`ΡЯΙСΣ :: ¥ ${it.price}`)}
${dimSome(glyph(it.text))}
${asking
    ? `${dimSome(glyph(`pay ¥${it.price}? `))}<button type="button" class="bm-btn" data-bm-pay="${it.id}">[ ${glyph("yes")} ]</button> <button type="button" class="bm-btn" data-bm-no>[ ${glyph("no")} ]</button>`
    : `<button type="button" class="bm-btn" data-bm-order="${it.id}" ${can ? "" : "disabled"}>+[ ${glyph("order")} ]+</button>${can ? "" : ` ${dimSome(glyph("not enough yomi"))}`}`}</div></div>`;
  }).join("");
  s.out.innerHTML = `${dimSome(glyph("> listing available transactions..."))}
${dimSome(`¥ΘΜΙ :: ${yomi}`)}
${s.error ? `<span class="bm-err">${esc(glyph(s.error))}</span>\n` : ""}${items}${orders.length ? `\n${dimSome(glyph("> open orders"))}\n${orders.map((o) => `${dimSome(`[${glyph(o.name)}]`)} ${dimSome(status[o.status] || "")}${o.status === "told" ? `\n   ${esc(o.drop.time)} :: ${esc(o.drop.place)}` : ""}`).join("\n")}` : ""}`;
  typeOut(s.out);
}

// Every screen types itself out like the intro (Jason, 2026-12-01): the
// screen is built, emptied, then its text comes back a character at a time,
// with pictures and boxes appearing as the typing reaches them.
let typing = 0;
async function typeOut(root, speed = 9) {
  const run = ++typing;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const steps = [];
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) { if (child.nodeValue) { steps.push({ text: child, full: child.nodeValue }); child.nodeValue = ""; } }
      else if (child.nodeType === 1) {
        if (child.matches("img, canvas, .bm-item")) { steps.push({ show: child }); child.style.visibility = "hidden"; }
        walk(child);
      }
    }
  };
  walk(root);
  let n = 0;
  for (const st of steps) {
    if (run !== typing || !bm) return;
    if (st.show) { st.show.style.visibility = ""; continue; }
    for (const ch of [...st.full]) {
      if (run !== typing || !bm) { st.text.nodeValue = st.full; return; }
      st.text.nodeValue += ch;
      if (ch.trim() && n++ % 2 === 0) sound.terminalTink?.();
      if (ch.trim()) await sleep(speed);
    }
  }
}

function onClick(e) {
  const s = bm;
  if (!s) return;
  const t = e.target.closest("button");
  if (!t) return;
  if (t.matches("[data-bm-yes]")) { s.view = "list"; sound.blip?.(660); renderList(); return; }
  if (t.matches("[data-bm-order]")) { s.confirm = t.dataset.bmOrder; s.error = ""; renderList(); return; }
  if (t.matches("[data-bm-no]")) { s.confirm = null; renderList(); return; }
  if (t.matches("[data-bm-pay]")) {
    const it = bmItem(t.dataset.bmPay);
    if (!it) return;
    t.disabled = true;
    s.adapter.buy(it.id);
  }
}
