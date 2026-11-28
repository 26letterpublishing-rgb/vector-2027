// Damage show: after damage is rolled, every screen in the room stops for a
// moment to show it. The number slams onto the screen (bigger damage, bigger
// number), the Decision ring spins to the character who was hit, lifts and
// grows, and the HP marks shatter one by one. The game clock waits until it
// is over.
//
// Damage spans from single digits early on to hundreds of thousands late in
// the game, so size and fury scale with the number's order of magnitude
// (log10), and the font is also capped so the number always fits the screen.

const fmtNumber = (n) => Math.round(n).toLocaleString("en-US");

// Pure timing plan for one damage event (exported for tests).
export function damagePlan({ amount, before, after, critical = false }, { reduced = false } = {}) {
  const magnitude = Math.log10(Math.max(1, amount));         // 0 .. ~6
  const marks = [];
  for (let i = before.stability - 1; i >= after.stability; i -= 1) marks.push({ type: "S", index: i });
  for (let i = before.core - 1; i >= after.core; i -= 1) marks.push({ type: "C", index: i });
  const speed = reduced ? 0.6 : 1;
  const ringAt = 380 * speed;                                // ring starts turning to the target
  const marksAt = 1050 * speed;                              // first mark breaks (ring has arrived and lifted)
  const interval = marks.length ? Math.max(70, Math.min(190, 1000 / marks.length)) * speed : 0;
  const marksEnd = marksAt + marks.length * interval;
  const down = after.stability + after.core === 0 && before.stability + before.core > 0;
  const hold = (700 + Math.min(900, magnitude * 150) + (critical ? 250 : 0) + (down ? 600 : 0)) * speed;
  const end = Math.max(2000 * speed, marksEnd + hold);
  return { magnitude, marks, ringAt, marksAt, interval, marksEnd, down, end, countMs: Math.min(900, 350 + magnitude * 110) * speed };
}

// Font size in px: grows with the order of magnitude, capped to fit the width.
export function damageFontSize(amount, viewportWidth) {
  const magnitude = Math.log10(Math.max(1, amount));
  const wanted = 46 + 34 * magnitude;                         // 5 -> ~70px, 500 -> ~138px, 500,000 -> ~240px
  const chars = fmtNumber(amount).length;
  const fits = (viewportWidth * 0.9) / (chars * 0.66);
  return Math.max(28, Math.min(wanted, fits));
}

export class DamageShow {
  constructor({ getName, anchor, shakeTarget, onMarkBreak, onStart }) {
    this.getName = getName;            // unitId -> display name
    this.anchor = anchor;              // () => DOMRect to centre the number over (the ring)
    this.shakeTarget = shakeTarget;    // element to shake
    this.onMarkBreak = onMarkBreak || (() => {});
    this.onStart = onStart || (() => null); // (plan, event) -> { stop() } soundtrack handle
    this.queue = [];
    this.show = null;
    this.after = [];                   // callbacks to run once the stage is clear
    this.layer = document.createElement("div");
    this.layer.className = "dmg-layer";
    this.layer.setAttribute("aria-live", "assertive");
    document.body.appendChild(this.layer);
  }

  get active() { return Boolean(this.show) || this.queue.length > 0; }

