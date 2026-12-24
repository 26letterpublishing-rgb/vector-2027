// The wheel of misfortune's prizes (hallucination #75; Jason, 2026-12-21): "Whatever the wheel lands on is a real
// consequence. Gold Gobblet = +50 Karma / Heart = +3 Reverence / Skull = +1 Death Save difficulty (perminant)". The
// dagger does nothing real. The show is ui/misfortune.js; in a room the GM's computer gives the prize.
// On the character: c.deathSaveHarder (added to every death save's difficulty, for good; engine/deathsave.js).
import { REVERENCE_ROOM } from "./revglitch.js";
import { revGain } from "./magic8.js";

export const WHEEL = { karma: 50, reverence: 3, deathSave: 1 };
export const WHEEL_PRIZES = ["goblet", "heart", "skull", "dagger"];

// Give character c the prize. Returns what happened in words (for the GM's Inbox), or null for an unknown prize.
export function applyWheelPrize(c, prize) {
  if (!c || !WHEEL_PRIZES.includes(prize)) return null;
  if (prize === "goblet") { c.karma = (c.karma || 0) + WHEEL.karma; return `the goblet. +${WHEEL.karma} Karma (now ${c.karma})`; }
  if (prize === "heart") {
    const before = Math.min(REVERENCE_ROOM, c.reverence || 0);
    c.reverence = Math.min(REVERENCE_ROOM, before + revGain(c, WHEEL.reverence));
    c.reverenceUnlocked = true;
    return `the heart. +${c.reverence - before} Reverence (now ${c.reverence})`;
  }
  if (prize === "skull") { c.deathSaveHarder = (c.deathSaveHarder || 0) + WHEEL.deathSave; return `the skull. Their death saves are ${c.deathSaveHarder} harder, for good`; }
  return "the dagger. Nothing real changed";
}
