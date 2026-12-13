// Fight music on this device (Jason, 2026-12-01): the loop, how tense it is, the hit riffs and
// crits, and the Victory / Game Over finale with its card.
//
// The GM's screen plays the music; phones play the hit riffs (the GM's switches decide, see
// ui/audioprefs.js). Every device follows the same combat events, so each works out the music
// level for itself, at once, without waiting on the server.
import { combat, guest } from "../main.js";
import { music } from "../ui/music.js";
import { musicStart, musicOnDamage, musicOnDefeat, endingFor } from "../engine/musicrules.js";
import { deathSceneShowing } from "../ui/deathscene.js";
import { audioPrefs, fightAudio, startFightSong, GM_DEFAULTS, GM_AUDIO_KEY } from "../ui/audioprefs.js";

let st = musicStart();
let over = false;
let held = null; // a Game Over waiting for the last death save: { side, after, seen }

// The GM's switches: on the GM's own computer from its settings, on a phone from the fight.
export const gmSwitches = () => (guest ? { ...GM_DEFAULTS, ...(combat.state.audio || {}) } : fightAudio()); // the song is this fight's song (Random Music, Jason, 2026-12-02)
const musicHere = () => (guest ? gmSwitches().musicOnPhones : true) && audioPrefs().musicOn;
const hitsHere = () => (guest ? gmSwitches().hitsOnPhones : gmSwitches().hitsOnGm);
const fighting = () => combat.state.status === "running";

// The GM sends their switches with the fight (and again whenever they change).
export function shareGmAudio() {
  if (guest) return;
  combat.setAudio(fightAudio());
}
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => { if (e.key === GM_AUDIO_KEY) shareGmAudio(); }); // changed in the GM Menu
}

// Start or stop the loop to match the fight and the settings.
export function syncMusic() {
  music.setSong(gmSwitches().song);
  if (fighting() && musicHere() && !over) music.start();
  else if (!fighting() || !musicHere()) music.stop();
}

export function fightMusicEvent(event) {
  if (event.type === "begin") { held = null; if (!guest) startFightSong(music.songs().map((s) => s.id)); st = musicStart(); over = false; music.stop(); } // Random Music: the GM rolls the fight's song (Jason, 2026-12-02)
  if (event.type === "reset" || event.type === "end") { st = musicStart(); over = false; held = null; music.stop(); music.closeCard(); return; }
  if (event.type === "audio" || event.type === "begin") { syncMusic(); return; }
  if (!fighting()) return;
  if (!music.playing && musicHere() && !over) syncMusic(); // joined or reloaded mid-fight
  if (event.type === "damage") {
    music.setLevel(musicOnDamage(st, event));
    playHit(event);
  }
  if (event.type === "defeat") music.setLevel(musicOnDefeat(st));
}

// A riff for the damage, or a crit sound for a critical hit.
function playHit(event) {
  if (!hitsHere() || !(event.amount > 0)) return;
  const p = audioPrefs();
  const mine = !guest || event.attackerId === guest.seat || event.targetId === guest.seat;
  if (event.critical && p.crits) { if (p.riffs === "all" || mine) music.crit(); return; }
  if (p.riffs === "off" || (p.riffs === "mine" && !mine)) return;
  music.hit(event.amount);
}

// The fight is over: the finale and its card, then `after` (the old "X wins" banner).
// Game Over waits until everyone's death save is settled (Jason, 2026-12-13: "Yes, wait").
const deathsOpen = () => Boolean(combat.state.deathChoices?.length) || combat.state.units.some((u) => u.deathSave) || deathSceneShowing();
export function endOfFight(side, after) {
  held = null;
  if (over || !side) { after(); return; }
  if (endingFor(side) === "lose" && deathsOpen()) { held = { side, after, seen: false }; return; }
  over = true;
  const kind = endingFor(side);
  const card = audioPrefs().cards;
  music.end(kind, { sound: musicHere(), card, onClose: after });
}
// A fighter's own Game Over is on this screen: the fight's doesn't play a second one after it.
export function gameOverSeen() { if (held) held.seen = true; }
// Every frame: the waiting Game Over goes once nobody is dying any more.
export function releaseEnd() {
  if (!held || deathsOpen() || music.ending) return;
  const { side, after, seen } = held;
  held = null;
  if (combat.state.victory !== side) return; // someone got back up
  if (seen) { over = true; after(); return; }
  endOfFight(side, after);
}
