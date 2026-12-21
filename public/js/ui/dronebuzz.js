// The Drones' buzz: one sound for the Drone Shepherd's Drones (dronesmap.js) and the drone hallucination (droneraid.js;
// Jason, 2026-12-21: "use the normal drones' buzz"). Builds it, not started: `out` still needs a volume.
export const BUZZ_LEVEL = 0.06; // how loud a wave of Drones gets
export function droneBuzz(ctx, voices) {
  const out = ctx.createGain(); out.gain.value = 0.65; // the flutter
  const tone = ctx.createBiquadFilter(); tone.type = "lowpass"; tone.frequency.value = 1500;
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  lfo.frequency.value = 41; depth.gain.value = 0.35; lfo.connect(depth).connect(out.gain);
  tone.connect(out);
  const oscs = []; // [oscillator, its pitch]
  for (let v = 0; v < voices; v += 1) {
    for (const [m, type] of [[1, "sawtooth"], [2, "square"]]) {
      const o = ctx.createOscillator(), f = (230 + v * 9) * m; o.type = type; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = (m === 2 ? 0.12 : 0.3) / voices;
      o.connect(g).connect(tone); oscs.push([o, f]);
    }
  }
  const all = [...oscs.map(([o]) => o), lfo];
  return { out, oscs, start(t) { for (const o of all) o.start(t); }, stop(t) { for (const o of all) o.stop(t); } };
}
