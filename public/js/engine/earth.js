// Earth (Jason, 2026-12-25): an extremely rare Ability, 1 ball, at HTH 10, Resist Death 3, Resilience 3, Navigate 3 and a
// Vector Score of 60 or more. "You heal 1 Stability and 1 Core every second." It stops while they're down (0 Core), and
// works between fights too, on the play clock (LobbyHost earthTick).
import { CONFIG } from "./config.js";

export const EARTH = "earth";
export const EARTH_RULES = { hth: 10, skill: 3, skills: ["Resist Death", "Resilience", "Navigate"], score: 60 };
const EPS = 1e-9;
const owns = (c) => (c?.abilities || []).some((a) => (a.id || a.name) === EARTH);
const missing = (c) => c.hp.core < CONFIG.coreMarks || c.hp.stability < CONFIG.stabilityMarks;
export const earthHeals = (c) => Boolean(c?.hp) && owns(c) && !c.deceased && c.hp.core > 0 && missing(c);

// So many seconds of healing. Returns the HP healed.
export function earthHeal(c, seconds = 1) {
  if (!earthHeals(c) || !(seconds > 0)) return 0;
  const core = Math.min(seconds, Math.max(0, CONFIG.coreMarks - c.hp.core)), stability = Math.min(seconds, Math.max(0, CONFIG.stabilityMarks - c.hp.stability));
  c.hp = { ...c.hp, core: c.hp.core + core, stability: c.hp.stability + stability };
  return core + stability;
}

// In a fight: on every whole second of fight time (which waits while anyone rolls).
export function earthTick(cb) {
  const s = cb.state, now = Math.floor(s.time + EPS), seconds = now - Math.min(now, s.earthAt || 0);
  s.earthAt = now;
  if (!seconds) return;
  for (const u of s.units) {
    if (u.left) continue;
    const amount = earthHeal(u.character, seconds);
    if (amount) cb.emit({ type: "healed", unitId: u.id, amount, earth: true });
  }
}
export function nextEarthDelay(cb) {
  const s = cb.state;
  return s.units.some((u) => !u.left && earthHeals(u.character)) ? Math.floor(s.time + EPS) + 1 - s.time : Infinity;
}
