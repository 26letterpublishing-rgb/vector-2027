// Ghost Eyes hallucination #51, the phone alert (Jason, 2026-12-08). Jason's pictures: a phone notification banner from
// "LifeLease" ("Your latest payment did not go through. Please call us at (270) 558-1710") or from "unknown"
// ("please call me asap..."). "These messages pop up with a loud phone ding. they slide down from the top of the phone,
// and then slide back up just like a phone alert." Drawn here in HTML so the text stays sharp at any size. Nothing real
// changes. The ding goes through the Effects bus.
import { sound } from "./sound.js";

export const PHONE_ALERTS = [
  { app: "LifeLease", text: "Your latest payment did not go through.\nPlease call us at (270) 558-1710" }, // the second sentence on its own line (Jason)
  { app: "unknown", text: "please call me asap..." },
];
// *How long it stays down before sliding back up, and the slide times (ms).
export const ALERT_RULES = { holdMs: 4500, inMs: 520, outMs: 420 };

const BUBBLE = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 12c-14.4 0-26 9-26 20.2 0 6.2 3.6 11.8 9.3 15.5L12 56l11.6-5.2c2.7.6 5.5.9 8.4.9 14.4 0 26-9 26-20.2S46.4 12 32 12z" fill="none" stroke="#fff" stroke-width="4.2" stroke-linejoin="round"/><circle cx="21" cy="32.5" r="3.6" fill="#fff"/><circle cx="32" cy="32.5" r="3.6" fill="#fff"/><circle cx="43" cy="32.5" r="3.6" fill="#fff"/></svg>`;

const STYLE = `
.ge-alert{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:2250;width:min(94vw,560px);
  transform:translate(-50%,calc(-100% - 40px));transition:transform var(--in,520ms) cubic-bezier(.2,1.25,.4,1);
  display:grid;grid-template-columns:auto 1fr auto;column-gap:14px;align-items:start;
  padding:14px 16px 16px;border-radius:24px;background:rgba(232,238,247,.97);color:#10233f;
  box-shadow:0 10px 30px rgba(0,0,0,.35),0 1px 0 rgba(255,255,255,.6) inset;
  font:16px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  -webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);cursor:default;user-select:none;-webkit-user-select:none}
.ge-alert.down{transform:translate(-50%,0)}
.ge-alert.up{transform:translate(-50%,calc(-100% - 40px));transition:transform var(--out,420ms) cubic-bezier(.5,0,.75,.4)}
.ge-alert-icon{grid-row:1/3;width:52px;height:52px;border-radius:13px;background:linear-gradient(#2b8cff,#1670ea);display:grid;place-items:center}
.ge-alert-icon svg{width:36px;height:36px}
.ge-alert-app{font-weight:700;font-size:18px;letter-spacing:-.01em;align-self:end}
.ge-alert-time{color:#6b7a8f;font-size:14px;font-weight:600;align-self:start;padding-top:2px}
.ge-alert-text{grid-column:2/4;font-size:16px;color:#1b2b45;white-space:pre-line}
.ge-alert-bar{grid-column:1/4;height:3px;border-radius:2px;background:#6aa9f5;margin-top:12px}`;
let styled = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// The message chime.
export function dingSound() {
  sound.unlock?.();
  const a = sound.ctx;
  if (!a || !sound.fx) return;
  const t = a.currentTime + 0.02;
  // Jason (2026-12-08): "a bit more like Facebooks sound. Just close not the same." A soft, bubbly rising "bloop-bloop":
  // two short rounded pops a fifth apart, each dipping into its pitch from above like a water drop, with a warm
  // marimba-like overtone and a quick fade. Loud, but round rather than ringing.
  const bus = a.createGain(); bus.gain.value = 1; bus.connect(sound.fx);
  const pop = (freq, at, vol) => {
    for (const [mult, v, len, type] of [[1, vol, 0.32, "sine"], [2, vol * 0.22, 0.14, "triangle"], [4.01, vol * 0.06, 0.06, "sine"]]) {
      const o = a.createOscillator(), g = a.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq * mult * 1.18, at); o.frequency.exponentialRampToValueAtTime(freq * mult, at + 0.035);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g).connect(bus); o.start(at); o.stop(at + len + 0.05);
    }
  };
  pop(740, t, 0.7);           // F#5
  pop(1109, t + 0.1, 0.75);   // C#6
  setTimeout(() => bus.disconnect(), 1200);
}

let showing = false;
export const alertShowing = () => showing;

// Slides one alert down from the top with the ding, holds it, then slides it back up. A tap sends it up early*.
// alert: one of PHONE_ALERTS (random if left out). Resolves when it's gone.
export async function showPhoneAlert(alert = PHONE_ALERTS[Math.floor(Math.random() * PHONE_ALERTS.length)]) {
  if (showing) return;
  showing = true;
  if (!styled) { const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s); styled = true; }
  const el = document.createElement("div");
  el.className = "ge-alert";
  el.setAttribute("role", "status");
  el.style.setProperty("--in", `${ALERT_RULES.inMs}ms`);
  el.style.setProperty("--out", `${ALERT_RULES.outMs}ms`);
  el.innerHTML = `<div class="ge-alert-icon">${BUBBLE}</div><div class="ge-alert-app">${esc(alert.app)}</div><div class="ge-alert-time">now</div>
    <div class="ge-alert-text">${esc(alert.text)}</div><div class="ge-alert-bar"></div>`;
  document.body.append(el);
  el.getBoundingClientRect(); // start above the screen, then slide
  el.classList.add("down");
  dingSound();
  let early;
  const tapped = new Promise((r) => { early = r; el.addEventListener("click", r, { once: true }); });
  await Promise.race([sleep(ALERT_RULES.inMs + ALERT_RULES.holdMs), tapped]);
  el.classList.add("up");
  await sleep(ALERT_RULES.outMs + 60);
  el.remove();
  early();
  showing = false;
}
