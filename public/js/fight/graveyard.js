// A dead character's screen (Jason, 2026-12-23; approved on "Death save preview" version 4): after Game Over a tombstone
// drops and their name and dates are chiseled in, then the graveyard is their main screen: their stone, the party's other
// dead, and a few nobody can read. The tabs still work; the Network card is stamped DECEASED and its picture fades into the
// skull over 8 seconds, once. The red button goes to the main menu, and rejoining the room starts a new character.
// Only on a player's own phone in a room. The drawing is ui/graveyard.js, the record of the dead engine/graves.js.
import { combat, app, guest, lobbyClient, closePanels } from "../main.js";
import { confirmBox } from "../ui/playerui.js";
import { sound } from "../ui/sound.js";
import { music } from "../ui/music.js";
import { deathSceneShowing } from "../ui/deathscene.js";
import { DECEASED_PICTURE } from "../ui/deceased.js";
import { makeStone, graveyard, tombstone, fontReady } from "../ui/graveyard.js";
import { addGrave, graveOf, sameGrave, stoneLines } from "../engine/graves.js";
import { gameDate } from "../engine/playclock.js";
import { sameCharacter } from "./partysync.js";

export const TOMB = { black: 0.7, fall: 0.55, letter: 0.24, hold: 2, back: 2.6 }; // seconds
export const SKULL_SECONDS = 8;

// ---- who is dead ----
const today = () => (lobbyClient?.clock?.startDate ? gameDate(lobbyClient.clock.startDate, lobbyClient.clockMs || 0).toISOString().slice(0, 10) : null);
// This player's own dead character, or null. In a fight the fighter on the map knows first (and Reset Combat undoes it).
function deadOne() {
  const c = guest && lobbyClient?.character;
  if (!c) return null;
  const u = app.fightLive && guest.seat ? combat.unit(guest.seat)?.character : null;
  if (u && sameCharacter(u, c)) return u.deceased ? c : null;
  return c.deceased ? c : null;
}
const start = () => lobbyClient?.clock?.startDate;
let diedToday = null; // the date, kept from the moment this phone saw the death until the GM's computer sends it
const ownGrave = (c) => graveOf(c, start(), c.diedOn || (diedToday ||= today()));
function otherGraves(own) {
  let list = lobbyClient.graves || [];
  if (app.fightLive) for (const u of combat.state.units) if (u.character.team === "pc" && u.character.deceased) {
    const known = list.some((g) => sameGrave(g, { ...graveOf(u.character, start()), died: g.died }));
    if (!known) list = addGrave(list, graveOf(u.character, start(), u.character.diedOn || today()));
  }
  return list.filter((g) => !(g.created && own.created ? g.created === own.created : g.name === own.name)).reverse(); // the latest first
}

// ---- what this phone has already shown (a reload doesn't play it again) ----
const memoKey = () => `vector.tomb.${lobbyClient.code}`;
const whoIs = (c) => `${lobbyClient.playerId}:${c.created || c.name}`;
function memo(c) {
  try { const m = JSON.parse(localStorage.getItem(memoKey()) || "null"); if (m?.who === whoIs(c)) return m; } catch { /* storage blocked */ }
  return kept?.who === whoIs(c) ? kept : { who: whoIs(c) };
}
let kept = null;
function remember(c, change) {
  kept = { ...memo(c), ...change };
  try { localStorage.setItem(memoKey(), JSON.stringify(kept)); } catch { /* storage full or blocked */ }
}

