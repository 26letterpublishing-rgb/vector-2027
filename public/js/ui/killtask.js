// Hallucination #36 (Jason, 2026-12-28): a Black Market task that asks for another PC's life. It isn't real: a tap anywhere
// on it, its buttons included, glitches it out of existence. Approved preview: "03 Other Resources/Kill Task Hallucination
// Preview.html". Styles: .nwbm-gone in css/networktasks.css.
import { fakeMarketTaskHTML } from "./netsection.js";
import { sound } from "./sound.js";

const GONE_MS = 620, SHUT_MS = 180;
const GLYPHS = "▓▒░█▚#%&@$*01";
// A short burst of static, through the Effects bus.
function buzz() {
  sound.unlock?.();
  if (!sound.ctx || !sound.fx) return;
  const a = sound.ctx, n = a.createBuffer(1, Math.floor(a.sampleRate * 0.6), a.sampleRate), d = n.getChannelData(0);
  for (let i = 0, held = 0; i < d.length; i += 1) {
    if (i % 9 === 0) held = Math.random() * 2 - 1;
    const k = i / d.length;
    d[i] = Math.floor(k * 15) % 3 === 1 ? 0 : held * (1 - k);
  }
  const s = a.createBufferSource(), g = a.createGain();
  s.buffer = n; g.gain.value = 0.13;
  s.connect(g).connect(sound.fx); s.start();
}
// Puts the task in a Network list (.nw-list), after the real ones. onTap: it was tapped (it's leaving). onGone: it's gone.
export function addKillTask(list, { id, name, calm = false, onTap = () => {}, onGone = () => {} }) {
  const holder = document.createElement("div");
  holder.innerHTML = fakeMarketTaskHTML({ id, status: "open", forYou: true, market: true, teaser: `Kill ${name}.`, karma: 5000 });
  const el = holder.firstElementChild, blank = list.querySelector(".nw-blank");
  el.dataset.geKill = id;
  if (blank) blank.style.display = "none"; // (it stands where an empty slot was)
  list.insertBefore(el, blank);
  let gone = false;
  el.addEventListener("click", (e) => {
    e.preventDefault(); e.stopPropagation();
    if (gone) return;
    gone = true;
    onTap(); buzz();
    const card = el.firstElementChild;
    el.style.animation = "none"; card.style.animation = "";
    card.classList.add("nwbm-gone"); card.classList.toggle("calm", calm);
    const texts = [...el.querySelectorAll(".nw-teaser, .nw-pill, .nw-foryou, .nw-btn")];
    const timer = calm ? 0 : setInterval(() => texts.forEach((t) => {
      t.textContent = [...t.textContent].map((c) => (c === " " || Math.random() >= 0.55 ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join("");
    }), 55);
    setTimeout(() => {
      clearInterval(timer);
      el.style.height = `${el.offsetHeight}px`; el.classList.add("nwbm-shut"); void el.offsetHeight;
      el.style.height = "0"; el.style.margin = "0 0 -8px";
      setTimeout(() => { el.remove(); if (blank) blank.style.display = ""; onGone(); }, SHUT_MS);
    }, GONE_MS);
  }, true);
  return el;
}
