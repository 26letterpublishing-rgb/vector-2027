// "Campaign Ends" (Jason, 2026-12-16): the end credits of a campaign. A black screen, green text, the title
// screen's easter-egg song (the Vector Theme), and the credits rolling while it plays:
//   ROOM [code] → the cast ("Derek Mercer / played by Jason", the characters and the names their players typed) →
//   the GM's own NPCs → "Directed by the GM" → "Presented by" with the 26 Letter Publishing mark → "Thanks for
//   playing" – Zombiemouse, the last line (Jason, 2026-12-16) → the 8-bit VECTOR logo forms and rises, "Escape the
//   Network" types under it → at the song's bass drop the screen goes red, the logo turns into the vector logo and
//   the screen shakes, as in the title screen easter egg.
// *Mine: the title screen's glitch characters drift in the dark and flash on the song's beat; scanlines and a
// slow flicker; each name decodes out of glitch characters as it reaches the middle; a Network ID and Vector
// Score tag under each character; a CAMPAIGN RECORD (play time, Milestones, the in-game dates) before the
// director; the logo tears once as it settles. Skip at any time. Preview: end-credits-preview.html (not wired in).
import { sound } from "./sound.js";
import { GIB, MARK_PATH, logoCanvas } from "./terminal.js";
import { serverNow, syncServerTime } from "../net/servertime.js";

const SONG_URL = new URL("../../assets/music/vector-theme.m4a", import.meta.url).href;
// The song is 5.8 MB: one download, shared, started as early as possible (the GM's Campaign Ends warning calls
// this), so the music doesn't come in late on a slow connection (Jason, 2026-12-17).
// songLoad: bytes in so far and the file's size (the loading screen's bar).
let songBytes = null;
export const songLoad = { got: 0, total: 0 };
// Starting together (Jason, 2026-12-17): the GM's Roll credits names a moment on the server's clock this far ahead
// (ms); every screen loads the song meanwhile and starts at that moment. A screen that's late joins at the same spot
// as the others. *4 s.
export const CREDITS_SYNC_LEAD = 4000;
export function preloadEndCreditsSong() {
  songBytes ??= fetch(SONG_URL).then(async (r) => {
    if (!r.ok) throw new Error(r.status);
    songLoad.got = 0; songLoad.total = Number(r.headers.get("content-length")) || 0;
    if (!r.body?.getReader) return r.arrayBuffer();
    const reader = r.body.getReader(), chunks = [];
    for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); songLoad.got += value.length; }
    const all = new Uint8Array(songLoad.got);
    let at = 0; for (const c of chunks) { all.set(c, at); at += c.length; }
    return all.buffer;
  }).catch((e) => { songBytes = null; throw e; });
  return songBytes;
}
// The preview's "slow connection" test: forget the downloaded song so the next roll fetches it again.
export function forgetEndCreditsSong() { songBytes = null; songLoad.got = songLoad.total = 0; }
export const END_CREDITS = {
  songSec: 239,        // the Vector Theme is 3:59
  crossSec: 15,        // Jason (2026-12-16): a line takes "about 15 seconds" from the bottom edge to leaving the top
  logoAfter: 5,        // the VECTOR logo starts to rise this long after Thanks for playing reaches the middle
  // The bass drop: song time 1:20, where the title screen easter egg goes bright red. The logo must start rising at
  // least dropGap before it, so a long list (lots of NPCs) rolls faster to make it (Jason: "a failsafe ... so that the
  // base drop can't happen too early"). *Up to maxSpeedUp times the normal pace; past that, the next of the easter
  // egg's big hits that leaves the time takes the drop's place.
  maxSpeedUp: 2.5,
  drops: [80, 87, 93.75, 100.25, 107.25, 114],
  dropGap: 16,
  // the easter egg's later shakes after 1:20 (song time, strength)
  shakes: [[87, 1], [93.75, 1], [100.25, 1], [107.25, 1], [114, 1], [181.5, 0.6], [183, 0.6], [185, 0.6], [188, 0.6], [190, 0.6], [195, 0.6], [202, 0.6], [208.75, 0.6], [212, 0.6]],
  fadeSec: 236,        // everything fades to black
  bpm: 143.5,          // the song's beat (as in ui/titlesong.js)
};
const GREEN = "#4ade80";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const gib = () => GIB[Math.floor(Math.random() * GIB.length)];
const LOGO_SVG = `<svg class="ec-logo" viewBox="-30 -57 593 203" aria-label="VECTOR"><defs><mask id="ecCut" maskUnits="userSpaceOnUse" x="-40" y="-40" width="200" height="200"><rect x="-40" y="-40" width="200" height="200" fill="#fff"/><path d="M43.2 60 L44.9 60 L48.9 133 L47.1 133 Z" fill="#000"/></mask></defs><g fill="${GREEN}" fill-rule="evenodd" transform="skewX(-10)"><g transform="translate(-6 -30) skewX(-18) scale(1.3)"><g mask="url(#ecCut)"><path d="M-8 -16 L26 2 L44 66 L64 4 L96 -8 L58 102 L48 132 L38 102 Z"/></g><path d="M-8 -16 L96 -8 L89.6 -5.6 L-3.46 -13.6 Z"/></g><path transform="translate(92 0)" d="M2 0 L92 -4 L84 20 L34 22 L32 40 L70 38 L64 60 L30 62 L28 78 L84 76 L76 100 L-6 102 Z"/><path transform="translate(184 0)" d="M8 0 L92 -4 L84 22 L36 24 L28 76 L76 74 L68 100 L-4 102 Z"/><path transform="translate(276 0)" d="M-6 -2 L102 -16 L90 14 L62 16 L52 102 L42 136 L30 104 L36 18 L6 20 Z"/><g transform="translate(368 0) skewX(10)"><circle cx="36" cy="51" r="53"/></g><path transform="translate(460 0)" d="M0 0 L80 -8 L98 10 L90 46 L72 56 L106 128 L68 104 L46 62 L32 63 L26 106 L-8 118 Z M36 20 L72 16 L68 40 L34 43 Z"/></g></svg>`;
const MARK_SVG = `<svg class="ec-mark" viewBox="-1 -1 373 374" aria-hidden="true"><path d="${MARK_PATH}" fill="${GREEN}" fill-rule="evenodd"/></svg>`;

