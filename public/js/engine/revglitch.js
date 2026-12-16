// Ghost Eyes hallucination #68, the Reverence glitch (Jason, 2026-12-16; approved on reverence-glitch-preview.html):
// "the next time you spend reverence (and have room) the game glitches and gives you 1 reverence instead. This change
// is real." Then: "Yes its free, and the reroll still happens."
// The hallucination arms it on the character (c.revGlitch = an id); every place Reverence is spent goes through
// spendReverence() below. Armed and under 10: +1 instead, and whatever was bought still happens. At 10 it stays armed.
// c.revGlitchDone keeps the id it used, so a fight's copy of the character isn't armed again by the room's older copy.
export const REVERENCE_ROOM = 10;

// Spend `cost` Reverence from character c, or glitch. Returns { glitch, before, after }.
export function spendReverence(c, cost) {
  const before = c.reverence || 0;
  if (c.revGlitch && before < REVERENCE_ROOM) {
    c.revGlitchDone = c.revGlitch;
    c.revGlitch = false;
    c.reverence = before + 1;
    return { glitch: true, before, after: c.reverence };
  }
  c.reverence = before - cost;
  return { glitch: false, before, after: c.reverence };
}

// Arm it (the room's computer, or Explore Features). Returns the id.
export function armRevGlitch(c, id = Date.now()) {
  c.revGlitch = id;
  return id;
}

// The room's copy (rc) reaching a fight's copy (c): armed only if that arming hasn't been used in the fight.
export function syncRevGlitch(c, rc) {
  if (rc.revGlitch && rc.revGlitch !== c.revGlitchDone) c.revGlitch = rc.revGlitch;
}
// The fight's copy going back to the room's (roster entry r): a used arming is cleared there too.
export function returnRevGlitch(c, r) {
  if (c.revGlitchDone && r.revGlitch === c.revGlitchDone) { r.revGlitch = false; r.revGlitchDone = c.revGlitchDone; }
}
