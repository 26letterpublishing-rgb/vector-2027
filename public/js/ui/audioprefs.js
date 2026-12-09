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
  resultText: true, resultTextFight: true, // the roll reveal after rolls (Jason, 2026-12-04: every roll but damage)
  skipPointless: false, // the GM's computer: a Dodge that can't fail rolls itself (Jason, 2026-12-08; off by default*)
  npcDiceMute: false, // the GM's screen: NPC rolls without sound (Jason, 2026-12-08; off by default*)
};
export const GM_DEFAULTS = {
  song: "siege", musicOnPhones: false, hitsOnPhones: true, hitsOnGm: false,
  // Random Music (Jason, 2026-12-02): off by default. On: each fight gets a random song, never
  // the one before. fightSong is this fight's song; lastSong is the song the last fight played.
  randomSong: false, fightSong: "", lastSong: "",
};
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
  if (name === "randomSong") p.fightSong = ""; // switched on mid-fight: the random song starts with the next fight
  write(GM_KEY, p);
  return p;
}

// Random Music (Jason, 2026-12-02): any song but the last one.
export function pickRandomSong(ids, last, rand = Math.random) {
  const pool = ids.filter((id) => id !== last);
  const from = pool.length ? pool : ids;
  return from[Math.floor(rand() * from.length) % from.length];
}

// The song this fight plays: the random one while Random Music is on, otherwise the GM's pick.
export const fightSongOf = (a = gmAudio()) => (a.randomSong && a.fightSong ? a.fightSong : a.song);

// The GM's switches as the fight uses them (and sends them to every phone): the song is this fight's song.
export const fightAudio = () => { const a = gmAudio(); return { ...a, song: fightSongOf(a) }; };

// A fight begins (GM's computer only, so every phone hears the same song): with Random Music on,
// roll this fight's song from the others; either way remember it so the next fight can't repeat it.
export function startFightSong(ids, rand = Math.random) {
  const p = gmAudio();
  if (p.randomSong) p.fightSong = pickRandomSong(ids, p.lastSong || fightSongOf(p), rand);
  p.lastSong = fightSongOf(p);
  write(GM_KEY, p);
  return p.lastSong;
}
export const GM_AUDIO_KEY = GM_KEY;
