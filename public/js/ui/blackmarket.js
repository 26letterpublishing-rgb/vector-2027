// The Black Market terminal (Jason, 2026-12-01; dealers, listings and Insight
// 2026-12-06, from the approved preview): an old green IBM-style screen.
// Nonsense types out, the red-eyed skull draws in among ASCII noise, then
// "access available transactions Y/N?". Y lists 8 items, each sold by its own
// dealer. Only the dealer's own pictures use red.
//
// openBlackMarket(adapter) where adapter = {
//   character()          the shopper's view: yomi, bm, bmOrders, bmRoom, bmKnown, bmSignals
//   buy(itemId)          send the order; answer with blackMarketRefresh / blackMarketError
//   insight(dealer, attr) ask for the Insight check (INT + Psychology / PER + Intuition)
//   burn(dealer)         mark a dealer burned
//   opened(), closed()   listings change only while it's closed
// }
import { bmItem, bmPrice, glyph as glyphOf } from "../engine/blackmarket.js";
import { runDealerWave } from "./dealerwave.js"; // Signal Hunter: Signal to Noise
import { skillLevel } from "../engine/rules.js";
import { aftermarketLine } from "../engine/aftermarket.js"; // Black Courier: Aftermarket
import { BM_WEAPONS } from "../engine/bmweapondefs.js";
import { ITEM_ART, pixelURL } from "./bmart.js";
import { openModal } from "./playerui.js";
import { SLOT_NAMES, pointText } from "../engine/armor.js";
import { sound } from "./sound.js";
import { ammoFit } from "../engine/ammofor.js";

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
// The same skull with other colors and no background (Black Market tasks on The Network, ui/netsection.js).
export function skullPixels(bone, eyes) {
  const part = (want) => ART.skull.flatMap((row, y) => [...row].map((ch, x) => (ch === want ? `<rect x="${x}" y="${y}" width="1.03" height="1.03"/>` : ""))).join("");
  return `<svg viewBox="0 0 16 ${ART.skull.length}" shape-rendering="crispEdges" aria-hidden="true"><g fill="${bone}">${part("#")}</g><g class="nwbm-eye" fill="${eyes}">${part("R")}</g></svg>`;
}
// A Black Market item's picture (every item has its own; Jason, 2026-12-06).
export const bmArtURL = (name, px = 5) => pixelURL(ITEM_ART[name] || ART.eye, px);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const NOISE = "/\\-()[]+*#%=~:;<>|^";
const noise = (n) => Array.from({ length: n }, () => NOISE[Math.floor(Math.random() * NOISE.length)]).join("");
// 0-2 letters per line in a darker green (the boot lines).
function dimSome(line) {
  if (clear) return esc(line);
  const chars = [...line];
  const letters = chars.map((c, i) => (/\p{L}/u.test(c) ? i : -1)).filter((i) => i >= 0);
  const pick = new Set();
  const n = Math.floor(Math.random() * 3);
  for (let k = 0; k < n && letters.length; k++) pick.add(letters[Math.floor(Math.random() * letters.length)]);
  return chars.map((c, i) => (pick.has(i) ? `<span class="bm-d">${esc(c)}</span>` : esc(c))).join("");
}
// Glitch text (Jason, 2026-12-06): about 1 letter in 5 becomes a lookalike and
// a few go dim. Seeded by the text, its place on the screen and a salt that's
// new each visit: every "ORDER" differs, but redraws don't jitter.
let glitchSalt = 1, glitchN = 0;
function glitch(s) {
  if (clear) return esc(String(s).toUpperCase());
  let seed = [...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, (glitchSalt + 7919 * glitchN++) >>> 0);
  for (let i = 0; i < 3; i++) seed = (seed * 1103515245 + 12345) >>> 0;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  return [...String(s).toUpperCase()].map((ch) => {
    if (!/[A-Z]/.test(ch)) return esc(ch);
    const r = rnd();
    if (r < 0.2) return esc(glyph(ch));
    if (r < 0.26) return `<span class="bm-d">${esc(ch)}</span>`;
    return ch;
  }).join("");
}
const g = glitch;
// Easter egg (Jason, 2026-12-08): "If a player gets Computers 5, the Black Market is no longer glitchy." No card, no
// mention anywhere: the terminal just reads clean (no lookalike letters, no dimmed letters).
let clear = false;
const glyph = (s) => (clear ? String(s).toUpperCase() : glyphOf(s));
const BOOT_CLEAR = [
  "//[0x7F3A] HANDSHAKE ..... OK",
  "ROUTING THROUGH 9 RELAYS :: EST 0.31s",
  "SYS+E[M] FORGET.EXE /q /S -NOLOG",
  "SIGNATURE MATCH ¥ :: ++TRUST_NO_ONE++",
  "[=====---] DECRYPTING LEDGER",
  "[========] OK",
];
const BOOT = [
  "//[0x7F3A] ΗΛΝÐЅΗΛҜΣ ..... ΘҜ",
  "ЯΘЦΓΙΝG ΓΗЯΘЦGΗ 9 ЯΣΛУЅ :: ΣЅΓ 0.31s",
  "Ѕ±Ѕ+Σ[М] Ƒ0ЯGΣΓ.ΣΧΣ /q /Ѕ -ΝΘĿΘG",
  "ЅΙGΝΛΓЦЯΣ ΜΛΓСΗ ¥ :: ++ΓЯЦЅΓ_ΝΘ_ΘΝΣ++",
  "[=====---] ÐΣСЯУΡΓΙΝG ĿΣÐGΣЯ",
  "[========] ΘҜ",
];