// ---- sounds: the stone's rush and landing, the chisel, the stamp ----
const sfx = (() => {
  let noise = null;
  const noiseBuffer = (a) => {
    const b = a.createBuffer(1, a.sampleRate, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    return b;
  };
  const fade = (a, vol, t, len) => { const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); return g; };
  const burst = (type, f0, f1, len, vol, q = 1, at = 0) => {
    const a = sound.ctx, t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter();
    s.buffer = noise ||= noiseBuffer(a); s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    s.connect(f).connect(fade(a, vol, t, len)).connect(sound.master);
    s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
  };
  const tone = (type, f0, f1, len, vol, at = 0) => {
    const a = sound.ctx, t = a.currentTime + at, o = a.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    o.connect(fade(a, vol, t, len)).connect(sound.master);
    o.start(t); o.stop(t + len + 0.02);
  };
  const safe = (fn) => (...args) => { try { if (sound.ready() && sound.master) fn(...args); } catch { /* no sound here */ } };
  return {
    whoosh: safe((s) => burst("bandpass", 240, 900, s, 0.16, 0.8)),
    thud: safe(() => { tone("sine", 96, 30, 0.7, 0.9); tone("triangle", 190, 60, 0.22, 0.5); burst("lowpass", 900, 90, 0.55, 0.7); burst("highpass", 1800, 3000, 0.35, 0.07, 1, 0.04); }),
    chisel: safe((soft) => {
      const v = soft ? 0.09 : 0.2, f = 2300 + Math.random() * 900;
      tone("triangle", f, f * 0.94, 0.09, v); tone("sine", f * 2.76, f * 2.7, 0.05, v * 0.5); burst("bandpass", 3400, 2200, 0.05, v * 1.3, 1.4);
      tone("sine", 210, 120, 0.05, v * 0.9); burst("highpass", 4200, 3000, 0.16, v * 0.18, 1, 0.05);
    }),
    stamp: safe(() => { tone("sine", 130, 52, 0.2, 0.7); burst("lowpass", 1400, 200, 0.14, 0.5); }),
  };
})();

// ---- the graveyard ----
let yard = null; // { who, sig, canvas, button, api, stone }
let burying = null; // { layer }: the tombstone is on screen
const stoneFor = (grave) => {
  const w = Math.min(innerWidth * 0.76, innerHeight * 0.5, 380) * Math.min(2, devicePixelRatio || 1);
  return makeStone({ w, h: w * 1.22, shape: "round", seed: 11, name: grave.name, dates: stoneLines(grave), moss: 0.12 });
};
const forYard = (g) => ({ name: g.name, dates: stoneLines(g) });
const sigOf = (own, others) => JSON.stringify([own, others.slice(0, 5)]);

function openYard(c, hidden = false) {
  const own = ownGrave(c), others = otherGraves(own);
  const canvas = document.createElement("canvas");
  canvas.id = "gyCanvas";
  canvas.setAttribute("aria-label", "A graveyard at night");
  document.body.prepend(canvas);
  const button = document.createElement("button");
  button.type = "button"; button.id = "gyNew"; button.textContent = "Make a new character";
  button.addEventListener("click", leaveAsk);
  document.body.append(button);
  document.body.classList.add("deceased", "gy");
  document.body.classList.toggle("gy-wait", hidden);
  const stone = stoneFor(own);
  const api = graveyard(canvas, { own: forYard(own), others: others.slice(0, 5).map(forYard), stone });
  yard = { who: whoIs(c), sig: sigOf(own, others), canvas, button, api, stone };
  api.frame(); api.start();
  canvas.addEventListener("click", (e) => { const b = api.hit(e.clientX, e.clientY); if (b) readStone(b, own); });
}
function closeYard() {
  if (burying) { burying.layer.remove(); burying = null; }
  if (!yard) return;
  yard.api.stop(); yard.canvas.remove(); yard.button.remove(); yard = null;
  document.querySelector(".gy-read")?.remove();
  document.body.classList.remove("gy", "gy-wait");
}
// Tap a stone: it comes up close.
function readStone(b, own) {
  const w = Math.min(innerWidth * 0.72, 340), D = Math.min(2, devicePixelRatio || 1);
  const stone = b.own ? stoneFor(own) : makeStone({ ...b.o, w: w * D, h: w * D * 1.22, tone: 0.95 });
  const layer = document.createElement("div");
  layer.className = "gy-read";
  stone.carved.style.cssText = `width:${w}px;height:auto`;
  layer.append(stone.carved);
  layer.addEventListener("click", () => layer.remove());
  document.body.append(layer);
}

