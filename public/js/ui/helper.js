// Hallucination #77 (Jason, 2026-12-21; approved on helper-preview.html): a cheerful cartoon bullet pops up in the corner: "It
// looks like you're trying to survive! Would you like help?" Every answer gets terrible advice. Closed (×), it says "I'll
// remember this" and slowly sinks out of view, watching. The app under it keeps working; nothing real is touched.
//   await helper({ drop })   drop(): true ends it at once (a fight started). "closed" | "done" | "gone"
import { sound } from "./sound.js";

export const HELPER = { typeMs: 26, idleMs: 60000, sinkMs: 3200, peekMs: 1700 };
export const HELLO = "It looks like you're trying to survive! Would you like help?";
export const BYE = "I'll remember this.";
export const TIPS = [
  "Have you tried not being shot?",
  "Blood goes on the inside. Try to keep it there!",
  "Cover works best when you're behind it!",
  "Losing a fight? Try winning instead!",
  "Out of ammo? Try apologizing!",
  "Every hero who died was alive right before. Watch out for that!",
  "Save money on armor by not getting hit!",
  "Falling off a building? Aim for a coworker!",
  "If a grenade lands near you, it's yours now. Congratulations!",
  "Enemies can't surprise you if you never relax again!",
];
const LAST = "That's everything I know. You're ready!";
const HEARD_NO = "I heard \"yes\"! ";
const ANSWERS = [["More help", "Stop helping"], ["Thanks?", "That's not helpful"], ["Go on", "Please stop"]];
const rand = (a, b) => a + Math.random() * (b - a);
const tone = (...a) => { try { sound.uiTone?.(...a); } catch { /* no sound */ } };

