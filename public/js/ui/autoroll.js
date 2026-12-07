// "Auto-roll" setting (Settings, off by default; Jason 2026-11-29: "an
// auto-roll / skip unless I have a choice is a great idea ... tucked away in
// Player Settings as a toggle"). Saved on this device.
//
// With it on, the To-Hit, Dodge and damage windows for the fighters this
// device plays are skipped when there is nothing to choose in them, and the
// dice roll on their own. A window still opens when there's a real choice:
// Exertion to spend (or a power-up for the damage), the GM's Showstopper
// slider, Poise, Sidestep, and a Reverence reroll.
const KEY = "vector.autoRoll";

export function autoRollOn() {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}
export function setAutoRoll(on) {
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* storage may be blocked */ }
}

// Is there anything to choose in this roll window? (window: "tohit" |
// "defense" | "damage"; roller: the character rolling.)
//   showstopper: the GM's slider would be in the window
//   power: a damage power-up Ability that Exertion can feed
//   trick: a dice trick to offer in it (Second Guess / Lucky Glitch in the Dodge window)
export function rollWindowHasChoice(window, roller, { showstopper = false, power = false, trick = false } = {}) {
  const exertion = Math.max(0, roller?.exertion?.current || 0);
  if (trick) return true;
  if (window === "damage") return Boolean(power) && exertion > 0;
  if (window === "defense" && showstopper) return true;
  return exertion > 0;
}

// "Something New Button" (Settings, off by default; Jason 2026-12-01): with it on, unlock and award
// cards wait behind the "Something new!" button and open only when it's tapped.
const NEW_KEY = "vector.somethingNewButton";
export function somethingNewButtonOn() {
  try { return localStorage.getItem(NEW_KEY) === "1"; } catch { return false; }
}
export function setSomethingNewButton(on) {
  try { localStorage.setItem(NEW_KEY, on ? "1" : "0"); } catch { /* storage may be blocked */ }
}
