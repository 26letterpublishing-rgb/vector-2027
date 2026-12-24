// Damage show: after damage is rolled, every screen in the room stops for a
// moment to show it. The rolled dice total slams onto the screen first. Then,
// Balatro-style, each damage multiplier slams down one after another, smallest
// first, and the number pumps up bigger each time, with the screen shaking
// harder as it grows. After the last (largest) multiplier the damage is
// applied: the Decision ring spins to the character who was hit, lifts and
// grows, and the HP marks shatter one by one. The game clock waits until it is
// over.
//
// Damage spans from single digits early on to millions late in the game, so
// size and fury scale with the number's order of magnitude (log10), and the
// font is also capped so the number always fits the screen. Tiers:
//   small < 100 · big 100+ · huge 1,000+ · mythic 100,000+ (6 figures, the
//   biggest "normal" effects) · cosmic 1,000,000+ (over the top).

// Safety net for absurd numbers (Jason, 2026-11-28): up to the hundreds of
// billions the digits show in full; from a trillion they read as words
// ("1.92 TRILLION", "4.50 QUADRILLION"), so the number always fits and reads.
// Anything that isn't a real number shows as 0; the engine caps damage at a
// quadrillion anyway.
// Jason (2026-12-08) took the quadrillion cap off: from a quintillion the number reads Balatro-style ("6.60e26"),
// up to "∞ INFINITE" (engine/bignum.js).
import { fmtDamage, eParts, isInfinite, E_FROM } from "../engine/bignum.js";
export { fmtDamage };
const fmtNumber = fmtDamage;
// Write the number. In "e" form the exponent gets its own span, made new (so it pumps) only when it ticks up.
function writeNumber(el, v, text) {
  if (v < E_FROM || isInfinite(v)) { el.textContent = text; return; }
  const { m, e } = eParts(v);
  const exp = el.querySelector(".dmg-exp");
  const man = el.querySelector(".dmg-man");
  if (exp && man && exp.textContent === `e${e}`) { man.textContent = m.toFixed(2); return; }
  // Two spans, each with its own fill (a fill on the whole number left a ghost of the pumping exponent).
  el.innerHTML = `<span class="dmg-man">${m.toFixed(2)}</span><span class="dmg-exp">e${e}</span>`;
}
// Count-ups between huge numbers run on the exponent (e18 → e19 → … → e26), not straight up, so every power of
// 10 gets its moment on screen.
export function countBetween(a, b, k) {
  if (!(b >= 1e15) || !(a > 0) || b / a < 1000) return a + (b - a) * k;
  return Math.min(b, 10 ** (Math.log10(a) + (Math.log10(b) - Math.log10(a)) * k));
}
// The "e" tier burns (Jason, 2026-12-08, picked Fire over Void in public/etier-preview.html).
const fmtMult = (v) => (Math.round(v * 100) / 100).toString();
// Visual and sound fury stops growing here (10 million): past it, bigger
// numbers look as wild as the cosmic tier allows, never more.
const FURY_CAP = 7;
const fury = (amount) => Math.min(FURY_CAP, Math.log10(Math.max(1, Number.isFinite(amount) ? amount : 1)));

// Early-game damage (1-20) is "calm" (Jason, 2026-11-28: "a much calmer,
// almost boring animation ... remove the rainbow effect"): plain number, no
// rainbow even on a critical, barely any flash, shake or sparks. It warms up
// a little toward 20 (calmK 0 → 1); from 21 the usual show takes over.
export const CALM_MAX = 20;
// 15 and under: the number just appears (no count-up, fade or pump), sized
// by its value (Jason, 2026-11-28).
export const STILL_MAX = 15;
export const calmK = (amount) => Math.max(0, Math.min(1, (amount - 1) / (CALM_MAX - 1)));

export function damageTier(amount) {
  if (!(amount > 0)) return "zero";
  if (amount >= E_FROM) return "beyond";
  if (amount >= 1e6) return "cosmic";
  if (amount >= 1e5) return "mythic";
  if (amount >= 1e3) return "huge";
  if (amount >= 100) return "big";
  if (amount <= CALM_MAX) return "calm";
  return "small";
}

// How many sparks: a handful for calm hits (none at 1), then growing.
function sparkCount(value, reduced, base, perMag) {
  if (value <= CALM_MAX) return Math.round(6 * calmK(value));
  return reduced ? 6 : Math.round(base + fury(value) * perMag);
}

// Earthquake strength (px) for a number: a nudge for early-game hits, gentle
// for small ones, violent for 6 figures, absurd past a million.
export function quakeSize(amount) {
  if (amount <= CALM_MAX) return 2 * calmK(amount);
  const m = fury(amount);
  // Never more than the effects layer reaches past the screen edge.
  return Math.min(64, 2 + m * m * 0.9 + (amount >= 1e6 ? 14 : 0));
}

