// Ghost Eyes hallucination idea, the emergency alert (Jason, 2026-12-16): "Any time. VERY LOUD ALARM that sounds like a
// weather emergency alert. An emergency alert pops up on the phone. Reading it the alert describes a zombie outbreak but
// doesn't mention zombies. Theres a dismiss button that can be clicked to stop the alarm and return to the app."
// Then: "Lets make the alarm stop after 20 seconds. Change it so its red text on a black background" (red here at
// Jason's word, though red is otherwise kept for game-wide pauses). The alert itself stays until Dismiss.
// Then: "Have the top area that says emergency alert civil danger have a flashing white/red background. The text would
// adjust color to compensate": red on white, then white on red, *twice a second; with No flashing on, *a slow fade.
// *Mine: the card over a dimmed screen, the wording, the tone (two tones together at 853 and 960 Hz, the pitch emergency alerts use,
// in the long-short-short rhythm, pushed hard through a limiter so it is as loud as the device allows), and the phone
// buzzing along where the browser can. Nothing real changes.
import { sound } from "./sound.js";

export const ALARM_SECONDS = 20; // Jason: "stop after 20 seconds" (Dismiss stops it sooner)
const RED = "#ff2a2a";
export const EMERGENCY_ALERT = {
  kind: "Emergency Alert",
  title: "Civil Danger Warning",
  text: [
    "Civil emergency in this area until further notice.",
    "Reports of violent individuals attacking residents. Those who are attacked become violent within minutes.",
    "Do not approach anyone who is bleeding, unresponsive or moving erratically. Do not attempt to help the injured.",
    "Shelter indoors. Lock all doors and windows and stay out of sight.",
    "Do not open your door to anyone, including family members who have been bitten.",
  ],
  from: "Office of Emergency Management",
};

const STYLE = `
.ge-eas{position:fixed;inset:0;z-index:2300;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.72);
  -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);animation:ge-eas-in .25s ease-out both}
.ge-eas-card{width:min(92vw,420px);max-height:86vh;overflow:auto;border-radius:22px;background:#000;color:${RED};border:1px solid ${RED};
  box-shadow:0 20px 60px rgba(0,0,0,.6);font:16px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  animation:ge-eas-pop .3s cubic-bezier(.2,1.3,.4,1) both}
.ge-eas-top{--fg:${RED};--bg:#fff;background:var(--bg);color:var(--fg);border-radius:21px 21px 0 0;margin-bottom:14px;animation:ge-eas-flash 1s steps(1,end) infinite}
.ge-eas-top.soft{animation:ge-eas-fade 3s ease-in-out infinite alternate}
@keyframes ge-eas-flash{0%{--fg:${RED};--bg:#fff;background:#fff;color:${RED}}50%{--fg:#fff;--bg:${RED};background:${RED};color:#fff}}
@keyframes ge-eas-fade{from{background:#fff;color:${RED}}to{background:${RED};color:#fff}}
.ge-eas-head{display:flex;align-items:center;gap:10px;padding:18px 20px 4px}
.ge-eas-head svg{width:30px;height:30px;flex:none}
.ge-eas-kind{font-weight:700;font-size:17px;letter-spacing:.01em}
.ge-eas-title{padding:2px 20px 14px;font-weight:700;font-size:20px;color:inherit}
.ge-eas-text{padding:0 20px 16px;color:${RED};font-size:15.5px}
.ge-eas-text p{margin:0 0 10px}
.ge-eas-from{padding:0 20px 18px;color:${RED};opacity:.8;font-size:13.5px}
.ge-eas-dismiss{display:block;width:100%;min-height:54px;border:0;border-top:1px solid ${RED};background:none;
  color:${RED};font-family:inherit;font-size:18px;font-weight:600;line-height:1;cursor:pointer;border-radius:0 0 22px 22px}
.ge-eas-dismiss:active{background:rgba(255,42,42,.15)}
.ge-eas-dismiss:focus-visible{outline:3px solid ${RED};outline-offset:-3px}
@keyframes ge-eas-in{from{opacity:0}to{opacity:1}}
@keyframes ge-eas-pop{from{transform:scale(1.08)}to{transform:none}}
@media (prefers-reduced-motion: reduce){.ge-eas,.ge-eas-card{animation:none}.ge-eas-top{animation:ge-eas-fade 3s ease-in-out infinite alternate}}`;
let styled = false;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SIGN = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 30 28H2z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M16 11v9" class="ge-eas-mark" stroke="#000" stroke-width="3.2" stroke-linecap="round"/><circle cx="16" cy="24" r="1.9" class="ge-eas-dot" fill="#000"/></svg>`;

