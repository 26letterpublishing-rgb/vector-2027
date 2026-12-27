// The Network's logo, small (Jason, 2026-12-26): the eye in the top right corner of the Network section and its
// full-screen cards. Its iris and pupil now and then turn from a diamond and a square into circles and back
// (still with reduced motion). The logo's files: "03 Other Resources/Network Logo (2026-12-26)".
const LOOP = 9; // seconds; it keeps its own shape most of the time

const morph = (name, a, b) => `<animate attributeName="${name}" dur="${LOOP}s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.62;.68;.84;.9;1" keySplines="0 0 1 1;.45 0 .55 1;0 0 1 1;.45 0 .55 1;0 0 1 1" values="${a};${a};${b};${b};${a};${a}"/>`;
const part = (w, w2, rx, fill, still, turn = "") => {
  const at = 100 - w / 2, at2 = 100 - w2 / 2;
  return `<rect x="${at}" y="${at}" width="${w}" height="${w}" rx="${rx}" fill="${fill}"${turn}>${still ? "" : morph("x", at, at2) + morph("y", at, at2) + morph("width", w, w2) + morph("height", w, w2) + morph("rx", rx, w2 / 2)}</rect>`;
};
const stillMotion = () => typeof document !== "undefined" && (document.body?.classList.contains("reduced") || Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches));

// failed: OBJECTIVE FAILED's magenta.
export function networkEye({ failed = false, still = stillMotion() } = {}) {
  const [white, iris] = failed ? ["#ffd0ea", "#c42a7d"] : ["#b6ffcf", "#22a765"];
  return `<svg class="net-eye" viewBox="8 40 184 120" width="30" height="20" aria-hidden="true" style="display:block;width:30px;height:20px"><path d="M18 100Q100 14 182 100Q100 186 18 100Z" fill="${white}" stroke="${white}" stroke-width="12" stroke-linejoin="round"/>${part(62, 74, 11, iris, still, ' transform="rotate(45 100 100)"')}${part(28, 32, 6, "#04120b", still)}</svg>`;
}
