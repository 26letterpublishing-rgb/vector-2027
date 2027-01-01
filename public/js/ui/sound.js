// Sound effects. By default the sounds are synthesized in the browser
// (Web Audio) in a 16-bit console style: coarse sample-and-hold "crushing",
// square/triangle tones and noise bursts.
//
// To use your own recordings instead, drop files into public/assets/sounds/
// named swoop.(wav|mp3|ogg) and bash.(wav|mp3|ogg). They are picked up
// automatically on load.
//
// Browsers only allow sound after the first tap or click, so the audio
// engine starts on the first interaction.

import { awardSound } from "./attraward.js";
import { audioPrefs } from "./audioprefs.js";

const CUSTOM_NAMES = ["swoop", "bash"];
const CUSTOM_EXTENSIONS = ["wav", "mp3", "ogg"];
const BASH_DELAY = 0.17; // seconds between the swoop and the bash
// Dice clatter loudness relative to Spaceship Architect's original level
// (raised on 2026-11-28 because the original was quiet next to the punch sounds).
const DICE_VOLUME = 4;

// Gunshot sounds by weapon (2026-11-29). crack: the supersonic snap's
// filter; blast/blastTo: how long the muzzle blast rings and how low it
// falls; thump: the low thump's pitch; click: when the action cycles.
const GUN_SOUNDS = {
  pistol: { crack: 2500, crackGain: 1.0, blast: 0.22, blastTo: 350, body: 900, thump: 170, thumpGain: 1.1, verb: 1, click: 0.045 },
  smg: { crack: 3200, crackGain: 0.85, blast: 0.14, blastTo: 500, body: 1200, thump: 200, thumpGain: 0.7, verb: 0.7, click: 0.03 },
  rifle: { crack: 2200, crackGain: 1.0, blast: 0.26, blastTo: 300, body: 800, thump: 150, thumpGain: 1.1, verb: 1, click: 0.05 },
  shotgun: { crack: 1400, crackGain: 0.8, blast: 0.4, blastTo: 160, body: 500, thump: 110, thumpGain: 1.4, verb: 1.2, click: 0.32 },
  // A silenced shot (Silencer, Hushpuppy, Whisper guns): a soft cough and the action cycling.
  silenced: { crack: 5200, crackGain: 0.18, blast: 0.07, blastTo: 900, body: 1600, thump: 260, thumpGain: 0.2, verb: 0.15, click: 0.03 },
  sniper: { crack: 1800, crackGain: 1.2, blast: 0.55, blastTo: 140, body: 650, thump: 95, thumpGain: 1.5, verb: 1.6, click: 0.5 },
};
// Two scheduling mistakes throw inside Web Audio and silence the rest of whatever was playing (2026-12-08: a hit in
// "e" range scheduled a sound before "now" and the whole damage show died). Make both harmless everywhere, once:
// a fade to exactly 0 (or a broken number) fades to almost 0, and a start time below 0 starts now.
let safe = false;
function safeScheduling() {
  if (safe || typeof AudioParam === "undefined") return;
  safe = true;
  const ramp = AudioParam.prototype.exponentialRampToValueAtTime;
  AudioParam.prototype.exponentialRampToValueAtTime = function (value, time) {
    const v = Number.isFinite(value) && value !== 0 ? value : 0.0001;
    return ramp.call(this, v, Number.isFinite(time) ? Math.max(0, time) : 0);
  };
  // Buffer sources have a start() of their own (offset, duration), so both get it.
  for (const Src of [window.AudioScheduledSourceNode, window.AudioBufferSourceNode]) {
    if (!Src || !Object.prototype.hasOwnProperty.call(Src.prototype, "start")) continue;
    const start = Src.prototype.start;
    Src.prototype.start = function (when, ...rest) { return start.call(this, Number.isFinite(when) ? Math.max(0, when) : 0, ...rest); };
  }
}
class SoundBoard {
  constructor() {
    this.ctx = null;
    this.volume = 0.7; // the effects mix level that Master/Effects at full give
    this.custom = {};
    this.noise = null;
    if (typeof window === "undefined") { this.enabled = true; return; } // tests (no browser)
    this.enabled = audioPrefs().sound;
    // Phones and iPads (2026-11-29: "I never hear the audio play"):
    // - iOS only lets sound start inside a real tap, which Safari counts on
    //   touchend / click (not always touchstart), so listen to all of them.
    // - iOS stops the sound ("interrupted", not "suspended") after a call,
    //   a locked screen or switching apps; resume from either on the next tap
    //   or when the page comes back.
    // - The iPhone's Ring/Silent switch mutes web sound by default. Ask for
    //   "playback" sound like a video (navigator.audioSession, Safari 17+);
    //   on older iOS, a silent looping <audio> does the same.
    const unlock = () => { this.tapped = true; this.unlock(); };
    for (const type of ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown"]) window.addEventListener(type, unlock, { passive: true, capture: true });
    // Jason, 2026-12-04: "I close the app and the background sounds still play." The
    // "playback" setting below makes a phone treat the page like a music player, so
    // pause all of the game's sound whenever the page is hidden (another app, the home
    // screen, a locked phone, a minimized window, another tab) and resume on return.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") { this.wake(); this.keepAlive?.play().catch(() => {}); }
      else this.sleep();
    });
    window.addEventListener("pagehide", () => this.sleep());
    window.addEventListener("pageshow", () => { if (document.visibilityState === "visible") this.wake(); });
    // Jason (2026-12-17): "Audio keeps coming and going. Switching tabs sometimes helps." While the page shows, a
    // paused sound is woken again every second, not only when the tab comes back.
    setInterval(() => { this.wake(); this.checkHealth(); }, 1000);
    document.addEventListener("visibilitychange", () => { this.health = null; });
    // Jason (2026-12-17): "im always finding a random thing without sound, but i can't reproduce it". A new page (the
    // fight after the lobby, say) had no sound at all until its first tap. Once this browser tab has made sound, the
    // next page sets it up straight away; where the browser allows it (most computers), it plays before any tap.
    try { if (sessionStorage.getItem("vector.soundUsed") === "1") this.unlock(); } catch { /* storage blocked */ }
  }

  // Jason (2026-12-17): "if i click roll credits, then go to a different tab and back again, ill never be able to
  // trigger the audio/music again. Its permanently muted." A phone can leave the sound stuck after a tab or app
  // switch: paused for good however often it's woken, or "running" with its clock frozen (no sound at all). Once a
  // second, while the page shows and has been tapped: stuck for 3 s means broken, and the next tap builds a fresh one.
  checkHealth() {
    const c = this.ctx;
    if (!c || !this.enabled || c.state === "closed" || document.visibilityState !== "visible" || !this.mayResume()) { this.health = null; return; }
    const now = performance.now(), h = this.health;
    if (!h || h.state !== c.state) { this.health = { at: now, t: c.currentTime, state: c.state }; return; }
    if (now - h.at < 3000) return;
    const stuck = c.state !== "running" || c.currentTime - h.t < 0.1;
    this.health = { at: now, t: c.currentTime, state: c.state };
    if (stuck && !this.broken) { this.broken = true; console.info(`sound: stuck (${c.state}); a fresh one on the next tap`); }
  }

  // Throw the stuck sound away and build a new one (inside a tap, so a phone lets it play). Anything holding pieces
  // of the old one (the fight music, the menu hum) hears "vector-sound-rebuilt" and starts again on the new one.
  rebuild() {
    const old = this.ctx;
    this.broken = false; this.health = null; this.queuedAt = null; this.ctx = null;
    try { old?.close?.().catch(() => {}); } catch { /* already gone */ }
    this.unlock();
    window.dispatchEvent(new Event("vector-sound-rebuilt"));
  }

  // Would the browser let a paused sound start again now? Only after a tap on this page.
  mayResume() { return navigator.userActivation ? navigator.userActivation.hasBeenActive : Boolean(this.tapped); }

  // Start a paused sound and wait for it, at most ms (resume() can wait for ever on a phone until the next tap).
  async resumeSoon(ms = 800) {
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state === "running") return;
    await Promise.race([this.ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, ms))]);
  }

  // Resume a context the browser paused or iOS interrupted (only while the page is showing).
  wake() {
    if (document.visibilityState !== "visible") return;
    if (this.ctx && this.ctx.state !== "running" && this.ctx.state !== "closed") this.ctx.resume().catch(() => {});
  }

  // The page went away: stop every sound (the music loop and the terminal hum included).
  sleep() {
    this.keepAlive?.pause();
    if (this.ctx && this.ctx.state === "running") this.ctx.suspend().catch(() => {});
  }

  // Older iOS: a silent, looping media element switches the page to
  // "playback" sound, so the Ring/Silent switch doesn't mute the game.
  startKeepAlive() {
    if (this.keepAlive) { if (this.keepAlive.paused && document.visibilityState === "visible") this.keepAlive.play().catch(() => {}); return; }
    if ("audioSession" in navigator || !/iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent) || !("ontouchend" in document)) return;
    const rate = 8000;
    const samples = rate / 2;
    const bytes = new Uint8Array(44 + samples);
    const view = new DataView(bytes.buffer);
    const text = (at, s) => [...s].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
    text(0, "RIFF"); view.setUint32(4, 36 + samples, true); text(8, "WAVEfmt ");
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true);
    text(36, "data"); view.setUint32(40, samples, true);
    bytes.fill(128, 44); // 8-bit silence
    const el = document.createElement("audio");
    el.src = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
    el.loop = true;
    el.setAttribute("playsinline", "");
    el.setAttribute("x-webkit-airplay", "deny");
    el.play().catch(() => {});
    this.keepAlive = el;
  }

  unlock() {
    // Stuck (checkHealth): first try waking it in this tap; if it still won't run, build a fresh one.
    if (this.ctx && this.broken && !this.fixing) {
      if (this.ctx.state === "running") { this.rebuild(); return; } // running with a frozen clock: no point waking it
      this.fixing = true;
      this.wake();
      setTimeout(() => { this.fixing = false; if (this.broken && this.ctx?.state !== "running") this.rebuild(); else this.broken = false; }, 300);
    }
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* not allowed */ }
      this.ctx = new Ctx();
      // Pieces built on demand belong to one sound: after a rebuild they're built again on the new one (a bus left
      // on the old one made every click sound fail, and with it the button's own action).
      this.charBus = null; this.gunIn = null;
      // Volume (Jason, 2026-12-01): out = the Master slider; fx = Effects; music = Music.
      // "master" stays the name of the effects mix that every sound already uses.
      this.out = this.ctx.createGain();
      // The gate: closes for a moment when sound comes back after a long pause, so a pile of old sounds queued
      // while it was paused doesn't all burst out at once (see ready()).
      this.gate = this.ctx.createGain();
      this.out.connect(this.gate).connect(this.outputLimiter(this.ctx)).connect(this.ctx.destination);
      this.ctx.addEventListener?.("statechange", () => this.onState());
      safeScheduling();
      try { sessionStorage.setItem("vector.soundUsed", "1"); } catch { /* storage blocked */ }
      this.fx = this.ctx.createGain();
      this.fx.connect(this.out);
      this.music = this.ctx.createGain();
      this.music.connect(this.out);
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.fx);
      this.applyVolumes();
      this.crusher = this.makeCrusher(16); // 16 amplitude steps -> gritty retro edge
      this.crusher.connect(this.master);
      this.loadCustom();
    }
    this.startKeepAlive();
    this.wake();
  }

  setEnabled(on) { this.enabled = on; this.applyVolumes(); }
  // Silence everything for a moment, without touching the player's settings (Ghost Eyes' blue screen).
  hush(on) { this.hushed = Boolean(on); this.applyVolumes(); }
  // Practice (engine/practice.js): nothing makes a sound while practising, whatever else hushes or unhushes.
  mute(on) { this.muted = Boolean(on); this.applyVolumes(); }

  // Read the sliders (audioprefs) into the live mix. Sound off silences everything.
  applyVolumes() {
    if (!this.out) return;
    const p = audioPrefs(), t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(this.enabled && !this.hushed && !this.muted ? p.master : 0, t, 0.02);
    this.fx.gain.setTargetAtTime(p.effects, t, 0.02);
    this.music.gain.setTargetAtTime(p.musicOn ? p.music : 0, t, 0.02);
  }

  // Safety limiter on everything we play: when several big sounds stack
  // (punch + damage show + dice) it keeps them from clipping.
  outputLimiter(ctx) {
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = -3;
    c.knee.value = 2;
    c.ratio.value = 20;
    c.attack.value = 0.001;
    c.release.value = 0.1;
    return c;
  }

  // Amplitude quantizer: makes clean synth tones sound like an old sound chip.
  makeCrusher(steps) {
    const shaper = this.ctx.createWaveShaper();
    const curve = new Float32Array(4096);
    for (let i = 0; i < curve.length; i += 1) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.round(x * steps) / steps;
    }
    shaper.curve = curve;
    return shaper;
  }

  noiseBuffer() {
    if (this.noise) return this.noise;
    // "Sample-and-hold" noise: each value is held for a few samples,
    // which gives the coarse hiss of console noise channels.
    const length = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let value = 0;
    for (let i = 0; i < length; i += 1) {
      if (i % 4 === 0) value = Math.random() * 2 - 1;
      data[i] = value;
    }
    this.noise = buffer;
    return buffer;
  }

  async loadCustom() {
    for (const name of CUSTOM_NAMES) {
      for (const ext of CUSTOM_EXTENSIONS) {
        try {
          const response = await fetch(`assets/sounds/${name}.${ext}`, { cache: "no-store" });
          if (!response.ok) continue;
          const data = await response.arrayBuffer();
          this.custom[name] = await this.ctx.decodeAudioData(data);
          break;
        } catch { /* fall back to the synthesized sound */ }
      }
    }
  }

  playBuffer(buffer, when, gain = 1, from = 0) { // from: skip this many seconds
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master);
    src.start(when, from);
    return src; // so a long one can be stopped
  }

  // Samples worked out on the spot (the tossed coin: ui/coinsound.js).
  playSamples(samples, rate, gain = 0.9) {
    if (!this.ready()) return null;
    const buffer = this.ctx.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples, 0);
    return this.playBuffer(buffer, this.ctx.currentTime + 0.01, gain);
  }

  // Whoosh: filtered noise sweeping up then down, with a rising square chirp.
  swoop(when, strength = 1) {
    if (this.custom.swoop) return this.playBuffer(this.custom.swoop, when, strength);
    const ctx = this.ctx;
    const dur = 0.2;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer();
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 2.2;
    band.frequency.setValueAtTime(500, when);
    band.frequency.exponentialRampToValueAtTime(3600, when + dur * 0.55);
    band.frequency.exponentialRampToValueAtTime(900, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.95 * strength, when + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(band).connect(g).connect(this.crusher);
    src.start(when, Math.random() * 0.5);
    src.stop(when + dur + 0.02);

    const chirp = ctx.createOscillator();
    chirp.type = "square";
    chirp.frequency.setValueAtTime(220, when);
    chirp.frequency.exponentialRampToValueAtTime(880, when + dur * 0.8);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, when);
    cg.gain.exponentialRampToValueAtTime(0.09 * strength, when + dur * 0.3);
    cg.gain.exponentialRampToValueAtTime(0.0001, when + dur * 0.85);
    chirp.connect(cg).connect(this.crusher);
    chirp.start(when);
    chirp.stop(when + dur);
  }

  // Impact: a square "thud" dropping in pitch, a triangle sub, and a short
  // crack of noise. Criticals hit harder with an extra high crack.
  bash(when, { critical = false, strength = 1 } = {}) {
    if (this.custom.bash) return this.playBuffer(this.custom.bash, when, strength * (critical ? 1.2 : 1));
    const ctx = this.ctx;
    const level = strength * (critical ? 1.25 : 1);

    const thud = ctx.createOscillator();
    thud.type = "square";
    thud.frequency.setValueAtTime(critical ? 220 : 170, when);
    thud.frequency.exponentialRampToValueAtTime(42, when + 0.16);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.5 * level, when);
    tg.gain.exponentialRampToValueAtTime(0.0001, when + 0.2);
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 1400;
    thud.connect(low).connect(tg).connect(this.crusher);
    thud.start(when);
    thud.stop(when + 0.22);

    const sub = ctx.createOscillator();
    sub.type = "triangle";
    sub.frequency.setValueAtTime(110, when);
    sub.frequency.exponentialRampToValueAtTime(38, when + 0.22);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.6 * level, when);
    sg.gain.exponentialRampToValueAtTime(0.0001, when + 0.26);
    sub.connect(sg).connect(this.crusher);
    sub.start(when);
    sub.stop(when + 0.28);

    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer();
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = critical ? 1800 : 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.45 * level, when);
    ng.gain.exponentialRampToValueAtTime(0.0001, when + (critical ? 0.12 : 0.07));
    crack.connect(hp).connect(ng).connect(this.crusher);
    crack.start(when, Math.random() * 0.5);
    crack.stop(when + 0.14);

    if (critical) {
      // A bright second hit a beat later sells the crit.
      const ping = ctx.createOscillator();
      ping.type = "square";
      ping.frequency.setValueAtTime(1320, when + 0.05);
      ping.frequency.exponentialRampToValueAtTime(660, when + 0.18);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.0001, when);
      pg.gain.setValueAtTime(0.12, when + 0.05);
      pg.gain.exponentialRampToValueAtTime(0.0001, when + 0.2);
      ping.connect(pg).connect(this.crusher);
      ping.start(when + 0.05);
      ping.stop(when + 0.22);
    }
  }

  // Can a sound play? Before 2026-12-17 every sound that came while the sound was paused for a moment (the browser's
  // own pause, an iPhone "interrupted" after a notification or call, the second before wake() restarts it) was
  // dropped without a trace: the random silent moments Jason kept finding. Now, while the page shows and the browser
  // will allow it, the sound is woken and the sound is queued: it plays the moment the sound runs again.
  ready() {
    if (!this.enabled || !this.ctx) return false;
    const state = this.ctx.state;
    if (state === "running") return true;
    if (state === "closed" || typeof document === "undefined" || document.visibilityState !== "visible" || !this.mayResume()) return false;
    this.queuedAt ??= performance.now();
    this.wake();
    return true;
  }
  // Back to running: if sounds waited more than half a second, close the gate for a moment so the stale ones are
  // swallowed instead of all playing at once.
  onState() {
    if (this.ctx.state !== "running" || this.queuedAt == null) return;
    const waited = performance.now() - this.queuedAt;
    this.queuedAt = null;
    if (waited < 500 || !this.gate) return;
    const t = this.ctx.currentTime, g = this.gate.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.setValueAtTime(0, t + 0.35); g.linearRampToValueAtTime(1, t + 0.45);
  }

  // ----- Dice roll sound: copied from Spaceship Architect -----
  // character.js playDiceRollSound() + scheduleTone(), played through the
  // same "character" bus as audio-mix.js destination(): gain x4, compressor
  // (-10 dB threshold, knee 12, ratio 8, attack 3 ms, release 180 ms) and a
  // +/-0.95 limiter.
  characterBus() {
    if (this.charBus) return this.charBus;
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 4;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 12;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.18;
    const limiter = ctx.createWaveShaper();
    limiter.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = i / 2048 - 1;
      return Math.max(-0.95, Math.min(0.95, x));
    });
    gain.connect(compressor);
    compressor.connect(limiter);
    limiter.connect(this.fx); // follows the Master and Effects sliders
    this.charBus = gain;
    return gain;
  }

  scheduleTone(frequency, start, duration, gainValue, type = "sine") {
    const audio = this.ctx;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const begins = audio.currentTime + start;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, begins);
    gain.gain.setValueAtTime(0.0001, begins);
    gain.gain.exponentialRampToValueAtTime(gainValue, begins + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, begins + duration);
    oscillator.connect(gain).connect(this.characterBus());
    oscillator.start(begins);
    oscillator.stop(begins + duration + 0.02);
  }

  diceRoll() {
    if (!this.ready()) return;
    const audio = this.ctx;
    const duration = 0.72;
    if (!this.diceRollNoiseBuffer || this.diceRollNoiseBuffer.sampleRate !== audio.sampleRate) {
      const length = Math.ceil(audio.sampleRate * duration);
      this.diceRollNoiseBuffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = this.diceRollNoiseBuffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) {
        const progress = index / length;
        const clatter = index % Math.max(80, Math.floor(audio.sampleRate * 0.047)) < 90 ? 1.45 : 0.58;
        data[index] = (Math.random() * 2 - 1) * Math.pow(1 - progress, 1.45) * clatter;
      }
    }
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = this.diceRollNoiseBuffer;
    filter.type = "bandpass";
    filter.frequency.value = 1450;
    filter.Q.value = 0.7;
    gain.gain.setValueAtTime(0.055 * DICE_VOLUME, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
    source.connect(filter).connect(gain).connect(this.characterBus());
    source.start();
    for (let bounce = 0; bounce < 8; bounce += 1) {
      const start = 0.045 + bounce * 0.073 + Math.random() * 0.018;
      this.scheduleTone(1040 - bounce * 72 + Math.random() * 110, start, 0.022, 0.016 * DICE_VOLUME * (1 - bounce / 10), "square");
    }
  }

  // Swoop then bash, back to back.
  hit({ critical = false } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + 0.01;
    this.swoop(t);
    this.bash(t + BASH_DELAY, { critical });
  }

  // "NEW ATTRIBUTE UNLOCKED!": a bright 16-bit fanfare. A quick rising
  // arpeggio, a held major chord, and a sparkle on top.
  unlockFanfare() {
    if (!this.ready()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];       // C5 E5 G5 C6 E6
    notes.forEach((f, i) => this.scheduleTone(f, i * 0.075, 0.16, 0.05, "square"));
    const chordAt = notes.length * 0.075 + 0.02;
    for (const f of [523.25, 659.25, 783.99, 1046.5]) this.scheduleTone(f, chordAt, 0.85, 0.032, "square");
    this.scheduleTone(130.81, chordAt, 0.9, 0.09, "triangle");    // C3 under it
    [2093, 2637, 3136, 4186].forEach((f, i) => this.scheduleTone(f, chordAt + 0.12 + i * 0.06, 0.12, 0.022, "square"));
  }

  // 6 / 8 Attributes: a drumroll into a big chime (ui/attraward.js). Kept from clipping on its way out.
  attributeAward() {
    if (!this.ready()) return;
    const level = this.ctx.createGain(), limit = this.ctx.createDynamicsCompressor();
    level.gain.value = 0.9;
    level.connect(limit).connect(this.master);
    awardSound(this.ctx, level);
  }
  // Jidōhanbaiki's balls flying to the Milestone cards: three soft rising swishes.
  ballsFly() {
    if (!this.ready()) return;
    for (let i = 0; i < 3; i += 1) {
      const t = this.ctx.currentTime + 0.01 + i * 0.18, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.frequency.setValueAtTime(260 + i * 90, t);
      o.frequency.exponentialRampToValueAtTime(1100 + i * 160, t + 0.7);
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g).connect(this.master);
      o.start(t); o.stop(t + 0.72);
    }
  }

  // An Attribute went up (not new): a short happy two-note chime.
  raiseChime() {
    if (!this.ready()) return;
    this.scheduleTone(783.99, 0, 0.12, 0.05, "square");
    this.scheduleTone(1174.66, 0.09, 0.28, 0.045, "square");
    this.scheduleTone(196, 0.09, 0.3, 0.07, "triangle");
  }

  // The GM screen's quiet interface sounds (Jason, 2026-11-30: "non-intrusive
  // sounds for when the GM clicks things ... Clicking a different tab should be
  // a quiet brief tick"). Clean tones straight to the output, no grit.
  uiTone(freq, dur, gain, type = "sine", toFreq = null) {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.005;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (toFreq) osc.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  // A very short blip while a volume slider moves, so you hear the new level (Jason, 2026-12-01).
  // The Music slider's blip goes through the music volume; the others through Effects.
  volumeBlip(which) {
    if (!this.ready()) return;
    const now = performance.now();
    if (now - (this.lastBlip || 0) < 90) return; // a steady tick while dragging, not a buzz
    this.lastBlip = now;
    const ctx = this.ctx, t = ctx.currentTime + 0.005;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(which === "music" ? 660 : 990, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    osc.connect(g).connect(which === "music" ? this.music : this.master);
    osc.start(t);
    osc.stop(t + 0.08);
  }
  uiTick() { this.uiTone(2600, 0.03, 0.035, "sine", 1900); }       // changing tabs
  // Black Market terminal: a high "tink" per typed character (Jason, 2026-12-01: "too quiet").
  terminalTink() { this.uiTone(3600 + Math.random() * 900, 0.022, 0.05, "square", 3000); }
  // The skull drawing in: a low buzzy pulse per row, climbing (row 0..1), then a growl when it's whole.
  skullRow(progress) { this.uiTone(70 + progress * 110, 0.05, 0.09, "sawtooth", 55 + progress * 90); }
  skullDone() { this.uiTone(98, 0.5, 0.12, "sawtooth", 41); this.uiTone(147, 0.35, 0.05, "square", 62); }
  uiClick() { this.uiTone(1200, 0.045, 0.04, "triangle", 900); }   // any other button
  // The GM sent a Network task (Jason, 2026-12-05): three quick rising notes and a digital chirp.
  taskCreated() {
    if (!this.ready()) return;
    [[660, 0], [880, 70], [1320, 140]].forEach(([f, ms]) => setTimeout(() => this.uiTone(f, 0.11, 0.05, "triangle"), ms));
    setTimeout(() => this.uiTone(2400, 0.06, 0.025, "square", 3600), 230);
  }
  uiToggle(on) { this.uiTone(on ? 880 : 620, 0.06, 0.035, "sine", on ? 1180 : 460); } // a switch

  // An answer picked (character creation, campaign setup): two quick
  // rising notes. A Skill gets three. Taking an answer back: one low note.
  answerPick() {
    this.unlock();
    if (!this.ready()) return;
    this.scheduleTone(784, 0, 0.06, 0.03, "triangle");
    this.scheduleTone(1175, 0.05, 0.08, 0.03, "triangle");
  }
  skillPick() {
    this.unlock();
    if (!this.ready()) return;
    [784, 988, 1319].forEach((f, i) => this.scheduleTone(f, i * 0.05, 0.08, 0.03, "triangle"));
  }
  answerUndo() {
    this.unlock();
    if (!this.ready()) return;
    this.scheduleTone(523, 0, 0.07, 0.025, "triangle");
  }
  nextClick() {
    this.unlock();
    this.uiClick();
  }

  // Small UI blip (a choice confirmed).
  blip(pitch = 880) {
    if (!this.ready()) return;
    this.scheduleTone(pitch, 0, 0.05, 0.035, "square");
  }

  // A whiff: the swoop alone.
  miss() {
    if (!this.ready()) return;
    this.swoop(this.ctx.currentTime + 0.01, 0.85);
  }

  // ----- Guns (2026-11-28) -----
  // A noise burst through a filter, with its own envelope.
  noiseHit(when, { type = "highpass", freq = 1200, q = 0.7, gain = 0.8, dur = 0.12, to = null } = {}) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer();
    const f = ctx.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, when);
    if (to) f.frequency.exponentialRampToValueAtTime(to, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f).connect(g).connect(this.crusher);
    src.start(when, Math.random() * 0.5);
    src.stop(when + dur + 0.02);
  }

  sweep(when, from, to, dur, gain, type = "square") {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, when);
    o.frequency.exponentialRampToValueAtTime(to, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g).connect(this.crusher);
    o.start(when);
    o.stop(when + dur + 0.02);
  }

  // ----- Pistol (rebuilt 2026-11-28: Jason wanted it much louder and more
  // like a real pistol). It skips the retro "crusher" and gets its own loud
  // bus: driven into soft clipping, then a hard limiter, plus a short room
  // echo. Clean white noise here, not the console-style held noise.
  whiteNoise() {
    if (this.white) return this.white;
    const length = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return (this.white = buffer);
  }

  gunBus() {
    if (this.gunIn) return this.gunIn;
    const ctx = this.ctx;
    const drive = ctx.createGain();
    drive.gain.value = 2.4;
    const clip = ctx.createWaveShaper();
    clip.curve = Float32Array.from({ length: 4097 }, (_, i) => Math.tanh((i / 2048 - 1) * 2.2));
    clip.oversample = "2x";
    const limit = this.outputLimiter(ctx);
    const out = ctx.createGain();
    out.gain.value = 1;
    drive.connect(clip).connect(limit).connect(out).connect(this.fx); // follows the Master and Effects sliders
    // Room echo: a short decaying noise impulse.
    const len = Math.floor(ctx.sampleRate * 0.7);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const verb = ctx.createConvolver();
    verb.buffer = ir;
    const verbGain = ctx.createGain();
    verbGain.gain.value = 0.32;
    const send = ctx.createGain();
    send.connect(verb).connect(verbGain).connect(drive);
    this.gunSend = send;
    return (this.gunIn = drive);
  }

  gunNoise(when, { type, freq, to = null, q = 0.7, gain, attack = 0.001, dur, verb = 0 }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoise();
    const f = ctx.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, when);
    if (to) f.frequency.exponentialRampToValueAtTime(to, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f).connect(g).connect(this.gunBus());
    if (verb) { const s = ctx.createGain(); s.gain.value = verb; g.connect(s).connect(this.gunSend); }
    src.start(when, Math.random() * 0.5);
    src.stop(when + dur + 0.02);
  }

  // The pistol fires: a supersonic crack, the muzzle blast, a heavy low
  // thump, the slide snapping back, and the shot echoing off the room.
  // kind (2026-11-29, the Phase 1 weapons): "pistol" (default), "smg" (a
  // lighter, snappier crack), "rifle", "shotgun" (a deep boom and a pump
  // rack), "sniper" (a huge crack with a long echo).
  gunshot(kind = "pistol") {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.01;
    const k = GUN_SOUNDS[kind] || GUN_SOUNDS.pistol;
    this.gunBus();
    this.gunNoise(t, { type: "highpass", freq: k.crack, gain: k.crackGain, dur: 0.035, verb: 0.6 });
    this.gunNoise(t, { type: "lowpass", freq: 5000, to: k.blastTo, gain: 1.0, attack: 0.002, dur: k.blast, verb: k.verb });
    this.gunNoise(t + 0.004, { type: "bandpass", freq: k.body, q: 0.9, gain: 0.7, dur: 0.12, verb: 0.5 });
    // Low thump you feel more than hear.
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(k.thump, t);
    o.frequency.exponentialRampToValueAtTime(k.thump / 4, t + 0.16);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(k.thumpGain, t + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, t + k.blast);
    o.connect(og).connect(this.gunBus());
    o.start(t); o.stop(t + k.blast + 0.03);
    // The action cycling: two metal clicks (a shotgun's pump is slower).
    this.gunNoise(t + k.click, { type: "bandpass", freq: 4200, q: 4, gain: 0.35, dur: 0.018 });
    this.gunNoise(t + k.click * 1.7, { type: "bandpass", freq: 3200, q: 4, gain: 0.28, dur: 0.02 });
  }

  // A jammed gun: a dull click and a rattle.
  jamClick() {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + 0.01;
    this.gunBus();
    this.gunNoise(t, { type: "bandpass", freq: 2600, q: 5, gain: 0.45, dur: 0.02 });
    this.gunNoise(t + 0.09, { type: "bandpass", freq: 1500, q: 3, gain: 0.3, dur: 0.05 });
  }

  // Combat Rifle 3-Round Burst: three sharp cracks in quick succession.
  // (Full Auto: one crack per round in the burst.)
  rifleBurst(kind = "rifle", rounds = 3) {
    if (!this.ready()) return;
    Array.from({ length: rounds }, (_, i) => i * 0.085).forEach((d) => setTimeout(() => this.gunshot(kind), d * 1000));
  }

  // Rocket launch: a deep thump and a roaring whoosh that trails off.
  rocketLaunch() {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + 0.01;
    this.gunBus();
    this.gunNoise(t, { type: "lowpass", freq: 900, to: 200, gain: 0.9, attack: 0.004, dur: 0.35, verb: 0.6 });
    this.gunNoise(t + 0.03, { type: "bandpass", freq: 600, to: 2600, q: 0.8, gain: 0.6, attack: 0.05, dur: 0.6, verb: 0.4 });
  }

  // The rocket explodes: a big crack, a long rumbling boom and debris.
  explosion() {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.01;
    this.gunBus();
    this.gunNoise(t, { type: "highpass", freq: 1500, gain: 1.0, dur: 0.06, verb: 0.8 });
    this.gunNoise(t, { type: "lowpass", freq: 2500, to: 120, gain: 1.0, attack: 0.003, dur: 1.4, verb: 1 });
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 0.9);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(1.2, t + 0.01);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    o.connect(og).connect(this.gunBus());
    o.start(t); o.stop(t + 1.2);
    [0.25, 0.4, 0.55].forEach((d) => this.gunNoise(t + d, { type: "bandpass", freq: 3000 + Math.random() * 2000, q: 3, gain: 0.25, dur: 0.05 }));
  }

  // Katana: a bright "schwing" through the air.
  katanaSlash() {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + 0.01;
    this.gunBus();
    this.gunNoise(t, { type: "bandpass", freq: 1800, to: 7000, q: 4, gain: 0.5, attack: 0.04, dur: 0.22 });
    const o = this.ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(2600, t + 0.06);
    o.frequency.exponentialRampToValueAtTime(3400, t + 0.3);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.12, t + 0.08);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(og).connect(this.gunBus());
    o.start(t); o.stop(t + 0.55);
  }

  // A bullet strikes: a quick dull thwack.
  bulletHit({ critical = false } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + 0.01;
    this.noiseHit(t, { type: "bandpass", freq: 700, q: 1.4, gain: 0.9, dur: 0.1 });
    this.sweep(t, 220, 60, 0.12, 0.35, "square");
    if (critical) this.bash(t + 0.03, { critical: true, strength: 0.7 });
  }

  // A shot misses: a falling ricochet whine.
  ricochet() {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + 0.01;
    this.noiseHit(t, { type: "highpass", freq: 3000, gain: 0.3, dur: 0.05 });
    this.sweep(t + 0.02, 2600, 900, 0.42, 0.07, "square");
  }

  // Reload: magazine out, magazine in, slide racked.
  reloadClicks() {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + 0.01;
    [0, 0.22, 0.42].forEach((d, i) => {
      this.noiseHit(t + d, { type: "bandpass", freq: 2400 - i * 500, q: 3, gain: 0.55, dur: 0.05 });
      this.scheduleTone(1400 - i * 300, d, 0.03, 0.03, "square");
    });
  }

  // Drawing a gun from the holster: a short leather-and-metal slide.
  drawGun() {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + 0.01;
    this.noiseHit(t, { type: "bandpass", freq: 1200, to: 4200, q: 2, gain: 0.35, dur: 0.18 });
    this.scheduleTone(1900, 0.17, 0.04, 0.03, "square");
  }

  // ----- Counterattack (Jason, 2026-12-01: "a slowed down grandfather clock
  // tick twice, along with a descending boom"; made here, not copied) -----
  // One slow, deep tick: a woody knock plus a low ringing body.
  clockTick(when, pitch = 1) {
    const ctx = this.ctx;
    this.gunNoise(when, { type: "bandpass", freq: 900 * pitch, to: 420 * pitch, q: 6, gain: 0.55, attack: 0.002, dur: 0.16, verb: 0.9 });
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(240 * pitch, when);
    o.frequency.exponentialRampToValueAtTime(150 * pitch, when + 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.5, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.6);
    const send = ctx.createGain();
    send.gain.value = 0.8;
    o.connect(g).connect(this.gunBus());
    g.connect(send).connect(this.gunSend);
    o.start(when); o.stop(when + 0.65);
  }

  // Time freezes: two slow ticks (tick... tock) over a boom that falls away.
  timeFreeze() {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.02;
    this.gunBus();
    this.clockTick(t, 1);
    this.clockTick(t + 0.85, 0.82);
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(32, t + 1.8);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.9, t + 0.03);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 2);
    o.connect(og).connect(this.gunBus());
    o.start(t); o.stop(t + 2.05);
    this.gunNoise(t, { type: "lowpass", freq: 1400, to: 60, gain: 0.45, attack: 0.02, dur: 1.8, verb: 0.7 });
  }

  // Time speeds back up: a quiet, rising whoosh.
  // ----- Command Window (Jason, 2026-12-08; approved on command-window-preview.html) -----
  // 4 seconds left: a quick, low buzz-buzz, three times.
  commandWarning() {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const pulse = (at, freq, dur) => {
      for (const f of [freq, freq * 1.06]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(f, at);
        o.frequency.linearRampToValueAtTime(f * 0.97, at + dur);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass"; lp.frequency.value = 1100;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.045, at + 0.01);
        g.gain.setValueAtTime(0.045, at + dur * 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        o.connect(lp).connect(g).connect(this.characterBus());
        o.start(at); o.stop(at + dur + 0.02);
      }
    };
    const t = ctx.currentTime + 0.01;
    for (let i = 0; i < 3; i++) { pulse(t + i * 0.66, 127, 0.14); pulse(t + i * 0.66 + 0.19, 127, 0.14); }
  }
  // The window ran out: a quiet stopwatch ticker (five small, dry ticks a second) until they pick an action.
  stopwatchTick() {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const when = ctx.currentTime + 0.005;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoise();
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 5200; bp.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.3, when + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.025);
    src.connect(bp).connect(g).connect(this.fx);
    src.start(when); src.stop(when + 0.04);
  }
  stopwatch(on) {
    if (on && !this.stopwatchTimer) { this.stopwatchTick(); this.stopwatchTimer = setInterval(() => this.stopwatchTick(), 200); }
    if (!on && this.stopwatchTimer) { clearInterval(this.stopwatchTimer); this.stopwatchTimer = null; }
  }

  timeResume() {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.01;
    this.gunBus();
    this.gunNoise(t, { type: "bandpass", freq: 250, to: 5000, q: 1.4, gain: 0.22, attack: 0.45, dur: 0.6, verb: 0.3 });
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.55);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.12, t + 0.45);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    o.connect(og).connect(this.gunBus());
    o.start(t); o.stop(t + 0.65);
  }
}

export const sound = new SoundBoard();
