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
  "ultralight-pistol": (p) => {
    const back = (y) => 33 - (y - 48) * 0.22;   // grip's back edge at height y
    const front = (y) => 52 - (y - 48) * 0.2;   // grip's front edge
    return svg(p.defs, `${shadow(58, 38)}
    <path d="M${back(48)} 48H52L${front(80)} 80H${back(80)}z" fill="${p.fill}"/>
    <path d="M${back(52)} 52L${back(78)} 78" stroke="${p.light}" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>
    ${[56, 62, 68, 74].map((y) => `<path d="M${back(y) + 4} ${y}H${front(y) - 3}" stroke="${p.dark}" stroke-width="1.4" opacity=".5"/>`).join("")}
    <rect x="${back(80) - 1}" y="79" width="${front(80) - back(80) + 2}" height="4.5" rx="1.5" fill="${p.dark}"/>
    <path d="M30 42H90V49H30z" fill="${p.fill}"/>
    <path d="M52 48v4q0 10 10 10h4q7 0 7-7v-6" fill="none" stroke="${p.fill}" stroke-width="3.6" stroke-linejoin="round"/>
    <path d="M52 48v4q0 10 10 10h4q7 0 7-7v-6" fill="none" stroke="${p.dark}" stroke-width="1" opacity=".5"/>
    <path d="M60 48.5q3 5 0 10" fill="none" stroke="#1f2937" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="28" y="28" width="64" height="15" rx="2.5" fill="${p.fill}"/>
    <rect x="28" y="28" width="64" height="4.5" rx="2" fill="${p.light}" opacity=".75"/>
    <path d="M28 43H92" stroke="${p.dark}" stroke-width="1.3"/>
    <path d="M32 34v7M35 34v7M38 34v7M41 34v7" stroke="${p.dark}" stroke-width="1.4" opacity=".7"/>
    <rect x="60" y="33" width="13" height="5" rx="1.5" fill="${p.dark}" opacity=".85"/>
    <rect x="48" y="44.5" width="9" height="2.4" rx="1" fill="${p.dark}"/>
    <rect x="30" y="25" width="4" height="3.5" rx="1" fill="${p.dark}"/><rect x="86" y="25" width="3" height="3.5" rx="1" fill="${p.dark}"/>
    <rect x="91" y="33" width="3.5" height="7" rx="1.2" fill="#1f2937"/>`);
  },

  // A box of pistol rounds: cardboard box, open lid, brass rounds standing in it.
  "ammo-pst": () => svg("", `${shadow(60, 40)}
    <path d="M24 40l10-10h72l-10 10z" fill="#7a5c33"/>
    ${[36, 46, 56, 66, 76, 86].map((x) => `<path d="M${x - 3} 25q3.5-9 7 0z" fill="#b87333"/><rect x="${x - 3}" y="25" width="7" height="16" rx="0.8" fill="#d4a017"/><path d="M${x - 2} 27v9" stroke="#f3d27a" stroke-width="1.2" opacity=".8"/>`).join("")}
    <path d="M24 40h72v38H24z" fill="#c8a26b"/>
    <path d="M96 40l10-10v38l-10 10z" fill="#9f7d4c"/>
    <path d="M24 40h72l10-10" fill="none" stroke="#e2c08e" stroke-width="2"/>
    <rect x="34" y="50" width="52" height="18" rx="3" fill="#f8fafc"/>
    <text x="60" y="63" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="12" fill="#1f2937">PST ×20</text>`),
};

// The picture for a catalog item in a colour (defaults to its first colour).
export function itemArt(item, colorName) {
  if (!item) return `<div class="cm-art cm-art-box">📦</div>`;
  const color = colorName || item.colors?.[0];
  const draw = DRAW[item.art] || (/hat$/.test(item.id) ? DRAW.cap : null);
  return draw ? draw(paint(color || "Grey")) : `<div class="cm-art cm-art-box">📦</div>`;
}
