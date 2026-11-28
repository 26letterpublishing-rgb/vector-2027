// Cart Mart item pictures (Jason, 2026-11-28: "create the graphics for each
// of these"). Each is a small SVG painted in the colour the player picked:
// base colour, a darker shade for edges and a lighter one for shine, worked
// out from the colour. Camo colours get camo spots.
import { colorHex } from "../engine/shop.js";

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
  const camo = /camo/i.test(colorName || "");
  const id = `cmcamo${patternId++}`;
  const spots = colorName === "Grey Camo" ? ["#5f655d", "#a3a89f", "#3f433e"] : ["#3d4a26", "#8a7a4a", "#26301a"];
  const defs = camo
    ? `<defs><pattern id="${id}" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="${base}"/><path d="M2 4q6-4 10 1t-2 8q-6 2-8-3z" fill="${spots[0]}"/><path d="M15 14q7-3 9 3t-6 7q-5-1-3-10z" fill="${spots[1]}"/><path d="M4 18q4-2 6 2t-4 4q-3-2-2-6z" fill="${spots[2]}"/></pattern></defs>`
    : "";
  return { fill: camo ? `url(#${id})` : base, base, light, dark, defs };
}

const shadow = (cx = 60, w = 44) => `<ellipse cx="${cx}" cy="82" rx="${w}" ry="5" fill="rgba(0,0,0,.13)"/>`;
const svg = (defs, body) => `<svg viewBox="0 0 120 90" class="cm-art" aria-hidden="true">${defs}${body}</svg>`;

