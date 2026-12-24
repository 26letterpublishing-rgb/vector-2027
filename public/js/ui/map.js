// Hex map: icon-only (no text on the map). Each hex is a short block: a top
// face plus its lower edge. When the map appears the blocks sprout up from
// below, each overshooting by its own amount, and settle level. Hovering (or
// touching) the map tilts it slightly so the lower edges show. Characters are
// top-down sprites that rotate freely and stay upright when the map tilts.
import { floorDefs, floorOf } from "./floors.js";
import { allHexes, boardSize, hexCenter, hexCorners, hexAt, hexDistance, inBoard, sameHex } from "../engine/hexgrid.js";
import { PHASE_COLORS } from "./stopwatch.js";
import { nearestWall, snapPoint } from "../engine/walls.js";
import { MECHS } from "../engine/config.js";
import { isLargeArena } from "../engine/fog.js";
import { catalogItem } from "../engine/shop.js";
import { tintPicture } from "./itemart.js";
import { sheetFrames } from "./sprites.js";
import { playReveal } from "./unseen.js";

// Things lying on the map show their Cart Mart picture, tinted in the item's
// colour (Jason, 2026-12-01: "get rid of any emoji on the combat field ...
// the bomb and the spear"). A tinted picture is made once and reused.
const groundTints = new Map();
function groundPicture(artId, color, image) {
  const src = `assets/items/${artId}.png`;
  const key = `${src}|${color || ""}`;
  const done = groundTints.get(key);
  if (typeof done === "string") { image.setAttribute("href", done); return; }
  image.setAttribute("href", src);
  if (!color) return;
  const job = done || tintPicture(src, color).then((url) => { groundTints.set(key, url); return url; }).catch(() => { groundTints.set(key, src); return src; });
  groundTints.set(key, job);
  job.then((url) => image.setAttribute("href", url));
}
// A Mech's sprite sheet name (assets/sprites/<name>-256x64.png).
// One sheet per colour; an unknown colour falls back to the first.
const mechSprite = (m) => {
  const def = MECHS[m.type];
  if (!def?.sprite) return "Heavy-Service-Robot";
  const colors = def.spriteColors || [];
  return colors.length ? `${def.sprite}-${colors.includes(m.color) ? m.color : colors[0]}` : def.sprite;
};

const NS = "http://www.w3.org/2000/svg";
// Sprite sheets are 4 frames of 64x64, drawn top-down facing right (east):
// standing, left arm forward, right arm forward, prone.
// A 6-frame sheet (384x64) adds melee and shoot (Jason, 2026-12-02): shown
// during the Execution of these actions. A 4-frame sheet stays standing.
const FRAME = { stand: 0, leftArm: 1, rightArm: 2, prone: 3, melee: 4, shoot: 5 };
const MELEE_ACTIONS = new Set(["punch", "slash", "tackle", "detain", "disarm"]);
const SHOOT_ACTIONS = new Set(["fire", "rocket", "throw", "throw-spear", "throw-back"]);
// Hit flash (Jason, 2026-12-02): a hit sprite flashes red, then fades.
// Reduced effects: a fainter, slower fade instead of none.
const HIT_FLASH = { peak: 0.8, ms: 380 };
const HIT_FLASH_GENTLE = { peak: 0.35, ms: 600 };
// Walk cycle: standing, right arm forward, standing, left arm forward.
// It is driven by distance, not time (Jason, 2026-11-28: "two steps per hex"):
// one full cycle = two steps = one hex travelled, so faster characters'
// steps quicken to match their speed and feet never slide.
const WALK_CYCLE = [FRAME.stand, FRAME.rightArm, FRAME.stand, FRAME.leftArm];
const STEPS_PER_HEX = 2;
const TURN_DEG_PER_SEC = 540; // icons turn smoothly to their new heading
const SPRITE = 40;
// Tilt: at full tilt the map's height is squashed to TILT_SQUASH and each hex
// shows a lower edge EDGE_DEPTH px thick.
const TILT_SQUASH = 0.84;
const HEX_INSET = 0.94;       // blocks are drawn 94% size, leaving thin gaps
const EDGE_DEPTH = 8;
const INTRO_TILT_MS = 1700;   // stay tilted while the hexes sprout in
const TILT_DELAY_MS = 5000;   // hover (or press and hold) this long before tilting
const TILT_IN_SECONDS = 3;    // tilting in takes this long
const TILT_OUT_RATE = 6;      // flattening speed on release (quick)
const FORCED_TILT_RATE = 9;   // damage show: snap into the isometric view (~0.3 s)
// Camera (Jason, 2026-11-28): on bigger arenas the view frames every fighter
// still standing, zooming out when they spread apart and in as they close.
// It never zooms in closer than the Small (8 x 4) board, or out past the
// whole arena, and it glides there (no jumps).
const CAMERA_PAD_HEXES = 2;   // space kept around the fighters, in hexes
const CAMERA_GLIDE_SEC = 0.45; // time constant of the glide (~1 s to settle)
// Picking where to move on a big arena: frame the mover at up to this many
// times the Small board's width (so hexes stay big enough to tap), not the
// whole arena. The mini-map can be tapped to look elsewhere.
const PICK_ZOOM_MAX = 3;
// Arenas with more than 512 hexes (bigger than 32 x 16; engine/fog.js isLargeArena) use a fast flat map
// (Jason, 2026-11-28: tilting 2,048 blocks ran at 4-6 fps): no 3D blocks, no
// tilt (the damage show stays flat too), the grid drawn as one shape that
// fades in instead of sprouting, and a single hover outline.
// Terrain: each level lifts a hex's top this many map units and gives it a
// taller side, visible even when the map isn't tilted.
const LEVEL_LIFT = 9;

function el(name, attrs = {}) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

