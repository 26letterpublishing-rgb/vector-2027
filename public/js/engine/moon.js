// Full Moon (Jason, 2026-12-25): an extremely rare Ability, 1 ball, at CHA 10, Self-Control 3, Awareness 3, Animal Ken 3 and a
// Vector Score of 100 or more. "your Amp follows the moon, from ×1 at the new moon up to ×2 at the full moon", by the play
// clock, one full cycle every 2 in-game days (a real month would hardly move between sessions).
// c.moon = where the moon is, 0 (new) to 0.5 (full) to 1 (new again): kept by the GM's computer (moonTick), so every screen
// and every hit reads the same moon. No imports: engine/abilities.js reads this while it loads.
export const FULL_MOON = "full-moon";
export const MOON = { cha: 10, skill: 3, skills: ["Self-Control", "Awareness", "Animal Ken"], score: 100, cycleMs: 48 * 3600000, amp: 1, steps: 200 };
const owns = (c) => (c?.abilities || []).some((a) => (a.id || a.name) === FULL_MOON);

// A campaign starts at a new moon (midnight), so it is full at midnight every second night.
export const moonAt = (playMs) => (Math.floor(((Math.max(0, playMs || 0) % MOON.cycleMs) / MOON.cycleMs) * MOON.steps + 1e-9) % MOON.steps) / MOON.steps;
// How much of it is lit, 0 to 1.
export const moonLit = (at) => (1 - Math.cos(at * 2 * Math.PI)) / 2;
export const moonAmp = (c) => (Number.isFinite(c?.moon) && owns(c) ? Math.round((1 + MOON.amp * moonLit(c.moon)) * 100) / 100 : 1);
export const MOON_NAMES = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
export const moonName = (at) => MOON_NAMES[Math.round(at * 8) % 8];
export const moonNow = (c) => (Number.isFinite(c?.moon) && owns(c) ? `${moonName(c.moon)}: Amp ×${moonAmp(c)}` : "");

// Multiplies with a hit's other Amps. own: { amp, ampName } or {}.
export function withMoonAmp(c, own = {}) {
  const amp = moonAmp(c);
  return amp === 1 ? own : { ...own, amp: Math.round((own.amp || 1) * amp * 10000) / 10000, ampName: [own.ampName, "Full Moon"].filter(Boolean).join(" · ") };
}

// The GM's computer, every second: move the moon for whoever has it. True if anyone's changed.
export function moonTick(characters, playMs) {
  const at = moonAt(playMs);
  let changed = false;
  for (const c of characters) {
    if (!c) continue;
    if (!owns(c)) { if (c.moon !== undefined) { delete c.moon; changed = true; } continue; }
    if (c.moon !== at) { c.moon = at; changed = true; }
  }
  return changed;
}
