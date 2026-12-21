// A picture of what's on the screen now, painted onto one small canvas (for the death save's melt, ui/deathscene.js).
// Browsers can't photograph a page, and copying the page itself many times ran iPhones out of memory (2026-12-13).
// So this paints the visible boxes, words, pictures and drawings by hand. Close enough to melt; not exact.
const color = (c) => c && c !== "none" && c !== "transparent" && !/^rgba\(.*, 0\)$|\/ 0\)$/.test(c);
const COLORS = /(?:rgba?|color)\([^)]+\)|#[0-9a-f]{3,8}\b/gi;

function fillFrom(g, colors, x, y, w, h) {
  if (colors.length < 2) return colors[0];
  const grad = g.createLinearGradient(x, y, x, y + h);
  colors.forEach((c, i) => { try { grad.addColorStop(i / (colors.length - 1), c); } catch { /* not a colour */ } });
  return grad;
}
function box(g, r, radius) {
  const k = Math.max(0, Math.min(radius || 0, r.width / 2, r.height / 2));
  g.beginPath();
  if (!k) { g.rect(r.left, r.top, r.width, r.height); return; }
  g.moveTo(r.left + k, r.top);
  g.arcTo(r.right, r.top, r.right, r.bottom, k); g.arcTo(r.right, r.bottom, r.left, r.bottom, k);
  g.arcTo(r.left, r.bottom, r.left, r.top, k); g.arcTo(r.left, r.top, r.right, r.top, k);
  g.closePath();
}
const picture = (g, img, ...at) => { try { g.drawImage(img, ...at); } catch { /* not loaded */ } };

// Symbols from the dice icons file (<use href="…svg#d6">): the browser won't show their insides, so the file is read once.
let symbols = null;
fetch("assets/vector-dice-icons.svg").then((r) => (r.ok ? r.text() : "")).then((t) => { if (t) symbols = new DOMParser().parseFromString(t, "image/svg+xml"); }).catch(() => {});
function symbol(g, el, s) {
  const [file, id] = (el.getAttribute("href") || "").split("#"), from = file ? symbols : document;
  const sym = id && from?.getElementById(id), svg = el.ownerSVGElement?.getBoundingClientRect();
  if (!sym || !svg?.width) return;
  const [vx, vy, vw, vh] = (sym.getAttribute("viewBox") || "0 0 48 48").split(/[ ,]+/).map(Number), k = Math.min(svg.width / vw, svg.height / vh);
  g.save(); g.translate(svg.left + (svg.width - vw * k) / 2, svg.top + (svg.height - vh * k) / 2); g.scale(k, k); g.translate(-vx, -vy);
  const alpha = g.globalAlpha, tone = (v) => (v === "currentColor" ? s.color : v);
  for (const p of sym.querySelectorAll("path")) {
    const d = new Path2D(p.getAttribute("d")), fill = p.getAttribute("fill") || "#000", line = p.getAttribute("stroke") || "none";
    if (fill !== "none") { g.globalAlpha = alpha * Number(p.getAttribute("fill-opacity") ?? 1); g.fillStyle = tone(fill); g.fill(d); }
    if (line !== "none") { g.globalAlpha = alpha; g.strokeStyle = tone(line); g.lineWidth = Number(p.getAttribute("stroke-width")) || 1; g.lineJoin = "round"; g.stroke(d); }
  }
  g.restore();
}

