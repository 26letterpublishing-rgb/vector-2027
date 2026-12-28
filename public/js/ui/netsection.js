// "The Network" on a player's Network tab (Jason, 2026-12-04/05): up to 5 algorithm tasks, each with its Karma,
// Claim and More Info, and a countdown when timed. A modern app (Geocaching-inspired), a little glitchy, nothing
// like the Black Market. It gives away as little as possible: an unclaimed task shows its teaser, and More Info
// explains the nature of the task with no specific places or people (Jason, 2026-12-05).
// "Request Something" asks The Network for an outcome (100+ Karma). Styles: css/networktasks.css.
// view: engine/networktasks.js playerTasksView. act(op, fields) → Promise (the GM's computer, or Explore Features).
import { escapeHtml } from "./history.js";
import { networkEye } from "./networkeye.js";
import { skullPixels } from "./blackmarket.js";
import { taskPay, NET_RULES, DONE_TOO_SOON, doneTooSoon } from "../engine/networktasks.js";

const PIN = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>`;
const ui = { open: null, answering: null, answer: "", requesting: false, karma: NET_RULES.requestStep, text: "", soon: null };
let clockFn = () => 0;
// Black Market tasks (Jason, 2026-12-27; Black Market Task Preview 2.html): red on black, its own type and glitches.
// The GM ticks the box; they pay Karma or Yomi. A card tears its way in the first time it is seen.
const SKULL = skullPixels("#b3101c", "#ffd9dc"), SKULL_BACK = skullPixels("#ff1f2d", "#000");
const ARRIVE_MS = 750;
const seenAt = new Map();
function arriving(t) {
  if (t.status === "taken" || t.status === "expired") return "";
  if (!seenAt.has(t.id)) seenAt.set(t.id, Date.now());
  const age = Date.now() - seenAt.get(t.id);
  return age < ARRIVE_MS ? `animation:nwbmArrive ${ARRIVE_MS}ms steps(1) ${-age}ms both;` : "";
}
// (A redraw carries on where the glow and the arrival were.)
const glowDelay = () => `--nwbm-late:${-(Date.now() % 3600)}ms`;

export const clockText = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

function taskHTML(t, now) {
  const mine = t.status === "claimed" || t.status === "waiting";
  const gone = t.status === "taken" || t.status === "expired";
  const timer = t.endsAt != null && !gone ? `<span class="nw-pill nw-timer" data-nw-ends="${t.endsAt}">⏱ ${clockText(t.endsAt - now)}</span>` : "";
  const open = ui.open === t.id;
  const fade = gone && t.goneAt ? Math.max(0.15, Math.min(1, (t.goneAt - now) / NET_RULES.fadeMs)) : 1;
  let actions = "";
  if (t.status === "open") actions = `<button type="button" class="nw-btn ghost" data-nw-info="${t.id}">More Info</button><button type="button" class="nw-btn" data-nw="claim" data-id="${t.id}">Claim</button>`;
  else if (t.status === "claimed") actions = `<button type="button" class="nw-btn ghost" data-nw-info="${t.id}">More Info</button><button type="button" class="nw-btn" data-nw-done="${t.id}" ${t.claimedAt != null ? `data-claimed="${t.claimedAt}"` : ""} ${t.answer ? `data-asks="${t.answer}"` : ""}>Done</button>`;
  else if (t.status === "waiting") actions = `<span class="nw-wait">Verifying…</span>`;
  const info = open && !gone ? `<div class="nw-info">
      <p>${escapeHtml(t.info || t.teaser)}</p>
      ${t.requester ? `<p class="nw-requester">Requested by: <b>${escapeHtml(t.requester)}</b>${t.corporate ? " · corporate job, +15% Karma" : ""}</p>` : ""}
      ${t.next ? `<p class="nw-requester">Leads to: <b>${t.next.map(escapeHtml).join("</b> → <b>")}</b></p>` : ""}
      <div class="nw-row">${t.status === "open"
        ? `<button type="button" class="nw-btn ghost" data-nw="dismiss" data-id="${t.id}">Dismiss</button><button type="button" class="nw-btn" data-nw="claim" data-id="${t.id}">Claim</button>`
        : t.status === "claimed" ? `<button type="button" class="nw-btn ghost" data-nw="abandon" data-id="${t.id}">Abandon</button>` : ""}</div></div>` : "";
  const answer = ui.answering === t.id && t.status === "claimed"
    ? `<form class="nw-answer" data-nw-answer="${t.id}">${t.answer === "number"
      ? `<input type="number" inputmode="decimal" required aria-label="Your answer" placeholder="Number" value="${escapeHtml(ui.answer)}">`
      : `<input type="text" maxlength="200" required aria-label="Your answer" placeholder="Your report" value="${escapeHtml(ui.answer)}">`}<button type="submit" class="nw-btn">Send</button></form>` : "";
  const pay = taskPay(t), bm = Boolean(t.market);
  const card = `<article class="nw-task ${t.status} ${t.forYou ? "for-you" : ""} ${bm ? "nwbm" : ""}" style="opacity:${fade.toFixed(2)};${bm ? arriving(t) : ""}">
    ${bm ? `<div class="nwbm-back">${SKULL_BACK}</div><div class="nwbm-bar">BLACK MARKET<i></i></div>` : ""}${t.forYou ? `<div class="nw-foryou">JUST FOR YOU</div>` : ""}
    <div class="nw-head"><span class="${bm ? "nwbm-face" : "nw-pin"}">${bm ? SKULL : PIN}</span><p class="nw-teaser" data-text="${escapeHtml(mine ? t.text : t.teaser)}">${escapeHtml(mine ? t.text : t.teaser)}</p></div>
    <div class="nw-row"><span class="nw-pill nw-karma">${pay.unit === "Yomi" ? "¥" : "◆"} ${pay.amount} ${pay.unit}</span>${timer}<span class="nw-actions">${actions}</span></div>
    ${ui.soon === t.id ? `<p class="nw-soon" role="alert">${DONE_TOO_SOON}</p>` : ""}${answer}${info}
    ${gone ? `<div class="nw-stamp">${t.status === "taken" ? "CLAIMED" : "EXPIRED"}</div>` : ""}
  </article>`;
  return bm ? `<div class="nwbm-wrap" style="${glowDelay()}">${card}</div>` : card;
}

// A task that isn't real, drawn exactly like the others (ui/killtask.js).
export const fakeMarketTaskHTML = (t) => taskHTML(t, 0);

function requestHTML(r, karma, now) {
  // Network Discount: the player pays their share (r.rate) of the difference.
  const extra = r?.status === "price" ? Math.ceil(r.ask * (r.rate ?? 1)) - Math.ceil(r.paid * (r.rate ?? 1)) : 0;
  if (r?.status === "price") return `<div class="nw-request"><p>Your Algorithm requires <b>${extra}</b> more Karma.</p>
      <div class="nw-row"><button type="button" class="nw-btn ghost" data-nw-price="0">Refund</button><button type="button" class="nw-btn" data-nw-price="1" ${karma < extra ? "disabled" : ""}>Pay</button></div></div>`;
  if (r) return `<div class="nw-request"><p>Your Algorithm is underway.  Thanks for using The Network!  Please check back later.</p>
      ${r.status === "underway" && r.startedAt != null ? `<span class="nw-pill nw-timer" data-nw-since="${r.startedAt}">⏱ ${clockText(now - r.startedAt)}</span>` : ""}</div>`;
  if (!ui.requesting) return `<button type="button" class="nw-btn wide ghost" data-nw-request>Request Something</button>`;
  const k = ui.karma;
  return `<form class="nw-request" data-nw-request-form>
      <textarea maxlength="300" rows="3" placeholder="Describe the outcome." aria-label="What do you want?" data-nw-text>${escapeHtml(ui.text)}</textarea>
      <div class="nw-row"><span class="nw-stepper"><button type="button" data-nw-k="-1" aria-label="Less" ${k <= NET_RULES.requestStep ? "disabled" : ""}>−</button><b>${k} Karma</b><button type="button" data-nw-k="1" aria-label="More" ${k + NET_RULES.requestStep > karma ? "disabled" : ""}>+</button></span>
        <button type="button" class="nw-btn ghost" data-nw-request-cancel>Cancel</button><button type="submit" class="nw-btn" ${karma < k ? "disabled" : ""}>Send</button></div>
    </form>`;
}

// view: { tasks, request }. karma: the player's Karma. now: play-clock ms (the same clock as the timers).
export function netSectionHTML(view, { karma = 0, now = 0 } = {}) {
  const tasks = view?.tasks || [];
  const blanks = Math.max(0, NET_RULES.maxTasks - tasks.length);
  return `<section class="nw-app" aria-label="The Network">
    <header class="nw-top"><span class="nw-logo">${PIN}</span><b>The Network</b><span class="nw-live">${networkEye()}</span></header>
    <div class="nw-list">${tasks.map((t) => taskHTML(t, now)).join("")}${"<div class=\"nw-blank\"></div>".repeat(blanks)}</div>
    ${requestHTML(view?.request, karma, now)}
  </section>`;
}

// act(op, fields): send the tap. redraw(): draw the tab again. clock(): play-clock ms now.
export function bindNetSection(root, { act, redraw, clock }) {
  clockFn = clock;
  const box = root.querySelector(".nw-app");
  if (!box) return;
  const go = (op, fields) => Promise.resolve(act(op, fields)).catch(() => {}).finally(redraw);
  box.querySelectorAll("[data-nw]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.nw !== "claim") ui.open = null;
    go(b.dataset.nw, { id: b.dataset.id });
  }));
  box.querySelectorAll("[data-nw-info]").forEach((b) => b.addEventListener("click", () => { ui.open = ui.open === b.dataset.nwInfo ? null : b.dataset.nwInfo; redraw(); }));
  // A task that asks for a number or a report opens a box for it first.
  // Done in the first 60 seconds after Claim is refused (the GM's computer checks too).
  box.querySelectorAll("[data-nw-done]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.claimed && doneTooSoon({ claimedAt: Number(b.dataset.claimed) }, clockFn())) {
      const id = b.dataset.nwDone;
      ui.soon = id; ui.answering = null; redraw();
      setTimeout(() => { if (ui.soon === id) { ui.soon = null; redraw(); } }, 3000);
      return;
    }
    if (b.dataset.asks) { ui.answer = ""; ui.answering = ui.answering === b.dataset.nwDone ? null : b.dataset.nwDone; redraw(); return; }
    go("done", { id: b.dataset.nwDone });
  }));
  box.querySelectorAll("[data-nw-answer]").forEach((f) => {
    // A redraw (another task, a message) keeps what's typed, with the cursor at the end.
    const input = f.querySelector("input");
    input.addEventListener("input", () => { ui.answer = input.value; });
    input.focus();
    try { input.setSelectionRange(input.value.length, input.value.length); } catch { /* number boxes have no cursor to set */ }
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const answer = f.querySelector("input").value.trim();
      if (!answer) return;
      ui.answering = null; ui.answer = "";
      go("done", { id: f.dataset.nwAnswer, answer });
    });
  });
  box.querySelector("[data-nw-request]")?.addEventListener("click", () => { ui.requesting = true; redraw(); });
  box.querySelector("[data-nw-request-cancel]")?.addEventListener("click", () => { ui.requesting = false; ui.caret = null; redraw(); });
  const wish = box.querySelector("[data-nw-text]");
  if (wish) {
    const at = () => { ui.caret = document.activeElement === wish ? [wish.selectionStart, wish.selectionEnd] : null; };
    wish.addEventListener("input", () => { ui.text = wish.value; at(); });
    for (const type of ["keyup", "pointerup", "focus"]) wish.addEventListener(type, at);
    wish.addEventListener("blur", () => { if (wish.isConnected) ui.caret = null; }); // (not when a redraw takes the box away)
    if (ui.caret) { const [a, b] = ui.caret; wish.focus(); wish.setSelectionRange(a, b); }
  }
  box.querySelectorAll("[data-nw-k]").forEach((b) => b.addEventListener("click", () => { ui.karma = Math.max(NET_RULES.requestStep, ui.karma + Number(b.dataset.nwK) * NET_RULES.requestStep); redraw(); }));
  box.querySelector("[data-nw-request-form]")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!ui.text.trim()) return;
    const fields = { text: ui.text.trim(), karma: ui.karma };
    ui.requesting = false; ui.caret = null; ui.text = ""; ui.karma = NET_RULES.requestStep;
    go("request", fields);
  });
  box.querySelectorAll("[data-nw-price]").forEach((b) => b.addEventListener("click", () => go("price", { pay: b.dataset.nwPrice === "1" })));
}

// Countdowns and the request's count-up tick every second wherever the section is on screen.
setInterval(() => {
  const els = document.querySelectorAll("[data-nw-ends], [data-nw-since]");
  if (!els.length) return;
  const now = clockFn();
  for (const el of els) el.textContent = `⏱ ${clockText(el.dataset.nwEnds ? Number(el.dataset.nwEnds) - now : now - Number(el.dataset.nwSince))}`;
}, 1000);

// The algorithm glitches (Jason, 2026-12-05: "Make sure the text glitches here and there. On rare occasions mimic
// the Black Market font"). Every few seconds one bit of text tears, scrambles or flickers for a moment; about one
// glitch in ten turns it into the Black Market's green terminal type, and now and then the whole app does.
// Off with reduced motion. Styles: .nw-g-* in css/networktasks.css.
const GLYPHS = "▓▒░█▚▞#%&@$*/\<>01";
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function scramble(el, ms) {
  const orig = el.textContent;
  const chars = [...orig];
  const n = Math.max(1, Math.round(chars.length * (0.15 + Math.random() * 0.25)));
  for (let i = 0; i < n; i++) { const k = Math.floor(Math.random() * chars.length); if (chars[k] !== " ") chars[k] = pick(GLYPHS); }
  el.textContent = chars.join("");
  setTimeout(() => { if (el.isConnected) el.textContent = orig; }, ms);
}
const calm = () => document.hidden || document.body.classList.contains("reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches;
function glitchOnce() {
  const app = document.querySelector(".nw-app");
  if (!app || calm()) return;
  if (Math.random() < 0.04) { // the whole app, for a blink
    app.classList.add("nw-g-bm");
    setTimeout(() => app.classList.remove("nw-g-bm"), 350 + Math.random() * 450);
    return;
  }
  const els = [...app.querySelectorAll(".nw-top b, .nw-teaser, .nw-info p, .nw-pill, .nw-request p, .nw-btn.wide")].filter((e) => !e.closest(".nw-answer, .nwbm"));
  if (!els.length) return;
  const el = pick(els);
  const ms = 120 + Math.random() * 380;
  const kind = Math.random() < 0.1 ? "bm" : pick(["tear", "tear", "flicker", "scramble"]);
  if (kind === "scramble" && !el.children.length && !el.matches("[data-nw-ends], [data-nw-since]")) scramble(el, ms);
  const cls = `nw-g-${kind === "scramble" ? "tear" : kind}`;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), kind === "bm" ? ms + 400 : ms);
}
(function loop() { glitchOnce(); setTimeout(loop, 1200 + Math.random() * 2800); })();
// A Black Market task's own: a little more often, red only (no giant skull, no green type; Jason, 2026-12-27).
function marketGlitch() {
  const cards = [...document.querySelectorAll(".nwbm:not(.taken):not(.expired)")];
  if (!cards.length || calm()) return;
  const card = pick(cards);
  const ms = 150 + Math.random() * 350;
  const show = (el, cls) => { el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); };
  if (Math.random() < 0.18) return show(card.parentElement, "nwbm-g-slip");
  const el = pick([...card.querySelectorAll(".nw-teaser, .nw-pill, .nwbm-face, .nw-info p")]);
  if (el.matches("p") && !el.children.length && Math.random() < 0.4) scramble(el, ms);
  show(el, "nwbm-g-tear");
}
(function loop() { marketGlitch(); setTimeout(loop, 900 + Math.random() * 1700); })();
