// Hex map: icon-only (no text on the map). Hexes spring up into place when
// the map appears; characters are top-down sprites that rotate freely.
import { allHexes, boardSize, hexCenter, hexCorners, hexAt, inBoard, sameHex } from "../engine/hexgrid.js";
import { PHASE_COLORS } from "./stopwatch.js";

const NS = "http://www.w3.org/2000/svg";
// Sprite sheets are 4 frames of 64x64, drawn top-down facing right (east):
// standing, left arm forward, right arm forward, prone.
const FRAME = { stand: 0, leftArm: 1, rightArm: 2, prone: 3 };
// Walk cycle: standing, right arm forward, standing, left arm forward; 1/4 s each.
const WALK_CYCLE = [FRAME.stand, FRAME.rightArm, FRAME.stand, FRAME.leftArm];
const TURN_DEG_PER_SEC = 540; // icons turn smoothly to their new heading
const WALK_FRAME_MS = 250;
const SPRITE = 40;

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
    const { width, height } = boardSize(board);
    svg.setAttribute("viewBox", `0 0 ${width.toFixed(1)} ${height.toFixed(1)}`);
    this.hexLayer = el("g");
    this.labelLayer = el("g");
    this.lineLayer = el("g");
    this.tokenLayer = el("g");
    this.fxLayer = el("g");
    svg.append(this.hexLayer, this.labelLayer, this.lineLayer, this.tokenLayer, this.fxLayer);
    this.confirmLabel = el("text", { class: "hex-confirm", visibility: "hidden" });
    this.confirmLabel.textContent = "Confirm";
    this.labelLayer.append(this.confirmLabel);
    this.hexEls = new Map();
    this.tokens = new Map();
    this.walkStart = new Map();
    this.buildHexes();
    svg.addEventListener("click", (event) => this.handleTap(event));
  }

  key(hex) { return `${hex.col},${hex.row}`; }

  buildHexes() {
    for (const hex of allHexes(this.board)) {
      const points = hexCorners(this.board, hex).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      const poly = el("polygon", { points, class: "hex" });
      this.hexEls.set(this.key(hex), poly);
      this.hexLayer.append(poly);
    }
    this.springIn();
  }

  // Tiles spring up independently at random delays until the grid aligns.
  springIn() {
    for (const poly of this.hexEls.values()) {
      poly.classList.remove("spring");
      poly.style.animationDelay = `${(Math.random() * 0.6).toFixed(3)}s`;
      void poly.getBoundingClientRect();
      poly.classList.add("spring");
      // Drop the class once done so later highlight animations don't replay it.
      poly.addEventListener("animationend", (e) => { if (e.animationName === "hexSpring") poly.classList.remove("spring"); });
    }
  }

  handleTap(event) {
    const point = this.svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(this.svg.getScreenCTM().inverse());
    const hex = hexAt(this.board, local);
    if (inBoard(this.board, hex)) this.onHexTap(hex, local);
  }

  setHighlights({ targets = [], dest = null, placeable = false, picking = false } = {}) {
    for (const [key, poly] of this.hexEls) {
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
        this.confirmLabel.setAttribute("y", c.y.toFixed(1));
        this.confirmLabel.setAttribute("visibility", "visible");
      } else this.confirmLabel.setAttribute("visibility", "hidden");
    }
  }

  ensureToken(unit) {
    if (this.tokens.has(unit.id)) return this.tokens.get(unit.id);
    const g = el("g", { class: "token" });
    const base = el("circle", { r: 14, fill: unit.character.color, class: "token-base" });
    const ring = el("circle", { r: 19, class: "token-ring", stroke: "#2a3a30" });
    const spin = el("g");
    const viewport = el("svg", { x: -SPRITE / 2, y: -SPRITE / 2, width: SPRITE, height: SPRITE, viewBox: `${64 * FRAME.stand} 0 64 64`, overflow: "hidden" });
    const image = el("image", { href: `assets/sprites/${unit.character.sprite}-256x64.png`, width: 256, height: 64 });
    image.setAttribute("preserveAspectRatio", "none");
    viewport.append(image);
    spin.append(viewport);
    g.append(base, ring, spin);
    g.style.opacity = "0";
    g.style.transition = "opacity .4s";
    this.tokenLayer.append(g);
    const token = { g, base, ring, spin, viewport, image, sprite: unit.character.sprite };
    this.tokens.set(unit.id, token);
    requestAnimationFrame(() => { g.style.opacity = "1"; });
    return token;
  }

  render(units, now, { selectedId = null, preview = null } = {}) {
    let lines = "";
    for (const unit of units) {
      const token = this.ensureToken(unit);
      if (token.sprite !== unit.character.sprite) {
        token.sprite = unit.character.sprite;
        token.image.setAttribute("href", `assets/sprites/${unit.character.sprite}-256x64.png`);
      }
      token.base.setAttribute("fill", unit.character.color);
      if (!unit.pos) { token.g.setAttribute("visibility", "hidden"); continue; }
      token.g.setAttribute("visibility", "visible");
      token.g.setAttribute("transform", `translate(${unit.pos.x.toFixed(2)} ${unit.pos.y.toFixed(2)})`);
      // Turn the shortest way round toward the engine's heading.
      const goal = unit.facing || 0;
      if (token.heading == null) token.heading = goal;
      const diff = ((goal - token.heading) % 360 + 540) % 360 - 180;
      const step = TURN_DEG_PER_SEC * Math.min(0.1, (now - (token.lastNow ?? now)) / 1000);
      token.heading += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
      token.lastNow = now;
      token.spin.setAttribute("transform", `rotate(${token.heading.toFixed(1)})`);
      token.g.classList.toggle("selected", unit.id === selectedId);

      const moving = unit.action?.id === "move" && unit.phase === "execution";
      let frame = FRAME.stand;
      if (unit.defeated) frame = FRAME.prone;
      else if (moving) {
        if (!this.walkStart.has(unit.id)) this.walkStart.set(unit.id, now);
        const index = Math.floor((now - this.walkStart.get(unit.id)) / WALK_FRAME_MS) % WALK_CYCLE.length;
        frame = WALK_CYCLE[index];
      } else this.walkStart.delete(unit.id);
      token.viewport.setAttribute("viewBox", `${64 * frame} 0 64 64`);

      const phaseColor = unit.defeated ? "#2a3a30" : PHASE_COLORS[unit.phase] || (unit.ready ? "#ffffff" : "#2a3a30");
      token.ring.setAttribute("stroke", phaseColor);
      token.ring.setAttribute("stroke-opacity", unit.phase === "decision" && !unit.ready ? ".5" : "1");

      // Dashed magenta attack line while a punch is in progress.
      if (unit.action?.id === "punch" && ["preparation", "execution"].includes(unit.phase) || unit.awaitingResolution) {
        const target = units.find((u) => u.id === unit.action?.targetId);
        if (target?.pos) lines += `<line class="attack-line" x1="${unit.pos.x.toFixed(1)}" y1="${unit.pos.y.toFixed(1)}" x2="${target.pos.x.toFixed(1)}" y2="${target.pos.y.toFixed(1)}"/>`;
      }
      if (moving || (unit.action?.id === "move" && unit.phase === "preparation")) {
        lines += `<line class="move-line" x1="${unit.pos.x.toFixed(1)}" y1="${unit.pos.y.toFixed(1)}" x2="${unit.action.to.x.toFixed(1)}" y2="${unit.action.to.y.toFixed(1)}"/>`;
      }
    }
    if (preview) lines += `<line class="move-line" x1="${preview.from.x.toFixed(1)}" y1="${preview.from.y.toFixed(1)}" x2="${preview.to.x.toFixed(1)}" y2="${preview.to.y.toFixed(1)}"/>`;
    if (lines !== this.lastLines) {
      this.lineLayer.innerHTML = lines;
      this.lastLines = lines;
    }
  }

  flash(unitId) {
    const token = this.tokens.get(unitId);
    if (!token) return;
    token.g.classList.remove("flash");
    void token.g.getBoundingClientRect();
    token.g.classList.add("flash");
  }

  // A burst icon marks a critical hit on the target (no numbers on the map).
  burst(pos) {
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