// Words: one line at a time, each where the browser put it
function words(g, node, s) {
  const text = node.data;
  if (!text.trim()) return;
  const range = document.createRange();
  g.fillStyle = s.color; g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; g.textBaseline = "middle"; g.textAlign = "left";
  const spaced = parseFloat(s.letterSpacing) > 1; // spread-out letters go one by one
  const up = s.textTransform === "uppercase";
  if (s.writingMode !== "horizontal-tb") { // sideways tabs
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    g.save(); g.translate(r.left + r.width / 2, r.top + r.height / 2); g.rotate(/^matrix\(-1/.test(s.transform) ? -Math.PI / 2 : Math.PI / 2); g.textAlign = "center";
    g.fillText(up ? text.trim().toUpperCase() : text.trim(), 0, 0, r.height); g.restore();
    return;
  }
  let line = "", start = null;
  const put = () => { if (line.trim()) g.fillText(up ? line.toUpperCase() : line, start.left, start.top + start.height / 2, start.width); line = ""; start = null; };
  for (const bit of text.matchAll(spaced ? /\S/g : /\S+\s*/g)) {
    range.setStart(node, bit.index); range.setEnd(node, bit.index + bit[0].trimEnd().length);
    const r = range.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
    if (start && (spaced || Math.abs(r.top - start.top) > 3)) put();
    if (!start) start = { left: r.left, top: r.top, height: r.height, width: 0 };
    start.width = Math.max(1, r.right - start.left);
    line += bit[0].replace(/\s+/g, " ");
  }
  put();
}

function paintOf(g, el, value, b) {
  const id = /url\(["']?[^#]*#([^"')]+)/.exec(value)?.[1];
  if (!id) return value;
  const stops = [...(el.ownerSVGElement?.querySelectorAll(`#${CSS.escape(id)} stop`) || [])].map((x) => {
    const c = getComputedStyle(x), [r, gr, bl, al = 1] = (c.stopColor.match(/[\d.]+/g) || [0, 0, 0]).map(Number);
    return `rgba(${r}, ${gr}, ${bl}, ${al * Number(c.stopOpacity)})`;
  });
  return stops.length ? fillFrom(g, stops, b.x, b.y, b.width, b.height) : null;
}
function shape(g, el, s, scale) {
  const m = el.getScreenCTM?.();
  if (!m) return;
  const n = (k) => el[k]?.baseVal?.value || 0, tag = el.localName;
  g.setTransform(scale * m.a, scale * m.b, scale * m.c, scale * m.d, scale * m.e, scale * m.f);
  if (tag === "image") {
    const img = new Image(); img.src = el.href.baseVal; // in the browser's cache already
    if (img.complete && img.naturalWidth) picture(g, img, n("x"), n("y"), n("width"), n("height"));
    return;
  }
  const b = el.getBBox();
  if (tag === "text") {
    g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; g.textBaseline = "alphabetic"; g.textAlign = "left";
    const p = el.getNumberOfChars() ? el.getStartPositionOfChar(0) : b;
    if (color(s.fill)) { g.fillStyle = paintOf(g, el, s.fill, b) || "#fff"; g.fillText(el.textContent, p.x, p.y); }
    return;
  }
  const path = new Path2D();
  if (tag === "path") path.addPath(new Path2D(el.getAttribute("d") || ""));
  else if (tag === "circle" || tag === "ellipse") path.ellipse(n("cx"), n("cy"), n(tag === "circle" ? "r" : "rx"), n(tag === "circle" ? "r" : "ry"), 0, 0, Math.PI * 2);
  else if (tag === "rect") path.rect(n("x"), n("y"), n("width"), n("height"));
  else if (tag === "line") { path.moveTo(n("x1"), n("y1")); path.lineTo(n("x2"), n("y2")); }
  else if (tag === "polygon" || tag === "polyline") { [...el.points].forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y))); if (tag === "polygon") path.closePath(); }
  else return;
  const alpha = g.globalAlpha;
  const fill = color(s.fill) && tag !== "line" ? paintOf(g, el, s.fill, b) : null;
  if (fill) { g.globalAlpha = alpha * Number(s.fillOpacity); g.fillStyle = fill; g.fill(path); }
  const stroke = color(s.stroke) ? paintOf(g, el, s.stroke, b) : null;
  if (stroke) { g.globalAlpha = alpha * Number(s.strokeOpacity); g.strokeStyle = stroke; g.lineWidth = parseFloat(s.strokeWidth) || 1; g.setLineDash(s.strokeDasharray === "none" ? [] : s.strokeDasharray.split(/[ ,]+/).map(parseFloat)); g.stroke(path); }
}

