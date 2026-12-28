// The GM's Settings tab as sections that fold (Jason, 2026-12-22). A small triangle left of each title; closed, only the
// title shows. This computer remembers which are closed. Most used first; closed ones move to the bottom, but only once
// the GM has left Settings (`settingsOrder` runs on opening the tab, never while it's open).
export const SETTINGS_ORDER = ["campaign", "sheets", "load", "music", "command", "calendar", "dealers", "lore", "stream", "snapshots", "sounds", "ends"];
const KEY = "vector.gmSettingsClosed";

export function closedSections() {
  try { const list = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(list) ? list.filter((id) => SETTINGS_ORDER.includes(id)) : []; } catch { return []; }
}
export function setSectionClosed(id, closed) {
  const list = closedSections().filter((x) => x !== id);
  if (closed) list.push(id);
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage blocked */ }
}
export const settingsOrder = (closed = closedSections()) => [...SETTINGS_ORDER.filter((id) => !closed.includes(id)), ...SETTINGS_ORDER.filter((id) => closed.includes(id))];

// Turns a `<section class="tool-card"><h2>Title <span class="count">…</span></h2>…</section>` into a folding one.
export function foldable(id, html, closed) {
  const m = /^\s*<section class="tool-card"><h2>([^<]*)(<span class="count">[\s\S]*?<\/span>)?<\/h2>([\s\S]*)<\/section>\s*$/.exec(html);
  if (!m) return html;
  return `<section class="tool-card set-card ${closed ? "closed" : ""}" data-set-card="${id}"><h2><button type="button" class="set-fold" data-set-fold="${id}" aria-expanded="${!closed}"><span class="set-tri" aria-hidden="true"></span>${m[1].trim()}</button>${m[2] || ""}</h2><div class="set-body">${m[3]}</div></section>`;
}
export function foldCard(card, closed) {
  card.classList.toggle("closed", closed);
  card.querySelector(".set-fold").setAttribute("aria-expanded", String(!closed));
}
