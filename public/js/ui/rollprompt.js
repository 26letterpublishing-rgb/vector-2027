// Roll prompt popup in the style of the Codex Vector prototype's roll dialog:
// kicker, title, target line, a green-edged summary of what will be rolled,
// an optional Exertion checkbox, and Cancel / Roll for Me buttons.
import { doubleTap } from "./doubletap.js";
import { escapeHtml } from "./history.js";

let current = null;

export function isPromptOpen(kind = null) {
  return Boolean(current && (!kind || current.kind === kind));
}

export function closePrompt() {
  current?.node.remove();
  current = null;
}

// config.timingHTML: the action's stopwatch and phases, shown at the top
// (Melee / Fire Gun; Fire Gun refreshes it as Aim etc. change).
// config: { kind, kicker, title, target, lines: [[label, value]], note,
//           option: { label, sub, checked } | null,
//           targets: [{ id, label }] | null, selectedTarget,
//           confirmLabel, cancelLabel | null, onConfirm({ option, targetId }), onCancel() }
export function openPrompt(config) {
  closePrompt();
  const node = document.createElement("section");
  node.className = `vector-modal${config.urgent ? " urgent" : ""}${config.cls ? ` ${config.cls}` : ""}`;
  node.setAttribute("role", "dialog");
  node.setAttribute("aria-modal", "true");
  const lines = (config.lines || []).map(([label, value]) => `<div class="line"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`).join("");
  const targetSelect = config.targets && config.targets.length > 1
    ? `<label class="vector-roll-option">Target<select data-target>${config.targets.map((t) => `<option value="${escapeHtml(t.id)}" ${t.id === config.selectedTarget ? "selected" : ""}>${escapeHtml(t.label)}</option>`).join("")}</select></label>` : "";
  // Exertion picker copied from Spaceship Architect's roll window
  // ("Exertion Boost" block + selectable exertion meter).
  // Lost Core marks: show the crosses and explain the penalty; spending any
  // Exertion on this roll ignores it.
  // config.core = { lost, total, penalty, rollName }
  const core = config.core && config.core.penalty > 0
    ? `<div class="core-penalty-block">
        <div class="core-marks" aria-label="${config.core.total - config.core.lost} of ${config.core.total} Core marks left">${Array.from({ length: config.core.total }, (_, i) =>
          `<span class="core-x ${i >= config.core.total - config.core.lost ? "lost" : ""}">✕</span>`).join("")}</div>
        <div class="core-text"><b data-core-amount>−${config.core.penalty}</b> to this ${escapeHtml(config.core.rollName)}
          <small>You've lost ${config.core.lost} Core mark${config.core.lost === 1 ? "" : "s"} ✕. Each one is −1 on every roll you make, damage included.${config.core.resilience
            ? ` Resilience ${config.core.resilience} cancels ${Math.min(config.core.resilience, config.core.lost)} of that: −${config.core.lost} + ${Math.min(config.core.resilience, config.core.lost)} = −${config.core.penalty}.`
            : " Each level of Resilience would cancel 1 point of this."}</small></div>
        <div class="core-negate-note" data-core-note>${config.exertion?.current > 0
          ? `<b>Push through the pain:</b> spend any Exertion below and the −${config.core.penalty} is ignored on this roll (each point still adds 1D12).`
          : "No Exertion left to push through the pain."}</div>
      </div>` : "";
  const option = config.exertion
    ? `<div class="skill-exertion-block">
        <div class="skill-control-heading">
          <div><span>${escapeHtml(config.exertion.title || "Exertion Boost")}</span><small>${escapeHtml(config.exertion.sub || "Each point adds 1D12 to this roll")}</small></div>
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
      ${config.forecast ? `<div data-forecast></div>` : ""}
      ${config.timingHTML != null ? `<div class="sw-row prompt-timing" data-prompt-timing>${config.timingHTML}</div>` : ""}
      ${lines || config.note ? `<div class="vector-roll-summary">${lines}${config.note ? `<div class="note">${escapeHtml(config.note)}</div>` : ""}</div>` : ""}
      ${targetSelect}${config.extraHTML || ""}${core}${option}
      <div class="vector-roll-actions">
        ${config.cancelLabel ? `<button class="secondary" type="button" data-cancel>${escapeHtml(config.cancelLabel)}</button>` : ""}
        ${config.onPhysical ? `<button class="secondary" type="button" data-physical>Roll Manually</button>` : ""}
        <button class="complete" type="submit">${escapeHtml(config.confirmLabel || "Roll for Me")}</button>
      </div>
    </form>`;
  // Stage Exertion by tapping capsules (tap the same one again to unstage).
  // Spending any Exertion also ignores the Core penalty (Jason, 2026-11-28),
  // so the penalty box shows ±0 as soon as a point is picked.
  let staged = 0;
  const negate = false; // the engine works it out from the spend
  const meter = node.querySelector("[data-exertion-meter]");
  const renderMeter = () => {
    if (!meter) return;
    meter.innerHTML = exertionMeterMarkup(config.exertion.current, config.exertion.max, staged, 0);
    const block = node.querySelector(".core-penalty-block");
    const pushing = Boolean(block && staged > 0);
    const parts = [];
    if (staged) parts.push(config.exertion.readout ? config.exertion.readout(staged) : `+${staged}D12`);
    if (pushing) parts.push("penalty ignored");
    node.querySelector("[data-exertion-readout]").textContent = parts.length ? parts.join(" · ") : "None selected";
    if (block) {
      block.classList.toggle("negated", pushing);
      node.querySelector("[data-core-amount]").textContent = pushing ? "±0" : `−${config.core.penalty}`;
    }
  };
  // The INT 18 and INT 20 Insights (ui/forecast.js): config.forecast({ exertion, targetId }) → HTML, "" for nothing. Kept up to date with
  // every choice in the window, and with the clock (it runs on, slowly, once a Command Window has expired).
  const showForecast = () => {
    const box = node.querySelector("[data-forecast]");
    if (!box) return;
    const html = config.forecast({ exertion: staged, targetId: node.querySelector("[data-target]")?.value || config.selectedTarget || null }) || "";
    if (box.shown !== html) { box.shown = html; box.innerHTML = html; }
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
      negateCore: negate,
      targetId: node.querySelector("[data-target]")?.value || config.selectedTarget || null,
      extra: config.readExtra?.(node) ?? null,
    };
    closePrompt();
    config.onConfirm?.(result);
  });
  node.querySelector("[data-cancel]")?.addEventListener("click", () => { closePrompt(); config.onCancel?.(); });
  // config.extraHTML may hold a [data-prompt-extra] button (e.g. Coin Flip): it closes the prompt and calls onExtra.
  node.querySelector("[data-prompt-extra]")?.addEventListener("click", () => { closePrompt(); config.onExtra?.(); });
  // Roll real dice at the table and type in each face (like Codex's
  // "Enter Physical Dice"). Exertion chosen above still applies.
  node.querySelector("[data-physical]")?.addEventListener("click", () => {
    const result = { option: staged, negateCore: negate, targetId: node.querySelector("[data-target]")?.value || config.selectedTarget || null, extra: config.readExtra?.(node) ?? null };
    closePrompt();
    config.onPhysical(result);
  });
  node.addEventListener("click", (event) => {
    if (event.target === node && config.cancelLabel) { closePrompt(); config.onCancel?.(); }
  });
  document.body.append(node);
  current = { node, kind: config.kind, key: config.key };
  // Extra controls (e.g. Fire Gun's Aim and hands) wire themselves up here.
  config.onMount?.(node);
  if (config.forecast) {
    showForecast();
    for (const type of ["click", "change", "input"]) node.addEventListener(type, () => setTimeout(() => { if (node.isConnected) showForecast(); }));
    const timer = setInterval(() => (node.isConnected ? showForecast() : clearInterval(timer)), 400);
  }
  node.querySelector("button.complete")?.focus({ preventScroll: true });
  return current;
}

