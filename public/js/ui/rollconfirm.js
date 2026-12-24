// "Confirm this result" step after the dice settle, with Spaceship
// Architect's Reverence reroll next to it ("Spend 2 Reverence to Reroll").
// Shown only when the player can afford a reroll (Jason, 2026-11-28);
// otherwise results go straight in. Applies to every roll, damage included.
// The GM/NPCs never get Reverence, and it stays hidden on a sheet until the
// GM awards the first point.
import { escapeHtml } from "./history.js";

export const REROLL_COST = 2;

// Shown in the dice overlay's action row (under the settled dice).
// opts: { host, total, label, reverence (number|null = hidden), onConfirm, onReroll }
export function showRollConfirm(opts) {
  const { host } = opts;
  const canSee = opts.reverence != null;
  // opts.cost: Practice Roll can make a reroll cost 1.
  const cost = opts.cost ?? REROLL_COST;
  const canPay = canSee && opts.reverence >= cost;
  host.innerHTML = `
    <div class="roll-confirm">
      <div class="roll-confirm-total"><span>${escapeHtml(opts.label || "Result")}</span><b>${escapeHtml(String(opts.total))}</b></div>
      <div class="roll-confirm-buttons">
        ${canSee ? `<button type="button" class="reroll-btn" data-reroll ${canPay ? "" : "disabled"}>${canPay ? `Spend ${cost} Reverence to Reroll${cost < REROLL_COST ? (opts.kismet ? " (Kismet)" : opts.practice === false ? "" : " (Practice Roll)") : ""}` : `${cost} Reverence Required`}<small>You have ${opts.reverence}</small></button>` : ""}
        ${opts.lucky ? `<button type="button" class="reroll-btn lucky" data-lucky>🍀 Lucky reroll<small>free, once per fight</small></button>` : ""}
        ${(opts.tricks || []).map((t) => `<button type="button" class="reroll-btn dice-trick" data-trick="${escapeHtml(t.id)}">${escapeHtml(t.label)}<small>${escapeHtml(t.sub || "")}</small></button>`).join("")}
        <button type="button" class="confirm-btn" data-confirm>Confirm Result</button>
      </div>
    </div>`;
  const done = (fn) => () => { host.innerHTML = ""; fn(); };
  host.querySelector("[data-confirm]").addEventListener("click", done(opts.onConfirm));
  host.querySelector("[data-reroll]")?.addEventListener("click", done(opts.onReroll));
  host.querySelector("[data-lucky]")?.addEventListener("click", done(opts.onLucky || (() => {})));
  // Dice tricks (engine/dicetricks.js): Weighted Dice, Probability Bend, Lucky Glitch, Inverted Outcome.
  host.querySelectorAll("[data-trick]").forEach((b) => b.addEventListener("click", done(() => opts.onTrick?.(b.dataset.trick))));
  host.querySelector("[data-confirm]").focus({ preventScroll: true });
}
