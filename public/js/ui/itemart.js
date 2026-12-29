// Cart Mart item pictures (Jason, 2026-11-28: "create the graphics for each
// of these"). Each is a small SVG painted in the colour the player picked:
// base colour, a darker shade for edges and a lighter one for shine, worked
// out from the colour. Camo colours get camo spots.
import { colorHex } from "../engine/shop.js";
import { ITEM_PICTURES } from "./itempictures.js";

// ---------- Real pictures (Marketplace Art, 2026-11-30) ----------
// An item with a picture in assets/items/ shows it; anything else keeps its
// drawn SVG below. Colour choices tint only the picture's grey and black
// parts (Jason's plan: "gray-metal bodies so the game tints only the gray
// parts"), so wood stocks, coloured trim and the dark outline stay as drawn.
// The tint is worked out once per item and colour in a canvas and cached.
const PICTURE_DIR = "assets/items/";
const tinted = new Map(); // "art|Colour" -> data URL, "pending" or "plain" (this device can't recolour it)
const jobs = new Map(); // "art|Colour" -> the promise of its data URL

// A picture that doesn't arrive is asked for again (Jason, 2026-12-28: "two times the Ability Graphics were just a box with
// an X in them"): one lost request used to leave a broken picture until the page was reloaded.
const TRIES = [600, 1500, 3000, 6000, 12000]; // ms before each new try
const loadPicture = (src, tries = TRIES) => new Promise((resolve, reject) => {
  const go = (n) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => (n < tries.length ? setTimeout(go, tries[n], n + 1) : reject(new Error("no picture")));
    img.src = src;
  };
  go(0);
});

function rgbOf(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hslRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}
// The colour a pixel at (x, y) becomes, before shading.
function targetAt(colorName, x, y, size) {
  if (colorName === "Rainbow") return hslRgb((x / size) * 300, 0.85, 0.55);
  const base = rgbOf(String(colorName).startsWith("#") ? colorName : colorHex(colorName));
  if (!/camo/i.test(colorName)) return base;
  const spots = colorName === "Grey Camo" ? ["#5f655d", "#a3a89f", "#3f433e"] : ["#3d4a26", "#8a7a4a", "#26301a"];
  const v = Math.sin(x * 0.09 + Math.sin(y * 0.05) * 2.2) + Math.sin(y * 0.08 + Math.sin(x * 0.06) * 2.4);
  return v > 1.1 ? rgbOf(spots[0]) : v < -1.2 ? rgbOf(spots[2]) : v > 0.4 && v < 0.7 ? rgbOf(spots[1]) : base;
}

// colorName: a Cart Mart colour name ("Gold", "Rainbow", "Camo"...) or a hex.
// Made once and shared, so a ball's card uses the picture its ball already has instead of asking the server again.
export function tintPicture(src, colorName) {
  const key = `${src}|${colorName}`;
  if (!jobs.has(key)) {
    const job = loadPicture(src).then((img) => recolour(img, colorName));
    jobs.set(key, job);
    job.catch(() => jobs.delete(key)); // the next one to ask tries again
  }
  return jobs.get(key);
}
function recolour(img, colorName) {
  const size = img.naturalWidth || 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size);
  const p = data.data;
  const lum = (i) => (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255;
  const greyish = (i) => p[i + 3] > 40 && Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) < 30 && lum(i) > 0.1;
  // The picture's average grey becomes exactly the chosen colour.
  let sum = 0, count = 0;
  for (let i = 0; i < p.length; i += 4) if (greyish(i)) { sum += lum(i); count += 1; }
  const ref = count ? Math.min(0.85, Math.max(0.15, sum / count)) : 0.5;
  // Shiny Gold and Silver (Jason, 2026-11-30): stronger light and shade,
  // plus a soft diagonal gloss across the metal.
  const shiny = colorName === "Gold" || colorName === "Silver";
  for (let i = 0; i < p.length; i += 4) {
    if (!greyish(i)) continue;
    let L = lum(i);
    const px = (i / 4) % size;
    const py = Math.floor(i / 4 / size);
    if (shiny) {
      const d = (L - ref) * 1.6;
      const gloss = Math.exp(-(((px - py * 0.7 - size * 0.32) / (size * 0.09)) ** 2)) * 0.35;
      L = Math.min(0.98, Math.max(0.02, ref + d + gloss));
    }
    const t = targetAt(colorName, px, py, size);
    for (let c = 0; c < 3; c += 1) {
      p[i + c] = L <= ref ? t[c] * (L / ref) : t[c] + (255 - t[c]) * ((L - ref) / (1 - ref));
    }
  }
  ctx.putImageData(data, 0, 0);
  const url = canvas.toDataURL("image/png");
  canvas.width = canvas.height = 0; // phones have little memory for these
  if (url.length < 100) throw new Error("no canvas"); // out of memory: an empty picture
  return url;
}

function startTint(key, src, colorName) {
  if (tinted.has(key) || typeof document === "undefined") return;
  tinted.set(key, "pending");
  const show = (url) => {
    for (const el of document.querySelectorAll("img[data-tint-key]")) {
      if (el.dataset.tintKey !== key) continue;
      if (url) el.src = url;
      const sheen = url && el.closest(".ab-sheen"); // the rainbow sweep keeps to the picture's shape
      if (sheen) sheen.style.maskImage = sheen.style.webkitMaskImage = `url("${url}")`;
      el.classList.remove("tinting");
    }
  };
  tintPicture(src, colorName)
    .then((url) => { tinted.set(key, url); show(url); })
    .catch((error) => {
      // It never arrived: stay blank, not broken, and try again when it's next shown. It arrived but can't be recoloured: plain.
      if (error?.message === "no picture") { tinted.delete(key); return; }
      tinted.set(key, "plain");
      show(src);
    });
}

export const readyTint = (src, color) => { const t = tinted.get(`${src}|${color}`); return t?.startsWith("data:") ? t : t === "plain" ? src : null; };
// An <img> of a greyscale picture tinted in a colour (cached; shown once the
// tint is ready). Used by Cart Mart and the Ability icons.
export function tintedImageHTML(src, color, className = "") {
  const tag = (url, extra = "") => `<img class="${className}${extra}"${url ? ` src="${url}"` : ""} alt="" draggable="false" decoding="async"`;
  if (!color || typeof document === "undefined") return `${tag(src)}>`;
  const key = `${src}|${color}`;
  const done = tinted.get(key);
  if (done && done.startsWith("data:")) return `${tag(done)}>`;
  if (done === "plain") return `${tag(src)}>`;
  startTint(key, src, color);
  return `${tag(null, " tinting")} data-tint-key="${key.replace(/"/g, "")}">`;
}

function pictureHTML(item, colorName) {
  const color = item.colors?.length ? colorName || item.colors[0] : null;
  return tintedImageHTML(`${PICTURE_DIR}${item.art}.png`, color, "cm-art cm-art-img");
}
export const hasPicture = (item) => Boolean(item && ITEM_PICTURES.has(item.art));

