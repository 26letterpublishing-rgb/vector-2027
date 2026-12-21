// Where a character really is on screen. A token's sheet has 4 or 6 pictures side by side with one showing, and
// getBoundingClientRect counts the hidden ones too: its middle is about 1.5 pictures to the right of the character (Jason,
// 2026-12-21: "close to matching the location of the character but its still off slightly"). Effects aimed at a token use this.
//   tokenBox(el) → { left, top, width, height, right, bottom, x, y (the middle), turn (degrees, the way it faces) }
// Anything that isn't a map token (a preview's own element) gives its ordinary box.
export function tokenBox(el) {
  const art = [...(el.querySelectorAll?.("svg") || [])].find((s) => s.querySelector("image")), m = art?.parentNode.getScreenCTM?.();
  if (!m) { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom, x: r.left + r.width / 2, y: r.top + r.height / 2, turn: 0 }; }
  return boxFrom(m, ["x", "y", "width", "height"].map((k) => Number(art.getAttribute(k)) || 0));
}
// The picture [x, y, w, h] drawn through matrix m, as an upright box around its middle.
export function boxFrom(m, [ax, ay, w, h]) {
  const cx = ax + w / 2, cy = ay + h / 2, k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
  const x = m.a * cx + m.c * cy + m.e, y = m.b * cx + m.d * cy + m.f, W = w * k, H = h * k;
  return { left: x - W / 2, top: y - H / 2, width: W, height: H, right: x + W / 2, bottom: y + H / 2, x, y, turn: (Math.atan2(m.b, m.a) * 180) / Math.PI };
}
// The part of a token an effect may turn or squash: a transform on the token itself would wipe out its place on the map.
export const tokenBody = (el) => el.querySelector?.(".token-body") || el;
