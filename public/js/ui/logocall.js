// The phone call of the 26letterpublishing ball (Jason, 2026-12-26; rules in engine/secretballs.js): the Phone Call
// hallucination (#50), but answering plays the "hello?" recording. Declined, they call back in 15 seconds, once.
import { SECRET } from "../engine/secretballs.js";
export const HELLO_FROM = 4, LOGO_CALL_SECONDS = 8; // in the recording (11.5 s) the word itself comes at 5.5 s
const FIRST_MS = 1400;

// Asked every second on the player's own device. free(): nothing else has the screen. ring({ onAnswer }): shows the call and
// says "accept", "decline", or nothing when something more important took the screen (then it rings again later).
export function makeLogoCaller() {
  let at = null, key = "", busy = false, told = "";
  return function tick({ c, client, now, free, ring }) {
    const left = Number(c?.logoCall) || 0, k = `${c?.id}:${left}`;
    if (!left || !client) { at = null; key = ""; return; }
    if (busy || told === k) return; // on the line, or the GM's computer hasn't answered yet
    if (key !== k) { key = k; at = now + (left === SECRET.calls ? FIRST_MS : SECRET.backMs); }
    if (now < at || !free()) return;
    busy = true;
    let answered = false;
    return Promise.resolve(ring({ onAnswer: () => { answered = true; } })).catch(() => null).then((got) => {
      busy = false;
      if (!answered && got !== "decline") { at = now + SECRET.backMs; return; }
      told = k;
      client.logoCall(answered ? "answered" : "declined", left);
    });
  };
}