// Spaceship Architect character.js exertionMeterMarkup(), selectable form:
// filled capsules are buttons; tapping one stages that many points (counting
// from the right), shown in gold.
// reserved: points already committed elsewhere (1 when "Push through the
// pain" is on). The rightmost filled capsule shows it; the Boost uses the rest.
function exertionMeterMarkup(current, maximum, selected = 0, reserved = 0) {
  const slots = Math.max(5, maximum);
  const usable = current - reserved;
  return Array.from({ length: slots }, (_, index) => {
    const capacity = index < maximum;
    const filled = capacity && index < current;
    const isReserved = filled && index >= usable;
    const spendable = filled && !isReserved;
    const spend = spendable ? usable - index : 0;
    const chosen = selected > 0 && index >= usable - selected && index < usable;
    const attrs = spendable ? `type="button" data-exertion-spend="${spend}" aria-label="${chosen ? "Cancel" : "Stage"} ${spend} Exertion"` : `type="button" disabled`;
    return `<button class="exertion-unit ${capacity ? "has-capacity" : "inactive"} ${filled ? "filled" : ""} ${spendable ? "available" : ""} ${chosen ? "selected" : ""} ${isReserved ? "reserved" : ""}" ${attrs} ${isReserved ? 'title="Ignoring the Core penalty"' : ""}><span class="exertion-charge"></span><span class="exertion-capacity"></span></button>`;
  }).join("");
}