// ---- the tombstone ----
export function tombLayer() {
  const layer = document.createElement("div");
  layer.className = "tb-layer";
  document.body.append(layer);
  return layer;
}
// The stone falls and is chiseled, then the view pulls back to the graveyard. layer: the black already on screen after
// Game Over, so the fight never shows in between.
export async function bury(layer = null) {
  const c = deadOne();
  if (!c || burying || yard) { layer?.remove(); return; }
  const me = burying = { layer: layer || tombLayer() };
  try {
    closePanels();
    await fontReady();
    if (burying !== me) return;
    openYard(c, true);
    await tombstone({ layer: me.layer, yard, stone: yard.stone, T: TOMB, sfx, live: () => burying === me });
    remember(c, { seen: true });
  } catch (e) { console.error("tombstone", e); remember(c, { seen: true }); } finally {
    if (burying === me) { burying = null; document.body.classList.remove("gy-wait"); }
    me.layer.remove();
  }
}
export const buryingNow = () => Boolean(burying);

// Every frame (main.js): the graveyard comes, follows new deaths, and goes when Reset Combat undoes the death.
let since = 0;
export function syncGraveyard(playingScene = false) {
  const c = deadOne();
  if (!c) { since = 0; diedToday = null; if (yard || burying) closeYard(); if (!lobbyClient?.character?.deceased) document.body.classList.remove("deceased"); return; }
  if (burying) return;
  if (yard) {
    const own = ownGrave(c);
    if (yard.who === whoIs(c) && yard.sig === sigOf(own, otherGraves(own))) return;
    closeYard(); openYard(c);
    return;
  }
  // Game Over (or its dice) is still on this screen: the tombstone follows it.
  if (playingScene || deathSceneShowing() || music.ending || app.rolling || document.querySelector(".ko")) { since = 0; return; }
  if (memo(c).seen) { openYard(c); return; }
  since ||= performance.now();
  if (performance.now() - since > 700) bury();
}

// ---- the Network card ----
// The picture fades into the skull once and stays one; the stamp slams down the first time.
export function stampDead(root, character) {
  const c = yard && deadOne(), card = root?.querySelector(".np-card");
  if (!c || !card || character?.name !== c.name) return;
  const m = memo(c), first = !m.face;
  if (first) remember(c, { face: Date.now() });
  const face = m.face || Date.now();
  card.style.setProperty("--at", `${Math.max(-SKULL_SECONDS, (face - Date.now()) / 1000)}s`);
  card.style.setProperty("--skull-time", `${SKULL_SECONDS}s`);
  card.querySelector(".np-sil")?.insertAdjacentHTML("beforeend", `<img class="np-skull" src="${DECEASED_PICTURE}" alt="" draggable="false">`);
  const slam = Date.now() - face < 420;
  card.insertAdjacentHTML("beforeend", `<div class="np-stamp${slam ? " slam" : ""}" aria-label="Deceased"><span>DECEASED</span></div>`);
  if (first) setTimeout(() => sfx.stamp(), 330);
}

// ---- leaving the character behind ----
function leaveAsk() {
  const c = deadOne();
  if (!c || app.leavingDead) return;
  confirmBox({
    kicker: "New character", title: `Leave ${c.name} behind?`, color: "#ff4a55", safe: true, no: "Cancel", yes: "Make a new character",
    text: `${c.name} stays in the graveyard, and you can't play them again. You go back to the main menu, and rejoining the room starts a new character.`,
    onYes: () => {
      try { sessionStorage.removeItem("vector.wizard"); } catch { /* storage blocked */ }
      app.leavingDead = true; // the next lobby update, without this character, goes to the main menu (main.js onLobby)
      if (yard) { yard.button.disabled = true; yard.button.textContent = "Leaving…"; }
      setTimeout(() => { app.leavingDead = false; if (yard) { yard.button.disabled = false; yard.button.textContent = "Make a new character"; } }, 15000);
      lobbyClient.startOver();
    },
  });
}
