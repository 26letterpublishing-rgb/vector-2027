// Ghost Eyes hallucination idea, the fakeout backstory death (Jason, 2026-12-16): "A question pops up just like the
// backstory questions. "....and then [character name] met (his/her/their) fate. What killed them?" Choices: The Final
// Boss / A bad roll / Pissed off the GM / Went insane. After a choice is clicked the next question is "Now that you're
// dead, who gets all your loot?" Answers (4 choices. each other pc name. if 4 aren't available use made up names.)
// Before the second question finishes its loading animation, the "death save" glitch happens for 2 seconds and the
// app returns to normal."
// The look is character creation's backstory page in the terminal style (green pixel letters typing in with their
// tinks, the lead-in line, the question, the choice boxes). *Mine: it covers the whole screen; the page heading "How it
// ends"; the made-up names; the glitch starts 0.8 s into the second question's typing; the first question waits for
// a pick however long. Nothing real changes.
// Then: "The loading animation is too fast. Add a short paragraph after each question. Have the glitch occur after
// the animation is totally finished": typing at the creation screens' speed; *the paragraphs' wording; the glitch
// *0.4 s after the last letter is in.
import { leaving } from "./ghostslot.js";
import { tink } from "./terminal.js";
import { setGlitchExtra } from "./deathscene.js";

export const FAKE_DEATH = {
  causes: ["The Final Boss", "A bad roll", "Pissed off the GM", "Went insane"],
  madeUp: ["Vince Calloway", "Dee Marsh", "Owen Pike", "Tasha Reyes", "Milo Kade", "June Harrow", "Rex Dunmore", "Lena Voight"],
  notes: [
    "Every story ends somewhere. Yours ended here, far from anyone who could have helped. Pick the one that fits.",
    "Your gear won't do you any good now. Someone should get some use out of it. Choose carefully: they'll know it was you.",
  ],
  glitchAfterMs: 400, // after the second page has finished typing
  glitchMs: 2000,
};
const PRONOUN = { Male: "his", Female: "her" }; // anything else: "their"

const STYLE = `
.fd{position:fixed;inset:0;z-index:2280;overflow:auto;background:#020a05;color:#4ade80;
  font-family:"Press Start 2P",ui-monospace,Menlo,monospace;padding:max(28px,env(safe-area-inset-top)) 18px 28px}
.fd-in{max-width:640px;margin:0 auto}
.fd h1{margin:0 0 6px;font-size:1rem;line-height:1.5;color:#b6ffcf;text-shadow:0 0 10px rgba(74,222,128,.45);text-transform:uppercase;letter-spacing:.04em;font-weight:400}
.fd-count{font-size:.5rem;letter-spacing:.1em;text-transform:uppercase;color:#2c7a4a;margin:0 0 12px}
.fd-intro,.fd-label{margin:14px 0 0;font-size:.62rem;line-height:2;color:#4ade80}
.fd-label{margin:0 0 6px}
.fd-note{margin:0 0 12px;font-size:.55rem;line-height:2;color:#2c7a4a}
.fd-choices{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.fd-choice{font:inherit;font-size:.62rem;line-height:1.8;text-align:left;padding:11px 12px;color:#4ade80;background:transparent;border:1px solid #0f3d22;border-radius:0;cursor:pointer}
.fd-choice:hover,.fd-choice:focus-visible{border-color:#4ade80;color:#b6ffcf;outline:none;box-shadow:0 0 12px rgba(74,222,128,.25)}
.fd-choice.on{border-color:#4ade80;color:#b6ffcf}
.fd .ch{visibility:hidden}.fd .ch.on{visibility:visible}
.fd .ch.cur{visibility:visible;color:transparent!important;background:currentColor;animation:fd-blink 1s steps(1) infinite}
@keyframes fd-blink{50%{opacity:0}}`;
let styled = false;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

