// The Magic 8 Ball on the Abilities tab (Jason, 2026-12-24): tap it to shake it, once per session.
import { escapeHtml } from "./history.js";
import { logoSVG } from "./logoball.js";
// 15 Minutes of Fame (the 15 Ball): the same kind of card.
export const fameCardHTML = (c, info, milestone) => `<button type="button" class="ability-row ability-card ability-machine" data-fame style="--ab:#ffd24a" ${c.fameUsed ? "disabled" : ""}><b>${escapeHtml(info.name)} · ${c.fameUsed ? "used this session" : "tap to start"}</b><small>${escapeHtml(info.text)}</small><small class="ability-meta">Milestone ${milestone}</small></button>`;
// The Golden Token: one time only.
export const tokenState = (c) => (c.goldenToken === "ready" ? "ready for your next Milestone" : c.goldenToken ? "used" : "tap to use");
export const tokenCardHTML = (c, info, milestone) => `<button type="button" class="ability-row ability-card ability-machine" data-token style="--ab:#ffc93c" ${c.goldenToken ? "disabled" : ""}><b>${escapeHtml(info.name)} · ${tokenState(c)}</b><small>${escapeHtml(info.text)}</small><small class="ability-meta">Milestone ${milestone}</small></button>`;
// 26letterpublishing: tap the logo; it vanishes. Not during a fight.
export const logoCardHTML = (c, info, milestone, fighting) => `<div class="ability-row ability-card logo-card" style="--ab:#fff"><b>${escapeHtml(info.name)}</b><small>${escapeHtml(info.text)}</small><button type="button" class="logo-btn" data-logo aria-label="Use the 26letterpublishing logo" ${fighting ? "disabled" : ""}>${logoSVG()}</button>${fighting ? "<small>Not during a fight.</small>" : ""}<small class="ability-meta">Milestone ${milestone}</small></div>`;
export function eightCardHTML(c, info, milestone) {
  return `<button type="button" class="ability-row ability-card ability-machine eight-card" data-eight style="--ab:#e8ecff" ${c.eightUsed ? "disabled" : ""}><span><b>${escapeHtml(info.name)} · ${c.eightUsed ? "used this session" : "tap to shake"}</b><small>${escapeHtml(info.text)}</small><small class="ability-meta">Milestone ${milestone} · ${info.pool}</small></span><i class="eight-ball" aria-hidden="true"></i></button>`;
}