function mix(hex, amount) {
  // amount > 0 lightens toward white, < 0 darkens toward black
  const n = parseInt(hex.slice(1), 16);
  const ch = (shift) => {
    const v = (n >> shift) & 255;
    const t = amount > 0 ? v + (255 - v) * amount : v * (1 + amount);
    return Math.round(Math.max(0, Math.min(255, t))).toString(16).padStart(2, "0");
  };
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

let patternId = 0;
function paint(colorName) {
  const base = colorHex(colorName);
  const light = colorName === "White" ? "#ffffff" : mix(base, 0.35);
  const dark = colorName === "Black" ? "#111113" : colorName === "White" ? "#cbd5e1" : mix(base, -0.35);
  const id = `cmcamo${patternId++}`;
  // Rainbow (Jason, 2026-11-28: "Rainbow pattern"): real rainbow stripes.
  if (colorName === "Rainbow") {
    const stops = ["#ef4444", "#f97316", "#facc15", "#22c55e", "#3b82f6", "#a855f7"];
    const defs = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0.35">${stops.map((c, i) => `<stop offset="${(i / (stops.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join("")}</linearGradient></defs>`;
    return { fill: `url(#${id})`, base, light: "#fdf4ff", dark: "#581c87", defs };
  }
  // Polished metals get a shine.
  if (colorName === "Gold" || colorName === "Silver") {
    const defs = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(base, 0.55)}"/><stop offset=".45" stop-color="${base}"/><stop offset="1" stop-color="${mix(base, -0.3)}"/></linearGradient></defs>`;
    return { fill: `url(#${id})`, base, light: mix(base, 0.6), dark: mix(base, -0.45), defs };
  }
  const camo = /camo/i.test(colorName || "");
  const spots = colorName === "Grey Camo" ? ["#5f655d", "#a3a89f", "#3f433e"] : ["#3d4a26", "#8a7a4a", "#26301a"];
  const defs = camo
    ? `<defs><pattern id="${id}" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="${base}"/><path d="M2 4q6-4 10 1t-2 8q-6 2-8-3z" fill="${spots[0]}"/><path d="M15 14q7-3 9 3t-6 7q-5-1-3-10z" fill="${spots[1]}"/><path d="M4 18q4-2 6 2t-4 4q-3-2-2-6z" fill="${spots[2]}"/></pattern></defs>`
    : "";
  return { fill: camo ? `url(#${id})` : base, base, light, dark, defs };
}

const shadow = (cx = 60, w = 44) => `<ellipse cx="${cx}" cy="82" rx="${w}" ry="5" fill="rgba(0,0,0,.13)"/>`;
const svg = (defs, body) => `<svg viewBox="0 0 120 90" class="cm-art" aria-hidden="true">${defs}${body}</svg>`;

// An ammo box with rounds standing in the open top (shells: red, fatter).
const ammoBox = (label, dark, base, shells = false) => svg("", `${shadow(60, 40)}
    <path d="M24 40l10-10h72l-10 10z" fill="${dark}"/>
    ${(shells ? [38, 50, 62, 74, 86] : [36, 46, 56, 66, 76, 86]).map((x) => shells
      ? `<rect x="${x - 4.5}" y="22" width="9" height="19" rx="1.2" fill="#dc2626"/><rect x="${x - 4.5}" y="35" width="9" height="6" fill="#d4a017"/>`
      : `<path d="M${x - 3} 25q3.5-9 7 0z" fill="#b87333"/><rect x="${x - 3}" y="25" width="7" height="16" rx="0.8" fill="#d4a017"/>`).join("")}
    <path d="M24 40h72v38H24z" fill="${base}"/>
    <path d="M96 40l10-10v38l-10 10z" fill="${dark}"/>
    <rect x="34" y="50" width="52" height="18" rx="3" fill="#f8fafc"/>
    <text x="60" y="63" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="11" fill="#1f2937">${label}</text>`);

const DRAW = {
  // Ball caps (Red Hat, Blue Hat): crown, button, seams, brim.
  // Redrawn 2026-11-28 (Jason: "The hats have a gap between the brim and the
  // top"): the crown sits flat on a sweatband, the bill overlaps the band.
  cap: (p) => svg(p.defs, `${shadow()}
    <path d="M20 64C20 38 37 21 59 21S98 38 98 64z" fill="${p.fill}"/>
    <path d="M30 46c5-12 15-19 27-21" fill="none" stroke="${p.light}" stroke-width="5" stroke-linecap="round" opacity=".8"/>
    <path d="M59 21v40M42 26q-6 16-5 35M76 26q6 16 5 35" fill="none" stroke="${p.dark}" stroke-width="2.2"/>
    <circle cx="59" cy="21" r="4.5" fill="${p.dark}"/>
    <rect x="19" y="59" width="80" height="7" rx="2" fill="${p.dark}"/>
    <path d="M70 59Q92 55 108 61Q116 65 112 69Q96 73 70 68z" fill="${p.dark}"/>
    <path d="M70 58.5Q92 54 107 59.5Q114 62.5 111 66Q95 69.5 70 65z" fill="${p.fill}"/>
    <path d="M78 59.5q14-2 26 1" fill="none" stroke="${p.light}" stroke-width="2" stroke-linecap="round" opacity=".7"/>`),

  "bicycle-helmet": (p) => svg(p.defs, `${shadow()}
    <path d="M16 60C16 34 36 17 62 17s42 15 42 37c0 5-3 7-8 7H20c-3 0-4-0.5-4-1z" fill="${p.fill}"/>
    ${[[35, 31, 40, 44], [51, 24, 53, 41], [70, 24, 68, 41], [86, 32, 81, 45]].map(([a, b, c, d]) => `<path d="M${a} ${b}L${c} ${d}" stroke="#1f2937" stroke-width="5.5" stroke-linecap="round" opacity=".8"/>`).join("")}
    <path d="M24 38c9-13 24-18 38-18" fill="none" stroke="${p.light}" stroke-width="4" stroke-linecap="round" opacity=".85"/>
    <path d="M18 60h84" stroke="${p.dark}" stroke-width="4" stroke-linecap="round"/>
    <path d="M94 52c8 0 14 2 16 6-4 2-10 3-16 2z" fill="#1f2937"/>
    <path d="M30 62q2 13 22 15M90 62q-2 13-22 15" fill="none" stroke="#374151" stroke-width="2.6"/>
    <rect x="52" y="73" width="16" height="7" rx="2" fill="#374151"/>`),

  // Jason: "The Construction Helmet has too large of a brim." A hard hat's
  // brim only sticks out a little past the dome.
  "construction-helmet": (p) => svg(p.defs, `${shadow(60, 38)}
    <path d="M24 60C24 36 40 20 60 20S96 36 96 60z" fill="${p.fill}"/>
    <path d="M54 20.6h12V60H54z" fill="${p.light}" opacity=".5"/>
    <path d="M34 40c5-10 11-15 18-17" fill="none" stroke="${p.light}" stroke-width="4" stroke-linecap="round"/>
    <path d="M20 58q40-5 80 0q5 1 4 5q-1 3-6 3H22q-5 0-6-3q-1-4 4-5z" fill="${p.dark}"/>
    <rect x="46" y="38" width="28" height="12" rx="3" fill="#fff" opacity=".85"/>
    <text x="60" y="47.5" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="8" fill="#1f2937">OSHA</text>`),

  // Neoprene sleeve (dark grey, so a Black pad still shows), hard cap, straps.
  "knee-pads": (p) => svg(p.defs, `${shadow(60, 46)}
    ${[30, 90].map((x) => `<g>
      <path d="M${x - 17} 16h34q2 0 2 2v56q0 4-4 4H${x - 15}q-4 0-4-4V18q0-2 2-2z" fill="#4b5058"/>
      <path d="M${x - 15} 30q15-16 30 0v26q-15 14-30 0z" fill="${p.fill}" stroke="${p.dark}" stroke-width="1.5"/>
      <path d="M${x - 9} 34q9-8 18 0" fill="none" stroke="${p.light}" stroke-width="3.5" stroke-linecap="round"/>
      <rect x="${x - 19}" y="20" width="38" height="5" rx="1" fill="#18181b"/><rect x="${x - 19}" y="66" width="38" height="5" rx="1" fill="#18181b"/></g>`).join("")}`),

  "elbow-pads": (p) => svg(p.defs, `${shadow(60, 46)}
    ${[30, 90].map((x) => `<g transform="rotate(${x < 60 ? -12 : 12} ${x} 48)">
      <rect x="${x - 16}" y="20" width="32" height="56" rx="12" fill="#4b5058"/>
      <ellipse cx="${x}" cy="48" rx="13" ry="17" fill="${p.fill}" stroke="${p.dark}" stroke-width="1.5"/>
      <ellipse cx="${x - 3}" cy="42" rx="5" ry="7" fill="${p.light}" opacity=".7"/>
      <rect x="${x - 17}" y="24" width="34" height="4" rx="1" fill="#18181b"/><rect x="${x - 17}" y="68" width="34" height="4" rx="1" fill="#18181b"/></g>`).join("")}`),

  // A left and a right glove (thumbs on opposite sides), shown empty: short
  // open finger tubes, no fingers poking out.
  "fingerless-gloves": (p) => svg(p.defs, `${shadow(60, 46)}
    ${[[34, 1], [86, -1]].map(([x, s]) => `<g transform="translate(${x} 0) scale(${s} 1)">
      ${[-11, -3.7, 3.6, 11].map((dx) => `<rect x="${dx - 3.6}" y="27" width="7.2" height="12" rx="1.2" fill="${p.fill}" stroke="${p.dark}" stroke-width="1"/><ellipse cx="${dx}" cy="27.4" rx="3" ry="1.5" fill="#0b0b0c" stroke="${p.light}" stroke-width=".8"/>`).join("")}
      <path d="M-15 70V43q0-7 7-7h16q7 0 7 7v27z" fill="${p.fill}"/>
      <path d="M15 52q9-1 10-10q1-6-3-7q-4-1-5 4q-1 4-2 5z" fill="${p.fill}" stroke="${p.dark}" stroke-width="1"/>
      <ellipse cx="21.5" cy="35.6" rx="2.6" ry="1.4" transform="rotate(15 21.5 35.6)" fill="#0b0b0c" stroke="${p.light}" stroke-width=".8"/>
      <path d="M-15 38.5h30" stroke="${p.dark}" stroke-width="2" opacity=".7"/>
      <path d="M-9 47h18" stroke="${p.light}" stroke-width="3" stroke-linecap="round" opacity=".7"/>
      <rect x="-15" y="56" width="30" height="5" fill="${p.dark}" opacity=".55"/>
      <rect x="-16" y="66" width="32" height="10" rx="2" fill="${p.dark}"/></g>`).join("")}`),

  // Jason: "The boots look like they are for two left feet." A mirrored
  // pair, side view, toes pointing out: shaft, laces up the front, steel
  // toe cap, heel and a treaded sole.
  "combat-boots": (p) => svg(p.defs, `${shadow(60, 52)}
    ${[[57, -1], [63, 1]].map(([x, s]) => `<g transform="translate(${x} 0) scale(${s} 1)">
      <path d="M0 14h21l2 38q8 4 18 6q9 2 9 10v2H0z" fill="${p.fill}"/>
      <path d="M0 14h21v5H0z" fill="${p.dark}"/>
      ${[24, 31, 38, 45].map((y) => `<path d="M13 ${y}l9 3M22 ${y}l-9 3" stroke="${p.light}" stroke-width="1.8" stroke-linecap="round"/>`).join("")}
      <path d="M2 30v26" stroke="${p.light}" stroke-width="2.5" stroke-linecap="round" opacity=".5"/>
      <path d="M36 57q14 2 14 11v2H36z" fill="#8b9096"/>
      <path d="M-1 69h52v7q0 2-2 2H1q-2 0-2-2z" fill="#1f1f22"/>
      <path d="M6 78v-3M14 78v-3M22 78v-3M30 78v-3M38 78v-3M46 78v-3" stroke="#3f3f46" stroke-width="2"/></g>`).join("")}`),

  "leather-jacket": (p) => svg(p.defs, `${shadow()}
    <path d="M38 14l-22 10-8 50h18l4-26v34h60V48l4 26h18l-8-50-22-10-12 8H50z" fill="${p.fill}"/>
    <path d="M50 14l10 30 10-30" fill="#3f3f46"/>
    <path d="M60 44V81" stroke="#c0c4cc" stroke-width="2.5" stroke-dasharray="3 2"/>
    <path d="M50 14l-8 14 10 8M70 14l8 14-10 8" fill="none" stroke="${p.light}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M36 60h12M72 60h12" stroke="${p.light}" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M30 82h60" stroke="${p.dark}" stroke-width="5"/>`),

  hoodie: (p) => svg(p.defs, `${shadow()}
    <path d="M40 18l-22 10-8 46h16l4-24v36h60V50l4 24h16l-8-46-22-10z" fill="${p.fill}"/>
    <path d="M40 18q20-20 40 0q-2 18-20 20q-18-2-20-20z" fill="${p.dark}"/>
    <path d="M46 20q14-12 28 0q-2 10-14 12q-12-2-14-12z" fill="#1f1f22" opacity=".55"/>
    <path d="M54 36v12M66 36v12" stroke="${p.light}" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M44 62h32v12H44z" fill="${p.dark}" opacity=".6"/>
    <path d="M30 84h60" stroke="${p.dark}" stroke-width="5"/>`),

  "kevlar-vest": (p) => svg(p.defs, `${shadow()}
    <path d="M36 12h14l10 12 10-12h14l6 18-6 8v44H36V38l-6-8z" fill="${p.fill}"/>
    <path d="M42 40h36v16H42z" fill="${p.dark}" opacity=".7"/>
    <rect x="44" y="60" width="14" height="14" rx="2" fill="${p.dark}" opacity=".8"/><rect x="62" y="60" width="14" height="14" rx="2" fill="${p.dark}" opacity=".8"/>
    <rect x="46" y="43" width="28" height="10" rx="2" fill="#f8fafc"/>
    <text x="60" y="51" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="8" fill="#111">HOT</text>
    <path d="M36 30h-6M84 30h6" stroke="${p.dark}" stroke-width="4"/>`),

  // A small, very concealable pistol, side view, muzzle to the right:
  // slide (with grip serrations and sights), frame, trigger guard, grip.
  // Redrawn 2026-11-28 (Jason: "The pistol trigger area looks way off"): a
  // round trigger guard hanging under the frame with the trigger inside it,
  // and the grip raking back from the guard's rear.
  "ultralight-pistol": (p) => pistolArt(p, {}),
  // Jason's starter pistols (2026-11-28), all built on the same side view.
  "my-first-glock": (p) => pistolArt(p, { L: 26, R: 96, H: 16, T: 27, gripW: 20, rail: true, grooves: true, squared: true }),
  m2911: (p) => pistolArt(p, { L: 26, R: 100, H: 13, T: 30, gripW: 18, gripBottom: 82, hammer: true, panel: "#7c4a26", bushing: true, serrations: 6 }),
  "ultraheavy-pistol": (p) => pistolArt(p, { L: 22, R: 104, H: 20, T: 24, gripW: 23, gripFront: 54, gripBottom: 84, flutes: true, brake: true, serrations: 6 }),
  bearkiller: (p) => pistolArt(p, { L: 20, R: 112, H: 15, T: 36, gripW: 22, gripFront: 50, gripBottom: 86, scope: true, brake: true, hammer: true, panel: "#5b3a1e" }),

  // ---- Phase 1 weapons (2026-11-29) ----
  "officer-9": (p) => pistolArt(p, { L: 24, R: 98, H: 14, T: 29, gripW: 19, rail: true, serrations: 5 }),
  "buzzsaw-machine-pistol": (p) => pistolArt(p, { L: 24, R: 100, H: 16, T: 26, gripW: 19, gripBottom: 84, rail: true, brake: true, squared: true }),
  "snub-nose-38": (p) => revolverArt(p, { L: 36, R: 90, barrel: 12 }),
  "moonclip-model": (p) => revolverArt(p, { L: 28, R: 100, barrel: 30 }),
  "seven-shot-nagant": (p) => revolverArt(p, { L: 26, R: 104, barrel: 38, grip: "#3f2a16" }),
  "sprayer-mini-smg": (p) => longGunArt(p, { L: 28, R: 96, Y: 36, body: 30, stock: "none", mag: "box", fore: false }),
  "compact-pdw": (p) => longGunArt(p, { L: 14, R: 104, Y: 36, body: 34, stock: "skeleton", mag: "box", rail: true }),
  "recoil-free-kriss": (p) => longGunArt(p, { L: 12, R: 106, Y: 34, body: 38, stock: "skeleton", mag: "box", rail: true, brake: true }),
  "stubby-bullpup": (p) => longGunArt(p, { L: 22, R: 98, Y: 36, body: 40, stock: "stub", mag: "box", rail: true }),
  "brrrt-2000-knockoff": (p) => longGunArt(p, { L: 26, R: 98, Y: 36, body: 30, stock: "none", mag: "curved", fore: false }),
  "combat-shotgun": (p) => longGunArt(p, { L: 6, R: 114, Y: 36, body: 32, stock: "solid", mag: "box", fat: true, rail: true }),
  "pump-shotgun": (p) => longGunArt(p, { L: 6, R: 114, Y: 36, body: 28, stock: "wood", mag: "tube", fat: true, pump: true, grip: false, wood: true }),
  "sawed-off": (p) => longGunArt(p, { L: 24, R: 92, Y: 36, body: 18, stock: "stub", mag: "none", double: true, fat: true, grip: true, wood: true }),
  "slug-gun": (p) => longGunArt(p, { L: 6, R: 114, Y: 36, body: 30, stock: "solid", mag: "tube", fat: true, pump: true, scope: true }),
  "lever-action-shotgun": (p) => longGunArt(p, { L: 6, R: 112, Y: 36, body: 28, stock: "wood", mag: "tube", fat: true, lever: true, grip: false, wood: true }),
  "service-bolt-action": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 30, stock: "wood", mag: "none", bolt: true, grip: false, wood: true }),
  "battle-rifle": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 36, stock: "solid", mag: "box", rail: true, brake: true }),
  carbine: (p) => longGunArt(p, { L: 12, R: 104, Y: 36, body: 32, stock: "skeleton", mag: "curved", rail: true }),
  "bullpup-rifle": (p) => longGunArt(p, { L: 12, R: 108, Y: 34, body: 46, stock: "stub", mag: "box", rail: true }),
  "brush-gun-lever-rifle": (p) => longGunArt(p, { L: 6, R: 112, Y: 36, body: 26, stock: "wood", mag: "tube", lever: true, grip: false, wood: true }),
  "rust-bucket": (p) => longGunArt(p, { L: 4, R: 114, Y: 36, body: 28, stock: "wood", mag: "box", bolt: true, grip: false, wood: true }),
  "varmint-rifle": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 28, stock: "wood", mag: "none", bolt: true, scope: true, grip: false, wood: true }),
  "hunting-rifle-3006": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 30, stock: "wood", mag: "none", bolt: true, scope: true, grip: false, wood: true }),
  "lever-action-4570": (p) => longGunArt(p, { L: 6, R: 114, Y: 36, body: 28, stock: "wood", mag: "tube", lever: true, scope: true, grip: false, wood: true }),
  "longbow-sniper": (p) => longGunArt(p, { L: 2, R: 118, Y: 38, body: 34, stock: "solid", mag: "box", bolt: true, scope: true, bipod: true, brake: true }),
  "old-faithful": (p) => longGunArt(p, { L: 2, R: 118, Y: 38, body: 32, stock: "wood", mag: "none", bolt: true, scope: true, grip: false, wood: true }),
  "standard-knife": (p) => bladeArt(p, { length: 40, wide: 8 }),
  // Phase 2 (2026-11-29).
  "pocket-derringer": (p) => pistolArt(p, { L: 40, R: 84, H: 14, T: 32, gripW: 17, gripFront: 56, gripBottom: 72, hammer: true, panel: "#f1f5f9", serrations: 0 }),
  "coach-gun": (p) => longGunArt(p, { L: 6, R: 112, Y: 36, body: 22, stock: "wood", mag: "none", double: true, fat: true, grip: false, wood: true }),
  "safari-double-rifle": (p) => longGunArt(p, { L: 4, R: 114, Y: 36, body: 24, stock: "wood", mag: "none", double: true, grip: false, wood: true }),
  "officer-9-akimbo-pair": (p) => pistolArt(p, { L: 24, R: 98, H: 14, T: 29, gripW: 19, rail: true, serrations: 5 }).replace("</svg>", `<g transform="translate(-10 -12) scale(0.9)" opacity=".75">${pistolArt(p, { L: 24, R: 98, H: 14, T: 29, gripW: 19, rail: true, serrations: 5 }).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g></svg>`),
  "micro-uzi-pair": (p) => longGunArt(p, { L: 30, R: 92, Y: 40, body: 28, stock: "none", mag: "box", fore: false }).replace("</svg>", `<g transform="translate(-8 -14)" opacity=".7">${longGunArt(p, { L: 30, R: 92, Y: 40, body: 28, stock: "none", mag: "box", fore: false }).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g></svg>`),
  "flare-pistol": (p) => pistolArt(p, { L: 26, R: 96, H: 18, T: 28, gripW: 20, squared: true, serrations: 0 }),
  "dragons-breath": (p) => longGunArt(p, { L: 6, R: 114, Y: 36, body: 28, stock: "solid", mag: "box", fat: true, pump: true, brake: true }),
  hushpuppy: (p) => pistolArt(p, { L: 26, R: 112, H: 14, T: 30, gripW: 19, serrations: 4 }),
  "whisper-smg": (p) => longGunArt(p, { L: 22, R: 114, Y: 36, body: 30, stock: "none", mag: "curved", fore: false, brake: true }),
  "whisper-rifle": (p) => longGunArt(p, { L: 4, R: 118, Y: 36, body: 32, stock: "solid", mag: "box", rail: true, brake: true }),
  "ghillie-stalker": (p) => longGunArt(p, { L: 2, R: 118, Y: 38, body: 32, stock: "wood", mag: "none", bolt: true, scope: true, brake: true, grip: false }),
  "nightjar-suppressed": (p) => longGunArt(p, { L: 2, R: 118, Y: 38, body: 34, stock: "solid", mag: "box", bolt: true, scope: true, brake: true }),
  "marksman-dmr": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 36, stock: "solid", mag: "box", scope: true }),
  "rattler-semi-auto": (p) => longGunArt(p, { L: 2, R: 118, Y: 38, body: 36, stock: "skeleton", mag: "box", scope: true, bipod: true }),
  "shortstop-bullpup": (p) => longGunArt(p, { L: 10, R: 110, Y: 36, body: 46, stock: "stub", mag: "box", scope: true }),
  "elk-hunter": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 30, stock: "wood", mag: "none", bolt: true, scope: true, bipod: true, grip: false, wood: true }),
  "nitro-express-600": (p) => revolverArt(p, { L: 24, R: 106, barrel: 40 }),
  "big-game-458": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 30, stock: "wood", mag: "none", bolt: true, grip: false, wood: true, brake: true }),
  "beanbag-riot-gun": (p) => longGunArt(p, { L: 6, R: 112, Y: 36, body: 28, stock: "solid", mag: "tube", fat: true, pump: true }),
  "hand-cannon": (p) => pistolArt(p, { L: 18, R: 110, H: 20, T: 26, gripW: 23, gripFront: 52, gripBottom: 86, brake: true, flutes: true, serrations: 6 }),
  "ammo-hvy": () => ammoBox("HVY ×30", "#3f3f46", "#52525b"),
  "peacemaker-six-shooter": (p) => revolverArt(p, { L: 26, R: 102, barrel: 34, grip: "#e7d3b0" }),
  "big-iron": (p) => revolverArt(p, { L: 20, R: 110, barrel: 46 }),
  "thunderclap-50": (p) => longGunArt(p, { L: 2, R: 118, Y: 38, body: 36, stock: "solid", mag: "box", bolt: true, scope: true, bipod: true, brake: true, fat: true }),
  "lance-rail-sniper": (p) => longGunArt(p, { L: 2, R: 118, Y: 38, body: 40, stock: "skeleton", mag: "box", scope: true, bipod: true, rail: true }),
  "anti-materiel-50": (p) => longGunArt(p, { L: 2, R: 118, Y: 38, body: 38, stock: "solid", mag: "box", bolt: true, bipod: true, brake: true, fat: true }),
  "squad-automatic": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 38, stock: "solid", mag: "drum", rail: true, bipod: true }),
  "heavy-top-sniper": (p) => longGunArt(p, { L: 1, R: 119, Y: 38, body: 40, stock: "solid", mag: "box", bolt: true, scope: true, bipod: true, brake: true, fat: true, rail: true }),
  "sovereign-auto-mag": (p) => pistolArt(p, { L: 18, R: 108, H: 18, T: 26, gripW: 22, gripFront: 52, gripBottom: 84, rail: true, brake: true, flutes: true, serrations: 7 }),
  "twin-fang": (p) => longGunArt(p, { L: 2, R: 118, Y: 36, body: 34, stock: "solid", mag: "box", double: true, scope: true, bipod: true }),
  "tempest-smg": (p) => longGunArt(p, { L: 10, R: 108, Y: 36, body: 40, stock: "skeleton", mag: "curved", rail: true, brake: true }),
  "swarm-smart-smg": (p) => longGunArt(p, { L: 12, R: 104, Y: 36, body: 40, stock: "skeleton", mag: "box", rail: true, scope: true }),
  "cerberus-triple-barrel": (p) => longGunArt(p, { L: 6, R: 108, Y: 34, body: 24, stock: "solid", mag: "none", double: true, fat: true, brake: true }),
  "the-last-word": (p) => revolverArt(p, { L: 20, R: 110, barrel: 44, grip: "#1f1309" }),
  "gamblers-revolver": (p) => revolverArt(p, { L: 28, R: 100, barrel: 30, grip: "#b91c1c" }),
  "lock-step-smartgun": (p) => pistolArt(p, { L: 24, R: 100, H: 16, T: 28, gripW: 19, rail: true, scope: true, squared: true }),
  "featherweight-magnum": (p) => pistolArt(p, { L: 22, R: 106, H: 15, T: 30, gripW: 20, hammer: true, flutes: true, serrations: 5 }),
  "family-heirloom": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 24, stock: "wood", mag: "none", bolt: true, grip: false, wood: true }),
  "masterwork-nodachi": (p) => DRAW.katana(p).replace('<path d="M40 44Q78 40 114 26', '<path d="M30 44Q78 40 118 22'),
  // Phase 3 melee (2026-11-29).
  sledgehammer: (p) => svg(p.defs, `${shadow(60, 46)}<rect x="10" y="41" width="78" height="7" rx="3" fill="#7c4a26"/><rect x="84" y="26" width="26" height="36" rx="4" fill="${p.fill}"/><rect x="84" y="26" width="26" height="8" rx="3" fill="${p.light}" opacity=".6"/>`),
  spear: (p) => svg(p.defs, `${shadow(60, 52)}<rect x="6" y="43" width="92" height="5" rx="2" fill="${p.fill}"/><path d="M96 38l20 7.5-20 7.5z" fill="#d7dde5"/><path d="M96 45.5h18" stroke="#9aa4b2" stroke-width="1"/><rect x="92" y="41" width="5" height="9" rx="1" fill="#374151"/>`),
  chainsaw: (p) => svg(p.defs, `${shadow(60, 48)}<rect x="12" y="32" width="40" height="28" rx="8" fill="${p.fill}"/><rect x="12" y="32" width="40" height="8" rx="4" fill="${p.light}" opacity=".5"/><path d="M50 38h58q8 0 8 8t-8 8H50z" fill="#9ca3af"/><path d="M52 38h56q8 0 8 8t-8 8H52" fill="none" stroke="#1f2937" stroke-width="2" stroke-dasharray="3 2"/><path d="M18 32q6-14 22-10" fill="none" stroke="#1f2937" stroke-width="4"/>`),
  bullwhip: (p) => svg(p.defs, `${shadow(60, 46)}<rect x="10" y="42" width="24" height="8" rx="3" fill="${p.fill}"/><path d="M34 46q30-26 50 0t30-14" fill="none" stroke="${p.dark}" stroke-width="3.5" stroke-linecap="round"/>`),
  "twin-daggers": (p) => bladeArt(p, { length: 34, wide: 7 }).replace("</svg>", `<g transform="translate(0 -16)" opacity=".8">${bladeArt(p, { length: 34, wide: 7 }).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g></svg>`),
  "riot-shield": (p) => svg(p.defs, `${shadow(60, 34)}<rect x="30" y="10" width="54" height="70" rx="8" fill="${p.fill}"/><rect x="36" y="16" width="42" height="18" rx="3" fill="#93c5fd" opacity=".55"/><text x="57" y="56" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="9" fill="#fff">POLICE</text><rect x="84" y="40" width="28" height="6" rx="3" fill="#111827"/>`),
  "electro-staff": (p) => svg(p.defs, `${shadow(60, 52)}<rect x="10" y="43" width="98" height="6" rx="3" fill="${p.fill}"/><circle cx="110" cy="46" r="6" fill="#38bdf8"/><path d="M104 36l4 6-5 2 6 8" fill="none" stroke="#7dd3fc" stroke-width="2"/><circle cx="10" cy="46" r="5" fill="#38bdf8"/>`),
  "rocket-hammer": (p) => svg(p.defs, `${shadow(60, 48)}<rect x="10" y="42" width="72" height="7" rx="3" fill="#374151"/><rect x="80" y="26" width="24" height="38" rx="4" fill="${p.fill}"/><path d="M80 32h-10l-4 4v16l4 4h10z" fill="#4b5563"/><path d="M66 40l-10 5 10 5z" fill="#f97316"/>`),
  "pyroclastic-katana": (p) => DRAW.katana(p).replace(/fill="#d7dde5"/, 'fill="#f97316"').replace(/stroke="#ffffff"/, 'stroke="#fde68a"'),
  "thunder-maul": (p) => svg(p.defs, `${shadow(60, 48)}<rect x="10" y="41" width="70" height="8" rx="3" fill="#374151"/><rect x="76" y="20" width="36" height="48" rx="6" fill="${p.fill}"/><path d="M90 30l-6 12h8l-6 14" fill="none" stroke="#facc15" stroke-width="3"/>`),
  "punt-gun": (p) => longGunArt(p, { L: 2, R: 118, Y: 36, body: 24, stock: "wood", mag: "none", fat: true, grip: false, wood: true, brake: true }),
  flamethrower: (p) => longGunArt(p, { L: 10, R: 112, Y: 32, body: 34, stock: "none", mag: "drum", fat: true, fore: true }).replace("</svg>", '<path d="M112 34q8 2 6 8" fill="none" stroke="#f97316" stroke-width="3"/></svg>'),
  "prototype-railgun": (p) => longGunArt(p, { L: 2, R: 118, Y: 36, body: 46, stock: "skeleton", mag: "box", rail: true, scope: true, fat: true }).replace("</svg>", '<path d="M60 40h50" stroke="#38bdf8" stroke-width="2" opacity=".8"/></svg>'),
  "skyshot-flak-gun": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 38, stock: "solid", mag: "box", fat: true, scope: true, brake: true }),
  "homing-launcher": (p) => DRAW["rocket-launcher"](p).replace("</svg>", '<circle cx="54" cy="22" r="5" fill="none" stroke="#ef4444" stroke-width="2"/><path d="M54 15v14M47 22h14" stroke="#ef4444" stroke-width="1.5"/></svg>'),
  "door-kicker": (p) => longGunArt(p, { L: 12, R: 104, Y: 36, body: 28, stock: "stub", mag: "tube", fat: true, pump: true, brake: true }),
  "ammo-ful": () => ammoBox("FUL ×20", "#7f1d1d", "#b91c1c"),
  "ammo-gl": () => ammoBox("40mm ×3", "#365314", "#4d7c0f", true),
  "two-way-grenade-rifle": (p) => longGunArt(p, { L: 4, R: 116, Y: 34, body: 36, stock: "solid", mag: "curved", rail: true }).replace("</svg>", '<rect x="58" y="49" width="42" height="7" rx="3" fill="#374151"/></svg>'),
  "mounted-heavy-mg": (p) => longGunArt(p, { L: 8, R: 118, Y: 30, body: 40, stock: "none", mag: "box", fat: true, brake: true, fore: false }).replace("</svg>", '<path d="M50 46l-14 30M50 46l14 30M50 46v30" stroke="#374151" stroke-width="3" stroke-linecap="round"/></svg>'),
  "gatling-crank": (p) => longGunArt(p, { L: 8, R: 116, Y: 34, body: 32, stock: "none", mag: "box", double: true, fat: true, fore: false, wood: true }).replace("</svg>", '<circle cx="30" cy="40" r="6" fill="none" stroke="#9ca3af" stroke-width="2.5"/><path d="M30 40h-10" stroke="#9ca3af" stroke-width="2.5"/></svg>'),
  "lawnmower-minigun": (p) => longGunArt(p, { L: 10, R: 116, Y: 34, body: 36, stock: "none", mag: "drum", double: true, fat: true }),
  "tranquilizer-rifle": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 30, stock: "solid", mag: "none", scope: true, bolt: true }).replace("</svg>", '<path d="M104 30l6-4 2 4z" fill="#ec4899"/></svg>'),
  "marker-spotter-rifle": (p) => longGunArt(p, { L: 2, R: 118, Y: 38, body: 34, stock: "solid", mag: "box", scope: true, bipod: true }).replace("</svg>", '<circle cx="64" cy="22" r="3" fill="#f97316"/></svg>'),
  phantom: (p) => longGunArt(p, { L: 2, R: 118, Y: 38, body: 36, stock: "skeleton", mag: "box", bolt: true, scope: true, brake: true }),
  "gold-plated-showpiece": () => pistolArt({ ...{ defs: "" }, fill: "#d4af37", base: "#d4af37", light: "#fde68a", dark: "#8a6d1f" }, { L: 22, R: 104, H: 16, T: 28, gripW: 20, hammer: true, panel: "#f1f5f9", bushing: true, serrations: 6 }),
  "dueling-pistol-pair": (p) => revolverArt(p, { L: 26, R: 104, barrel: 40, grip: "#5b3a1e" }).replace("</svg>", '<g transform="translate(-6 -14)" opacity=".7">' + revolverArt(p, { L: 26, R: 104, barrel: 40, grip: "#5b3a1e" }).replace(/^<svg[^>]*>|<\/svg>$/g, "") + "</g></svg>"),
  "ricochet-special": (p) => pistolArt(p, { L: 24, R: 102, H: 15, T: 29, gripW: 19, brake: true, serrations: 4 }),
  "briefcase-smg": (p) => svg(p.defs, `${shadow(60, 40)}<rect x="20" y="30" width="80" height="46" rx="5" fill="${p.fill}"/><rect x="48" y="22" width="24" height="10" rx="4" fill="none" stroke="${p.dark}" stroke-width="4"/><rect x="20" y="50" width="80" height="3" fill="${p.dark}"/><circle cx="88" cy="38" r="3" fill="#1f2937"/>`),
  "takedown-rifle": (p) => svg(p.defs, `${shadow(60, 40)}<rect x="18" y="24" width="84" height="52" rx="6" fill="#3f3f46"/><rect x="26" y="34" width="68" height="6" rx="2" fill="${p.fill}"/><rect x="26" y="46" width="40" height="10" rx="2" fill="${p.fill}"/><rect x="72" y="46" width="22" height="16" rx="2" fill="${p.dark}"/>`),
  "lemat-grapeshot": (p) => revolverArt(p, { L: 24, R: 106, barrel: 40, grip: "#5b3a1e" }).replace("</svg>", '<rect x="62" y="40" width="40" height="4" rx="2" fill="#374151"/></svg>'),
  "chicago-typewriter": (p) => longGunArt(p, { L: 6, R: 108, Y: 36, body: 30, stock: "wood", mag: "drum", grip: true, wood: true, fore: true }),
  "light-machine-gun": (p) => longGunArt(p, { L: 2, R: 118, Y: 36, body: 40, stock: "solid", mag: "box", rail: true, bipod: true, brake: true }),
  "drum-auto-shotgun": (p) => longGunArt(p, { L: 6, R: 112, Y: 36, body: 34, stock: "solid", mag: "drum", fat: true, rail: true }),
  "elephant-cannon": (p) => longGunArt(p, { L: 4, R: 116, Y: 36, body: 30, stock: "wood", mag: "none", bolt: true, grip: false, wood: true, fat: true, brake: true }),
  "brass-knuckles": (p) => svg(p.defs, `${shadow(60, 36)}<rect x="24" y="30" width="72" height="22" rx="10" fill="${p.fill}"/>${[34, 50, 66, 82].map((x) => `<circle cx="${x}" cy="41" r="6.5" fill="#0f172a" opacity=".85"/>`).join("")}<path d="M30 52q30 26 60 0" fill="none" stroke="${p.fill}" stroke-width="9" stroke-linecap="round"/><rect x="24" y="30" width="72" height="6" rx="3" fill="${p.light}" opacity=".6"/>`),
  // Gun attachments (2026-11-29).
  "att-silencer": () => svg("", `${shadow(60, 40)}<rect x="22" y="38" width="76" height="16" rx="7" fill="#27272a"/><rect x="22" y="38" width="76" height="5" rx="3" fill="#52525b"/>${[34, 46, 58, 70, 82].map((x) => `<path d="M${x} 39v14" stroke="#18181b" stroke-width="1.6"/>`).join("")}<rect x="14" y="41" width="9" height="10" rx="2" fill="#71717a"/>`),
  "att-scope": () => svg("", `${shadow(60, 40)}<rect x="24" y="36" width="72" height="14" rx="7" fill="#1f2937"/><rect x="16" y="32" width="14" height="22" rx="5" fill="#111827"/><rect x="90" y="32" width="14" height="22" rx="5" fill="#111827"/><ellipse cx="104" cy="43" rx="2.5" ry="8" fill="#60a5fa"/><rect x="44" y="50" width="8" height="10" fill="#374151"/><rect x="68" y="50" width="8" height="10" fill="#374151"/><rect x="56" y="28" width="8" height="8" rx="2" fill="#374151"/>`),
  "att-extended-mag": () => svg("", `${shadow(60, 26)}<path d="M48 14h22l6 62q0 4-4 4H52q-4 0-4-4z" fill="#27272a"/><path d="M50 14h6l2 64h-6z" fill="#52525b"/><rect x="50" y="10" width="18" height="6" rx="1" fill="#d4a017"/>`),
  "att-tripod": () => svg("", `${shadow(60, 40)}<rect x="50" y="22" width="20" height="10" rx="3" fill="#1f2937"/><path d="M60 32L30 78M60 32l30 46M60 32v46" stroke="#374151" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="32" r="5" fill="#111827"/>`),
  // Grenades (2026-11-29).
  "frag-grenade": () => grenadeArt({ body: "#4d5d2f", dark: "#2f3a1c", shape: "egg", grid: true }),
  "impact-grenade": () => grenadeArt({ body: "#b91c1c", dark: "#7f1d1d", shape: "egg", band: "#fbbf24", label: "IMPACT" }),
  incendiary: () => grenadeArt({ body: "#ea580c", dark: "#9a3412", shape: "can", band: "#111827", label: "🔥" }),
  flashbang: () => grenadeArt({ body: "#e5e7eb", dark: "#9ca3af", shape: "can", band: "#2563eb", holes: true }),
  "cluster-grenade": () => grenadeArt({ body: "#27272a", dark: "#09090b", shape: "egg", band: "#facc15", cluster: true }),
  "smoke-grenade": () => grenadeArt({ body: "#9ca3af", dark: "#4b5563", shape: "can", band: "#111827", label: "SMOKE" }),
  "sticky-bomb": () => grenadeArt({ body: "#65a30d", dark: "#365314", shape: "egg", band: "#facc15", label: "STICK" }),
  "concussion-grenade": () => grenadeArt({ body: "#1e3a8a", dark: "#172554", shape: "can", band: "#e5e7eb", label: "CONC" }),
  machete: (p) => bladeArt(p, { length: 66, wide: 11, clip: false }),
  "ammo-rev": () => ammoBox("REV ×12", "#5b3a1e", "#7c4a26"),
  "ammo-smg": () => ammoBox("SMG ×50", "#1f2937", "#374151"),
  "ammo-shl": () => ammoBox("SHL ×12", "#7f1d1d", "#b91c1c", true),
  "ammo-hnt": () => ammoBox("HNT ×10", "#3f4a28", "#5b6b3a"),
  "ammo-snp": () => ammoBox("SNP ×5", "#1e3a8a", "#2563eb"),

  // A box of pistol rounds: cardboard box, open lid, brass rounds standing in it.
  "ammo-pst": () => svg("", `${shadow(60, 40)}
    <path d="M24 40l10-10h72l-10 10z" fill="#7a5c33"/>
    ${[36, 46, 56, 66, 76, 86].map((x) => `<path d="M${x - 3} 25q3.5-9 7 0z" fill="#b87333"/><rect x="${x - 3}" y="25" width="7" height="16" rx="0.8" fill="#d4a017"/><path d="M${x - 2} 27v9" stroke="#f3d27a" stroke-width="1.2" opacity=".8"/>`).join("")}
    <path d="M24 40h72v38H24z" fill="#c8a26b"/>
    <path d="M96 40l10-10v38l-10 10z" fill="#9f7d4c"/>
    <path d="M24 40h72l10-10" fill="none" stroke="#e2c08e" stroke-width="2"/>
    <rect x="34" y="50" width="52" height="18" rx="3" fill="#f8fafc"/>
    <text x="60" y="63" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="12" fill="#1f2937">PST ×20</text>`),

  // ---- Jason's three "very unique" weapons (2026-11-28) ----
  // Katana: a long, gently curved steel blade; the colour is the wrapped hilt
  // (diamond-pattern wrap) with a gold guard between them.
  katana: (p) => svg(p.defs, `${shadow(60, 50)}
    <path d="M40 44Q78 40 114 26q-2 5-8 8Q74 50 40 52z" fill="#d7dde5"/>
    <path d="M40 44Q78 40 114 26q-2 5-8 8" fill="none" stroke="#ffffff" stroke-width="1.4" opacity=".9"/>
    <path d="M44 50Q76 46 104 36" fill="none" stroke="#9aa4b2" stroke-width="1.1" opacity=".8"/>
    <rect x="34" y="42" width="7" height="12" rx="1.5" fill="#c9a227"/>
    <ellipse cx="34" cy="48" rx="3" ry="11" fill="#d4af37"/>
    <path d="M8 45h25v7H8q-3 0-3-3.5T8 45z" fill="${p.fill}"/>
    ${[11, 17, 23, 29].map((x) => `<path d="M${x - 3} 45l3 3.5-3 3.5M${x} 45l-3 3.5 3 3.5" stroke="${p.light}" stroke-width="1" fill="none" opacity=".8"/>`).join("")}
    <rect x="4" y="44.5" width="4" height="8" rx="1.5" fill="#c9a227"/>`),

  // Combat Rifle: stock, receiver, curved magazine, rail and sight, long
  // barrel with a muzzle brake. Side view, muzzle to the right.
  "combat-rifle": (p) => svg(p.defs, `${shadow(60, 52)}
    <path d="M6 38h22l6 4v12l-6 2H10q-4 0-4-4z" fill="${p.fill}"/>
    <path d="M28 34h48v16H28z" fill="${p.fill}"/>
    <path d="M28 34h48v4H28z" fill="${p.light}" opacity=".6"/>
    <path d="M76 38h30v6H76z" fill="${p.dark}"/>
    <rect x="104" y="36.5" width="10" height="9" rx="1.5" fill="#1f2937"/><path d="M107 37v8M110 37v8" stroke="#4b5563" stroke-width="1"/>
    <path d="M30 30h40v4H30z" fill="#1f2937"/>${[34, 40, 46, 52, 58, 64].map((x) => `<path d="M${x} 30v4" stroke="#4b5563" stroke-width="1"/>`).join("")}
    <rect x="44" y="24" width="14" height="6" rx="2" fill="#111827"/><circle cx="58" cy="27" r="2" fill="#60a5fa"/>
    <path d="M52 50h10l4 22q1 4-3 4h-6q-3 0-3-3z" fill="${p.dark}"/>
    <path d="M38 50h8l-3 16q-1 3-4 3h-3q-3 0-2-3z" fill="${p.fill}"/>
    <path d="M46 50q1 7 6 8" fill="none" stroke="${p.fill}" stroke-width="2.5"/>
    <path d="M48 50.5q2 3 0 6" fill="none" stroke="#1f2937" stroke-width="2" stroke-linecap="round"/>
    <path d="M78 44h20v4H78z" fill="${p.fill}"/>`),

  // Rocket Launcher: a long tube with a flared muzzle, the rocket's warhead
  // peeking out the front, a sight box, grip and trigger under it.
  "rocket-launcher": (p) => svg(p.defs, `${shadow(60, 54)}
    <rect x="10" y="34" width="92" height="16" rx="3" fill="${p.fill}"/>
    <rect x="10" y="34" width="92" height="4.5" rx="2" fill="${p.light}" opacity=".55"/>
    <path d="M102 31h8v22h-8z" fill="${p.dark}"/>
    <path d="M110 34l6 4v8l-6 4z" fill="#b91c1c"/><path d="M110 38l5 3-5 3z" fill="#ef4444"/>
    <path d="M4 32h8v20H4z" fill="${p.dark}"/>
    <rect x="22" y="31" width="10" height="22" rx="2" fill="${p.dark}" opacity=".85"/>
    <rect x="80" y="31" width="10" height="22" rx="2" fill="${p.dark}" opacity=".85"/>
    <rect x="46" y="24" width="16" height="9" rx="2" fill="#111827"/><rect x="58" y="26" width="5" height="5" rx="1" fill="#facc15" opacity=".8"/>
    <path d="M50 50h10l3 20q0 4-4 4h-5q-3 0-3-3z" fill="${p.dark}"/>
    <path d="M38 50q0 9 8 10" fill="none" stroke="${p.dark}" stroke-width="2.5"/>
    <path d="M42 50.5q2 3 0 6" fill="none" stroke="#1f2937" stroke-width="2" stroke-linecap="round"/>
    <path d="M66 50h10l2 12q0 3-3 3h-6q-3 0-3-3z" fill="${p.fill}"/>`),

  // Rifle Ammo: a box of 30 long rounds.
  "ammo-rfl": () => svg("", `${shadow(60, 40)}
    <path d="M24 40l10-10h72l-10 10z" fill="#4b5320"/>
    ${[34, 42, 50, 58, 66, 74, 82, 90].map((x) => `<path d="M${x - 2.5} 22q2.5-10 5 0z" fill="#b87333"/><rect x="${x - 2.5}" y="22" width="5" height="19" rx="0.6" fill="#d4a017"/>`).join("")}
    <path d="M24 40h72v38H24z" fill="#6b7a3a"/>
    <path d="M96 40l10-10v38l-10 10z" fill="#4b5320"/>
    <rect x="34" y="50" width="52" height="18" rx="3" fill="#f8fafc"/>
    <text x="60" y="63" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="12" fill="#1f2937">RFL ×30</text>`),

  // Rockets: one rocket, red warhead, olive body, fins.
  "ammo-rkt": () => svg("", `${shadow(60, 46)}
    <path d="M24 38h60v14H24z" fill="#5b6b3a"/>
    <path d="M24 38h60v4H24z" fill="#7d8f52"/>
    <path d="M84 38q22 2 26 7q-4 5-26 7z" fill="#b91c1c"/><path d="M86 41q16 1 20 4" fill="none" stroke="#fca5a5" stroke-width="1.6"/>
    <path d="M24 38l-12-8v10z M24 52l-12 8v-10z" fill="#3f4a28"/>
    <rect x="8" y="40" width="16" height="10" rx="2" fill="#374151"/>
    <rect x="44" y="40.5" width="22" height="9" rx="2" fill="#facc15"/>
    <text x="55" y="48" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="6.5" fill="#1f2937">RKT</text>`),

  // Mech Rockets: three stubby rockets in a pod clip.
  "ammo-mrk": () => svg("", `${shadow(60, 44)}
    ${[30, 46, 62].map((y) => `<path d="M26 ${y}h56v11H26z" fill="#4b5563"/><path d="M82 ${y}q16 1 20 5.5q-4 4.5-20 5.5z" fill="#ea580c"/><path d="M26 ${y}l-9-5v7z M26 ${y + 11}l-9 5v-7z" fill="#374151"/>`).join("")}
    <rect x="40" y="26" width="10" height="51" rx="2" fill="#1f2937"/><rect x="62" y="26" width="6" height="51" rx="2" fill="#1f2937"/>
    <rect x="70" y="47" width="18" height="9" rx="2" fill="#facc15"/>
    <text x="79" y="54" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="6" fill="#1f2937">MRK</text>`),

  // Titan Frame Mk I: a front view of the walker. Rocket pod on its left
  // shoulder, minigun on its right arm, the laser sword's hilt at its hip.
  "titan-mk1": (p) => svg(p.defs, `${shadow(60, 40)}
    <path d="M42 56l-6 22h12l4-20z M78 56l6 22H72l-4-20z" fill="${p.dark}"/>
    <rect x="30" y="76" width="22" height="6" rx="2" fill="#1f2937"/><rect x="68" y="76" width="22" height="6" rx="2" fill="#1f2937"/>
    <rect x="38" y="24" width="44" height="36" rx="6" fill="${p.fill}"/>
    <rect x="38" y="24" width="44" height="8" rx="4" fill="${p.light}" opacity=".6"/>
    <path d="M48 30h24l-3 12H51z" fill="#0ea5e9"/><path d="M50 32h10l-2 6h-7z" fill="#bae6fd" opacity=".8"/>
    <rect x="44" y="46" width="32" height="8" rx="2" fill="${p.dark}" opacity=".7"/>
    ${[48, 56, 64].map((x) => `<rect x="${x}" y="48" width="5" height="4" rx="1" fill="#facc15" opacity=".8"/>`).join("")}
    <rect x="18" y="14" width="20" height="20" rx="3" fill="${p.dark}"/>
    ${[0, 1, 2].map((i) => `<circle cx="${23 + i * 5}" cy="20" r="2.2" fill="#ea580c"/><circle cx="${23 + i * 5}" cy="28" r="2.2" fill="#ea580c"/>`).join("")}
    <rect x="82" y="30" width="12" height="22" rx="3" fill="${p.dark}"/>
    <rect x="88" y="50" width="8" height="18" rx="2" fill="#374151"/>
    ${[0, 1, 2].map((i) => `<rect x="${88.5 + i * 2.5}" y="66" width="1.6" height="8" fill="#111827"/>`).join("")}
    <rect x="26" y="36" width="12" height="20" rx="3" fill="${p.dark}"/>
    <rect x="22" y="54" width="6" height="12" rx="1.5" fill="#1f2937"/>
    <path d="M25 66v14" stroke="#22d3ee" stroke-width="3" stroke-linecap="round" opacity=".9"/>
    <path d="M25 66v14" stroke="#ecfeff" stroke-width="1" stroke-linecap="round"/>`),
};