// Type every text in `root` in, like the creation screens: each line from its own random start, a tink per letter.
// Resolves when all of it is in (or `stop()` returns true).
async function typeIn(root, stop = () => false) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
  const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  const lines = nodes.map((node) => {
    const wrap = document.createElement("span"), chars = [];
    for (const c of node.nodeValue) { const s = document.createElement("span"); s.className = "ch"; s.textContent = c; wrap.append(s); chars.push(s); }
    node.replaceWith(wrap);
    return chars;
  });
  await Promise.all(lines.map(async (chars) => {
    await sleep(rand(0, 1800)); // the creation screens' pace (ui/terminal.js)
    const speed = rand(55, 130);
    for (let i = 0; i < chars.length; i++) {
      if (stop()) return;
      chars[i].classList.remove("cur"); chars[i].classList.add("on");
      chars[i + 1]?.classList.add("cur");
      if (chars[i].textContent !== " ") tink();
      await sleep(speed * rand(0.6, 1.4));
      if (Math.random() < 0.05) await sleep(rand(250, 900)); // now and then a line hangs a moment
      if (chars[i].textContent === "." && chars[i + 1]?.textContent === ".") await sleep(rand(120, 380));
    }
  }));
  root.querySelectorAll(".ch.cur").forEach((c) => c.classList.remove("cur"));
}

// name: the character's name. sex: "Male" | "Female" | anything else. others: the other PCs' names.
// host: where to put it (default the whole page). Resolves once the app is back.
let showing = false;
export const fakeDeathShowing = () => showing;
export async function showFakeDeath({ name = "you", sex = null, others = [], host = document.body, glitch = setGlitchExtra, signal = null } = {}) {
  const until = leaving(signal);
  if (showing) return false;
  showing = true;
  if (!styled) { const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s); styled = true; }
  const heirs = [...new Set(others.filter(Boolean))].slice(0, 4);
  for (const n of shuffle(FAKE_DEATH.madeUp)) { if (heirs.length >= 4) break; if (!heirs.includes(n) && n !== name) heirs.push(n); }
  const wrap = document.createElement("div");
  wrap.className = "fd";
  if (host !== document.body) wrap.style.position = "absolute";
  wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true"); wrap.setAttribute("aria-label", "How it ends");
  host.append(wrap);
  const page = (count, intro, label, note, choices) => {
    wrap.innerHTML = `<div class="fd-in"><h1>How it ends</h1><div class="fd-count">${count}</div>
      ${intro ? `<p class="fd-intro">${esc(intro)}</p>` : ""}<div class="fd-label">${esc(label)}</div><p class="fd-note">${note.split(/(?<=[.!?:]) /).map((s) => `<span>${esc(s)} </span>`).join("")}</p>
      <div class="fd-choices">${choices.map((c) => `<button type="button" class="fd-choice" data-v="${esc(c)}">${esc(c)}</button>`).join("")}</div></div>`;
  };
  try {
    // 1. What killed them? (waits for a pick)
    page("Question 1 of 2", `....and then ${name} met ${PRONOUN[sex] || "their"} fate.`, "What killed them?", FAKE_DEATH.notes[0], FAKE_DEATH.causes);
    const picked = new Promise((r) => wrap.addEventListener("click", (e) => { const b = e.target.closest(".fd-choice"); if (b) { b.classList.add("on"); r(b.dataset.v); } }));
    typeIn(wrap, () => !wrap.isConnected);
    await until(picked);
    await until(sleep(350));
    // 2. Who gets the loot? Once it has all typed in, the glitch hits.
    page("Question 2 of 2", "", "Now that you're dead, who gets all your loot?", FAKE_DEATH.notes[1], heirs);
    await until(typeIn(wrap, () => !wrap.isConnected));
    await until(sleep(FAKE_DEATH.glitchAfterMs));
    glitch(1);
    await until(sleep(FAKE_DEATH.glitchMs));
    return true;
  } finally {
    wrap.remove();
    glitch(0);
    showing = false;
  }
}