  play(event) {
    this.queue.push(event);
    if (!this.show) this.next();
  }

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
    this.show = { event, plan, start: performance.now(), broken: 0, reduced, exiting: false };
    this.show.audio = this.onStart(plan, event);
    this.stage();
  }

  // Stop everything at once (combat reset).
  cancel() {
    this.show?.audio?.stop?.();
    this.queue = [];
    this.after = [];
    this.show = null;
    this.layer.classList.remove("on");
    this.layer.innerHTML = "";
    this.shakeTarget?.classList.remove("dmg-shake");
  }

  // ---- the overlay: flash, number, label, sparks ----
  stage() {
    const { event, plan, reduced } = this.show;
    const m = plan.magnitude;
    const tier = event.amount <= 0 ? "zero" : m >= 5 ? "mythic" : m >= 3 ? "huge" : m >= 2 ? "big" : "small";
    const size = damageFontSize(event.amount, innerWidth);
    // The stage's bottom edge sits just over the ring's top, so the ring (which
    // grows during the show) stays visible underneath. Never off the top.
    const rect = this.anchor();
    const stageHeight = size * 1.05 + 52;
    const y = Math.max(stageHeight + 8, rect ? rect.top - 4 : innerHeight * 0.35);
    const label = event.amount <= 0 ? "no damage" : event.critical ? `<span class="crit-rainbow">Critical hit</span>` : "damage";
    this.layer.innerHTML = `
      <div class="dmg-flash ${event.critical ? "crit" : ""}"></div>
      <div class="dmg-stage tier-${tier} ${event.critical ? "crit" : ""}" style="--size:${size.toFixed(0)}px;--y:${y.toFixed(0)}px;--mag:${m.toFixed(2)}">
        <div class="dmg-kicker">${label} <span class="dmg-target">→ ${escape(this.getName(event.targetId))}</span></div>
        <div class="dmg-num" data-text="0">0</div>
        <div class="dmg-sparks"></div>
      </div>`;
    this.layer.classList.add("on");
    this.numberEl = this.layer.querySelector(".dmg-num");
    this.stageEl = this.layer.querySelector(".dmg-stage");
    if (event.amount > 0) this.sparks(reduced ? 8 : Math.round(14 + m * 11), event.critical);
    if (!reduced && this.shakeTarget) {
      this.shakeTarget.style.setProperty("--shake", `${(3 + m * 2.6).toFixed(1)}px`);
      this.shakeTarget.classList.remove("dmg-shake");
      void this.shakeTarget.offsetWidth;
      this.shakeTarget.classList.add("dmg-shake");
    }
  }

  sparks(count, critical) {
    const box = this.layer.querySelector(".dmg-sparks");
    const colors = critical ? ["#ff355e", "#ffcf42", "#44f4a2", "#48c8ff", "#c15dff"] : ["#ff3fa4", "#ffb86b", "#ffffff", "#ff7ac8"];
    let html = "";
    for (let i = 0; i < Math.min(count, 90); i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * (120 + this.show.plan.magnitude * 50);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist * 0.75;
      const sz = 3 + Math.random() * (5 + this.show.plan.magnitude);
      html += `<i style="--dx:${dx.toFixed(0)}px;--dy:${dy.toFixed(0)}px;--s:${sz.toFixed(1)}px;--c:${colors[i % colors.length]};--d:${(Math.random() * 120).toFixed(0)}ms;--r:${(Math.random() * 720 - 360).toFixed(0)}deg"></i>`;
    }
    box.innerHTML = html;
  }

  // ---- called every frame by the game ----
  // Returns what the ring should draw, or null when nothing is showing.
  frame(now = performance.now()) {
    const s = this.show;
    if (!s) return null;
    const { event, plan } = s;
    const t = now - s.start;

    // Count up quickly to the final number (fast slot-machine roll).
    if (this.numberEl) {
      const k = Math.min(1, t / plan.countMs);
      const eased = 1 - Math.pow(1 - k, 3);
      const text = fmtNumber(event.amount * eased);
      if (this.numberEl.textContent !== text) { this.numberEl.textContent = text; this.numberEl.dataset.text = text; }
    }

    // Big numbers make room for the ring just before the marks break.
    if (!s.lifted && t >= plan.marksAt - 220 && plan.magnitude >= 1.5) { s.lifted = true; this.stageEl?.classList.add("lift"); }

    // HP marks break one by one.
    const broken = t < plan.marksAt ? 0 : Math.min(plan.marks.length, Math.floor((t - plan.marksAt) / plan.interval) + 1);
    while (s.broken < broken) {
      const mark = plan.marks[s.broken];
      this.onMarkBreak(mark, s.broken);
      s.broken += 1;
      this.stageEl?.classList.remove("thump");
      void this.stageEl?.offsetWidth;
      this.stageEl?.classList.add("thump");
      if (s.broken === plan.marks.length && plan.down) this.stageEl?.classList.add("down");
    }
    const hp = { stability: event.before.stability, core: event.before.core };
    for (const mark of plan.marks.slice(0, broken)) {
      if (mark.type === "S") hp.stability -= 1;
      else hp.core -= 1;
    }
    const pops = plan.marks.map((mark, i) => {
      const at = plan.marksAt + i * plan.interval;
      const p = (t - at) / 450;
      return p >= 0 && p <= 1 ? { ...mark, unitId: event.targetId, t: p } : null;
    }).filter(Boolean);

    if (!s.exiting && t > plan.end - 380) { s.exiting = true; this.stageEl?.classList.add("exit"); this.layer.querySelector(".dmg-flash")?.classList.add("out"); }
    if (t >= plan.end) {
      this.layer.classList.remove("on");
      this.layer.innerHTML = "";
      this.shakeTarget?.classList.remove("dmg-shake");
      this.next();
      return this.show ? this.frame(now) : null;
    }
    return {
      targetId: event.targetId,
      turning: t >= plan.ringAt,
      hp,
      stillStanding: hp.stability + hp.core > 0,
      pops,
      lastPopAge: broken ? t - (plan.marksAt + (broken - 1) * plan.interval) : Infinity,
    };
  }
}

function escape(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
