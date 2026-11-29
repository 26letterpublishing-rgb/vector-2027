// Draws the Titan Frame Mk I sprite sheets (Jason, 2026-11-29: a top-down
// mech "inspired by Armored Core", not posed like the humanoid sprites).
// Run in a browser (it needs a canvas): mechSheets() returns
// { colour: base64 PNG } sheets of 256 × 64, four 64 × 64 cells facing right:
//   1 standing · 2 left leg forward · 3 right leg forward · 4 empty
// (a Mech never goes prone, Jason). Saved as
// public/assets/sprites/Titan-Frame-Mk-I-<Colour>-256x64.png.
// Painted at the character sprites' own size (64 px a frame) so it sits at
// the same pixel scale on the map.

const PAINTS = {
  Grey: { base: "#7b828c", light: "#b4bcc6", dark: "#454b54", accent: "#f59e0b" },
  Orange: { base: "#d9652a", light: "#f6a066", dark: "#8a3712", accent: "#2b2f36" },
  Navy: { base: "#2f4675", light: "#5f7cb5", dark: "#18233f", accent: "#facc15" },
  Camo: { base: "#5b6b3a", light: "#8b9a62", dark: "#323b1e", accent: "#d97706", camo: true },
};
const INK = "#121417";      // outline
const STEEL = "#3a3f47";    // frame, joints
const STEEL_LIGHT = "#6b7280";
const GLOW = "#38e8ff";     // visor, blade emitter

