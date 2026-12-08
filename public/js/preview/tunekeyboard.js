// Tune keyboard (Jason, 2026-12-07): "the first two notes sound right, but something is a bit off. Can you create a
// mini app where I can type on a keyboard and give you the correct notes?" Standalone: tune-keyboard.html.
// Notes are [midi, eighths] (midi null = a rest), the same shape as HOOK in ui/titlesong.js, at the song's 144 BPM.
// The real hook is Half-Time Pulse from 80.2 s (bar 49), four bars long, so "Play both" lines the two up.
import { HOOK } from "../ui/titlesong.js";

const $ = (s) => document.querySelector(s);
const BPM = 144, EIGHTH = 60 / BPM / 2, SONG_AT = 80.2, SONG_BARS = 4;
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const noteName = (m) => (m == null ? "rest" : NAMES[m % 12] + (Math.floor(m / 12) - 1));
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
// Computer keys, left to right: C up to F of the next octave.
const KEYS = ["a", "w", "s", "e", "d", "f", "t", "g", "y", "h", "u", "j", "k", "o", "l", "p", ";", "'"];
const LENS = [1, 2, 3, 4, 5, 6, 7, 8];
const STORE = "vector.tuneKeyboard";

const guess = () => HOOK.flat().map(([m, l]) => [m, l]);
let notes = load() || guess();
let history = [];
let sel = null; // index of the selected note, or null = adding at the end
let len = 2, base = 60; // base = the note on the A key (C4)

function load() { try { const v = JSON.parse(localStorage.getItem(STORE)); return Array.isArray(v) ? v : null; } catch { return null; } }
function save() { localStorage.setItem(STORE, JSON.stringify(notes)); }
function change(fn) { history.push(JSON.stringify(notes)); if (history.length > 200) history.shift(); fn(); save(); draw(); }

// ----------------------------------------------------------------- audio ----
let ctx = null, blipBus = null, songBus = null, songBuf = null;
function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    blipBus = ctx.createGain(); blipBus.connect(ctx.destination);
    songBus = ctx.createGain(); songBus.connect(ctx.destination);
    vols();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function vols() { if (!ctx) return; blipBus.gain.value = +$("[data-blipvol]").value; songBus.gain.value = +$("[data-songvol]").value; }
