// Map objects on the fight map (Jason, 2026-12-07; rules in engine/mapobjects.js,
// pictures in assets/objects/*.svg drawn by ui/objectart.js). Same look as the
// approved objects-preview.html: the object, its shadow, height bars, its △
// Triangles, and each Security Camera's view cone, which sweeps with the fight
// clock and turns red while a PC is in it.
import { hexCenter } from "../engine/hexgrid.js";
import { punchClear, lineOfSight } from "../engine/terrain.js";
import { OBJECT_TYPES, objectHexes, objectCenter, objectHeightAt, cameraLook, cameraSees } from "../engine/mapobjects.js";
import { PX_UNITS, objectArt, ART_PIVOT } from "./objectart.js";

const NS = "http://www.w3.org/2000/svg";
const el = (name, attrs = {}) => { const n = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };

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

export class MapObjectsView {
  constructor(map) {
    this.map = map;
    this.coneLayer = el("g", { class: "obj-layer cone-layer" });
    this.objLayer = el("g", { class: "obj-layer" });
    this.topLayer = el("g", { class: "obj-layer" });
    map.world.insertBefore(this.coneLayer, map.wallLayer);
    map.world.insertBefore(this.objLayer, map.mechLayer);
    map.world.insertBefore(this.topLayer, map.mechLayer);
    this.sig = "";
    this.cameras = [];
    this.coneSig = "";
  }

  // objects: combat.state.objects; time: the fight clock, combat.state.time (Jason: cameras turn
  // with ATB time: still in setup and while paused, faster at a faster clock speed);
  // pcs: [{ pos }] PCs on the map; opened: the fight's openedDoors; selectedId: outlined (GM).
  render(objects = [], { time = 0, pcs = [], opened = {}, selectedId = null } = {}) {
    const map = this.map, board = map.board, R = board.radius;
    const lifted = (p) => ({ x: p.x, y: p.y - map.liftAt(p) });
    const sig = JSON.stringify([objects, selectedId, map.flat, board.cols, board.rows, board.heights]);
    if (sig !== this.sig) {
      this.sig = sig;
      this.objLayer.replaceChildren();
      this.topLayer.replaceChildren();
      this.cameras = [];
      // Remnants (scorch marks, planks) first, under everything else.
      const order = [...objects].sort((a, b) => Number(Boolean(b.flat)) - Number(Boolean(a.flat)));
      for (const o of order) {
        const def = OBJECT_TYPES[o.type];
        if (!def) continue;
        const art = o.destroyed ? def.wreck || def.art : def.art;
        const at = lifted(objectCenter(board, o));
        if (o.flat) { this.objLayer.append(image(art, 0, at)); continue; }
        const node = el("g", { "data-obj": o.id });
        node.append(el("ellipse", { class: "obj-shadow", cx: (at.x + 2).toFixed(1), cy: (at.y + 3).toFixed(1), rx: (o.roof ? R * 1.45 : R * 0.6).toFixed(1), ry: (R * 0.55).toFixed(1) }));
        const pic = image(art, o.type === "camera" ? o.dir : o.roof ? o.dir + 180 : o.dir, at);
        node.append(pic);
        this.objLayer.append(node);
        if (o.type === "camera") this.cameras.push({ o, pic, at });
        // Height bars, one per level the object adds, at each hex's lower right.
        for (const h of objectHexes(o)) {
          const lv = objectHeightAt(objects, h);
          if (!lv) continue;
          const c = lifted(hexCenter(board, h));
          const pip = el("g", { class: `pip l${lv}`, transform: `translate(${(c.x + R * 0.42).toFixed(1)} ${(c.y + R * 0.36).toFixed(1)})` });
          for (let i = 0; i < lv; i += 1) pip.append(el("rect", { x: -4, y: (-i * 4.5).toFixed(1), width: 8, height: 3.4, rx: 0.8 }));
          this.topLayer.append(pip);
        }
        // Its △ Triangles above it (broken ones dark).
        if (o.triangles.length && !o.destroyed) {
          const n = o.triangles.length;
          const g = el("g", { transform: `translate(${at.x.toFixed(1)} ${(at.y - (o.roof ? 8 : R * 0.62)).toFixed(1)})` });
          o.triangles.forEach((t, i) => {
            const x = (i - (n - 1) / 2) * 10;
            g.append(el("path", { d: `M${x} -4.6L${x + 4.4} 3.6H${x - 4.4}Z`, fill: t.broken ? "#05090b" : "#ff9f3a", stroke: t.broken ? "rgba(255,255,255,.2)" : "#ffd6a0", "stroke-width": 0.9, "stroke-linejoin": "round" }));
          });
          this.topLayer.append(g);
        }
      }
      const t = objects.find((o) => o.id === selectedId);
      if (t) for (const h of objectHexes(t)) this.topLayer.append(el("polygon", { class: "sel", points: map.hexPoints(h) }));
    }
    this.renderCameras(objects, time, pcs, opened);
  }

  // The cameras turn while the clock runs; the cone stops at walls and closed doors.
  renderCameras(objects, clock, pcs, opened) {
    const board = this.map.board;
    const step = Math.sqrt(3) * board.radius;
    const v = OBJECT_TYPES.camera.view;
    let html = "";
    for (const { o, pic, at } of this.cameras) {
      if (o.destroyed) continue;
      const look = cameraLook(o, clock);
      pic.setAttribute("transform", `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${look.toFixed(1)})`);
      const red = pcs.some((u) => u.pos && cameraSees(board, objects, o, look, u.pos, lineOfSight, opened));
      const len = step * (v.hexes + 0.5);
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
      // Red here is Jason's own ask (2026-12-07): "its view cone turns red if a pc is in view".
      html += `<path d="M${at.x.toFixed(1)} ${at.y.toFixed(1)} L${pts.join(" L")} Z" fill="${red ? "rgba(255,59,48,.28)" : "rgba(200,225,210,.10)"}" stroke="${red ? "rgba(255,90,80,.9)" : "rgba(200,225,210,.35)"}" stroke-width="1.2"/>`;
    }
    if (html !== this.coneSig) { this.coneLayer.innerHTML = html; this.coneSig = html; }
  }
}
