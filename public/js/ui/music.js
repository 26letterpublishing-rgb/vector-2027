// Vector's adaptive battle music, hit sounds and end-of-fight cards (Jason, 2026-12-01).
// Ported from the listening page Jason approved: 03 Other Resources/Music/vector-club-groove.html
// (rules in music-rules.md and DECISIONS.md). Everything is made in code: 8-bit pulse/triangle/noise
// voices and 16-bit FM voices. It runs on the audio clock with a lookahead scheduler (a 25 ms timer
// scheduling ~120 ms ahead), outside the screen's rendering, and never waits on the server.
//
// Sound routing: the loop and the endings go to sound.music (Music slider); hit riffs and crits go
// to sound.fx (Effects slider). Both sit under the Master slider.
//
//   music.start()            the fight began: Lounge, in the chosen song
//   music.setLevel(n)        0 Lounge .. 4 Last Stand (lands on the next bar)
//   music.setSong(id)        lands on the next bar
//   music.hit(damage)        a damage riff; music.crit() a critical hit (random A or B)
//   music.end("win"|"lose", { sound, card })   the finale and its card; then back to Lounge
//   music.stop()             the fight is over
import { sound } from "./sound.js";
import { vectorVictory } from "./terminal.js";

const LOOKAHEAD = 0.12;
const midi = n => 440 * Math.pow(2, (n - 69) / 12);

// ================= Songs =================
const GALLOP = [0,null,0,12, 0,null,0,12, 0,null,0,12, 0,null,7,12];
const SONGS = {
  boss: {
    name: "Boss Fight", desc: "D minor, galloping", kind: "chip", bpm: [150,150,150,160,168], tonic: 2, swing: 0,
    roots: [50,46,48,45], triads: [[62,65,69],[58,62,65],[60,64,67],[57,61,64]],
    kick: [[0,8],[0,8,10]], snare: [[4,12],[4,12]], drive: GALLOP,
    lead: [
      [[0,69,3],[3,74,3],[6,77,2],[8,76,2],[10,74,2],[12,69,4]],
      [[0,77,3],[3,74,3],[6,70,2],[8,72,2],[10,74,2],[12,77,2],[14,79,2]],
      [[0,76,3],[3,79,3],[6,84,4],[10,82,2],[12,81,2],[14,79,2]],
      [[0,81,1],[1,79,1],[2,77,1],[3,76,1],[4,73,1],[5,76,1],[6,77,1],[7,79,1],[8,81,6]],
    ],
  },
  siege: {
    // 8-bit rock: kick on 1, the "and" of 2 and 3, a rolling arpeggio bass, held chord pulses
    // and a hook that repeats (bars 1 and 2 open the same, bar 3 is it a step down, bar 4 answers).
    name: "Neon Siege", desc: "A minor, 8-bit rock", kind: "chip", bpm: [152,152,152,152,160], tonic: 9, swing: 0,
    // Arrangement per level (Jason, 2026-12-01): everything moved up one level and the old Last Stand was dropped,
    // so Tension is a new, gentler step (0.5): Lounge plus soft chords and a soft snare.
    arr: [0, 0.5, 1, 2, 3],
    roots: [45,41,43,40], triads: [[57,60,64],[57,60,65],[59,62,67],[56,59,64]],
    kick: [[0,6,8],[0,6,8,14]], snare: [[4,12],[4,12]], ghost: [7,15], openHat: [14], pad: true,
    hats: (lvl, i) => (lvl >= 2 || i % 2 === 0 ? (i % 4 === 2 ? 0.09 : 0.05) : 0),
    bass: [
      [0,null,0,null, 0,null,0,null, 0,null,0,null, 0,null,0,null],
      [0,12,7,12, 0,12,7,12, 0,12,7,12, 0,12,7,12],
      [0,12,7,12, 0,12,7,12, 0,12,7,12, 10,12,7,5],
    ],
    lead: [
      [[0,76,2],[2,76,1],[3,79,1],[4,81,3],[7,79,1],[8,76,2],[10,74,2],[12,72,2],[14,74,2]],
      [[0,76,2],[2,76,1],[3,79,1],[4,81,3],[7,79,1],[8,77,4],[12,76,2],[14,74,2]],
      [[0,74,2],[2,74,1],[3,77,1],[4,79,3],[7,77,1],[8,74,2],[10,71,2],[12,67,2],[14,71,2]],
      [[0,68,2],[2,71,2],[4,74,2],[6,76,2],[8,80,6],[14,71,2]],
    ],
  },
  groove: {
    // 16-bit club, in the spirit of early-90s console beat-'em-ups: four-on-the-floor, offbeat hats,
    // a slap bass, house chord stabs on the offbeats, and one hook repeated over every chord.
    name: "Steel Groove", desc: "C minor, 16-bit club", kind: "fm", bpm: [124,124,124,132,138], tonic: 0, swing: 0.12,
    roots: [48,44,41,43], triads: [[60,63,67],[60,63,68],[60,65,68],[59,62,67]],
    bass: [0,null,0,12, null,0,null,7, 0,null,12,null, 0,10,null,12],
    lead: [
      [[0,67,2],[2,67,1],[3,70,1],[4,72,2],[6,75,2],[8,74,2],[10,72,2],[12,70,2],[14,67,2]],
      [[0,67,2],[2,67,1],[3,70,1],[4,72,2],[6,75,2],[8,75,2],[10,77,2],[12,75,2],[14,72,2]],
      [[0,72,2],[2,72,1],[3,75,1],[4,77,2],[6,80,2],[8,79,2],[10,77,2],[12,75,2],[14,72,2]],
      [[0,71,2],[2,74,2],[4,77,2],[6,79,4],[10,77,1],[11,75,1],[12,74,2],[14,71,2]],
    ],
  },
  cathedral: {
    // Gloom and epic: an 8-bit "organ" breaking each chord over a held G pedal, half-time war drums,
    // a slow bass, and a long melody whose first idea repeats a third lower, then climbs.
    name: "Cathedral", desc: "G minor, organ and war drums", kind: "organ", bpm: [132,132,132,140,148], tonic: 7, swing: 0,
    pedal: 55, roots: [43,51,48,50], triads: [[67,70,74],[67,70,75],[67,72,75],[66,69,74]],
    // Melody v2 (Jason, 2026-12-01): one dotted "da-da DAAA" hook in bars 1-3 (rising each time), and
    // bar 4 holds high over D, then steps down through F sharp so it pulls back into G.
    lead: [
      [[0,67,3],[3,69,1],[4,70,4],[8,74,2],[10,72,2],[12,70,4]],
      [[0,70,3],[3,72,1],[4,75,4],[8,79,2],[10,77,2],[12,75,4]],
      [[0,72,3],[3,74,1],[4,75,4],[8,79,2],[10,84,2],[12,82,4]],
      [[0,81,6],[6,79,1],[7,78,1],[8,74,4],[12,78,4]],
    ],
  },
  undertow: {
    // Remake 2 (Jason, 2026-12-01). Lounge is still Black Ice's: the creeping two-note bass and the broken kick.
    // Above it this time: a ticking-clock sequencer for Tension, a real backbeat and a plucked arpeggio sequence
    // for Combat, then a big slow theme (long notes, the same shape a step higher each bar) for Critical.
    riff: [
      [64,71,67,71, 64,71,67,71, 64,71,67,71, 65,64,62,59],
      [65,72,69,72, 65,72,69,72, 65,72,69,72, 67,65,64,60],
      [67,74,71,74, 67,74,71,74, 67,74,71,74, 72,71,69,67],
      [65,72,69,72, 65,72,69,72, 69,67,65,64, 62,64,65,67],
    ],
    name: "Undertow", desc: "E minor, groove to epic", kind: "undertow", bpm: [112,112,112,116,128], tonic: 4, swing: 0.1,
    roots: [40,41,43,41], nb: [1,2,2,2], triads: [[64,67,71],[65,69,72],[67,71,74],[65,69,72]],
    lead: [
      [[0,76,8],[8,79,4],[12,77,2],[14,76,2]],
      [[0,77,8],[8,81,4],[12,79,2],[14,77,2]],
      [[0,79,6],[6,83,2],[8,81,4],[12,79,2],[14,77,2]],
      [[0,77,4],[4,76,12]],
    ],
  },
};
// Hits and endings are written in D; this moves them into the playing song's key.
let shift = 0;
const keyShift = () => { const d = (SONGS[song].tonic - 2 + 12) % 12; return d > 6 ? d - 12 : d; };
function inKey(fn) { shift = keyShift(); try { return fn(); } finally { shift = 0; } }

