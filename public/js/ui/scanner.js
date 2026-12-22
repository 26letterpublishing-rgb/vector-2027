// Police scanner (hallucination #84, Jason 2026-12-21): Jason's recording of police radio chatter plays from a
// random point until combat begins or Settings opens; then it plays 4 more seconds and breaks up into static.
// The 13.5 minutes come in nine 90-second pieces (assets/hallucinations/scanner/01-09.m4a), so a phone never holds
// more than two decoded at once (the whole recording decoded would be about 150 MB). Approved on scanner-preview.html.
import { sound } from "./sound.js";

const PIECES = 9;
const piece = (i) => `assets/hallucinations/scanner/${String(i + 1).padStart(2, "0")}.m4a`;
const LAST_S = 4;      // seconds it keeps playing once it's told to stop
const GLITCH_S = 0.9;  // the static takes over for the last part of that
const VOLUME = 0.8;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const load = (i) => fetch(piece(i)).then((r) => { if (!r.ok) throw new Error(`scanner ${r.status}`); return r.arrayBuffer(); })
  .then((a) => sound.ctx.decodeAudioData(a));

// stop(): true once it should end (a fight, Settings). Resolves when it's silent again.
export async function playScanner(stop) {
  await sound.resumeSoon?.();
  if (!sound.ready?.()) return false;
  const ac = sound.ctx;
  let i = Math.floor(Math.random() * PIECES);
  const first = await load(i);
  if (stop()) return false;

  // sources → input → out → Master (so the Master and Effects volumes apply), plus a short delay line that repeats
  // the last moment when its feedback opens (the stutter at the end), and band-passed static
  const input = ac.createGain(), out = ac.createGain(), loop = ac.createGain(), wet = ac.createGain(), line = ac.createDelay(0.5);
  line.delayTime.value = 0.11; loop.gain.value = 0; wet.gain.value = 0; out.gain.value = VOLUME;
  input.connect(out); input.connect(line); line.connect(loop).connect(line); line.connect(wet).connect(out);
  const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = nb.getChannelData(0);
  for (let k = 0; k < d.length; k += 1) d[k] = Math.random() * 2 - 1;
  const hiss = ac.createBufferSource(), band = ac.createBiquadFilter(), noise = ac.createGain();
  hiss.buffer = nb; hiss.loop = true; band.type = "bandpass"; band.frequency.value = 2600; band.Q.value = 0.5; noise.gain.value = 0;
  hiss.connect(band).connect(noise).connect(out); hiss.start();
  out.connect(sound.master);

  const live = [];
  const play = (b, when, from = 0) => {
    const s = ac.createBufferSource(); s.buffer = b; s.connect(input); s.start(when, from);
    live.push(s); if (live.length > 3) live.shift();
    return when + b.duration - from; // when this piece runs out
  };
  let ends = play(first, ac.currentTime + 0.05, Math.random() * Math.max(0, first.duration - 10));

  // The next piece is fetched and lined up 20 s before this one runs out (after the 9th comes the 1st again).
  let over = false;
  (async () => {
    while (!over) {
      if (ends - ac.currentTime < 20) {
        const n = (i + 1) % PIECES;
        let b = null;
        try { b = await load(n); } catch { await wait(3000); continue; }
        if (over) break;
        i = n;
        ends = play(b, Math.max(ends, ac.currentTime + 0.05));
      }
      await wait(1000);
    }
  })();

  while (!stop()) await wait(250);

  // 4 more seconds: a crackle or two, then the last moment sticks and repeats, shorter each time, under rising static
  const t = ac.currentTime, T = t + LAST_S, g = T - GLITCH_S, at = (p, v, time) => p.setValueAtTime(v, time);
  for (const k of [1.3, 2.3]) { at(noise.gain, 0.35, t + k); at(noise.gain, 0, t + k + 0.05); at(input.gain, 0, t + k); at(input.gain, 1, t + k + 0.05); }
  at(loop.gain, 0.97, g); at(input.gain, 0, g + 0.11); at(wet.gain, 1, g + 0.11);
  at(line.delayTime, 0.07, g + 0.42); at(line.delayTime, 0.035, g + 0.62);
  at(noise.gain, 0.08, g); noise.gain.linearRampToValueAtTime(0.7, T - 0.1);
  for (let k = 0; k < 7; k += 1) at(out.gain, k % 2 ? VOLUME : VOLUME * 0.15, g + 0.2 + k * 0.09 + Math.random() * 0.03);
  at(out.gain, VOLUME, T - 0.08); at(out.gain, 0, T); // dead air
  await wait(LAST_S * 1000 + 100);
  over = true;
  for (const s of live) { try { s.stop(); } catch { /* not started or over */ } }
  try { hiss.stop(); } catch { /* over */ }
  out.disconnect();
  return true;
}