const CSS = `
.hp-layer { position: fixed; inset: 0; z-index: 2100; overflow: hidden; pointer-events: none; user-select: none; -webkit-user-select: none; }
.hp-guy { position: absolute; right: 14px; bottom: 6px; width: 112px; height: 178px; transform: translateY(120%); }
.hp-guy.up { transform: none; transition: transform .55s cubic-bezier(.2, 1.7, .4, 1); }
.hp-guy svg { width: 100%; height: 100%; overflow: visible; pointer-events: auto; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.hp-body { transform-box: fill-box; transform-origin: 50% 100%; animation: hp-sway 2.6s ease-in-out infinite; }
@keyframes hp-sway { 0%, 100% { transform: rotate(-2.5deg); } 50% { transform: rotate(2.5deg) translateY(-2px); } }
.hp-guy.hop .hp-body { animation: hp-hop .42s ease-out; }
@keyframes hp-hop { 20% { transform: scale(1.1, .86); } 55% { transform: translateY(-16px) scale(.94, 1.08); } 100% { transform: none; } }
.hp-wave { transform-box: fill-box; transform-origin: 0% 100%; }
.hp-guy.waving .hp-wave { animation: hp-wave .36s ease-in-out 5 alternate; }
@keyframes hp-wave { from { transform: rotate(-12deg); } to { transform: rotate(22deg); } }
.hp-lids { transform-box: fill-box; transform-origin: 50% 0; transform: scaleY(0); }
.hp-guy.blink .hp-lids { transform: scaleY(1); }
.hp-guy.cold .hp-lids { transform: scaleY(.46); transition: transform .5s; }
.hp-guy.cold .hp-body { animation: none; }
.hp-cold, .hp-guy.cold .hp-smile, .hp-guy.talk .hp-smile, .hp-open { display: none; }
.hp-guy.cold .hp-cold, .hp-guy.talk:not(.cold) .hp-open { display: block; }
.hp-say { position: absolute; right: 14px; bottom: 198px; width: min(290px, calc(100vw - 28px)); box-sizing: border-box; padding: 16px 16px 14px; border-radius: 18px; pointer-events: auto;
  background: #fff; color: #1d2320; border: 3px solid #1d2320; font: 600 17px/1.4 system-ui, "Segoe UI", Roboto, sans-serif; box-shadow: 0 10px 30px rgba(0, 0, 0, .5); transform-origin: 82% 100%; animation: hp-pop .28s cubic-bezier(.2, 1.6, .4, 1) both; }
@keyframes hp-pop { from { transform: scale(.2); opacity: 0; } }
.hp-say::after { content: ""; position: absolute; right: 46px; bottom: -13px; width: 20px; height: 20px; background: #fff; border: solid #1d2320; border-width: 0 3px 3px 0; transform: rotate(45deg); }
.hp-say p { margin: 0; padding-right: 30px; }
.hp-say p i { font-style: normal; visibility: hidden; }
.hp-say .hp-x { position: absolute; top: 4px; right: 4px; width: 44px; height: 44px; padding: 0; border: 0; background: none; color: #59635d; font: 400 26px/1 system-ui, sans-serif; cursor: pointer; }
.hp-say .hp-btns { display: flex; gap: 8px; margin-top: 14px; }
.hp-say .hp-btns button { flex: 1; min-height: 44px; padding: 6px 8px; border: 2px solid #1d2320; border-radius: 12px; background: #ffd873; color: #1d2320; font: 700 15px/1.2 system-ui, "Segoe UI", Roboto, sans-serif; cursor: pointer; }
.hp-say .hp-btns button:active { transform: translateY(2px); }
@media (prefers-reduced-motion: reduce) { .hp-body { animation: none; } }
`;
// The bullet: a copper nose, a brass case, gloves and shoes.
const BULLET = `<svg viewBox="0 0 112 178" role="img" aria-label="A cheerful cartoon bullet">
  <defs>
    <linearGradient id="hpTip" x1="0" x2="1"><stop offset="0" stop-color="#a4522c"/><stop offset=".35" stop-color="#f0a273"/><stop offset=".65" stop-color="#d17a48"/><stop offset="1" stop-color="#7d3a1c"/></linearGradient>
    <linearGradient id="hpCase" x1="0" x2="1"><stop offset="0" stop-color="#a97614"/><stop offset=".3" stop-color="#ffe38a"/><stop offset=".62" stop-color="#eab839"/><stop offset="1" stop-color="#8a5c0c"/></linearGradient>
  </defs>
  <g stroke="#1d2320" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M44 156v10M68 156v10" stroke-width="6"/><path d="M48 174H27c0-8 8-11 21-10zM64 174h21c0-8-8-11-21-10z" fill="#c33d6c"/>
    <g class="hp-body">
      <path d="M27 108C14 112 9 122 15 132" fill="none" stroke-width="5"/><circle cx="16" cy="134" r="8" fill="#fff"/>
      <g class="hp-wave"><path d="M85 108C98 104 102 95 101 84" fill="none" stroke-width="5"/><path d="M94 84c-5-8-2-13 2-11 0-9 6-9 7-3 5-3 8 1 6 6-1 7-4 11-8 12-3 0-5-1-7-4z" fill="#fff"/></g>
      <path d="M28 78C28 38 42 10 56 4c14 6 28 34 28 74z" fill="url(#hpTip)"/>
      <path d="M25 78h62v70H25z" fill="url(#hpCase)"/><path d="M29 148h54v5H29z" fill="#8a5c0c"/><path d="M22 153h68v8H22z" fill="url(#hpCase)"/>
      <path d="M43 26c3-7 6-11 9-13" stroke="#ffd9bd" stroke-width="4" fill="none"/>
      <ellipse cx="44" cy="62" rx="13" ry="16" fill="#fff"/><ellipse cx="69" cy="62" rx="13" ry="16" fill="#fff"/>
      <g class="hp-pupils" stroke="none" fill="#1d2320"><circle cx="45" cy="64" r="6"/><circle cx="68" cy="64" r="6"/><g fill="#fff"><circle cx="47" cy="61.5" r="2"/><circle cx="70" cy="61.5" r="2"/></g></g>
      <g class="hp-lids" fill="#d98a5b"><path d="M31 62C31 40 57 40 57 62v16H31zM56 62c0-22 26-22 26 0v16H56z"/></g>
      <path d="M33 41l12-5M80 41l-12-5" fill="none" class="hp-smile"/>
      <path d="M33 42l15 5M80 42l-15 5" fill="none" class="hp-cold"/>
      <path class="hp-smile" d="M39 96c4 19 30 19 34 0z" fill="#7c1f35"/>
      <ellipse class="hp-open" cx="56" cy="104" rx="10" ry="9" fill="#7c1f35"/>
      <path class="hp-cold" d="M43 106h26" fill="none"/>
    </g>
  </g></svg>`;

let on = false;
export const helperOn = () => on;

