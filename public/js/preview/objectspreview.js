// Map objects preview (objects-preview.html, 2026-12-07). Uses the real fight
// map (ui/map.js HexMap), walls, terrain and armor rules; the objects
// themselves are in preview/mapobjects.js and their pictures in
// preview/objectart.js (saved as assets/objects/*.svg).
import { HexMap } from "../ui/map.js";
import { createBoard, hexCenter, hexAt, hexDistance as hexDistanceOf, headingDegrees, sameHex } from "../engine/hexgrid.js";
import { paintHeights, lineOfSight, punchClear } from "../engine/terrain.js";
import { addWall, addRoom, cutOpening, removeWall } from "../engine/walls.js";
import { markIconSVG } from "../ui/rings.js";
import { PX_UNITS, objectArt, ART_PIVOT } from "../ui/objectart.js";
import {
  OBJECT_TYPES, PICKER, BLAST_RULES, placeObject, rotateObject, removeObject, objectAt, objectHexes, objectCenter,
  objectHeightAt, boardWithObjects, hitObject, breakable, rollBlast, blastPlan, explodeObject, breachAround,
  cameraLook, cameraSees, intactTriangles,
} from "../engine/mapobjects.js";

const NS = "http://www.w3.org/2000/svg";
const $ = (id) => document.getElementById(id);
const el = (name, attrs = {}) => { const n = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const hexName = (h) => `${h.col + 1}·${h.row + 1}`;

const board = createBoard({ cols: 10, rows: 5 });
const R = board.radius;
const HEX_STEP = Math.sqrt(3) * R;
const objects = [];
let opened = {};
const app = { tool: "", looks: { explosive: 0, furniture: 0 }, targetId: null, moving: null, running: false, clock: 0, rule: "half", maxDice: false, busy: false };

const units = [
  { id: "pc", team: "pc", character: { name: "Dummy PC", color: "#38bdf8", sprite: "Analyst" }, pos: null, goal: null, facing: 0, phase: "decision", taken: 0, last: "" },
  { id: "npc", team: "npc", character: { name: "Dummy NPC", color: "#c084fc", sprite: "Laborer" }, pos: null, goal: null, facing: 180, phase: "decision", taken: 0, last: "" },
];
const unitById = (id) => units.find((u) => u.id === id);

// ---------- the map ----------
const svg = $("map");
const map = new HexMap(svg, board, { onHexTap: (hex) => tapHex(hex) });
const coneLayer = el("g", { class: "obj-layer cone-layer" });
const objLayer = el("g", { class: "obj-layer" });
const topLayer = el("g", { class: "obj-layer" }); // pips, triangles, selection, sight line
map.world.insertBefore(coneLayer, map.wallLayer);
map.world.insertBefore(objLayer, map.tokenLayer);
map.world.insertBefore(topLayer, map.tokenLayer);

map.onPaint = (hexes, delta) => { if (paintHeights(board, hexes, delta)) { map.refreshTerrain(); changed(); } };
map.onWallLine = (a, b, type) => { if (addWall(board, a, b, type)) changed(); };
map.onRoom = (a, b) => { if (addRoom(board, a, b)) changed(); };
map.onCut = (id, point, type) => { if (cutOpening(board, id, point, type, R * 1.3)) changed(); };
map.onErase = (id) => { if (removeWall(board, id)) changed(); };
map.enableDrag({ canDrag: () => !map.brush, onDrop: (id, hex) => { const u = unitById(id); u.pos = hexCenter(board, hex); u.goal = null; faceEachOther(); changed(); } });

const TOOL_BRUSH = {
  raise: { kind: "terrain", delta: 1 }, lower: { kind: "terrain", delta: -1 },
  wall: { kind: "line", type: "wall" }, door: { kind: "cut", type: "door" }, doorway: { kind: "cut", type: "open" },
  room: { kind: "room" }, erase: { kind: "erase" },
};
const TOOL_HELP = {
  raise: "Tap or drag across hexes: each goes up a level.",
  lower: "Tap or drag across hexes: each goes down a level.",
  wall: "Press, drag and let go to draw a straight wall.",
  room: "Drag from one corner to the other: four walls go round.",
  door: "Tap a wall to put a door there.",
  doorway: "Tap a wall to cut an open doorway.",
  erase: "Tap or drag across walls to remove them.",
  car: "Tap a hex: the hood goes there (height 1), the roof on the hex next to it (height 2). Tap the car again to turn it.",
  explosive: "Tap a hex to place a Red Barrel; tap it again to make it a Propane Tank (and back). Both 1△ 35, 6d12, and both take ×2 damage from explosions.",
  furniture: "Tap a hex to place a Table (height 1); tap it again to make it a Chair (and back). A chair turns to face a table next to it.",
  camera: "Tap a hex to put a camera on a pole there; tap it again to turn it 60°. It watches 6 hexes in a 60° cone.",
  crate: "Tap a hex to place a crate (height 1); tap it again to turn it.",
  remove: "Tap an object to take it away.",
  "": "Tap an object to aim at it. Tap a dummy's card, then hexes, to walk them there (or drag them).",
};
// A grouped button always places its first look (Table, Red Barrel); tapping
// the placed object again swaps it to the other look (Chair, Propane Tank).
const lookOf = (pick) => pick.looks[0];
const groupOf = (type) => PICKER.find((p) => p.looks.includes(type));
// Swap a grouped object's look (a chair turns to face a table next to it).
function swapLook(o) {
  const g = groupOf(o.type);
  const next = g.looks[(g.looks.indexOf(o.type) + 1) % g.looks.length];
  o.type = next;
  o.triangles = OBJECT_TYPES[next].triangles.map((threshold) => ({ shape: "shield", threshold, broken: false }));
  if (next === "chair") {
    const table = objects.find((x) => x.type === "table" && !x.flat && hexDistanceOf(x.hex, o.hex) === 1);
    o.dir = table ? headingDegrees(hexCenter(board, o.hex), hexCenter(board, table.hex)) : 0;
  }
}

// ---------- rendering the objects ----------
const artCache = new Map();
function artInfo(id) {
  if (!artCache.has(id)) { const a = objectArt(id); artCache.set(id, { w: a.w * PX_UNITS, h: a.h * PX_UNITS, href: `assets/objects/${id}.svg` }); }
  return artCache.get(id);
}
function image(id, angle, at) {
  const a = artInfo(id);
  const [px, py] = ART_PIVOT[id] || [null, null];
  const ox = px == null ? -a.w / 2 : -px * PX_UNITS, oy = py == null ? -a.h / 2 : -py * PX_UNITS;
  const g = el("g", { transform: `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${angle.toFixed(1)})` });
  g.append(el("image", { href: a.href, x: ox.toFixed(2), y: oy.toFixed(2), width: a.w.toFixed(2), height: a.h.toFixed(2), preserveAspectRatio: "none" }));
  return g;
}
const lifted = (p) => ({ x: p.x, y: p.y - map.liftAt(p) });
const cameraNodes = new Map();

function renderObjects() {
  objLayer.replaceChildren();
  cameraNodes.clear();
  // Remnants (scorch marks, planks) first, under everything else.
  const order = [...objects].sort((a, b) => Number(Boolean(b.flat)) - Number(Boolean(a.flat)));
  for (const o of order) {
    const def = OBJECT_TYPES[o.type];
    const art = o.destroyed ? def.wreck || def.art : def.art;
    const at = lifted(objectCenter(board, o));
    if (o.flat) { objLayer.append(image(art, 0, at)); continue; }
    const node = el("g", { "data-obj": o.id });
    node.append(el("ellipse", { class: "obj-shadow", cx: (at.x + 2).toFixed(1), cy: (at.y + 3).toFixed(1), rx: (o.roof ? R * 1.45 : R * 0.6).toFixed(1), ry: (R * 0.55).toFixed(1) }));
    const angle = o.roof ? o.dir + 180 : o.dir;
    const pic = image(art, o.type === "camera" ? cameraLook(o, app.clock) : angle, at);
    node.append(pic);
    objLayer.append(node);
    if (o.type === "camera") cameraNodes.set(o.id, { o, pic, at });
  }
  renderOverlay();
}

// Height pips, Triangles, the target outline and the PC ↔ NPC sight line
// (redrawn on its own while the dummies walk).
function renderOverlay() {
  topLayer.replaceChildren();
  for (const o of objects) {
    if (o.flat) continue;
    const at = lifted(objectCenter(board, o));
    // Height pips: one bar per level the object adds, at the hex's lower right.
    for (const h of objectHexes(o)) {
      const lv = objectHeightAt(objects, h);
      if (!lv) continue;
      const c = lifted(hexCenter(board, h));
      const pip = el("g", { class: `pip l${lv}`, transform: `translate(${(c.x + R * 0.42).toFixed(1)} ${(c.y + R * 0.36).toFixed(1)})` });
      for (let i = 0; i < lv; i += 1) pip.append(el("rect", { x: -4, y: (-i * 4.5).toFixed(1), width: 8, height: 3.4, rx: 0.8 }));
      topLayer.append(pip);
    }
    // Its △ Triangles, above it (broken ones dark).
    if (o.triangles.length && !o.destroyed) {
      const n = o.triangles.length;
      const g = el("g", { transform: `translate(${at.x.toFixed(1)} ${(at.y - (o.roof ? 8 : R * 0.62)).toFixed(1)})` });
      o.triangles.forEach((t, i) => {
        const x = (i - (n - 1) / 2) * 10;
        g.append(el("path", { d: `M${x} -4.6L${x + 4.4} 3.6H${x - 4.4}Z`, fill: t.broken ? "#05090b" : "#ff9f3a", stroke: t.broken ? "rgba(255,255,255,.2)" : "#ffd6a0", "stroke-width": 0.9, "stroke-linejoin": "round" }));
      });
      topLayer.append(g);
    }
  }
  // The target, outlined.
  const t = objects.find((o) => o.id === app.targetId);
  if (t) for (const h of objectHexes(t)) topLayer.append(el("polygon", { class: "sel", points: map.hexPoints(h) }));
  // PC ↔ NPC line of sight (heights include the objects).
  const [a, b] = units;
  if (a.pos && b.pos) {
    const los = lineOfSight(boardWithObjects(board, objects), a.pos, b.pos, opened);
    const p = lifted(a.pos), q = lifted(b.pos);
    topLayer.append(el("line", { class: `los-line ${los.clear ? "clear" : "blocked"}`, x1: p.x.toFixed(1), y1: p.y.toFixed(1), x2: q.x.toFixed(1), y2: q.y.toFixed(1) }));
  }
}

// The cameras turn (while the fight runs) and their cones redraw every frame.
let lastConeSig = "";
function renderCameras() {
  let html = "";
  const seenBy = [];
  for (const { o, pic, at } of cameraNodes.values()) {
    if (o.destroyed) continue;
    const look = cameraLook(o, app.clock);
    pic.setAttribute("transform", `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${look.toFixed(1)})`);
    const v = OBJECT_TYPES.camera.view;
    const pcs = units.filter((u) => u.team === "pc" && u.pos && cameraSees(board, objects, o, look, u.pos, lineOfSight, opened));
    if (pcs.length) seenBy.push(...pcs.map((u) => u.character.name));
    const len = HEX_STEP * (v.hexes + 0.5);
    const red = pcs.length > 0;
    // The cone stops at walls and closed doors: rays cast across it.
    const ground = hexCenter(board, o.hex);
    const lift = ground.y - at.y;
    const pts = [];
    const RAYS = 36;
    for (let i = 0; i <= RAYS; i += 1) {
      const r = ((look - v.degrees / 2 + (v.degrees * i) / RAYS) * Math.PI) / 180;
      const end = (d) => ({ x: ground.x + Math.cos(r) * d, y: ground.y + Math.sin(r) * d });
      let d = len;
      if (!punchClear(board, ground, end(len), opened)) {
        let lo = 0, hi = len;
        for (let k = 0; k < 9; k += 1) { const mid = (lo + hi) / 2; if (punchClear(board, ground, end(mid), opened)) lo = mid; else hi = mid; }
        d = lo;
      }
      const e = end(d);
      pts.push(`${e.x.toFixed(1)} ${(e.y - lift).toFixed(1)}`);
    }
    html += `<path d="M${at.x.toFixed(1)} ${at.y.toFixed(1)} L${pts.join(" L")} Z" fill="${red ? "rgba(255,59,48,.28)" : "rgba(200,225,210,.10)"}" stroke="${red ? "rgba(255,90,80,.9)" : "rgba(200,225,210,.35)"}" stroke-width="1.2"/>`;
  }
  if (html !== lastConeSig) { coneLayer.innerHTML = html; lastConeSig = html; }
  const text = seenBy.length ? `<b class="blocked" style="color:#ff5a50">seen: ${esc([...new Set(seenBy)].join(", "))}</b>` : cameraNodes.size && [...cameraNodes.values()].some((c) => !c.o.destroyed) ? `<b class="clear">nobody in view</b>` : "no working camera";
  const node = $("camState");
  if (node && node.innerHTML !== text) node.innerHTML = text;
}

// ---------- panels ----------
function toolsHTML() {
  const raised = Object.keys(board.heights || {}).length;
  const walls = board.walls || [];
  const opt = (id, label, note, extra = "") => `<button type="button" class="arena-opt ${app.tool === id ? "on" : ""}" data-tool="${id}" ${extra}><b>${label}</b><small>${note}</small></button>`;
  const live = objects.filter((o) => !o.flat);
  const pick = (p) => {
    const look = lookOf(p);
    const def = OBJECT_TYPES[look];
    const note = p.looks.map((l) => OBJECT_TYPES[l].name).join(" / ");
    const stats = { car: "2 hexes · 2△ 30", "red-barrel": "1△ 35 · 6d12", "propane-tank": "1△ 35 · 6d12", table: "table height 1", chair: "scenery", camera: "1△ 10 · 60° × 6", crate: "height 1 · 1△ 10" }[look];
    return `<button type="button" class="arena-opt obj objtool ${app.tool === p.id ? "on" : ""}" data-tool="${p.id}" aria-label="${esc(p.label)}: ${esc(def.name)}">${p.looks.map((l) => `<img src="assets/objects/${l}.svg" alt="">`).join("")}<span><b>${esc(p.label)}</b><small>${esc(p.looks.length > 1 ? note : stats)}</small>${p.looks.length > 1 ? `` : ""}</span></button>`;
  };
  return `<div class="terrain-tools">
    <span class="sub">Terrain <small>${raised ? `${raised} raised hex${raised === 1 ? "" : "es"}` : "flat"}</small></span>
    <div class="arena-opts">${opt("raise", "▲ Raise", "+1 level")}${opt("lower", "▼ Lower", "−1 level")}<button type="button" class="arena-opt" data-flatten ${raised ? "" : "disabled"}><b>Flatten all</b><small>back to ground</small></button></div>
    <span class="sub">Walls <small>${walls.length ? `${walls.filter((w) => w.type === "wall").length} wall · ${walls.filter((w) => w.type === "door").length} door · ${walls.filter((w) => w.type === "open").length} doorway` : "none"}</small></span>
    <div class="arena-opts">${opt("wall", "▬ Wall", "drag a line")}${opt("room", "⌂ Room", "drag a box")}${opt("door", "▯ Door", "tap a wall")}${opt("doorway", "▭ Doorway", "tap a wall")}${opt("erase", "✕ Erase", "tap / drag")}</div>
    <span class="sub">Objects <small>${live.length} on the map</small></span>
    <div class="arena-opts">${PICKER.map(pick).join("")}${opt("remove", "✕ Remove", "tap an object")}</div>
    <div class="arena-opts">${opt("", "Off", "aim · move dummies")}</div>
  </div>`;
}

function targetHTML() {
  const o = objects.find((x) => x.id === app.targetId);
  const list = objects.filter((x) => !x.flat);
  const select = `<select class="rule" id="targetPick" aria-label="Target">${list.length ? "" : `<option value="">no objects</option>`}${list.map((x) => `<option value="${x.id}" ${x.id === app.targetId ? "selected" : ""}>${esc(OBJECT_TYPES[x.type].name)}${x.destroyed ? (x.type === "car" ? " (wreck)" : " (broken)") : ""} · hex ${hexName(x.hex)}</option>`).join("")}</select>`;
  if (!o) return `<div class="sub" style="margin-bottom:6px">Tap an object on the map (tool: Off) or pick one:</div>${select}`;
  const def = OBJECT_TYPES[o.type];
  const tris = o.triangles.map((t) => `<span class="tri ${t.broken ? "lost" : ""}">${markIconSVG("shield", t.broken, 16)}${t.threshold}</span>`).join("");
  const heights = objectHexes(o).map((h, i) => `${o.roof ? (i ? "roof" : "hood") : "height"} ${def.heights[i]}`).join(" · ");
  const what = !def.triangles.length ? "Scenery: hits do nothing."
    : o.destroyed ? (o.type === "car" ? "Burnt-out wreck: nothing left to break." : o.type === "camera" ? "Shot down: dark, no cone." : "Broken.")
    : def.blast ? `${intactTriangles(o)} of ${o.triangles.length} △ left · breaking the last one: it explodes, ${def.blast.dice}d${def.blast.sides}.${def.blastTaken > 1 ? ` Takes ×${def.blastTaken} damage from explosions.` : ""}`
    : `${intactTriangles(o)} △ left · breaking it: ${o.type === "camera" ? "the camera goes dark" : "it smashes into planks"}.`;
  const can = breakable(o) && !app.busy;
  const btn = (n) => `<button type="button" data-dmg="${n}" ${can ? "" : "disabled"}>${n}</button>`;
  return `${select}
    <div class="tri-row"><b>${esc(def.name)}</b><span class="sub">${heights}</span>${tris}</div>
    <div class="sub" style="margin-bottom:8px">${what} A single hit at or above a △'s Threshold breaks it; anything less does nothing.</div>
    <div class="dmg-row">${[5, 10, 20, 30, 35, 50].map(btn).join("")}<input id="dmgIn" type="number" min="0" max="999" inputmode="numeric" placeholder="dmg" aria-label="Damage"><button type="button" class="hit" id="dmgGo" ${can ? "" : "disabled"}>Hit</button></div>`;
}

function fightersHTML() {
  return units.map((u) => {
    const phase = ["decision", "preparation", "execution", "recovery"].map((p) => `<option value="${p}" ${u.phase === p ? "selected" : ""}>${p[0].toUpperCase() + p.slice(1)} ×${{ decision: 1, preparation: 1.5, execution: 1.5, recovery: 2 }[p]}</option>`).join("");
    return `<div class="fcard ${app.moving === u.id ? "placing" : ""}" data-unit-card="${u.id}" role="button" aria-pressed="${app.moving === u.id}">
      <div class="thumb" style="background-image:url(assets/sprites/${u.character.sprite}-256x64.png);box-shadow:0 0 0 2px ${u.character.color}"></div>
      <div><b>${esc(u.character.name)}</b><div class="sub">${app.moving === u.id ? "tap hexes to walk" : u.pos ? `hex ${hexName(hexAt(board, u.pos))}${objectHeightAt(objects, hexAt(board, u.pos)) ? ` · on height ${objectHeightAt(objects, hexAt(board, u.pos))}` : ""}` : "not placed"}</div></div>
      <select data-phase="${u.id}" aria-label="${esc(u.character.name)} phase">${phase}</select>
      <div class="taken">Damage taken: <em>${u.taken}</em>${u.last ? ` · last: ${esc(u.last)}` : ""}</div></div>`;
  }).join("");
}

function losHTML() {
  const [a, b] = units;
  let line = "";
  if (a.pos && b.pos) {
    const los = lineOfSight(boardWithObjects(board, objects), a.pos, b.pos, opened);
    line = `PC ↔ NPC line of sight: ${los.clear ? `<b class="clear">clear</b>` : `<b class="blocked">blocked by ${los.reason === "wall" ? "a wall" : `height (hex ${hexName(los.hex)})`}</b>`}`;
  }
  return `${line}<div style="margin-top:6px">Cameras: <span id="camState"></span></div>
    <div class="row-btns" style="margin-top:8px"><button type="button" class="op-btn" id="runBtn" aria-pressed="${app.running}">${app.running ? "❚❚ Stop the fight clock" : "▶ Start the fight clock"}</button></div>
    <div class="sub" style="margin-top:4px">${app.running ? "Fight running: cameras sweep back and forth." : "Fight not running: cameras hold still."}</div>`;
}

function renderPanels() {
  $("tools").innerHTML = toolsHTML();
  $("target").innerHTML = targetHTML();
  $("fighters").innerHTML = fightersHTML();
  $("los").innerHTML = losHTML();
  $("status").textContent = TOOL_HELP[app.tool] || "";
  map.brush = TOOL_BRUSH[app.tool] || null;
  lastConeSig = null;
}
function changed() {
  // A target that blew up into a scorch mark (or planks) is no longer a target.
  if (objects.find((o) => o.id === app.targetId)?.flat) app.targetId = null;
  renderObjects(); renderPanels();
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-tool]");
  if (t) {
    const id = t.dataset.tool;
    const p = PICKER.find((x) => x.id === id);
    app.tool = id;
    if (id) app.moving = null;
    renderPanels();
    return;
  }
  if (e.target.closest("[data-flatten]")) { board.heights = {}; map.refreshTerrain(); changed(); return; }
  const card = e.target.closest("[data-unit-card]");
  if (card && !e.target.closest("select")) {
    const id = card.dataset.unitCard;
    app.moving = app.moving === id ? null : id;
    if (app.moving) app.tool = "";
    renderPanels();
    return;
  }
  const d = e.target.closest("[data-dmg]");
  if (d) { hitTarget(Number(d.dataset.dmg)); return; }
  if (e.target.id === "dmgGo") { const v = Number($("dmgIn").value); if (Number.isFinite(v) && v >= 0) hitTarget(Math.floor(v)); return; }
  if (e.target.id === "runBtn") { app.running = !app.running; renderPanels(); return; }
  if (e.target.id === "reset") { resetScene(); return; }
  if (e.target.id === "clearObjs") { objects.length = 0; app.targetId = null; changed(); log("Objects cleared.", "dim"); }
});
document.addEventListener("change", (e) => {
  if (e.target.dataset.phase) { unitById(e.target.dataset.phase).phase = e.target.value; return; }
  if (e.target.id === "targetPick") { app.targetId = e.target.value || null; changed(); }
  if (e.target.id === "rule") app.rule = e.target.value;
  if (e.target.id === "maxDice") app.maxDice = e.target.checked;
});
$("dmgIn")?.addEventListener("keydown", () => {});
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "dmgIn") $("dmgGo").click(); });