let ctx = null, bus = null, mus = null, noise = null, bassBus = null, gtrIn = null, endBus = null, stingBus = null;
let playing = false, timer = null, step = 0, nextTime = 0;
let song = "boss", pendingSong = "boss";
let intensity = 0, pendingIntensity = 0, bpm = SONGS.boss.bpm[0];
const stings = [];

// The music's own polish (a soft top end and a gentle compressor), feeding one of the app's sliders.
function chain(dest, level) {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass"; tone.frequency.value = 9000;
  const g = ctx.createGain(); g.gain.value = level;
  g.connect(tone).connect(comp).connect(dest);
  return g;
}
function init() {
  if (ctx && ctx === sound.ctx) return true;
  if (ctx) { ctx = null; } // the sound was rebuilt (ui/sound.js rebuild): set the music up again on the new one
  if (!sound.ctx || !sound.music) return false; // sound starts on the first tap
  ctx = sound.ctx;
  endBus = chain(sound.music, 0.8);  // loop and endings: the Music slider
  stingBus = chain(sound.fx, 0.56);  // hits and crits: the Effects slider
  bus = endBus;
  mus = ctx.createGain(); mus.connect(endBus);   // the loop (ducked under hits)
  bassBus = ctx.createGain(); bassBus.connect(mus);
  // Electric guitar rig (the endings' power chords): plucked string -> overdrive -> speaker cabinet
  gtrIn = ctx.createGain();
  const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 100;
  const drive = ctx.createGain(); drive.gain.value = 5;
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(2048);
  for (let i = 0; i < 2048; i++) { const x = i / 1024 - 1; curve[i] = Math.tanh(3 * x); }
  shaper.curve = curve; shaper.oversample = "4x";
  const mid = ctx.createBiquadFilter(); mid.type = "peaking"; mid.frequency.value = 1600; mid.gain.value = 5; mid.Q.value = 1;
  const cab = ctx.createBiquadFilter(); cab.type = "lowpass"; cab.frequency.value = 4000; cab.Q.value = 0.8;
  const low = ctx.createBiquadFilter(); low.type = "highpass"; low.frequency.value = 75;
  const gOut = ctx.createGain(); gOut.gain.value = 0.22;
  gtrIn.connect(hp).connect(drive).connect(shaper).connect(mid).connect(cab).connect(low).connect(gOut).connect(endBus);
  const len = ctx.sampleRate * 2;
  noise = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  makeWaves();
  return true;
}
// Hits play on the Effects bus; everything else on the Music bus.
function onStings(fn) { const prev = bus; bus = stingBus; try { return fn(); } finally { bus = prev; } }
const clock = () => (ctx ? ctx.currentTime : performance.now() / 1000);

// ================= Voices and the songs' parts =================
function env(g, t, peak, dur, attack = 0.004) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function noiseHit(t, type, freq, peak, dur, q = 1, out = mus) {
  const s = ctx.createBufferSource(); s.buffer = noise;
  s.playbackRate.value = 0.9 + Math.random() * 0.2;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); env(g, t, peak, dur, 0.002);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.02);
}

// ================= 8-bit voices: two pulse waves, a triangle, noise =================
const WAVES = {};
function makeWaves() {
  for (const duty of [0.125, 0.25, 0.5]) {
    const N = 48, re = new Float32Array(N), im = new Float32Array(N);
    for (let n = 1; n < N; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(Math.PI * n * duty);
    WAVES[duty] = ctx.createPeriodicWave(re, im);
  }
}
function pulse(t, note, dur, duty, peak, o = {}) {
  const f = midi(note + shift);
  const osc = ctx.createOscillator(); osc.setPeriodicWave(WAVES[duty]); osc.frequency.setValueAtTime(f, t);
  if (o.droop) { osc.frequency.setValueAtTime(f, t + dur * 0.45); osc.frequency.exponentialRampToValueAtTime(f * Math.pow(2, -o.droop / 12), t + dur); }
  if (o.vib && dur > 0.18) {
    const lfo = ctx.createOscillator(); lfo.frequency.value = 6;
    const lg = ctx.createGain(); lg.gain.setValueAtTime(0, t + 0.12); lg.gain.linearRampToValueAtTime(f * 0.02 * o.vib, t + 0.3);
    lfo.connect(lg).connect(osc.frequency); lfo.start(t); lfo.stop(t + dur + 0.02);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.003);
  g.gain.linearRampToValueAtTime(peak * 0.6, t + Math.max(dur - 0.01, 0.005));
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g).connect(o.out || mus);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function tri(t, note, dur, peak, out = mus) {
  const osc = ctx.createOscillator(); osc.type = "triangle"; osc.frequency.value = midi(note + shift);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.002);
  g.gain.setValueAtTime(peak, t + Math.max(dur - 0.008, 0.003)); g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g).connect(out); osc.start(t); osc.stop(t + dur + 0.02);
}
function chipKick(t, out = mus) {
  const o = ctx.createOscillator(); o.type = "triangle";
  o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.09);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.75, t); g.gain.linearRampToValueAtTime(0, t + 0.11);
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.12);
  noiseHit(t, "lowpass", 1200, 0.2, 0.03, 1, out);
}
function chipSnare(t, peak = 0.32, out = mus) {
  noiseHit(t, "bandpass", 2600, peak, 0.13, 0.6, out);
  const o = ctx.createOscillator(); o.type = "triangle";
  o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.06);
  const g = ctx.createGain(); g.gain.setValueAtTime(peak * 0.9, t); g.gain.linearRampToValueAtTime(0, t + 0.07);
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.08);
}
const third = (S, n, bar) => {
  const pcs = S.triads[bar].map(x => x % 12);
  for (const d of [3, 4, 5]) if (pcs.includes((n - d) % 12)) return n - d;
  return n - 3;
};

