// Roll prompt popup in the style of the Codex Vector prototype's roll dialog:
// kicker, title, target line, a green-edged summary of what will be rolled,
// an optional Exertion checkbox, and Cancel / Roll for Me buttons.
import { escapeHtml } from "./history.js";

let current = null;

export function isPromptOpen(kind = null) {
  return Boolean(current && (!kind || current.kind === kind));
}

export function closePrompt() {
  current?.node.remove();
  current = null;
}

// config: { kind, kicker, title, target, lines: [[label, value]], note,
//           option: { label, sub, checked } | null,
//           targets: [{ id, label }] | null, selectedTarget,
//           confirmLabel, cancelLabel | null, onConfirm({ option, targetId }), onCancel() }
export function openPrompt(config) {
  closePrompt();
  const node = document.createElement("section");
  node.className = `vector-modal${config.urgent ? " urgent" : ""}`;
  node.setAttribute("role", "dialog");
  node.setAttribute("aria-modal", "true");
  const lines = (config.lines || []).map(([label, value]) => `<div class="line"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`).join("");
  const targetSelect = config.targets && config.targets.length > 1
    ? `<label class="vector-roll-option">Target<select data-target>${config.targets.map((t) => `<option value="${escapeHtml(t.id)}" ${t.id === config.selectedTarget ? "selected" : ""}>${escapeHtml(t.label)}</option>`).join("")}</select></label>` : "";
  // Exertion picker copied from Spaceship Architect's roll window
  // ("Exertion Boost" block + selectable exertion meter).
  const option = config.exertion
    ? `<div class="skill-exertion-block">
        <div class="skill-control-heading">
          <div><span>Exertion Boost</span><small>Each point adds 1D12 to this roll</small></div>
          <strong data-exertion-readout>None selected</strong>
        </div>
        <div class="exertion-meter selectable" data-exertion-meter aria-label="Select Exertion to spend"></div>
      </div>` : "";
  node.innerHTML = `
    <form class="vector-modal-panel">
      <header class="vector-roll-head">
        <div><p class="eyebrow">${config.kickerHTML ?? escapeHtml(config.kicker)}</p><h2>${escapeHtml(config.title)}</h2>
          ${config.target ? `<p class="vector-modal-target">${escapeHtml(config.target)}</p>` : ""}</div>
      </header>
      <div class="vector-roll-summary">${lines}${config.note ? `<div class="note">${escapeHtml(config.note)}</div>` : ""}</div>
      ${targetSelect}${option}
      <div class="vector-roll-actions">
        ${config.cancelLabel ? `<button class="secondary" type="button" data-cancel>${escapeHtml(config.cancelLabel)}</button>` : ""}
        <button class="complete" type="submit">${escapeHtml(config.confirmLabel || "Roll for Me")}</button>
      </div>
    </form>`;
  // Stage Exertion by tapping capsules (tap the same one again to unstage).
  let staged = 0;
  const meter = node.querySelector("[data-exertion-meter]");
  const renderMeter = () => {
    if (!meter) return;
    meter.innerHTML = exertionMeterMarkup(config.exertion.current, config.exertion.max, staged);
    node.querySelector("[data-exertion-readout]").textContent = staged ? `Stage ${staged}: +${staged}D12` : "None selected";
  };
  meter?.addEventListener("click", (event) => {
    const unit = event.target.closest("[data-exertion-spend]");
    if (!unit) return;
    const spend = Number(unit.dataset.exertionSpend);
    staged = staged === spend ? 0 : spend;
    renderMeter();
  });
  renderMeter();

  const form = node.querySelector("form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = {
      option: staged,
      targetId: node.querySelector("[data-target]")?.value || config.selectedTarget || null,
    };
    closePrompt();
    config.onConfirm?.(result);
  });
  node.querySelector("[data-cancel]")?.addEventListener("click", () => { closePrompt(); config.onCancel?.(); });
  node.addEventListener("click", (event) => {
    if (event.target === node && config.cancelLabel) { closePrompt(); config.onCancel?.(); }
  });
  document.body.append(node);
  current = { node, kind: config.kind, key: config.key };
  node.querySelector("button.complete")?.focus({ preventScroll: true });
  return current;
}

// Spaceship Architect character.js exertionMeterMarkup(), selectable form:
// filled capsules are buttons; tapping one stages that many points (counting
// from the right), shown in gold.
function exertionMeterMarkup(current, maximum, selected = 0) {
  const slots = Math.max(5, maximum);
  return Array.from({ length: slots }, (_, index) => {
    const capacity = index < maximum;
    const filled = capacity && index < current;
    const spend = filled ? current - index : 0;
    const chosen = selected > 0 && index >= current - selected && index < current;
    const attrs = filled ? `type="button" data-exertion-spend="${spend}" aria-label="${chosen ? "Cancel" : "Stage"} ${spend} Exertion"` : `type="button" disabled`;
    return `<button class="exertion-unit ${capacity ? "has-capacity" : "inactive"} ${filled ? "filled available" : ""} ${chosen ? "selected" : ""}" ${attrs}><span class="exertion-charge"></span><span class="exertion-capacity"></span></button>`;
  }).join("");
}

export function promptKey() {
  return current?.key ?? null;
}