// ---------- taps on the map ----------
function tapHex(hex) {
  // Mid-chain, dummies can still walk (the fight clock runs); nothing else.
  if (app.busy && (app.tool || !app.moving)) return;
  const here = objectAt(objects, hex);
  const pick = PICKER.find((p) => p.id === app.tool);
  if (pick) {
    if (here) {
      if (groupOf(here.type).looks.length > 1 && !here.destroyed) swapLook(here); else rotateObject(board, objects, here);
      changed();
      return;
    }
    const r = placeObject(board, objects, lookOf(pick), hex, lookOf(pick) === "car" ? 30 : 0);
    if (r.error) { flashStatus(r.error); return; }
    app.targetId ||= r.id;
    changed();
    return;
  }
  if (app.tool === "remove") {
    const any = here || objects.find((o) => o.flat && objectHexes(o).some((h) => sameHex(h, hex)));
    if (any) { removeObject(objects, any); if (app.targetId === any.id) app.targetId = null; changed(); }
    return;
  }
  if (app.tool) return;
  if (app.moving) {
    const u = unitById(app.moving);
    if (!u.pos) u.pos = hexCenter(board, hex); else u.goal = hexCenter(board, hex);
    changed();
    return;
  }
  if (here) { app.targetId = here.id; changed(); }
}
let statusTimer = null;
function flashStatus(text) {
  $("status").textContent = text;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { $("status").textContent = TOOL_HELP[app.tool] || ""; }, 2200);
}
function faceEachOther() {
  const [a, b] = units;
  if (a.pos && b.pos && !a.goal && !b.goal) { a.facing = headingDegrees(a.pos, b.pos); b.facing = headingDegrees(b.pos, a.pos); }
}