// Pure timing plan for one damage event (exported for tests).
// event.raw and event.multipliers are optional: without them the show is the
// original single slam of the final number.
export function damagePlan({ amount, before, after, critical = false, raw, multipliers, armor = null, amp = null, core = null, bonus = null }, { reduced = false } = {}) {
  amount = Number.isFinite(amount) ? amount : 0;
  // Core penalty (Jason, 2026-12-06: "applied last"): the slams build to the damage before Core (top),
  // then a "−3 Core" chip lands and the number drops to the final damage.
  const top = core?.value > 0 && Number.isFinite(core.before) && core.before > 0 ? core.before : amount;
  const magnitude = fury(amount);                            // 0 .. 7 (capped)
  const marks = [];
  for (let i = before.stability - 1; i >= after.stability; i -= 1) marks.push({ type: "S", index: i });
  for (let i = before.core - 1; i >= after.core; i -= 1) marks.push({ type: "C", index: i });
  const speed = reduced ? 0.6 : 1;

  // The dice total counts up first, then each multiplier slams down.
  const base = top > 0 && Number.isFinite(raw) && raw > 0 ? raw : top;
  const mults = top > 0 ? (multipliers || []) : [];
  const countMs = Math.min(900, 350 + Math.log10(Math.max(1, base)) * 110) * speed;
  const steps = [];
  let running = base;
  let at = countMs + 320 * speed;                              // the short pause after the dice total lands
  // Hurt Me More (Cyborg Ninja): "+3" lands on the dice total before the multipliers.
  if (top > 0 && bonus?.value > 0) {
    running += bonus.value;
    steps.push({ key: "hurt", label: bonus.name || "Hurt Me More", add: bonus.value, value: 1, at, shown: mults.length ? running : beforeAmp, last: !mults.length });
    at += 560 * speed;
  }
  // AMPLIFIED (Black Market weapons, Cybernetic Arm): the slams first show the
  // numbers before the Amp; the Amp comes after them.
  const amped = top > 0 && amp?.value > 1 && Number.isFinite(amp.before) ? amp : null;
  const beforeAmp = amped ? amped.before : top;
  mults.forEach((m, i) => {
    running *= m.value;
    const last = i === mults.length - 1;
    const shown = last ? beforeAmp : Math.floor(running + 1e-9);
    steps.push({ ...m, at, shown, last });
    // Each slam gets a little more room than the one before (bigger numbers, bigger quakes).
    at += (560 + Math.min(260, Math.log10(Math.max(1, shown)) * 40)) * speed;
  });
  const lastStep = steps[steps.length - 1];
  let lead = lastStep ? lastStep.at + (lastStep.shown >= 1e6 ? 900 : lastStep.shown >= 1e5 ? 650 : 420) * speed : 0;
  // "AMPLIFIED ×1.8" slaps down over the number; as it rises and fades, each
  // ×1-and-up multiplier counts up to its Amped value, one at a time (a
  // rising blip each), then the number jumps to the final damage.
  let ampPlan = null;
  if (amped) {
    const slamAt = Math.max(lead, countMs + 320 * speed);
    let t = slamAt + 620 * speed;
    const ups = [];
    steps.forEach((st, i) => {
      if (st.amped == null) return;
      ups.push({ index: i, from: st.value, to: st.amped, at: t });
      t += 330 * speed;
    });
    const numberAt = t + 120 * speed;
    ampPlan = { at: slamAt, value: amped.value, name: amped.name || "Amp", ups, numberAt, before: beforeAmp, final: top, upMs: 260 * speed };
    lead = numberAt + (amount >= 1e6 ? 900 : amount >= 1e5 ? 650 : 480) * speed;
  }

  let corePlan = null;
  if (top !== amount) {
    corePlan = { at: Math.max(lead, countMs + 320 * speed), value: core.value, before: top, final: amount };
    lead = corePlan.at + 700 * speed;
  }

  const fire = eMoments({ base, countMs, steps, amp: ampPlan, stepCountMs: 260 * speed });

  const ringAt = lead + 380 * speed;                           // ring starts turning to the target
  // Armor breaks first, one piece at a time (a Shield shatters, a Shell
  // cracks), then the HP marks (Jason, 2026-11-28).
  const armorMarks = (armor?.broke || []).map((p) => ({ shape: p.shape, threshold: p.threshold }));
  // A boss's extra Stability breaks like the HP marks, at their pace, after the armor.
  const extras = armorMarks.filter((m) => m.shape === "stability").length;
  // Over a million (Jason, 2026-11-28): armor and HP marks rip away much
  // faster, about three times the usual pace.
  const rush = amount > 1e6;
  const armorAt = lead + 1050 * speed;
  const armorInterval = (rush ? 110 : 300) * speed;
  const breaking = marks.length + extras;
  const interval = breaking ? (rush ? Math.max(22, Math.min(60, 330 / breaking)) : Math.max(extras ? 40 : 70, Math.min(190, 1000 / breaking))) * speed : 0;
  // When each one breaks (from armorAt).
  const wornMarks = armorMarks.length - extras;
  const extraFrom = wornMarks ? wornMarks * armorInterval + (rush ? 60 : 150) * speed : 0;
  armorMarks.forEach((m, i) => { m.at = armorAt + (i < wornMarks ? i * armorInterval : extraFrom + (i - wornMarks) * interval); });
  const marksAt = armorAt + extraFrom + extras * interval; // first HP mark breaks
  const marksEnd = marksAt + marks.length * interval;
  const down = after.stability + after.core === 0 && before.stability + before.core > 0;
  const cosmic = amount >= 1e6;
  const beyond = amount >= E_FROM;
  const hold = (700 + Math.min(1100, magnitude * 150) + (critical ? 250 : 0) + (down ? 600 : 0) + (cosmic ? 900 : 0) + (beyond ? 900 : 0)) * speed;
  const end = Math.max(lead + 2000 * speed, marksEnd + hold);
  return { magnitude, base, steps, amp: ampPlan, core: corePlan, countMs, stepCountMs: 260 * speed, lead, marks, ringAt, armorMarks, armorAt, armorInterval, marksAt, interval, marksEnd, down, end, igniteAt: fire.igniteAt, eTicks: fire.ticks };
}

