// Coin Flip (Chaos Engineer, Jason 2026-12-05): a coin spins up and lands heads or tails.
// flipCoin({ heads, gold, twoHeaded }) → Promise that resolves once the coin has landed and the player tapped (or 2.4 s passed).
// Coin Flip has a plain steel coin*; Coin Flip II a very shiny gold one, now and then with two heads (Jason, 2026-12-31).
import { sound } from "./sound.js";

const SPIN_MS = 1900;
const EDGE = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]; // slices that give the coin its thickness, in px

const STYLE = `
.coinflip-layer{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;background:rgba(4,8,6,.78);backdrop-filter:blur(3px);overflow:hidden;
  --hi:#f4f7f8;--mid:#a9b4b9;--lo:#56626a;--rim:#7d898f;--ink:#2b343a;--edge:#6b767c}
.coinflip-layer.gold{--hi:#fffbe0;--mid:#ffcf33;--lo:#c47a00;--rim:#ffe27a;--ink:#6b3d00;--edge:#d99100}
.coinflip-box{position:relative;display:grid;justify-items:center;gap:22px;color:#e8f5ee;font:600 18px/1.3 system-ui,sans-serif;text-align:center}
.coinflip-stage{position:relative;perspective:800px;width:170px;height:170px}
.coinflip-rise{position:absolute;inset:0;transform-style:preserve-3d;animation:coinflip-rise ${SPIN_MS}ms both}
.coinflip-coin{position:absolute;inset:0;transform-style:preserve-3d;animation:coinflip-spin ${SPIN_MS}ms cubic-bezier(.15,.55,.3,1) both}
.coinflip-slice{position:absolute;inset:0;border-radius:50%;background:var(--edge)}
.coinflip-face{position:absolute;inset:0;border-radius:50%;display:grid;place-items:center;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden;
  background:radial-gradient(circle at 34% 28%,var(--hi),var(--mid) 46%,var(--lo) 100%);box-shadow:inset 0 0 0 7px var(--rim),inset 0 0 0 9px var(--lo);
  color:var(--ink);font:900 31px/1 system-ui,sans-serif;letter-spacing:.06em;text-shadow:0 1px 0 var(--hi)}
.coinflip-face::before{content:"";position:absolute;inset:15px;border-radius:50%;border:2px dotted var(--lo);opacity:.6}
.coinflip-face i{position:absolute;left:0;right:0;font:900 17px/1 system-ui,sans-serif;letter-spacing:.3em;text-indent:.3em}
.coinflip-face i:first-of-type{top:36px}.coinflip-face i:last-of-type{bottom:36px}
.gold .coinflip-face::after{content:"";position:absolute;inset:-30%;background:linear-gradient(115deg,transparent 42%,rgba(255,255,255,.95) 50%,transparent 58%);transform:translateX(-75%);animation:coinflip-shine 1.3s ${SPIN_MS - 250}ms ease-in-out 2 both}
.coinflip-front{transform:translateZ(6px)}
.coinflip-back{transform:rotateY(180deg) translateZ(6px)}
.coinflip-glow,.coinflip-rays{display:none}
.gold .coinflip-glow{display:block;position:absolute;inset:-75px;border-radius:50%;background:radial-gradient(circle,rgba(255,207,51,.6),rgba(255,160,0,.2) 45%,transparent 68%);animation:coinflip-in .5s ${SPIN_MS - 250}ms both}
.gold .coinflip-rays{display:block;position:absolute;inset:-120px;border-radius:50%;background:repeating-conic-gradient(rgba(255,226,122,.34) 0 7deg,transparent 7deg 22.5deg);
  -webkit-mask:radial-gradient(circle,#000 30%,transparent 68%);mask:radial-gradient(circle,#000 30%,transparent 68%);animation:coinflip-in .5s ${SPIN_MS - 250}ms both,coinflip-turn 16s linear infinite}
.coinflip-layer.tails .coinflip-rays{display:none}
.coinflip-spark{position:absolute;width:22px;height:22px;background:#fffdf0;clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:coinflip-spark .9s both infinite}
.coinflip-word{position:relative;min-height:74px;opacity:0;transform:translateY(8px);transition:opacity .3s,transform .3s}
.coinflip-word.show{opacity:1;transform:none}
.coinflip-word b{display:block;font-size:36px;letter-spacing:.08em}
.gold .coinflip-word b{color:#ffdf6b}
@keyframes coinflip-rise{0%{transform:translateY(70px) scale(.9);animation-timing-function:cubic-bezier(.2,.7,.4,1)}42%{transform:translateY(-130px) scale(1.12);animation-timing-function:cubic-bezier(.6,0,.9,.5)}84%{transform:none;animation-timing-function:ease-out}91%{transform:translateY(-12px);animation-timing-function:ease-in}100%{transform:none}}
@keyframes coinflip-spin{from{transform:rotateX(14deg) rotateY(0)}to{transform:rotateX(0) rotateY(var(--spin))}}
@keyframes coinflip-shine{to{transform:translateX(75%)}}
@keyframes coinflip-in{from{opacity:0}}
@keyframes coinflip-turn{to{rotate:1turn}}
@keyframes coinflip-spark{0%,100%{transform:scale(0) rotate(0)}50%{transform:scale(1) rotate(45deg)}}
@media (prefers-reduced-motion: reduce){.coinflip-layer *{animation:none!important}.coinflip-coin{transform:rotateY(var(--spin))}.gold .coinflip-face::after,.coinflip-spark{display:none}}`;

