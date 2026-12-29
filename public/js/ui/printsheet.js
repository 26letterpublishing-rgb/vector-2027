// Printable character sheet (US Letter, 8.5 × 11, two sides), plus the
// Export / Load buttons' file helpers. The layout follows the idea of
// Spaceship Architect's printable sheet (a new page opens and prints) but is
// drawn from scratch for Vector, portrait, black ink on white with a little
// colour.
//
// Side 1: who the character is, Attributes, vitals, Skills, resources.
// Side 2: Network ID (only what the player can see) and lined notes.
// Hidden Attributes don't print at all (the sheet never tells a player more
// than the app does).
import { ATTRIBUTES, ATTRIBUTE_NAMES, CONFIG } from "../engine/config.js";
import { attributeDice, attributeRating, hpThreshold, decisionFillSeconds, commandWindowSeconds, moveSpeed, travelSeconds, corePenalty, strengthMultiplier } from "../engine/rules.js";
import { ID_FIELDS, NETWORK_STATS, playerNetworkView, silhouetteFor } from "../engine/network.js";
import { characterFile, characterFileName, readCharacterFile } from "../engine/charfile.js";
import { wornItems, catalogItem, colorName } from "../engine/shop.js";
import { ARMOR_SLOTS, SLOT_NAMES } from "../engine/armor.js";
import { ATTRIBUTE_COLORS } from "./attrcolors.js";
import { portraitHTML } from "./networkprofile.js";
import { escapeHtml } from "./history.js";

const PHYSICAL = ["STR", "DEX", "HTH", "WIL"];
const MENTAL = ["INT", "PER", "CHA", "REA"];
const fmt = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toString();
const blank = (v) => (v == null || v === "" ? "&nbsp;" : escapeHtml(v));

// A die outline by its number of sides, with the label inside.
function dieSVG(sides, color) {
  const shapes = {
    4: "50,6 94,88 6,88",
    6: "10,10 90,10 90,90 10,90",
    8: "50,4 96,50 50,96 4,50",
    10: "50,4 92,40 74,94 26,94 8,40",
    12: "50,4 88,22 96,62 70,94 30,94 4,62 12,22",
  };
  const points = shapes[sides] || shapes[6];
  return `<svg class="die" viewBox="0 0 100 100" aria-hidden="true"><polygon points="${points}" fill="#f1f1ef" stroke="${color}" stroke-width="7" stroke-linejoin="round"/><text x="50" y="${sides === 4 ? 72 : 62}" text-anchor="middle">d${sides}</text></svg>`;
}

// Only revealed Attributes print (Jason, 2026-11-28: no "Unrevealed" cards).
// The panel always keeps room for nine: the eight plus Null, a hidden 9th
// Attribute that comes later (printed here once a character has it).
const SHEET_ORDER = [...PHYSICAL, ...MENTAL, "NUL"];
function attributeCard(c, key) {
  const color = ATTRIBUTE_COLORS[key] || "#9ca3af";
  const dice = attributeDice(c, key).map((s) => dieSVG(s, color)).join("");
  return `<article class="attr" style="--accent:${color}"><div class="attr-bar"></div>
    <div class="attr-body"><div class="attr-name">${ATTRIBUTE_NAMES[key] || "Null"} <small>${key}</small></div><div class="dice">${dice}</div></div>
    <div class="attr-rating"><span>Rating</span><b>${attributeRating(c, key)}</b></div></article>`;
}

// HP marks; the ones already lost (from the end) print filled in.
function marks(count, remaining, cls) {
  return Array.from({ length: count }, (_, i) => `<span class="${cls}${i >= remaining ? " lost" : ""}"></span>`).join("");
}