// The title song's voice: a square blip held for its length.
function blip(t, midi, dur, peak = 0.12) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "square"; o.frequency.setValueAtTime(hz(midi), t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.setValueAtTime(peak, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(blipBus); o.start(t); o.stop(t + dur + 0.02);
  return o;
}
const preview = (m) => { if (m != null && $("[data-sound]").checked) { audio(); blip(ctx.currentTime + 0.01, m, 0.25); } };
async function song() {
  audio();
  if (!songBuf) {
    status("Loading the song…");
    songBuf = await ctx.decodeAudioData(await (await fetch("assets/music/half-time-pulse.m4a")).arrayBuffer());
  }
  return songBuf;
}

// -------------------------------------------------------------- playback ----
let play = null;
function stop() {
  if (!play) return;
  clearInterval(play.timer); cancelAnimationFrame(play.raf);
  play.oscs.forEach((o) => { try { o.stop(); } catch { /* done */ } });
  try { play.src?.stop(); } catch { /* done */ }
  play = null;
  document.querySelectorAll(".chip.play").forEach((c) => c.classList.remove("play"));
  status("");
}
async function start(what) {
  stop();
  const loop = $("[data-loop]").checked;
  const buf = what === "mine" ? null : await song();
  audio();
  const t0 = ctx.currentTime + 0.15;
  const me = (play = { oscs: [], marks: [], timer: null, raf: 0, src: null });
  // With "both", the song loops as many bars as my notes take (rounded up), so the two stay together.
  const mineEighths = notes.reduce((s, [, l]) => s + l, 0);
  const songLen = (what === "both" && mineEighths ? Math.ceil(mineEighths / 8) : SONG_BARS) * 8 * EIGHTH;
  if (buf) {
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(songBus);
    if (loop) { src.loop = true; src.loopStart = SONG_AT; src.loopEnd = SONG_AT + songLen; src.start(t0, SONG_AT); }
    else src.start(t0, SONG_AT, songLen + 0.4);
    me.src = src;
  }
  let endAt = t0 + songLen;
  if (what !== "song") {
    const seq = notes.slice();
    const total = seq.reduce((s, [, l]) => s + l, 0) * EIGHTH;
    if (!total) { status("No notes to play."); return; }
    // With the song, my notes loop on the song's 4 bars so the two stay together.
    const cycle = what === "both" ? Math.max(songLen, total) : total;
    let t = t0, i = 0;
    const ahead = () => {
      while (t < ctx.currentTime + 1 && (loop || i < seq.length)) {
        const k = i % seq.length, [m, l] = seq[k];
        if (k === 0 && i > 0) t = t0 + Math.ceil((t - t0) / cycle - 1e-6) * cycle; // snap each lap to the cycle
        const d = l * EIGHTH;
        if (m != null) me.oscs.push(blip(t, m, d - 0.03));
        me.marks.push([t, t + d, k]);
        t += d; i += 1;
      }
      if (me.oscs.length > 400) me.oscs.splice(0, 200);
    };
    ahead();
    me.timer = setInterval(ahead, 200);
    endAt = loop ? Infinity : Math.max(what === "both" ? t0 + songLen : 0, t);
  } else if (loop) endAt = Infinity;
  status(what === "song" ? "Playing the real hook…" : what === "both" ? "Playing both…" : "Playing your notes…");
  const chips = () => [...document.querySelectorAll("[data-bars] .chip")];
  const frame = () => {
    if (play !== me) return;
    const now = ctx.currentTime;
    if (now > endAt) { stop(); return; }
    me.marks = me.marks.filter(([, e]) => e > now - 0.1);
    const cur = me.marks.find(([s, e]) => s <= now && now < e);
    chips().forEach((c, n) => c.classList.toggle("play", !!cur && cur[2] === n));
    me.raf = requestAnimationFrame(frame);
  };
  me.raf = requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- input ----
function enter(m) {
  preview(m);
  change(() => {
    if (sel == null) notes.push([m, len]);
    else { notes[sel] = [m, notes[sel][1]]; sel = Math.min(sel + 1, notes.length); if (sel >= notes.length) sel = null; }
  });
}
function setLen(l) {
  len = l;
  if (sel != null) change(() => { notes[sel] = [notes[sel][0], l]; });
  else draw();
}
function del() {
  change(() => {
    if (sel == null) notes.pop();
    else { notes.splice(sel, 1); if (sel >= notes.length) sel = null; }
  });
}
function octave(d) { base = Math.max(24, Math.min(96, base + 12 * d)); draw(); }

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.("input, textarea, select")) return;
  const k = e.key.toLowerCase();
  if (tap && k === " ") { e.preventDefault(); if (!e.repeat) tapDown(null, "space"); return; }
  const ki = KEYS.indexOf(k);
  if (ki >= 0) { if (!e.repeat) { pressNote(base + ki, k); flash(base + ki); } e.preventDefault(); return; }
  if (/^[1-8]$/.test(k)) { setLen(+k); e.preventDefault(); return; }
  if (k === "r") { if (!e.repeat) enter(null); e.preventDefault(); return; }
  if (k === "z") return octave(-1);
  if (k === "x") return octave(1);
  if (k === "backspace" || k === "delete") { del(); e.preventDefault(); return; }
  if (k === "escape") { sel = null; draw(); return; }
  if (k === "arrowleft") { sel = sel == null ? notes.length - 1 : Math.max(0, sel - 1); if (sel < 0) sel = null; draw(); e.preventDefault(); return; }
  if (k === "arrowright") { if (sel != null) { sel += 1; if (sel >= notes.length) sel = null; } draw(); e.preventDefault(); return; }
  if (k === " ") { e.preventDefault(); if (play) stop(); else start("mine"); }
});