const SPARKS = [[-14, 20], [150, -12], [164, 118], [8, 150], [78, -30]]; // around the gold coin

let styled = false;
export function flipCoin({ heads, title = "Coin Flip", gold = false, twoHeaded = false }) {
  if (twoHeaded) heads = true;
  if (!styled) { const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s); styled = true; }
  const layer = document.createElement("div");
  layer.className = `coinflip-layer${gold ? " gold" : ""}${heads ? "" : " tails"}`;
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", title);
  const face = (side, word) => `<div class="coinflip-face coinflip-${side}"><i>★★★</i>${word}<i>★★★</i></div>`;
  layer.innerHTML = `<div class="coinflip-box"><div>${title}</div>
    <div class="coinflip-stage"><div class="coinflip-rays"></div><div class="coinflip-glow"></div>
      <div class="coinflip-rise"><div class="coinflip-coin" style="--spin:${6 * 360 + (heads ? 0 : 180)}deg">
        ${EDGE.map((z) => `<div class="coinflip-slice" style="transform:translateZ(${z}px)"></div>`).join("")}
        ${face("front", "HEADS")}${face("back", twoHeaded ? "HEADS" : "TAILS")}</div></div>
      ${gold ? SPARKS.map(([x, y], i) => `<div class="coinflip-spark" style="left:${x}px;top:${y}px;animation-delay:${SPIN_MS - 200 + i * 170}ms"></div>`).join("") : ""}</div>
    <div class="coinflip-word" aria-live="polite"></div></div>`;
  document.body.append(layer);
  sound.uiTone?.(1400, 0.05, 0.08, "triangle", 1800);
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (done) return; done = true; layer.remove(); resolve(); };
    setTimeout(() => {
      const word = layer.querySelector(".coinflip-word");
      word.innerHTML = `<b>${heads ? "HEADS" : "TAILS"}</b>${twoHeaded ? "It has two heads!" : ""}`;
      word.classList.add("show");
      sound.uiTone?.(heads ? 988 : 330, 0.18, 0.12, "triangle", heads ? 1318 : 262);
      if (gold && heads) setTimeout(() => sound.uiTone?.(1568, 0.3, 0.1, "triangle", 2093), 140);
      layer.addEventListener("click", finish);
      setTimeout(finish, twoHeaded ? 3200 : 2400);
    }, SPIN_MS);
  });
}
