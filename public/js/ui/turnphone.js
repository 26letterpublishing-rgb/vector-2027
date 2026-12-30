// A phone held sideways: a small phone turning upright in the bottom left corner, with red arrows that show only while
// it turns, and "TURN YOUR PHONE UPRIGHT" beside it (Jason, 2026-12-30; approved on "Turn Your Phone Upright Preview 4").
// The app keeps working behind it and taps pass through. css/app.css (.turn-phone) decides when it shows.
export const TURN_PHONE_HTML = `<svg viewBox="-5 -5 26 26" aria-hidden="true"><g class="tp-ar"><g fill="none" stroke="#ff4d4d" stroke-width="1.5"><path d="M18.4 3.2A11.4 11.4 0 0 0 8 -3.4"/><path d="M-2.4 12.8A11.4 11.4 0 0 0 8 19.4"/></g><path fill="#ff4d4d" d="M8.6 -6.2v5.6L4.2 -3.4zM7.4 22.2v-5.6L11.8 19.4z"/></g><g class="tp-ph" shape-rendering="crispEdges"><path fill="#4ade80" d="M4 0h8v1h1v14h-1v1H4v-1H3V1h1z"/><path fill="#020604" d="M4 2h8v10H4z"/><path fill="#020604" d="M7 13h2v1H7z"/><path fill="#2a9152" d="M5 4h1v1H5zM6 5h1v1H6zM5 6h1v1H5zM8 6h3v1H8z"/></g></svg><span>TURN YOUR<br>PHONE<br>UPRIGHT</span>`;
// On screen for over 30 seconds in one go: it goes away for good on that device, in case an odd tablet sets it off
// (Jason, 2026-12-30). Returns a once-a-second check: true once the time is up. Turning the phone back starts it over.
export const TURN_PHONE_SECONDS = 30;
const KEY = "vector.turnPhoneGone";
export function goneWatcher(limit = TURN_PHONE_SECONDS) {
  let seen = 0;
  return (showing) => { seen = showing ? seen + 1 : 0; return seen > limit; };
}
export function mountTurnPhone(doc = document) {
  // (a page inside another page, like the fight in its frame, leaves it to the outer one)
  if (window.top !== window || doc.querySelector("body > .turn-phone")) return;
  try { if (localStorage.getItem(KEY)) return; } catch { /* storage blocked */ }
  const el = doc.createElement("div"); el.className = "turn-phone"; el.innerHTML = TURN_PHONE_HTML;
  doc.body.append(el);
  const over = goneWatcher();
  const timer = setInterval(() => {
    if (doc.hidden) return; // another tab is in front: nobody is looking at it
    if (!over(getComputedStyle(el).display !== "none")) return;
    clearInterval(timer); el.remove();
    try { localStorage.setItem(KEY, "1"); } catch { /* storage blocked: gone until the page reloads */ }
  }, 1000);
}