export async function helper({ drop = () => false } = {}) {
  if (on) return false;
  on = true;
  if (!document.getElementById("hpStyle")) { const s = document.createElement("style"); s.id = "hpStyle"; s.textContent = CSS; document.head.append(s); }
  const layer = document.createElement("div"); layer.className = "hp-layer";
  layer.innerHTML = `<div class="hp-guy">${BULLET}</div>`;
  document.body.append(layer);
  const guy = layer.querySelector(".hp-guy"), pupils = guy.querySelector(".hp-pupils");
  const END = Symbol("end");
  let over = false, stop = null;
  const ended = new Promise((r) => { stop = r; });
  const watch = setInterval(() => { if (drop()) { over = true; stop(END); } }, 150);
  const until = async (p) => { const v = await Promise.race([p, ended]); if (v === END || over) throw END; return v; };
  const wait = (ms) => until(new Promise((r) => setTimeout(r, ms)));
  // Its eyes follow the player's finger; it blinks; a poke makes it hop.
  const look = (e) => {
    const r = guy.getBoundingClientRect(), a = Math.atan2(e.clientY - (r.top + 62), e.clientX - (r.left + 56));
    pupils.setAttribute("transform", `translate(${(Math.cos(a) * 5).toFixed(1)} ${(Math.sin(a) * 6).toFixed(1)})`);
  };
  addEventListener("pointerdown", look, true); addEventListener("pointermove", look, true);
  const blink = setInterval(() => { if (guy.classList.contains("cold")) return; guy.classList.add("blink"); setTimeout(() => guy.classList.remove("blink"), 130); }, 3100);
  const hop = () => { guy.classList.remove("hop"); void guy.offsetWidth; guy.classList.add("hop"); tone(300, 0.16, 0.05, "triangle", 760); setTimeout(() => guy.classList.remove("hop"), 430); };
  guy.querySelector("svg").addEventListener("click", () => { if (!guy.classList.contains("cold")) hop(); });

  // Says a line (typed out, with a squeaky babble) and waits for an answer: 0 or 1 (the buttons), "x", or "idle".
  const say = async (text, buttons = [], { cold = false } = {}) => {
    layer.querySelector(".hp-say")?.remove();
    const box = document.createElement("div"); box.className = "hp-say"; box.setAttribute("role", "status");
    box.innerHTML = `<p aria-label="${text.replace(/"/g, "&quot;")}"></p>${cold ? "" : "<button class=\"hp-x\" type=\"button\" aria-label=\"Close\">×</button>"}${buttons.length ? `<div class="hp-btns">${buttons.map((b, i) => `<button type="button" data-i="${i}">${b}</button>`).join("")}</div>` : ""}`;
    let answered = null;
    const answer = new Promise((r) => { answered = r; });
    box.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { tone(1046, 0.05, 0.035, "sine"); answered(b.dataset.i ? Number(b.dataset.i) : "x"); } });
    layer.append(box);
    const p = box.querySelector("p");
    let early = null; answer.then((v) => { early = v; });
    guy.classList.add("talk");
    for (let i = 1; i <= text.length && early === null; i += 1) {
      p.innerHTML = ""; const rest = document.createElement("i"); rest.textContent = text.slice(i); p.append(text.slice(0, i), rest);
      if (/\w/.test(text[i - 1]) && i % 3 === 0) { guy.classList.toggle("talk"); tone(cold ? rand(150, 185) : rand(620, 980), 0.045, 0.03, "triangle", cold ? 120 : rand(620, 1100)); }
      await wait(cold ? HELPER.typeMs * 3 : HELPER.typeMs);
    }
    guy.classList.remove("talk");
    if (early !== null || !buttons.length) return early;
    return until(Promise.race([answer, new Promise((r) => setTimeout(() => r("idle"), HELPER.idleMs))]));
  };

  try {
    await wait(60);
    guy.classList.add("up", "waving"); tone(220, 0.28, 0.06, "triangle", 900);
    await wait(620); tone(1318, 0.12, 0.05, "sine"); setTimeout(() => tone(1760, 0.2, 0.05, "sine"), 110);
    // "Not being shot" always comes first; the rest are shuffled.
    const rest = TIPS.slice(1).map((t) => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), tips = [TIPS[0], ...rest];
    let got = await say(HELLO, ["Yes, please", "No, thanks"]), n = 0, how = "closed";
    while (got === 0 || got === 1) {
      if (n >= tips.length) { hop(); await say(LAST); await wait(1800); how = "done"; break; }
      hop();
      got = await say((got === 1 && n === 0 ? HEARD_NO : "") + tips[n], ANSWERS[n % ANSWERS.length]);
      n += 1;
    }
    if (how === "closed") { // it takes it personally
      guy.classList.remove("waving", "hop"); guy.classList.add("cold"); pupils.setAttribute("transform", "translate(-5 0)");
      await say(BYE, [], { cold: true });
      await wait(1300);
    }
    layer.querySelector(".hp-say")?.remove();
    if (how === "done") { guy.style.transition = "transform .5s ease-in"; guy.classList.remove("up"); tone(800, 0.3, 0.05, "triangle", 200); await wait(560); return how; }
    // Down to the eyes, a long look, then gone.
    guy.style.transition = `transform ${HELPER.sinkMs}ms linear`; guy.style.transform = "translateY(106px)";
    tone(150, HELPER.sinkMs / 1000, 0.05, "triangle", 70);
    await wait(HELPER.sinkMs + HELPER.peekMs);
    guy.style.transition = "transform 1.5s ease-in"; guy.style.transform = "translateY(120%)";
    await wait(1550);
    return how;
  } catch (e) {
    if (e !== END) throw e;
    return "gone";
  } finally {
    clearInterval(watch); clearInterval(blink);
    removeEventListener("pointerdown", look, true); removeEventListener("pointermove", look, true);
    layer.remove();
    on = false;
  }
}
