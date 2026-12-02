// Audio settings (Jason, 2026-12-01). Saved on this device.
//
// Everyone (players and the GM): Master, Music and Effects volume (0-1),
// Sound on/off, Music on/off, hit riffs (all / mine / off), the crit sound,
// and the Victory / Game Over cards.
//
// The GM's switches (GM Settings tab) are kept here too, on the GM's computer,
// and the fight page sends them to every phone with the fight (combat.state.audio):
// music on players' phones, hits and crits on players' phones, hits and crits
// on the GM's own screen, and the song.
//
// Defaults (Jason, 2026-12-01): these, with Neon Siege as the song.
const DEFAULTS = {
  master: 1, music: 0.7, effects: 1,
  sound: true, musicOn: true, riffs: "all", crits: true, cards: true,
  resultText: true, resultTextFight: false, // result text after GM checks; in a fight it starts off
};
export const GM_DEFAULTS = { song: "siege", musicOnPhones: false, hitsOnPhones: true, hitsOnGm: false };
const KEY = "vector.audio", GM_KEY = "vector.gmAudio";

function read(key, defaults) {
  try { return { ...defaults, ...(JSON.parse(localStorage.getItem(key) || "{}") || {}) }; } catch { return { ...defaults }; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage may be blocked */ }
}

export const audioPrefs = () => read(KEY, DEFAULTS);
export function setAudioPref(name, value) {
  const p = audioPrefs();
  p[name] = value;
  write(KEY, p);
  return p;
}

export const gmAudio = () => read(GM_KEY, GM_DEFAULTS);
export function setGmAudio(name, value) {
  const p = gmAudio();
  p[name] = value;
  write(GM_KEY, p);
  return p;
}
export const GM_AUDIO_KEY = GM_KEY;
