// "Test all Hallucinations" (the Newbie Room; Jason, 2026-12-28): "After 2 seconds, if zero hallucinations are triggered,
// display a hint on where I should click to trigger the next one."
//   nextHint(pending, at)   pending: the ids still to come. at: where the player is. { id, text, spot } | null; no page needed.
//   activeHint(id, waits)   one is running, but it wants something from the player.
//   showHint(hint, left)    the line at the bottom of the screen, and a ring around the spot to tap. null takes both away.
// spot: a CSS selector, or { x, y }.
const TABS = { attributes: "Stats", actions: "Abilities", network: "Network", equipment: "Equipment" };
const CLOSE_SHEET = { text: "Close the character sheet.", spot: ".cabinet .close" };

// Each step looks at where the player is and says the next tap.
const tab = (key, then = `Go to another tab, then back to ${TABS[key]}.`, spot = null) => (at) =>
  at.practice ? LEAVE_PRACTICE : at.shop ? { text: "Close Cart Mart.", spot: '.cm-app [data-cm="close"]' }
    : at.sheet !== key ? { text: `Open the ${TABS[key]} tab.`, spot: `#cabinetTabs [data-tab="${key}"]${at.sheet ? "" : ", #cabinetTabs .compact-tab"}` } : { text: then, spot };
const LEAVE_PRACTICE = { text: "Leave practice." };
const bare = (next) => (at) => (at.practice ? LEAVE_PRACTICE : at.sheet ? CLOSE_SHEET : next(at));
const map = (next) => bare((at) => (at.stats ? { text: "Tap 📊 stats to go back to the map.", spot: "#statsOpen" } : next));
const corner = (text, spot) => (at) => (at.sheet ? CLOSE_SHEET : { text, spot });
const FIGHT = { text: "On the GM's tab: Encounter. Start a fight with this character and one NPC." };
const fight = (text) => (at) => (at.fight ? { text } : FIGHT);
const calm = (next) => (at) => (at.fight ? { text: "On the GM's tab: end the fight." } : next(at));
const CHECK = { text: "On the GM's tab: Prompt & Give. Send this character a check, then roll it here." };
const SESSION = { text: "On the GM's tab: tap Begin Session, at the top." };
const sound = () => ({ text: "Tap anywhere to turn the sound on. (If it's off, turn it on in Settings.)" });
const lens = (at) => ({ text: at.touch ? "Hold two fingers over the ring to magnify." : "Hold the right mouse button inside the ring to magnify.", spot: at.head || null });