// One 64 × 64 frame. step: 0 standing, 1 left leg forward, -1 right leg forward.
// The mech faces +x (right). Its left side is the top (−y), its right side
// the bottom (+y), like every sprite on the map.
function frameSVG(p, step, id) {
  // Feet sit a little forward so the toes jut out past the head (a long
  // stride shows the walk from above).
  const lf = 4 + step * 11; // left foot forward / back
  const rf = 4 - step * 11;
  const la = -step * 1.5; // arms swing against the legs
  const ra = step * 1.5;
  const camo = p.camo
    ? `<pattern id="c${id}" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="${p.base}"/><path d="M1 2q4-2 6 1t-2 5q-4 1-4-3z" fill="${p.dark}"/><path d="M8 8q4-1 5 2t-4 3q-3-1-1-5z" fill="${p.light}"/></pattern>`
    : "";
  const fill = p.camo ? `url(#c${id})` : `url(#g${id})`;
  const plate = `url(#g${id})`;
  // A foot: a long chamfered block, toe to the right, heel spur at the back.
  const foot = (x, y, flip) => `
    <path d="M${x - 9} ${y - 3.2}h13l4 2v2.4l-4 2h-13l-2-1.6v-3.2z" fill="${p.dark}" stroke="${INK}" stroke-width="1"/>
    <path d="M${x - 8} ${y - 2.4}h11.5l3 1.4" stroke="${p.light}" stroke-width=".9" fill="none" opacity=".7"/>
    <rect x="${x + 4}" y="${y - (flip ? 0.5 : 1.5)}" width="3" height="2" fill="${p.accent}"/>`;
  // A leg seen from above: hip joint → knee (reverse joint) → foot.
  const leg = (hy, fx, fy) => `
    <path d="M30 ${hy}L${(30 + fx) / 2 - 3} ${(hy + fy) / 2}L${fx - 2} ${fy}" stroke="${INK}" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M30 ${hy}L${(30 + fx) / 2 - 3} ${(hy + fy) / 2}L${fx - 2} ${fy}" stroke="${STEEL}" stroke-width="3.2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${(30 + fx) / 2 - 3}" cy="${(hy + fy) / 2}" r="2.2" fill="${STEEL_LIGHT}" stroke="${INK}" stroke-width=".8"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <defs>${camo}
    <linearGradient id="g${id}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${p.light}"/><stop offset=".45" stop-color="${p.base}"/><stop offset="1" stop-color="${p.dark}"/></linearGradient>
    <linearGradient id="s${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa3ad"/><stop offset="1" stop-color="#2b3038"/></linearGradient>
    <radialGradient id="t${id}"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ff9a1f"/><stop offset="1" stop-color="#ff4d00" stop-opacity="0"/></radialGradient>
  </defs>
  <!-- legs and feet (under everything) -->
  ${leg(24, 33 + lf, 20)}${leg(40, 33 + rf, 44)}
  ${foot(33 + lf, 20, false)}${foot(33 + rf, 44, true)}
  <!-- back boosters -->
  <circle cx="9.5" cy="27" r="4" fill="url(#t${id})" opacity=".85"/><circle cx="9.5" cy="37" r="4" fill="url(#t${id})" opacity=".85"/>
  <path d="M10 23.5h6v7h-6l-1.5-1.5v-4z M10 33.5h6v7h-6l-1.5-1.5v-4z" fill="${STEEL}" stroke="${INK}" stroke-width="1"/>
  <!-- left arm (top): the laser sword's emitter -->
  <g transform="translate(${la} 0)">
    <path d="M27 7.5h17l3 2v3l-3 2H27z" fill="${STEEL}" stroke="${INK}" stroke-width="1"/>
    <path d="M44 8.5h6l2 1.5v2l-2 1.5h-6z" fill="#1f2937" stroke="${INK}" stroke-width=".8"/>
    <rect x="50" y="10" width="3.5" height="2" fill="${GLOW}"/><rect x="53" y="10.5" width="4" height="1" fill="#e0fbff" opacity=".8"/>
    <path d="M29 9h13" stroke="${STEEL_LIGHT}" stroke-width=".8"/>
  </g>
  <!-- right arm (bottom): the minigun -->
  <g transform="translate(${ra} 0)">
    <path d="M26 49.5h16l3 2v3l-3 2H26z" fill="${STEEL}" stroke="${INK}" stroke-width="1"/>
    <rect x="44" y="49.5" width="7" height="7" rx="1" fill="#2b3038" stroke="${INK}" stroke-width=".8"/>
    <path d="M51 50.5h9M51 53h10M51 55.5h9" stroke="${INK}" stroke-width="1.6"/>
    <path d="M51 50.5h9M51 53h10M51 55.5h9" stroke="#8b939c" stroke-width=".7"/>
    <rect x="55" y="49.3" width="1.6" height="7.4" fill="#4b5563" stroke="${INK}" stroke-width=".5"/>
  </g>
  <!-- shoulders: big angled plates over the arm roots -->
  <path d="M21 15l3-7h14l7 5v3l-3 3H23z" fill="${plate}" stroke="${INK}" stroke-width="1.1"/>
  <path d="M21 49l3 7h14l7-5v-3l-3-3H23z" fill="${plate}" stroke="${INK}" stroke-width="1.1"/>
  <path d="M24 9.5h15" stroke="${p.light}" stroke-width="1" opacity=".8"/>
  <path d="M38 52l3-3M35 53l3-3" stroke="${p.accent}" stroke-width="1.3"/>
  <!-- core: chamfered torso plates -->
  <path d="M19 24l5-5h14l5 4v18l-5 4H24l-5-5z" fill="${fill}" stroke="${INK}" stroke-width="1.2"/>
  <path d="M24 20.5h13.5l4 3.2" stroke="${p.light}" stroke-width="1.1" fill="none" opacity=".85"/>
  <path d="M24 27h14M24 37h14M31 22v20" stroke="${p.dark}" stroke-width=".8" opacity=".8"/>
  <path d="M20.5 30h2.5v4h-2.5z" fill="${p.accent}"/>
  <!-- the triple rocket pod on the left shoulder -->
  <path d="M23 10.5h11l2 2v7l-2 2H23l-1.5-1.5v-8z" fill="#2b3038" stroke="${INK}" stroke-width="1"/>
  <path d="M24 12h9" stroke="#6b7280" stroke-width=".8"/>
  ${[13.4, 16, 18.6].map((y) => `<rect x="32" y="${y - 1}" width="4" height="2" rx=".6" fill="#ea580c" stroke="${INK}" stroke-width=".5"/>`).join("")}
  <!-- head: a low wedge with a single visor slit -->
  <path d="M40 26.5h6l6 3v5l-6 3h-6l-2-2v-7z" fill="${plate}" stroke="${INK}" stroke-width="1.1"/>
  <path d="M46.5 30.2h4.5v3.6h-4.5z" fill="#0b1220"/>
  <path d="M47 31.2h3.6v1.6H47z" fill="${GLOW}"/>
  <path d="M41 27.5h5" stroke="${p.light}" stroke-width=".8"/>
  <path d="M38 22.5l3 2M38 41.5l3-2" stroke="${INK}" stroke-width="1"/>
</svg>`;
}

function loadSVG(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  });
}

export async function mechSheets({ scale = 1 } = {}) {
  const out = {};
  for (const [name, p] of Object.entries(PAINTS)) {
    const canvas = document.createElement("canvas");
    canvas.width = 256 * scale;
    canvas.height = 64 * scale;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = scale === 1;
    const frames = [0, 1, -1];
    for (let i = 0; i < frames.length; i += 1) {
      const img = await loadSVG(frameSVG(p, frames[i], `${name}${i}`));
      if (scale === 1) ctx.drawImage(img, i * 64, 0, 64, 64);
      else {
        // A preview: the 64 px frame blown up with hard pixels.
        const small = document.createElement("canvas");
        small.width = 64; small.height = 64;
        small.getContext("2d").drawImage(img, 0, 0, 64, 64);
        ctx.drawImage(small, i * 64 * scale, 0, 64 * scale, 64 * scale);
      }
    }
    out[name] = canvas.toDataURL("image/png").split(",")[1];
  }
  return out;
}
