// Hallucination #35 (Jason, 2026-12-28): the Network Profile says "Vector Score: 0%. You are completely predictable." and
// names the player's next action. A tap on the profile gets an answer; three rounds, no line twice; then it's over.
// Approved preview: "03 Other Resources/Predictable Hallucination Preview.html". Styles: .np-next in css/hallucinations.css.
import { scoreLook } from "../engine/network.js";

export const PREDICTIONS = ["You will tap this to see if it does something.", "You will scroll down. Then back up.", "You will hesitate.", "You will show this to the person next to you.",
  "You will look up at the G.M.", "You will read this line twice.", "You will put the phone down. You will pick it up again."];
export const ANSWERS = ["As predicted.", "We knew.", "You took 0.4 seconds longer than usual.", "That was your second choice."];
export const ROUNDS = 3;
const TYPE_MS = 24, ANSWER_MS = 1700;

export function drawLines(list, n, rng = Math.random) {
  const left = [...list], out = [];
  while (out.length < n && left.length) out.push(left.splice(Math.floor(rng() * left.length), 1)[0]);
  return out;
}
// { patch(card), stop() }: patch puts it on a profile card (again, after a redraw). onEnd: the last answer has been read, or stop().
export function predictable(onEnd) {
  const says = drawLines(PREDICTIONS, ROUNDS), answers = drawLines(ANSWERS, ROUNDS);
  let round = 0, ready = false, answering = false, text = "", box = null, typing = 0, pause = 0, over = false;
  const paint = () => {
    if (!box?.isConnected) return;
    box.classList.toggle("after", answering);
    box.querySelector("b").textContent = text;
  };
  const type = (line, done = () => {}) => {
    clearInterval(typing); text = "";
    typing = setInterval(() => {
      text = line.slice(0, text.length + 1); paint();
      if (text.length >= line.length) { clearInterval(typing); done(); }
    }, TYPE_MS);
  };
  const ask = () => { answering = false; ready = true; type(says[round]); };
  const stop = () => { if (over) return; over = true; clearInterval(typing); clearTimeout(pause); onEnd(); };
  const tap = () => {
    if (!ready || over) return;
    ready = false; answering = true;
    type(answers[round], () => { pause = setTimeout(() => { round += 1; if (round < ROUNDS) ask(); else stop(); }, ANSWER_MS); });
  };
  ask();
  return {
    patch(card) {
      const score = card.querySelector(".np-score"), caption = card.querySelector(".np-caption");
      if (over || !score || !caption || card.querySelector(".np-next")) return;
      // (a new element: the profile's own glitches keep putting the real number back in the old one)
      const zero = document.createElement("div");
      zero.className = "np-score"; zero.style.setProperty("--vs", scoreLook(0).color);
      zero.innerHTML = "Vector Score: <b>0%</b>";
      score.replaceWith(zero);
      box = document.createElement("div");
      box.className = "np-next";
      box.innerHTML = "<p>You are completely predictable.</p><small>NEXT ACTION</small><b></b>";
      caption.replaceWith(box);
      card.addEventListener("click", tap);
      paint();
    },
    stop,
  };
}