const CSS = `
.ec { position: fixed; inset: 0; z-index: 2400; background: #000; box-shadow: 0 0 0 80px #000; color: ${GREEN}; overflow: hidden; cursor: default;
  font: 16px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, "Cascadia Mono", monospace; animation: ecIn 1.2s ease-out both; }
@keyframes ecIn { from { opacity: 0; } }
.ec.out { transition: opacity 2.5s; opacity: 0; }
.ec::after { content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 5;
  background: repeating-linear-gradient(0deg, rgba(0,0,0,.35) 0 1px, transparent 1px 3px), radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.75));
  animation: ecFlicker 6s steps(1) infinite; }
@keyframes ecFlicker { 0%, 100% { opacity: 1; } 41% { opacity: .8; } 42% { opacity: 1; } 77% { opacity: .9; } 78% { opacity: 1; } }
.ec-g { position: absolute; z-index: 1; pointer-events: none; color: #1f7442; font-size: var(--s, 16px); opacity: 0; animation: ecG var(--life, 1.6s) ease-out forwards; }
.ec-g.hot { color: #7fffb0; text-shadow: 0 0 8px ${GREEN}; }
@keyframes ecG { 10% { opacity: 1; } 100% { opacity: 0; } }
.ec-roll { position: absolute; left: 0; right: 0; top: 0; z-index: 2; text-align: center; will-change: transform; }
.ec-block { padding: 0 20px; }
.ec-room { font-size: clamp(30px, 8vw, 64px); letter-spacing: .2em; text-shadow: 0 0 18px rgba(74,222,128,.6); }
.ec-room small { display: block; font-size: 12px; letter-spacing: .5em; color: #7fb895; }
.ec-head { font-size: 12px; letter-spacing: .5em; color: #7fb895; margin-bottom: 26px; }
.ec-head::before, .ec-head::after { content: " ── "; color: #1f7442; letter-spacing: 0; }
.ec-person { margin: 0 auto 26px; display: flex; align-items: center; justify-content: center; gap: 14px; }
.ec-person .ec-who { text-align: left; }
/* The Network ID picture beside each PC (Jason, 2026-12-16): fades in as the name comes up, out as it leaves. */
.ec-pic { width: 64px; height: 64px; flex: none; border-radius: 10px; border: 1px solid #1f7442; object-fit: cover; background: #04110a;
  box-shadow: 0 0 14px rgba(74,222,128,.35); opacity: 0; }
.ec-npc { margin: 0 0 10px !important; }
.ec-name { font-size: clamp(22px, 6vw, 34px); font-weight: 700; color: #d6ffe3; text-shadow: 0 0 14px rgba(74,222,128,.55); letter-spacing: .04em; }
.ec-by { font-size: 14px; color: #9bd8b0; letter-spacing: .12em; }
.ec-by b { color: ${GREEN}; font-weight: 700; }
.ec-tag { font-size: 10.5px; color: #2a9152; letter-spacing: .25em; margin-top: 2px; }
.ec-npc { font-size: 20px; color: #c6f6d5; margin: 0 0 14px; }
.ec-rec { display: grid; grid-template-columns: auto auto; gap: 6px 22px; justify-content: center; font-size: 14px; color: #9bd8b0; }
.ec-rec b { color: #d6ffe3; text-align: left; }
.ec-rec span { text-align: right; letter-spacing: .14em; color: #2a9152; font-size: 12px; align-self: center; }
.ec-dir { font-size: 14px; letter-spacing: .3em; color: #9bd8b0; }
.ec-dir b { display: block; margin-top: 6px; font-size: clamp(24px, 6vw, 36px); letter-spacing: .08em; color: #d6ffe3; text-shadow: 0 0 14px rgba(74,222,128,.55); }
.ec-pres { font-size: 12px; letter-spacing: .5em; color: #7fb895; }
.ec-mark { width: 110px; height: 110px; display: block; margin: 16px auto 10px; filter: drop-shadow(0 0 10px rgba(74,222,128,.5)); }
.ec-co { font-size: 15px; letter-spacing: .3em; color: #c6f6d5; }
.ec-end { position: absolute; inset: 0; z-index: 3; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; pointer-events: none; }
.ec-logobox { display: grid; place-items: center; opacity: 0; transform: translateY(55vh); filter: drop-shadow(0 0 18px rgba(74,222,128,.55)); transition: filter .35s ease-out; }
.ec-logobox.up { transition: transform 9s cubic-bezier(.15,.7,.2,1), opacity 3s, filter .35s ease-out; transform: none; opacity: 1; }
.ec-logobox canvas { display: block; }
.ec-logobox .ec-logo { width: min(84vw, 560px); height: auto; display: none; }
.ec-logobox.vec canvas { display: none; }
.ec-logobox.vec .ec-logo { display: block; }
.ec-logobox.tear { animation: ecTear .5s steps(2) 1; }
/* the beat pulse (Jason, 2026-12-16: "about 20% more transparent") */
.ec-logobox.beat { transition: none; filter: drop-shadow(0 0 34px rgba(127,255,176,.76)) brightness(1.144); }
/* The drop (Jason, 2026-12-16): red like the easter egg. *The flash is 10% short of pure red, as there. */
.ec-red, .ec-flash { position: absolute; inset: 0; pointer-events: none; opacity: 0; }
.ec-red { z-index: 0; background: radial-gradient(ellipse at center, rgba(255,40,40,.55), rgba(120,0,0,.35) 60%, rgba(40,0,0,.2)); }
.ec-flash { z-index: 4; background: rgb(255,26,26); }
.ec.red .ec-logobox { filter: drop-shadow(0 0 22px rgba(255,59,59,.8)); }
.ec.red .ec-logobox.beat { filter: drop-shadow(0 0 40px rgba(255,120,120,.8)) brightness(1.16); }
.ec.red .ec-logo g { fill: #ff3b3b; }
.ec.red .ec-tagline { color: #ff9a9a; }
.ec.red .ec-g { color: #7a1f1f; }
.ec.red .ec-g.hot { color: #ffb0b0; text-shadow: 0 0 8px #ff3b3b; }
.ec.red .ec-skip { color: #a33; border-color: #4a1f1f; }
.ec-g.big { font-weight: 700; }
@keyframes ecTear { 0% { transform: translateX(-12px); filter: drop-shadow(4px 0 #ff3fa4) drop-shadow(-4px 0 #3ff0ff); } 50% { transform: translateX(9px); } 100% { transform: none; } }
.ec-tagline { font-size: clamp(13px, 3.4vw, 20px); letter-spacing: .55em; color: #9bd8b0; min-height: 1.5em; }
.ec-thx .t { font-size: clamp(26px, 7vw, 46px); color: #d6ffe3; text-shadow: 0 0 18px rgba(74,222,128,.6); letter-spacing: .06em; }
.ec-thx .z { margin-top: 10px;  font-size: clamp(15px, 4vw, 22px); letter-spacing: .3em; color: ${GREEN}; }
.ec-skip { position: absolute; right: 14px; bottom: 14px; z-index: 6; font: 12px ui-monospace, Consolas, monospace; letter-spacing: .2em; color: #2a9152;
  background: transparent; border: 1px solid #1f4a31; border-radius: 8px; padding: 7px 12px; cursor: pointer; opacity: .55; }
.ec-skip:hover { opacity: 1; color: ${GREEN}; }
/* Loading screen (Jason, 2026-12-17): the credits wait for the song, so they start together. */
.ec-load { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-50%); z-index: 3; text-align: center; letter-spacing: .4em;
  font-size: 13px; color: #7fb895; opacity: 0; transition: opacity .5s; pointer-events: none; }
.ec-load.on { opacity: 1; }
.ec-load .bar { margin-top: 14px; letter-spacing: .12em; font-size: 15px; color: ${GREEN}; text-shadow: 0 0 10px rgba(74,222,128,.5); white-space: pre; }
.ec-load .bar i { font-style: normal; color: #1f4a31; text-shadow: none; }
.ec-load .dots::after { content: ""; animation: ecDots 1.2s steps(4) infinite; }
@keyframes ecDots { 25% { content: "."; } 50% { content: ".."; } 75% { content: "..."; } }
.ec.soft .ec-g, .ec.soft::after { animation: none !important; }
`;
let styled = false;
function addStyle() {
  if (styled) return;
  styled = true;
  const s = document.createElement("style");
  s.textContent = CSS;
  document.head.append(s);
}
const noFlashSetting = () => { try { return localStorage.getItem("vector.noFlash") === "1"; } catch { return false; } };