let bm = null; // { layer, out, adapter, lines, view, error, confirm, alive, seen, revealed, typed }

export function openBlackMarket(adapter) {
  closeBlackMarket();
  try { clear = skillLevel(adapter.character() || {}, "Computers") >= 5; } catch { clear = false; }
  const layer = document.createElement("div");
  layer.className = "bm-app";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", "Black Market");
  layer.innerHTML = `<button type="button" class="bm-x" aria-label="Disconnect">[Χ]</button><div class="bm-screen"><pre class="bm-out"></pre></div>`;
  document.body.append(layer);
  document.body.classList.add("bm-on"); // popups (Insight) show above the terminal
  bm = { layer, out: layer.querySelector(".bm-out"), adapter, lines: [], view: "boot", error: "", confirm: null, alive: true, seen: null, revealed: {}, typed: false };
  layer.querySelector(".bm-x").addEventListener("click", closeBlackMarket);
  layer.addEventListener("click", onClick);
  adapter.opened?.();
  const mine = bm;
  runDealerWave(bm.out, () => mine.alive, sound);
  boot(bm);
}
export function closeBlackMarket() {
  if (!bm) return;
  bm.alive = false;
  bm.adapter.closed?.();
  const layer = bm.layer;
  layer.classList.add("closing");
  setTimeout(() => { layer.remove(); if (!document.querySelector(".bm-app")) document.body.classList.remove("bm-on"); }, 220);
  bm = null;
}
export const blackMarketOpen = () => Boolean(bm);
// The GM's computer answered (an order booked, a drop told, a read done).
export function blackMarketRefresh() { if (bm && bm.view === "list") { bm.confirm = null; renderList(); } }
export function blackMarketError(text) { if (!bm) return false; bm.error = text; bm.confirm = null; if (bm.view === "list") renderList(); return true; }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function type(s, text, speed) {
  let shown = "";
  for (const c of [...text]) {
    if (!s.alive) return;
    shown += c;
    if (speed && c.trim()) sound.terminalTink?.();
    s.out.innerHTML = s.lines.join("\n") + (s.lines.length ? "\n" : "") + esc(shown) + '<span class="bm-cur"></span>';
    await sleep(speed + Math.random() * 25);
  }
  s.lines.push(dimSome(text));
}
function skullBlock(shown) {
  const h = ART.skull.length * PX, rows = Math.round(h / 19);
  const col = () => esc(Array.from({ length: Math.round(rows * shown) }, () => noise(6)).join("\n"));
  return `<span class="bm-skullrow"><span class="bm-nz bm-d">${col()}</span><img class="bm-skull" src="${pixelURL(ART.skull, PX)}" width="${16 * PX}" height="${h}" alt="" style="clip-path:inset(0 0 ${Math.round((1 - shown) * 100)}% 0)"><span class="bm-nz bm-d">${col()}</span></span>`;
}
async function boot(s) {
  const quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const speed = (n) => (quick ? 0 : n);
  sound.blip?.(220);
  await type(s, glyph("░▒▓ secure link :: established ▓▒░"), speed(30));
  for (const l of clear ? BOOT_CLEAR : BOOT) await type(s, l, speed(14));
  s.lines.push("", "");
  for (let r = 1; r <= ART.skull.length && s.alive; r++) {
    s.lines[s.lines.length - 1] = skullBlock(r / ART.skull.length);
    s.out.innerHTML = s.lines.join("\n");
    if (/[#R]/.test(ART.skull[r - 1])) sound.skullRow?.(r / ART.skull.length);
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

// What the player knows about a dealer: the warning if burned; after Insight,
// their honesty (a success or a Dealer Directory) or "???" (a failure), with a
// white flash the moment it first appears (Jason, 2026-12-06).
function dealerTag(s, c, name) {
  const burned = (c.bmRoom?.burned || []).includes(name) ? ` <span class="bm-burned">${g("⚠ burned")}</span>` : "";
  const read = c.bm?.reads?.[name];
  const known = c.bmKnown?.[name];
  const shown = s.seen.has(name) || s.revealed[name];
  let label = "";
  if (shown && (known || read)) {
    const since = s.revealed[name] ? Date.now() - s.revealed[name] : Infinity;
    const flash = since < 1600 ? ` bm-flash" style="animation-delay:-${since}ms` : "";
    label = known ? ` <span class="bm-honesty${flash}">${esc(known.honesty)} · cheat ${known.cheat}%</span>` : ` <span class="bm-honesty${flash}">???</span>`;
  }
  return `<span class="bm-dealer">@${esc(name)}</span>${burned}${label}`;
}
// Signal to Noise (Signal Hunter): tap a dealer to tune in to their live signal, one at a time; more static = likelier
// to cheat you (ui/dealerwave.js draws and plays it).
function waveHTML(s, c, listing) {
  const noise = c.bmSignals?.[listing.dealer];
  if (noise == null) return "";
  const on = s.tuned === listing.id;
  const line = on ? `\n<span class="bm-wave" role="img" aria-label="${noise <= 2 ? "a clean signal" : noise < 8 ? "a signal with some static" : "heavy static"}"><canvas data-wave="${esc(listing.dealer)}" data-noise="${noise}"></canvas></span>` : "";
  return ` <button type="button" class="bm-btn" data-bm-tune="${esc(listing.id)}" aria-pressed="${on}">[ ${g(on ? "tune out" : "tune in")} ]</button>${line}`;
}
const knownNames = (c) => new Set([...Object.keys(c.bm?.reads || {}), ...Object.keys(c.bmKnown || {})]);
// A new read shows (and flashes) once nothing covers the screen.
function watchReveals(s, c) {
  const fresh = [...knownNames(c)].filter((n) => !s.seen.has(n) && !s.revealed[n] && !s.waiting?.has(n));
  if (!fresh.length) return;
  s.waiting ||= new Set();
  for (const n of fresh) s.waiting.add(n);
  const covered = () => document.querySelector(".modal-layer, .vector-modal") || !document.getElementById("diceRollShell")?.hidden;
  const tick = () => {
    if (bm !== s) return;
    if (covered()) { setTimeout(tick, 150); return; }
    for (const n of s.waiting) s.revealed[n] = Date.now();
    s.waiting.clear();
    renderList(true);
  };
  setTimeout(tick, 300);
}

const STATUS = { placed: "paid :: waiting for drop info", scheduled: "paid :: waiting for drop info", told: "drop set :: go get it" };
function ordersHTML(c) {
  const orders = c.bmOrders || [];
  if (!orders.length) return "";
  const burned = c.bmRoom?.burned || [];
  const rows = orders.slice().reverse().map((o) => {
    const head = `${g(`[${o.name}]`)}${o.dealer ? ` ${dealerTag(bm, c, o.dealer)}` : ""}`;
    if (o.status === "told") return `${head}\n   ${g(STATUS.told)}\n   ${esc(o.drop.time)} :: ${esc(o.drop.place)}`;
    if (o.status !== "done") return `${head}\n   ${g(STATUS[o.status] || "")}`;
    const burn = o.scam && o.dealer && !burned.includes(o.dealer) ? `  <button type="button" class="bm-btn" data-bm-burn="${esc(o.dealer)}">[ ${g("mark burned")} ]</button>` : "";
    // Aftermarket (Black Courier): a lucky weapon's buffs, once it's picked up.
    const am = o.aftermarket ? `\n   <span class="bm-am" data-no-tint>aftermarket :: ${esc(aftermarketLine(o.name, o.aftermarket, BM_WEAPONS[bmItem(o.itemId)?.weapon]).toLowerCase())}</span>` : "";
    return `${head}\n   ${g(o.result || "")}${burn}${am}`;
  });
  return `\n${g("> orders")}\n${rows.join("\n")}\n`;
}

// What the ammo is for, and whether one of your guns takes it (Jason, 2026-12-08).
function fitLine(type, c) {
  const fit = ammoFit(type, c?.items ? c : null);
  return `<span class="bm-fit${c?.items && !fit.mine.length ? " none" : ""}">${esc(fit.text)}</span>`;
}

function itemHTML(s, c, listing) {
  const it = bmItem(listing.id);
  if (!it) return "";
  const price = bmPrice(it, listing.dealer);
  const yomi = Math.floor(c.yomi || 0);
  const can = yomi >= price;
  const asking = s.confirm === it.id;
  const buy = asking
    ? `${g(`pay ¥${price}? `)}<button type="button" class="bm-btn" data-bm-pay="${it.id}">[ ${g("yes")} ]</button> <button type="button" class="bm-btn" data-bm-no>[ ${g("no")} ]</button>`
    : `<button type="button" class="bm-btn" data-bm-order="${it.id}" ${can ? "" : "disabled"}>+[ ${g("order")} ]+</button>${can ? "" : ` <span class="bm-d">${g("not enough yomi")}</span>`}`;
  // Insight: a small button in the app's own look, not the terminal's (Jason, 2026-12-06).
  const read = c.bm?.reads?.[listing.dealer] || s.asked?.has(listing.dealer);
  const insight = read ? "" : `<button type="button" class="bm-insight" data-bm-insight="${esc(listing.dealer)}">Insight</button>`;
  const fresh = listing.fresh ? ` <span class="bm-honesty">${g("new")}</span>` : "";
  return `<div class="bm-item">${insight}<img class="bm-art" src="${bmArtURL(it.name)}" alt="">
<div>${g(it.name)}${fresh}
${g("price")} :: ¥ ${price}${price !== it.price ? ` <span class="bm-d">(${g("list")} ¥${it.price})</span>` : ""}
${g("seller")} :: ${dealerTag(s, c, listing.dealer)}${waveHTML(s, c, listing)}
<span class="bm-d">${esc(it.text)}</span>${it.kind === "ammo" ? `
${fitLine(it.ammo, c)}` : ""}${it.kind === "wear" ? `
${g(SLOT_NAMES[it.slot].toLowerCase())} :: ${it.armor.map(pointText).join(" ")}` : ""}
${buy}</div></div>`;
}

function renderList(instant = false) {
  const s = bm;
  if (!s) return;
  const c = s.adapter.character() || {};
  // Reads known when the list first showed don't flash.
  if (!s.seen) s.seen = knownNames(c);
  watchReveals(s, c);
  glitchN = 0;
  const showing = c.bm?.showing || [], mechs = c.bm?.mechs || [];
  s.out.innerHTML = `${g("> listing available transactions...")}
¥${g("omi")} :: ${Math.floor(c.yomi || 0)}
${s.error ? `<span class="bm-err">${esc(s.error)}</span>\n` : ""}${ordersHTML(c)}${mechs.length ? `${g("> mechs")}\n${mechs.map((l) => itemHTML(s, c, l)).join("")}\n${g("> everything else")}\n` : ""}${showing.length ? showing.map((l) => itemHTML(s, c, l)).join("") : g("connecting...")}`;
  // The first time, it types itself out like the intro; after that, redraws are instant*.
  if (!s.typed && !instant && showing.length) { s.typed = true; typeOut(s.out); }
}

// Every screen types itself out like the intro (Jason, 2026-12-01): the
// screen is built, emptied, then its text comes back, a few characters at a
// time, with pictures and boxes appearing as the typing reaches them.
let typing = 0;
async function typeOut(root, speed = 9, perTick = 6) {
  const run = ++typing;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const steps = [];
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) { if (child.nodeValue) { steps.push({ text: child, full: child.nodeValue }); child.nodeValue = ""; } }
      else if (child.nodeType === 1) {
        if (child.matches("img, canvas, .bm-item, .bm-insight, .bm-wave")) { steps.push({ show: child }); child.style.visibility = "hidden"; }
        walk(child);
      }
    }
  };
  walk(root);
  let n = 0;
  const finish = () => { for (const st of steps) { if (st.show) st.show.style.visibility = ""; else st.text.nodeValue = st.full; } };
  for (const st of steps) {
    if (run !== typing || !bm || !root.isConnected) return finish();
    if (st.show) { st.show.style.visibility = ""; continue; }
    const chars = [...st.full];
    for (let i = 0; i < chars.length; i += perTick) {
      if (run !== typing || !bm || !root.isConnected) return finish();
      const part = chars.slice(i, i + perTick).join("");
      st.text.nodeValue += part;
      if (part.trim() && n++ % 2 === 0) sound.terminalTink?.();
      if (part.trim()) await sleep(speed);
    }
  }
}

// Insight (Jason, 2026-12-06): pick the read in the app's standard card; the
// GM's computer sends back the standard check popup, labelled "Insight".
function insightPopup(s, dealer) {
  if (document.querySelector(".modal-layer, .vector-modal")) return;
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in" style="--attr:#4ade80" role="dialog" aria-label="Insight">
      <div class="kicker">Insight</div>
      <h2>Read @${esc(dealer)}</h2>
      <p>Which do you use? Once per dealer per session.</p>
      <div class="confirm-actions">
        <button class="menu-btn primary" data-attr="INT" type="button">INT + Psychology</button>
        <button class="menu-btn primary" data-attr="PER" type="button">PER + Intuition</button>
      </div>
      <div class="confirm-actions"><button class="menu-btn" data-cancel type="button">Not now</button></div>
    </div>`);
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  layer.querySelector("[data-cancel]").addEventListener("click", close);
  layer.querySelectorAll("[data-attr]").forEach((b) => b.addEventListener("click", () => {
    sound.blip?.(1046);
    close();
    (s.asked ||= new Set()).add(dealer); // the button goes while the check is out
    renderList(true);
    s.adapter.insight(dealer, b.dataset.attr);
  }));
}

function onClick(e) {
  const s = bm;
  if (!s) return;
  const t = e.target.closest("button");
  if (!t) return;
  sound.unlock?.();
  if (t.matches("[data-bm-yes]")) { s.view = "list"; glitchSalt = Math.floor(Math.random() * 1e9); sound.blip?.(660); renderList(); return; }
  if (t.matches("[data-bm-tune]")) { s.tuned = s.tuned === t.dataset.bmTune ? null : t.dataset.bmTune; sound.terminalTink?.(); renderList(true); return; }
  if (t.matches("[data-bm-insight]")) { insightPopup(s, t.dataset.bmInsight); return; }
  if (t.matches("[data-bm-order]")) { s.confirm = t.dataset.bmOrder; s.error = ""; renderList(true); return; }
  if (t.matches("[data-bm-no]")) { s.confirm = null; renderList(true); return; }
  if (t.matches("[data-bm-burn]")) { t.disabled = true; s.adapter.burn(t.dataset.bmBurn); return; }
  if (t.matches("[data-bm-pay]")) {
    const it = bmItem(t.dataset.bmPay);
    if (!it) return;
    t.disabled = true;
    sound.blip?.(520);
    s.adapter.buy(it.id);
  }
}

// "This item is counterfeit!" (Jason, 2026-12-06), with its own sound: a
// falling, buzzing "wah-wah" with a crunch.
export function showCounterfeit(name) {
  sound.uiTone?.(440, 0.22, 0.12, "sawtooth", 330);
  setTimeout(() => sound.uiTone?.(330, 0.22, 0.12, "sawtooth", 247), 230);
  setTimeout(() => sound.uiTone?.(247, 0.6, 0.14, "sawtooth", 98), 460);
  setTimeout(() => sound.uiTone?.(80, 0.5, 0.1, "square", 40), 470);
  const wrap = document.createElement("div");
  wrap.className = "bm-card-wrap";
  glitchN = 0;
  wrap.innerHTML = `<div class="bm-card" role="alertdialog" aria-label="This item is counterfeit!">${skullSVG()}<h3>${g("this item is counterfeit!")}</h3><p>${esc(name)} ${g("is a fake. it doesn't work.")}</p><button type="button">${g("ok")}</button></div>`;
  wrap.querySelector("button").addEventListener("click", () => wrap.remove());
  document.body.append(wrap);
  wrap.querySelector("button").focus();
}