function playChip(S, s, t) {
  const lvl = S.arr ? S.arr[intensity] : intensity, bar = Math.floor(s / 16) % 4, i = s % 16, s16 = 60 / bpm / 4;
  const kicks = lvl >= 2 ? S.kick[1] : S.kick[0], snares = lvl >= 3 ? S.snare[1] : S.snare[0];
  // Drums
  if (kicks.includes(i)) chipKick(t);
  if (lvl >= 1 && snares.includes(i)) chipSnare(t);
  if (lvl === 0.5 && snares.includes(i)) chipSnare(t, 0.12);
  if (lvl === 3 && bar === 3 && i >= 13) chipSnare(t, 0.2);
  if (lvl >= 4 && bar === 3 && i >= 8 && !snares.includes(i)) chipSnare(t, 0.1 + (i - 8) * 0.025);
  if (lvl >= 2 && S.ghost && S.ghost.includes(i)) chipSnare(t, 0.1);
  const hp = S.hats ? S.hats(lvl, i) : ((lvl >= 2 || i % 2 === 0) && i % 4 !== 0 ? (i % 2 ? 0.05 : 0.08) : 0);
  if (hp) noiseHit(t, "highpass", 8000, hp, 0.03);
  if (lvl >= 3 && S.openHat && S.openHat.includes(i)) noiseHit(t, "highpass", 6500, 0.1, 0.22);
  // Bass: triangle
  const r = S.roots[bar];
  if (S.bass) { const b = S.bass[Math.min(Math.floor(lvl), 2)][i]; if (b !== null) tri(t, r + b, s16 * 0.9, 0.38, bassBus); }
  else if (lvl === 0) { if (i % 4 === 0) tri(t, r, s16 * 3, 0.38, bassBus); }
  else if (lvl === 1) { if (i % 2 === 0) tri(t, r + (i % 4 ? 12 : 0), s16 * 1.7, 0.38, bassBus); }
  else { const b = S.drive[i]; if (b !== null) tri(t, r + b, s16 * 0.9, 0.4, bassBus); }
  // Chords: a fast thin arpeggio, or (pad songs) held chord tones on each beat
  if (lvl >= 1 || (lvl === 0.5 && S.pad)) {
    const ch = S.triads[bar];
    if (S.pad) { if (i % 4 === 0) pulse(t, ch[[2, 1, 0, 1][i / 4]] + 12, s16 * 3.6, 0.125, lvl < 1 ? 0.022 : 0.035); }
    else pulse(t, ch[[0, 1, 2, 1][i % 4]] + (i >= 8 ? 12 : 0), s16 * 0.9, 0.125, lvl >= 2 ? 0.028 : 0.035);
  }
  // Lead, harmony, echo
  if (lvl >= 2) for (const [at, n, len] of S.lead[bar]) {
    if (at !== i) continue;
    const dur = s16 * len * 0.95, up = lvl >= 4 && n + 12 <= 93 ? 12 : 0, vib = len >= 3 ? 1 : 0;
    pulse(t, n + up, dur, 0.25, 0.075, { vib });
    if (lvl >= 3) pulse(t, third(S, n, bar), dur, 0.5, 0.045, { vib });
    if (lvl >= 4) pulse(t + s16 * 1.5, n + up, dur, 0.125, 0.03);
  }
}

// ================= 16-bit FM voices (Steel Groove) =================
function fm(t, note, dur, o) {
  const f = midi(note + shift);
  const car = ctx.createOscillator(); car.type = o.type || "sine"; car.frequency.value = f;
  const mod = ctx.createOscillator(); mod.frequency.value = f * o.ratio;
  const mg = ctx.createGain();
  mg.gain.setValueAtTime(o.index, t);
  mg.gain.exponentialRampToValueAtTime(Math.max(o.indexEnd || 1, 1), t + dur * (o.indexTime || 1));
  mod.connect(mg).connect(car.frequency);
  const g = ctx.createGain(); env(g, t, o.gain, dur, o.attack);
  car.connect(g).connect(o.out || mus);
  car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
}
function kick(t, peak = 0.9) {
  const o = ctx.createOscillator(); o.type = "sine";
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  const g = ctx.createGain(); env(g, t, peak, 0.28, 0.002);
  o.connect(g).connect(mus); o.start(t); o.stop(t + 0.3);
}
function clap(t, peak = 0.45) {
  noiseHit(t, "bandpass", 1500, peak, 0.18, 0.8);
  noiseHit(t + 0.012, "bandpass", 1100, peak * 0.55, 0.12, 0.8);
  const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = 185;
  const g = ctx.createGain(); env(g, t, peak * 0.4, 0.08, 0.002);
  o.connect(g).connect(mus); o.start(t); o.stop(t + 0.1);
}
// A held, warm FM tone with no decay: it stays level for the whole note
function drone(t, note, dur, peak) {
  const f = midi(note + shift);
  const car = ctx.createOscillator(); car.frequency.value = f;
  const mod = ctx.createOscillator(); mod.frequency.value = f;
  const mg = ctx.createGain(); mg.gain.value = f * 0.9;
  mod.connect(mg).connect(car.frequency);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.04);
  g.gain.setValueAtTime(peak, t + dur - 0.02); g.gain.linearRampToValueAtTime(0, t + dur + 0.04);
  car.connect(g).connect(bassBus);
  car.start(t); mod.start(t); car.stop(t + dur + 0.06); mod.stop(t + dur + 0.06);
}
function playFM(S, s, t) {
  const lvl = intensity, bar = Math.floor(s / 16) % 4, i = s % 16, s16 = 60 / bpm / 4;
  // Drums: four on the floor, offbeat hats (open from Combat), claps on 2 and 4
  if (i % 4 === 0) kick(t, lvl >= 2 ? 0.95 : 0.8);
  if (lvl >= 3 && (i === 7 || i === 14)) kick(t, 0.4);
  if (lvl >= 1 && (i === 4 || i === 12)) clap(t);
  if (lvl >= 4 && bar === 3 && i >= 13) clap(t, 0.16 + (i - 13) * 0.07);
  if (i % 4 === 2) noiseHit(t, "highpass", 6500, lvl >= 2 ? 0.12 : 0.08, lvl >= 2 ? 0.2 : 0.05);
  if (lvl >= 3 && i % 2 === 1) noiseHit(t, "highpass", 8000, 0.05, 0.03);
  // Slap bass
  const b = S.bass[i];
  if (b !== null) fm(t, S.roots[bar] + b, s16 * 1.5, { ratio: 1, index: 900, indexEnd: 40, indexTime: 0.35, gain: 0.42, attack: 0.003, out: bassBus });
  // Last Stand (Jason, 2026-12-01): low constant tones, the chord root and its fifth held under the whole bar
  if (lvl >= 4 && i === 0) { const r = S.roots[bar]; drone(t, r, s16 * 16, 0.5); drone(t, r - 5, s16 * 16, 0.32); } // raised and louder (Jason): root, with its fifth just below
  // House chord stabs on the offbeats
  if (lvl >= 1 && i % 4 === 2) for (const n of S.triads[bar]) fm(t, n + 12, s16 * 1.3, { ratio: 2, index: 220, indexEnd: 30, gain: 0.04, attack: 0.003 });
  // Lead, harmony, echo
  if (lvl >= 2) for (const [at, n, len] of S.lead[bar]) {
    if (at !== i) continue;
    const dur = s16 * len * 0.95;
    fm(t, n, dur, { ratio: 1, index: lvl >= 3 ? 520 : 380, indexEnd: 120, gain: 0.1, attack: 0.008 });
    if (lvl >= 3) fm(t, third(S, n, bar), dur, { ratio: 1, index: 300, indexEnd: 80, gain: 0.06, attack: 0.008 });
  }
}