const DRAW = {
  // Ball caps (Red Hat, Blue Hat): crown, button, seams, brim.
  cap: (p) => svg(p.defs, `${shadow()}
    <path d="M18 62c0-26 18-44 42-44s40 16 40 40z" fill="${p.fill}"/>
    <path d="M30 40c8-14 20-20 30-20" fill="none" stroke="${p.light}" stroke-width="5" stroke-linecap="round"/>
    <path d="M60 18v40M38 26q6 16 2 34M82 26q-6 16-2 34" fill="none" stroke="${p.dark}" stroke-width="2.5"/>
    <circle cx="60" cy="18" r="4.5" fill="${p.dark}"/>
    <path d="M14 62h90c8 0 8 12-2 12H30c-8 0-16-4-16-12z" fill="${p.dark}"/>
    <path d="M96 60c10 0 18 3 18 7s-8 7-20 7" fill="${p.fill}"/>`),

  "bicycle-helmet": (p) => svg(p.defs, `${shadow()}
    <path d="M14 60c0-28 22-44 48-44s44 16 44 38c0 6-4 8-10 8H22c-5 0-8-1-8-2z" fill="${p.fill}"/>
    <path d="M30 24l8 18M50 17l4 22M72 17l-2 22M92 26l-8 17" stroke="#1f2937" stroke-width="5" stroke-linecap="round" opacity=".75"/>
    <path d="M24 36c10-14 26-18 40-18" fill="none" stroke="${p.light}" stroke-width="4" stroke-linecap="round"/>
    <path d="M16 60h88" stroke="${p.dark}" stroke-width="5" stroke-linecap="round"/>
    <path d="M28 62q2 14 14 16M92 62q-2 14-14 16" fill="none" stroke="#374151" stroke-width="3"/>
    <rect x="52" y="74" width="16" height="7" rx="2" fill="#374151"/>`),

  "construction-helmet": (p) => svg(p.defs, `${shadow()}
    <path d="M22 58c0-24 16-40 38-40s38 16 38 40z" fill="${p.fill}"/>
    <path d="M52 18h16v40H52z" fill="${p.light}" opacity=".55"/>
    <path d="M34 34c6-10 14-14 22-15" fill="none" stroke="${p.light}" stroke-width="4" stroke-linecap="round"/>
    <path d="M8 58h104c4 0 4 10-2 10H10c-6 0-6-10-2-10z" fill="${p.dark}"/>
    <rect x="46" y="38" width="28" height="12" rx="3" fill="#fff" opacity=".85"/>
    <text x="60" y="47.5" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="8" fill="#1f2937">OSHA</text>`),

  "knee-pads": (p) => svg(p.defs, `${shadow(60, 46)}
    ${[30, 90].map((x) => `<g>
      <rect x="${x - 18}" y="16" width="36" height="62" rx="12" fill="#2a2a2e"/>
      <path d="M${x - 15} 30q15-16 30 0v26q-15 14-30 0z" fill="${p.fill}"/>
      <path d="M${x - 9} 34q9-8 18 0" fill="none" stroke="${p.light}" stroke-width="3.5" stroke-linecap="round"/>
      <rect x="${x - 18}" y="20" width="36" height="5" fill="#111"/><rect x="${x - 18}" y="66" width="36" height="5" fill="#111"/></g>`).join("")}`),

  "elbow-pads": (p) => svg(p.defs, `${shadow(60, 46)}
    ${[30, 90].map((x) => `<g transform="rotate(${x < 60 ? -12 : 12} ${x} 48)">
      <rect x="${x - 16}" y="20" width="32" height="56" rx="12" fill="#2a2a2e"/>
      <ellipse cx="${x}" cy="48" rx="13" ry="17" fill="${p.fill}"/>
      <ellipse cx="${x - 3}" cy="42" rx="5" ry="7" fill="${p.light}" opacity=".7"/>
      <rect x="${x - 16}" y="24" width="32" height="4" fill="#111"/><rect x="${x - 16}" y="68" width="32" height="4" fill="#111"/></g>`).join("")}`),

  "fingerless-gloves": (p) => svg(p.defs, `${shadow(60, 46)}
    ${[32, 88].map((x) => `<g>
      <path d="M${x - 20} 74V42q0-6 6-6h28q6 0 6 6v32z" fill="${p.fill}"/>
      ${[-15, -6, 3, 12].map((dx) => `<rect x="${x + dx - 3}" y="22" width="8" height="18" rx="4" fill="#f2c9a0"/><rect x="${x + dx - 4}" y="33" width="10" height="7" rx="2" fill="${p.dark}"/>`).join("")}
      <path d="M${x + 20} 50q8-2 8 8l-6 6" fill="${p.fill}" stroke="${p.dark}" stroke-width="2"/>
      <rect x="${x - 20}" y="66" width="40" height="8" fill="${p.dark}"/>
      <path d="M${x - 12} 48h24" stroke="${p.light}" stroke-width="3" stroke-linecap="round" opacity=".7"/></g>`).join("")}`),

  "combat-boots": (p) => svg(p.defs, `${shadow(60, 50)}
    ${[18, 62].map((x) => `<g>
      <path d="M${x} 14h22v42l14 8q6 4 6 10v4H${x}z" fill="${p.fill}"/>
      <path d="M${x} 70h44v8H${x}z" fill="#1f1f22"/>
      <path d="M${x + 26} 62q10 2 16 10v6h-16z" fill="#8b9096"/>
      ${[22, 30, 38, 46].map((y) => `<path d="M${x + 4} ${y}l14 4M${x + 18} ${y}l-14 4" stroke="${p.light}" stroke-width="2"/>`).join("")}
      <rect x="${x}" y="14" width="22" height="5" fill="${p.dark}"/></g>`).join("")}`),

  "leather-jacket": (p) => svg(p.defs, `${shadow()}
    <path d="M38 14l-22 10-8 50h18l4-26v34h60V48l4 26h18l-8-50-22-10-12 8H50z" fill="${p.fill}"/>
    <path d="M50 14l10 30 10-30" fill="#3f3f46"/>
    <path d="M60 44v48" stroke="#c0c4cc" stroke-width="2.5" stroke-dasharray="3 2"/>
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
};

// The picture for a catalog item in a colour (defaults to its first colour).
export function itemArt(item, colorName) {
  if (!item) return `<div class="cm-art cm-art-box">📦</div>`;
  const color = colorName || item.colors?.[0];
  const draw = DRAW[item.art] || (/hat$/.test(item.id) ? DRAW.cap : null);
  return draw ? draw(paint(color)) : `<div class="cm-art cm-art-box">📦</div>`;
}