export function promptKey() {
  return current?.key ?? null;
}

// Physical dice entry: one box per die ("Die 1 · d4"), a live total, then
// "Confirm Result". "Roll for Me Instead" falls back to the 3D dice. With
// Reverence (players only, once awarded) "Spend 2 Reverence to Reroll"
// clears the boxes for a fresh physical roll.
// config: { title, subtitle, sides: [4, 4, 12], colors?: [css], preview(values) -> total|null,
//           describe(values) -> text, reverence?: number|null, cost?: () => number (Practice Roll),
//           onReroll(), onSubmit(values), onAuto() }
const costOf = (config) => (typeof config.cost === "function" ? config.cost() : 2);
const rerollLabel = (have, cost) => (have >= cost ? `Spend ${cost} Reverence to Reroll${cost < 2 ? " (Practice Roll)" : ""}` : `${cost} Reverence Required`);
// One box: the player rolled real dice and did all the math themselves
// (keep two, add the Skill, explosions...). config: { key, title, subtitle,
// reverence, cost, onReroll, onSubmit(total), onAuto }.
// The "how to roll" box: dice, rules, modifiers and their sum.
const signedNum = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0");
function guideHTML(g) {
  return `<div class="manual-guide">
    <div class="mg-row"><span>Roll</span><b>${escapeHtml(g.dice)}</b></div>
    ${g.rules.length ? `<ul class="mg-rules">${g.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>` : ""}
    ${g.damage ? "" : `<div class="mg-row"><span>Modifiers</span><b>${g.mods.length ? g.mods.map(([l, v]) => `${escapeHtml(l)} ${signedNum(v)}`).join(" · ") : "none"}</b></div>
    <div class="mg-row mg-sum"><span>Add to your two dice</span><b>${signedNum(g.sum)}</b></div>`}
  </div>`;
}

export function openManualTotal(config) {
  closePrompt();
  const node = document.createElement("section");
  node.className = "vector-modal urgent";
  node.setAttribute("role", "dialog");
  node.setAttribute("aria-modal", "true");
  node.innerHTML = `
    <form class="vector-modal-panel" novalidate>
      <header class="vector-roll-head">
        <div><p class="eyebrow">Roll manually · game waiting</p><h2>${escapeHtml(config.title)}</h2>
          ${config.guide ? "" : `<p class="vector-modal-target">${escapeHtml(config.subtitle || "")}</p>`}</div>
      </header>
      ${config.guide ? guideHTML(config.guide) : ""}
      <label class="physical-die manual-total"><span>Your result</span>
        <input type="number" inputmode="numeric" min="0" max="9999" step="1" data-total-input aria-label="Your final result"></label>
      ${(config.extras || []).map((e) => `<label class="physical-die manual-extra"><span>${escapeHtml(e.label)}</span>
        <input type="number" inputmode="numeric" min="0" max="${e.max}" step="1" value="0" data-extra="${escapeHtml(e.key)}" aria-label="${escapeHtml(e.label)}"></label>`).join("")}
      <div class="vector-roll-summary"><div class="note" data-describe>${escapeHtml(config.note || "Roll your real dice, do all the math yourself, then type your final result.")}</div></div>
      <div class="vector-roll-actions">
        ${config.reverence != null ? `<button class="secondary reroll" type="button" data-reroll ${config.reverence >= costOf(config) ? "" : "disabled"}>${rerollLabel(config.reverence, costOf(config))}</button>` : ""}
        <button class="secondary" type="button" data-auto>Roll for Me Instead</button>
        <button class="complete" type="submit" disabled>Confirm Result</button>
      </div>
    </form>`;
  const input = node.querySelector("[data-total-input]");
  const submit = node.querySelector("button.complete");
  const read = () => { const v = Number(input.value); return input.value !== "" && Number.isInteger(v) && v >= 0 && v <= 9999 ? v : null; };
  input.addEventListener("input", () => { input.classList.toggle("bad", input.value !== "" && read() == null); submit.disabled = read() == null; });
  node.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    const v = read();
    if (v == null) return;
    const extras = Object.fromEntries([...node.querySelectorAll("[data-extra]")].map((el) => [el.dataset.extra, Math.max(0, Math.floor(Number(el.value) || 0))]));
    closePrompt();
    config.onSubmit(v, extras);
  });
  node.querySelector("[data-auto]").addEventListener("click", () => { closePrompt(); config.onAuto(); });
  let reverence = config.reverence;
  const rerollButton = node.querySelector("[data-reroll]");
  rerollButton?.addEventListener("click", () => {
    const cost = costOf(config);
    if (reverence < cost || doubleTap("reroll", { ms: 1000 })) return; // (a double tap paid twice for one reroll)
    reverence -= cost;
    config.onReroll?.();
    input.value = "";
    node.querySelectorAll("[data-extra]").forEach((el) => { el.value = "0"; });
    submit.disabled = true;
    node.querySelector("[data-describe]").textContent = `${cost} Reverence spent. Roll your dice again and type the new result. (${reverence} left)`;
    if (reverence < costOf(config)) rerollButton.remove();
    else rerollButton.textContent = rerollLabel(reverence, costOf(config));
    input.focus();
  });
  document.body.append(node);
  current = { node, kind: "physical", key: config.key };
  input.focus({ preventScroll: true });
  return current;
}