// ================= Cathedral: 8-bit organ and war drums =================
function warTom(t, peak = 0.5) {
  const o = ctx.createOscillator(); o.type = "triangle";
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.22);
  const g = ctx.createGain(); g.gain.setValueAtTime(peak, t); g.gain.linearRampToValueAtTime(0, t + 0.26);
  o.connect(g).connect(mus); o.start(t); o.stop(t + 0.28);
  noiseHit(t, "lowpass", 600, peak * 0.3, 0.08);
}
function playOrgan(S, s, t) {
  const lvl = intensity, bar = Math.floor(s / 16) % 4, i = s % 16, s16 = 60 / bpm / 4, ch = S.triads[bar];
  // The organ: pedal, then the chord broken upward, every 16th, from the very start
  const og = [S.pedal, ch[0], ch[1], ch[2]][i % 4] + (i >= 8 && i % 4 ? 12 : 0);
  pulse(t, og, s16 * 0.9, 0.125, lvl === 0 ? 0.03 : 0.036);
  // Drums: half-time war drums, then full-time from Critical
  if (i === 0 || (lvl >= 2 && i === 10)) chipKick(t);
  const toms = lvl >= 2 ? [0, 3, 6, 12, 14] : lvl >= 1 ? [0, 12] : [];
  if (toms.includes(i)) warTom(t, i === 0 ? 0.55 : 0.42);
  if (lvl >= 1 && (lvl >= 3 ? i === 4 || i === 12 : i === 8)) chipSnare(t);
  if (lvl >= 4 && bar === 3 && i >= 12) chipSnare(t, 0.12 + (i - 12) * 0.05);
  if (lvl >= 3 ? true : lvl >= 2 && i % 2 === 0) noiseHit(t, "highpass", 8000, lvl >= 3 ? 0.03 : 0.04, 0.03);
  if (lvl >= 4 && i === 0) noiseHit(t, "highpass", 5000, 0.18, 1.2, 0.7);
  // Bass: whole notes, then half notes, then a 3-3-2 push
  const r = S.roots[bar];
  if (lvl === 0) { if (i === 0) tri(t, r, s16 * 15.5, 0.4, bassBus); }
  else if (lvl === 1) { if (i % 8 === 0) tri(t, r, s16 * 7.6, 0.4, bassBus); }
  else if ([0, 3, 6, 8, 11, 14].includes(i)) tri(t, r + (lvl >= 4 && (i === 6 || i === 14) ? 12 : 0), s16 * 2.6, 0.42, bassBus);
  // Lead, harmony, and at Last Stand the lead doubled an octave down for weight
  if (lvl >= 2) for (const [at, n, len] of S.lead[bar]) {
    if (at !== i) continue;
    const dur = s16 * len * 0.95, vib = len >= 3 ? 1 : 0;
    pulse(t, n, dur, 0.25, 0.08, { vib });
    if (lvl >= 3) pulse(t, third(S, n, bar), dur, 0.5, 0.045, { vib });
    if (lvl >= 4) pulse(t, n - 12, dur, 0.5, 0.05, { vib });
  }
}

