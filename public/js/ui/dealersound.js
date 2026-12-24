// Signal to Noise (Signal Hunter; Jason, 2026-12-24: "Add a static sound that plays quietly while the tab shows the line.
// The sound should match the line somehow"): a hum and radio static, set every frame from the line being drawn
// (`voiceOf` in engine/dealersignal.js). A clean dealer hums; a crooked one hisses and crackles.
const LOUD = 0.05; // quiet: it sits under the terminal's other sounds

export function dealerVoice(ctx, out) {
  const all = ctx.createGain(); all.gain.value = 0; all.connect(out);
  const seconds = 2, buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = buf.getChannelData(0);
  const pops = ctx.createBuffer(1, buf.length, ctx.sampleRate), p = pops.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (let k = 0; k < 46 * seconds; k++) { const at = Math.floor(Math.random() * (p.length - 400)), a = 0.4 + Math.random() * 0.6; for (let i = 0; i < 300; i++) p[at + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / 45); }
  const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; g.connect(all); return g; };
  const hum = gain(), hiss = gain(), crackle = gain();
  const low = ctx.createOscillator(), high = ctx.createOscillator(), soft = ctx.createGain();
  low.type = "triangle"; high.type = "sine"; soft.gain.value = 0.35; low.connect(hum); high.connect(soft).connect(hum);
  const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const band = ctx.createBiquadFilter(); band.type = "bandpass"; band.Q.value = 0.7; band.frequency.value = 1500; noise.connect(band).connect(hiss);
  const pop = ctx.createBufferSource(); pop.buffer = pops; pop.loop = true; pop.connect(crackle);
  const nodes = [low, high, noise, pop]; for (const n of nodes) n.start();
  let stopped = false;
  return {
    ctx,
    set(v, on = true) {
      if (stopped) return;
      const t = ctx.currentTime, go = (param, value, slow = 0.04) => param.setTargetAtTime(value, t, slow);
      go(all.gain, on ? LOUD : 0, 0.12);
      go(hum.gain, v.hum); go(hiss.gain, v.hiss * 1.3); go(crackle.gain, v.crackle * 1.6);
      go(low.frequency, v.pitch, 0.09); go(high.frequency, v.pitch * 2, 0.09); go(band.frequency, 900 + v.hiss * 2600);
    },
    stop() { if (stopped) return; stopped = true; const t = ctx.currentTime; all.gain.cancelScheduledValues(t); all.gain.setTargetAtTime(0, t, 0.05); for (const n of nodes) { try { n.stop(t + 0.4); } catch { /* already over */ } } },
  };
}