// The real Vector logo in white (Jason, 2026-12-29). Each page needs its own mask id.
const logo = (id) => `<svg class="mark" xmlns="http://www.w3.org/2000/svg" viewBox="-30 -57 593 203" role="img" aria-label="Vector"><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-40" y="-40" width="200" height="200"><rect x="-40" y="-40" width="200" height="200" fill="#fff"/><path d="M43.2 60 L44.9 60 L48.9 133 L47.1 133 Z" fill="#000"/></mask></defs><g fill="#fff" fill-rule="evenodd" transform="skewX(-10)"><g transform="translate(-6 -30) skewX(-18) scale(1.3)"><g mask="url(#${id})"><path d="M-8 -16 L26 2 L44 66 L64 4 L96 -8 L58 102 L48 132 L38 102 Z"/></g><path d="M-8 -16 L96 -8 L89.6 -5.6 L-3.46 -13.6 Z"/></g><path transform="translate(92 0)" d="M2 0 L92 -4 L84 20 L34 22 L32 40 L70 38 L64 60 L30 62 L28 78 L84 76 L76 100 L-6 102 Z"/><path transform="translate(184 0)" d="M8 0 L92 -4 L84 22 L36 24 L28 76 L76 74 L68 100 L-4 102 Z"/><path transform="translate(276 0)" d="M-6 -2 L102 -16 L90 14 L62 16 L52 102 L42 136 L30 104 L36 18 L6 20 Z"/><g transform="translate(368 0) skewX(10)"><circle cx="36" cy="51" r="53"/></g><path transform="translate(460 0)" d="M0 0 L80 -8 L98 10 L90 46 L72 56 L106 128 L68 104 L46 62 L32 63 L26 106 L-8 118 Z M36 20 L72 16 L68 40 L34 43 Z"/></g></svg>`;
export function buildPrintSheet(c, { player = "", room = "" } = {}) {
  const name = c.name || "Unnamed";
  const threshold = hpThreshold(c);
  const lostS = CONFIG.stabilityMarks - (c.hp?.stability ?? CONFIG.stabilityMarks);
  const lostC = CONFIG.coreMarks - (c.hp?.core ?? CONFIG.coreMarks);
  const exMax = c.exertion?.max || 0;
  const strShown = c.attributes?.STR?.visible;
  const spriteUrl = new URL(`assets/sprites/${encodeURIComponent(c.sprite || "Commuter")}-256x64.png`, location.href).href;
  const skills = Object.entries(c.skills || {}).filter(([, l]) => l > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const net = playerNetworkView(c.network || { vectorScore: 35 });
  const p = c.profile || {};
  const leaked = Boolean(net.ratings);
  const worn = wornItems(c);
  const created = c.created ? new Date(c.created).toLocaleDateString() : "";

  const vital = (label, value, note = "") => `<div class="stat"><span>${label}</span><b>${value}</b>${note ? `<small>${note}</small>` : ""}</div>`;
  const resources = [
    `<div class="res"><span>XP to spend</span><b class="pencil">${c.xp || 0}</b></div>`,
    `<div class="res"><span>XP spent</span><b>${c.xpSpent || 0}</b></div>`,
    `<div class="res"><span>Karma</span><b class="pencil">${c.karma || 0}</b></div>`,
  ].join("");
  const reverence = c.reverenceUnlocked
    ? `<div class="track-label"><span>Reverence</span><span>${c.reverence || 0} / 10 · spend 2 to reroll</span></div><div class="rev-track">${Array.from({ length: 10 }, (_, i) => `<span class="${i < (c.reverence || 0) ? "on" : ""}"></span>`).join("")}</div>`
    : "";
  const list = (items, empty) => (items.length ? `<ul>${items.map((t) => `<li>${t}</li>`).join("")}</ul>` : `<p class="empty">${empty}</p>`);
  const items = (c.items || []).map((i) => `${escapeHtml(i.name)}${i.amount > 1 ? ` ×${i.amount}` : ""}`);
  const abilities = (c.abilities || []).map((a) => `${escapeHtml(a.name)}${a.milestone ? ` <small>(milestone ${a.milestone})</small>` : ""}`);
  // Long lists: the first ones on side 1, the rest on side 2 above the notes.
  const SIDE_1 = 14, more = abilities.length > SIDE_1 || items.length > SIDE_1;
  const skillRows = skills.map(([s, l]) => `<div class="skill"><span>${escapeHtml(s)}</span><b>${l}</b></div>`).join("");
  // Blank lines to pencil in new Skills; long lists switch to 3 tighter columns.
  const spareSkills = Array.from({ length: Math.max(0, (skills.length > 20 ? 0 : 14) - skills.length) + (skills.length > 20 ? 0 : 4) }, () => `<div class="skill spare"><span></span><b></b></div>`).join("");
  const skillDensity = skills.length > 20 ? "dense" : "";
  const rating = (s) => `<div class="net-row"><span>${s.label}</span><div class="net-bar"><i style="width:${(net.ratings[s.key] || 0) * 10}%"></i></div><b>${net.ratings[s.key] || 0}</b></div>`;

  return `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(name)} · Vector character sheet</title>
<style>
  @page { size: Letter portrait; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; color: #15121a; background: #6b6670; font-family: "Segoe UI", Arial, Helvetica, sans-serif; }
  body { padding: 20px 0; }
  .toolbar { width: 8.5in; margin: 0 auto 12px; display: flex; justify-content: flex-end; gap: 8px; }
  .toolbar button { min-height: 38px; padding: 0 18px; border: 0; border-radius: 999px; color: #fff; background: #c2187a; font-weight: 800; font-size: 14px; cursor: pointer; }
  .page { width: 8.5in; height: 11in; margin: 0 auto 20px; padding: .4in .42in .34in; background: #fff; box-shadow: 0 8px 30px rgba(0,0,0,.45); display: flex; flex-direction: column; gap: .12in; overflow: hidden; break-after: page; }
  .page:last-of-type { break-after: auto; }
  .head { display: grid; grid-template-columns: auto 1fr auto; gap: .14in; align-items: stretch; border: 2px solid #15121a; }
  .brand { background: #15121a; color: #fff; padding: .08in .16in; display: grid; align-content: center; }
  .brand .mark { display: block; width: 1.75in; height: auto; }
  .brand span { font-size: 6.5pt; letter-spacing: .3em; margin-top: 2px; color: #fff; text-align: center; }
  .brand span i { color: #ff3fa4; font-style: normal; }
  .who { padding: .06in 0; display: grid; align-content: center; min-width: 0; }
  .who small { font-size: 6.5pt; letter-spacing: .2em; text-transform: uppercase; color: #6b6670; font-weight: 800; }
  .who h1 { margin: 0; font-size: 22pt; line-height: 1.05; text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .who .line { font-size: 9pt; color: #3a3540; }
  .portrait { display: flex; align-items: center; gap: .08in; padding: 0 .12in; border-left: 1px solid #bbb; }
  .sprite { width: .82in; height: .82in; background-size: 400% 100%; background-position: 0 0; image-rendering: pixelated; border-radius: 8px; border: 3px solid var(--atb); }
  .meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: .04in .14in; }
  .field { border-bottom: 1px solid #9a96a0; min-width: 0; }
  .field span, .stat span, .res span, .track-label, .panel h2 small { font-size: 6.5pt; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #6b6670; }
  .field b { display: block; font-size: 10pt; min-height: 15pt; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .panel { border: 1.5px solid #15121a; border-radius: 6px; overflow: hidden; display: flex; flex-direction: column; flex-shrink: 0; }
  .grid2 .panel { flex-shrink: 1; }
  .panel h2 { margin: 0; padding: 4px 9px; font-size: 9pt; letter-spacing: .18em; text-transform: uppercase; color: #fff; background: #15121a; display: flex; justify-content: space-between; align-items: center; }
  .panel h2 small { color: #cfc8d6; letter-spacing: .08em; }
  .panel .body { padding: 7px 9px; flex: 1; min-height: 0; }
  /* Three by three: room for all nine Attributes (the eight + Null) at any time. */
  .attrs { display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, .62in); gap: 6px 8px; }
  .attr { display: grid; grid-template-columns: 6px 1fr auto; border: 1px solid #9a96a0; border-radius: 5px; overflow: hidden; }
  .attr-bar { background: var(--accent, #ddd); }
  .attr-body { padding: 4px 7px; min-width: 0; }
  .attr-name { font-weight: 900; font-size: 10.5pt; text-transform: uppercase; letter-spacing: .04em; }
  .attr-name small { font-size: 7pt; color: #6b6670; margin-left: 3px; }
  .dice { display: flex; gap: 4px; margin-top: 3px; }
  .die { width: .3in; height: .3in; }
  .die text { font: 900 26px Arial, sans-serif; fill: #15121a; }
  .attr-rating { display: grid; place-items: center; align-content: center; padding: 0 9px; border-left: 1px solid #ccc; text-align: center; }
  .attr-rating span { font-size: 6pt; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #6b6670; }
  .attr-rating b { font-size: 20pt; line-height: 1; min-width: .36in; }
  .grid2 { display: grid; grid-template-columns: 1.15fr 1fr; gap: .12in; min-height: 0; flex: 1; }
  .marks { display: flex; flex-wrap: wrap; gap: 4px; margin: 3px 0 4px; }
  .mark-s { width: 15px; height: 15px; border: 2px solid #15121a; border-radius: 50%; position: relative; }
  .mark-c { width: 15px; height: 15px; border: 2px solid #15121a; border-radius: 2px; position: relative; }
  .mark-c::before, .mark-c::after { content: ""; position: absolute; left: 50%; top: 50%; width: 9px; height: 1.6px; background: #15121a; opacity: .35; }
  .mark-c::before { transform: translate(-50%, -50%) rotate(45deg); } .mark-c::after { transform: translate(-50%, -50%) rotate(-45deg); }
  .lost { background: #15121a; } .lost::before, .lost::after { background: #fff; opacity: 1; }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px 10px; }
  .stat { border-bottom: 1px solid #ccc; padding-bottom: 2px; }
  .stat b { display: block; font-size: 12pt; }
  .stat small { display: block; font-size: 6.5pt; color: #6b6670; }
  .ex-track { display: flex; gap: 4px; margin: 3px 0 6px; }
  .ex-track span { width: 20px; height: 13px; border: 2px solid #b8860b; border-radius: 7px; }
  .ex-track span.lost { background: #fff; } .ex-track span:not(.lost) { background: #ffd76a; }
  .track-label { display: flex; justify-content: space-between; margin-top: 6px; }
  .rev-track { display: flex; gap: 3px; margin-top: 3px; }
  .rev-track span { width: 12px; height: 22px; border: 1.5px solid #4b5563; background: #fff; border-radius: 2px; }
  .rev-track span.on { background: linear-gradient(#e5e7eb, #9ca3af); }
  .skills { columns: 2; column-gap: 12px; }
  .skill { display: flex; justify-content: space-between; align-items: end; border-bottom: 1px dotted #9a96a0; font-size: 9.5pt; padding: 3px 0 1px; break-inside: avoid; min-height: 17pt; }
  .skill b { font-size: 11pt; min-width: .3in; text-align: right; }
  .skills.dense { columns: 3; column-gap: 8px; }
  .skills.dense .skill { font-size: 7.5pt; min-height: 12.5pt; padding: 1px 0 0; }
  .skills.dense .skill b { font-size: 8.5pt; min-width: .16in; }
  .res-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px 10px; }
  .res { border-bottom: 1px solid #ccc; } .res b { display: block; font-size: 13pt; }
  .lists { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 6px; font-size: 9pt; }
  .lists h3 { margin: 0 0 2px; font-size: 7pt; letter-spacing: .14em; text-transform: uppercase; color: #6b6670; }
  .lists ul { margin: 0; padding-left: 14px; }
  .lists.many { font-size: 7pt; line-height: 1.15; } .lists.many ul { columns: 2; column-gap: 12px; padding-left: 10px; }
  .lists.more-lists { font-size: 6.5pt; } .lists.more-lists ul { columns: 3; } .head, .foot { flex-shrink: 0; } .empty { margin: 0; color: #8a8590; font-style: italic; }
  .net-card { display: grid; grid-template-columns: 1.7in 1fr; gap: .16in; }
  .sil { border: 1.5px solid #15121a; border-radius: 6px; background: #0e1a12; display: grid; place-items: center; padding: 6px; }
  .sil svg, .sil .portrait { width: 100%; height: auto; }
  .sil .portrait { image-rendering: pixelated; }
  .id-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px 12px; align-content: start; }
  .score { display: flex; align-items: baseline; gap: 10px; margin-top: 8px; padding-top: 6px; border-top: 1px solid #ccc; }
  .score b { font-size: 24pt; color: #15803d; } .score span { font-size: 8pt; color: #6b6670; }
  .score .credit { margin-left: auto; font-size: 9pt; } .score .credit b { font-size: 16pt; color: #15121a; margin-left: 4px; }
  .score .credit i { font-style: normal; font-size: 8pt; font-weight: 800; margin-left: 3px; } .score .credit i.up { color: #15803d; } .score .credit i.down { color: #dc2626; }
  .fine-note { font-size: 8pt; color: #6b6670; margin-top: 4px; }
  .armor-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; }
  .armor-slot { border-bottom: 1px solid #bdbdbd; padding-bottom: 3px; }
  .armor-slot span { font-size: 6.5pt; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #6b6670; }
  .armor-slot b { display: block; font-size: 10pt; min-height: 13pt; }
  .armor-slot .pts { display: flex; flex-wrap: wrap; gap: 3px; min-height: 14pt; }
  .armor-slot .pts i { font-style: normal; font-weight: 800; font-size: 9pt; padding: 0 4px; border: 1.2px solid #4a4a50; border-radius: 3px; background: linear-gradient(180deg, #f5f5f3, #e2e2df); }
  .armor-slot .pts i.broken { opacity: .45; text-decoration: line-through; }
  .armor-slot em { font-size: 8pt; color: #8a8590; }
  .net-rows { margin-top: 8px; display: grid; gap: 4px; }
  .net-row { display: grid; grid-template-columns: 1.1in 1fr .3in; align-items: center; gap: 8px; font-size: 9pt; }
  .net-bar { height: 8px; border: 1px solid #15121a; border-radius: 4px; overflow: hidden; } .net-bar i { display: block; height: 100%; background: #15121a; }
  .net-row b { text-align: right; }
  .notes { flex: 1; background-image: repeating-linear-gradient(transparent 0 .3in, #c9c4cf .3in calc(.3in + 1px)); background-position: 0 .05in; }
  .foot { display: flex; justify-content: space-between; font-size: 7pt; color: #6b6670; border-top: 1px solid #bbb; padding-top: 4px; margin-top: auto; }

  /* ---- Print style (2026-11-28) ----
     Soft grays instead of solid black bars, no pure-white data boxes, and
     slight gradients everywhere (like his other games' sheets). */
  .page { background: linear-gradient(180deg, #f3f3f1 0%, #e9e9e6 100%); color: #26262a; }
  .head { border: 1.5px solid #7a7a7e; border-radius: 6px; overflow: hidden; background: linear-gradient(180deg, #ededeb, #dcdcd9); }
  .brand { background: linear-gradient(135deg, #5c5c62 0%, #3f3f45 100%); }
  .portrait { border-left-color: #a8a8aa; }
  .field b { background: linear-gradient(180deg, #f4f4f2, #e3e3e0); border: 1px solid #b9b9b9; border-radius: 3px; padding: 1px 6px; margin-top: 1px; }
  .field { border-bottom: 0; }
  .panel { border: 1.2px solid #8a8a8e; background: linear-gradient(180deg, #f1f1ef 0%, #e4e4e1 100%); }
  .panel h2 { color: #2c2c30; background: linear-gradient(180deg, #d9d9d7 0%, #bdbdba 100%); border-bottom: 1px solid #9a9a9c; }
  .panel h2 small { color: #55555a; }
  .attr { border-color: #a5a5a8; background: linear-gradient(90deg, #dcdcd9 0%, #f0f0ee 55%, #e6e6e3 100%); }
  .attr-rating { border-left-color: #b5b5b5; background: linear-gradient(180deg, #ececea, #dadad7); }
  .die polygon { fill: #f1f1ef; }
  .die text { fill: #2c2c30; }
  .mark-s, .mark-c { border-color: #4a4a50; background: linear-gradient(180deg, #f5f5f3, #e2e2df); }
  .mark-c::before, .mark-c::after { background: #4a4a50; }
  .lost { background: linear-gradient(180deg, #6a6a70, #45454b); }
  .lost::before, .lost::after { background: #ececea; }
  .stat, .res { border-bottom-color: #bdbdbd; }
  .ex-track span.lost { background: linear-gradient(180deg, #f5f5f3, #e2e2df); }
  .ex-track span:not(.lost) { background: linear-gradient(180deg, #ffe08a, #f2c14e); }
  .rev-track span { background: linear-gradient(180deg, #f5f5f3, #e2e2df); border-color: #6b6b70; }
  .rev-track span.on { background: linear-gradient(180deg, #d4d4d4, #8f8f94); }
  .skill { border-bottom-color: #a5a5a8; }
  .sil { border-color: #8a8a8e; background: linear-gradient(160deg, #d6d9d6 0%, #b9bdb9 100%); }
  .net-bar { border-color: #6b6b70; background: linear-gradient(180deg, #f2f2f0, #e0e0dd); }
  .net-bar i { background: linear-gradient(180deg, #7a7a80, #4c4c52); }
  .score { border-top-color: #bdbdbd; }
  .score .credit b { color: #2c2c30; }
  .notes { background-image: repeating-linear-gradient(transparent 0 .3in, #b4b4b8 .3in calc(.3in + 1px)); }
  .foot { border-top-color: #a8a8aa; }
  @media print {
    html, body { background: #fff; } body { padding: 0; }
    .toolbar { display: none; }
    .page { margin: 0; box-shadow: none; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  }
  @media screen and (max-width: 860px) { body { zoom: .45; } }
</style></head>
<body>
  <div class="toolbar"><button type="button" onclick="window.print()">Print / Save as PDF</button></div>

  <main class="page">
    <header class="head">
      <div class="brand">${logo("cut1")}<span><i>DYS</i>UTOPIAN OUTLIERS</span></div>
      <div class="who"><small>Character</small><h1>${escapeHtml(name)}</h1>${c.race || c.className ? `<div class="line">${[c.race, c.className].filter(Boolean).map(escapeHtml).join(" · ")}</div>` : ""}</div>
      <div class="portrait" style="--atb:${escapeHtml(c.color || "#14b8a6")}"><div class="sprite" style="background-image:url('${spriteUrl}')"></div></div>
    </header>
    <div class="meta">
      <div class="field"><span>Player</span><b>${blank(player)}</b></div>
      <div class="field"><span>Room</span><b>${blank(room)}</b></div>
      <div class="field"><span>Created</span><b>${blank(created)}</b></div>
      <div class="field"><span>Printed</span><b>${new Date().toLocaleDateString()}</b></div>
    </div>

    <section class="panel"><h2>Attributes <small>Rating = dice pool</small></h2>
      <div class="body attrs">${SHEET_ORDER.filter((k) => c.attributes?.[k]?.visible).map((k) => attributeCard(c, k)).join("")}</div></section>

    <div class="grid2">
      <section class="panel"><h2>Health &amp; Timing</h2><div class="body">
        <div class="track-label"><span>Stability ○</span><span>${c.hp?.stability ?? CONFIG.stabilityMarks} of ${CONFIG.stabilityMarks} left</span></div>
        <div class="marks">${marks(CONFIG.stabilityMarks, CONFIG.stabilityMarks - lostS, "mark-s")}</div>
        <div class="track-label"><span>Core ✕</span><span>${c.hp?.core ?? CONFIG.coreMarks} of ${CONFIG.coreMarks} left</span></div>
        <div class="marks">${marks(CONFIG.coreMarks, CONFIG.coreMarks - lostC, "mark-c")}</div>
        ${exMax ? `<div class="track-label"><span>Exertion</span><span>${c.exertion.current} of ${exMax} · +d12 to a roll</span></div><div class="ex-track">${Array.from({ length: exMax }, (_, i) => `<span class="${i >= c.exertion.current ? "lost" : ""}"></span>`).join("")}</div>` : ""}
        <div class="stats">
          ${vital("Threshold", threshold == null ? "1" : threshold, "damage per mark")}
          ${vital(corePenalty(c) < 0 ? "Hurt Me More" : "Core penalty", corePenalty(c) ? `${corePenalty(c) > 0 ? "−" : "+"}${Math.abs(corePenalty(c))}` : "none", "to every roll")}
          ${vital("Decision fill", `${fmt(decisionFillSeconds(c))} s`, "time to act again")}
          ${vital("Command Window", `${commandWindowSeconds(c)} s`, "time to choose")}
          ${vital("Move Speed", moveSpeed(c), `${fmt(travelSeconds(c, 1), 2)} s per hex`)}
          ${strShown ? vital("Melee multiplier", `×${fmt(strengthMultiplier(attributeRating(c, "STR")))}`, "from Strength") : vital("&nbsp;", "&nbsp;")}
        </div>
      </div></section>

      <section class="panel"><h2>Skills <small>level</small></h2><div class="body skills ${skillDensity}">${skillRows}${spareSkills}</div></section>
    </div>

    <section class="panel"><h2>Advancement &amp; Gear</h2><div class="body">
      <div class="res-grid">${resources}</div>
      ${reverence}
      <div class="lists${Math.max(abilities.length, items.length) > 6 ? " many" : ""}"><div><h3>Abilities</h3>${list(abilities.slice(0, SIDE_1), "None yet.")}</div><div><h3>Items &amp; awards</h3>${list(items.slice(0, SIDE_1), "None yet.")}</div></div>
      ${more ? `<p class="empty">More on side 2.</p>` : ""}
    </div></section>

    <footer class="foot"><span>VECTOR · character sheet · side 1 of 2</span><span>${escapeHtml(name)}</span></footer>
  </main>

  <main class="page">
    <header class="head">
      <div class="brand">${logo("cut2")}<span><i>DYS</i>UTOPIAN OUTLIERS</span></div>
      <div class="who"><small>Network Profile</small><h1>${escapeHtml(name)}</h1><div class="line">What the Network has on file</div></div>
      <div class="portrait" style="--atb:${escapeHtml(c.color || "#14b8a6")}"><div class="sprite" style="background-image:url('${spriteUrl}')"></div></div>
    </header>

    <section class="panel"><h2>Network ID</h2><div class="body net-card">
      <div class="sil">${portraitHTML(silhouetteFor(c.race, p.silhouette), { ghostEyes: Boolean(c.cybernetics?.["ghost-eye"]) })}</div>
      <div>
        <div class="id-grid">
          <div class="field"><span>Name</span><b>${escapeHtml(name)}</b></div>
          <div class="field"><span>Race</span><b>${blank(c.race)}</b></div>
          ${ID_FIELDS.map((f) => `<div class="field"><span>${f.label}</span><b>${blank(p[f.key])}</b></div>`).join("")}
        </div>
        <div class="score"><span>Vector Score</span><b>${net.vectorScore}%</b><span class="credit">Credit Score <b>${net.creditScore}</b>${net.creditChange > 0 ? `<i class="up">▲${net.creditChange}</i>` : net.creditChange < 0 ? `<i class="down">▼${-net.creditChange}</i>` : ""}</span></div>
        <div class="fine-note">${leaked ? "Network data leaked:" : ""}</div>
        ${leaked ? `<div class="net-rows">${NETWORK_STATS.map(rating).join("")}${net.elimination ? `<div class="net-row"><span>Elimination</span><div class="net-bar"><i style="width:${net.elimination * 10}%"></i></div><b>${net.elimination}</b></div>` : ""}</div>` : ""}
      </div>
    </div></section>

    <section class="panel"><h2>Armor <small>hits meet Chest, then Arms &amp; Legs (△ first, then □), then Head</small></h2><div class="body armor-grid">
      ${ARMOR_SLOTS.map((slot) => {
        const it = worn[slot];
        return `<div class="armor-slot"><span>${SLOT_NAMES[slot]}</span><b>${it ? `${it.color && catalogItem(it.catalogId)?.colors?.length > 1 ? `${escapeHtml(colorName(it.color))} ` : ""}${escapeHtml(it.name)}` : "&nbsp;"}</b>
          <div class="pts">${it ? (it.points?.length ? it.points.map((pt) => `<i class="${pt.shape}${pt.broken ? " broken" : ""}">${pt.shape === "shell" ? "□" : "△"}${pt.threshold}</i>`).join("") : "<em>no armor</em>") : ""}</div></div>`;
      }).join("")}
    </div></section>

    ${more ? `<section class="panel" style="flex-shrink:1"><h2>More Abilities &amp; Gear</h2><div class="body"><div class="lists many more-lists">${[["Abilities", abilities], ["Items &amp; awards", items]].filter(([, l]) => l.length > SIDE_1).map(([title, l]) => `<div><h3>${title}</h3>${list(l.slice(SIDE_1), "")}</div>`).join("")}</div></div></section>` : ""}
    <section class="panel" style="flex:1"><h2>Notes</h2><div class="body notes"></div></section>

    <footer class="foot"><span>VECTOR · character sheet · side 2 of 2</span><span>${escapeHtml(name)}</span></footer>
  </main>
  <script>window.addEventListener("load", function () { setTimeout(function () { window.focus(); window.print(); }, 500); });<\/script>
</body></html>`;
}

// Open the sheet in a new tab and print it. If the browser blocks new tabs
// (some phones and in-app browsers), show it over the app instead.
export function openPrintSheet(c, meta = {}) {
  const html = buildPrintSheet(c, meta);
  const win = window.open("", "_blank");
  if (!win) return showSheetOverlay(html);
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}

function showSheetOverlay(html) {
  document.querySelector(".print-overlay")?.remove();
  const layer = document.createElement("div");
  layer.className = "print-overlay";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", "Printable character sheet");
  layer.style.cssText = "position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.8);display:flex;flex-direction:column;";
  layer.innerHTML = `<div style="display:flex;justify-content:flex-end;gap:8px;padding:10px 14px;background:#110d14">
      <button type="button" data-print style="min-height:36px;padding:0 16px;border:0;border-radius:999px;background:#c2187a;color:#fff;font-weight:800;cursor:pointer">Print / Save as PDF</button>
      <button type="button" data-close style="min-height:36px;padding:0 16px;border:1px solid #888;border-radius:999px;background:transparent;color:#fff;font-weight:700;cursor:pointer">Close</button></div>
    <iframe title="Character sheet" style="flex:1;border:0;width:100%;background:#6b6670"></iframe>`;
  const frame = layer.querySelector("iframe");
  // No automatic print dialog here: the Print button is right there.
  frame.srcdoc = html.replace(/<script>[\s\S]*?<\/script>/, "").replace('<div class="toolbar">', '<div class="toolbar" style="display:none">');
  layer.querySelector("[data-print]").addEventListener("click", () => frame.contentWindow?.print());
  layer.querySelector("[data-close]").addEventListener("click", () => layer.remove());
  document.body.append(layer);
  return true;
}

// Save a file on this device. Phones get the share sheet ("Save to
// Files") when they support it. Returns false if the person cancelled.
export async function downloadJSON(name, json, title) {
  const mobile = Boolean(navigator.userAgentData?.mobile) || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
  if (mobile && typeof File === "function" && navigator.canShare) {
    const file = new File([json], name, { type: "application/json" });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title }); return true; }
      catch (error) { if (error?.name === "AbortError") return false; }
    }
  }
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

// Save a character to a file on this device.
export function downloadCharacter(c) {
  return downloadJSON(characterFileName(c), JSON.stringify(characterFile(c), null, 2), `${c.name} (Vector character)`);
}

// Let the person pick a JSON file. Resolves its text, { error }, or null if
// they cancelled.
export function pickJSONFile(maxBytes, tooBig) {
  return new Promise((resolve) => {
    const input = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json", hidden: true });
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return resolve(null);
      if (file.size > maxBytes) return resolve({ error: tooBig });
      resolve(await file.text());
    });
    input.addEventListener("cancel", () => { input.remove(); resolve(null); });
    document.body.append(input);
    input.click();
  });
}

// Let the user pick a character file. Resolves { ok, character } /
// { ok: false, error }, or null if they cancelled.
export async function pickCharacterFile() {
  const picked = await pickJSONFile(200 * 1024, "That file is too big to be a Vector character.");
  if (picked == null) return null;
  if (typeof picked === "object") return { ok: false, error: picked.error };
  return readCharacterFile(picked);
}