export function openPhysicalDice(config) {
  closePrompt();
  const node = document.createElement("section");
  node.className = "vector-modal urgent";
  node.setAttribute("role", "dialog");
  node.setAttribute("aria-modal", "true");
  const fields = config.sides.map((sides, i) => `
    <label class="physical-die" style="${config.colors?.[i] ? `--die:${config.colors[i]}` : ""}">
      <span>Die ${i + 1} · d${sides}</span>
      <input type="number" inputmode="numeric" min="1" max="${sides}" step="1" data-die="${i}" aria-label="Die ${i + 1}, d${sides}, 1 to ${sides}">
    </label>`).join("");
  node.innerHTML = `
    <form class="vector-modal-panel" novalidate>
      <header class="vector-roll-head">
        <div><p class="eyebrow">Physical dice · game waiting</p><h2>${escapeHtml(config.title)}</h2>
          <p class="vector-modal-target">${escapeHtml(config.subtitle || "")}</p></div>
      </header>
      <div class="physical-dice">${fields}</div>
      <div class="vector-roll-summary"><div class="line"><span>Result</span><b data-total>enter every die</b></div><div class="note" data-describe>Roll your real dice, then type what each one shows.</div></div>
      <div class="vector-roll-actions">
        ${config.reverence != null ? `<button class="secondary reroll" type="button" data-reroll ${config.reverence >= costOf(config) ? "" : "disabled"}>${rerollLabel(config.reverence, costOf(config))}</button>` : ""}
        <button class="secondary" type="button" data-auto>Roll for Me Instead</button>
        <button class="complete" type="submit" disabled>Confirm Result</button>
      </div>
    </form>`;
  const inputs = [...node.querySelectorAll("[data-die]")];
  const submit = node.querySelector("button.complete");
  const read = () => inputs.map((input, i) => {
    const v = Number(input.value);
    return input.value !== "" && Number.isInteger(v) && v >= 1 && v <= config.sides[i] ? v : null;
  });
  const update = () => {
    const values = read();
    inputs.forEach((input, i) => input.classList.toggle("bad", input.value !== "" && values[i] == null));
    const ready = values.every((v) => v != null);
    submit.disabled = !ready;
    node.querySelector("[data-total]").textContent = ready ? String(config.preview(values) ?? "") : "enter every die";
    node.querySelector("[data-describe]").textContent = ready && config.describe ? config.describe(values) : "Roll your real dice, then type what each one shows.";
  };
  inputs.forEach((input, i) => {
    input.addEventListener("input", () => {
      update();
      // Jump to the next box once a valid single-digit face is typed.
      const v = Number(input.value);
      if (Number.isInteger(v) && v >= 1 && v <= config.sides[i] && String(config.sides[i]).length === 1) inputs[i + 1]?.focus();
    });
  });
  node.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    const values = read();
    if (!values.every((v) => v != null)) return;
    closePrompt();
    config.onSubmit(values);
  });
  node.querySelector("[data-auto]").addEventListener("click", () => { closePrompt(); config.onAuto(); });
  // Reverence reroll: pay 2 (1 with Practice Roll), clear the boxes, roll the real dice again.
  let reverence = config.reverence;
  const rerollButton = node.querySelector("[data-reroll]");
  rerollButton?.addEventListener("click", () => {
    const cost = costOf(config);
    if (reverence < cost || doubleTap("reroll", { ms: 1000 })) return; // (a double tap paid twice for one reroll)
    reverence -= cost;
    config.onReroll?.();
    inputs.forEach((input) => { input.value = ""; });
    update();
    node.querySelector("[data-describe]").textContent = `${cost} Reverence spent. Roll all your dice again and enter the new faces. (${reverence} left)`;
    if (reverence < costOf(config)) rerollButton.remove(); // can't afford another: no reroll offered
    else rerollButton.textContent = rerollLabel(reverence, costOf(config));
    inputs[0]?.focus();
  });
  document.body.append(node);
  current = { node, kind: "physical", key: config.key };
  inputs[0]?.focus({ preventScroll: true });
  return current;
}