// The alarm: 853 Hz and 960 Hz together, in a long-short-short rhythm, loud. Returns stop().
// volume: 0–1 on top of the player's Effects and Master volumes (1 = as loud as it goes).
export function alarm(volume = 1) {
  sound.unlock?.();
  const a = sound.ctx;
  if (!a || !sound.fx) return () => {};
  const out = a.createGain(); out.gain.value = 0;
  const drive = a.createWaveShaper(); // a little grit, like a phone speaker pushed to the limit
  const n = 512, k = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / n) * 2 - 1; k[i] = Math.tanh(x * 2.2); } drive.curve = k;
  const limit = a.createDynamicsCompressor();
  limit.threshold.value = -6; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.05;
  const loud = a.createGain(); loud.gain.value = 2.4 * volume;
  out.connect(drive).connect(loud).connect(limit).connect(sound.fx);
  const oscs = [853, 960].map((f) => { const o = a.createOscillator(); o.type = "sine"; o.frequency.value = f; o.connect(out); o.start(); return o; });
  // One cycle: 2 s on, 0.5 off, 0.5 on, 0.5 off, 0.5 on, 0.5 off (4.5 s).
  const CYCLE = [[0, 2], [2.5, 3], [3.5, 4]], LEN = 4.5;
  let next = a.currentTime + 0.05, stopped = false;
  const schedule = () => {
    if (stopped) return;
    while (next < a.currentTime + 2) {
      for (const [on, off] of CYCLE) {
        out.gain.setValueAtTime(0, next + on); out.gain.linearRampToValueAtTime(0.5, next + on + 0.01);
        out.gain.setValueAtTime(0.5, next + off - 0.01); out.gain.linearRampToValueAtTime(0, next + off);
      }
      next += LEN;
    }
  };
  schedule();
  const timer = setInterval(schedule, 500);
  // The phone buzzes along (where the browser allows it; iPhones don't).
  const buzz = () => { try { navigator.vibrate?.([2000, 500, 500, 500, 500, 500]); } catch { /* no vibration */ } };
  buzz(); const buzzTimer = setInterval(buzz, LEN * 1000);
  return () => {
    if (stopped) return; stopped = true;
    clearInterval(timer); clearInterval(buzzTimer);
    try { navigator.vibrate?.(0); } catch { /* no vibration */ }
    const t = a.currentTime;
    out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + 0.05);
    oscs.forEach((o) => o.stop(t + 0.1));
    setTimeout(() => { try { limit.disconnect(); } catch { /* gone */ } }, 300);
  };
}

let showing = false;
export const emergencyShowing = () => showing;
// Shows the alert and sounds the alarm until Dismiss. Resolves when dismissed. host: where to put it (default the page).
// noFlash: the player's "No flashing" setting (the top band fades slowly instead).
export function showEmergencyAlert({ host = document.body, volume = 1, alert = EMERGENCY_ALERT, noFlash = false, signal = null } = {}) {
  if (showing) return Promise.resolve(false);
  showing = true;
  if (!styled) { const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s); styled = true; }
  const wrap = document.createElement("div");
  wrap.className = "ge-eas";
  if (host !== document.body) wrap.style.position = "absolute";
  wrap.innerHTML = `<div class="ge-eas-card" role="alertdialog" aria-modal="true" aria-labelledby="ge-eas-t" aria-describedby="ge-eas-d">
    <div class="ge-eas-top${noFlash ? " soft" : ""}"><div class="ge-eas-head">${SIGN}<span class="ge-eas-kind">${esc(alert.kind)}</span></div>
    <div class="ge-eas-title" id="ge-eas-t">${esc(alert.title)}</div></div>
    <div class="ge-eas-text" id="ge-eas-d">${alert.text.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
    <div class="ge-eas-from">${esc(alert.from)}</div>
    <button type="button" class="ge-eas-dismiss">Dismiss</button></div>`;
  host.append(wrap);
  const stop = alarm(volume);
  const quiet = setTimeout(stop, ALARM_SECONDS * 1000); // the alarm stops; the alert stays until Dismiss
  const btn = wrap.querySelector(".ge-eas-dismiss");
  btn.focus({ preventScroll: true });
  // Taps anywhere but Dismiss do nothing (the app underneath can't be used until it's dismissed).
  wrap.addEventListener("pointerdown", (e) => { if (e.target !== btn) e.preventDefault(); });
  return new Promise((done) => {
    const end = () => { clearTimeout(quiet); stop(); wrap.remove(); showing = false; done(true); };
    btn.addEventListener("click", end, { once: true });
    if (signal?.aborted) end(); else signal?.addEventListener("abort", end, { once: true }); // a GM's check or a dice window
  });
}