// ----------------------------------------------------------------- draw ----
const status = (t) => { $("[data-status]").textContent = t; };
function flash(m) {
  const el = document.querySelector(`.key[data-m="${m}"]`);
  if (!el) return;
  el.classList.add("down"); setTimeout(() => el.classList.remove("down"), 160);
}
function drawPiano() {
  const p = $("[data-piano]");
  const whites = KEYS.map((_, i) => base + i).filter((m) => !NAMES[m % 12].includes("#"));
  const w = 100 / whites.length;
  let x = 0, html = "";
  KEYS.forEach((key, i) => {
    const m = base + i, black = NAMES[m % 12].includes("#");
    if (black) html += `<div class="key black" data-m="${m}" style="left:calc(${x * w}% - ${w * 0.3}%);width:${w * 0.6}%"><span class="k">${key.toUpperCase()}</span>${noteName(m)}</div>`;
    else { html += `<div class="key white" data-m="${m}" style="left:${x * w}%;width:${w}%"><span class="k">${key.toUpperCase()}</span>${noteName(m)}</div>`; x += 1; }
  });
  p.innerHTML = html;
  p.querySelectorAll(".key").forEach((el) => el.addEventListener("pointerdown", (e) => {
    e.preventDefault(); el.setPointerCapture?.(e.pointerId);
    const m = +el.dataset.m; pressNote(m, `p${e.pointerId}`); flash(m);
  }));
  p.querySelectorAll(".key").forEach((el) => ["pointerup", "pointercancel"].forEach((ev) => el.addEventListener(ev, (e) => releaseNote(`p${e.pointerId}`))));
}
function text() {
  // "D5 4, A4 4 | A4 1, G#4 5, B4 2 | ..." (the number is eighth notes; 8 fills a bar)
  const out = []; let bar = [], fill = 0;
  for (const [m, l] of notes) {
    bar.push(`${noteName(m)} ${l}`); fill += l;
    if (fill >= 8) { out.push(bar.join(", ")); bar = []; fill = 0; }
  }
  if (bar.length) out.push(bar.join(", "));
  return out.join(" | ") + (rawTaps ? `\n(taps: ${rawTaps})` : "");
}

// ------------------------------------------------------------ tap timing ----
// Jason: "I don't want the music to play as I tap. Also I'd like to be able to add additional notes."
// No song while recording (an optional click instead). Hold Space for the next note in the list (it starts over when it
// runs out), or play any note from the piano keys. The first tap is the start of bar 1; times are counted in eighths
// at the chosen tempo and snapped to sixteenths. A take is filled out to whole bars.
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const parseNote = (s) => {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(s.trim());
  return m ? LETTER[m[1].toUpperCase()] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + 12 * (+m[3] + 1) : undefined;
};
const CHORUS = "D4 A4 A4 C5 B4 A#4 A4 A4".split(" ").map(parseNote);
const LIST_STORE = "vector.tuneKeyboard.tapList";
let tapList = (() => { try { const v = JSON.parse(localStorage.getItem(LIST_STORE)); return Array.isArray(v) && v.length ? v : null; } catch { return null; } })() || CHORUS.slice();
let addMode = false, tap = null, takes = [], rawTaps = "";
const tapStatus = (t) => { $("[data-tapstatus]").textContent = t; };
const saveList = () => localStorage.setItem(LIST_STORE, JSON.stringify(tapList));

function drawTapList() {
  $("[data-taplist]").innerHTML = tapList.map((m, i) => `<span class="chip" data-tl="${i}" title="Remove">${noteName(m)} <small>✕</small></span>`).join("")
    || '<span class="help">(empty: add some notes)</span>';
  $("[data-taplist]").querySelectorAll("[data-tl]").forEach((c) => c.addEventListener("click", () => { tapList.splice(+c.dataset.tl, 1); saveList(); drawTapList(); }));
  $("[data-tapadd]").classList.toggle("on", addMode);
  $("[data-tapadd]").textContent = addMode ? "✓ Done adding" : "＋ Add notes";
  $("[data-tapaddhelp]").textContent = addMode ? "Play notes on the piano keys: each one goes on the end of the list. Tap a note in the list to remove it." : "";
}

// Every piano key press comes here: recording → a tapped note; adding → onto the list; otherwise → the note editor.
const heldKeys = new Map();
function pressNote(m, id) {
  if (tap) { tapDown(m, id); return; }
  if (addMode) { preview(m); tapList.push(m); saveList(); drawTapList(); return; }
  enter(m);
}
function releaseNote(id) { if (tap) tapUp(id); }

