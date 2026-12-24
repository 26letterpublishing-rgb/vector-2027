// "Can be purchased next Milestone" (Jason, 2026-12-24): a small yellow note beside the finger when a player taps a die they
// can't grow yet because of the D8/D10 or D12 limit, gone again after 2 seconds. It lives on the page, not in the sheet, so a redraw can't wipe it.
const SHOW_MS = 2000, GAP = 12, EDGE = 8;
let drop = null;
export function limitNote(button, event) {
  drop?.();
  const box = button.getBoundingClientRect(), byKey = !event?.clientX && !event?.clientY; // (Enter on the die: no finger to go by)
  const x = byKey ? box.left + box.width / 2 : event.clientX, y = Math.min(byKey ? box.top : event.clientY - GAP, box.top - 3); // (over the die, not on it)
  const el = document.createElement("div");
  el.className = "limit-note"; el.setAttribute("role", "status"); el.textContent = "Can be purchased next Milestone";
  document.body.append(el);
  const w = el.offsetWidth, h = el.offsetHeight, above = y - h;
  el.style.left = `${Math.max(EDGE, Math.min(innerWidth - w - EDGE, x - w / 2))}px`;
  el.style.top = `${above >= EDGE ? above : box.bottom + GAP}px`;
  const gone = () => { clearTimeout(timer); removeEventListener("pointerdown", gone, true); removeEventListener("scroll", gone, true); if (drop === gone) drop = null; el.classList.add("out"); setTimeout(() => el.remove(), 260); };
  const timer = setTimeout(gone, SHOW_MS);
  addEventListener("pointerdown", gone, true); addEventListener("scroll", gone, true); // the next tap or a scroll clears it
  drop = gone;
}
