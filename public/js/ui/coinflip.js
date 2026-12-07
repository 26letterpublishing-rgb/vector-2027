// Coin Flip (Chaos Engineer, Jason 2026-12-05): a coin spins up and lands heads or tails.
// flipCoin({ heads }) → Promise that resolves once the coin has landed and the player tapped (or 2.4 s passed).
import { sound } from "./sound.js";

const STYLE = `
.coinflip-layer{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;background:rgba(4,8,6,.72);backdrop-filter:blur(3px)}
.coinflip-box{display:grid;justify-items:center;gap:18px;color:#e8f5ee;font:600 18px/1.3 system-ui,sans-serif;text-align:center}
.coinflip-stage{perspective:700px;width:150px;height:150px}
.coinflip-coin{position:relative;width:150px;height:150px;transform-style:preserve-3d;animation:coinflip-toss 1.6s cubic-bezier(.2,.7,.3,1) forwards}
.coinflip-face{position:absolute;inset:0;border-radius:50%;display:grid;place-items:center;backface-visibility:hidden;
  background:radial-gradient(circle at 35% 30%,#fff6c8,#f2c94c 45%,#b8860b 100%);box-shadow:inset 0 0 0 8px #d4a52a,inset 0 0 0 11px #8a6510,0 10px 30px rgba(0,0,0,.5);
  color:#5b4206;font:900 30px/1 system-ui,sans-serif;letter-spacing:.06em}
.coinflip-face.tails{transform:rotateY(180deg)}
.coinflip-word{opacity:0;transform:translateY(8px);transition:opacity .3s,transform .3s}
.coinflip-word.show{opacity:1;transform:none}
.coinflip-word b{display:block;font-size:34px;letter-spacing:.08em}
@keyframes coinflip-toss{0%{transform:translateY(60px) rotateY(0)}45%{transform:translateY(-90px) rotateY(var(--spin-mid))}100%{transform:translateY(0) rotateY(var(--spin))}}
@media (prefers-reduced-motion: reduce){.coinflip-coin{animation:none;transform:rotateY(var(--spin))}}`;

let styled = false;
export function flipCoin({ heads, title = "Coin Flip", note = "" }) {
  if (!styled) { const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s); styled = true; }
  const layer = document.createElement("div");
  layer.className = "coinflip-layer";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", title);
  const turns = 6 * 360 + (heads ? 0 : 180);
  layer.innerHTML = `<div class="coinflip-box"><div>${title}</div>
    <div class="coinflip-stage"><div class="coinflip-coin" style="--spin:${turns}deg;--spin-mid:${turns / 2}deg"><div class="coinflip-face heads">HEADS</div><div class="coinflip-face tails">TAILS</div></div></div>
    <div class="coinflip-word" aria-live="polite"><b>${heads ? "HEADS" : "TAILS"}</b>${note}</div></div>`;
  document.body.append(layer);
  sound.uiTone?.(1400, 0.05, 0.08, "triangle", 1800);
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (done) return; done = true; layer.remove(); resolve(); };
    setTimeout(() => {
      layer.querySelector(".coinflip-word").classList.add("show");
      sound.uiTone?.(heads ? 988 : 330, 0.18, 0.12, "triangle", heads ? 1318 : 262);
      layer.addEventListener("click", finish);
      setTimeout(finish, 2400);
    }, 1650);
  });
}