// In the order they're suggested: what's near first, then the GM's tab, then a fight. (Every one that doesn't start by itself is
// here; tests/ghosttest.test.js checks.)
export const HINTS = {
  "web-spider": calm(bare((at) => (at.stats ? { text: "Tap 📊 stats twice, to leave the Stats page and come back.", spot: "#statsOpen" } : { text: "Tap 📊 stats.", spot: "#statsOpen" }))),
  "web-fly": calm(bare((at) => (at.stats ? { text: "Tap 📊 stats twice, to leave the Stats page and come back.", spot: "#statsOpen" } : { text: "Tap 📊 stats.", spot: "#statsOpen" }))),
  "player-2": calm(bare(() => ({ text: "Wait a moment on this screen." }))),
  "black-cat": calm(bare(() => ({ text: "Wait a moment on this screen." }))),
  hexbert: calm(map({ text: "Scroll until the whole map is on screen." })),
  mimic: map({ text: "Tap the Turn Puck.", spot: "#ring" }),
  "fake-delete": calm(corner("Open Settings, then close it.", "#settingsBtn")),
  "settings-glitch": corner("Open Settings, then wait 2 seconds.", "#settingsBtn"),
  mirror: corner("Open the Inbox.", "#inboxBtn"),
  "inbox-death": corner("Open the Inbox.", "#inboxBtn"),
  "self-message": corner("Open the Inbox.", "#inboxBtn"),
  "name-swap": calm(tab("attributes")), "dice-1d4": calm(tab("attributes")), "no-skill": calm(tab("attributes")), "renamed-attributes": calm(tab("attributes")),
  "abilities-20-min": calm(tab("actions")),
  "money-zero": calm(tab("equipment")), "dealer-honesty": calm(tab("equipment")), "order-fate": calm(tab("equipment")), "mystery-item": tab("equipment"),
  "deceased-id": tab("network"), "network-rating": calm(tab("network")), "kill-tasks": calm(tab("network")), "kill-task": calm(tab("network")),
  "crying-096": calm(tab("network", "Scroll until the profile picture is on screen.", ".np-sil")),
  predictable: calm(tab("network", "Scroll down to the Network Profile.", ".np-score")),
  "broken-jingle": tab("network"),
  overlap: calm((at) => (at.practice ? LEAVE_PRACTICE : { text: "Open the character sheet, then keep changing tabs: five times.", spot: "#cabinetTabs button:not(.on)" })),
  burger: calm((at) => (at.sheet ? { text: "Leave the character sheet open for a second." } : { text: "Open the character sheet.", spot: "#cabinetTabs button" })),
  "chapter-banner": calm((at) => (at.shop ? { text: "Close Cart Mart, then open it again.", spot: '.cm-app [data-cm="close"]' } : tab("equipment", "Open Cart Mart.", "[data-shop]")(at))),
  "lens-head": lens, "lens-escape": lens,
  "notification-ping": sound, hello: sound, "police-scanner": sound,
  escape: () => SESSION, "maze-096": () => SESSION,
  cosmos: () => ({ text: "On the GM's tab: Prompt & Give. Give this character a Milestone, then choose its reward here." }),
  scarecrow: (at) => (at.practice ? { text: "Hit the Training Dummy." } : at.fight ? { text: "On the GM's tab: end the fight." } : at.sheet ? CLOSE_SHEET : { text: "Tap 🎯 practice.", spot: "#practiceOpen" }),
  "low-battery": (at) => (at.practice ? LEAVE_PRACTICE : at.fight ? { text: "On the GM's tab: end the fight." } : at.sheet ? CLOSE_SHEET : { text: "Tap 🎯 practice, then leave it.", spot: "#practiceOpen" }),
  impostor: () => ({ text: "On the GM's tab: Inbox. Attach a picture and send it to this character, then open it here and draw on it." }),
  "crit-fail-storm": () => CHECK, "dice-all-ones": () => CHECK,
  "extra-die": calm(() => CHECK),
  "reverence-glitch": () => ({ text: "On the GM's tab: Prompt & Give. Send this character a check, then spend Reverence to reroll it here." }),
  "phantom-enemy": fight("Keep the map on screen."), skull: fight("Wait a moment."), "bobbing-hexes": fight("Wait a moment."), "fight-whisper": fight("Wait a moment."),
  "blue-screen": fight("Wait for this character's turn."),
  pathetic: fight("Attack an enemy and roll damage."),
  "seven-digit-hit": fight("Let the enemy hit this character, or wait a few seconds."),
  "stressful-turn": fight("Wait for this character's turn, then choose an action."),
};
const IN_FIGHT = ["phantom-enemy", "skull", "bobbing-hexes", "fight-whisper", "blue-screen", "pathetic", "seven-digit-hit", "stressful-turn"];
// Those that can still come in a fight, once the fight's own are done.
const ANY = ["mimic", "settings-glitch", "mirror", "inbox-death", "self-message", "mystery-item", "deceased-id", "broken-jingle"];
export function nextHint(pending, at) {
  const has = (id) => pending.includes(id), list = Object.keys(HINTS);
  const id = at.practice && has("scarecrow") ? "scarecrow" : (at.fight && (IN_FIGHT.find(has) || ANY.find(has))) || list.find(has);
  if (id) return { id, ...HINTS[id](at) };
  if (!pending.length) return null;
  if (at.practice) return { id: pending[0], ...LEAVE_PRACTICE };
  if (at.fight) return { id: pending[0], text: "On the GM's tab: end the fight." };
  return { id: pending[0], ...(at.sheet ? CLOSE_SHEET : { text: "Tap anywhere." }) };
}

