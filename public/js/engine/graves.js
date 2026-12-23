// The party's dead (Jason, 2026-12-23): the graveyard on a dead character's phone shows their stone and the stones of
// "other dead PCs". A dead character is deleted when the player makes a new one, so the GM's computer keeps a short
// record per room: { name, born, died, created }. Dates are in-game ISO dates ("2081-01-01"); born may be null.
import { gameDate, clockMs, cleanStartDate, MONTHS } from "./playclock.js";

export const GRAVES_MAX = 40;
export const gravesKey = (code) => `vector.graves.${code}`;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const iso = (d) => d.toISOString().slice(0, 10);
const day = (v) => (typeof v === "string" && ISO.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);

export function cleanGraves(list) {
  return (Array.isArray(list) ? list : []).filter((g) => g && typeof g === "object" && String(g.name || "").trim()).slice(-GRAVES_MAX)
    .map((g) => ({ name: String(g.name).trim().slice(0, 40), born: day(g.born), died: day(g.died), created: g.created ? String(g.created).slice(0, 40) : null }));
}
// The same dead character twice (loaded from a file and killed again) has one stone.
export const sameGrave = (a, b) => (a.created && b.created ? a.created === b.created : a.name === b.name && a.died === b.died);
export function addGrave(list, grave) {
  return cleanGraves([...(list || []).filter((g) => !sameGrave(g, grave)), grave]);
}

// The in-game day a character died, written down once.
export function markDeath(c, clock, now = Date.now()) {
  if (!c) return;
  if (!c.deceased) { delete c.diedOn; return; } // Reset Combat undid it
  if (!day(c.diedOn)) c.diedOn = iso(gameDate(clock?.startDate, clockMs(clock, now)));
}
// Characters keep a birthday (no year) and the age they had when the campaign began.
export function bornOn(c, startDate) {
  const age = /^\s*(\d{1,4})\b/.exec(String(c?.profile?.age ?? "")), b = c?.birthday;
  if (!age || !b?.month || !b?.day) return null;
  const s = new Date(`${cleanStartDate(startDate)}T00:00:00Z`);
  const later = b.month > s.getUTCMonth() + 1 || (b.month === s.getUTCMonth() + 1 && b.day > s.getUTCDate());
  const year = s.getUTCFullYear() - Number(age[1]) - (later ? 1 : 0);
  return day(`${String(year).padStart(4, "0")}-${String(b.month).padStart(2, "0")}-${String(b.day).padStart(2, "0")}`);
}
export const graveOf = (c, startDate, died = c?.diedOn) => ({ name: String(c?.name || "").trim() || "Unknown", born: bornOn(c, startDate), died: day(died), created: c?.created || null });

// What the stone says under the name.
export const stoneDate = (v) => { const [y, m, d] = v.split("-").map(Number); return `${MONTHS[m - 1].slice(0, 3)} ${d}, ${y}`; };
export function stoneLines(g) {
  if (g.born && g.died) return [`${stoneDate(g.born)} –`, stoneDate(g.died)];
  return g.died ? ["Died", stoneDate(g.died)] : [];
}