export class HexMap {
  constructor(svg, board, { onHexTap }) {
    this.svg = svg;
    this.board = board;
    this.onHexTap = onHexTap;
    // The view always keeps the Small board's shape, so the page layout
    // never changes; a bigger arena is seen through this window.
    const base = boardSize({ ...board, cols: 8, rows: 4 });
    this.base = { w: base.width, h: base.height, aspect: base.width / base.height };
    this.cam = null;          // current view {x, y, w, h}, in map units
    this.frameAll = false;    // show the whole arena instead of following
    this.miniMap = null;
    // Everything on the ground plane lives in `world`, which is squashed
    // vertically when the map tilts.
    this.world = el("g", { class: "map-world" });
    this.hexLayer = el("g");
    this.watchLayer = el("g", { class: "hex-watches" });
    this.labelLayer = el("g");
    this.lineLayer = el("g");
    this.tokenLayer = el("g", { class: "token-layer" });
    this.revealHold = new Map(); // Unseen Movement: unitId -> where the reveal starts
    this.mechLayer = el("g", { class: "mech-layer" }); // empty Mechs (set pieces, or left behind)
    this.mechEls = new Map();
    this.fxLayer = el("g");
    this.wallLayer = el("g", { class: "wall-layer" });
    this.roomLayer = el("g", { class: "room-preview" });
    this.world.append(this.hexLayer, this.roomLayer, this.wallLayer, this.watchLayer, this.labelLayer, this.lineLayer, this.mechLayer, this.tokenLayer, this.fxLayer);
    // Shading for the blocks' lower edges: lit at the top, dark at the bottom.
    const defs = el("defs");
    defs.innerHTML = `<linearGradient id="hexEdgeShade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2c4437"/><stop offset=".55" stop-color="#16251d"/><stop offset="1" stop-color="#070c09"/></linearGradient>
      <filter id="hitRed" color-interpolation-filters="sRGB"><feFlood flood-color="#ff2a2a"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
    this.floorDefsEl = el("defs"); // the map floor's pictures (ui/floors.js)
    this.floor = "plain";
    svg.append(defs, this.floorDefsEl, this.world);
    this.confirmLabel = el("text", { class: "hex-confirm", visibility: "hidden" });
    this.confirmLabel.textContent = "Confirm";
    this.labelLayer.append(this.confirmLabel);
    this.hexEls = new Map();
    this.cells = [];
    this.tokens = new Map();
    this.walkStart = new Map();
    this.tilt = 0;
    this.appliedTilt = -1;
    this.holdSince = null; // when the current hover / press-and-hold began
    this.introUntil = 0;
    this.center = { x: this.base.w / 2, y: this.base.h / 2 };
    this.buildHexes();
    svg.addEventListener("click", (event) => this.handleTap(event));
    // GM brushes (setup): terrain {kind:"terrain", delta: +1|-1}; straight
    // walls {kind:"line", type}; rooms {kind:"room"} (drag a box); doors and
    // doorways {kind:"cut", type} (click a wall); {kind:"erase"} (drag across).
    this.brush = null;
    this.onPaint = () => {};
    this.onWallLine = () => {};
    this.onRoom = () => {};
    this.onCut = () => {};
    this.onErase = () => {};
    this.paintStroke = null;
    svg.addEventListener("pointerdown", (e) => this.paintStart(e));
    svg.addEventListener("pointermove", (e) => this.paintMove(e));
    for (const type of ["pointerup", "pointercancel"]) svg.addEventListener(type, () => this.paintEnd());
    // GM drag: press on a character and drag it to another hex.
    this.drag = null;
    this.canDrag = () => false;
    this.onDrop = () => {};
    svg.addEventListener("pointerdown", (e) => this.dragStart(e));
    svg.addEventListener("pointermove", (e) => this.dragMove(e));
    svg.addEventListener("pointerup", (e) => this.dragEnd(e));
    svg.addEventListener("pointercancel", () => { this.drag = null; });
    // Mouse: hovering for 5 s tilts the map; leaving flattens it.
    svg.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") this.holdSince = performance.now(); });
    svg.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") this.holdSince = null; });
    // Touch: pressing and holding for 5 s tilts it; lifting the finger flattens it.
    svg.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") this.holdSince = performance.now(); });
    for (const type of ["pointerup", "pointercancel"]) {
      svg.addEventListener(type, (e) => { if (e.pointerType !== "mouse") this.holdSince = null; });
    }
    svg.addEventListener("contextmenu", (e) => e.preventDefault()); // no long-press menu on phones
  }

  key(hex) { return `${hex.col},${hex.row}`; }

  // The arena changed size (GM, before a fight): rebuild the hexes and show
  // the whole new arena at once.
  rebuild() {
    this.hexLayer.replaceChildren();
    this.hexLayer.classList.remove("flat-in");
    this.hexEls.clear();
    this.cells = [];
    this.flatGrid = null;
    this.flatSig = null;
    this.wallSig = null;
    this.confirmKey = undefined;
    this.appliedTilt = -1;
    this.cam = null;
    this.buildHexes();
    this.drawFloor();
  }

  // Map floors (Jason, 2026-12-08): the GM's pick for this fight. "plain" is the original look.
  setFloor(key) {
    const next = floorOf(key).key;
    if (next === this.floor) return;
    this.floor = next;
    this.drawFloor();
  }
  drawFloor() {
    this.floorDefsEl.innerHTML = floorDefs(this.floor, this.board, HEX_INSET);
    if (this.floor === "plain") this.svg.removeAttribute("data-floor"); else this.svg.setAttribute("data-floor", this.floor);
  }

  get arenaSize() { return boardSize(this.board); }

  // Whether the arena is bigger than one screen (then the camera moves and
  // the mini-map shows).
  get bigArena() {
    const { width, height } = this.arenaSize;
    return width > this.base.w + 1 || height > this.base.h + 1;
  }

  // Where the camera wants to be: the whole arena, or the standing fighters
  // with some room around them.
  cameraTarget(units) {
    const { width: W, height: H } = this.arenaSize;
    const A = this.base.aspect;
    const fullW = Math.max(W, H * A, this.base.w);
    let w = fullW;
    let cx = W / 2;
    let cy = H / 2;
    const points = [];
    for (const u of units) {
      if (!u.pos || u.defeated) continue;
      points.push(u.pos);
      if (u.action?.id === "move" && u.action.to) points.push(u.action.to);
    }
    if (!this.frameAll && this.bigArena && this.pickAround) {
      // Picking a move: the mover in the middle, at most PICK_ZOOM_MAX out.
      w = Math.min(fullW, this.base.w * PICK_ZOOM_MAX);
      cx = this.pickAround.x;
      cy = this.pickAround.y;
    } else if (!this.frameAll && this.bigArena && points.length) {
      const pad = CAMERA_PAD_HEXES * Math.sqrt(3) * this.board.radius;
      const xs = points.map((p) => p.x);
      const ys = points.map((p) => p.y);
      const minX = Math.min(...xs) - pad, maxX = Math.max(...xs) + pad;
      const minY = Math.min(...ys) - pad, maxY = Math.max(...ys) + pad;
      w = Math.min(fullW, Math.max(this.base.w, maxX - minX, (maxY - minY) * A));
      cx = (minX + maxX) / 2;
      cy = (minY + maxY) / 2;
    }
    // A spot tapped on the mini-map: look there (same zoom) until the view
    // mode changes or "Follow fighters" is pressed.
    if (this.focus && !this.frameAll && this.bigArena) { cx = this.focus.x; cy = this.focus.y; }
    const h = w / A;
    // Keep the view inside the arena (centred where the arena is smaller).
    cx = w >= W ? W / 2 : Math.max(w / 2, Math.min(W - w / 2, cx));
    cy = h >= H ? H / 2 : Math.max(h / 2, Math.min(H - h / 2, cy));
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }

  updateCamera(units, dt) {
    const target = this.cameraTarget(units);
    if (!this.cam) this.cam = { ...target };
    else {
      const k = 1 - Math.exp(-dt / CAMERA_GLIDE_SEC);
      for (const key of ["x", "y", "w", "h"]) this.cam[key] += (target[key] - this.cam[key]) * k;
    }
    const c = this.cam;
    const box = `${c.x.toFixed(1)} ${c.y.toFixed(1)} ${c.w.toFixed(1)} ${c.h.toFixed(1)}`;
    if (box !== this.lastBox) { this.svg.setAttribute("viewBox", box); this.lastBox = box; }
    this.center = { x: c.x + c.w / 2, y: c.y + c.h / 2 };
  }

  // A small corner map of the whole arena: where everyone is and the part
  // in view. Only on arenas bigger than the screen. Real positions only.
  renderMiniMap(units) {
    const host = this.svg.parentElement;
    if (!host) return;
    // Only useful when part of the arena is out of view.
    const { width: aw, height: ah } = this.arenaSize;
    const show = this.bigArena && this.cam && (this.cam.w < aw - 8 && this.cam.h < ah - 8);
    if (!this.miniMap) {
      this.miniMap = document.createElement("div");
      this.miniMap.className = "mini-map";
      this.miniMap.setAttribute("role", "button");
      this.miniMap.setAttribute("aria-label", "Mini-map: tap to look at that part of the arena");
      host.append(this.miniMap);
      // Tap the mini-map to look at that spot (same zoom).
      this.miniMap.addEventListener("click", (event) => {
        const svg = this.miniMap.querySelector("svg");
        if (!svg) return;
        const r = svg.getBoundingClientRect();
        const { width: W, height: H } = this.arenaSize;
        this.focus = {
          x: Math.max(0, Math.min(W, ((event.clientX - r.left) / r.width) * W)),
          y: Math.max(0, Math.min(H, ((event.clientY - r.top) / r.height) * H)),
        };
        this.focusFresh = true;
        this.onFocus?.();
      });
    }
    this.miniMap.classList.toggle("hidden", !show);
    if (!show) return;
    const { width: W, height: H } = this.arenaSize;
    const c = this.cam;
    const dots = units.filter((u) => u.pos).map((u) => `<circle cx="${u.pos.x.toFixed(0)}" cy="${u.pos.y.toFixed(0)}" r="${(W / 45).toFixed(1)}" fill="${u.defeated ? "#3a4a40" : u.character.color}"/>`).join("");
    const pings = (this.signals || []).map((d) => `<circle class="mm-ping" cx="${d.pos.x.toFixed(0)}" cy="${d.pos.y.toFixed(0)}" r="${(W / 55).toFixed(1)}"/>`).join("");
    const html = `<svg viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}"><rect width="${W.toFixed(0)}" height="${H.toFixed(0)}" class="mm-arena"/>${dots}${pings}<rect class="mm-view" x="${Math.max(0, c.x).toFixed(0)}" y="${Math.max(0, c.y).toFixed(0)}" width="${Math.min(W, c.w).toFixed(0)}" height="${Math.min(H, c.h).toFixed(0)}"/></svg>`;
    if (html !== this.lastMini) { this.miniMap.innerHTML = html; this.lastMini = html; }
  }

  get flat() { return isLargeArena(this.board); }

  // Big arenas: every hex in one <path>, plus a small layer for the few
  // highlighted hexes and one hover outline.
  buildFlatHexes() {
    const d = allHexes(this.board).map((hex) => {
      const c = hexCenter(this.board, hex);
      return hexCorners(this.board, hex).map((p, i) => `${i ? "L" : "M"}${(c.x + (p.x - c.x) * HEX_INSET).toFixed(1)} ${(c.y + (p.y - c.y) * HEX_INSET).toFixed(1)}`).join("") + "Z";
    }).join("");
    this.flatGrid = el("path", { d, class: "hex flat-grid" });
    this.flatMarks = el("g", { class: "flat-marks" });
    this.flatHover = el("polygon", { class: "hex flat-hover", visibility: "hidden" });
    this.hexLayer.append(this.flatGrid, this.flatMarks, this.flatHover);
    this.hexLayer.classList.remove("flat-in");
    void this.hexLayer.getBoundingClientRect();
    this.hexLayer.classList.add("flat-in");
    if (!this.flatHoverBound) {
      this.flatHoverBound = true;
      this.svg.addEventListener("pointermove", (e) => this.flatHoverAt(e));
      this.svg.addEventListener("pointerleave", () => this.flatHover?.setAttribute("visibility", "hidden"));
    }
  }

  hexPoints(hex) {
    const c = hexCenter(this.board, hex);
    return hexCorners(this.board, hex).map((p) => `${(c.x + (p.x - c.x) * HEX_INSET).toFixed(1)},${(c.y + (p.y - c.y) * HEX_INSET).toFixed(1)}`).join(" ");
  }

  // The hex under the pointer gets an outline (only while placing or picking).
  flatHoverAt(event) {
    if (!this.flat || !this.flatHover) return;
    const active = this.svg.classList.contains("picking") || this.flatGrid.classList.contains("placeable");
    const hex = active ? hexAt(this.board, this.toWorld(event)) : null;
    if (!hex || !inBoard(this.board, hex)) { this.flatHover.setAttribute("visibility", "hidden"); return; }
    const key = this.key(hex);
    if (key !== this.flatHoverKey) { this.flatHoverKey = key; this.flatHover.setAttribute("points", this.hexPoints(hex)); }
    this.flatHover.setAttribute("visibility", "visible");
  }

  buildHexes() {
    if (this.flat) { this.buildFlatHexes(); return; }
    // Draw back rows first so nearer hexes overlap the edges of farther ones.
    const hexes = allHexes(this.board).sort((a, b) => hexCenter(this.board, a).y - hexCenter(this.board, b).y);
    for (const hex of hexes) {
      // Draw each block a little smaller than its cell so a thin gap shows
      // every block's lower edge when tilted.
      const c = hexCenter(this.board, hex);
      const ground = hexCorners(this.board, hex).map((p) => ({ x: c.x + (p.x - c.x) * HEX_INSET, y: c.y + (p.y - c.y) * HEX_INSET }));
      const cell = el("g", { class: "hex-cell" });
      const edge = el("polygon", { class: "hex-edge" });
      const poly = el("polygon", { class: "hex" });
      cell.append(edge, poly);
      this.hexEls.set(this.key(hex), poly);
      const entry = { cell, edge, poly, hex, ground, corners: ground, level: -1 };
      this.cells.push(entry);
      this.hexLayer.append(cell);
    }
    this.refreshTerrain();
    this.springIn();
  }

  levelOf(hex) { return (hex && this.board.heights?.[this.key(hex)]) || 0; }

  // How far a point on the map is lifted by the hex it's on.
  liftAt(pos) { return this.flat || !pos ? 0 : this.levelOf(hexAt(this.board, pos)) * LEVEL_LIFT; }