// One that's running. waits: it's waiting for a tap.
const ALWAYS = {
  misfortune: { text: "Tap the question mark.", spot: '[aria-label="Question mark"]' }, "claw-machine": { text: "Tap the question mark.", spot: '[aria-label="Question mark"]' },
  "police-scanner": { text: "Open Settings to stop the radio.", spot: "#settingsBtn" },
  jelly: { text: "Touch the screen, then scribble the jelly away." },
  overlap: { text: "Keep changing tabs: five times.", spot: "#cabinetTabs button:not(.on)" },
  burger: { text: "Close the character sheet, then tap the burger 5 times." },
  "stressful-turn": { text: "Wait for this character's turn, then choose an action. Twice." },
  "mystery-item": { text: "Tap the ??? item.", spot: "[data-hx-item]" }, "kill-task": { text: "Tap the red task.", spot: "[data-ge-kill]" },
  "crying-096": { text: "Look at the profile picture.", spot: ".np-sil" },
  "deceased-id": { text: "Go to another tab to end it." },
  "inbox-death": { text: "Tap the message.", spot: ".ge-death" }, "self-message": { text: "Tap the × on the message.", spot: ".ge-self-x" },
};
const TAPS = {
  whispers: "Tap anywhere to stop the whispers.", "intro-blips": "Tap anywhere to stop the sounds.", "fight-whisper": "Tap anywhere to stop the whispers.",
  "reversed-text": "Tap anywhere: the text reverses.", "dead-buttons": "Tap anywhere 5 times.", "upside-down": "Tap twice to turn it back.",
  "name-swap": "Someone else's sheet: scroll or change tabs to end it.",
};
export function activeHint(id, waits) {
  const a = ALWAYS[id];
  if (a && (!a.spot || typeof document === "undefined" || document.querySelector(a.spot))) return { id, ...a };
  return waits ? { id, text: TAPS[id] || "Tap anywhere to end this one." } : null;
}

const CSS = `
.gt-hint { position: fixed; left: 50%; bottom: calc(14px + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 2147483000; box-sizing: border-box; width: max-content; max-width: min(92vw, 520px);
  padding: 8px 14px; border-radius: 10px; background: rgba(20, 0, 16, .94); border: 1px solid #ff3fa4; color: #ffb3dc; font: 13px/1.35 ui-monospace, Consolas, monospace; text-align: center; pointer-events: none; }
.gt-hint small { display: block; margin-top: 2px; opacity: .75; }
.gt-ring { position: fixed; z-index: 2147482999; box-sizing: border-box; border: 3px dashed #ff3fa4; border-radius: 14px; pointer-events: none; animation: gt-pulse 1s ease-in-out infinite alternate; }
.gt-ring.round { border-radius: 50%; }
@keyframes gt-pulse { from { opacity: .45; } to { opacity: 1; } }
.reduced .gt-ring, .noflash .gt-ring { animation: none; }`;
let box = null, ring = null;
const shownBox = (sel) => [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).find((r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth);
export function showHint(hint, left) {
  if (!hint) { box?.remove(); ring?.remove(); box = ring = null; return; }
  if (!document.getElementById("gtStyle")) { const s = document.createElement("style"); s.id = "gtStyle"; s.textContent = CSS; document.head.append(s); }
  if (!box) { box = document.createElement("div"); box.className = "gt-hint"; box.innerHTML = "<span></span><small></small>"; document.body.append(box); }
  const [text, small] = box.children;
  if (text.textContent !== hint.text) text.textContent = hint.text;
  if (small.textContent !== left) small.textContent = left;
  const s = hint.spot, r = !s ? null : typeof s === "string" ? shownBox(s) : { left: s.x - 34, top: s.y - 34, width: 68, height: 68 };
  if (!r) { ring?.remove(); ring = null; return; }
  if (!ring) { ring = document.createElement("div"); document.body.append(ring); }
  ring.className = `gt-ring${typeof s === "string" ? "" : " round"}`;
  Object.assign(ring.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
}