// The Mech on the map: top-down, facing east like the character sprites,
// centred on 0,0 and `size` map units across. Its colour is the owner's pick.
export function mechTopDownSVG(colorName, size = 64) {
  const p = paint(colorName || "Grey");
  const k = size / 64;
  return `${p.defs}<g transform="scale(${k.toFixed(3)})">
    <ellipse cx="0" cy="3" rx="30" ry="27" fill="rgba(0,0,0,.28)"/>
    <rect x="-16" y="-30" width="22" height="12" rx="4" fill="#1f2937"/><rect x="-16" y="18" width="22" height="12" rx="4" fill="#1f2937"/>
    <rect x="-20" y="-22" width="36" height="44" rx="9" fill="${p.fill}" stroke="${p.dark}" stroke-width="2"/>
    <rect x="-17" y="-19" width="30" height="9" rx="4" fill="${p.light}" opacity=".45"/>
    <path d="M2 -9h12q5 9 0 18H2z" fill="#0ea5e9"/><path d="M4 -6h6q2 3 0 6H4z" fill="#bae6fd" opacity=".85"/>
    <rect x="-14" y="-34" width="20" height="13" rx="3" fill="${p.dark}"/>
    ${[0, 1, 2].map((i) => `<circle cx="${-9 + i * 6}" cy="-27.5" r="2.4" fill="#ea580c"/>`).join("")}
    <rect x="-6" y="21" width="16" height="12" rx="3" fill="${p.dark}"/>
    <rect x="8" y="24" width="22" height="6" rx="2" fill="#374151"/>
    ${[0, 1, 2].map((i) => `<rect x="28" y="${24.6 + i * 1.8}" width="6" height="1.1" fill="#111827"/>`).join("")}
    <path d="M-22 -14h-4v-10" stroke="#22d3ee" stroke-width="3" stroke-linecap="round" fill="none" opacity=".85"/>
  </g>`;
}

