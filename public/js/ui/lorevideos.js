// The Lore Videos on a player's screen (rules: engine/lorevideos.js): the full-screen player with Skip, and the inbox
// dropdown. The video is YouTube's own player, told what to do by messages, so none of YouTube's code runs in the app.
// Styles: css/lorevideos.css.
import { inboxVideos, videoLength } from "../engine/lorevideos.js";
import { escapeHtml } from "./history.js";

// The newest episode that has played for this player, kept on this device too (the GM's computer has it as well).
// `who` = the room and the player.
const key = (who) => `vector.loreVideos.${who}`;
export function seenHere(who) { try { return Number(localStorage.getItem(key(who))) || 0; } catch { return 0; } }
export function markSeen(who, n) { try { if (n > seenHere(who)) localStorage.setItem(key(who), String(n)); } catch { /* storage may be blocked */ } }
// The inbox's dot, until the inbox is opened.
export const loreUnread = (who) => { try { return localStorage.getItem(`${key(who)}.new`) === "1"; } catch { return false; } };
export const setLoreUnread = (who, on) => { try { if (on) localStorage.setItem(`${key(who)}.new`, "1"); else localStorage.removeItem(`${key(who)}.new`); } catch { /* storage may be blocked */ } };

let open = null; // { close }
export const videoOpen = () => Boolean(open);
export const closeLoreVideo = () => open?.close("stopped");

// Plays one video. auto: it opened by itself (the button says Skip); otherwise the player chose it (Close).
// onSkipAll: more are waiting after this one, so there's a Skip all button too. onClose(why): "stopped" when the game
// needed the screen, else "done".
export function playLoreVideo(video, { auto = false, onClose, onSkipAll = null } = {}) {
  open?.close();
  const layer = document.createElement("div");
  layer.className = "lore-layer";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-modal", "true");
  layer.setAttribute("aria-label", `Episode ${video.n}: ${video.title}`);
  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.yt)}?enablejsapi=1&autoplay=1&playsinline=1&rel=0&origin=${encodeURIComponent(location.origin)}`;
  layer.innerHTML = `
    <div class="lore-bar"><span><small>Episode ${video.n}</small>${escapeHtml(video.title)}</span><span class="lore-btns">${onSkipAll ? `<button type="button" class="lore-skip-all">Skip all</button>` : ""}<button type="button" class="lore-skip">${auto ? "Skip ▸▸" : "Close ×"}</button></span></div>
    <div class="lore-frame"><iframe title="Episode ${video.n}: ${escapeHtml(video.title)}" src="${src}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
      <button type="button" class="lore-sound" hidden>🔊 Tap for sound</button></div>`;
  const frame = layer.querySelector("iframe");
  const soundBtn = layer.querySelector(".lore-sound");
  const ORIGIN = "https://www.youtube-nocookie.com";
  const tell = (func, args = []) => frame.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), ORIGIN);
  let played = false, fallback = 0, done = false;
  const hello = setInterval(() => frame.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1 }), ORIGIN), 250);
  const onMessage = (e) => {
    if (e.source !== frame.contentWindow || e.origin !== ORIGIN) return;
    let d; try { d = JSON.parse(e.data); } catch { return; }
    clearInterval(hello);
    const state = d.event === "onStateChange" ? d.info : d.info?.playerState;
    if (state === 1) played = true;
    if (state === 0 && played) { close(); return; } // it's over
    // Phones don't let a video start with sound until the screen is touched: start it muted and offer the sound.
    if (!fallback) fallback = setTimeout(() => { if (played || done) return; tell("mute"); tell("playVideo"); soundBtn.hidden = false; }, 2000);
  };
  const close = (why = "done") => {
    if (done) return;
    done = true; open = null;
    clearInterval(hello); clearTimeout(fallback);
    removeEventListener("message", onMessage); document.removeEventListener("keydown", onKey, true);
    layer.remove(); // the video stops with it
    onClose?.(why);
  };
  const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  addEventListener("message", onMessage);
  document.addEventListener("keydown", onKey, true);
  soundBtn.addEventListener("click", () => { tell("unMute"); tell("setVolume", [100]); tell("playVideo"); soundBtn.hidden = true; });
  layer.querySelector(".lore-skip").addEventListener("click", () => close());
  layer.querySelector(".lore-skip-all")?.addEventListener("click", () => { onSkipAll(); close(); });
  document.body.append(layer);
  layer.querySelector(".lore-skip").focus({ preventScroll: true });
  open = { close };
  return open;
}

// Plays every episode in the list, in order. onShown(n): that one started (or was skipped with Skip all). onDone: all over.
export function playLoreQueue(list, { onShown, onDone } = {}) {
  const [v, ...rest] = list;
  if (!v) { onDone?.(); return; }
  let left = rest;
  onShown?.(v.n);
  playLoreVideo(v, {
    auto: true,
    onSkipAll: rest.length ? () => { for (const r of rest) onShown?.(r.n); left = []; } : null,
    onClose: (why) => (why === "stopped" ? onDone?.() : playLoreQueue(left, { onShown, onDone })),
  });
}

// The inbox: one line that opens to every video unlocked so far. Nothing at all before the first.
export function loreBoxHTML(seen, { opened = false, list } = {}) {
  const all = inboxVideos(seen, list);
  if (!all.length) return "";
  return `<details class="lore-box" ${opened ? "open" : ""}><summary><span class="lore-arrow" aria-hidden="true">▸</span>Lore Videos<span class="lore-count">${all.length}</span></summary>
    <div class="lore-list">${all.map((v) => `<button type="button" data-lore="${v.n}"><span class="lore-play" aria-hidden="true">▶</span><span class="lore-name"><small>Episode ${v.n}</small>${escapeHtml(v.title)}</span><time>${videoLength(v.seconds)}</time></button>`).join("")}</div></details>`;
}
export function wireLoreBox(root, seen, { onClose, list } = {}) {
  root.querySelectorAll("[data-lore]").forEach((b) => b.addEventListener("click", () => {
    const v = inboxVideos(seen, list).find((x) => x.n === Number(b.dataset.lore));
    if (v) playLoreVideo(v, { onClose });
  }));
}
