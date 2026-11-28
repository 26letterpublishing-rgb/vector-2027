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
  const option = config.option
    ? `<label class="vector-roll-option"><input type="checkbox" data-option ${config.option.checked ? "checked" : ""}/><div>${escapeHtml(config.option.label)}<small>${escapeHtml(config.option.sub || "")}</small></div></label>` : "";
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
  const form = node.querySelector("form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = {
      option: Boolean(node.querySelector("[data-option]")?.checked),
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

export function promptKey() {
  return current?.key ?? null;
}
