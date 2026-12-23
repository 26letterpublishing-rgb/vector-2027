// Hidden Attributes that unlock without a roll or a Skill (Jason, 2026-12-23). No page code here.
import { ATTRIBUTES } from "./config.js";
import { exertionMax, growExertion } from "./rules.js";

// Unlocks a hidden Attribute at the Rating it already has (a hidden one is Rating 1: its d4). `via` is what its card says.
export function unlockAttribute(c, key, via) {
  const a = c?.attributes?.[key];
  if (!a || a.visible) return false;
  const had = exertionMax(c);
  c.attributes[key] = { ...a, dice: a.dice?.length ? a.dice : [4], visible: true };
  growExertion(c, had); // Willpower gives Exertion as soon as it's known
  (c.attrVia ||= {})[key] = via;
  return true;
}

// Every odd-numbered Session but the first unlocks one hidden Attribute, never Null, for every living PC. Which one is
// random*. Returns its key, or null. A Session number set back and begun again doesn't give a second one.
export const sessionUnlocks = (session) => session >= 3 && session % 2 === 1;
export function unlockForSession(c, session, rng = Math.random) {
  if (!c || c.deceased || !sessionUnlocks(session) || (c.sessionAttr || 0) >= session) return null;
  const hidden = ATTRIBUTES.filter((k) => c.attributes?.[k] && !c.attributes[k].visible);
  if (!hidden.length) return null;
  const key = hidden[Math.floor(rng() * hidden.length)];
  unlockAttribute(c, key, `Session ${session}`);
  c.sessionAttr = session;
  return key;
}

// Resilience became a Willpower Skill: someone who already had it gets Willpower, like anyone who learns it, and keeps Health.
export function resilienceIsWil(c) {
  return (c?.skills?.Resilience || 0) > 0 && !c.deceased && unlockAttribute(c, "WIL", "Resilience");
}
