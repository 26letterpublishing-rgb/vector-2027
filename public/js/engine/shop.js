// Cart Mart: the everyday shop (Jason, 2026-11-28). It drone-delivers any
// non-black-market item; black-market goods get their own shop later.
// Prices are in Karma for now (a real currency may replace it later: each
// item carries its own `currency`). Delivery counts down on the play clock.
//
// The GM's computer runs every purchase (players can't fake one): it checks
// the price, takes the Karma and books the order. Orders wait on the
// character as { id, lines: [{ id, name, qty }], placedAt, arriveAt } (play
// clock ms) until the GM's computer delivers them into `items`.

export const CATALOG = [
  {
    id: "red-hat", name: "Red Hat", category: "Apparel", price: 2, currency: "Karma", deliverySeconds: 45,
    blurb: "A bright red cap. Bold, breezy, unmistakably you!", art: "red-hat", blackMarket: false,
  },
];

export const CART_MAX_LINES = 20;
export const CART_MAX_QTY = 99;

export const catalogItem = (id) => CATALOG.find((i) => i.id === id && !i.blackMarket) || null;

// Clean a cart from a player: [{ id, qty }] of real Cart Mart items.
export function cleanCart(cart) {
  const out = new Map();
  for (const line of Array.isArray(cart) ? cart.slice(0, CART_MAX_LINES) : []) {
    const item = catalogItem(line?.id);
    const qty = Math.floor(Number(line?.qty));
    if (!item || !(qty > 0)) continue;
    out.set(item.id, Math.min(CART_MAX_QTY, (out.get(item.id) || 0) + qty));
  }
  return [...out].map(([id, qty]) => ({ id, qty }));
}

export function cartTotal(cart) {
  return cleanCart(cart).reduce((sum, l) => sum + catalogItem(l.id).price * l.qty, 0);
}

// One delivery per checkout: it arrives when the slowest item would.
export function cartDeliveryMs(cart) {
  return Math.max(0, ...cleanCart(cart).map((l) => catalogItem(l.id).deliverySeconds * 1000));
}

// Place an order (mutates the character). Returns { ok, order } or { ok: false, error }.
export function placeOrder(character, cart, nowMs, makeId = () => `ord-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`) {
  const lines = cleanCart(cart);
  if (!lines.length) return { ok: false, error: "Your cart is empty." };
  const total = cartTotal(lines);
  const karma = character.karma || 0;
  if (karma < total) return { ok: false, error: `That costs ${total} Karma; you have ${karma}.` };
  character.karma = karma - total;
  const order = {
    id: makeId(),
    lines: lines.map((l) => ({ id: l.id, name: catalogItem(l.id).name, qty: l.qty })),
    total, placedAt: nowMs, arriveAt: nowMs + cartDeliveryMs(lines),
  };
  (character.orders ||= []).push(order);
  return { ok: true, order };
}

// Deliver every order that has arrived by `nowMs` (mutates the character).
// Returns the delivered orders (oldest first).
export function deliverDue(character, nowMs) {
  const due = (character.orders || []).filter((o) => o.arriveAt <= nowMs).sort((a, b) => a.arriveAt - b.arriveAt);
  if (!due.length) return [];
  character.orders = character.orders.filter((o) => !due.includes(o));
  if (!character.orders.length) delete character.orders;
  for (const order of due) {
    for (const line of order.lines) {
      const items = (character.items ||= []);
      const have = items.find((i) => i.catalogId === line.id);
      if (have) have.amount = (have.amount || 1) + line.qty;
      else items.push({ kind: "Item", catalogId: line.id, name: line.name, amount: line.qty });
    }
  }
  return due;
}
