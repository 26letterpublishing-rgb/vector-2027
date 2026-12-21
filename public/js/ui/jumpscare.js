// Ghost Eyes hallucination: the jumpscare (Jason, 2026-12-08). "The hallucination will turn the screen pure black. When
// the player taps the screen the jumpscare image will show for .35 seconds and then go back to the standard Vector app
// screen they were on. No sound effects. No transitions. Just black>image>vector". The picture is Jason's
// (03 Other Resources/Image Assets/jumpscare image), made smaller for phones. Nothing real changes.
// Jason picked 0.2 s over 0.35 s on the preview ("0.2 s, add it").
import { leaving } from "./ghostslot.js";
export const JUMPSCARE_RULES = { showMs: 200 };
const SRC = "assets/hallucinations/jumpscare.jpg";

let showing = false;
export const jumpscareShowing = () => showing;

// The picture, loaded and decoded before the screen goes black, so it appears the instant the player taps.
let ready = null;
function loadPicture() {
  ready ||= new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => resolve(img));
    img.onerror = () => { ready = null; reject(new Error("jumpscare picture missing")); };
    img.src = SRC;
  });
  return ready;
}

const cover = (el) => Object.assign(el.style, {
  position: "fixed", inset: "0", zIndex: "2400", background: "#000", margin: "0", padding: "0",
  touchAction: "none", userSelect: "none", webkitUserSelect: "none", cursor: "default",
});

// Black until the first tap, then the picture for 0.35 s, then gone. Resolves when it's over.
export async function showJumpscare({ signal = null } = {}) {
  if (showing) return;
  showing = true;
  const until = leaving(signal);
  let black = null;
  try {
    const picture = await until(loadPicture());
    black = document.createElement("div");
    cover(black);
    black.setAttribute("aria-hidden", "true");
    document.body.append(black);
    await until(new Promise((resolve) => {
      const tap = (e) => {
        e.preventDefault(); e.stopPropagation();
        black.removeEventListener("pointerdown", tap, true);
        const img = picture.cloneNode();
        Object.assign(img.style, { width: "100%", height: "100%", objectFit: "contain", display: "block" });
        img.draggable = false;
        black.append(img);
        setTimeout(resolve, JUMPSCARE_RULES.showMs);
      };
      black.addEventListener("pointerdown", tap, true);
      // Nothing under it reacts while it's up (clicks, a long press, the context menu).
      for (const type of ["click", "contextmenu", "touchstart"]) black.addEventListener(type, (e) => { e.preventDefault(); e.stopPropagation(); }, { capture: true, passive: false });
    }));
  } finally {
    black?.remove();
    showing = false;
  }
}