// When the number first reaches "e" (it catches fire) and when each new exponent shows up, for the sounds
// (Jason, 2026-12-08: "when 'e' shows up the animation goes silent"). Follows the count-ups in frame():
// value = countBetween(a, b, 1 - (1 - k)^3). Ticks closer than 28 ms apart are skipped (at most ~35 a second).
export function eMoments({ base, countMs, steps, amp, stepCountMs }) {
  const segs = [{ at: 0, a: 1, b: base, dur: countMs }];
  steps.forEach((st, i) => segs.push({ at: st.at, a: i ? steps[i - 1].shown : base, b: st.shown, dur: stepCountMs }));
  if (amp) segs.push({ at: amp.numberAt, a: amp.before, b: amp.final, dur: stepCountMs });
  const ticks = [];
  let igniteAt = null;
  let shown = 17;                                  // the highest exponent heard so far
  for (const { at, a, b, dur } of segs) {
    if (!(b >= E_FROM) || !(b > a)) continue;
    const top = Math.floor(Math.log10(Math.min(b, Number.MAX_VALUE)));
    const logSpace = b >= 1e15 && a > 0 && b / a >= 1000;
    for (let x = Math.max(18, shown + 1); x <= top; x += 1) {
      const target = 10 ** x;
      const e = logSpace ? (x - Math.log10(a)) / (Math.log10(b) - Math.log10(a)) : (target - a) / (b - a);
      const t = at + dur * (1 - Math.cbrt(1 - Math.max(0, Math.min(1, e))));
      if (igniteAt == null) igniteAt = t;
      if (!ticks.length || t - ticks[ticks.length - 1].at >= 28) ticks.push({ at: t, e: x });
      shown = x;
    }
  }
  return { igniteAt, ticks };
}

// Font size in px: grows with the order of magnitude, capped to fit the width.
export function damageFontSize(amount, viewportWidth) {
  // 15 and under (Jason, 2026-11-28): smaller the smaller it is, so a hit of
  // 1 looks pathetically small (12px), growing evenly to normal size at 15.
  if (amount <= STILL_MAX) return 12 + (Math.max(1, amount) - 1) * ((46 + 34 * Math.log10(STILL_MAX) - 12) / (STILL_MAX - 1));
  const magnitude = fury(amount);
  const wanted = 46 + 34 * magnitude;                         // 5 -> ~70px, 500 -> ~138px, 500,000 -> ~240px
  // Width in ems, character by character (heavy italic): capitals are wider
  // than digits, commas and spaces narrower. Plus a little for the italic lean.
  const width = [...fmtNumber(amount)].reduce((w, ch) => w + (/[0-9]/.test(ch) ? 0.68 : /[,.]/.test(ch) ? 0.36 : ch === " " ? 0.3 : /[MW]/.test(ch) ? 1.0 : 0.82), 0.15);
  const fits = (viewportWidth * 0.88) / width;
  // The "e" tier: the spilling digits crunch down into "6.60e26", which fits the screen so it can be read.
  if (amount >= E_FROM) return Math.max(24, Math.min(wanted * 1.3, (viewportWidth * 0.94) / width));
  // Past 100,000 the number stops shrinking to fit (Jason, 2026-11-28: "At
  // insane levels the numbers should get so big it doesn't fit all the way
  // on the screen"). Each order of magnitude spills 20% further past the
  // edges: a million is 1.2× the screen's width, a quadrillion 3×.
  const spill = 1 + 0.2 * Math.max(0, Math.log10(Math.max(1, Number.isFinite(amount) ? amount : 1)) - 5);
  return Math.max(24, Math.min(wanted, fits)) * spill;
}

export class DamageShow {
  constructor({ getName, anchor, shakeTarget, onMarkBreak, onStart, onRecord }) {
    this.getName = getName;            // unitId -> display name
    this.anchor = anchor;              // () => DOMRect to centre the number over (the ring)
    this.shakeTarget = shakeTarget;    // element to shake
    this.onMarkBreak = onMarkBreak || (() => {});
    this.onStart = onStart || (() => null); // (plan, event) -> { stop() } soundtrack handle
    this.onRecord = onRecord || (() => {});
    this.queue = [];
    this.show = null;
    this.after = [];                   // callbacks to run once the stage is clear
    // Two layers (Jason, 2026-11-28: the flare should show "behind" the
    // ring "so that the ring is showing its standard colors"): the back one
    // (flash, glow, rays, the cosmic tint) sits under the ring; the front one
    // (number, multipliers, sparks) stays on top of everything.
    this.back = document.createElement("div");
    this.back.className = "dmg-layer dmg-back";
    this.back.setAttribute("aria-hidden", "true");
    document.body.appendChild(this.back);
    this.layer = document.createElement("div");
    this.layer.className = "dmg-layer dmg-front";
    this.layer.setAttribute("aria-live", "assertive");
    document.body.appendChild(this.layer);
  }

