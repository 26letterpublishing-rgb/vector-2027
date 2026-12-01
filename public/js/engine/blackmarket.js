// The Black Market (Jason, 2026-12-01). Pure rules, no DOM.
// - Yomi: the secret currency. Only the GM gives it; worth about 250 Karma
//   for pricing, but never exchangeable with Karma.
// - Unlock: the party needs (number of PCs × 25) points; each PC is worth
//   their Computers × the Milestones completed, counted fresh every time.
//   Once reached, it stays open for everyone.
// - An order: the Yomi is paid, the GM picks a drop time and place, the
//   player hears about it 1d20 play-clock minutes later (like Cart Mart),
//   and the item is theirs once the GM marks it received.
import { skillLevel } from "./rules.js";

export const BM_RULES = { pointsPerPc: 25, unlockSkill: "Computers", yomiInKarma: 250, tellDie: 20, exploreYomi: 99, exploreTellMs: 5000 };

// For sale. Ghost Eyes are a placeholder for now (Jason: "no game mechanics yet").
export const BM_ITEMS = [
  { id: "ghost-eye", name: "Ghost Eye", price: 25, art: "eye", text: "An eye that sees what isn't there." },
];
export const bmItem = (id) => BM_ITEMS.find((i) => i.id === id) || null;

// The unlock pool: { points, target, perPc: [{ name, points }] }.
export function bmPool(characters, milestones) {
  const list = Object.values(characters || {}).filter(Boolean);
  const m = Math.max(0, Math.floor(Number(milestones) || 0));
  const perPc = list.map((c) => ({ name: c.name || "PC", computers: skillLevel(c, BM_RULES.unlockSkill), points: skillLevel(c, BM_RULES.unlockSkill) * m }));
  return { points: perPc.reduce((s, p) => s + p.points, 0), target: list.length * BM_RULES.pointsPerPc, perPc, milestones: m };
}
export const bmReached = (pool) => pool.target > 0 && pool.points >= pool.target;

// Give Yomi (the GM). The count shows from the first one on.
export function giveYomi(c, n) {
  c.yomi = Math.max(0, Math.floor(c.yomi || 0)) + Math.max(0, Math.floor(n));
  c.yomiUnlocked = true;
  return c.yomi;
}

const newId = () => `bm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

// The player orders one item. Pays the Yomi at once.
export function placeBmOrder(c, itemId, nowMs = Date.now()) {
  const item = bmItem(itemId);
  if (!item) return { ok: false, error: "That isn't for sale." };
  if ((c.yomi || 0) < item.price) return { ok: false, error: `Not enough Yomi: it costs ${item.price}.` };
  c.yomi -= item.price;
  const order = { id: newId(), itemId: item.id, name: item.name, price: item.price, placedAt: nowMs, status: "placed" };
  (c.bmOrders ||= []).push(order);
  return { ok: true, order };
}
export const bmOrder = (c, id) => (c?.bmOrders || []).find((o) => o.id === id) || null;

// The GM sets the drop: a time and a place (their words), and in how many
// play-clock minutes the player hears about it (1d20).
export function scheduleDrop(order, { time, place, minutes }, nowMs) {
  if (!order || order.status !== "placed") return { ok: false, error: "That order isn't waiting for a drop." };
  const t = String(time || "").trim().slice(0, 60), p = String(place || "").trim().slice(0, 120);
  const min = Math.floor(Number(minutes));
  if (!t || !p) return { ok: false, error: "Enter a time and a place." };
  if (!(min >= 1 && min <= BM_RULES.tellDie)) return { ok: false, error: `Minutes: 1 to ${BM_RULES.tellDie} (roll a d${BM_RULES.tellDie}).` };
  Object.assign(order, { status: "scheduled", drop: { time: t, place: p }, minutes: min, tellAt: nowMs + min * 60000 });
  return { ok: true };
}
export const rollTellMinutes = (rng = Math.random) => 1 + Math.floor(rng() * BM_RULES.tellDie);

// Orders whose drop message is due now: they move to "told".
export function dueDrops(c, nowMs) {
  const due = (c?.bmOrders || []).filter((o) => o.status === "scheduled" && nowMs != null && o.tellAt <= nowMs);
  for (const o of due) o.status = "told";
  return due;
}

// The GM marks it received: the item goes into the inventory.
export function receiveBmOrder(c, order) {
  if (!order || order.status !== "told") return { ok: false, error: "That drop hasn't been told yet." };
  order.status = "received";
  (c.items ||= []).push({ kind: "Item", name: order.name, amount: 1, blackMarket: order.itemId });
  c.bmOrders = c.bmOrders.filter((o) => o.status !== "received");
  return { ok: true };
}

// Lookalike letters for the terminal (Jason: "most letters substitute with
// odd characters but you can still read them").
const SUB = { A: "Λ", B: "ß", C: "С", D: "Ð", E: "Σ", F: "Ƒ", H: "Η", I: "Ι", K: "Ҝ", L: "Ŀ", M: "М", N: "Ν", O: "Θ", P: "Ρ", R: "Я", S: "Ѕ", T: "Γ", U: "Ц", W: "Ш", X: "Χ", Y: "У", Z: "Ζ" };
export const glyph = (s) => [...String(s).toUpperCase()].map((c) => SUB[c] || c).join("");