// Decode a line out of glitch characters (letters settle left to right).
function decode(el, ms = 900) {
  const real = el.dataset.text ?? el.textContent;
  el.dataset.text = real;
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / ms);
    el.textContent = [...real].map((ch, i) => (ch === " " || i / real.length < p ? ch : gib())).join("");
    if (p < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// Type a line letter by letter.
function typeLine(el, text, ms = 70) {
  el.textContent = "";
  [...text].forEach((ch, i) => setTimeout(() => { if (el.isConnected) el.textContent += ch; }, i * ms));
}

// data: { room, cast: [{ character, player, id?, score? }], npcs: [names], record: { playTime, milestones, from, to } }
// Resolves when it ends or is skipped. startAt (s): jump into the timeline (the preview's buttons).
export function showEndCredits(data = {}, { volume = 1, startAt = 0, timing = {} } = {}) {
  addStyle();
  const T = { ...END_CREDITS, ...timing };
  const soft = noFlashSetting() || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const { room = "", cast = [], npcs = [], record = null } = data;
  const el = document.createElement("div");
  el.className = `ec${soft ? " soft" : ""}`;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "End credits");
  // Each name is its own part, so the space between parts can spread evenly (a heading rides with its first name).
  const blocks = [];
  if (cast.length) blocks.push(`<div class="ec-block"><div class="ec-head">THE CAST</div>${cast.map((c) => `<div class="ec-person">${c.portrait ? `<img class="ec-pic" src="${esc(c.portrait)}" alt="" draggable="false">` : ""}<div class="ec-who">
      <div class="ec-name" data-decode>${esc(c.character)}</div>${c.player ? `<div class="ec-by">played by <b>${esc(c.player)}</b></div>` : ""}
      ${c.id || c.score != null ? `<div class="ec-tag">${c.id ? `ID ${esc(c.id)}` : ""}${c.id && c.score != null ? " · " : ""}${c.score != null ? `VECTOR SCORE ${esc(c.score)}%` : ""}</div>` : ""}</div></div>`).join("")}</div>`);
  if (npcs.length) blocks.push(`<div class="ec-block"><div class="ec-head">ALSO STARRING</div>${npcs.map((n) => `<div class="ec-npc" data-decode>${esc(n)}</div>`).join("")}</div>`);
  if (record) blocks.push(`<div class="ec-block"><div class="ec-head">CAMPAIGN RECORD</div><div class="ec-rec">
      ${record.playTime ? `<span>PLAY TIME</span><b>${esc(record.playTime)}</b>` : ""}
      ${record.milestones != null ? `<span>MILESTONES</span><b>${esc(record.milestones)}</b>` : ""}
      ${record.from ? `<span>IN-GAME</span><b>${esc(record.from)}${record.to && record.to !== record.from ? ` → ${esc(record.to)}` : ""}</b>` : ""}</div></div>`);
  blocks.push(`<div class="ec-block"><div class="ec-dir">DIRECTED BY<b data-decode>THE GM</b></div></div>`);
  blocks.push(`<div class="ec-block"><div class="ec-pres">PRESENTED BY</div>${MARK_SVG}<div class="ec-co">26 LETTER PUBLISHING</div></div>`);
  // Jason (2026-12-16): "Thanks for playing - Zombiemouse" is now the last line of the credits.
  blocks.push(`<div class="ec-block ec-thx"><div class="t">Thanks for playing</div><div class="z">– ZOMBIEMOUSE</div></div>`);
  el.innerHTML = `<div class="ec-red"></div><div class="ec-roll"><div class="ec-block ec-room"><small>ROOM</small><span data-decode>${esc(room)}</span></div>${blocks.join("")}</div>
    <div class="ec-end"><div class="ec-logobox">${LOGO_SVG}</div><div class="ec-tagline"></div></div>
    <div class="ec-flash"></div>
    <div class="ec-load" aria-live="polite"><div><span class="lbl">LOADING THE SOUNDTRACK</span><span class="dots"></span></div><div class="bar"></div></div>
    <button type="button" class="ec-skip">SKIP ▸</button>`;
  document.body.append(el);

  const roll = el.querySelector(".ec-roll");
  const parts = [...roll.children];
  const vh = () => el.clientHeight;
  // Jason (2026-12-16): "list the credits one after another. Don't have that large gap between names." *A fixed 90px between sections.
  const gap = 90;
  parts.forEach((p, i) => { if (i) p.style.marginTop = `${gap}px`; });
  const last = parts.at(-1), lastMid = last.offsetTop + last.offsetHeight / 2;
  // Jason (2026-12-16): each line about 15 s from the bottom to off the top, and the screen starts blank (ROOM comes
  // up from below). The logo rises once Thanks for playing has reached the middle.
  const need = vh() / 2 + lastMid; // px the roll travels until Thanks for playing reaches the middle
  const fit = need / Math.max(1, T.drops[0] - T.dropGap - T.logoAfter);
  const speed = Math.min(Math.max(vh() / T.crossSec, fit), (vh() / T.crossSec) * T.maxSpeedUp);
  el.dataset.speedUp = (speed / (vh() / T.crossSec)).toFixed(2);
  const yAt = (t) => vh() - parts[0].offsetTop - Math.max(0, t) * speed;
  const logoSec = T.logoSec ?? need / speed + T.logoAfter;
  const dropSec = T.dropSec ?? (T.drops.find((d) => d >= logoSec + T.dropGap) ?? logoSec + T.dropGap);
  el.dataset.logoSec = logoSec.toFixed(1);
  el.dataset.dropSec = dropSec.toFixed(1);

  // Sound: the Vector Theme through the Music bus, with an analyser for the bass (the red pulses with it).
  // startSong() runs again, at the same place in the song, if the sound gets rebuilt after getting stuck (ui/sound.js).
  // Loading (Jason, 2026-12-17: "add a loading screen for the credits"): the clock waits at its start until the song
  // is ready, then song and credits start together. *The words only show if it takes more than 0.3 s; after 20 s, or
  // if the song can't load or the game's sound is off, the credits roll without it (the song joins if it arrives).
  // Starting together: data.syncAt (the server's clock, from the GM) is when every screen starts. Ready early: wait
  // ("SYNCING WITH THE ROOM"). Late: start at once, at the spot the others have reached, song and roll alike.
  let src = null, gain = null, an = null, bins = null, a = null, songBuf = null, loading = true, songReady = false, noSong = false;
  const loadEl = el.querySelector(".ec-load"), barEl = loadEl.querySelector(".bar"), lblEl = loadEl.querySelector(".lbl");
  const loadStart = performance.now();
  const syncAt = Number(data.syncAt) || 0;
  let clockReady = !syncAt;
  if (syncAt) Promise.race([syncServerTime(), new Promise((r) => setTimeout(r, 3000))]).finally(() => { clockReady = true; });
  const go = () => {
    if (!loading) return;
    loading = false;
    const late = syncAt ? Math.max(0, (serverNow() - syncAt) / 1000) : 0;
    t0 = performance.now() - (at + late) * 1000;
    el.dataset.lateSec = late.toFixed(2);
    loadEl.classList.remove("on");
    playSong();
  };
  // The song from where the clock is now (0 when on time), fading in.
  const playSong = () => {
    if (!songBuf || !a || !gain || src || ended || !el.isConnected || a !== sound.ctx) return;
    const off = (performance.now() - t0) / 1000;
    if (off >= songBuf.duration - 0.1) return;
    src = a.createBufferSource(); src.buffer = songBuf; src.connect(gain);
    const now = a.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(volume, now + 1.5);
    src.start(now, Math.max(0, off));
  };
  sound.unlock?.();
  const startSong = () => {
    a = sound.ctx;
    if (!a || !sound.music || !sound.enabled) { noSong = true; return; }
    gain = a.createGain(); gain.gain.value = 0; gain.connect(sound.music);
    an = a.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.3; gain.connect(an);
    bins = new Uint8Array(an.frequencyBinCount);
    const ctxNow = a;
    (songBuf ? Promise.resolve(songBuf) : preloadEndCreditsSong().then((b) => a.decodeAudioData(b.slice(0)))).then((buf) => {
      songBuf = buf;
      if (!el.isConnected || ended || ctxNow !== sound.ctx) return;
      songReady = true;
      if (!loading) playSong();
    }).catch(() => { noSong = true; });
  };
  const rebuilt = () => { if (!el.isConnected || ended) return; try { src?.stop(); } catch { /* gone */ } src = null; startSong(); };
  window.addEventListener("vector-sound-rebuilt", rebuilt);
  // The clock: performance time, started startAt seconds in (the song starts at the same moment, so this is song time).
  // (the preview can name a moment: "thanks" a little before Thanks for playing, "logo", "drop")
  const at = { thanks: logoSec - T.logoAfter - 8, logo: logoSec - 1, drop: dropSec - 4 }[startAt] ?? Number(startAt) ?? 0;
  let t0 = performance.now() - at * 1000;
  const now = () => (loading ? at : (performance.now() - t0) / 1000);
  startSong();

  const pics = [...roll.querySelectorAll(".ec-pic")];
  const box = el.querySelector(".ec-logobox"), red = el.querySelector(".ec-red"), flash = el.querySelector(".ec-flash");
  const decoded = new Set(), shook = new Set();
  let raf = 0, logoUp = false, tagTyped = false, dropped = false, ended = false, lastBeat = -1;
  let level = 0, peak = 0.2, shown = 0, lastKick = 0, shakeRaf = 0;
  let done;
  const finished = new Promise((r) => { done = r; });
  const spawn = (hot, big = false) => {
    if (soft) return;
    const g = document.createElement("span");
    g.className = `ec-g${hot ? " hot" : ""}${big ? " big" : ""}`;
    g.textContent = gib();
    const size = big ? 30 + Math.random() * 40 : hot ? 18 + Math.random() * 16 : 11 + Math.random() * 9;
    g.style.cssText = `left:${(Math.random() * 96).toFixed(1)}%;top:${(Math.random() * 96).toFixed(1)}%;--s:${size}px;--life:${big ? 0.6 : hot ? 0.9 : 1.6 + Math.random()}s`;
    el.append(g);
    setTimeout(() => g.remove(), 2700);
  };
  // The easter egg's shake: the whole screen jolts, px wide, settling over ms.
  const shake = (px, ms) => {
    if (soft) return;
    const s0 = performance.now();
    cancelAnimationFrame(shakeRaf);
    const step = () => {
      const p = (performance.now() - s0) / ms;
      if (p >= 1 || ended) { el.style.transform = ""; return; }
      const k = px * (1 - p);
      el.style.transform = `translate(${(Math.random() * 2 - 1) * k}px, ${(Math.random() * 2 - 1) * k}px)`;
      shakeRaf = requestAnimationFrame(step);
    };
    step();
  };
  const riseLogo = (instant) => {
    logoUp = true;
    const cv = logoCanvas(null, { late: [2500, 5000], pixel: true });
    cv.style.width = `${Math.min(window.innerWidth * 0.84, 500)}px`;
    box.prepend(cv);
    if (instant) { box.style.cssText = "transform:none;opacity:1"; return; }
    box.classList.add("up");
    setTimeout(() => { box.classList.remove("up"); box.style.cssText = "transform:none;opacity:1"; if (!soft && !dropped) box.classList.add("tear"); }, 9000);
  };
  // The drop: a red flash, the screen goes red, the pixel logo becomes the vector logo during the shake, a burst of
  // big glitch characters.
  const drop = () => {
    dropped = true;
    el.classList.add("red");
    box.classList.remove("tear");
    if (!logoUp) riseLogo(true);
    box.classList.add("vec");
    if (soft) { red.style.opacity = 0.6; return; }
    flash.style.transition = "none"; flash.style.opacity = 0.95;
    requestAnimationFrame(() => { flash.style.transition = "opacity .7s ease-out"; flash.style.opacity = 0; });
    shake(16, 1400);
    lastKick = performance.now() + 1400;
    for (let i = 0; i < 70; i++) setTimeout(() => { if (!ended) spawn(true, true); }, Math.random() * 900);
  };
  const frame = () => {
    if (!el.isConnected) return;
    if (loading) {
      roll.style.transform = `translateY(${yAt(at)}px)`;
      const waited = performance.now() - loadStart;
      const ready = songReady || noSong, due = !syncAt || (clockReady && serverNow() >= syncAt);
      if (waited > 20000 || (ready && due)) go();
      else if (waited > 300) {
        loadEl.classList.add("on");
        lblEl.textContent = ready ? "SYNCING WITH THE ROOM" : "LOADING THE SOUNDTRACK";
        const { got, total } = songLoad, n = 20, p = ready ? 1 : total ? Math.min(1, got / total) : 0;
        const full = Math.round(p * n);
        barEl.innerHTML = total || ready ? `${"█".repeat(full)}<i>${"░".repeat(n - full)}</i> ${String(Math.round(p * 100)).padStart(3)}%` : "";
      }
      if (loading) { if (Math.random() < 0.12) spawn(false); raf = requestAnimationFrame(frame); return; }
    }
    const t = now();
    roll.style.transform = `translateY(${yAt(t)}px)`;
    for (const p of pics) {
      const r = p.getBoundingClientRect(), f = (r.top + r.height / 2) / vh();
      p.style.opacity = Math.max(0, Math.min(1, (0.88 - f) / 0.18, (f - 0.12) / 0.18)).toFixed(3);
    }
    // names decode as they reach the lower third
    for (const d of roll.querySelectorAll("[data-decode]")) {
      if (decoded.has(d)) continue;
      const r = d.getBoundingClientRect();
      if (r.top < vh() * 0.72) { decoded.add(d); if (!soft) decode(d); }
    }
    // the bass (after the drop the red pulses with it, as in the easter egg)
    let hit = 0;
    if (an) {
      an.getByteFrequencyData(bins);
      const hz = a.sampleRate / an.fftSize, lo = Math.max(1, Math.floor(40 / hz)), hi = Math.ceil(160 / hz);
      let s = 0; for (let i = lo; i <= hi; i++) s += bins[i];
      const v = s / ((hi - lo + 1) * 255);
      level = v > level ? level + (v - level) * 0.7 : level + (v - level) * 0.3;
      peak += (level - peak) * 0.03;
      hit = Math.max(0, Math.min(1, (level - peak * 1.05) / (peak * 0.35 + 0.01)));
      shown = Math.max(hit, shown * 0.88);
    }
    if (dropped && !soft) red.style.opacity = (0.45 + 0.55 * shown).toFixed(3);
    // glitch characters: a few at random, a bright one on the beat (more once it's red)
    if (Math.random() < (dropped ? 0.35 : 0.18)) spawn(false);
    const beat = Math.floor((t * T.bpm) / 60);
    if (beat !== lastBeat) {
      lastBeat = beat;
      if (dropped || beat % 2 === 0) spawn(true);
      // *the risen logo pulses on the beat
      if (logoUp && !soft) { box.classList.add("beat"); setTimeout(() => box.classList.remove("beat"), 90); }
      // the easter egg's later shakes, on the beat nearest their time
      if (dropped) for (const [s, k] of T.shakes) if (!shook.has(s) && t >= s - 0.2) {
        shook.add(s);
        if (t - s < 1) { shake(16 * k, 1400 * (0.6 + 0.4 * k)); lastKick = performance.now() + 1400; }
        break;
      }
      // *a hard bass hit gives a small shake and a few big glyphs (at most one a second)
      if (dropped && shown > 0.75 && performance.now() - lastKick > 1000) {
        lastKick = performance.now();
        shake(4, 140);
        for (let i = 0; i < 3; i++) spawn(true, true);
      }
    }
    if (t >= logoSec && !logoUp) riseLogo(t > logoSec + 9);
    if (t >= logoSec + 8 && !tagTyped) { tagTyped = true; typeLine(el.querySelector(".ec-tagline"), "ESCAPE THE NETWORK", 90); }
    if (t >= dropSec && !dropped) { for (const [s] of T.shakes) if (s <= dropSec + 0.5) shook.add(s); drop(); }
    if (t >= T.fadeSec && !ended) { finish(); return; }
    raf = requestAnimationFrame(frame);
  };
  // ZOMBIEMOUSE glitches now and then, as on the title screen
  const zombieGlitch = () => {
    if (soft) return;
    const z = el.querySelector(".ec-thx .z"), real = z.textContent;
    const burst = () => {
      if (!z.isConnected || ended) return;
      const chars = [...real], picks = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].sort(() => Math.random() - 0.5).slice(0, 2);
      let f = 0;
      const tick = () => { if (f++ < 4) { z.textContent = chars.map((c, i) => (picks.includes(i) ? gib() : c)).join(""); setTimeout(tick, 60); } else z.textContent = real; };
      tick();
      setTimeout(burst, 1800 + Math.random() * 3000);
    };
    setTimeout(burst, 1500);
  };
  function finish() {
    if (ended) return;
    ended = true;
    window.removeEventListener("vector-sound-rebuilt", rebuilt);
    cancelAnimationFrame(raf);
    if (gain && a) { gain.gain.cancelScheduledValues(a.currentTime); gain.gain.setTargetAtTime(0, a.currentTime, 0.6); }
    el.classList.add("out");
    setTimeout(() => { try { src?.stop(); } catch { /* not started */ } el.remove(); done(); }, 2600);
  }
  el.querySelector(".ec-skip").addEventListener("click", finish);
  zombieGlitch();
  // jumping in late: everything before startAt is already decoded
  if (at) roll.querySelectorAll("[data-decode]").forEach((d) => decoded.add(d));
  raf = requestAnimationFrame(frame);
  return finished;
}
