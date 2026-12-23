// The Stats view (Jason, 2026-12-23): on a player's home screen it takes the place of the Turn Puck and the map.
// Numbers: engine/statsview.js. Look: css/app.css (.stats-zone).
import { statCorners, statTiles } from "../engine/statsview.js";
import { ATTRIBUTE_COLORS } from "./attrcolors.js"; // read at draw time (Colorblind Options swap them)

const W = 380, H = 346, CX = 190, CY = 174, R = 110;
const GREEN = "#4ade80", ORANGE = "#f5a742";
// Past the rim about half as fast, so a point stays clear of the labels.
const past = (v) => (v <= 1 ? v : Math.min(1 + (v - 1) * 0.48, 1.12));
const num = (n) => Number(n).toLocaleString("en-US");
const f1 = (n) => n.toFixed(1);

function chart(corners, parts, calm) {
  const n = corners.length;
  const angle = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const at = (i, d) => [CX + Math.cos(angle(i)) * d, CY + Math.sin(angle(i)) * d];
  const ringOf = (d) => corners.map((_, i) => at(i, d).map(f1).join(",")).join(" ");
  const label = corners.map((c) => (c.hidden ? "one hidden Attribute" : `${c.key} ${c.rating}${c.max ? `, Skills ${c.level} of ${c.max}` : ""}`)).join("; ");
  let h = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Attributes and Skills: ${label}"><polygon points="${ringOf(R)}" fill="#0f1713"/>`;
  for (const q of [0.25, 0.5, 0.75, 1]) h += `<polygon points="${ringOf(R * q)}" fill="none" stroke="${q === 1 ? "#4b6a57" : "#22332a"}" stroke-width="${q === 1 ? 1.6 : 1}"/>`;
  corners.forEach((c, i) => { const p = at(i, R); h += `<line x1="${CX}" y1="${CY}" x2="${f1(p[0])}" y2="${f1(p[1])}" stroke="${c.hidden ? "#33433a" : ATTRIBUTE_COLORS[c.key]}" stroke-opacity=".38"/>`; });
  const shape = (part, color, fill) => {
    const skills = part === "skillPart";
    const used = corners.map((c, i) => ({ c, i })).filter(({ c }) => !c.hidden && c[part] != null);
    const points = used.map(({ c, i }) => at(i, Math.max(parts[part + c.key] || 0, 0.015) * R));
    let s = `<polygon points="${points.map((p) => p.map(f1).join(",")).join(" ")}" fill="${color}" fill-opacity="${fill}" stroke="${color}" stroke-width="2.4" stroke-linejoin="round"${skills ? ' stroke-dasharray="5 4"' : ""}/>`;
    used.forEach(({ c }, j) => {
      const [x, y] = points[j].map(f1);
      if (c[part] > 1) s += `<circle cx="${x}" cy="${y}" r="9" fill="${color}" fill-opacity=".3">${calm ? "" : '<animate attributeName="r" values="7;11;7" dur="1.8s" repeatCount="indefinite"/>'}</circle>`;
      s += skills ? `<rect x="${f1(x - 3)}" y="${f1(y - 3)}" width="6" height="6" fill="${color}" stroke="#0b100e"/>` : `<circle cx="${x}" cy="${y}" r="4" fill="${ATTRIBUTE_COLORS[c.key]}" stroke="#0b100e"/>`;
    });
    return s;
  };
  h += shape("ratingPart", GREEN, 0.2) + shape("skillPart", ORANGE, 0.14);
  corners.forEach((c, i) => {
    const cos = Math.cos(angle(i)), side = cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle", p = at(i, R * 1.2 + 16);
    const x = f1(p[0] - (side === "start" ? 10 : side === "end" ? -10 : 0)), y = p[1];
    if (c.hidden) { h += `<text x="${x}" y="${f1(y + 7)}" text-anchor="${side}" font-size="22" font-weight="700" fill="#6f8577">?</text>`; return; }
    h += `<text x="${x}" y="${f1(y - 1)}" text-anchor="${side}" font-size="14" font-weight="700" fill="${ATTRIBUTE_COLORS[c.key]}">${c.key} <tspan fill="#d9f7e4">${c.rating}</tspan></text>`;
    if (c.max) h += `<text x="${x}" y="${f1(y + 13)}" text-anchor="${side}" font-size="11" fill="${ORANGE}">${c.level}/${c.max}</text>`;
  });
  return `${h}</svg>`;
}