const eighthMs = () => 60 / Math.max(40, Math.min(240, +$("[data-tapbpm]").value || 144)) / 2;
function tapStart() {
  stop(); tapStop();
  document.activeElement?.blur?.(); // so Space taps don't also press a focused button
  if (!tapList.length) { tapStatus("Add some notes to the list first (or play them on the piano keys while recording)."); }
  audio();
  const E = eighthMs();
  tap = { E, t0: null, taps: [], held: new Map(), next: 0, clicks: null };
  takes = takes.slice(-5);
  if ($("[data-tapclick]").checked) {
    // A soft click on every beat (quarter note), louder on each bar.
    let t = ctx.currentTime + 0.1, n = 0;
    const me = tap;
    const ahead = () => {
      if (tap !== me) return;
      while (t < ctx.currentTime + 0.5) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = n % 4 === 0 ? 1500 : 1000;
        g.gain.setValueAtTime(n % 4 === 0 ? 0.15 : 0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.05);
        t += 2 * E; n += 1;
      }
    };
    ahead(); tap.clicks = setInterval(ahead, 100);
  }
  tapStatus("Recording… tap the first note when you're ready.");
}
function tapDown(m, id) {
  if (!tap || tap.held.has(id)) return;
  if (m == null) {
    if (!tapList.length) return;
    m = tapList[tap.next % tapList.length]; tap.next += 1;
  }
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = "square"; o.frequency.value = hz(m);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.004);
  o.connect(g).connect(blipBus); o.start(t);
  if (tap.t0 == null) tap.t0 = t;
  const rec = { m, s: (t - tap.t0) / tap.E, e: null };
  tap.taps.push(rec);
  tap.held.set(id, { o, g, rec });
  if (id === "space" || id === "btn") $("[data-tapbtn]").classList.add("down");
  tapStatus(`Recording… ${tap.taps.length} note${tap.taps.length > 1 ? "s" : ""} (last: ${noteName(m)})`);
}
function tapUp(id) {
  const h = tap?.held.get(id);
  if (!h) return;
  const { o, g, rec } = h, t = ctx.currentTime;
  rec.e = (t - tap.t0) / tap.E;
  g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.02); o.stop(t + 0.03);
  tap.held.delete(id);
  if (id === "space" || id === "btn") $("[data-tapbtn]").classList.remove("down");
}
function tapStop() {
  if (!tap) return;
  [...tap.held.keys()].forEach(tapUp);
  clearInterval(tap.clicks);
  const taps = tap.taps;
  tap = null;
  if (taps.length) { takes.push(takeNotes(taps)); tapStatus(`Got it: ${taps.length} notes. Press "Use this one" to put a take into the notes below.`); }
  else tapStatus("Nothing recorded.");
  drawTakes();
}
// A take → notes and rests in eighths from the first tap, filled out to whole bars.
function takeNotes(taps) {
  const q = (x) => Math.round(x * 2) / 2;
  const list = taps.slice().sort((a, b) => a.s - b.s);
  const S = list.map((t) => q(t.s));
  const E = list.map((t, i) => Math.max(S[i] + 0.5, q(t.e ?? t.s + 1)));
  const n = list.length, end = Math.max(8, Math.ceil(E[n - 1] / 8) * 8);
  const out = [];
  // A rest is split at bar lines so the bars below line up.
  const rest = (from, len) => {
    while (len > 0) { const room = 8 - (from % 8), l = Math.min(len, room); out.push([null, l]); from += l; len -= l; }
  };
  for (let i = 0; i < n; i++) {
    const next = i < n - 1 ? S[i + 1] : end;
    if (next <= S[i]) continue; // two notes at once: keep the later one
    const gap = next - E[i];
    if (gap >= 1 || (i === n - 1 && gap > 0)) { out.push([list[i].m, E[i] - S[i]]); rest(E[i], gap); }
    else out.push([list[i].m, Math.max(0.5, next - S[i])]);
  }
  const raw = list.map((t) => `${noteName(t.m)} ${t.s.toFixed(2)}-${(t.e ?? t.s).toFixed(2)}`).join(", ");
  return { notes: out, raw };
}
function drawTakes() {
  const el = $("[data-passes]");
  el.innerHTML = takes.map((p, i) => `<div class="pass"><span class="num" style="color:var(--dim)">Take ${i + 1}</span>
    ${p.notes.map(([m, l]) => `<span class="chip ${m == null ? "rest" : ""}">${noteName(m)}<small>${l}</small></span>`).join("")}
    <button type="button" data-use="${i}">Use this one</button></div>`).reverse().join("");
  el.querySelectorAll("[data-use]").forEach((b) => b.addEventListener("click", () => {
    const p = takes[+b.dataset.use];
    rawTaps = p.raw;
    change(() => { notes = p.notes.map(([m, l]) => [m, l]); sel = null; });
    status("Filled in below. Try \"Play my notes\", or \"Play both together\" with loop on.");
  }));
}
$("[data-tapstart]").addEventListener("click", tapStart);
$("[data-tapstop]").addEventListener("click", tapStop);
$("[data-tapadd]").addEventListener("click", () => { addMode = !addMode; drawTapList(); });
$("[data-tapreset]").addEventListener("click", () => { tapList = CHORUS.slice(); saveList(); drawTapList(); });
const tb = $("[data-tapbtn]");
tb.addEventListener("pointerdown", (e) => { e.preventDefault(); tb.setPointerCapture?.(e.pointerId); if (tap) tapDown(null, "btn"); });
["pointerup", "pointercancel"].forEach((ev) => tb.addEventListener(ev, () => tapUp("btn")));
document.addEventListener("keyup", (e) => {
  if (!tap) return;
  const k = e.key.toLowerCase();
  if (k === " ") { e.preventDefault(); tapUp("space"); }
  else if (KEYS.includes(k)) tapUp(k);
});
drawTapList();
function draw() {
  $("[data-lens]").innerHTML = LENS.map((l) => `<button type="button" class="${l === len ? "on" : ""}" data-len="${l}" title="${l} eighth${l > 1 ? "s" : ""}">${l}</button>`).join("");
  $("[data-lens]").querySelectorAll("[data-len]").forEach((b) => b.addEventListener("click", () => setLen(+b.dataset.len)));
  $("[data-octname]").textContent = `${noteName(base)} – ${noteName(base + KEYS.length - 1)}`;
  drawPiano();
  // Bars of 8 eighths. A note that runs past a bar line stays in the bar it starts in.
  const bars = []; let cur = [], fill = 0;
  notes.forEach(([m, l], i) => {
    cur.push(i); fill += l;
    if (fill >= 8) { bars.push([cur, fill]); cur = []; fill = 0; }
  });
  bars.push([cur, fill]);
  const chip = (i) => { const [m, l] = notes[i]; return `${sel === i ? '<span class="cursor"></span>' : ""}<span class="chip ${m == null ? "rest" : ""} ${sel === i ? "sel" : ""}" data-i="${i}">${noteName(m)}<small>${l}</small></span>`; };
  $("[data-bars]").innerHTML = bars.map(([ix, f], b) => {
    const last = b === bars.length - 1;
    const warn = f && f !== 8 ? ` <small style="color:#c9a400">${f > 8 ? `runs ${f - 8} past the bar line` : `${8 - f} of 8 left`}</small>` : "";
    return `<div class="bar ${f && f !== 8 ? "short" : ""}"><span class="num">Bar ${b + 1}</span>${ix.map(chip).join("")}${last && sel == null ? '<span class="cursor"></span>' : ""}${warn}</div>`;
  }).join("");
  $("[data-bars]").querySelectorAll("[data-i]").forEach((c) => c.addEventListener("click", () => {
    const i = +c.dataset.i; sel = sel === i ? null : i; if (sel != null) preview(notes[i][0]); draw();
  }));
  $("[data-out]").value = text();
}

document.querySelectorAll("[data-oct]").forEach((b) => b.addEventListener("click", () => octave(+b.dataset.oct)));
document.querySelectorAll("[data-play]").forEach((b) => b.addEventListener("click", () => start(b.dataset.play)));
$("[data-stop]").addEventListener("click", stop);
$("[data-songvol]").addEventListener("input", vols);
$("[data-blipvol]").addEventListener("input", vols);
$("[data-undo]").addEventListener("click", () => { const h = history.pop(); if (h) { notes = JSON.parse(h); sel = null; save(); draw(); } });
$("[data-clear]").addEventListener("click", () => change(() => { notes = []; sel = null; }));
$("[data-reset]").addEventListener("click", () => change(() => { notes = guess(); sel = null; }));
$("[data-copy]").addEventListener("click", async () => {
  const t = $("[data-out]").value;
  try { await navigator.clipboard.writeText(t); status("Copied."); } catch { $("[data-out]").select(); document.execCommand("copy"); status("Copied."); }
});
draw();
