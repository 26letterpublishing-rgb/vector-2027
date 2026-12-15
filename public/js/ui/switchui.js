// Switches on the GM's screens (Jason, 2026-12-14; approved preview: switches-preview.html):
// one-line "☐ When done, turn [on] ___" options, the name suggestions, and the toggle line under the script.
// Rules: engine/switches.js.
import { escapeHtml } from "./history.js";
import { switchNames } from "../engine/switches.js";

export const SWITCH_LIST_ID = "vector-switch-names";

// The names already in use, so typing one suggests it (fewer typos). One per screen.
export function switchDatalist(story, net) {
  return `<datalist id="${SWITCH_LIST_ID}">${switchNames(story, net).map((n) => `<option value="${escapeHtml(n)}">`).join("")}</datalist>`;
}

// attrs: the data attributes for the checkbox, the on/off select (optional) and the name box.
export function switchLine({ label, on, name, to = null, check, toAttr = "", nameAttr }) {
  const pick = to == null ? "" : ` <select ${toAttr} aria-label="On or off" ${on ? "" : "disabled"}><option value="on" ${to !== "off" ? "selected" : ""}>on</option><option value="off" ${to === "off" ? "selected" : ""}>off</option></select>`;
  return `<div class="sw-opt"><label><input type="checkbox" ${check} ${on ? "checked" : ""}> ${label}</label>${pick} <input type="text" ${nameAttr} list="${SWITCH_LIST_ID}" maxlength="40" value="${escapeHtml(name || "")}" placeholder="SWITCH NAME" aria-label="Switch name" ${on ? "" : "disabled"}></div>`;
}
// The checkbox turns its line's boxes on and off (without a redraw).
export function bindSwitchLines(root) {
  root.querySelectorAll(".sw-opt").forEach((line) => {
    const box = line.querySelector("input[type=checkbox]");
    box?.addEventListener("change", () => {
      line.querySelectorAll("select, input[type=text]").forEach((el) => { el.disabled = !box.checked; });
      if (box.checked) line.querySelector("input[type=text]")?.focus();
    });
  });
}

// "Switches: (o) VAN SPOTTED (o) MECH SENT" under the script. Hidden until a switch exists. Click one to flip it.
export function switchBarHTML(story, net) {
  const names = switchNames(story, net);
  if (!names.length) return "";
  return `<div class="sw-bar">Switches: ${names.map((n) => {
    const on = Boolean(story.switches?.[n]?.on);
    return `<button type="button" role="switch" aria-checked="${on}" class="sw-pill ${on ? "on" : ""}" data-sw-flip="${escapeHtml(n)}" title="Click to turn it ${on ? "off" : "on"}"><span class="sw-knob" aria-hidden="true"></span>${escapeHtml(n)}</button>`;
  }).join("")}</div>`;
}

// "VAN SPOTTED is off. FOLLOW THE VAN waits for that switch. Use it anyway?" A warning, so Cancel is the green,
// focused button (Jason, 2026-12-14).
export function switchOffPopup(name, keyword, onGo) {
  const layer = document.createElement("div");
  layer.className = "modal-layer kwf-layer";
  layer.innerHTML = `<div class="kwf-card pop-in" role="dialog" aria-modal="true" aria-labelledby="sw-off-title">
    <h2 id="sw-off-title">${escapeHtml(name)} is off</h2>
    <p>${escapeHtml(keyword)} waits for that switch. Use it anyway?</p>
    <div class="roster-actions"><button type="button" class="menu-btn primary" data-sw-x>Cancel</button><button type="button" class="menu-btn" data-sw-go>Use it anyway</button></div></div>`;
  const close = () => { layer.remove(); removeEventListener("keydown", onKey, true); };
  const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  addEventListener("keydown", onKey, true);
  document.body.append(layer);
  layer.querySelector("[data-sw-x]").onclick = close;
  layer.querySelector("[data-sw-go]").onclick = () => { close(); onGo(); };
  layer.querySelector("[data-sw-x]").focus();
}