// A pistol, side view, muzzle to the right: slide (serrations, ejection port,
// sights), frame, a round trigger guard with the trigger inside it, and the
// grip raking back from the guard's rear (Jason: "The pistol trigger area
// looks way off" → redrawn 2026-11-28). The defaults are the UltraLight;
// the options make the other guns: a longer or taller slide, an accessory
// rail and finger grooves (Glock), a hammer, wood grip panel and barrel
// bushing (M2911), flutes and a muzzle brake (UltraHeavy), a scope (Bearkiller).
function pistolArt(p, o) {
  const { L = 28, R = 92, T = 28, H = 15, gripW = 19, gripFront = 52, gripBottom = 80, rake = 0.22, serrations = 4 } = o;
  const S = T + H;            // slide bottom
  const F = S + 6;            // frame bottom (grip and guard hang from here)
  const top = F - 1;
  const back = (y) => gripFront - gripW - (y - top) * rake;
  const front = (y) => gripFront - (y - top) * (rake - 0.02);
  const gx = gripFront;
  const rows = [];
  for (let y = top + 8; y < gripBottom - 3; y += 6) rows.push(y);
  const cx = (L + R) / 2;
  return svg(p.defs, `${shadow(cx, (R - L) / 2 + 6)}
    ${o.scope ? `<rect x="${cx - 26}" y="${T - 15}" width="52" height="9" rx="4.5" fill="#1f2937"/>
      <rect x="${cx - 31}" y="${T - 17}" width="9" height="13" rx="3" fill="#111827"/><rect x="${cx + 22}" y="${T - 17}" width="9" height="13" rx="3" fill="#111827"/>
      <ellipse cx="${cx + 31}" cy="${T - 10.5}" rx="1.6" ry="5" fill="#60a5fa"/><path d="M${cx - 20} ${T - 13}h30" stroke="#4b5563" stroke-width="1.6" stroke-linecap="round"/>
      <rect x="${cx - 14}" y="${T - 7}" width="6" height="8" fill="#374151"/><rect x="${cx + 8}" y="${T - 7}" width="6" height="8" fill="#374151"/>` : ""}
    <path d="M${back(top)} ${top}H${gx}L${front(gripBottom)} ${gripBottom}H${back(gripBottom)}z" fill="${p.fill}"/>
    ${o.panel ? `<path d="M${back(top + 5) + 3} ${top + 5}H${front(top + 5) - 3}L${front(gripBottom - 5) - 3} ${gripBottom - 5}H${back(gripBottom - 5) + 3}z" fill="${o.panel}"/>
      ${rows.map((y) => `<path d="M${back(y) + 5} ${y}H${front(y) - 5}" stroke="#2b1a0e" stroke-width="1" opacity=".45"/>`).join("")}` : `
    <path d="M${back(top + 4)} ${top + 4}L${back(gripBottom - 2)} ${gripBottom - 2}" stroke="${p.light}" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>
    ${rows.map((y) => `<path d="M${back(y) + 4} ${y}H${front(y) - 3}" stroke="${p.dark}" stroke-width="1.4" opacity=".5"/>`).join("")}`}
    ${o.grooves ? [0, 1, 2].map((i) => `<circle cx="${front(top + 9 + i * 7) + 0.5}" cy="${top + 9 + i * 7}" r="2" fill="${p.fill}"/>`).join("") : ""}
    <rect x="${back(gripBottom) - 1}" y="${gripBottom - 1}" width="${front(gripBottom) - back(gripBottom) + 2}" height="4.5" rx="1.5" fill="${p.dark}"/>
    ${o.hammer ? `<path d="M${L + 1} ${T + 3}l-6 -3q-2 -1 -1 2l3 6h4z" fill="${p.dark}"/><path d="M${back(top) + 1} ${top}q-6 0 -8 -3" stroke="${p.fill}" stroke-width="4" fill="none" stroke-linecap="round"/>` : ""}
    <path d="M${L + 2} ${S - 1}H${R - 2}V${F}H${L + 2}z" fill="${p.fill}"/>
    ${o.rail ? `<path d="M${R - 24} ${F - 1}h20v2.5h-20z" fill="${p.dark}"/>${[0, 1, 2, 3].map((i) => `<path d="M${R - 22 + i * 5} ${F + 1.5}v-1.5" stroke="${p.light}" stroke-width="1"/>`).join("")}` : ""}
    <path d="M${gx} ${top}v4q0 10 10 10h4q7 0 7-7v-6" fill="none" stroke="${p.fill}" stroke-width="3.6" stroke-linejoin="round"/>
    <path d="M${gx} ${top}v4q0 10 10 10h4q7 0 7-7v-6" fill="none" stroke="${p.dark}" stroke-width="1" opacity=".5"/>
    <path d="M${gx + 8} ${top + 0.5}q3 5 0 10" fill="none" stroke="#1f2937" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="${L}" y="${T}" width="${R - L}" height="${H}" rx="${o.squared ? 1.5 : 2.5}" fill="${p.fill}"/>
    <rect x="${L}" y="${T}" width="${R - L}" height="${Math.max(3.5, H * 0.3)}" rx="2" fill="${p.light}" opacity=".75"/>
    <path d="M${L} ${S}H${R}" stroke="${p.dark}" stroke-width="1.3"/>
    ${Array.from({ length: serrations }, (_, i) => `<path d="M${L + 4 + i * 3} ${T + 6}v${H - 8}" stroke="${p.dark}" stroke-width="1.4" opacity=".7"/>`).join("")}
    ${o.flutes ? `<path d="M${R - 34} ${T + H * 0.55}H${R - 8}M${R - 34} ${T + H * 0.8}H${R - 8}" stroke="${p.dark}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>` : ""}
    <rect x="${L + (R - L) * 0.5}" y="${T + 5}" width="13" height="${Math.min(6, H - 7)}" rx="1.5" fill="${p.dark}" opacity=".85"/>
    <rect x="${gx - 4}" y="${S + 1.5}" width="9" height="2.4" rx="1" fill="${p.dark}"/>
    ${o.scope ? "" : `<rect x="${L + 2}" y="${T - 3}" width="4" height="3.5" rx="1" fill="${p.dark}"/><rect x="${R - 6}" y="${T - 3}" width="3" height="3.5" rx="1" fill="${p.dark}"/>`}
    ${o.bushing ? `<ellipse cx="${R - 1.5}" cy="${T + H / 2}" rx="2.2" ry="${H / 2 - 1.5}" fill="${p.dark}"/>` : ""}
    ${o.brake ? `<rect x="${R - 1}" y="${T + 1}" width="7" height="${H - 2}" rx="1.5" fill="${p.dark}"/>${[0, 1].map((i) => `<rect x="${R + 0.5 + i * 3}" y="${T + 3}" width="1.4" height="${H - 6}" fill="#111827"/>`).join("")}` : `<rect x="${R - 1}" y="${T + 5}" width="3.5" height="${Math.min(7, H - 6)}" rx="1.2" fill="#1f2937"/>`}`);
}

// A long gun, side view, muzzle to the right (2026-11-29, the Phase 1
// weapons). One drawing with options, like pistolArt:
//   L/R: butt and muzzle x · body: receiver length · stock: "solid" |
//   "wood" | "skeleton" | "stub" | "none" · mag: "box" | "curved" | "tube" |
//   "drum" | "none" · grip: pistol grip (default) or false for a straight
//   wooden wrist · pump · lever · bolt · scope · bipod · double (two barrels,
//   side by side) · fat (a shotgun's wide barrel) · rail · brake · wood: the
//   stock and furniture in brown whatever the colour.
function longGunArt(p, o) {
  const { L = 8, R = 112, Y = 36, body = 34, stock = "solid", mag = "box", grip = true } = o;
  const H = 12;                       // receiver height
  const rx = o.stock === "none" || o.stock === "stub" ? L + 6 : L + 26; // receiver start
  const re = rx + body;               // receiver end
  const bh = o.fat ? 6 : 4;           // barrel height
  const by = Y + 2;                   // barrel top
  const wood = o.wood ? "#7c4a26" : p.fill;
  const woodDark = o.wood ? "#5b3a1e" : p.dark;
  const cx = (L + R) / 2;
  const parts = [];
  // Stock.
  if (stock === "solid") parts.push(`<path d="M${L} ${Y}h${rx - L - 4}l4 3v9l-4 3H${L + 4}q-4 0-4-4z" fill="${wood}"/><path d="M${L} ${Y}h${rx - L - 4}" stroke="${o.wood ? "#a0673a" : p.light}" stroke-width="2" opacity=".6"/>`);
  if (stock === "wood") parts.push(`<path d="M${L} ${Y + 1}q${(rx - L) / 2} 2 ${rx - L} 2v8q-${(rx - L) / 2} 4 -${rx - L} 8q-3 0-3-3v-12q0-3 3-3z" fill="${wood}"/><path d="M${L + 3} ${Y + 4}q${(rx - L) / 2} 2 ${rx - L - 6} 2" stroke="#a0673a" stroke-width="1.6" fill="none" opacity=".7"/>`);
  if (stock === "skeleton") parts.push(`<path d="M${L} ${Y}h${rx - L}v3H${L + 4}v9h${rx - L - 4}v3H${L}z" fill="${p.dark}"/><rect x="${L}" y="${Y}" width="4" height="15" rx="1.5" fill="${p.dark}"/>`);
  if (stock === "stub") parts.push(`<rect x="${L}" y="${Y + 1}" width="7" height="11" rx="2" fill="${p.dark}"/>`);
  // Barrel(s).
  parts.push(`<rect x="${re - 2}" y="${by}" width="${R - re}" height="${bh}" rx="1" fill="${o.wood ? "#4b5563" : p.dark}"/>`);
  if (o.double) parts.push(`<rect x="${re - 2}" y="${by + bh}" width="${R - re}" height="${bh}" rx="1" fill="#374151"/>`);
  if (o.brake) parts.push(`<rect x="${R - 8}" y="${by - 1.5}" width="9" height="${bh + 3}" rx="1.5" fill="#1f2937"/><path d="M${R - 5} ${by - 1}v${bh + 2}M${R - 2} ${by - 1}v${bh + 2}" stroke="#4b5563" stroke-width="1"/>`);
  else parts.push(`<rect x="${R - 2}" y="${by - 1}" width="3" height="${bh + 2 + (o.double ? bh : 0)}" rx="1" fill="#1f2937"/>`);
  // Tube magazine under the barrel (shotguns, lever guns).
  if (mag === "tube") parts.push(`<rect x="${re - 2}" y="${by + bh + (o.double ? bh : 0) + 1}" width="${(R - re) * 0.75}" height="3.5" rx="1.5" fill="${p.dark}" opacity=".9"/>`);
  // Fore-end / pump.
  if (o.pump) parts.push(`<rect x="${re + 6}" y="${by + bh}" width="${(R - re) * 0.36}" height="7" rx="2" fill="${wood}"/>${[0, 1, 2, 3].map((i) => `<path d="M${re + 9 + i * 4} ${by + bh + 1}v5" stroke="${woodDark}" stroke-width="1.2"/>`).join("")}`);
  else if (o.fore !== false) parts.push(`<rect x="${re - 2}" y="${Y + 1}" width="${Math.min(26, (R - re) * 0.45)}" height="${H - 2}" rx="2" fill="${wood}"/>`);
  // Receiver.
  parts.push(`<rect x="${rx}" y="${Y - 2}" width="${body}" height="${H + 2}" rx="2" fill="${p.fill}"/><rect x="${rx}" y="${Y - 2}" width="${body}" height="3.5" rx="1.5" fill="${p.light}" opacity=".6"/>`);
  parts.push(`<rect x="${rx + body * 0.45}" y="${Y + 1}" width="${Math.max(6, body * 0.25)}" height="4" rx="1" fill="${p.dark}" opacity=".8"/>`);
  if (o.rail) parts.push(`<path d="M${rx + 2} ${Y - 5}h${body - 4}v3H${rx + 2}z" fill="#1f2937"/>${Array.from({ length: Math.floor((body - 4) / 6) }, (_, i) => `<path d="M${rx + 5 + i * 6} ${Y - 5}v3" stroke="#4b5563" stroke-width="1"/>`).join("")}`);
  else if (!o.scope) parts.push(`<rect x="${R - 6}" y="${by - 3}" width="3" height="3" rx="0.5" fill="${p.dark}"/><rect x="${rx + 3}" y="${Y - 5}" width="4" height="3" rx="0.5" fill="${p.dark}"/>`);
  // Scope.
  if (o.scope) parts.push(`<rect x="${rx + body / 2 - 18}" y="${Y - 13}" width="36" height="7" rx="3.5" fill="#1f2937"/><rect x="${rx + body / 2 - 22}" y="${Y - 15}" width="7" height="11" rx="2.5" fill="#111827"/><rect x="${rx + body / 2 + 15}" y="${Y - 15}" width="7" height="11" rx="2.5" fill="#111827"/><ellipse cx="${rx + body / 2 + 22}" cy="${Y - 9.5}" rx="1.3" ry="4" fill="#60a5fa"/><rect x="${rx + body / 2 - 8}" y="${Y - 6}" width="4" height="5" fill="#374151"/><rect x="${rx + body / 2 + 4}" y="${Y - 6}" width="4" height="5" fill="#374151"/>`);
  // Bolt handle.
  if (o.bolt) parts.push(`<path d="M${rx + body - 8} ${Y + 4}l5 6" stroke="#374151" stroke-width="2.4" stroke-linecap="round"/><circle cx="${rx + body - 3}" cy="${Y + 10.5}" r="2.4" fill="#374151"/>`);
  // Magazine.
  const mx = rx + body * 0.62;
  if (mag === "box") parts.push(`<path d="M${mx} ${Y + H}h9v14q0 2-2 2h-5q-2 0-2-2z" fill="${p.dark}"/>`);
  if (mag === "curved") parts.push(`<path d="M${mx} ${Y + H}h9l4 18q0 3-3 3h-5q-2 0-3-2z" fill="${p.dark}"/>`);
  if (mag === "drum") parts.push(`<circle cx="${mx + 5}" cy="${Y + H + 9}" r="9" fill="${p.dark}"/><circle cx="${mx + 5}" cy="${Y + H + 9}" r="4" fill="#1f2937"/>`);
  // Grip and trigger.
  const gx = rx + body * 0.22;
  if (grip) parts.push(`<path d="M${gx} ${Y + H}h9l-3 16q-1 3-4 3h-3q-3 0-2-3z" fill="${wood}"/>`);
  else parts.push(`<path d="M${rx - 4} ${Y + H - 2}q6 6 ${gx - rx + 6} 2" stroke="${wood}" stroke-width="5" fill="none"/>`);
  parts.push(`<path d="M${gx + 9} ${Y + H}q1 7 6 8" fill="none" stroke="${p.fill}" stroke-width="2.4"/><path d="M${gx + 11} ${Y + H + 0.5}q2 3 0 6" fill="none" stroke="#1f2937" stroke-width="2" stroke-linecap="round"/>`);
  // Lever loop.
  if (o.lever) parts.push(`<path d="M${gx + 2} ${Y + H}q-2 12 8 12h6q4 0 4-5" fill="none" stroke="${p.dark}" stroke-width="2.6"/>`);
  // Bipod.
  if (o.bipod) parts.push(`<path d="M${R - 22} ${by + bh}l-6 20M${R - 22} ${by + bh}l6 20" stroke="#374151" stroke-width="2.2" stroke-linecap="round"/>`);
  return svg(p.defs, `${shadow(cx, (R - L) / 2)}${parts.join("")}`);
}

// A revolver, side view: barrel, the cylinder with its flutes, a hammer and
// a curved grip.
function revolverArt(p, o) {
  const { L = 30, R = 98, barrel = 30, T = 32 } = o;
  const cyl = L + 14;
  const parts = [];
  parts.push(`<path d="M${L + 2} ${T + 10}h18l-2 6q-2 16 -8 22q-3 3-7 1q-5-3-4-8q2-10 3-21z" fill="${o.grip || "#5b3a1e"}"/>`);
  parts.push(`<path d="M${L + 6} ${T + 18}q-1 8 -2 14" stroke="#2b1a0e" stroke-width="1.2" opacity=".5"/>`);
  parts.push(`<rect x="${L}" y="${T}" width="${cyl - L + 22}" height="12" rx="2.5" fill="${p.fill}"/>`);
  parts.push(`<rect x="${cyl}" y="${T - 2}" width="20" height="16" rx="4" fill="${p.dark}"/>${[0, 1, 2].map((i) => `<path d="M${cyl + 3} ${T + 1.5 + i * 4.5}h14" stroke="${p.light}" stroke-width="1.4" opacity=".55"/>`).join("")}`);
  parts.push(`<rect x="${cyl + 20}" y="${T + 1}" width="${Math.min(R - cyl - 20, barrel)}" height="6" rx="1.5" fill="${p.fill}"/><rect x="${cyl + 20}" y="${T + 1}" width="${Math.min(R - cyl - 20, barrel)}" height="2" rx="1" fill="${p.light}" opacity=".7"/>`);
  parts.push(`<rect x="${cyl + 18 + Math.min(R - cyl - 20, barrel)}" y="${T - 2}" width="3" height="3" fill="${p.dark}"/>`);
  parts.push(`<path d="M${L + 1} ${T + 2}l-6 -5q-2 -1 -1 2l3 6z" fill="${p.dark}"/>`);
  parts.push(`<path d="M${L + 18} ${T + 12}v3q0 8 8 8h2q5 0 5-5v-6" fill="none" stroke="${p.fill}" stroke-width="3" stroke-linejoin="round"/><path d="M${L + 23} ${T + 12.5}q3 4 0 8" fill="none" stroke="#1f2937" stroke-width="2.2" stroke-linecap="round"/>`);
  return svg(p.defs, `${shadow((L + R) / 2, 34)}${parts.join("")}`);
}

// A blade: a straight knife or a long machete; the colour is the handle.
function bladeArt(p, { length = 52, wide = 8, clip = true } = {}) {
  const hx = 18;
  const bx = hx + 30;
  const tip = bx + length;
  const y = 44;
  return svg(p.defs, `${shadow(60, (tip - hx) / 2)}
    <path d="M${bx} ${y - wide / 2}H${tip - 12}${clip ? `l12 ${wide / 2 + 1}` : `q12 ${wide / 2} 12 ${wide / 2 + 1}`}l-14 ${wide / 2 + 2}H${bx}z" fill="#d7dde5"/>
    <path d="M${bx} ${y + wide / 2}H${tip - 14}" stroke="#9aa4b2" stroke-width="1.2"/>
    <path d="M${bx + 2} ${y - wide / 2 + 1.5}H${tip - 14}" stroke="#fff" stroke-width="1.3" opacity=".9"/>
    <rect x="${bx - 4}" y="${y - wide / 2 - 4}" width="5" height="${wide + 9}" rx="1.5" fill="#374151"/>
    <rect x="${hx}" y="${y - 5}" width="${bx - hx - 4}" height="11" rx="4" fill="${p.fill}"/>
    ${[0, 1, 2, 3].map((i) => `<path d="M${hx + 5 + i * 6} ${y - 4}v9" stroke="${p.dark}" stroke-width="1.4" opacity=".6"/>`).join("")}
    <circle cx="${hx + 3}" cy="${y + 0.5}" r="2" fill="#9aa4b2"/>`);
}

// A grenade: an egg (frag) or a can (incendiary, flash, concussion) with
// its spoon, pin and ring, and a coloured band or label.
function grenadeArt({ body, dark, shape = "egg", band = null, label = "", grid = false, holes = false, cluster = false }) {
  const can = shape === "can";
  const bodySvg = can
    ? `<rect x="44" y="34" width="32" height="44" rx="6" fill="${body}"/><rect x="44" y="34" width="9" height="44" rx="4" fill="#fff" opacity=".18"/>`
    : `<ellipse cx="60" cy="58" rx="19" ry="23" fill="${body}"/><ellipse cx="53" cy="50" rx="5" ry="9" fill="#fff" opacity=".18"/>`;
  const gridSvg = grid ? [44, 52, 60, 68].map((y) => `<path d="M43 ${y}h34" stroke="${dark}" stroke-width="1.6" opacity=".7"/>`).join("") + [50, 60, 70].map((x) => `<path d="M${x} 37v42" stroke="${dark}" stroke-width="1.6" opacity=".7"/>`).join("") : "";
  const bandSvg = band ? `<rect x="${can ? 44 : 42}" y="${can ? 50 : 54}" width="${can ? 32 : 36}" height="7" fill="${band}"/>` : "";
  const holeSvg = holes ? [40, 52, 64].map((y) => [52, 60, 68].map((x) => `<circle cx="${x}" cy="${y + 6}" r="1.8" fill="${dark}"/>`).join("")).join("") : "";
  const clusterSvg = cluster ? [[52, 66], [60, 70], [68, 66]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#facc15" opacity=".85"/>`).join("") : "";
  const labelSvg = label ? `<text x="60" y="${can ? 70 : 72}" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="${label.length > 2 ? 6 : 10}" fill="#fff">${label}</text>` : "";
  return svg("", `${shadow(60, 22)}${bodySvg}${gridSvg}${bandSvg}${holeSvg}${clusterSvg}${labelSvg}
    <rect x="53" y="26" width="14" height="10" rx="2" fill="#6b7280"/>
    <path d="M67 28q12 2 12 20" fill="none" stroke="#9ca3af" stroke-width="4" stroke-linecap="round"/>
    <circle cx="48" cy="26" r="6" fill="none" stroke="#d4af37" stroke-width="2"/><path d="M53 29h4" stroke="#d4af37" stroke-width="2"/>`);
}

// The picture for a catalog item in a colour (defaults to its first colour).
export function itemArt(item, colorName) {
  if (!item) return `<div class="cm-art cm-art-box"><img class="generic-item-art" src="assets/cartmart/generic-item.png" alt=""></div>`;
  if (hasPicture(item)) return pictureHTML(item, colorName);
  const color = colorName || item.colors?.[0];
  // Everyday items: an emoji picture for now (Jason plans real art later).
  if (item.emoji && !DRAW[item.art]) return `<div class="cm-art cm-art-emoji" aria-hidden="true">${item.emoji}</div>`;
  const draw = DRAW[item.art] || (/hat$/.test(item.id) ? DRAW.cap : null);
  return draw ? draw(paint(color || "Grey")) : `<div class="cm-art cm-art-box"><img class="generic-item-art" src="assets/cartmart/generic-item.png" alt=""></div>`;
}