  // Heights changed (GM painting, or a phone receiving the GM's terrain):
  // lift each hex's top, tint it by level, and redraw its sides.
  refreshTerrain() {
    if (this.flat) return;
    for (const entry of this.cells) {
      const level = this.levelOf(entry.hex);
      if (level === entry.level) continue;
      entry.level = level;
      entry.corners = entry.ground.map((p) => ({ x: p.x, y: p.y - level * LEVEL_LIFT }));
      entry.poly.setAttribute("points", entry.corners.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "));
      for (let l = 1; l <= 4; l += 1) entry.poly.classList.toggle(`lvl-${l}`, level === l);
      entry.cell.classList.toggle("raised", level > 0);
    }
    this.appliedTilt = -1; // redraw the sides at the current tilt
    this.wallSig = null;   // walls sit on the raised tops: redraw them too
  }

  // The hex under a screen point, counting raised tops (a raised hex's top
  // sits above its ground position, so check the highest levels first).
  pickHex(local) {
    if (!this.flat && this.board.heights && Object.keys(this.board.heights).length) {
      for (let level = 4; level >= 1; level -= 1) {
        const hex = hexAt(this.board, { x: local.x, y: local.y + level * LEVEL_LIFT });
        if (inBoard(this.board, hex) && this.levelOf(hex) === level) return hex;
      }
    }
    return hexAt(this.board, local);
  }

  // The hexes sprout up from below at random moments, each overshooting by
  // its own height before settling level. The map stays tilted meanwhile so
  // the blocks' sides show, then eases flat.
  springIn() {
    if (this.flat) {
      // Big flat arenas just fade back in.
      this.hexLayer.classList.remove("flat-in");
      void this.hexLayer.getBoundingClientRect();
      this.hexLayer.classList.add("flat-in");
      return;
    }
    this.introUntil = performance.now() + INTRO_TILT_MS;
    this.tilt = 1;
    for (const { cell } of this.cells) {
      cell.classList.remove("sprout");
      cell.style.setProperty("--delay", `${(Math.random() * 0.7).toFixed(3)}s`);
      cell.style.setProperty("--rise", `${(4 + Math.random() * 16).toFixed(1)}px`);
      void cell.getBoundingClientRect();
      cell.classList.add("sprout");
    }
  }

  // Lower edge of a flat-top hex: the four bottom corners pushed down.
  edgePoints(corners, depth) {
    const bottom = [corners[0], corners[1], corners[2], corners[3]];
    const down = [...bottom].reverse().map((p) => ({ x: p.x, y: p.y + depth }));
    return [...bottom, ...down].map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  }

  updateTilt(now, dt) {
    if (this.flat) {
      // No tilt on big arenas: make sure the map is level and stop here.
      if (this.appliedTilt !== 0) { this.tilt = 0; this.appliedTilt = 0; this.squash = 1; this.world.setAttribute("transform", ""); }
      return;
    }
    const intro = now < this.introUntil;
    const held = this.holdSince != null && now - this.holdSince >= TILT_DELAY_MS;
    if (!held) this.riseStart = null;
    if (intro) this.tilt = 1;
    else if (this.forcedTilt) {
      // The damage show tilts the map fast and holds it there.
      this.tilt += (1 - this.tilt) * Math.min(1, dt * FORCED_TILT_RATE);
      if (this.tilt > 0.998) this.tilt = 1;
    } else if (held) {
      // Slow, steady tilt in over TILT_IN_SECONDS of real time (frame-rate independent).
      if (this.riseStart == null) { this.riseStart = now; this.riseFrom = this.tilt; }
      this.tilt = Math.min(1, this.riseFrom + (now - this.riseStart) / (TILT_IN_SECONDS * 1000));
    } else {
      this.tilt += (0 - this.tilt) * Math.min(1, dt * TILT_OUT_RATE); // quick return to flat
      if (this.tilt < 0.002) this.tilt = 0;
    }
    // Ease the tilt so it starts and ends gently.
    const eased = this.tilt * this.tilt * (3 - 2 * this.tilt);
    // The tilt pivots on the middle of the view, so it follows the camera.
    const { x, y } = this.center;
    const pivot = `${x.toFixed(1)},${y.toFixed(1)}`;
    const tiltChanged = Math.abs(eased - this.appliedTilt) >= 0.001;
    if (!tiltChanged && (eased === 0 || pivot === this.appliedPivot)) return;
    this.appliedPivot = pivot;
    this.squash = 1 - (1 - TILT_SQUASH) * eased;
    this.world.setAttribute("transform", eased === 0 ? "" : `translate(${x} ${y}) scale(1 ${this.squash.toFixed(4)}) translate(${-x} ${-y})`);
    if (!tiltChanged) return;
    this.appliedTilt = eased;
    // Edge depth in world units, so it reads EDGE_DEPTH px whatever the zoom.
    const zoom = this.cam ? this.cam.w / this.base.w : 1;
    const depth = (EDGE_DEPTH * eased * zoom) / this.squash;
    // A raised block's side reaches down to the ground (always visible),
    // plus the usual tilt depth.
    for (const { edge, corners, level } of this.cells) edge.setAttribute("points", this.edgePoints(corners, depth + Math.max(0, level) * LEVEL_LIFT));
  }

  // Map position of a pointer event, as a plain {x, y} (safe to copy).
  toWorld(event) {
    const point = this.svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const p = point.matrixTransform(this.world.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  }

  // Ignore the click that a browser sends right after a drag or a paint
  // stroke, but only briefly, so it can never swallow a later real tap.
  skipNextClick() {
    this.suppressClick = true;
    clearTimeout(this.suppressTimer);
    this.suppressTimer = setTimeout(() => { this.suppressClick = false; }, 350);
  }

  paintStart(event) {
    const brush = this.brush;
    if (!brush || (brush.kind === "terrain" && this.flat)) return;
    this.paintStroke = new Set();
    this.holdSince = null; // painting never tilts the map
    this.svg.setPointerCapture?.(event.pointerId);
    this.svg.classList.add("painting");
    const local = this.toWorld(event);
    if (brush.kind === "line" || brush.kind === "room") this.lineStart = this.snap(local);
    if (brush.kind === "cut") {
      // Door / doorway: cut into the wall under the pointer (one per click).
      const hit = nearestWall(this.board, local, this.board.radius * 0.45);
      if (hit) this.onCut(hit.wall.id, local, brush.type);
    }
    this.paintMove(event);
    event.preventDefault();
    event.stopImmediatePropagation(); // no character drag while painting
  }

  paintMove(event) {
    if (!this.paintStroke || !this.brush) return;
    const local = this.toWorld(event);
    const brush = this.brush;
    if (brush.kind === "terrain") {
      // The hex whose top is under the brush (each hex once per stroke, so a
      // hex rising under the brush isn't painted twice).
      const hex = this.pickHex(local);
      if (!inBoard(this.board, hex)) return;
      const k = this.key(hex);
      if (this.paintStroke.has(k)) return;
      this.paintStroke.add(k);
      this.onPaint([hex], brush.delta);
    } else if (brush.kind === "line" || brush.kind === "room") {
      // Rubber band: a straight wall (or a room box) from where the press
      // began to here, both ends snapped.
      if (!this.lineStart) return;
      this.lineEnd = this.snap(local);
      this.drawLinePreview(brush.kind, this.lineStart, this.lineEnd);
    } else if (brush.kind === "erase") {
      const hit = nearestWall(this.board, local, this.board.radius * 0.35);
      if (!hit || this.paintStroke.has(hit.wall.id)) return;
      this.paintStroke.add(hit.wall.id);
      this.onErase(hit.wall.id);
    }
  }

  paintEnd() {
    if (!this.paintStroke) return;
    this.paintStroke = null;
    const kind = this.brush?.kind;
    if ((kind === "line" || kind === "room") && this.lineStart && this.lineEnd) {
      const len = Math.hypot(this.lineEnd.x - this.lineStart.x, this.lineEnd.y - this.lineStart.y);
      if (len > this.board.radius * 0.3) {
        if (kind === "line") this.onWallLine(this.lineStart, this.lineEnd, this.brush.type);
        else this.onRoom(this.lineStart, this.lineEnd);
      }
    }
    this.lineStart = this.lineEnd = null;
    this.roomLayer.replaceChildren();
    this.skipNextClick(); // the click after a stroke isn't a tap
    this.svg.classList.remove("painting");
  }

  // Drawing snaps to wall ends and hex corners/centres within a third of a hex.
  snap(local) {
    const near = [];
    const c = hexAt(this.board, local);
    for (let dc = -1; dc <= 1; dc += 1) for (let dr = -1; dr <= 1; dr += 1) {
      const h = { col: c.col + dc, row: c.row + dr };
      if (!inBoard(this.board, h)) continue;
      near.push(hexCenter(this.board, h), ...hexCorners(this.board, h));
    }
    return snapPoint(this.board, local, { corners: near, radius: this.board.radius * 0.33 });
  }

  drawLinePreview(kind, a, b) {
    const f = (p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    this.roomLayer.innerHTML = kind === "room"
      ? `<polygon points="${f(a)} ${f({ x: b.x, y: a.y })} ${f(b)} ${f({ x: a.x, y: b.y })}"/>`
      : `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}"/><circle cx="${a.x.toFixed(1)}" cy="${a.y.toFixed(1)}" r="3"/><circle cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="3"/>`;
  }

  // Straight walls, doors (closed or swung open) and doorways.
  renderWalls(opened = {}) {
    const walls = Array.isArray(this.board.walls) ? this.board.walls : [];
    const sig = `${walls.map((w) => `${w.id}:${w.type}:${w.a.x},${w.a.y},${w.b.x},${w.b.y}`).join(";")}#${Object.keys(opened).join(";")}#${this.flat}`;
    if (sig === this.wallSig) return;
    this.wallSig = sig;
    let svg = "";
    const line = (cls, a, b) => `<line class="${cls}" x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}"/>`;
    for (const w of walls) {
      // Sit on raised ground: lift each end by the hex it stands on.
      const p = { x: w.a.x, y: w.a.y - this.liftAt(w.a) };
      const q = { x: w.b.x, y: w.b.y - this.liftAt(w.b) };
      const at = (t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      // Explosions blow holes: the wall is drawn around them, with rubble at the edges.
      const holes = Object.values(opened).filter((v) => v && typeof v === "object" && Number.isFinite(v.r));
      if (holes.length && w.type !== "open") {
        let pieces = [[0, 1]];
        const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y;
        const aa = dx * dx + dy * dy;
        for (const h of holes) {
          const fx = w.a.x - h.x, fy = w.a.y - h.y;
          const bb = 2 * (fx * dx + fy * dy), cc = fx * fx + fy * fy - h.r * h.r;
          const disc = bb * bb - 4 * aa * cc;
          if (disc <= 0) continue;
          const t1 = (-bb - Math.sqrt(disc)) / (2 * aa), t2 = (-bb + Math.sqrt(disc)) / (2 * aa);
          pieces = pieces.flatMap(([s, e]) => (t2 <= s || t1 >= e ? [[s, e]] : [[s, Math.max(s, t1)], [Math.min(e, t2), e]].filter(([x, y]) => y - x > 0.001)));
          for (const t of [t1, t2]) if (t > 0 && t < 1) { const r = at(t); svg += `<circle class="rubble" cx="${r.x.toFixed(1)}" cy="${r.y.toFixed(1)}" r="3.6"/>`; }
        }
        if (pieces.length !== 1 || pieces[0][0] !== 0 || pieces[0][1] !== 1) {
          for (const [s, e] of pieces) svg += line(w.type === "door" ? "door" : "wall", at(s), at(e));
          continue;
        }
      }
      if (w.type === "wall") svg += line("wall", p, q);
      else if (w.type === "open") svg += `<circle class="post" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2"/><circle class="post" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="3.2"/>`; // a gap between posts
      else if (w.type === "door" && opened[w.id]) {
        // Swung open: turned 70 degrees on its hinge.
        const ang = Math.atan2(q.y - p.y, q.x - p.x) + (70 * Math.PI) / 180;
        const len = Math.hypot(q.x - p.x, q.y - p.y) * 0.9;
        svg += line("door opened", p, { x: p.x + Math.cos(ang) * len, y: p.y + Math.sin(ang) * len }) + `<circle class="post" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="3.2"/>`;
      } else if (w.type === "door") svg += line("door", at(0.04), at(0.96));
    }
    this.wallLayer.innerHTML = svg;
  }

  enableDrag({ canDrag, onDrop }) {
    this.canDrag = canDrag;
    this.onDrop = onDrop;
  }

  dragStart(event) {
    const unitId = event.target.closest?.("[data-unit]")?.dataset.unit;
    if (!unitId || !this.canDrag(unitId)) return;
    this.drag = { unitId, pos: this.toWorld(event), moved: false, startX: event.clientX, startY: event.clientY };
    this.holdSince = null; // dragging a character never tilts the map
    this.svg.setPointerCapture?.(event.pointerId);
    this.svg.classList.add("dragging");
    event.preventDefault();
  }

  dragMove(event) {
    if (!this.drag) return;
    this.drag.pos = this.toWorld(event);
    if (Math.hypot(event.clientX - this.drag.startX, event.clientY - this.drag.startY) > 4) this.drag.moved = true;
  }

  dragEnd(event) {
    if (!this.drag) return;
    const { unitId, moved } = this.drag;
    const hex = this.pickHex(this.toWorld(event));
    this.drag = null;
    this.svg.classList.remove("dragging");
    if (moved) {
      this.skipNextClick(); // the click that follows a drag isn't a tap
      if (inBoard(this.board, hex)) this.onDrop(unitId, hex);
    }
  }

  handleTap(event) {
    if (this.suppressClick) { this.suppressClick = false; return; }
    const local = this.toWorld(event);
    const hex = this.pickHex(local);
    if (inBoard(this.board, hex)) this.onHexTap(hex, local);
  }

  setHighlights({ targets = [], dest = null, placeable = false, picking = false } = {}) {
    if (this.flat && this.flatGrid) {
      // Only the few highlighted hexes get their own shapes.
      const sig = `${targets.map((h) => this.key(h)).join(";")}|${dest ? this.key(dest) : ""}`;
      if (sig !== this.flatSig) {
        this.flatSig = sig;
        this.flatMarks.innerHTML = targets.map((h) => `<polygon class="hex target" points="${this.hexPoints(h)}"/>`).join("")
          + (dest ? `<polygon class="hex dest" points="${this.hexPoints(dest)}"/>` : "");
      }
      this.flatGrid.classList.toggle("placeable", placeable);
      this.svg.classList.toggle("picking", picking);
    } else for (const [key, poly] of this.hexEls) {
      poly.classList.toggle("target", targets.some((h) => this.key(h) === key));
      poly.classList.toggle("dest", Boolean(dest && this.key(dest) === key));
      poly.classList.toggle("placeable", placeable);
    }
    this.svg.classList.toggle("picking", picking);
    // The chosen move destination turns light green and reads "Confirm".
    const key = dest ? this.key(dest) : null;
    if (key !== this.confirmKey) {
      this.confirmKey = key;
      if (dest) {
        const c = hexCenter(this.board, dest);
        this.confirmLabel.setAttribute("x", c.x.toFixed(1));
        this.confirmLabel.setAttribute("y", (c.y - this.liftAt(c)).toFixed(1));
        this.confirmLabel.setAttribute("visibility", "visible");
      } else this.confirmLabel.setAttribute("visibility", "hidden");
    }
  }

  // Unseen Movement (Ghostwalker): on your own screen, a dashed ring where everyone else still sees you.
  renderUnseenMarks(marks) {
    if (!this.unseenLayer) { this.unseenLayer = el("g", { class: "unseen-marks" }); this.tokenLayer.before(this.unseenLayer); }
    const key = marks.map((m) => `${m.pos.x.toFixed(1)},${m.pos.y.toFixed(1)}`).join(";");
    if (key === this.unseenKey) return;
    this.unseenKey = key;
    this.unseenLayer.innerHTML = marks.map((m) => `<g transform="translate(${m.pos.x.toFixed(1)} ${(m.pos.y - this.liftAt(m.pos)).toFixed(1)})"><circle r="17" fill="none" stroke="#c58cff" stroke-width="2" stroke-dasharray="4 4" opacity=".75"><animate attributeName="stroke-dashoffset" from="0" to="16" dur="1.2s" repeatCount="indefinite"/></circle><text y="30" text-anchor="middle" font-size="8.5" fill="#c58cff" font-family="system-ui, sans-serif">they see you</text></g>`).join("");
  }
  // Unseen Movement: someone is seen again. Their token glitches out where it was seen, then fades in where they are.
  unseenReveal(unitId, from) {
    const token = this.tokens.get(unitId);
    if (!token || !from) return;
    this.revealHold.set(unitId, { ...from });
    playReveal(token.body, () => this.revealHold.delete(unitId)).finally(() => this.revealHold.delete(unitId));
  }

  ensureToken(unit) {
    if (this.tokens.has(unit.id)) return this.tokens.get(unit.id);
    const g = el("g", { class: "token", "data-unit": unit.id });
    const mech = el("g", { class: "token-mech" }); // a Mech the character pilots (turns with them)
    const base = el("circle", { r: 14, fill: unit.character.color, class: "token-base" });
    const ring = el("circle", { r: 19, class: "token-ring", stroke: "#2a3a30" });
    const watch = el("g", { class: "token-watch" }); // the ring as a stopwatch while acting
    const spin = el("g");
    const viewport = el("svg", { x: -SPRITE / 2, y: -SPRITE / 2, width: SPRITE, height: SPRITE, viewBox: `${64 * FRAME.stand} 0 64 64`, overflow: "hidden" });
    const image = el("image", { href: `assets/sprites/${unit.character.sprite}-256x64.png`, width: 256, height: 64 });
    image.setAttribute("preserveAspectRatio", "none");
    // The hit flash: the same sheet as a red silhouette over the sprite,
    // hidden until a hit (works for any sprite, Mechs included).
    const hit = el("image", { href: `assets/sprites/${unit.character.sprite}-256x64.png`, width: 256, height: 64, filter: "url(#hitRed)", class: "token-hit", display: "none" });
    hit.setAttribute("preserveAspectRatio", "none");
    viewport.append(image, hit);
    spin.append(viewport);
    // body: everything drawn for the token, so an effect can squash it (Unseen Movement's reveal) without
    // touching the position the outer <g> carries
    const body = el("g", { class: "token-body" });
    body.append(mech, base, ring, watch, spin);
    g.append(body);
    g.style.opacity = "0";
    g.style.transition = "opacity .4s";
    this.tokenLayer.append(g);
    const token = { g, body, mech, base, ring, watch, spin, viewport, image, hit, sprite: unit.character.sprite, sheetWidth: 256, mechKey: null };
    this.tokens.set(unit.id, token);
    requestAnimationFrame(() => { g.style.opacity = "1"; });
    return token;
  }

  // Empty Mechs on the map (piloted ones are drawn in their pilot's token).
  renderMechs(mechs) {
    const size = this.board.radius * 2.25; // a bit bigger than its hex (Jason)
    const empty = mechs.filter((m) => !m.pilotId && m.pos);
    for (const [id, node] of this.mechEls) if (!empty.some((m) => m.id === id)) { node.remove(); this.mechEls.delete(id); }
    for (const m of empty) {
      let node = this.mechEls.get(m.id);
      const key = mechSprite(m);
      if (!node) { node = el("g", { class: "mech-empty", "data-mech": m.id }); this.mechLayer.append(node); this.mechEls.set(m.id, node); }
      // The standing frame of the Mech's sprite sheet (like a character's).
      if (node.dataset.key !== key) {
        node.dataset.key = key;
        node.innerHTML = `<svg x="${(-size / 2).toFixed(1)}" y="${(-size / 2).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" viewBox="0 0 64 64" overflow="hidden"><image href="assets/sprites/${key}-256x64.png" width="256" height="64" preserveAspectRatio="none"/></svg>`;
      }
      const upright = this.squash && this.squash !== 1 ? ` scale(1 ${(1 / this.squash).toFixed(4)})` : "";
      node.setAttribute("transform", `translate(${m.pos.x.toFixed(2)} ${(m.pos.y - this.liftAt(m.pos)).toFixed(2)})${upright} rotate(${(m.facing || 0).toFixed(1)})`);
    }
  }

  // The Minigun's 60° cone: { from, heading (deg), degrees, length, ok }.
  renderCone(cone) {
    const key = cone ? `${cone.from.x.toFixed(1)},${cone.from.y.toFixed(1)},${cone.heading.toFixed(1)},${cone.length.toFixed(0)},${cone.ok}` : "";
    if (key === this.coneKey) return;
    this.coneKey = key;
    this.coneEl?.remove();
    this.coneEl = null;
    if (!cone) return;
    const p = { x: cone.from.x, y: cone.from.y - this.liftAt(cone.from) };
    const at = (deg) => { const r = (deg * Math.PI) / 180; return `${(p.x + Math.cos(r) * cone.length).toFixed(1)} ${(p.y + Math.sin(r) * cone.length).toFixed(1)}`; };
    const half = cone.degrees / 2;
    this.coneEl = el("path", { class: `minigun-cone ${cone.ok ? "ok" : "bad"}`, d: `M${p.x.toFixed(1)} ${p.y.toFixed(1)} L${at(cone.heading - half)} A${cone.length.toFixed(1)} ${cone.length.toFixed(1)} 0 0 1 ${at(cone.heading + half)} Z` });
    this.lineLayer.after(this.coneEl);
  }

  // Live grenades lying on the map (each its own picture) and hexes burning from an Incendiary.
  renderGrenades(grenades, burning, smoke = [], loose = []) {
    const key = `${grenades.map((g) => `${g.id}:${g.hex.col},${g.hex.row}`).join(";")}#${burning.map((b) => b.hexes.map((h) => `${h.col},${h.row}`).join(",")).join(";")}#${smoke.length}#${loose.map((l) => `${l.id}:${l.hex.col},${l.hex.row}`).join(";")}`;
    if (key === this.grenadeKey) return;
    this.grenadeKey = key;
    this.grenadeEl?.remove();
    this.grenadeEl = null;
    if (!grenades.length && !burning.length && !smoke.length && !loose.length) return;
    const g = el("g", { class: "grenade-layer" });
    // Smoke clouds (Smoke Grenade) and spears lying on the ground.
    for (const c of smoke) for (const h of c.hexes) {
      const p = this.lifted(hexCenter(this.board, h));
      g.append(el("circle", { class: "smoke-hex", cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: (this.board.radius * 0.95).toFixed(1) }));
    }
    const R = this.board.radius;
    for (const l of loose) {
      // A thrown spear: stuck in the ground where it landed, cracks around the
      // tip (Jason's picture, 2026-12-01). The tip (about 66% across, 76%
      // down the picture) sits on the middle of the hex.
      const p = this.lifted(hexCenter(this.board, l.hex));
      const size = R * 1.4;
      const img = el("image", { class: "ground-item spear-mark", x: (p.x - size * 0.66).toFixed(1), y: (p.y - size * 0.76).toFixed(1), width: size.toFixed(1), height: size.toFixed(1), preserveAspectRatio: "xMidYMid meet" });
      groundPicture("spear-thrown", null, img);
      g.append(img);
    }
    for (const b of burning) for (const h of b.hexes) {
      const c = this.lifted(hexCenter(this.board, h));
      g.append(el("circle", { class: "burning-hex", cx: c.x.toFixed(1), cy: c.y.toFixed(1), r: (this.board.radius * 0.78).toFixed(1) }));
    }
    grenades.forEach((n, i) => {
      // A live grenade: that grenade's own picture, ticking.
      const c = this.lifted(hexCenter(this.board, n.hex));
      // A Widowmaker Mine (Black Market weapons): a magenta disc, pulsing once armed.
      if (n.mine) { g.append(el("circle", { class: `mine-mark${n.armed ? " armed" : ""}`, cx: c.x.toFixed(1), cy: (c.y + R * 0.35).toFixed(1), r: (R * 0.22).toFixed(1) })); return; }
      const size = R * 0.95;
      const img = el("image", { class: "ground-item grenade-mark", x: (c.x + R * 0.5 + i * 3 - size / 2).toFixed(1), y: (c.y + R * 0.3 - size / 2).toFixed(1), width: size.toFixed(1), height: size.toFixed(1), preserveAspectRatio: "xMidYMid meet" });
      const art = catalogItem(n.grenade) ? n.grenade : "frag-grenade";
      groundPicture(art, catalogItem(art)?.colors?.[0], img);
      g.append(img);
    });
    this.lineLayer.after(g);
    this.grenadeEl = g;
  }

  // Hexes about to be hit (Special Delivery, Kamikaze Drone; engine/strikes.js): the hex, the ring of hexes around it,
  // and the seconds left. Everyone sees them. Amber: red is for pauses.
  renderStrikes(strikes) {
    const key = strikes.map((s) => `${s.id}:${this.levelOf(s.hex)}`).join(";");
    if (key !== this.strikeKey) {
      this.strikeKey = key;
      this.strikeEl?.remove();
      this.strikeNums?.remove();
      this.strikeEl = this.strikeNums = null;
      if (strikes.length) {
        const g = el("g", { class: "strike-layer" });
        const nums = el("g", { class: "strike-nums" }); // above the characters, at the hex's lower edge
        for (const s of strikes) {
          for (const h of allHexes(this.board).filter((x) => hexDistance(x, s.hex) === 1)) g.append(el("polygon", { class: "strike-near", points: this.strikePoints(h) }));
          g.append(el("polygon", { class: "strike-hex", points: this.strikePoints(s.hex) }));
          const c = this.lifted(hexCenter(this.board, s.hex));
          nums.append(el("text", { class: "strike-count", "data-strike": s.id, x: c.x.toFixed(1), y: (c.y + this.board.radius * 1.05).toFixed(1), "text-anchor": "middle", "font-size": (this.board.radius * 0.75).toFixed(1) }));
        }
        this.lineLayer.after(g);
        this.tokenLayer.after(nums);
        this.strikeEl = g;
        this.strikeNums = nums;
      }
    }
    for (const s of strikes) {
      const t = this.strikeNums?.querySelector(`[data-strike="${s.id}"]`);
      const n = String(Math.ceil(s.left - 1e-6));
      if (t && t.textContent !== n) t.textContent = n;
    }
  }
  // Ping (Signal Hunter, engine/ping.js): a signal dot on each enemy the players can't see. They blink near the end.
  renderSignals() {
    const list = this.signals || [];
    if (!list.length && !this.signalEl) return;
    if (!this.signalEl) { this.signalEl = el("g", { class: "signal-layer" }); this.tokenLayer.after(this.signalEl); }
    const have = new Map([...this.signalEl.children].map((g) => [g.dataset.signal, g]));
    for (const d of list) {
      let g = have.get(d.id);
      if (!g) {
        const r = this.board.radius;
        g = el("g", { class: "signal", "data-signal": d.id });
        g.append(el("circle", { class: "signal-wave", r: (r * 0.8).toFixed(1) }), el("circle", { class: "signal-wave late", r: (r * 0.8).toFixed(1) }), el("circle", { class: "signal-dot", r: (r * 0.2).toFixed(1) }));
        this.signalEl.append(g);
      }
      have.delete(d.id);
      const p = this.lifted(d.pos), at = `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`;
      if (g.getAttribute("transform") !== at) g.setAttribute("transform", at);
      g.classList.toggle("ending", d.left < 5);
    }
    for (const g of have.values()) g.remove();
    if (!list.length) { this.signalEl.remove(); this.signalEl = null; }
  }
  strikePoints(hex) {
    const c = this.lifted(hexCenter(this.board, hex)), flat = hexCenter(this.board, hex);
    return hexCorners(this.board, hex).map((p) => `${(p.x + c.x - flat.x).toFixed(1)},${(p.y + c.y - flat.y).toFixed(1)}`).join(" ");
  }

  render(units, now, { selectedId = null, preview = null, frameAll = false, pickAround = null, openedDoors = {}, mechs = [], cone = null, grenades = [], burning = [], smoke = [], loose = [], strikes = [], frozenId = null, unseenMarks = [] } = {}) {
    this.renderUnseenMarks(unseenMarks);
    // Counterattack's freeze: the map loses most of its colour, except the
    // one striking back (Jason: like Bayonetta's slow-down).
    this.svg.classList.toggle("time-frozen", Boolean(frozenId));
    this.renderMechs(mechs);
    this.renderCone(cone);
    this.renderGrenades(grenades, burning, smoke, loose);
    this.renderStrikes(strikes);
    this.renderSignals();
    const piloting = new Map(mechs.filter((m) => m.pilotId).map((m) => [m.pilotId, m]));
    const dt = Math.min(0.1, (now - (this.lastRender ?? now)) / 1000);
    this.renderWalls(openedDoors);
    this.frameAll = frameAll;
    this.pickAround = pickAround;
    // Switching view mode (whole arena / picking a move / following) drops
    // any spot chosen on the mini-map.
    const mode = frameAll ? "all" : pickAround ? "pick" : "follow";
    if (mode !== this.cameraMode) {
      this.cameraMode = mode;
      if (!this.focusFresh) this.focus = null; // a spot tapped just now survives the switch
    }
    this.focusFresh = false;
    this.updateCamera(units, dt);
    this.updateTilt(now, dt);
    this.renderMiniMap(units);
    this.lastRender = now;
    const upright = this.squash && this.squash !== 1 ? ` scale(1 ${(1 / this.squash).toFixed(4)})` : "";
    // Fighters can change completely (a phone joining a room's fight or
    // party): drop tokens for anyone no longer here.
    for (const [id, token] of this.tokens) {
      if (!units.some((u) => u.id === id)) { token.g.remove(); this.tokens.delete(id); this.walkStart.delete(id); }
    }
    let lines = "";
    for (const unit of units) {
      const token = this.ensureToken(unit);
      // Piloting a Mech: the Mech's sprite sheet replaces the character's
      // (Jason), drawn a bit bigger than the hex; it walks with the same frames.
      const mech = piloting.get(unit.id);
      const wanted = mech ? mechSprite(mech) : unit.character.sprite;
      if (token.sprite !== wanted) {
        token.sprite = wanted;
        token.image.setAttribute("href", `assets/sprites/${wanted}-256x64.png`);
        token.hit.setAttribute("href", `assets/sprites/${wanted}-256x64.png`);
        const s = mech ? this.board.radius * 2.25 : SPRITE;
        for (const [k, v] of Object.entries({ x: -s / 2, y: -s / 2, width: s, height: s })) token.viewport.setAttribute(k, v.toFixed(1));
        token.base.setAttribute("visibility", mech ? "hidden" : "visible");
        token.g.classList.toggle("in-mech", Boolean(mech));
      }
      // A 6-frame sheet is 384 wide: draw it at that width so frames stay 64.
      const frames = sheetFrames(wanted);
      const sheetWidth = 64 * frames;
      if (token.sheetWidth !== sheetWidth) {
        token.sheetWidth = sheetWidth;
        token.image.setAttribute("width", sheetWidth);
        token.hit.setAttribute("width", sheetWidth);
      }
      token.base.setAttribute("fill", unit.character.color);
      if (!unit.pos) { token.g.setAttribute("visibility", "hidden"); continue; }
      token.g.setAttribute("visibility", "visible");
      // Characters stay upright (not squashed) when the map tilts.
      // While the GM drags one, it follows the pointer.
      const held = this.revealHold.get(unit.id); // Unseen Movement: the reveal starts where they were seen
      const shown = held || (this.drag?.unitId === unit.id && this.drag.moved ? this.drag.pos : unit.pos);
      // Standing on a raised hex lifts the icon; it steps up or down smoothly.
      const liftGoal = this.drag?.unitId === unit.id ? 0 : this.liftAt(unit.pos);
      token.lift = token.lift == null ? liftGoal : token.lift + (liftGoal - token.lift) * Math.min(1, ((now - (token.lastNow ?? now)) / 1000) * 12);
      const lunge = this.lungeOffset(token, shown, now);
      token.g.setAttribute("transform", `translate(${(shown.x + lunge.x).toFixed(2)} ${(shown.y - token.lift + lunge.y).toFixed(2)})${upright}`);
      token.g.classList.toggle("lifted", this.drag?.unitId === unit.id && this.drag.moved);
      // Turn the shortest way round toward the engine's heading.
      const goal = unit.facing || 0;
      if (token.heading == null) token.heading = goal;
      const diff = ((goal - token.heading) % 360 + 540) % 360 - 180;
      const step = TURN_DEG_PER_SEC * Math.min(0.1, (now - (token.lastNow ?? now)) / 1000);
      token.heading += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
      token.lastNow = now;
      token.spin.setAttribute("transform", `rotate(${token.heading.toFixed(1)})`);
      token.g.classList.toggle("selected", unit.id === selectedId);
      token.g.classList.toggle("freeze-owner", unit.id === frozenId);

      // A Sprint's drift during the next action's Recovery slides them standing still: no steps (Jason, 2026-12-24).
      const moving = unit.action?.id === "move" && unit.phase === "execution";
      let frame = FRAME.stand;
      // Prone (Tackle or the Prone action): lying down, still in the fight.
      token.g.classList.toggle("prone", Boolean(unit.prone) && !unit.defeated);
      // A Mech never goes prone (Jason): its sheet has no prone frame to use.
      // Going prone shows at once: its 1 s can wait a long time while others choose (Jason, 2026-12-18).
      // The dashed ring still waits until they are really prone.
      const goingDown = unit.action?.id === "prone" && unit.phase === "recovery";
      if ((unit.defeated || unit.prone || goingDown) && !mech) frame = FRAME.prone;
      else if (moving) {
        // Add up the distance walked since the move began. Each step is half
        // a hex (neighbouring hex centres are sqrt(3) x radius apart) and
        // takes two frames, so the frame changes every quarter hex.
        const walk = this.walkStart.get(unit.id) || { x: unit.pos.x, y: unit.pos.y, dist: 0 };
        walk.dist += Math.hypot(unit.pos.x - walk.x, unit.pos.y - walk.y);
        walk.x = unit.pos.x;
        walk.y = unit.pos.y;
        this.walkStart.set(unit.id, walk);
        const hexStep = Math.sqrt(3) * this.board.radius;
        const framesPerHex = STEPS_PER_HEX * 2;
        const index = Math.floor((walk.dist / hexStep) * framesPerHex) % WALK_CYCLE.length;
        frame = WALK_CYCLE[index];
      } else this.walkStart.delete(unit.id);
      // Melee / shoot pose during an attack's Execution, on a 6-frame sheet
      // only (Jason, 2026-12-02); Recovery goes back to standing. Mechs keep
      // their own frames.
      if (frame === FRAME.stand && !mech && frames >= 6 && !unit.defeated && unit.phase === "execution") {
        if (MELEE_ACTIONS.has(unit.action?.id)) frame = FRAME.melee;
        else if (SHOOT_ACTIONS.has(unit.action?.id)) frame = FRAME.shoot;
      }
      token.viewport.setAttribute("viewBox", `${64 * frame} 0 64 64`);

      // The ring is the character's ATB colour. While they act (not while
      // moving), the ring itself becomes their stopwatch.
      const acting = !unit.defeated && unit.action && unit.action.id !== "move"
        && ["preparation", "execution", "recovery"].includes(unit.phase);
      const watchSvg = acting ? this.ringWatchSVG(unit) : "";
      if (watchSvg !== token.lastWatch) { token.watch.innerHTML = watchSvg; token.lastWatch = watchSvg; }
      token.ring.setAttribute("stroke", unit.defeated ? "#2a3a30" : acting ? "#0b0f0c" : unit.character.color);
      token.ring.setAttribute("stroke-opacity", unit.defeated ? ".6" : unit.phase === "decision" && !unit.ready ? ".55" : "1");
      token.ring.classList.toggle("ready", Boolean(unit.ready) && !unit.defeated);
      token.ring.style.color = unit.character.color; // the ready glow uses the ATB colour

      // Dashed magenta attack line while a punch is in progress.
      // A gun shows a thin gold sight line instead.
      if (["punch", "fire", "tackle", "minigun", "laser"].includes(unit.action?.id) && ["preparation", "execution"].includes(unit.phase) || unit.awaitingResolution) {
        const target = units.find((u) => u.id === unit.action?.targetId);
        if (target?.pos) lines += `<line class="${["fire", "minigun"].includes(unit.action?.id) ? "sight-line" : "attack-line"}" x1="${unit.pos.x.toFixed(1)}" y1="${(unit.pos.y - this.liftAt(unit.pos)).toFixed(1)}" x2="${target.pos.x.toFixed(1)}" y2="${(target.pos.y - this.liftAt(target.pos)).toFixed(1)}"/>`;
      }
      if (unit.action?.id === "move" && (moving || unit.phase === "preparation")) {
        // The rest of the route: from here through the remaining corners.
        const path = unit.action.path || [unit.action.from, unit.action.to];
        lines += this.routeLine([unit.pos, ...this.remainingCorners(path, unit.pos)]);
      }
    }
    if (preview) lines += this.routeLine(preview.points || [preview.from, preview.to]);
    if (lines !== this.lastLines) {
      this.lineLayer.innerHTML = lines;
      this.lastLines = lines;
    }
  }

  // A dotted move line through a route's corners, lifted onto raised hexes.
  routeLine(points) {
    const pts = points.filter(Boolean).map((p) => `${p.x.toFixed(1)},${(p.y - this.liftAt(p)).toFixed(1)}`).join(" ");
    return `<polyline class="move-line" fill="none" points="${pts}"/>`;
  }

  // The corners of a route still ahead of a mover at `pos`.
  remainingCorners(path, pos) {
    if (path.length <= 2) return [path[path.length - 1]];
    // Find the leg the mover is on (closest leg) and keep the corners after it.
    let best = 1;
    let bestD = Infinity;
    for (let i = 1; i < path.length; i += 1) {
      const a = path[i - 1], b = path[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((pos.x - a.x) * dx + (pos.y - a.y) * dy) / Math.max(1e-6, dx * dx + dy * dy)));
      const d = Math.hypot(a.x + dx * t - pos.x, a.y + dy * t - pos.y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return path.slice(best);
  }

  // ----- Ring stopwatch: the coloured ring around an acting character -----
  // Preparation (yellow), Execution (magenta), Recovery (purple) arcs run
  // clockwise from 12 o'clock around the icon, sized by real durations, and
  // wipe away as time passes. A cream tick marks impact; a white tick, "now".
  ringWatchSVG(unit) {
    const t = unit.action.timing;
    const total = (t.preparation || 0) + (t.execution || 0) + (t.recovery || 0);
    if (total <= 0) return "";
    const order = ["preparation", "execution", "recovery"];
    const idx = order.indexOf(unit.phase);
    const resolving = unit.awaitingResolution || unit.finishedExecution;
    const elapsed = resolving ? t.preparation + t.execution
      : order.slice(0, idx).reduce((s, ph) => s + (t[ph] || 0), 0) + (unit.elapsed || 0);
    const R = 19;
    const deg = (s) => (s / total) * 360;
    const pt = (theta, r = R) => {
      const a = ((theta - 90) * Math.PI) / 180;
      return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
    };
    const arc = (from, to, color) => {
      if (to - from < 0.5) return "";
      if (to - from >= 359.5) return `<circle r="${R}" fill="none" stroke="${color}" stroke-width="4"/>`;
      return `<path d="M${pt(from)} A${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${pt(to)}" fill="none" stroke="${color}" stroke-width="4"/>`;
    };
    const wipe = Math.min(360, deg(elapsed));
    let out = "";
    let start = 0;
    for (const phase of order) {
      const end = start + deg(t[phase] || 0);
      out += arc(Math.max(start, wipe), end, PHASE_COLORS[phase]);
      start = end;
    }
    const tick = (theta, color, w) => `<path d="M${pt(theta, R - 3.5)} L${pt(theta, R + 3.5)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
    const impact = deg((t.preparation || 0) + (t.execution || 0));
    if (impact > 0 && impact < 360) out += tick(impact, "#fff4e0", 1.6);
    if (wipe > 0 && wipe < 360) out += tick(wipe, "#ffffff", 2.2);
    return out;
  }

  // ----- (Retired) hex stopwatch: replaced by the ring stopwatch above -----
  // The hex border is the bezel; a band along its inner edge shows
  // Preparation / Execution / Recovery clockwise from 12 o'clock, sized by real
  // durations, and wipes away as time passes. The band stays outside the
  // character's icon and phase ring.
  renderHexWatches(units) {
    // Remember when each character arrived on their current hex, so that if two
    // share a hex the second arrival's stopwatch can sit just inside the first's.
    this.hexArrivals ??= new Map();
    let tick = (this.arrivalTick ??= 0);
    for (const unit of units) {
      if (!unit.pos) continue;
      const key = this.key(hexAt(this.board, unit.pos));
      const seen = this.hexArrivals.get(unit.id);
      if (!seen || seen.key !== key) this.hexArrivals.set(unit.id, { key, order: ++tick });
    }
    this.arrivalTick = tick;
    const occupants = new Map(); // hex key -> unit ids in arrival order
    for (const unit of units) {
      if (!unit.pos) continue;
      const a = this.hexArrivals.get(unit.id);
      if (!occupants.has(a.key)) occupants.set(a.key, []);
      occupants.get(a.key).push({ id: unit.id, order: a.order });
    }
    for (const list of occupants.values()) list.sort((x, y) => x.order - y.order);
    let svg = "";
    for (const unit of units) {
      if (!unit.pos || unit.defeated || !unit.action) continue;
      if (unit.action.id === "move") continue; // no hex stopwatch while moving (too distracting)
      const acting = ["preparation", "execution", "recovery"].includes(unit.phase);
      if (!acting) continue;
      const t = unit.action.timing;
      const total = (t.preparation || 0) + (t.execution || 0) + (t.recovery || 0);
      if (total <= 0) continue;
      const order = ["preparation", "execution", "recovery"];
      const idx = order.indexOf(unit.phase);
      const resolving = unit.awaitingResolution || unit.finishedExecution;
      const elapsed = resolving ? t.preparation + t.execution
        : order.slice(0, idx).reduce((s, ph) => s + (t[ph] || 0), 0) + (unit.elapsed || 0);
      const key = this.hexArrivals.get(unit.id).key;
      const ring = occupants.get(key).findIndex((o) => o.id === unit.id); // 0 = first arrival
      svg += this.hexWatchSVG(hexCenter(this.board, hexAt(this.board, unit.pos)), t, total, elapsed, ring);
    }
    if (svg !== this.lastWatches) {
      this.watchLayer.innerHTML = svg;
      this.lastWatches = svg;
    }
  }

  hexWatchSVG(c, t, total, elapsed, ring = 0) {
    const R = this.board.radius * HEX_INSET;
    // First arrival: band from the hex edge in to 80% (at mid-edge about 21 px from
    // the centre, just outside a lone icon's phase ring). A second character on the
    // same hex gets a thinner band just inside that, so the two never overlap.
    const OUTER = ring === 0 ? 1.0 : 0.77;
    const INNER = ring === 0 ? 0.8 : 0.62;
    // Distance from the centre to a flat-top hex's edge at screen angle phi.
    const apothem = R * Math.cos(Math.PI / 6);
    const edge = (phi) => {
      const m = ((phi % 60) + 60) % 60;
      return apothem / Math.cos(((m - 30) * Math.PI) / 180);
    };
    // theta: 0 at 12 o'clock, increasing clockwise.
    const point = (theta, scale) => {
      const phi = theta - 90;
      const r = edge(phi) * scale;
      return [c.x + r * Math.cos((phi * Math.PI) / 180), c.y + r * Math.sin((phi * Math.PI) / 180)];
    };
    const corners = [30, 90, 150, 210, 270, 330]; // hex corners, in theta
    const arc = (from, to, scale) => {
      const thetas = [from];
      for (let a = Math.ceil(from / 6) * 6; a < to; a += 6) thetas.push(a);
      for (const k of corners) if (k > from && k < to) thetas.push(k);
      thetas.push(to);
      return [...new Set(thetas)].sort((x, y) => x - y).map((a) => point(a, scale));
    };
    const band = (from, to, fill, opacity = 0.92) => {
      if (to - from < 0.2) return "";
      const outer = arc(from, to, OUTER);
      const inner = arc(from, to, INNER).reverse();
      const d = [...outer, ...inner].map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("") + "Z";
      return `<path d="${d}" fill="${fill}" fill-opacity="${opacity}"/>`;
    };
    const deg = (s) => (s / total) * 360;
    const wipe = Math.min(360, deg(elapsed));
    let out = band(0, 360, "#0b0f0c", 0.85); // dark track
    let start = 0;
    for (const phase of ["preparation", "execution", "recovery"]) {
      const end = start + deg(t[phase] || 0);
      out += band(Math.max(start, wipe), end, PHASE_COLORS[phase]);
      start = end;
    }
    // Impact marker at the end of Execution, and the hand at "now".
    const impact = deg((t.preparation || 0) + (t.execution || 0));
    const line = (theta, stroke, width) => {
      const [x1, y1] = point(theta, INNER - 0.04);
      const [x2, y2] = point(theta, OUTER + 0.02);
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`;
    };
    if (impact > 0 && impact < 360) out += line(impact, "#fff4e0", 1.6);
    if (wipe > 0 && wipe < 360) out += line(wipe, "#ffffff", 2.2);
    // The hex border becomes the stopwatch bezel (the inner stopwatch gets a thin one).
    const bezel = arc(0, 360, OUTER).map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    out += `<polygon points="${bezel}" fill="none" stroke="#a8825a" stroke-width="${ring === 0 ? 2.2 : 1.2}" stroke-linejoin="round"/>`;
    return `<g class="hex-watch">${out}</g>`;
  }

  // Damage (main.js calls this on every "damage" event): the base glows and
  // the sprite flashes red, then fades (Jason, 2026-12-02). Driven here, not
  // by CSS, so Reduced effects can soften it rather than switch it off.
  flash(unitId) {
    const token = this.tokens.get(unitId);
    if (!token) return;
    token.g.classList.remove("flash");
    void token.g.getBoundingClientRect();
    token.g.classList.add("flash");
    const gentle = document.body.classList.contains("reduced") || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const { peak, ms } = gentle ? HIT_FLASH_GENTLE : HIT_FLASH;
    const start = performance.now();
    const run = token.hitRun = {};
    token.hit.setAttribute("display", "inline");
    const step = (now) => {
      if (token.hitRun !== run) return; // a newer hit took over
      const t = Math.min(1, (now - start) / ms);
      // Gentle: a smooth fade. Full: a hard red pop that drops off quickly.
      const k = gentle ? Math.cos((t * Math.PI) / 2) : (1 - t) * (1 - t);
      token.hit.setAttribute("opacity", (peak * k).toFixed(3));
      if (t < 1) requestAnimationFrame(step);
      else { token.hit.setAttribute("display", "none"); token.hitRun = null; }
    };
    token.hit.setAttribute("opacity", peak.toFixed(3));
    requestAnimationFrame(step);
  }

  // ---------- attack animations (Jason, 2026-11-28) ----------
  lifted(ground) { return { x: ground.x, y: ground.y - this.liftAt(ground) }; }

  // A fighter's token jumps toward (or, negative, away from) a point and
  // springs back: a punch lunge, or a gun's recoil.
  lunge(unitId, toward, distance = 9, ms = 260) {
    const token = this.tokens.get(unitId);
    if (!token || !toward) return;
    token.lunge = { toward: { ...toward }, distance, start: performance.now(), ms };
  }

  lungeOffset(token, from, now) {
    const l = token.lunge;
    if (!l) return { x: 0, y: 0 };
    const t = (now - l.start) / l.ms;
    if (t >= 1 || t < 0) { if (t >= 1) token.lunge = null; return { x: 0, y: 0 }; }
    // Fast out, slower back.
    const k = t < 0.35 ? Math.sin((t / 0.35) * Math.PI / 2) : Math.cos(((t - 0.35) / 0.65) * Math.PI / 2);
    const dx = l.toward.x - from.x, dy = l.toward.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: (dx / len) * l.distance * k, y: (dy / len) * l.distance * k };
  }

  // A gunshot: muzzle flash at the shooter, a tracer streaking to the target.
  shot(fromGround, toGround) {
    const a = this.lifted(fromGround), b = this.lifted(toGround);
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const m = { x: a.x + ux * 17, y: a.y + uy * 17 }; // the muzzle, just past the token
    const angle = (Math.atan2(uy, ux) * 180) / Math.PI;
    const flash = el("g", { class: "fx-muzzle", transform: `translate(${m.x.toFixed(1)} ${m.y.toFixed(1)}) rotate(${angle.toFixed(1)})` });
    flash.innerHTML = `<polygon points="0,-5 16,0 0,5 4,0" fill="#fff7c2"/><polygon points="-2,-9 26,0 -2,9 6,0" fill="#ffb020" opacity=".85"/><circle r="6" fill="#fff" opacity=".9"/>`;
    const end = { x: b.x - ux * 10, y: b.y - uy * 10 };
    const tracer = el("line", { class: "fx-tracer", x1: m.x.toFixed(1), y1: m.y.toFixed(1), x2: end.x.toFixed(1), y2: end.y.toFixed(1) });
    tracer.style.setProperty("--len", len.toFixed(0));
    const smoke = el("circle", { class: "fx-smoke", cx: m.x.toFixed(1), cy: m.y.toFixed(1), r: 5 });
    this.fxLayer.append(tracer, flash, smoke);
    setTimeout(() => { flash.remove(); tracer.remove(); }, 450);
    setTimeout(() => smoke.remove(), 1200);
  }

  // A hit lands: sparks for a bullet, a shockwave ring for a punch.
  impact(ground, kind = "punch") {
    const p = this.lifted(ground);
    const g = el("g", { class: `fx-impact ${kind}`, transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})` });
    if (kind === "gun") {
      g.innerHTML = Array.from({ length: 9 }, (_, i) => {
        const a = (Math.PI * 2 * i) / 9 + Math.random() * 0.4;
        const r = 10 + Math.random() * 10;
        return `<line class="spark" x1="${(Math.cos(a) * 4).toFixed(1)}" y1="${(Math.sin(a) * 4).toFixed(1)}" x2="${(Math.cos(a) * r).toFixed(1)}" y2="${(Math.sin(a) * r).toFixed(1)}"/>`;
      }).join("") + `<circle r="5" fill="#fff3b0"/>`;
    } else {
      g.innerHTML = `<circle class="ring1" r="10"/><circle class="ring2" r="6"/>`;
    }
    this.fxLayer.append(g);
    setTimeout(() => g.remove(), 700);
  }

  // Stagger (Ability): dizzy stars circle the target and "STAGGERED" floats
  // above them for as long as their stopwatch is stopped.
  stagger(ground, ms = 2000) {
    const p = this.lifted(ground);
    const g = el("g", { class: "fx-stagger", transform: `translate(${p.x.toFixed(1)} ${(p.y - 26).toFixed(1)})` });
    g.style.setProperty("--ms", `${Math.max(600, ms)}ms`);
    g.innerHTML = `<g class="stars">${[0, 120, 240].map((a) => `<text transform="rotate(${a}) translate(13 0)" text-anchor="middle" dominant-baseline="central">✦</text>`).join("")}</g>
      <text class="label" y="-14" text-anchor="middle">STAGGERED</text>`;
    this.fxLayer.append(g);
    setTimeout(() => g.remove(), Math.max(600, ms));
  }

  // A word floating up over a fighter (e.g. "TACKLED!"), in the Stagger style.
  callout(ground, text, ms = 1400) {
    const p = this.lifted(ground);
    const g = el("g", { class: "fx-stagger fx-callout", transform: `translate(${p.x.toFixed(1)} ${(p.y - 26).toFixed(1)})` });
    g.style.setProperty("--ms", `${ms}ms`);
    g.innerHTML = `<text class="label" y="-14" text-anchor="middle"></text>`;
    g.querySelector("text").textContent = text;
    this.fxLayer.append(g);
    setTimeout(() => g.remove(), ms);
  }

  // A shot that misses: the round whips past the target and kicks up dust.
  ricochet(fromGround, toGround) {
    const a = this.lifted(fromGround), b = this.lifted(toGround);
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const side = Math.random() < 0.5 ? -1 : 1;
    const p = { x: b.x + (dx / len) * 22 - (dy / len) * 12 * side, y: b.y + (dy / len) * 22 + (dx / len) * 12 * side };
    const puff = el("g", { class: "fx-dust", transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})` });
    puff.innerHTML = `<circle r="4" cx="-3"/><circle r="5" cx="3" cy="-2"/><circle r="3" cy="3"/>`;
    this.fxLayer.append(puff);
    setTimeout(() => puff.remove(), 900);
  }

  // Katana: a bright curved slash across the target.
  slash(fromGround, toGround, { laser = false } = {}) {
    const a = this.lifted(fromGround), b = this.lifted(toGround);
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const g = el("g", { class: `fx-slash${laser ? " laser" : ""}`, transform: `translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${(angle + 90).toFixed(1)})` });
    g.innerHTML = `<path d="M-22,-6 Q0,-22 22,-6" class="edge"/><path d="M-18,-4 Q0,-16 18,-4" class="core"/>`;
    this.fxLayer.append(g);
    setTimeout(() => g.remove(), 520);
  }

  // Rocket: a projectile with a smoke trail flies from the launcher to where
  // it lands, over `ms` milliseconds (its flight time).
  // zigzag (Triple Rockets, Jason): small rockets that weave side to side.
  // A thrown grenade (Jason, 2026-12-08: the throw looked like a missile): the grenade's own picture, tumbling along
  // an arc, with no smoke trail.
  lob(fromGround, toGround, ms = 400, grenadeId = "frag-grenade") {
    const a = this.lifted(fromGround), b = this.lifted(toGround);
    const R = this.board.radius;
    const size = R * 0.8;
    const arc = Math.min(R * 2.6, Math.hypot(b.x - a.x, b.y - a.y) * 0.35 + R * 0.6); // how high it goes
    const thrown = grenadeId.startsWith("object:") ? grenadeId.slice(7) : null; // Throw Object: a Chair, Crate or Propane Tank
    const body = grenadeId.startsWith("body:") ? grenadeId.slice(5) : null; // the 9 Ball: a character (the sheet's first frame)
    const art = catalogItem(grenadeId) ? grenadeId : "frag-grenade";
    const g = el("g", { class: "fx-lob" });
    const img = el("image", { x: (-size / 2).toFixed(1), y: (-size / 2).toFixed(1), width: size.toFixed(1), height: size.toFixed(1), preserveAspectRatio: "xMidYMid meet" });
    if (body) {
      const big = R * 1.5, frame = el("svg", { x: (-big / 2).toFixed(1), y: (-big / 2).toFixed(1), width: big.toFixed(1), height: big.toFixed(1), viewBox: "0 0 64 64", overflow: "hidden" });
      Object.entries({ x: 0, y: 0, width: 256, height: 64, href: `assets/sprites/${body}-256x64.png` }).forEach(([k, v]) => img.setAttribute(k, v));
      frame.append(img); g.append(frame);
    } else if (thrown) img.setAttribute("href", `assets/objects/${thrown}.svg`);
    else groundPicture(art, catalogItem(art)?.colors?.[0], img);
    const shadow = el("ellipse", { class: "fx-lob-shadow", rx: (size * 0.32).toFixed(1), ry: (size * 0.12).toFixed(1) });
    if (!body) g.append(img);
    this.fxLayer.append(shadow, g);
    const start = performance.now();
    const spin = (Math.random() < 0.5 ? -1 : 1) * (540 + Math.random() * 360); // degrees over the flight
    const step = (now) => {
      const t = Math.min(1, (now - start) / Math.max(60, ms));
      const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      const up = Math.sin(t * Math.PI) * arc;
      shadow.setAttribute("cx", x.toFixed(1));
      shadow.setAttribute("cy", y.toFixed(1));
      shadow.setAttribute("opacity", (0.25 + 0.25 * (1 - Math.sin(t * Math.PI))).toFixed(2));
      g.setAttribute("transform", `translate(${x.toFixed(1)} ${(y - up).toFixed(1)}) rotate(${(spin * t).toFixed(1)})`);
      if (t < 1) requestAnimationFrame(step); else { g.remove(); shadow.remove(); }
    };
    requestAnimationFrame(step);
  }

  rocket(fromGround, toGround, ms = 400, { zigzag = false } = {}) {
    const a = this.lifted(fromGround), b = this.lifted(toGround);
    const baseAngle = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(baseAngle), ny = Math.cos(baseAngle); // sideways
    const phase = Math.random() * Math.PI * 2;
    const weave = (t) => (zigzag ? Math.sin(t * Math.PI * 5 + phase) * 11 * Math.sin(t * Math.PI) : 0);
    const g = el("g", { class: `fx-rocket${zigzag ? " small" : ""}` });
    g.innerHTML = zigzag
      ? `<polygon points="-6,-2 4,-2 8,0 4,2 -6,2" fill="#4b5563"/><polygon points="4,-2 8,0 4,2" fill="#ea580c"/><polygon points="-6,-2 -10,-5 -8,0 -10,5 -6,2" fill="#fbbf24" class="flame"/>`
      : `<polygon points="-9,-3 6,-3 12,0 6,3 -9,3" fill="#5b6b3a"/><polygon points="6,-3 12,0 6,3" fill="#dc2626"/><polygon points="-9,-3 -14,-7 -12,0 -14,7 -9,3" fill="#fbbf24" class="flame"/>`;
    this.fxLayer.append(g);
    const start = performance.now();
    let lastPuff = 0;
    const step = (now) => {
      const t = Math.min(1, (now - start) / Math.max(60, ms));
      const w = weave(t);
      const x = a.x + (b.x - a.x) * t + nx * w, y = a.y + (b.y - a.y) * t + ny * w;
      // Point the way it's actually going (the weave turns it).
      const dt = 0.01;
      const w2 = weave(Math.min(1, t + dt));
      const ahead = { x: a.x + (b.x - a.x) * Math.min(1, t + dt) + nx * w2, y: a.y + (b.y - a.y) * Math.min(1, t + dt) + ny * w2 };
      const angle = t < 1 && zigzag ? (Math.atan2(ahead.y - y, ahead.x - x) * 180) / Math.PI : (baseAngle * 180) / Math.PI;
      g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)})`);
      if (now - lastPuff > 35) {
        lastPuff = now;
        const puff = el("circle", { class: "fx-smoke trail", cx: x.toFixed(1), cy: y.toFixed(1), r: 4 });
        this.fxLayer.insertBefore(puff, g);
        setTimeout(() => puff.remove(), 900);
      }
      if (t < 1) requestAnimationFrame(step); else g.remove();
    };
    requestAnimationFrame(step);
  }

  // The rocket explodes: a fireball that swells out to the blast's reach
  // (3 hexes), a shockwave ring and smoke.
  explosion(ground, reachHexes = 3) {
    const p = this.lifted(ground);
    const reach = Math.sqrt(3) * this.board.radius * (reachHexes + 0.5);
    const g = el("g", { class: "fx-explosion", transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})` });
    g.style.setProperty("--reach", (reach / 20).toFixed(2));
    g.innerHTML = `<circle class="wave" r="20"/><circle class="ball" r="20"/><circle class="core" r="12"/>`
      + Array.from({ length: 10 }, (_, i) => {
        const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.5;
        const d = reach * (0.35 + Math.random() * 0.4);
        return `<circle class="puff" r="${(8 + Math.random() * 8).toFixed(1)}" cx="${(Math.cos(ang) * d).toFixed(1)}" cy="${(Math.sin(ang) * d).toFixed(1)}" style="animation-delay:${(Math.random() * 120).toFixed(0)}ms"/>`;
      }).join("");
    this.fxLayer.append(g);
    setTimeout(() => g.remove(), 1600);
  }

  // A burst icon marks a critical hit on the target (no numbers on the map).
  burst(ground) {
    const pos = { x: ground.x, y: ground.y - this.liftAt(ground) };
    const spikes = Array.from({ length: 16 }, (_, i) => {
      const r = i % 2 ? 7 : 16;
      const a = (Math.PI * 2 * i) / 16;
      return `${(pos.x + r * Math.cos(a)).toFixed(1)},${(pos.y + r * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
    const node = el("polygon", { points: spikes, class: "burst" });
    this.fxLayer.append(node);
    setTimeout(() => node.remove(), 1000);
  }
}

export { sameHex };
