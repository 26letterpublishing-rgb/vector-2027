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
  const m = plan.magnitude;                       // 0 .. ~6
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
  const nodes = [];

  const tone = (type, f0, f1, start, dur, gain, { clean: isClean = false, attack = 0.006 } = {}) => {
    const osc = ctx.createOscillator();
    osc.type = type;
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
    const src = ctx.createBufferSource();
    src.buffer = sound.noiseBuffer();
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = kind;
    filter.Q.value = q;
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
    if (crit) {
      // Critical: a bright arpeggio sparkle on top (C6 E6 G6 C7 E7) and shimmer.
      [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone("square", f, f, slam + 0.04 + i * 0.045, 0.14, 0.07));
      noise("highpass", 6000, 9000, 0.7, slam + 0.05, 0.55, 0.12, { attack: 0.02 });
    }
  }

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

  // ---- HP marks shatter ----
  plan.marks.forEach((mark, i) => {
    const at = ms(plan.marksAt + i * plan.interval);
    const step = Math.pow(0.955, i);
    if (mark.type === "S") {
      // Stability ○: glass. A bright noise crack, random high pings and a
      // little thump so it has weight.
      noise("highpass", 3600, 7500, 0.9, at, 0.13, 0.5);
      for (let k = 0; k < 3; k += 1) {
        const f = (2400 + Math.random() * 2600) * step;
        tone("square", f, f * 0.92, at + k * 0.014, 0.06 + Math.random() * 0.06, 0.06);
      }
      tone("square", 980 * step, 490 * step, at, 0.08, 0.09);
      tone("sine", 180 * step, 60, at, 0.1, 0.35, { clean: true });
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