// ================= Undertow: Black Ice's Lounge, built up to something epic =================
// A filtered noise whoosh that rises into the next downbeat
function riser(t, dur) {
  const src = ctx.createBufferSource(); src.buffer = noise;
  const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 2;
  f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(7000, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + dur * 0.95); g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(f).connect(g).connect(mus); src.start(t, 0, Math.min(dur, 1.95)); src.stop(t + dur);
}
function playUndertow(S, s, t) {
  const lvl = intensity, bar = Math.floor(s / 16) % 4, i = s % 16, s16 = 60 / bpm / 4, r = S.roots[bar], ch = S.triads[bar];
  // The Lounge groove, at every level: root and the note just above it on 8ths, over a broken kick
  if (i % 2 === 0) fm(t, r + (i % 4 === 2 ? S.nb[bar] : 0), s16 * 1.6, { ratio: 1, index: 300, indexEnd: 60, indexTime: 0.5, gain: 0.4, attack: 0.004, out: bassBus });
  if ((lvl >= 4 ? [0, 4, 7, 8, 10, 12] : lvl >= 2 ? [0, 7, 10] : [0, 10]).includes(i)) kick(t, 0.85);
  if (lvl >= 3 && i === 15) kick(t, 0.35);
  // Tension: a ticking clock (a muted high tick every 16th, accented on the beat) and a shaker
  if (lvl >= 1 && lvl < 4) fm(t, 88, s16 * 0.4, { ratio: 4, index: 400, indexEnd: 10, gain: i % 4 === 0 ? 0.035 : 0.018, attack: 0.001 });
  if (lvl >= 1 && i % 4 === 2) noiseHit(t, "highpass", 6000, 0.03, 0.05);
  // Combat: a real backbeat and a plucked arpeggio sequence (8ths, then 16ths from Critical)
  if (lvl >= 2 && (i === 12 || (lvl >= 3 && i === 4))) { clap(t, 0.32); noiseHit(t, "bandpass", 1800, 0.18, 0.12, 0.7); }
  if (lvl >= 2 && lvl < 4 && (lvl >= 3 || i % 2 === 0)) fm(t, ch[[0, 1, 2, 1, 0, 2, 1, 2][(i >> (lvl >= 3 ? 0 : 1)) % 8]] + 12, s16 * 1.2, { ratio: 2, index: 250, indexEnd: 10, gain: 0.04, attack: 0.002 });
  // Critical (Jason, 2026-12-01): the held low chords that used to start at Last Stand. The high theme is gone.
  if (lvl >= 3 && i === 0) { drone(t, r + 12, s16 * 16, lvl >= 4 ? 0.42 : 0.32); drone(t, r + 19, s16 * 16, lvl >= 4 ? 0.26 : 0.2); }
  // Last Stand (Jason, 2026-12-01): a new fast lead takes over. A punchy synth riffing every 16th in the middle
  // range (nothing high), a 4-note figure that repeats and moves with the chords, doubled an octave down.
  // It replaces the tick and the plucked pattern so it has room. Toms, crashes and a clap roll stay.
  if (lvl >= 4) {
    const n = S.riff[bar][i], acc = i % 4 === 0;
    fm(t, n, s16 * 0.85, { ratio: 1, index: acc ? 560 : 420, indexEnd: 120, indexTime: 0.6, gain: acc ? 0.1 : 0.075, attack: 0.003 });
    fm(t, n - 12, s16 * 0.85, { ratio: 1, index: 300, indexEnd: 60, gain: 0.05, attack: 0.003 });
    fm(t, third(S, n, bar), s16 * 0.85, { ratio: 1, index: 380, indexEnd: 100, gain: 0.04, attack: 0.003 }); // riff harmony
    // Going wild (Jason, 2026-12-01). The slow theme returns underneath as a low anthem against the fast riff
    for (const [at, m, len] of S.lead[bar]) if (at === i) fm(t, m - 12, s16 * len * 0.97, { ratio: 1, index: 220, indexEnd: 110, gain: 0.07, attack: 0.05 });
    // Big chord stabs on each downbeat and pushed on the last 8th of the bar
    if (i === 0 || i === 14) for (const m of S.triads[bar]) fm(t, m, s16 * (i === 0 ? 3 : 1.5), { ratio: 1, index: 420, indexEnd: 100, gain: 0.045, attack: 0.003 });
    // Bass doubles to 16ths with a sub octave under it
    if (i % 2 === 1) fm(t, r, s16 * 0.9, { ratio: 1, index: 260, indexEnd: 50, gain: 0.26, attack: 0.003, out: bassBus });
    if (i % 2 === 0) fm(t, r - 12, s16 * 1.6, { ratio: 1, index: 60, indexEnd: 10, gain: 0.3, attack: 0.004, out: bassBus });
    // Drums: 16th hats with open hats on the offbeats, ghost snares, war toms, a tom fill in bar 2
    noiseHit(t, "highpass", 8500, i % 4 === 2 ? 0.07 : 0.035, i % 4 === 2 ? 0.15 : 0.025);
    if ([6, 9, 14].includes(i)) noiseHit(t, "bandpass", 1800, 0.08, 0.06, 0.7);
    if ([0, 3, 6].includes(i)) warTom(t, i === 0 ? 0.5 : 0.38);
    if (bar === 1 && i >= 12) warTom(t, 0.3 + (i - 12) * 0.06);
    if (i === 0) noiseHit(t, "highpass", 5000, 0.18, 1.2, 0.7);
    // Into the top of the loop: a snare roll that builds, a rising whoosh, and a falling boom when it lands
    if (bar === 3 && i >= 8) chipSnare(t, 0.08 + (i - 8) * 0.03);
    if (bar === 3 && i === 0) riser(t, s16 * 16);
    if (bar === 0 && i === 0) triDrop(t, 50, 26, 0.5, 0.45);
  }
}

const PLAYERS = { chip: playChip, fm: playFM, organ: playOrgan, undertow: playUndertow };
const playStep = (s, t) => { const S = SONGS[song]; PLAYERS[S.kind](S, s, t); };

// ================= Hits =================
// ================= Electric guitar (plucked string, overdriven) =================
const P5 = [0, 3, 5, 7, 10]; // minor pentatonic
const strings = new Map();
function stringBuf(note, dur, mute) {
  const sec = Math.ceil(dur * 2) / 2;
  const key = `${note}|${sec}|${mute ? 1 : 0}`;
  if (strings.has(key)) return strings.get(key);
  const sr = ctx.sampleRate, f = midi(note);
  const N = Math.max(2, Math.round(sr / f - 0.5));
  const rate = (N + 0.5) * f / sr; // corrects the tuning of a whole-sample string
  const len = Math.ceil((sec + 0.2) * sr * 1.25);
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const loss = Math.pow(0.5, 1 / (f * (mute ? 0.06 : 1.6)));
  let prev = 0;
  for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; prev = mute ? prev * 0.6 + r * 0.4 : r; d[i] = prev; }
  for (let i = N; i < len; i++) d[i] = loss * 0.5 * (d[i - N] + d[Math.max(0, i - N - 1)]);
  const v = { buf, rate };
  strings.set(key, v);
  return v;
}
// o: gain, mute, bend (semitones up, early), vib (depth), dive (semitones down, at the end)
function gtr(t, note, dur, o = {}) {
  note += shift;
  while (note > 93) note -= 12;
  const { buf, rate } = stringBuf(note, dur, !!o.mute);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const pr = src.playbackRate;
  pr.setValueAtTime(rate, t);
  const held = rate * Math.pow(2, (o.bend || 0) / 12);
  if (o.bend) { pr.setValueAtTime(rate, t + dur * 0.15); pr.linearRampToValueAtTime(held, t + dur * 0.32); }
  if (o.dive) { pr.setValueAtTime(held, t + dur * 0.6); pr.exponentialRampToValueAtTime(held * Math.pow(2, -o.dive / 12), t + dur * 0.97); }
  if (o.vib) {
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.5;
    const lg = ctx.createGain(); lg.gain.setValueAtTime(0, t + dur * 0.33); lg.gain.linearRampToValueAtTime(held * 0.025 * o.vib, t + dur * 0.5);
    lfo.connect(lg).connect(pr); lfo.start(t); lfo.stop(t + dur + 0.02);
  }
  const peak = o.gain ?? 0.5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(peak, t); g.gain.setValueAtTime(peak, t + Math.max(dur - 0.03, 0.01)); g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(g).connect(gtrIn);
  src.start(t); src.stop(t + dur + 0.02);
}
// Power chord: root, fifth, octave, strummed
function chord(t, root, dur, o = {}) {
  [0, 7, 12].forEach((iv, k) => gtr(t + k * 0.007, root + iv, Math.max(dur - k * 0.007, 0.05), { gain: 0.32, mute: o.mute }));
}
// Pick slide down the strings
function slide(t) {
  const s = ctx.createBufferSource(); s.buffer = noise;
  const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 3;
  f.frequency.setValueAtTime(2500, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.4);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.6, t); g.gain.linearRampToValueAtTime(0, t + 0.45);
  s.connect(f).connect(g).connect(gtrIn); s.start(t); s.stop(t + 0.5);
}
const crash = (t, p = 0.3) => noiseHit(t, "highpass", 5000, p, 1.5, 0.7, bus);
const snare = (t, p) => chipSnare(t, p, bus);
const kk = t => chipKick(t, bus);
// Guitar root in the song's key, low on the neck (D2 to C#3)
const gRoot = () => 38 + ((SONGS[song].tonic - 2 + 12) % 12);
const pent = (R, k) => R + 12 + 12 * Math.floor(k / 5) + P5[k % 5];

