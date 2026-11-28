// Green terminal history. New lines type out left to right with a blinking
// block cursor; the newest line sits at the top and older lines drop below.

const CHARS_PER_SECOND = 140;
const MAX_LINES = 300; // the card scrolls; older entries stay readable

export function clockText(seconds, tenths = false) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `t+${String(m).padStart(2, "0")}:${tenths ? rest.toFixed(1).padStart(4, "0") : String(Math.floor(rest)).padStart(2, "0")}`;
}

export class HistoryCard {
  constructor(container) {
    this.container = container;
    this.queue = [];
    this.typing = null;
  }

  push(entry) {
    const lines = [{ text: entry.text, kind: entry.kind, t: entry.t, main: true }, ...entry.detail.map((d) => ({ text: d, kind: entry.kind, sub: true }))];
    // Within one entry the main line comes first; entries stack newest-first.
    this.queue.push(lines);
  }

  clear() {
    this.container.innerHTML = "";
    this.queue = [];
    this.typing = null;
  }

  tick(dt) {
    if (!this.typing && this.queue.length) {
      const lines = this.queue.shift();
      const block = document.createElement("div");
      block.className = "hl-block";
      const nodes = lines.map((line) => {
        const node = document.createElement("div");
        node.className = `hl ${line.kind}${line.sub ? " sub" : ""}`;
        if (line.main) {
          const t = document.createElement("span");
          t.className = "t";
          t.textContent = clockText(line.t);
          node.append(t);
        }
        // Split the line so only the words CRITICAL HIT (rainbow) or
        // CRITICAL FAIL (red/black) get the effect; the rest stays normal.
        const segments = line.text.split(/(CRITICAL HIT|CRITICAL FAIL)/i).filter(Boolean).map((part) => {
          const span = document.createElement("span");
          if (/^CRITICAL HIT$/i.test(part)) span.className = "crit-rainbow";
          else if (/^CRITICAL FAIL$/i.test(part)) span.className = "crit-fail-flow";
          node.append(span);
          return { span, text: part };
        });
        block.append(node);
        return { node, segments, full: line.text };
      });
      for (const n of nodes) n.node.style.display = "none";
      this.container.prepend(block);
      if (this.container.scrollTop < 40) this.container.scrollTop = 0; // stay at the newest line unless reading back
      while (this.container.children.length > MAX_LINES) this.container.lastElementChild.remove();
      this.typing = { nodes, index: 0, chars: 0 };
      // Catch up quickly when many events arrive at once.
      this.speed = CHARS_PER_SECOND * (1 + this.queue.length);
    }
    if (!this.typing) return;
    const t = this.typing;
    let budget = dt * this.speed;
    while (budget > 0 && t.index < t.nodes.length) {
      const cur = t.nodes[t.index];
      cur.node.style.display = "";
      cur.node.classList.add("typing");
      const take = Math.min(cur.full.length - t.chars, Math.max(1, Math.floor(budget)));
      t.chars += take;
      budget -= take;
      // Reveal the typed characters across the line's segments in order.
      let left = t.chars;
      for (const seg of cur.segments) {
        seg.span.textContent = seg.text.slice(0, Math.max(0, left));
        left -= seg.text.length;
      }
      if (t.chars >= cur.full.length) {
        cur.node.classList.remove("typing");
        t.index += 1;
        t.chars = 0;
      }
    }
    if (t.index >= t.nodes.length) this.typing = null;
  }
}

// Background readout of real engine values, retyped as they change.
export class Telemetry {
  constructor(node) {
    this.node = node;
    this.target = "";
    this.shown = "";
    this.timer = 0;
  }

  update(text) { this.target = text; }

  tick(dt) {
    this.timer += dt;
    if (this.timer < 0.03) return;
    this.timer = 0;
    if (this.shown === this.target) return;
    // Retype from the first changed character.
    let i = 0;
    while (i < this.shown.length && i < this.target.length && this.shown[i] === this.target[i]) i += 1;
    this.shown = this.shown.length > i ? this.shown.slice(0, Math.max(i, this.shown.length - 6)) : this.target.slice(0, i + 4);
    this.node.textContent = `${this.shown}▮`;
  }
}

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));
}