const tiles = (list, cls) => `<div class="stat-tiles ${cls}">${list.map(([v, label, kind = ""]) => `<div><b class="${kind}">${typeof v === "number" ? num(v) : v}</b><small>${label}</small></div>`).join("")}</div>`;

let shown = null, frame = 0, drawn = ""; // where the points are now, so a raise glides from there
export function drawStats(zone, c, { calm = false } = {}) {
  const corners = statCorners(c), t = statTiles(c), sig = JSON.stringify([c.id, corners, t, calm, ATTRIBUTE_COLORS]);
  if (sig === drawn && zone.firstChild) return;
  drawn = sig;
  live = { corners, calm };
  cancelAnimationFrame(frame);
  zone.innerHTML = `<div class="stat-chart"></div><div class="stat-legend"><span><i></i>Attributes</span><span><i class="s"></i>Skills</span></div>
    <div class="stat-head">Right now</div>${tiles(t.now, "now")}<div class="stat-head">Record</div>${tiles(t.record, "rec")}`;
  const box = zone.firstChild, to = {};
  for (const o of corners) for (const part of ["ratingPart", "skillPart"]) if (o[part] != null) to[part + o.key] = past(o[part]);
  const was = base; base = to;
  if (lie) { for (const k in to) lie[k] = lie[k] == null || lie[k] === was[k] ? to[k] : Math.min(lie[k], to[k]); drawLie(zone); return; } // still lowered
  const from = shown || {};
  const put = (q) => { shown = Object.fromEntries(Object.entries(to).map(([k, v]) => [k, (from[k] || 0) + (v - (from[k] || 0)) * q])); box.innerHTML = chart(corners, shown, calm); };
  if (calm || document.hidden) { put(1); return; }
  put(0);
  let t0 = 0;
  const step = (now) => { t0 ||= now; const q = Math.min(1, (now - t0) / 550); put(1 - (1 - q) ** 3); if (q < 1) frame = requestAnimationFrame(step); };
  frame = requestAnimationFrame(step);
}
// The map is back: the next time, the chart grows from the middle again.
export function clearStats(zone) { if (!drawn) return; cancelAnimationFrame(frame); zone.innerHTML = ""; shown = null; drawn = ""; lie = null; }

// The spider on the web (ui/webspider.js, hallucination #90) pulls the points in: the chart, its numbers too, shows `lie` (where
// each point is now) until the chart is cleared, so leaving the Stats view puts it right. The character itself never changes.
let lie = null, base = {}, live = null;
export const chartLies = () => Boolean(lie);
// The number a pulled point shows: its share of the real one.
export const lowered = (value, at, home, least = 0) => (value && home > 0 ? Math.max(Math.min(least, value), Math.round(value * Math.min(1, at / home))) : value);
function drawLie(zone) {
  const said = live.corners.map((c) => (c.hidden ? c : { ...c, rating: lowered(c.rating, lie["ratingPart" + c.key], base["ratingPart" + c.key], 1), ...(c.max ? { level: lowered(c.level, lie["skillPart" + c.key], base["skillPart" + c.key]) } : {}) }));
  zone.firstChild.innerHTML = chart(said, lie, live.calm);
}
export function holdChart(zone) {
  if (!drawn || !live || lie) return null;
  cancelAnimationFrame(frame);
  const mine = lie = { ...base }; shown = { ...base };
  return {
    at: mine, held: () => lie === mine && Boolean(zone.firstChild), corners: () => live.corners, base: () => base,
    draw: () => drawLie(zone),
    free: () => { if (lie === mine) lie = null; }, // (it took nothing)
    // The chart's middle and its rim, on the screen.
    place() { const r = zone.querySelector(".stat-chart svg")?.getBoundingClientRect(), k = r ? r.width / W : 0; return k ? { x: r.left + CX * k, y: r.top + CY * k, R: R * k } : null; },
  };
}
