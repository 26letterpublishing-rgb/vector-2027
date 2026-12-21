// Damage-show soundtrack. Every sound is synthesized (Web Audio) in the same
// 16-bit style as the punch sounds, and the whole show is scheduled on the
// audio clock the moment it starts, so each sound lands exactly on its
// animation beat:
//
//   0.00 s   charge   a rising riser as the number flies in
//   0.23 s   SLAM     boom + crunch when the number lands (heavier with bigger
//                     damage; sub-bass rumble from 1,000; a roaring chord from
//                     100,000; a sparkle arpeggio on a critical)
//   0.00 s+  ticks    slot-machine ticks while the number counts up, then a
//                     two-note "lock" chime on the final value
//   ringAt   whoosh   the ring spinning round and lifting
//   marks    shatter  glass for each Stability mark, a crunch for each Core
//                     mark, pitch stepping down as more break
//   last     DOWN     a stamp and a low minor chord on a knockout
//   end      exit     a rising whoosh as the number flies away
//
// Bigger damage means louder, longer and lower, keyed to log10(damage) like
// the visuals.
import { sound } from "./sound.js";

export function playShowAudio(plan, event) {
  if (!sound.ready()) return { stop() {} };
  const ctx = sound.ctx;
  const t0 = ctx.currentTime + 0.02;
  // The opening slam is the dice total; the multiplier slams below are louder.
  // Capped at 10 million (7): past it the sound is as big as it gets, and
  // pitches never fall to zero or below (which would stop the show).
  const m = Math.min(7, Math.log10(Math.max(1, Number.isFinite(plan.base ?? event.amount) ? (plan.base ?? event.amount) : 1)));
  const crit = Boolean(event.critical);
  const zero = !(event.amount > 0);
  const ms = (x) => t0 + x / 1000;

  // One bus per show so a reset can silence everything still scheduled.
  // Each path has a fast limiter so the biggest hits (stacked with the punch's
  // own swoop + bash) get louder without clipping.
  const limiter = (threshold) => {
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = threshold;
    c.knee.value = 4;
    c.ratio.value = 14;
    c.attack.value = 0.002;
    c.release.value = 0.12;
    return c;
  };
  const bus = ctx.createGain();                   // retro path (through the 16-step crusher)
  bus.connect(limiter(-9)).connect(sound.crusher);
  const busClean = ctx.createGain();              // deep booms stay clean (crushing turns sub-bass to fizz)
  busClean.connect(limiter(-6)).connect(sound.master);
  // Early-game hits (1-20) are calm: quieter, and no critical sparkle chime.
  const calm = event.amount > 0 && event.amount <= 20;
  if (calm) { bus.gain.value = 0.45; busClean.gain.value = 0.45; }
  const nodes = [];

  const tone = (type, f0, f1, start, dur, gain, { clean: isClean = false, attack = 0.006 } = {}) => {
    start = Math.max(t0, start);                  // never before now (Web Audio throws, and the show stopped)
    const osc = ctx.createOscillator();
    osc.type = type;
    // Pitches stay audible and positive, whatever the numbers do.
    f0 = Math.max(20, f0 || 20);
    if (f1) f1 = Math.max(20, f1);
    osc.frequency.setValueAtTime(f0, start);
    if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(isClean ? busClean : bus);
    osc.start(start);
    osc.stop(start + dur + 0.03);
    nodes.push(osc);
  };

  const noise = (kind, f0, f1, q, start, dur, gain, { attack = 0.004, clean: isClean = false } = {}) => {
    start = Math.max(t0, start);
    const src = ctx.createBufferSource();
    src.buffer = sound.noiseBuffer();
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = kind;
    filter.Q.value = q;
    f0 = Math.max(20, f0 || 20);
    if (f1) f1 = Math.max(20, f1);
    filter.frequency.setValueAtTime(f0, start);
    if (f1 && f1 !== f0) filter.frequency.exponentialRampToValueAtTime(f1, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter).connect(g).connect(isClean ? busClean : bus);
    src.start(start, Math.random() * 0.5);
    src.stop(start + dur + 0.03);
    nodes.push(src);
  };

  const steps = plan.steps || [];
  // Critical: a bright arpeggio sparkle on top (C6 E6 G6 C7 E7) and shimmer.
  const sparkle = (at) => {
    [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone("square", f, f, at + 0.04 + i * 0.045, 0.14, 0.07));
    noise("highpass", 6000, 9000, 0.7, at + 0.05, 0.55, 0.12, { attack: 0.02 });
  };

  // ---- 0.00 charge: riser while the number flies in ----
  noise("bandpass", 400, 4200 + m * 500, 1.6, ms(0), 0.24, 0.22 + m * 0.03, { attack: 0.18 });
  tone("square", 180, 520 + m * 60, ms(0), 0.22, 0.04, { attack: 0.16 });

  // ---- 0.23 SLAM ----
  const slam = ms(230);
  if (zero) {
    // A dull "bonk": the hit did nothing.
    tone("square", 210, 140, slam, 0.18, 0.12);
    tone("triangle", 90, 70, slam, 0.22, 0.25, { clean: true });
  } else {
    const level = Math.min(1, 0.55 + m * 0.08) * (crit ? 1.1 : 1);
    const boomLength = 0.45 + m * 0.18;
    // Deep boom (clean sine drop) + square thud + noise crunch.
    tone("sine", 140 - m * 8, 28, slam, boomLength, 0.85 * level, { clean: true, attack: 0.004 });
    tone("square", 260 - m * 20, 46, slam, 0.24, 0.3 * level);
    noise("lowpass", 5200, 380, 0.8, slam, 0.18 + m * 0.03, 0.55 * level);
    if (m >= 3) {
      // 1,000+: a sub-bass rumble that rolls on under the rest of the show.
      noise("lowpass", 160, 70, 1.2, slam + 0.02, 0.9 + (m - 3) * 0.45, 0.5 * level, { clean: true, attack: 0.03 });
    }
    if (m >= 5) {
      // 100,000+: a roaring detuned power chord swells behind the boom.
      for (const [f, detune] of [[55, 0], [82.4, 3], [110, -4], [164.8, 5]]) {
        tone("sawtooth", f * (1 + detune / 1200), f * 0.94, slam + 0.03, 1.5, 0.07, { attack: 0.08 });
      }
    }
    if (crit && !calm && !steps.some((st) => st.key === "crit")) sparkle(slam);
  }

  // ---- multiplier slams: each one heavier than the last ----
  steps.forEach((st, i) => {
    const at = ms(st.at);
    const sm = Math.min(7, Math.log10(Math.max(1, Number.isFinite(st.shown) ? st.shown : 1)));
    const level = Math.min(1.1, 0.5 + sm * 0.09);
    tone("sine", 150 - sm * 10, 26, at, 0.35 + sm * 0.12, 0.8 * level, { clean: true, attack: 0.004 });
    tone("square", 300 + i * 70, 60, at, 0.2, 0.26 * level);
    noise("lowpass", 6000, 400, 0.8, at, 0.16 + sm * 0.03, 0.5 * level);
    // A rising "ka-ching" so each step sounds higher than the last.
    const f = 784 * Math.pow(1.26, i);
    tone("square", f, f, at + 0.05, 0.09, 0.06);
    tone("square", f * 1.5, f * 1.5, at + 0.11, 0.14, 0.05);
    if (st.shown >= 1e5) noise("lowpass", 160, 60, 1.2, at + 0.02, 1.1 + (sm - 5) * 0.6, 0.55 * level, { clean: true, attack: 0.03 });
    if (st.shown >= 1e6) {
      // Over a million: a huge detuned chord swells and an extra sub drop.
      for (const [fr, detune] of [[55, 0], [82.4, 4], [110, -5], [164.8, 6], [220, -3]]) {
        tone("sawtooth", fr * (1 + detune / 1200), fr * 0.9, at + 0.03, 2.2, 0.07, { attack: 0.1 });
      }
      tone("sine", 70, 20, at + 0.25, 1.4, 0.8, { clean: true, attack: 0.01 });
    }
    if (st.key === "crit" && !calm) sparkle(at);
  });

  // ---- AMPLIFIED: a heavier slam, a rising blip per multiplier, the landing ----
  const ap = plan.amp;
  if (ap) {
    const at = ms(ap.at);
    const am = Math.min(7, Math.log10(Math.max(1, ap.final || 1)));
    // Heavier than any multiplier slam: a deeper double boom, a metal clang and a wide crunch.
    tone("sine", 120 - am * 8, 22, at, 0.7 + am * 0.15, 1.0, { clean: true, attack: 0.003 });
    tone("sine", 90, 24, at + 0.09, 0.6 + am * 0.1, 0.7, { clean: true, attack: 0.004 });
    tone("square", 220, 40, at, 0.3, 0.34);
    tone("sawtooth", 660, 330, at + 0.01, 0.35, 0.12);
    noise("lowpass", 7000, 300, 0.7, at, 0.3 + am * 0.04, 0.7);
    noise("lowpass", 180, 60, 1.2, at + 0.03, 1.1, 0.5, { clean: true, attack: 0.03 });
    // Each multiplier counting up: a blip, one step higher each time.
    ap.ups.forEach((up, i) => {
      const f = 880 * Math.pow(1.19, i);
      tone("square", f, f * 1.5, ms(up.at), 0.12, 0.07);
    });
    tone("square", 1568, 1568, ms(ap.numberAt), 0.08, 0.07);
    tone("square", 2349, 2349, ms(ap.numberAt) + 0.07, 0.18, 0.06);
  }

  // ---- "e" numbers (Jason, 2026-12-08: "when 'e' shows up the animation goes silent") ----
  // *The number crunches down and catches fire: an implosion suck, a deep boom and a roaring burst of flame, then
  // the fire keeps roaring and crackling until the show ends. Each new exponent ticks up a step higher.
  if (plan.igniteAt != null) {
    const at = ms(plan.igniteAt);
    const until = ms(plan.end) - at;
    noise("bandpass", 7000, 250, 1.4, at - 0.12, 0.16, 0.35, { attack: 0.1 });          // the suck in
    tone("sine", 110, 22, at, 1.6, 1.0, { clean: true, attack: 0.003 });                // the boom
    tone("square", 180, 40, at, 0.35, 0.3);
    noise("lowpass", 9000, 600, 0.7, at, 0.5, 0.8, { attack: 0.004 });                 // the crunch
    noise("bandpass", 500, 1400, 0.6, at + 0.03, 1.2, 0.55, { attack: 0.05 });         // WHOOMPH: flames bursting up
    noise("lowpass", 900, 500, 0.5, at + 0.2, Math.max(0.6, until), 0.22, { attack: 0.4 }); // the roar, all the way
    for (let k = 0, t = at + 0.25; t < at + until - 0.2 && k < 220; k += 1) {           // crackles
      t += 0.03 + Math.random() * 0.12;
      noise("highpass", 2500 + Math.random() * 3500, 0, 1, t, 0.015 + Math.random() * 0.03, 0.08 + Math.random() * 0.12, { attack: 0.001 });
    }
  }
  (plan.eTicks || []).forEach(({ at, e }, i) => {
    const f = Math.min(4200, 520 * Math.pow(2, Math.min(36, i) / 12));                 // a semitone higher each time
    tone("square", f, f * 1.12, ms(at), 0.05, 0.06);
    tone("triangle", f / 2, f / 2, ms(at), 0.06, 0.05);
    if (e % 10 === 0) tone("sine", 90, 30, ms(at), 0.3, 0.5, { clean: true });         // a thump on every e10, e20, …
  });

  // ---- count-up ticks, then the lock chime ----
  if (!zero) {
    const tickGap = 34;
    const ticks = Math.max(3, Math.floor(plan.countMs / tickGap));
    for (let i = 0; i < ticks; i += 1) {
      const p = i / ticks;
      const at = 120 + i * tickGap * (0.9 + p * 0.25);   // slow down a touch, like reels settling
      if (at > plan.countMs + 60) break;
      tone("square", 620 + p * 900, 620 + p * 900, ms(at), 0.022, 0.035);
    }
    const lock = ms(Math.max(320, plan.countMs + 40));
    tone("square", 1568, 1568, lock, 0.08, 0.07);
    tone("square", 2093, 2093, lock + 0.07, 0.16, 0.06);
  }

  // ---- ring spins to the target and lifts ----
  const whoosh = ms(plan.ringAt);
  noise("bandpass", 300, 2400, 2.4, whoosh, 0.42, 0.28, { attack: 0.12 });
  tone("triangle", 160, 420, whoosh + 0.18, 0.4, 0.09, { attack: 0.1 });

  // ---- armor breaks (before the HP marks) ----
  // △ Shield: a bright glassy SHATTER (cracking burst, ringing shards that
  // tinkle down). □ Shell: a heavy metallic CRUNCH (clank, grinding crumble,
  // low thud). Jason, 2026-11-28: a new sound for each.
  // Extra Stability ○ (a boss's): the same glass as any Stability mark.
  const stabilityBreak = (at, step) => {
    noise("highpass", 3600, 7500, 0.9, at, 0.13, 0.5);
    for (let k = 0; k < 3; k += 1) {
      const f = (2400 + Math.random() * 2600) * step;
      tone("square", f, f * 0.92, at + k * 0.014, 0.06 + Math.random() * 0.06, 0.06);
    }
    tone("square", 980 * step, 490 * step, at, 0.08, 0.09);
    tone("sine", 180 * step, 60, at, 0.1, 0.35, { clean: true });
  };
  let extras = 0;
  (plan.armorMarks || []).forEach((mark) => {
    const at = ms(mark.at);
    if (mark.shape === "stability") stabilityBreak(at, Math.pow(0.955, Math.min(20, extras++)));
    else if (mark.shape === "shield") {
      noise("highpass", 2500, 9000, 0.8, at, 0.22, 0.75, { attack: 0.002 });
      noise("bandpass", 5200, 2600, 3, at + 0.01, 0.3, 0.35);
      for (let k = 0; k < 9; k += 1) {
        const f = 2200 + Math.random() * 4200;
        const t = at + 0.02 + k * (0.025 + Math.random() * 0.03);
        tone("triangle", f, f * 0.97, t, 0.18 + Math.random() * 0.25, 0.05 + Math.random() * 0.04, { attack: 0.002 });
      }
      tone("sine", 1760, 1660, at, 0.5, 0.12, { attack: 0.002 });
      tone("sine", 2637, 2500, at, 0.4, 0.08, { attack: 0.002 });
    } else {
      tone("square", 220, 90, at, 0.16, 0.32, { attack: 0.002 });
      tone("triangle", 640, 410, at, 0.12, 0.18, { attack: 0.002 });
      noise("bandpass", 900, 300, 1.4, at + 0.01, 0.28, 0.6, { attack: 0.003 });
      noise("lowpass", 1800, 200, 0.9, at + 0.08, 0.22, 0.35);
      tone("sine", 110, 45, at, 0.3, 0.6, { clean: true });
    }
  });

  // ---- HP marks shatter ----
  plan.marks.forEach((mark, i) => {
    const at = ms(plan.marksAt + i * plan.interval);
    const step = Math.pow(0.955, Math.min(20, i + extras));
    if (mark.type === "S") {
      // Stability ○: glass. A bright noise crack, random high pings and a
      // little thump so it has weight.
      stabilityBreak(at, step);
    } else {
      // Core ✕: a crunchier, lower break.
      noise("bandpass", 1200, 450, 1.3, at, 0.15, 0.65);
      tone("square", 420 * step, 150 * step, at, 0.12, 0.16);
      tone("triangle", 120 * step, 60 * step, at, 0.15, 0.5, { clean: true });
    }
  });

  // ---- knockout: DOWN stamp ----
  if (plan.down && plan.marks.length) {
    const at = ms(plan.marksAt + (plan.marks.length - 1) * plan.interval + 120);
    tone("sine", 90, 30, at, 0.7, 0.9, { clean: true });
    noise("lowpass", 2400, 300, 0.9, at, 0.2, 0.5);
    // A low minor chord (A2 C3 E3) that hangs and fades.
    for (const f of [110, 130.8, 164.8]) tone("square", f, f * 0.98, at + 0.04, 1.1, 0.05, { attack: 0.02 });
  }

  // ---- exit whoosh ----
  const exit = ms(plan.end - 380);
  noise("highpass", 600, 5200, 1.1, exit, 0.36, 0.16, { attack: 0.08 });

  return {
    // Fade out anything still to come (combat reset mid-show).
    stop() {
      const now = ctx.currentTime;
      for (const g of [bus, busClean]) {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.linearRampToValueAtTime(0, now + 0.08);
      }
      setTimeout(() => { for (const n of nodes) try { n.stop(); } catch { /* already stopped */ } }, 120);
    },
  };
}