const SKIP = "script, style, link, iframe, template, .ds-own, defs, clipPath, mask, symbol, filter, linearGradient, radialGradient, pattern, title, desc";
let leave = null;
function paint(g, el, alpha, scale) {
  if (el === leave || el.matches(SKIP)) return;
  const s = getComputedStyle(el);
  if (s.display === "none") return;
  alpha *= Number(s.opacity);
  if (alpha < 0.02) return;
  const r = el.getBoundingClientRect(), seen = s.visibility !== "hidden", nested = el instanceof SVGSVGElement && el.ownerSVGElement, inSvg = el instanceof SVGElement && !(el instanceof SVGSVGElement);
  const off = r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth;
  if (off && (inSvg || nested || s.overflow !== "visible")) return;
  g.save();
  g.globalAlpha = alpha;
  if (el.localName === "use") { if (seen) { try { symbol(g, el, s); } catch { /* an odd symbol */ } } g.restore(); return; }
  if (inSvg) { if (seen && el.localName !== "g") { try { shape(g, el, s, scale); } catch { /* an odd shape */ } } g.setTransform(scale, 0, 0, scale, 0, 0); if (el.localName === "text") { g.restore(); return; } }
  else if (nested) {
    // One frame cut out of a sprite sheet: only its own window shows
    const m = el.parentNode.getScreenCTM?.(), n = (k) => el[k].baseVal.value;
    if (m && s.overflow !== "visible") {
      g.setTransform(scale * m.a, scale * m.b, scale * m.c, scale * m.d, scale * m.e, scale * m.f);
      g.beginPath(); g.rect(n("x"), n("y"), n("width"), n("height")); g.clip();
      g.setTransform(scale, 0, 0, scale, 0, 0);
    }
  } else {
    if (el.localName === "input" && el.type === "range") { // a slider: its line and its knob
      if (seen && !off) {
        const y = r.top + r.height / 2, k = (el.value - (el.min || 0)) / ((el.max || 100) - (el.min || 0) || 1);
        g.fillStyle = "#4a524d"; g.fillRect(r.left, y - 3, r.width, 6);
        g.fillStyle = color(s.accentColor) && s.accentColor !== "auto" ? s.accentColor : "#8fd3a8"; g.beginPath(); g.arc(r.left + 8 + k * (r.width - 16), y, 8, 0, Math.PI * 2); g.fill();
      }
      g.restore(); return;
    }
    const round = parseFloat(s.borderTopLeftRadius);
    if (seen && !off && r.width) {
      if (color(s.backgroundColor)) { box(g, r, round); g.fillStyle = s.backgroundColor; g.fill(); }
      const tones = s.backgroundImage.includes("gradient") && !s.backgroundImage.includes("repeating") ? s.backgroundImage.match(COLORS) : null;
      if (tones) { box(g, r, round); g.fillStyle = fillFrom(g, tones, r.left, r.top, r.width, r.height); g.fill(); }
      const edge = parseFloat(s.borderTopWidth);
      const sides = ["Top", "Right", "Bottom", "Left"].map((k) => [parseFloat(s[`border${k}Width`]) || 0, s[`border${k}Color`]]);
      if (sides.some(([w, c]) => w !== sides[0][0] || c !== sides[0][1])) { // not the same all round: each side on its own
        g.save(); box(g, r, round); g.clip();
        sides.forEach(([w, c], i) => { if (!w || !color(c)) return; g.fillStyle = c; g.fillRect(i === 1 ? r.right - w : r.left, i === 2 ? r.bottom - w : r.top, i % 2 ? w : r.width, i % 2 ? r.height : w); });
        g.restore();
      } else if (edge && color(s.borderTopColor)) { box(g, r, round); g.strokeStyle = s.borderTopColor; g.lineWidth = edge; g.stroke(); }
      if (el.localName === "img" || el.localName === "canvas") picture(g, el, r.left, r.top, r.width, r.height);
    }
    if (s.overflow !== "visible") { box(g, r, round); g.clip(); }
  }
  for (const child of el.childNodes) {
    if (child.nodeType === 3) { if (seen && !off && !(el instanceof SVGElement)) words(g, child, s); } else if (child.nodeType === 1) paint(g, child, alpha, scale);
  }
  g.restore();
}

// One thing by itself, nothing behind it: cut out exactly along its own outline. `without`: a part of it to leave out.
export function elementPicture(el, maxScale = 1.5, without = null) {
  const scale = Math.min(devicePixelRatio || 1, maxScale), r = el.getBoundingClientRect(), all = document.createElement("canvas"), c = document.createElement("canvas");
  all.width = Math.round(innerWidth * scale); all.height = Math.round(innerHeight * scale); c.width = Math.ceil(r.width * scale); c.height = Math.ceil(r.height * scale);
  const g = all.getContext("2d"); g.scale(scale, scale); leave = without;
  try { paint(g, el, 1, scale); } finally { leave = null; }
  c.getContext("2d").drawImage(all, -r.left * scale, -r.top * scale);
  return c;
}

// maxScale keeps it small: a phone's 3x screen doesn't need a 3x picture here.
export function screenPicture(maxScale = 1.5) {
  const scale = Math.min(devicePixelRatio || 1, maxScale, 1600 / Math.max(innerWidth, innerHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(innerWidth * scale); canvas.height = Math.round(innerHeight * scale);
  const g = canvas.getContext("2d");
  g.scale(scale, scale);
  const s = getComputedStyle(document.body);
  g.fillStyle = color(s.backgroundColor) ? s.backgroundColor : "#050a07"; g.fillRect(0, 0, innerWidth, innerHeight);
  const layers = [...document.body.children].map((el) => { const c = getComputedStyle(el); return { el, z: c.position === "static" ? -1 : Number(c.zIndex) || 0 }; });
  for (const { el } of layers.sort((a, b) => a.z - b.z)) { try { paint(g, el, 1, scale); } catch (e) { console.warn("screen picture", e); } }
  return canvas;
}