  // The back layer follows the front one's state (tier classes, --ny, --mag…).
  // "applying": damage is being applied (the ring has turned to the target);
  // only then does the flare drop behind the ring (Jason: "This is only for
  // when damage is applied"). Before that it covers everything, as before.
  syncBack() {
    const cls = this.layer.className.replace("dmg-front", "dmg-back") + (this.show?.applying ? " applying" : "");
    if (this.back.className !== cls) this.back.className = cls;
    if (this.back.style.cssText !== this.layer.style.cssText) this.back.style.cssText = this.layer.style.cssText;
  }

  clearLayers() {
    this.layer.className = "dmg-layer dmg-front";
    this.layer.innerHTML = "";
    this.back.className = "dmg-layer dmg-back";
    this.back.innerHTML = "";
  }

  get active() { return Boolean(this.show) || this.queue.length > 0; }

  play(event) {
    this.queue.push(event);
    if (!this.show) this.next();
  }

  // This character's hit is showing or still to come.
  has(unitId) { return this.show?.event.targetId === unitId || this.queue.some((e) => e.targetId === unitId); }

  // Run fn now if nothing is showing, otherwise once the show is over.
  whenClear(fn) {
    if (this.active) this.after.push(fn);
    else fn();
  }

  next() {
    const event = this.queue.shift();
    if (!event) {
      this.show = null;
      const fns = this.after.splice(0);
      for (const fn of fns) fn();
      return;
    }
    const reduced = document.body.classList.contains("reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const plan = damagePlan(event, { reduced });
    this.show = { event, plan, start: performance.now(), broken: 0, slammed: 0, reduced, exiting: false };
    // A sound that fails to schedule must never stop the show itself.
    try { this.show.audio = this.onStart(plan, event); } catch (err) { console.warn("damage show sound:", err); this.show.audio = null; }
    this.stage();
  }

  // Stop everything at once (combat reset).
  cancel() {
    this.uninvert(true);
    this.show?.audio?.stop?.();
    this.queue = [];
    this.after = [];
    this.show = null;
    this.clearLayers();
    this.shakeTarget?.classList.remove("dmg-shake");
  }

  // ---- the overlay: flash, number, label, sparks ----
  stage() {
    const { event, plan, reduced } = this.show;
    const first = plan.base;
    // A critical with its own slam waits for that slam to turn rainbow.
    const critNow = event.critical && !plan.steps.some((st) => st.key === "crit");
    const finalSize = damageFontSize(event.amount, innerWidth);
    // The stage's bottom edge sits just over the ring's top, so the ring (which
    // grows during the show) stays visible underneath. Never off the top.
    const rect = this.anchor();
    const stageHeight = finalSize * 1.1 + 62 + (plan.steps.length || plan.core ? 44 : 0);
    const y = Math.max(stageHeight + 8, rect ? rect.top - 4 : innerHeight * 0.35);
    this.stageY = y;
    this.back.innerHTML = `
      <div class="dmg-flash ${critNow ? "crit" : ""}"></div>
      <div class="dmg-aura"></div>
      <div class="dmg-flames">${flameTongues(14)}</div>`;
    this.layer.innerHTML = `
      <div class="dmg-stage ${critNow ? "crit" : ""}" style="--y:${y.toFixed(0)}px">
        <div class="dmg-kicker"><span class="dmg-label"></span> <span class="dmg-target">→ ${escape(this.getName(event.targetId))}</span></div>
        <div class="dmg-mults"></div>
        <div class="dmg-num" data-text="0">0</div>
        <div class="dmg-numfire" aria-hidden="true">${numberFlames()}</div>
        <div class="dmg-sparks"></div>
      </div>`;
    this.layer.classList.add("on");
    this.syncBack();
    this.numberEl = this.layer.querySelector(".dmg-num");
    this.stageEl = this.layer.querySelector(".dmg-stage");
    this.labelEl = this.layer.querySelector(".dmg-label");
    this.setValue(first);
    this.setLabel(event.amount <= 0 ? "no damage" : critNow ? "crit" : "damage");
    if (event.amount > 0) this.sparks(sparkCount(first, reduced, 14, 11), critNow, false);
    this.quake(first);
  }

  // Early-game (calm) hits get a plain "Critical hit", no rainbow.
  setLabel(kind) {
    if (!this.labelEl) return;
    const calm = this.layer.classList.contains("calm");
    this.labelEl.innerHTML = kind === "crit" ? (calm ? "Critical hit" : `<span class="crit-rainbow">Critical hit</span>`) : escape(kind);
  }

  // Size, tier and fury follow the number currently on screen.
  setValue(value) {
    const tier = damageTier(value);
    const m = fury(value);
    const st = this.stageEl;
    if (!st) return;
    const wasBeyond = st.classList.contains("tier-beyond");
    for (const t of ["zero", "calm", "small", "big", "huge", "mythic", "cosmic", "beyond"]) st.classList.toggle(`tier-${t}`, t === tier);
    st.classList.toggle("infinite", isInfinite(value));
    // Into the "e" tier: the digits crunch down into e form with a flash.
    if (tier === "beyond" && !wasBeyond) {
      st.classList.remove("crunch");
      void st.offsetWidth;
      st.classList.add("crunch");
      clearTimeout(this.crunchTimer);
      this.crunchTimer = setTimeout(() => st.classList.remove("crunch"), 600);
      if (this.show) this.shockwave(4);
    }
    // Calm (1-20): how far it has warmed up, for the outline and glow.
    const wasCalm = this.layer.classList.contains("calm");
    this.layer.classList.toggle("calm", tier === "calm");
    this.layer.classList.toggle("still", value > 0 && value <= STILL_MAX);
    st.style.setProperty("--calm-k", calmK(value).toFixed(3));
    // Leaving calm mid-show (a multiplier took it past 20): the label wakes up too.
    if (wasCalm && tier !== "calm" && st.classList.contains("crit")) this.setLabel("crit");
    const size = damageFontSize(value, innerWidth);
    st.style.setProperty("--size", `${size.toFixed(0)}px`);
    // The number's centre, for the glow and the rays behind it.
    if (this.stageY) this.layer.style.setProperty("--ny", `${(this.stageY - size * 0.55).toFixed(0)}px`);
    st.style.setProperty("--mag", m.toFixed(2));
    this.layer.classList.toggle("dmg-mythic", tier === "mythic" || tier === "cosmic" || tier === "beyond");
    this.layer.classList.toggle("dmg-cosmic", tier === "cosmic" || tier === "beyond");
    this.layer.classList.toggle("dmg-beyond", tier === "beyond");
    this.layer.classList.toggle("look-fire", tier === "beyond");
    // How far into the "e" tier (0 at e18, 1 at the top): the flames grow with it.
    st.style.setProperty("--ek", tier === "beyond" ? Math.min(1, (Math.log10(value) - 18) / 290).toFixed(3) : "0");
    this.layer.style.setProperty("--ek", st.style.getPropertyValue("--ek"));
    this.layer.style.setProperty("--mag", m.toFixed(2));
    this.fitChips(); // a bigger number can push the chips off the top
  }

  // ∞ INFINITE (Jason, 2026-12-08: "when infinite triggers and the word infinite shows up on screen, invert the colors of
  // the whole app. fade them back to normal after the animation finishes"). An overlay that inverts everything under
  // it: on at once, then it fades away once the show is over.
  invert() {
    this.uninvert(true);
    const el = document.createElement("div");
    el.className = "dmg-invert";
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
    this.invertEl = el;
  }
  uninvert(now = false) {
    const el = this.invertEl;
    if (!el) return;
    this.invertEl = null;
    if (now) { el.remove(); return; }
    el.classList.add("fading");
    setTimeout(() => el.remove(), 1400);
  }

  // Shake the whole screen; harder (and longer) the bigger the number.
  quake(value) {
    if (this.show.reduced || !this.shakeTarget || !(value > 0)) return;
    const px = quakeSize(value);
    // In the "e" tier the shake keeps growing with the exponent (it lasts longer; it can't get wider).
    const ms = 450 + Math.min(900, fury(value) * 110) + (value >= 1e6 ? 500 : 0) + (value >= E_FROM ? Math.min(1400, (Math.log10(value) - 17) * 30) : 0);
    for (const el of [this.shakeTarget, value >= 1e5 ? this.layer : null]) {
      if (!el) continue;
      el.style.setProperty("--shake", `${px.toFixed(1)}px`);
      el.style.setProperty("--shake-ms", `${ms.toFixed(0)}ms`);
      el.classList.remove("dmg-shake");
      void el.offsetWidth;
      el.classList.add("dmg-shake");
    }
  }

  // The Core penalty lands last: a "−3 Core" chip, and the number drops.
  coreSlam(cp) {
    const box = this.layer.querySelector(".dmg-mults");
    if (box) {
      const chip = document.createElement("span");
      chip.className = "dmg-mult key-core";
      chip.innerHTML = `<b>−${fmtNumber(cp.value)}</b> Core`;
      box.appendChild(chip);
      this.fitChips();
    }
    this.stageEl?.classList.remove("thump", "pump");
    void this.stageEl?.offsetWidth;
    this.stageEl?.classList.add("thump");
  }

  // One multiplier slams down: its chip lands, the number pumps up bigger.
  slam(step) {
    const { reduced } = this.show;
    const box = this.layer.querySelector(".dmg-mults");
    if (box) {
      const chip = document.createElement("span");
      chip.className = `dmg-mult key-${step.key}${step.last ? " last" : ""}`;
      chip.innerHTML = step.add ? `<b>+${fmtNumber(step.add)}</b> ${escape(step.label)}` : `<b>×${fmtMult(step.value)}</b> ${escape(step.label)}`;
      box.appendChild(chip);
      this.fitChips();
    }
    this.setValue(step.shown);
    if (step.key === "crit") {
      this.stageEl?.classList.add("crit");
      this.back.querySelector(".dmg-flash")?.classList.add("crit");
      this.setLabel("crit");
    }
    // Re-fire the flash and the pump animation.
    const flash = this.back.querySelector(".dmg-flash");
    if (flash) { flash.classList.remove("again"); void flash.offsetWidth; flash.classList.add("again"); }
    this.stageEl?.classList.remove("pump");
    void this.stageEl?.offsetWidth;
    this.stageEl?.classList.add("pump");
    if (step.shown >= 1e5) this.shockwave(step.shown >= 1e6 ? 3 : 1);
    if (step.shown >= 1e6) this.layer.classList.add("dmg-rays");
    this.sparks(sparkCount(step.shown, reduced, 10, 9) + (step.shown >= 1e6 ? 40 : 0), step.key === "crit" || this.stageEl?.classList.contains("crit"), true);
    this.quake(step.shown);
  }

  // Many chips (Jason, 2026-12-08: bonuses cropped or never seen): they wrap onto new lines; past two rows they get
  // smaller, then smaller again past three; and the stage moves down if the rows would push it off the top.
  fitChips() {
    const box = this.layer.querySelector(".dmg-mults");
    const st = this.stageEl;
    if (!box || !st) return;
    const rows = () => new Set([...box.children].map((c) => c.offsetTop)).size;
    if (rows() > 2) box.classList.add("dense");
    if (rows() > 3) box.classList.add("denser");
    const scale = st.classList.contains("lift") ? Number(st.style.getPropertyValue("--lift")) || 1 : 1;
    const top = this.stageY - st.offsetHeight * scale;
    if (top < 8) {
      this.stageY += 8 - top;
      st.style.setProperty("--y", `${this.stageY.toFixed(0)}px`);
    }
  }

  // The campaign's highest damage was just beaten (Jason, 2026-12-19: "Have it show in the game too, but label it
  // 'new record!'"): stamped over the label once the final number lands.
  recordStamp() {
    if (!this.stageEl) return;
    const el = document.createElement("div");
    el.className = "dmg-record";
    el.textContent = "NEW RECORD!";
    this.stageEl.prepend(el);
    this.fitChips();
    try { this.onRecord(); } catch (err) { console.warn("record sound:", err); }
  }

  // AMPLIFIED ×(Amp) slaps down big over the number, then rises and fades
  // while the multipliers count up (weapon Amp, Amp rounds and a Cybernetic
  // Arm make one combined value).
  ampSlam(ap) {
    if (!this.stageEl) return;
    const el = document.createElement("div");
    el.className = "dmg-amp";
    const fade = Math.max(700, (ap.numberAt - ap.at) + 200);
    el.style.setProperty("--amp-ms", `${fade.toFixed(0)}ms`);
    el.innerHTML = `AMPLIFIED <b>×${fmtMult(ap.value)}</b>`;
    el.title = ap.name;
    this.stageEl.appendChild(el);
    this.stageEl.classList.add("amped");
    const flash = this.back.querySelector(".dmg-flash");
    if (flash) { flash.classList.remove("again"); void flash.offsetWidth; flash.classList.add("again", "amp"); }
    this.sparks(sparkCount(ap.before, this.show.reduced, 12, 9), false, true);
    this.quake(Math.max(ap.before, ap.final));
  }
  // One multiplier chip counting up to its Amped value (k: 0 → 1).
  ampChip(up, k) {
    const chip = this.layer.querySelector(".dmg-mults")?.children[up.index];
    if (!chip) return;
    const b = chip.querySelector("b");
    const v = up.from + (up.to - up.from) * (1 - Math.pow(1 - k, 2));
    if (b) b.textContent = `×${fmtMult(k >= 1 ? up.to : v)}`;
    if (!chip.classList.contains("amped")) chip.classList.add("amped");
    if (k >= 1) up.shownDone = true;
  }
  // The number lands on the final, Amped damage.
  ampLand(ap) {
    this.setValue(ap.final);
    this.stageEl?.classList.remove("pump");
    void this.stageEl?.offsetWidth;
    this.stageEl?.classList.add("pump");
    if (ap.final >= 1e5) this.shockwave(ap.final >= 1e6 ? 3 : 1);
    this.sparks(sparkCount(ap.final, this.show.reduced, 10, 9), false, true);
    this.quake(ap.final);
  }

  // Shrink and move the number so it doesn't cover the ring: above the ring
  // if there's room up there, otherwise just below it.
  clearRing() {
    const st = this.stageEl;
    const ring = this.anchor();
    if (!st || !ring) return;
    const h = st.offsetHeight;
    if (!h) return;
    const gap = 6;
    const above = ring.top - gap - 4;
    const below = innerHeight - ring.bottom - gap - 4;
    const maxScale = this.show.plan.magnitude >= 1.5 ? 0.6 : 0.85;
    let y;
    let scale;
    if (above >= h * 0.35 || above >= below) {
      scale = Math.min(maxScale, above / h);
      y = ring.top - gap;                     // bottom edge just over the ring
    } else {
      scale = Math.min(maxScale, below / h);
      y = ring.bottom + gap + h * scale;      // top edge just under the ring
    }
    scale = Math.max(0.2, scale);
    this.stageY = y;
    st.style.setProperty("--y", `${y.toFixed(0)}px`);
    st.style.setProperty("--lift", scale.toFixed(3));
    st.classList.add("lift");
    const size = parseFloat(st.style.getPropertyValue("--size")) || 0;
    this.layer.style.setProperty("--ny", `${(y - size * 0.55 * scale).toFixed(0)}px`);
  }

  // Expanding rings from the number (6 figures and up).
  shockwave(count) {
    if (this.show.reduced || !this.stageEl) return;
    for (let i = 0; i < count; i += 1) {
      const ring = document.createElement("i");
      ring.className = "dmg-wave";
      ring.style.animationDelay = `${i * 140}ms`;
      this.stageEl.appendChild(ring);
      setTimeout(() => ring.remove(), 1400 + i * 140);
    }
  }

  sparks(count, critical, add) {
    const box = this.layer.querySelector(".dmg-sparks");
    if (!box) return;
    const beyond = this.layer.classList.contains("dmg-beyond");
    const colors = beyond ? ["#ffcf42", "#ff8a1a", "#fff3c4", "#ffb347"]
      : critical ? ["#ff355e", "#ffcf42", "#44f4a2", "#48c8ff", "#c15dff"] : ["#ff3fa4", "#ffb86b", "#ffffff", "#ff7ac8"];
    const m = Number(this.stageEl?.style.getPropertyValue("--mag")) || this.show.plan.magnitude;
    let html = "";
    for (let i = 0; i < Math.min(count, 120); i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * (120 + m * 60);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist * 0.75;
      const sz = 3 + Math.random() * (5 + m);
      html += `<i style="--dx:${dx.toFixed(0)}px;--dy:${dy.toFixed(0)}px;--s:${sz.toFixed(1)}px;--c:${colors[i % colors.length]};--d:${(Math.random() * 120).toFixed(0)}ms;--r:${(Math.random() * 720 - 360).toFixed(0)}deg"></i>`;
    }
    if (add) {
      const burst = document.createElement("span");
      burst.className = "dmg-burst";
      burst.innerHTML = html;
      box.appendChild(burst);
      setTimeout(() => burst.remove(), 1300);
    } else box.innerHTML = html;
  }

  // ---- called every frame by the game ----
  // Returns what the ring should draw, or null when nothing is showing.
  frame(now = performance.now()) {
    const s = this.show;
    if (!s) return null;
    const { event, plan } = s;
    const t = now - s.start;

    // Multiplier slams that are due.
    let done = 0;
    while (done < plan.steps.length && t >= plan.steps[done].at) done += 1;
    while (s.slammed < done) { this.slam(plan.steps[s.slammed]); s.slammed += 1; }
    // AMPLIFIED: the slam, each multiplier counting up to its Amped value, then the number.
    const ap = plan.amp;
    if (ap) {
      if (!s.ampSlammed && t >= ap.at) { s.ampSlammed = true; this.ampSlam(ap); }
      for (const up of ap.ups) { const k = (t - up.at) / ap.upMs; if (k >= 0 && !up.shownDone) this.ampChip(up, Math.min(1, k)); }
      if (!s.ampFinal && t >= ap.numberAt) { s.ampFinal = true; this.ampLand(ap); }
    }
    const cp = plan.core;
    if (cp && !s.coreSlammed && t >= cp.at) { s.coreSlammed = true; this.coreSlam(cp); }

    // The number on screen: the dice total counts up (fast slot-machine roll),
    // then each slam rolls it quickly up to the new value.
    if (this.numberEl) {
      let value;
      // 15 and under just appear at their value: no counting.
      if (cp && t >= cp.at) {
        const k = Math.min(1, (t - cp.at) / plan.stepCountMs);
        value = cp.before <= STILL_MAX ? cp.final : countBetween(cp.before, cp.final, 1 - Math.pow(1 - k, 3));
      } else if (!done) {
        const k = Math.min(1, t / plan.countMs);
        value = plan.base <= STILL_MAX ? plan.base : countBetween(1, plan.base, 1 - Math.pow(1 - k, 3));
      } else if (ap && t >= ap.numberAt) {
        const k = Math.min(1, (t - ap.numberAt) / plan.stepCountMs);
        value = ap.final <= STILL_MAX ? ap.final : countBetween(ap.before, ap.final, 1 - Math.pow(1 - k, 3));
      } else {
        const step = plan.steps[done - 1];
        const prev = done > 1 ? plan.steps[done - 2].shown : plan.base;
        const k = Math.min(1, (t - step.at) / plan.stepCountMs);
        value = step.shown <= STILL_MAX ? step.shown : countBetween(prev, step.shown, 1 - Math.pow(1 - k, 3));
      }
      const text = fmtNumber(value);
      if (this.numberEl.dataset.text !== text) {
        writeNumber(this.numberEl, value, text);
        if (isInfinite(value) && !s.inverted) { s.inverted = true; this.invert(); }
        // The flames on a burning number span its width (padding and margins cancel out).
        if (value >= E_FROM) this.stageEl?.style.setProperty("--numw", `${this.numberEl.offsetWidth}px`);
        this.numberEl.dataset.text = text;
      }
    }

    // Armor breaks first, on the ring like the HP marks (Jason, 2026-11-28):
    // one piece at a time, a Shield shatters, a Shell cracks and crumbles.
    const armorDue = plan.armorMarks.filter((m) => t >= m.at).length;
    while ((s.armorBroken || 0) < armorDue) {
      s.armorBroken = (s.armorBroken || 0) + 1;
      this.stageEl?.classList.remove("thump", "pump");
      void this.stageEl?.offsetWidth;
      this.stageEl?.classList.add("thump");
    }
    let armorNow = null;
    const armorPops = [];
    if (event.armor?.before?.length) {
      const key = (p) => `${p.slot}:${p.index}`;
      const brokenNow = new Set(event.armor.broke.slice(0, armorDue).map(key));
      armorNow = event.armor.before.map((p) => ({ ...p, broken: p.broken || brokenNow.has(key(p)) }));
      event.armor.broke.forEach((b, i) => {
        const p = (t - plan.armorMarks[i].at) / 450;
        if (p < 0 || p > 1) return;
        const extra = b.shape === "stability";
        // The 6 Ball breaks where its HP icon was.
        if (b.shape === "six" && event.armor.six !== "extra") { const over = event.armor.six; armorPops.push({ unitId: event.targetId, type: over, look: "six", index: over === "S" ? event.before.stability : event.before.core, t: p }); return; }
        if (b.shape === "six") { armorPops.push({ unitId: event.targetId, type: "S", look: "six", extra: true, index: event.armor.before.findIndex((x) => key(x) === key(b)), t: p }); return; }
        armorPops.push({ unitId: event.targetId, type: extra ? "S" : b.shape, ...(extra ? { extra } : {}), index: event.armor.before.findIndex((x) => key(x) === key(b)), t: p });
      });
    }

    if (event.record && !s.recorded && t >= plan.lead) { s.recorded = true; this.recordStamp(); }

    // Just before armor or HP marks break, the number gets out of the ring's
    // way (Jason, 2026-11-28: it was covering the marks as they went away).
    const breakAt = plan.armorMarks.length ? plan.armorAt : plan.marksAt;
    if (!s.lifted && t >= breakAt - 260 && (plan.marks.length || plan.armorMarks.length)) { s.lifted = true; this.clearRing(); }

    // HP marks break one by one.
    const broken = t < plan.marksAt ? 0 : Math.min(plan.marks.length, Math.floor((t - plan.marksAt) / plan.interval) + 1);
    while (s.broken < broken) {
      const mark = plan.marks[s.broken];
      this.onMarkBreak(mark, s.broken);
      s.broken += 1;
      this.stageEl?.classList.remove("thump", "pump");
      void this.stageEl?.offsetWidth;
      this.stageEl?.classList.add("thump");
      if (s.broken === plan.marks.length && plan.down) this.stageEl?.classList.add("down");
    }
    const hp = { stability: event.before.stability, core: event.before.core };
    // (event.before is without the icon the 6 Ball took: it's there until the ball breaks)
    if (["S", "C"].includes(event.armor?.six) && !event.armor.broke.slice(0, armorDue).some((p) => p.shape === "six")) { if (event.armor.six === "S") hp.stability += 1; else hp.core += 1; }
    for (const mark of plan.marks.slice(0, broken)) {
      if (mark.type === "S") hp.stability -= 1;
      else hp.core -= 1;
    }
    const pops = plan.marks.map((mark, i) => {
      const at = plan.marksAt + i * plan.interval;
      const p = (t - at) / 450;
      return p >= 0 && p <= 1 ? { ...mark, unitId: event.targetId, t: p } : null;
    }).filter(Boolean);

    if (!s.exiting && t > plan.end - 380) { s.exiting = true; this.stageEl?.classList.add("exit"); this.back.querySelector(".dmg-flash")?.classList.add("out"); this.layer.classList.add("leaving"); }
    s.applying = t >= plan.ringAt;
    this.syncBack();
    if (t >= plan.end) {
      if (s.inverted) this.uninvert();
      this.clearLayers();
      this.shakeTarget?.classList.remove("dmg-shake");
      this.next();
      return this.show ? this.frame(now) : null;
    }
    return {
      targetId: event.targetId,
      turning: t >= plan.ringAt,
      hp,
      stillStanding: hp.stability + hp.core > 0,
      armor: armorNow,
      pops: [...armorPops, ...pops],
      calm: event.amount > 0 && event.amount <= CALM_MAX,
      lastPopAge: broken ? t - (plan.marksAt + (broken - 1) * plan.interval) : Infinity,
    };
  }
}

// The number itself on fire (Jason, 2026-12-08: "i was expecting the numbers to catch fire"): tall flames rising
// off the digits behind them, and smaller ones licking up over the front.
function numberFlames() {
  let html = "";
  const tongue = (cls, n, hMin, hMax) => {
    for (let i = 0; i < n; i += 1) {
      const left = (i + 0.5) / n * 100 + (Math.random() * 5 - 2.5);
      html += `<i class="${cls}" style="left:${left.toFixed(1)}%;--fh:${(hMin + Math.random() * (hMax - hMin)).toFixed(2)};--fw:${(6 + Math.random() * 6).toFixed(1)}%;--fd:${(260 + Math.random() * 320).toFixed(0)}ms;--fl:${(-Math.random() * 600).toFixed(0)}ms"></i>`;
    }
  };
  tongue("back", 22, 0.75, 1.5);
  tongue("front", 14, 0.35, 0.7);
  return html;
}
// Fire look: tongues of flame across the back, each its own width, height and flicker.
function flameTongues(n) {
  let html = "";
  for (let i = 0; i < n; i += 1) {
    const left = (i + 0.5) / n * 100 + (Math.random() * 6 - 3);
    const h = 45 + Math.random() * 45;
    html += `<i style="left:${left.toFixed(1)}%;--fh:${h.toFixed(0)}%;--fw:${(9 + Math.random() * 9).toFixed(1)}%;--fd:${(380 + Math.random() * 420).toFixed(0)}ms;--fl:${(-Math.random() * 800).toFixed(0)}ms"></i>`;
  }
  return html;
}

function escape(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
