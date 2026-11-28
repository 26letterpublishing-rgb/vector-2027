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

const CUSTOM_NAMES = ["swoop", "bash"];
const CUSTOM_EXTENSIONS = ["wav", "mp3", "ogg"];
const BASH_DELAY = 0.17; // seconds between the swoop and the bash

class SoundBoard {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.7;
    this.custom = {};
    this.noise = null;
    const unlock = () => this.unlock();
    for (const type of ["pointerdown", "keydown", "touchstart"]) window.addEventListener(type, unlock, { passive: true });
  }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      this.crusher = this.makeCrusher(16); // 16 amplitude steps -> gritty retro edge
      this.crusher.connect(this.master);
      this.loadCustom();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  setEnabled(on) { this.enabled = on; }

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

  playBuffer(buffer, when, gain = 1) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master);
    src.start(when);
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

  ready() {
    return this.enabled && this.ctx && this.ctx.state === "running";
  }

  // Swoop then bash, back to back.
  hit({ critical = false } = {}) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + 0.01;
    this.swoop(t);
    this.bash(t + BASH_DELAY, { critical });
  }

  // A whiff: the swoop alone.
  miss() {
    if (!this.ready()) return;
    this.swoop(this.ctx.currentTime + 0.01, 0.85);
  }
}

export const sound = new SoundBoard();
