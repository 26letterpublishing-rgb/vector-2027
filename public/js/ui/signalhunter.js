// Signal Hunter hacks on the player's phone (Jason, 2026-12-07): Read Receipts and Leaked Script.
// They sit in the Inbox panel (duel.html #shHack, above "Messages with the GM"), only for a player
// who owns one of them. The GM's computer checks each use (net/lobby.js sendSignal / readReceipts /
// leakScript; rules in engine/signalhunter.js) and sends "sh-state", "sh-leak" and "sh-error", which
// LobbyGuest passes on as a "vector:signal" event. Terminal look in magenta (red is for game-wide pauses).
import { $, lobbyClient } from "../main.js";
import { ownsAbility } from "../engine/abilities.js";
import { READ_RECEIPTS, LEAKED_SCRIPT } from "../engine/signalhunter.js";
import { formatCountdown } from "../engine/playclock.js";
import { openModal, showNotice, confirmBox } from "./playerui.js";
import { escapeHtml } from "./history.js";

const MAGENTA = "#ff3fa4";
const leakKey = () => `vector.leak.${lobbyClient?.code}.${lobbyClient?.playerId}`;
const savedLeak = () => { try { return JSON.parse(localStorage.getItem(leakKey()) || "null"); } catch { return null; } };

function msLeft() {
  const st = lobbyClient?.signal;
  const now = lobbyClient?.clockMs;
  if (!st || st.rrUntil == null || now == null) return 0;
  return Math.max(0, st.rrUntil - now);
}

function threadsHTML(threads) {
  if (!threads.length) return `<div class="sh-line dim">no other players in this room.</div>`;
  return threads.map((t) => `<details class="sh-thread" open><summary>${escapeHtml(t.name)} ⇄ GM <small>${t.msgs.length} msg${t.msgs.length === 1 ? "" : "s"}</small></summary>
    ${t.msgs.length ? t.msgs.map((m) => `<div class="sh-msg ${m.from}"><small>${m.from === "gm" ? "GM" : escapeHtml(t.name)}</small>${escapeHtml(m.text)}${m.file ? `<i>[file: ${escapeHtml(m.file)}]</i>` : ""}</div>`).join("") : `<div class="sh-line dim">no messages.</div>`}</details>`).join("");
}

export function renderSignal() {
  const box = $("shHack");
  if (!box) return;
  const c = lobbyClient?.character;
  const rr = ownsAbility(c, READ_RECEIPTS);
  const leak = ownsAbility(c, LEAKED_SCRIPT);
  if (!c || !(rr || leak)) { box.innerHTML = ""; box.hidden = true; return; }
  box.hidden = false;
  const st = lobbyClient.signal || {};
  const left = msLeft();
  const last = savedLeak();
  const rrHTML = !rr ? "" : left > 0
    ? `<div class="sh-line live">READ RECEIPTS :: tapped · <span data-sh-left>${formatCountdown(left)}</span> left</div><div class="sh-threads">${threadsHTML(st.threads || [])}</div>`
    : st.rrUsed
      ? `<div class="sh-line dim">READ RECEIPTS :: used this session</div>`
      : `<button type="button" class="sh-btn" data-sh-rr>&gt; Read Receipts</button><div class="sh-line dim">every other player's Inbox, 1 hour. they aren't told.</div>`;
  const leakHTML = !leak ? "" : `${st.leakUsed
    ? `<div class="sh-line dim">LEAKED SCRIPT :: used this session</div>`
    : `<button type="button" class="sh-btn" data-sh-leak>&gt; Leaked Script</button><div class="sh-line dim">a patch of the GM's notes for this chapter.</div>`}${last ? `<button type="button" class="sh-btn small" data-sh-last>&gt; reopen last leak</button>` : ""}`;
  box.innerHTML = `<div class="sh-term"><div class="sh-head">&gt; signal_hunter</div>${rrHTML}${leakHTML}</div>`;
  box.querySelector("[data-sh-rr]")?.addEventListener("click", () => confirmBox({
    kicker: "Read Receipts", title: "Tap every Inbox?", text: "For 1 hour of play time you read every message between the other players and the GM. Once per session.",
    yes: "Hack in", color: MAGENTA,
    onYes: () => lobbyClient.readReceipts().catch(() => showNotice("Not sent", "The GM's computer isn't reachable right now. Try again in a moment.", MAGENTA)),
  }));
  box.querySelector("[data-sh-leak]")?.addEventListener("click", () => confirmBox({
    kicker: "Leaked Script", title: "Pull the GM's notes?", text: "Once per session.", yes: "Pull", color: MAGENTA,
    onYes: () => lobbyClient.leakScript().catch(() => showNotice("Not sent", "The GM's computer isn't reachable right now. Try again in a moment.", MAGENTA)),
  }));
  box.querySelector("[data-sh-last]")?.addEventListener("click", () => { const l = savedLeak(); if (l) showLeak(l); });
}

// The leaked patch: readable words, readable check chips, and static for the rest.
export function leakHTML(leak) {
  return (leak.lines || []).map((line) => `<div class="sh-leak-line">${line.map((t) => (t.check != null
    ? `<span class="sh-chip">${escapeHtml(t.check)}</span>`
    : t.text != null ? `<span>${escapeHtml(t.text)}</span>` : `<span class="sh-noise">${escapeHtml(t.noise || "▒")}</span>`)).join(" ")}</div>`).join("");
}
function showLeak(leak) {
  const { layer, close } = openModal(`
    <div class="confirm-card pop-in sh-leak-card" style="--attr:${MAGENTA}" role="dialog" aria-label="Leaked Script">
      <div class="kicker">leaked script · ${leak.readable} of ${leak.words} words readable</div>
      <div class="sh-leak">${leakHTML(leak)}</div>
      <div class="confirm-actions"><button class="menu-btn primary" data-ok type="button">Close</button></div>
    </div>`);
  layer.querySelector("[data-ok]").addEventListener("click", close);
}

addEventListener("vector:signal", (e) => {
  const msg = e.detail || {};
  if (msg.type === "sh-leak") {
    try { localStorage.setItem(leakKey(), JSON.stringify({ lines: msg.lines, words: msg.words, readable: msg.readable })); } catch { /* storage blocked */ }
    showLeak(msg);
  } else if (msg.type === "sh-error") showNotice("Signal Hunter", String(msg.text || ""), MAGENTA);
  renderSignal();
});
$("inboxBtn")?.addEventListener("click", () => renderSignal());
// The countdown while the Inbox is open; when the hour runs out the threads go away.
let wasLive = false;
setInterval(() => {
  const live = msLeft() > 0;
  if (!$("inboxPanel")?.classList.contains("open")) { wasLive = live; return; }
  const el = $("shHack")?.querySelector("[data-sh-left]");
  if (live && el) el.textContent = formatCountdown(msLeft());
  if (live !== wasLive) renderSignal();
  wasLive = live;
}, 1000);