// ================= Hits: 8-bit, same voices and key as Boss Fight (D harmonic minor) =================
// The old console trick for a chord on one voice: flick through the notes 50 times a second.
function nesChord(t, notes, dur, duty, peak, rise = 0) {
  const osc = ctx.createOscillator(); osc.setPeriodicWave(WAVES[duty]);
  const step = 1 / 50, n = Math.max(1, Math.floor(dur / step));
  for (let k = 0; k < n; k++) osc.frequency.setValueAtTime(midi(notes[k % notes.length] + shift + rise * k / n), t + k * step);
  const g = ctx.createGain();
  g.gain.setValueAtTime(peak, t); g.gain.setValueAtTime(peak, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g).connect(bus); osc.start(t); osc.stop(t + dur + 0.02);
}
const boom = (t, p = 0.4, len = 0.5) => noiseHit(t, "lowpass", 1800, p, len, 0.7, bus);
function triDrop(t, from, to, dur, peak = 0.45) {
  const o = ctx.createOscillator(); o.type = "triangle";
  o.frequency.setValueAtTime(midi(from + shift), t); o.frequency.exponentialRampToValueAtTime(midi(to + shift), t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(peak, t); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
// A short stack of pulse notes: top on 25%, the rest on 50%
function stab(t, notes, dur, o = {}) {
  notes.forEach((n, k) => pulse(t, n, dur, k ? 0.5 : 0.25, k ? 0.045 : 0.085, { out: bus, vib: k ? 0 : o.vib }));
}

// Damage riff. tier = digits - 1 (11-99 is 1, 100-999 is 2, ...). 100s are the everyday hit.
// Built from the song's own tense chord (A major, with C#) landing on D minor.
function riff(t0, T, dmg = 0) {
  const s = 60 / bpm / 8, at = x => t0 + x * s; // 32nd notes
  const p = (x, n, duty = 0.25, peak = 0.08) => pulse(at(x), n, s * 0.95, duty, peak, { out: bus });
  if (T === 1) { // a quick octave stab, played once per 10 damage (Jason, 2026-12-01): 45 damage is 4 stabs
    const n = stabCount(dmg);
    for (let k = 0; k < n; k++) { stab(at(k * 2), [86, 74], s * 1.6); snare(at(k * 2), 0.18); }
    return (n * 2 + 1) * s;
  }
  let x = 0;
  if (T >= 3) { for (let k = 0; k < 4; k++) snare(at(k), 0.08 + k * 0.05); x = 4; }
  const run = [69, 73, 76, 81];
  run.forEach((n, k) => p(x + k, n)); x += 4;
  if (T >= 3) { [81, 85, 88, 93].forEach((n, k) => p(x + k, n, 0.125, 0.07)); x += 4; }
  if (T >= 4) { // a diminished cascade up two octaves
    const dim = [73, 76, 79, 82];
    for (let k = 0; k < 8; k++) p(x + k, dim[k % 4] + 12 * Math.floor(k / 4), 0.25, 0.075);
    x += 8;
  }
  if (T >= 5) { // the run climbs again, a half step higher each time
    for (let r = 1; r <= Math.min(T - 4, 4); r++) { run.forEach((n, k) => p(x + k, n + r + 12)); x += 4; }
  }
  // Landing on D minor
  const hold = T === 2 ? 4 : T === 3 ? 6 : 8 + Math.max(0, T - 5) * 4;
  stab(at(x), [86, 81, 77], hold * s, { vib: T >= 4 ? 1 : 0 });
  kk(at(x)); boom(at(x), Math.min(0.25 + 0.05 * T, 0.6), 0.3 + 0.05 * T);
  if (T >= 3) tri(at(x), 50, hold * s, 0.4, bus);
  if (T >= 4) crash(at(x), 0.25);
  if (T >= 5) nesChord(at(x), [62, 65, 69, 74], hold * s, 0.125, 0.04);
  return (x + hold) * s;
}

// Critical hit: one fixed sound. Three options to choose from.
const CRITS = {
  // A: a rising console chord, an explosion, then BAM ... BAM
  shatter(t) {
    const e = 30 / bpm; // an 8th note
    nesChord(t, [62, 65, 69, 74], e * 3, 0.25, 0.08, 12);
    nesChord(t, [50, 53, 57, 62], e * 3, 0.5, 0.05, 12);
    kk(t); boom(t, 0.5, 0.9); crash(t, 0.3); triDrop(t, 74, 26, e * 3);
    for (const [d, len] of [[4, 1], [6, 4]]) {
      stab(t + d * e, [86, 81, 77], len * e, { vib: len > 1 ? 1 : 0 });
      tri(t + d * e, 38, len * e, 0.45, bus); kk(t + d * e); boom(t + d * e, 0.3, 0.3);
    }
    return 10 * e;
  },
  // B: a fast harmonic-minor run down, then the menacing half step (B flat to A)
  boss(t) {
    const s = 60 / bpm / 8, e = 30 / bpm;
    crash(t, 0.3); kk(t);
    [86, 85, 82, 81, 79, 77, 76, 74, 73].forEach((n, k) => pulse(t + k * s, n, s * 0.95, 0.25, 0.08, { out: bus }));
    const b = t + 10 * s;
    stab(b, [82, 77, 70], e * 2); tri(b, 46, e * 2, 0.45, bus); kk(b); boom(b, 0.35, 0.4);
    stab(b + e * 2, [81, 76, 73], e * 4, { vib: 1 }); tri(b + e * 2, 45, e * 4, 0.45, bus); kk(b + e * 2); boom(b + e * 2, 0.4, 0.6);
    return 10 * s + e * 6;
  },
};

const CRIT_NAMES = { shatter: "A, Shatter", boss: "B, Boss Hit" };
// Any damage plays: 1-99 is the small riff, then one size up per extra digit
// "e" numbers (2026-12-08): the biggest riff from a quintillion up (see engine/musicrules.js)
const riffTier = d => (d < 1 ? 0 : d < 100 ? 1 : Math.min(18, d < 1e21 ? String(Math.floor(d)).length - 1 : 18));
// Small riff stabs (Jason, 2026-12-01): at least 1, 2 for 10-29, then one per 10 damage
const stabCount = d => (d < 10 ? 1 : d < 30 ? 2 : Math.floor(d / 10));

// Lower the loop (and the bass most) while a hit plays, so it punches through
function duck(t, dur) {
  for (const [g, low] of [[bassBus.gain, 0.3], [mus.gain, 0.6]]) {
    g.cancelScheduledValues(t);
    g.setTargetAtTime(low, t, 0.02);
    g.setTargetAtTime(1, t + dur, 0.15);
  }
}
function fireSting(st, t) {
  const len = onStings(() => inKey(() => (st.kind === "crit" ? CRITS[st.style](t) : riff(t, st.tier, st.dmg))));
  duck(t, len);
}

// ================= End of the fight =================
const riffMarks = s => ({ len: 34 * s, marks: { slam: 4 * s, pump: [12 * s, 16 * s, 28 * s] } });
const loseMarks = s => ({ len: 28 * s, marks: { letters: [0, 3 * s, 6 * s, 9 * s], slam: 12 * s, sag: 13 * s } });
// ================= End of the fight =================
// Victory plays the theme song's red drop (Jason, 2026-12-24: "I like red drop full"): 1:19.36 to 1:27.74 of
// vector-theme.m4a, cut to its own small file. The word lands on the drop (1:20.15), the screen pumps on each bar, and
// it ends on the song's next big hit (1:26.82), before the four tiny beats that lead on. If the file isn't here yet,
// the old fanfare below plays instead.
const DROP_URL = "assets/music/victory-drop.m4a", DROP_AT = 0.79, DROP_BAR = 4 * 60 / 143.5, DROP_HIT = 7.46;
const winMarks = () => ({ len: DROP_HIT + 0.15, marks: { slam: DROP_AT, pump: [1, 2, 3].map(n => DROP_AT + n * DROP_BAR).concat(DROP_HIT) } });
let dropBuf = null, dropLoading = null;
function loadDrop() {
  if (dropBuf || !sound.ctx) return Promise.resolve();
  return dropLoading ||= fetch(DROP_URL).then(r => { if (!r.ok) throw new Error(`song ${r.status}`); return r.arrayBuffer(); })
    .then(a => sound.ctx.decodeAudioData(a)).then(b => { dropBuf = b; }).catch(() => {}).finally(() => { dropLoading = null; });
}
function redDrop(t0) {
  const c = ctx, src = c.createBufferSource(), vol = c.createGain();
  src.buffer = dropBuf; src.connect(vol).connect(sound.music); src.start(t0);
  // Closing the card early fades it out.
  const stop = () => { vol.gain.setValueAtTime(1, c.currentTime); vol.gain.linearRampToValueAtTime(0, c.currentTime + 0.4); src.stop(Math.max(t0, c.currentTime) + 0.45); };
  return { ...winMarks(), stop };
}
const finale = (kind, t) => inKey(() => (kind !== "win" ? gameOver(t) : dropBuf ? redDrop(t) : victory(t)));
// The old Victory fanfare: a snare pickup, then Bb - C - D MAJOR (the minor key finally resolves), then a last stab.
// Returns { len, marks } where marks are the beats the screen pumps on (seconds from the start).
function victory(t0) {
  const s = 60 / bpm / 4, at = x => t0 + x * s;
  // Pickup: a snare roll and a rising D minor arpeggio
  for (let x = 0; x < 4; x++) { snare(at(x), 0.12 + x * 0.07); pulse(at(x), [62, 65, 69, 74][x], s * 0.9, 0.25, 0.07, { out: bus }); }
  // Fanfare: [step, lead, harmony, length]
  const fan = [[4,74,70,2],[6,74,70,1],[7,77,74,1],[8,76,72,2],[10,76,72,1],[11,79,76,1],[12,78,74,2],[14,81,78,2],[16,86,81,12]];
  for (const [x, n, h, len] of fan) {
    const vib = len >= 3 ? 1 : 0;
    pulse(at(x), n, len * s * 0.95, 0.25, 0.09, { vib, out: bus });
    pulse(at(x), h, len * s * 0.95, 0.5, 0.05, { vib, out: bus });
  }
  for (const [x, r, len] of [[4, 46, 4], [8, 48, 4], [12, 50, 16]]) {
    tri(at(x), r, len * s, 0.4, bus);
    chord(at(x), r, len * s);
    kk(at(x));
  }
  crash(at(4)); crash(at(12));
  // The last stab
  chord(at(28), 50, s * 3); tri(at(28), 38, s * 3, 0.45, bus); kk(at(28)); crash(at(28), 0.35);
  pulse(at(28), 86, s * 3, 0.25, 0.09, { out: bus }); pulse(at(28), 81, s * 3, 0.5, 0.05, { out: bus });
  return riffMarks(s);
}
// Game over: slow, sliding down a half step at a time to D minor, then everything sinks.
function gameOver(t0) {
  const s = 60 / 96 / 4, at = x => t0 + x * s;
  const notes = [[0, 77, 69, 4], [4, 76, 68, 4], [8, 75, 67, 4], [12, 74, 65, 16]];
  for (const [x, n, h, len] of notes) {
    const last = x === 12;
    pulse(at(x), n, len * s * 0.97, 0.25, 0.085, { vib: 1, droop: last ? 3 : 0, out: bus });
    pulse(at(x), h, len * s * 0.97, 0.5, 0.05, { vib: 1, droop: last ? 3 : 0, out: bus });
  }
  // Bass holds D, then slides down an octave
  const o = ctx.createOscillator(); o.type = "triangle";
  o.frequency.setValueAtTime(midi(50 + shift), at(0)); o.frequency.setValueAtTime(midi(50 + shift), at(13)); o.frequency.exponentialRampToValueAtTime(midi(38 + shift), at(27));
  const g = ctx.createGain(); g.gain.setValueAtTime(0.4, at(0)); g.gain.setValueAtTime(0.4, at(24)); g.gain.linearRampToValueAtTime(0, at(28));
  o.connect(g).connect(bus); o.start(at(0)); o.stop(at(28) + 0.05);
  kk(at(0));
  // A low D power chord that dives as it fades
  [0, 7, 12].forEach((iv, k) => gtr(at(12) + k * 0.01, 38 + iv, 16 * s, { gain: 0.3, dive: 12 }));
  noiseHit(at(12), "lowpass", 400, 0.5, 1.2, 0.7, bus);
  return loseMarks(s);
}

// The animated card. Timed from the audio clock so it lands on the music.
let ko = null;
function burstSVG() {
  const pts = [];
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2, out = k % 2 === 0, j = out ? 1 + ((k * 37) % 7) / 30 : 1;
    pts.push(`${(Math.cos(a) * (out ? 98 : 70) * j).toFixed(1)},${(Math.sin(a) * (out ? 58 : 40) * j).toFixed(1)}`);
  }
  return `<svg viewBox="-110 -70 220 140" aria-hidden="true"><polygon points="${pts.join(" ")}" class="ko-edge" fill="#071410" stroke-width="4" stroke-linejoin="round"/><polygon points="${pts.join(" ")}" fill="none" stroke="#145c33" stroke-width="2" transform="scale(.9)"/></svg>`;
}
function showCard(kind, startAt, res, onClose) {
  closeCard(true);
  const el = document.createElement("div");
  el.className = `ko ${kind === "win" ? "win" : "lose"}`;
  el.setAttribute("role", "alert");
  el.innerHTML = `<div class="ko-lines"></div><div class="ko-stage">${kind === "win" ? `<div class="ko-burst">${burstSVG()}</div>` : ""}<div class="ko-word">${
    kind === "win" ? vectorVictory() : [..."GAME OVER"].map(c => (c === " " ? " " : `<span>${c}</span>`)).join("")}</div></div><div class="ko-flash"></div>`;
  const timers = [];
  const card = { el, timers, stop: res.stop };
  ko = card;
  const msFromNow = sec => Math.max(0, (startAt + sec - clock()) * 1000);
  const at = (sec, fn) => timers.push(setTimeout(fn, msFromNow(sec)));
  const stage = () => el.querySelector(".ko-stage"), word = () => el.querySelector(".ko-word");
  const replay = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  const impact = () => { replay(el.querySelector(".ko-flash"), "go"); replay(stage(), "shake"); };
  at(0, () => { document.body.append(el); if (kind === "lose") document.body.classList.add("gameover"); });
  if (kind === "win") {
    at(res.marks.slam, () => { el.querySelector(".ko-burst").classList.add("go"); word().classList.add("go"); impact(); });
    for (const p of res.marks.pump) at(p, () => replay(stage(), "pump"));
  } else {
    const spans = () => el.querySelectorAll(".ko-word span");
    res.marks.letters.forEach((sec, k) => at(sec, () => spans()[k].classList.add("go")));
    at(res.marks.slam, () => { [...spans()].slice(4).forEach(s => s.classList.add("go")); impact(); });
    at(res.marks.sag, () => word().classList.add("sag"));
  }
  at(res.len + 0.9, () => closeCard());
  el.addEventListener("click", () => closeCard());
  card.onClose = onClose;
}
function closeCard(now) {
  if (!ko) return;
  const { el, timers, onClose, stop } = ko;
  ko = null;
  stop?.();
  onClose?.();
  timers.forEach(clearTimeout);
  document.body.classList.remove("gameover");
  if (now) { el.remove(); return; }
  el.classList.add("out");
  setTimeout(() => el.remove(), 450);
}

// ================= Scheduler =================
let pendingEnd = null, waitingEnd = null; // waitingEnd: the red drop is still loading
function schedule() {
  if (!playing) return;
  while (nextTime < ctx.currentTime + LOOKAHEAD) {
    if (pendingEnd && step % 4 === 0) {
      const { kind, card, onClose } = pendingEnd, t = nextTime;
      pendingEnd = null;
      const res = finale(kind, t);
      if (card) showCard(kind, t, res, onClose); else onClose?.();
      pendingIntensity = intensity = 0;
      bpm = SONGS[song].bpm[0];
      step = 0;
      nextTime = t + res.len + 0.5;
      continue;
    }
    if (step % 16 === 0 && (pendingIntensity !== intensity || pendingSong !== song)) {
      intensity = pendingIntensity;
      song = pendingSong;
      bpm = SONGS[song].bpm[intensity];
    }
    const s16 = 60 / bpm / 4;
    const t = nextTime + (step % 2 === 1 ? s16 * SONGS[song].swing : 0);
    playStep(step, t);
    if (step % 2 === 0) while (stings.length) fireSting(stings.shift(), t); // hits wait for the next half-beat
    nextTime += s16;
    step = (step + 1) % 64;
  }
}

function queueSting(st) {
  if (!init()) return;
  stings.push(st);
  if (!playing) while (stings.length) fireSting(stings.shift(), ctx.currentTime + 0.03); // no loop here: play right away
}

export const music = {
  songs: () => Object.entries(SONGS).map(([id, S]) => ({ id, name: S.name, desc: S.desc })),
  get playing() { return playing; },
  get level() { return pendingIntensity; },
  // A Victory / Game Over card is waiting for its beat or on screen
  get ending() { return Boolean(pendingEnd || waitingEnd || ko); },
  setSong(id) {
    if (!SONGS[id]) return;
    pendingSong = id;
    if (!playing) { song = id; bpm = SONGS[song].bpm[intensity]; }
  },
  start() {
    if (playing) return true;
    if (!init()) return false;
    loadDrop();
    playing = true; step = 0; stings.length = 0; pendingEnd = waitingEnd = null;
    intensity = pendingIntensity = 0; song = pendingSong; bpm = SONGS[song].bpm[0];
    for (const g of [bassBus.gain, mus.gain]) { g.cancelScheduledValues(0); g.value = 1; }
    nextTime = ctx.currentTime + 0.06;
    timer = setInterval(schedule, 25);
    schedule();
    return true;
  },
  stop() {
    playing = false; clearInterval(timer); timer = null;
    stings.length = 0; pendingEnd = waitingEnd = null;
    intensity = pendingIntensity = 0;
  },
  setLevel(n) {
    pendingIntensity = Math.max(0, Math.min(4, n));
    if (!playing) intensity = pendingIntensity;
  },
  hit(damage) {
    const tier = riffTier(damage);
    if (tier) queueSting({ kind: "dmg", tier, dmg: damage });
  },
  crit() { queueSting({ kind: "crit", style: Math.random() < 0.5 ? "shatter" : "boss" }); },
  // The finale (sound: this device plays it) and its card (card: show it). onClose runs when the card goes.
  end(kind, { sound: withSound = true, card = true, onClose } = {}) {
    stings.length = 0;
    if (withSound && playing) { pendingEnd = { kind, card, onClose }; return; } // lands on the next beat
    if (withSound && init()) {
      const go = () => {
        const t = ctx.currentTime + 0.08, res = finale(kind, t);
        if (card) showCard(kind, t, res, onClose); else onClose?.();
      };
      if (kind !== "win" || dropBuf) { go(); return; }
      const me = waitingEnd = {}; // the song's file first (1.5 s at most)
      Promise.race([loadDrop(), new Promise(r => setTimeout(r, 1500))]).then(() => { if (waitingEnd === me) { waitingEnd = null; go(); } });
      return;
    }
    // No sound here: the card alone, on the same timing
    if (card) showCard(kind, clock() + 0.05, kind === "win" ? winMarks() : loseMarks(60 / 96 / 4), onClose);
    else onClose?.();
  },
  closeCard: () => closeCard(true),
};

// The sound was rebuilt after getting stuck (ui/sound.js): a loop that was playing starts again on the new one.
if (typeof window !== "undefined") window.addEventListener("vector-sound-rebuilt", () => {
  const was = playing;
  if (was) music.stop();
  if (was) music.start();
});
