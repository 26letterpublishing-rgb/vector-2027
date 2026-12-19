// Dice tricks on screen (rules: engine/dicetricks.js). The trick buttons on the roll-confirm row (magenta: red is
// for game-wide pauses), Probability Bend's die-and-face picker, and the phone's side of Inverted Outcome on
// another player's check (the GM's computer sends "dt-offer" / "dt-note"; LobbyGuest passes them on as a
// "vector:dicetricks" event).
import { escapeHtml } from "./history.js";

export const MAGENTA = "#ff3fa4";
const STYLE = `
.roll-confirm .reroll-btn.dice-trick{border-color:${MAGENTA};background:linear-gradient(180deg,#4a1033,#22061a);color:#ffe0f0}
.roll-confirm .reroll-btn.dice-trick small{color:#f7a8d0}
.dt-pick{display:grid;gap:8px;justify-items:center;color:#ffe0f0;font:600 14px/1.3 system-ui,sans-serif}
.dt-pick-row{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
.dt-pick button{min-width:46px;padding:8px 10px;border-radius:8px;border:1px solid ${MAGENTA};background:#2a0a1d;color:#ffe0f0;font:700 15px/1 system-ui,sans-serif;cursor:pointer}
.dt-pick button.dt-back{border-color:#6b6b6b;background:#161616;color:#ddd;font-weight:500}
.dt-pick small{color:#f7a8d0;font-weight:400}`;
let styled = false;
export function styleTricks() {
  if (styled || typeof document === "undefined") return;
  const s = document.createElement("style");
  s.textContent = STYLE;
  document.head.append(s);
  styled = true;
}

// Probability Bend: pick a die, then the face it shows. Resolves { die, face }, or null (Back).
export function pickDieFace({ host, sides, results }) {
  styleTricks();
  return new Promise((resolve) => {
    const dice = () => {
      host.innerHTML = `<div class="dt-pick"><div>Probability Bend: pick a die</div>
        <div class="dt-pick-row">${sides.map((s, i) => `<button type="button" data-die="${i}">d${s}<small> · ${results[i]}</small></button>`).join("")}</div>
        <div class="dt-pick-row"><button type="button" class="dt-back" data-back>Back</button></div></div>`;
      host.querySelectorAll("[data-die]").forEach((b) => b.addEventListener("click", () => faces(Number(b.dataset.die))));
      host.querySelector("[data-back]").addEventListener("click", () => { host.innerHTML = ""; resolve(null); });
    };
    const faces = (i) => {
      host.innerHTML = `<div class="dt-pick"><div>The d${sides[i]} shows ${results[i]}. Set it to:</div>
        <div class="dt-pick-row">${Array.from({ length: sides[i] }, (_, k) => `<button type="button" data-face="${k + 1}">${k + 1}</button>`).join("")}</div>
        <div class="dt-pick-row"><button type="button" class="dt-back" data-back>Back</button></div></div>`;
      host.querySelectorAll("[data-face]").forEach((b) => b.addEventListener("click", () => { host.innerHTML = ""; resolve({ die: i, face: Number(b.dataset.face) }); }));
      host.querySelector("[data-back]").addEventListener("click", dice);
    };
    if (sides.length === 1) faces(0); else dice();
  });
}

// The player's phone: Inverted Outcome offers on other players' critical checks, and notes about them.
// ui: { confirmBox, showNotice, invertCheck(checkId) }. The last call wins (one listener per page).
let phoneUi = null;
export function listenForTrickOffers(ui) {
  const first = !phoneUi;
  phoneUi = ui;
  if (!first || typeof addEventListener !== "function") return;
  addEventListener("vector:dicetricks", (e) => {
    const msg = e.detail || {};
    if (!phoneUi) return;
    if (msg.type === "dt-note") { phoneUi.showNotice(msg.title || "Inverted Outcome", msg.text || "", MAGENTA); return; }
    if (msg.type !== "dt-offer") return;
    const was = msg.critical === "success" ? "Critical Success" : "Critical Failure";
    const now = msg.critical === "success" ? "Critical Failure" : "Critical Success";
    phoneUi.confirmBox({
      kicker: "Inverted Outcome", color: MAGENTA,
      title: `${msg.name || "Someone"}: ${was}`,
      text: `${msg.title} ${msg.total}${msg.dc ? ` (needed ${msg.dc})` : ""}. Spend 1 Reverence to make it a ${now}? Once a session.`,
      yes: "Spend 1 Reverence", no: "Not now",
      onYes: () => phoneUi.invertCheck?.(msg.checkId),
    });
  });
}