// ---------- effects ----------
let stack = 0;
function floatText(ground, text, cls = "", ms = 1500) {
  const p = lifted(ground);
  const dy = (stack++ % 3) * 9;
  const g = el("g", { class: `fx-stagger fx-callout ${cls}`, transform: `translate(${p.x.toFixed(1)} ${(p.y - 22 - dy).toFixed(1)})` });
  g.style.setProperty("--ms", `${ms}ms`);
  const t = el("text", { class: "label", y: -10, "text-anchor": "middle" });
  t.textContent = text;
  g.append(t);
  map.fxLayer.append(g);
  setTimeout(() => g.remove(), ms);
}
function quake() { const z = $("zone"); z.classList.remove("quake"); void z.offsetWidth; z.classList.add("quake"); }
function log(text, cls = "") { const li = document.createElement("li"); li.className = cls; li.textContent = text; $("log").prepend(li); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// One hit on an object (from the buttons, or a blast). Returns its effect.
function strike(o, damage, { from = "hit" } = {}) {
  const def = OBJECT_TYPES[o.type];
  const at = objectCenter(board, o);
  if (!def.triangles.length) return "none";
  const r = hitObject(o, damage);
  if (from === "hit") map.impact(at, "gun");
  if (r.effect === "nothing") { floatText(at, "NO EFFECT", "none"); log(`${def.name} takes ${damage}: under its Threshold (${o.triangles[0].threshold}), nothing happens.`, "dim"); }
  else if (r.effect === "broke") { floatText(at, "△ BROKEN", "tri"); log(`${def.name} takes ${damage}: a △ breaks (${r.left} left).`, "tri"); }
  else if (r.effect === "destroyed") {
    explodeObject(o);
    if (o.type === "camera") { floatText(at, "SPARKS!", "tri"); for (let i = 0; i < 3; i += 1) setTimeout(() => map.impact({ x: at.x + (Math.random() - 0.5) * 12, y: at.y + (Math.random() - 0.5) * 12 }, "gun"), i * 160); log(`${def.name} takes ${damage}: its △ breaks. Sparks; the camera goes dark.`, "tri"); }
    else { floatText(at, "SMASHED", "tri"); map.impact(at, "punch"); map.ricochet(at, at); log(`${def.name} takes ${damage}: its △ breaks. It smashes into planks.`, "tri"); }
  } else if (r.effect === "explode") log(`${def.name} takes ${damage}: its last △ breaks!`, "tri");
  return r.effect;
}

async function hitTarget(damage) {
  const o = objects.find((x) => x.id === app.targetId);
  if (!o || app.busy || !breakable(o)) return;
  const effect = strike(o, damage);
  if (effect === "explode") await chain([o]);
  changed();
}

// Explosions follow the fight clock (Jason, 2026-12-07): whatever a blast sets
// off goes up CHAIN_DELAY seconds of fight time later, all of that wave at
// once. Stop the clock and the chain waits; fighters can still move between.
const CHAIN_DELAY = 0.5;
async function waitFight(seconds) {
  const until = app.clock + seconds;
  let noted = false;
  while (app.clock < until) {
    if (!app.running && !noted) { noted = true; log("The chain waits: the fight clock is stopped.", "tri"); }
    await wait(30);
  }
}
async function chain(first) {
  app.busy = true;
  if (!app.running) { app.running = true; log("The fight clock starts.", "tri"); }
  renderPanels();
  const rule = BLAST_RULES[app.rule];
  const done = new Set();
  $("roll").innerHTML = "";
  let wave = first;
  await wait(250);
  while (wave.length) {
    const next = [];
    for (const o of wave) {
    if (done.has(o.id)) continue;
    done.add(o.id);
    const def = OBJECT_TYPES[o.type];
    const roll = rollBlast(o, Math.random, { max: app.maxDice });
    explodeObject(o);
    const holes = breachAround(board, o, opened);
    for (const h of objectHexes(o)) map.explosion(hexCenter(board, h), rule.shares.length - 1);
    quake();
    renderObjects();
    const fighters = units.filter((u) => u.pos).map((u) => ({ id: u.id, hex: hexAt(board, u.pos), phase: u.phase }));
    const plan = blastPlan(board, objects, o, roll.raw, fighters, rule);
    showRoll(def, roll, plan, rule);
    log(`${def.name} explodes! ${def.blast.dice}d${def.blast.sides}: ${roll.results.join(" + ")} = ${roll.raw}.${holes ? " The blast blows a hole in the wall." : ""}`, "boom");
    await wait(120);
    for (const f of plan.fighters) {
      const u = unitById(f.id);
      u.taken += f.damage;
      u.last = `${f.damage} from the ${def.name} (${f.distance ? `${f.distance} hex away, ×${f.share}` : "same hex"}${f.phaseMult !== 1 ? `, ${u.phase} ×${f.phaseMult}` : ""})`;
      map.flash(u.id);
      floatText(u.pos, `−${f.damage}`, "dmg", 1700);
      log(`${u.character.name} takes ${f.damage} (${f.distance ? `${f.distance} hex away` : "same hex"}).`, "hurt");
    }
    for (const x of plan.objects) {
      const eff = strike(x.o, x.damage, { from: "blast" });
      if (eff === "explode") next.push(x.o);
    }
    if (objects.find((x) => x.id === app.targetId)?.flat) app.targetId = null;
    renderObjects();
    $("fighters").innerHTML = fightersHTML();
    }
    wave = next.filter((o) => !done.has(o.id));
    if (wave.length) { log(`${wave.length > 1 ? `${wave.length} more go` : "The next one goes"} up in ${CHAIN_DELAY} s of fight time.`, "tri"); await waitFight(CHAIN_DELAY); }
  }
  app.busy = false;
}

function showRoll(def, roll, plan, rule) {
  const box = $("roll");
  const dice = roll.results.map((v, i) => `<span class="d12 spin ${v === roll.sides ? "top" : ""}" style="animation-delay:${i * 60}ms">${v}</span>`).join("");
  const hits = [...plan.fighters.map((f) => `${esc(unitById(f.id).character.name)}: ${f.damage}`), ...plan.objects.map((x) => `${esc(OBJECT_TYPES[x.o.type].name)}: ${x.damage}${x.taken > 1 ? ` (×${x.taken})` : ""} vs △ ${x.o.triangles.find((t) => !t.broken)?.threshold ?? "-"}`)];
  box.insertAdjacentHTML("beforeend", `<div class="blast"><div class="title">💥 ${esc(def.name)} explodes · ${def.blast.dice}d${def.blast.sides}</div><div class="dice">${dice}</div>
    <div>= <span class="sum">${roll.raw}</span> <span class="sub">· ${esc(rule.label)}</span></div>
    <div class="sub" style="margin-top:4px">${hits.length ? hits.join(" · ") : "Nobody and nothing in reach."}</div></div>`);
  box.classList.add("on");
}

// ---------- the scene ----------
function resetScene() {
  objects.length = 0;
  opened = {};
  board.heights = {};
  board.walls = [];
  board.wallSeq = 0;
  map.refreshTerrain();
  const c = (col, row) => hexCenter(board, { col, row });
  // A short wall on the right, near the barrels.
  const w1 = c(7, 1), w2 = c(7, 3);
  addWall(board, { x: w1.x + R * 0.75, y: w1.y - R * 0.9 }, { x: w2.x + R * 0.75, y: w2.y + R * 0.9 });
  placeObject(board, objects, "car", { col: 3, row: 1 }, 30);
  placeObject(board, objects, "red-barrel", { col: 5, row: 2 }, 0);
  placeObject(board, objects, "propane-tank", { col: 6, row: 2 }, 0);
  placeObject(board, objects, "red-barrel", { col: 7, row: 2 }, 0);
  placeObject(board, objects, "table", { col: 1, row: 3 }, 0);
  placeObject(board, objects, "chair", { col: 0, row: 3 }, 0);
  placeObject(board, objects, "chair", { col: 2, row: 3 }, 180);
  placeObject(board, objects, "crate", { col: 4, row: 4 }, 0);
  placeObject(board, objects, "camera", { col: 0, row: 0 }, 30);
  app.targetId = objects[0].id;
  units[0].pos = c(2, 4); units[1].pos = c(8, 4);
  for (const u of units) { u.goal = null; u.taken = 0; u.last = ""; u.phase = "decision"; }
  faceEachOther();
  app.tool = ""; app.moving = null; app.clock = 0; app.running = false; app.busy = false;
  // Test settings back to normal (a reload can restore the old form values).
  app.rule = "half"; app.maxDice = false; $("rule").value = "half"; $("maxDice").checked = false;
  $("roll").classList.remove("on");
  $("log").innerHTML = "";
  changed();
  log("Arena reset.", "dim");
}

$("rule").innerHTML = Object.values(BLAST_RULES).map((r) => `<option value="${r.id}">${esc(r.label)}</option>`).join("");

// ---------- the frame loop ----------
let last = performance.now();
let lastSlow = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (app.running) app.clock += dt;
  // Dummies walk to where they were sent (about 3 hexes a second).
  let moved = false;
  for (const u of units) {
    if (!u.goal || !u.pos) continue;
    const dx = u.goal.x - u.pos.x, dy = u.goal.y - u.pos.y, d = Math.hypot(dx, dy);
    const step = HEX_STEP * 3 * dt;
    u.facing = headingDegrees(u.pos, u.goal);
    if (d <= step) { u.pos = { ...u.goal }; u.goal = null; faceEachOther(); renderPanels(); } else u.pos = { x: u.pos.x + (dx / d) * step, y: u.pos.y + (dy / d) * step };
    moved = true;
  }
  const shown = units.map((u) => (u.goal ? { ...u, phase: "execution", action: { id: "move" } } : u));
  map.render(shown, now, { frameAll: true, openedDoors: opened, selectedId: app.moving });
  map.renderWalls(opened);
  if (moved && now - lastSlow > 120) { lastSlow = now; renderOverlay(); }
  renderCameras();
  requestAnimationFrame(frame);
}
resetScene();
requestAnimationFrame(frame);
