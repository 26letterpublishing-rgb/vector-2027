// Cart Mart: the phone "app" (Jason, 2026-11-28). Opens full screen as if
// the player switched apps: a splash, the store, a cart, orders with live
// drone countdowns. Arrivals get a cartoon drone dropping off the package,
// with all the corporate happiness we could fit.
//
// openCartMart(adapter) where adapter = {
//   character()   the shopper (karma, orders)
//   clockMs()     the play clock now (ms) or null
//   clockRunning() whether it is running (deliveries wait while paused)
//   checkout(cart)  send [{ id, qty }]; answer with cartMartOrderPlaced / cartMartError
// }
import { CATALOG, catalogItem, cartTotal, cartPackages, deliveryLabel, colorHex } from "../engine/shop.js";
import { formatCountdown } from "../engine/playclock.js";
import { escapeHtml } from "./history.js";
import { sound } from "./sound.js";
import { itemArt } from "./itemart.js";
import { SLOT_NAMES } from "../engine/armor.js";

let app = null; // { layer, adapter, cart: Map(id -> qty), view, category, query, timer, placing }

// ------------------------------------------------------------------ art ---
export function cartMartLogoSVG(size = 120) {
  // A grinning shopping cart zooming along: speed streaks behind it and a
  // twinkle above (Jason, 2026-11-28: no Amazon-style smile swoosh).
  return `<svg class="cm-logo-svg" width="${size}" height="${size * 0.62}" viewBox="0 0 200 124" aria-hidden="true">
    <defs><linearGradient id="cmCart" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb199"/><stop offset="1" stop-color="#ff6f59"/></linearGradient></defs>
    <g class="cm-streaks" stroke="#5ee0c8" stroke-width="6" stroke-linecap="round"><path d="M4 42h26"/><path d="M12 58h20"/><path d="M2 74h30"/></g>
    <path class="cm-cart-line" d="M40 18h18l14 56h80l14-42H70" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M72 32h94l-12 36H82z" fill="url(#cmCart)"/>
    <circle cx="105" cy="47" r="5" fill="#0f2f36"/><circle cx="133" cy="47" r="5" fill="#0f2f36"/>
    <path d="M107 56q12 10 24 0" fill="none" stroke="#0f2f36" stroke-width="4.5" stroke-linecap="round"/>
    <circle class="cm-wheel" cx="86" cy="90" r="9" fill="#fff"/><circle class="cm-wheel" cx="140" cy="90" r="9" fill="#fff"/>
    <path class="cm-twinkle" d="M182 6l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#ffe08a"/>
  </svg>`;
}

export function cartMartWordmark() {
  return `<span class="cm-word">cart<b>mart</b></span>`;
}

// Item pictures (painted in the chosen colour) live in itemart.js.
const artOf = (item, color) => itemArt(item, color);
export const cartMartArt = artOf;

// A product's made-up (relentlessly positive) review count.
const reviews = (id) => 1000 + ([...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % 90000);

// ------------------------------------------------------------ the app ---
export function openCartMart(adapter) {
  closeCartMart();
  const layer = document.createElement("div");
  layer.className = "cm-app";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", "Cart Mart");
  document.body.append(layer);
  app = { layer, adapter, cart: new Map(), picks: new Map(), view: "splash", category: "All", query: "", placing: false, lastOrders: [] };
  render();
  const reduced = document.body.classList.contains("reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  setTimeout(() => { if (app?.layer === layer) { app.view = "store"; render(); } }, reduced ? 350 : 1500);
  app.timer = setInterval(tick, 500);
  layer.addEventListener("click", onClick);
  layer.addEventListener("input", onInput);
}

export function closeCartMart() {
  if (!app) return;
  clearInterval(app.timer);
  const layer = app.layer;
  layer.classList.add("closing");
  setTimeout(() => layer.remove(), 260);
  app = null;
}

export const cartMartOpen = () => Boolean(app);

// The GM's computer booked the order.
// orders: the packages of one checkout (an array), or a single order.
export function cartMartOrderPlaced(orders) {
  if (!app) return;
  app.placing = false;
  app.cart.clear();
  app.lastOrders = (Array.isArray(orders) ? orders : [orders]).filter(Boolean);
  app.view = "placed";
  render();
}

export function cartMartError(text) {
  if (!app) return;
  app.placing = false;
  app.error = text;
  render();
}

export function cartMartRefresh() { if (app && app.view !== "splash") render(); }

// The cart: "id|colour" → quantity. picks: the colour chosen on each card.
function cartCount() { return [...app.cart.values()].reduce((a, b) => a + b, 0); }
function cartLines() { return [...app.cart].map(([key, qty]) => { const [id, color] = key.split("|"); return { id, color, qty, key }; }); }
const pickOf = (item) => app.picks.get(item.id) || item.colors?.[0] || "";

// An item's armor as icons: □10 △20 (or "Style only" for hats).
export function armorChipsHTML(points, { broken = false } = {}) {
  if (!points?.length) return `<span class="cm-pt none">Style only · no armor</span>`;
  return points.map((p) => `<span class="cm-pt ${p.shape}${broken && p.broken ? " broken" : ""}" title="${p.shape === "shell" ? "Shell" : "Shield"} ${p.threshold}">${p.shape === "shell" ? "□" : "△"}${p.threshold}</span>`).join("");
}

function header() {
  const c = app.adapter.character() || {};
  return `<header class="cm-head">
    <button type="button" class="cm-back" data-cm="close" aria-label="Back to Vector">‹</button>
    <div class="cm-brand">${cartMartLogoSVG(46)}${cartMartWordmark()}</div>
    <button type="button" class="cm-cart-btn" data-cm="view" data-v="cart" aria-label="Cart, ${cartCount()} items">🛒<span class="cm-badge ${cartCount() ? "" : "empty"}">${cartCount()}</span></button>
  </header>
  <div class="cm-search"><input type="search" placeholder="Search Cart Mart" value="${escapeHtml(app.query)}" data-cm-search aria-label="Search Cart Mart"></div>
  <div class="cm-deliver">📍 Deliver to <b>${escapeHtml(c.name || "you")}</b> · wherever you are! <span class="cm-karma">✦ ${c.karma || 0} Karma</span></div>`;
}

function nav() {
  const tab = (v, icon, label) => `<button type="button" class="${app.view === v ? "on" : ""}" data-cm="view" data-v="${v}"><span>${icon}</span>${label}</button>`;
  const orders = (app.adapter.character()?.orders || []).length;
  return `<nav class="cm-nav">${tab("store", "🏠", "Home")}${tab("orders", '<span class="cm-heli">🚁</span>', `Orders${orders ? ` (${orders})` : ""}`)}${tab("cart", "🛒", `Cart${cartCount() ? ` (${cartCount()})` : ""}`)}</nav>`;
}

// Categories grow with the catalog (Jason, 2026-11-28): every item's
// category (Armor, Apparel, …) and every body slot in use (Head, Chest, …)
// becomes a category; an icon is looked up, with a cheerful default.
const CATEGORY_ICONS = { Armor: "🛡️", Apparel: "👕", Weapons: "🔫", Ammo: "📦", Electronics: "📱", Food: "🍔", Tools: "🔧", Medical: "🩹", Home: "🛋️", Toys: "🧸" };
const SLOT_ICONS = { head: "⛑️", chest: "🦺", arms: "💪", legs: "🦵" };
function categories() {
  const shop = CATALOG.filter((i) => !i.blackMarket);
  const byType = [...new Set(shop.map((i) => i.category))].map((name) => ({ key: `cat:${name}`, name, icon: CATEGORY_ICONS[name] || "🛍️", items: shop.filter((i) => i.category === name) }));
  const bySlot = ["head", "chest", "arms", "legs"].filter((s) => shop.some((i) => i.slot === s))
    .map((s) => ({ key: `slot:${s}`, name: SLOT_NAMES[s], icon: SLOT_ICONS[s], items: shop.filter((i) => i.slot === s) }));
  return { all: { key: "All", name: "Everything", icon: "✨", items: shop }, byType, bySlot };
}
const inCategory = (item, key) => key === "All" || (key.startsWith("cat:") ? item.category === key.slice(4) : item.slot === key.slice(5));

function categoryTiles() {
  const { all, byType, bySlot } = categories();
  const tile = (c) => {
    // "Everything" shows a different item from the other tiles.
    const sample = c.key === "All" ? c.items[Math.floor(c.items.length / 2)] : c.items[0];
    return `<button type="button" class="cm-tile ${app.category === c.key ? "on" : ""}" data-cm="cat" data-v="${escapeHtml(c.key)}">
      <span class="cm-tile-art">${sample ? artOf(sample, pickOf(sample)) : ""}</span><span class="cm-tile-icon">${c.icon}</span>
      <b>${escapeHtml(c.name)}</b><small>${c.items.length} item${c.items.length === 1 ? "" : "s"}</small></button>`;
  };
  return `<section class="cm-cats"><h2 class="cm-cats-title">Shop by category</h2>
    <div class="cm-tiles">${[all, ...byType].map(tile).join("")}</div>
    <h3 class="cm-cats-sub">By body part</h3>
    <div class="cm-tiles small">${bySlot.map(tile).join("")}</div></section>`;
}

function storeHTML() {
  const { all, byType, bySlot } = categories();
  const cats = [all, ...byType, ...bySlot];
  const current = cats.find((c) => c.key === app.category) || all;
  const q = app.query.trim().toLowerCase();
  const items = CATALOG.filter((i) => !i.blackMarket && inCategory(i, current.key) && (!q || `${i.name} ${i.category} ${SLOT_NAMES[i.slot] || ""} ${i.blurb}`.toLowerCase().includes(q)));
  const cards = items.map((i) => {
    const pick = pickOf(i);
    const inCart = app.cart.get(`${i.id}|${pick}`) || 0;
    return `<article class="cm-card">
      <div class="cm-card-art">${artOf(i, pick)}<span class="cm-prime">⚡ DronePrime</span></div>
      <h3>${escapeHtml(i.name)}</h3>
      <div class="cm-slot">${i.tag ? escapeHtml(i.tag) : escapeHtml(SLOT_NAMES[i.slot] || "")} <span class="cm-pts">${armorChipsHTML(i.armor)}</span></div>
      <div class="cm-stars">★★★★★ <small>${reviews(i.id).toLocaleString()}</small></div>
      <div class="cm-price">${i.price} <small>${escapeHtml(i.currency)}</small></div>
      <div class="cm-eta">Arrives in <b>${deliveryLabel(i.deliverySeconds)}</b> by drone</div>
      <p class="cm-blurb">${escapeHtml(i.blurb)}</p>
      ${i.colors?.length > 1 ? `<div class="cm-colors" role="radiogroup" aria-label="${escapeHtml(i.name)} colour">${i.colors.map((col) => `<button type="button" class="cm-swatch ${col === pick ? "on" : ""}" style="--sw:${colorHex(col)}" data-cm="color" data-id="${i.id}" data-v="${escapeHtml(col)}" title="${escapeHtml(col)}" aria-label="${escapeHtml(col)}"></button>`).join("")}<span class="cm-color-name">${escapeHtml(pick)}</span></div>` : `<div class="cm-colors"><span class="cm-color-name">${escapeHtml(pick)}</span></div>`}
      <button type="button" class="cm-add" data-cm="add" data-id="${i.id}">${inCart ? `Add another (${inCart} in cart)` : "Add to Cart"}</button>
    </article>`;
  }).join("");
  const browsing = current.key === "All" && !q;
  return `${browsing ? `<section class="cm-hero"><b>Happy Everything Days!</b><span>Drone delivery so fast, it's basically a hug. 🤗</span></section>${categoryTiles()}` : ""}
    <div class="cm-chips">${cats.map((c) => `<button type="button" class="${current.key === c.key ? "on" : ""}" data-cm="cat" data-v="${escapeHtml(c.key)}">${c.icon} ${escapeHtml(c.name)}</button>`).join("")}</div>
    <h2 class="cm-title cm-list-title">${q ? `Results for “${escapeHtml(app.query.trim())}”` : current.key === "All" ? "All items" : `${current.icon} ${escapeHtml(current.name)}`} <small>${items.length} item${items.length === 1 ? "" : "s"}</small></h2>
    <div class="cm-grid">${cards || `<p class="cm-empty">No results. Our search drones are sad! 🥺</p>`}</div>
    <p class="cm-legal">Cart Mart delivers every legal item. Prices in Karma. Smiles included at no extra cost.™</p>`;
}

function cartHTML() {
  const c = app.adapter.character() || {};
  const lines = cartLines();
  if (!lines.length) return `<div class="cm-empty-cart">${cartMartLogoSVG(110)}<h2>Your cart is empty!</h2><p>Every empty cart is a happy cart waiting to happen.</p><button type="button" class="cm-buy" data-cm="view" data-v="store">Start shopping</button></div>`;
  const total = cartTotal(lines);
  const short = total > (c.karma || 0);
  const packages = cartPackages(lines);
  return `<h2 class="cm-title">Shopping Cart</h2>
    <div class="cm-lines">${lines.map(({ id, qty, color, key }) => {
      const i = catalogItem(id);
      return `<div class="cm-line"><div class="cm-line-art">${artOf(i, color)}</div><div class="cm-line-info"><b>${escapeHtml(i.name)}</b><small>${escapeHtml(color || "")} · ${i.price} ${escapeHtml(i.currency)} each · ⚡ DronePrime</small>
        <div class="cm-qty"><button type="button" data-cm="qty" data-key="${escapeHtml(key)}" data-d="-1" aria-label="One fewer">−</button><span>${qty}</span><button type="button" data-cm="qty" data-key="${escapeHtml(key)}" data-d="1" aria-label="One more">+</button><button type="button" class="cm-remove" data-cm="remove" data-key="${escapeHtml(key)}">Remove</button></div></div></div>`;
    }).join("")}</div>
    <div class="cm-summary">
      <div><span>Subtotal (${cartCount()} item${cartCount() === 1 ? "" : "s"})</span><b>${total} Karma</b></div>
      <div><span>Drone delivery</span><b class="free">FREE 🎉</b></div>
      <div><span>Your Karma</span><b>${c.karma || 0}</b></div>
      ${packages.length > 1
        ? `<div><span>Ships in</span><b>${packages.length} packages</b></div>${packages.map((p) => `<div class="cm-pkg"><span>🚁 ${p.lines.map((l) => `${escapeHtml(catalogItem(l.id).name)}${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(", ")}</span><b>${deliveryLabel(p.seconds)}</b></div>`).join("")}<small class="cm-pkg-note">Times are play time.</small>`
        : `<div><span>Arrives in</span><b>${deliveryLabel(packages[0].seconds)} of play time</b></div>`}
      ${app.adapter.clockRunning() ? "" : `<p class="cm-warn">The play clock is paused, so the drone waits on the launch pad until the GM resumes it.</p>`}
      ${short ? `<p class="cm-warn">You need ${total - (c.karma || 0)} more Karma.</p>` : ""}
      ${app.error ? `<p class="cm-warn">${escapeHtml(app.error)}</p>` : ""}
      <button type="button" class="cm-buy" data-cm="checkout" ${short || app.placing ? "disabled" : ""}>${app.placing ? "Placing your order…" : `Place your order · ${total} Karma`}</button>
    </div>`;
}

function ordersHTML() {
  const orders = [...(app.adapter.character()?.orders || [])].sort((a, b) => a.arriveAt - b.arriveAt);
  if (!orders.length) return `<div class="cm-empty-cart">${droneSVG("cm-idle-drone")}<h2>No orders on the way</h2><p>Our drones are bored. Give them something to do!</p><button type="button" class="cm-buy" data-cm="view" data-v="store">Shop now</button></div>`;
  return `<h2 class="cm-title">Your Orders</h2>${orders.map((o) => `<article class="cm-order">
      <div class="cm-order-head"><b>${o.lines.map((l) => `${l.color ? `${escapeHtml(l.color)} ` : ""}${escapeHtml(l.name)}${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(", ")}</b><span class="cm-order-eta" data-arrive="${o.arriveAt}" data-placed="${o.placedAt}">…</span></div>
      <div class="cm-track"><i data-progress="${o.id}"></i><span class="cm-track-dot"></span><span class="cm-track-drone"><span class="cm-heli">🚁</span></span></div>
      <div class="cm-steps"><span data-step="0">Ordered</span><span data-step="1">Packed with joy</span><span data-step="2">In the air</span><span data-step="3">Delivered</span></div>
    </article>`).join("")}`;
}

function placedHTML() {
  const list = app.lastOrders || [];
  const names = list.flatMap((o) => o.lines.map((l) => escapeHtml(l.name)));
  const many = list.length > 1;
  return `<div class="cm-placed">
    <div class="cm-placed-sky">${droneSVG("cm-takeoff", true)}</div>
    <h2>Order placed! 🎉</h2>
    <p>Thank you for choosing happiness! Your ${names.length ? names.join(", ") : "order"} ${names.length > 1 ? "are" : "is"} being lovingly packed by a team of very cheerful robots.${many ? ` They ship in ${list.length} packages, each on its own drone.` : ""}</p>
    ${list.map((o) => `<div class="cm-placed-eta"><span class="cm-heli">🚁</span> ${many ? `<span class="cm-pkg-items">${o.lines.map((l) => `${escapeHtml(l.name)}${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(", ")}</span> ` : ""}<b class="cm-order-eta" data-arrive="${o.arriveAt}" data-placed="${o.placedAt}">arrives in ${formatCountdown(o.arriveAt - o.placedAt)}</b></div>`).join("")}
    <div class="cm-placed-btns"><button type="button" class="cm-buy" data-cm="view" data-v="orders">Track my drone</button><button type="button" class="cm-ghost" data-cm="view" data-v="store">Keep shopping</button></div>
  </div>`;
}

function render() {
  if (!app) return;
  const { layer } = app;
  if (app.view === "splash") {
    layer.innerHTML = `<div class="cm-splash">${cartMartLogoSVG(180)}${cartMartWordmark()}<p>Everything. Delivered. Joyfully!™</p></div>`;
    return;
  }
  const scroll = layer.querySelector(".cm-body")?.scrollTop || 0;
  const body = { store: storeHTML, cart: cartHTML, orders: ordersHTML, placed: placedHTML }[app.view]();
  layer.innerHTML = `${header()}<main class="cm-body">${body}</main>${nav()}`;
  layer.querySelector(".cm-body").scrollTop = scroll;
  tick();
}

// Live countdowns and progress bars.
function tick() {
  if (!app) return;
  const now = app.adapter.clockMs();
  for (const el of app.layer.querySelectorAll("[data-arrive]")) {
    const left = now == null ? null : Number(el.dataset.arrive) - now;
    el.textContent = left == null ? "waiting for the GM" : left <= 0 ? "Arriving now! 🎉" : `arrives in ${formatCountdown(left)}${app.adapter.clockRunning() ? "" : " (clock paused)"}`;
    const order = el.closest(".cm-order");
    const bar = order?.querySelector("[data-progress]");
    if (bar && now != null) {
      const span = Math.max(1, Number(el.dataset.arrive) - Number(el.dataset.placed));
      const { stage, pos } = trackStage(1 - left / span);
      bar.style.width = `${(pos * 100).toFixed(1)}%`;
      const track = bar.parentElement;
      track.style.setProperty("--p", pos.toFixed(3));
      track.classList.toggle("flying", stage === 2);
      track.classList.toggle("done", stage === 3);
      for (const s of order.querySelectorAll("[data-step]")) s.classList.toggle("on", Number(s.dataset.step) <= stage);
    }
  }
}

// The tracking meter (Jason, 2026-11-28): it jumps from Ordered to Packed
// (a white dot), and only once the drone is in the air does the helicopter
// appear and glide gradually to the right.
export const PACKED_AT = 0.1;   // share of the delivery time spent being ordered...
export const AIRBORNE_AT = 0.25; // ...then packed; the rest is flight
export function trackStage(p) {
  p = Math.max(0, Math.min(1, p));
  if (p >= 1) return { stage: 3, pos: 1 };
  if (p < PACKED_AT) return { stage: 0, pos: 0 };
  if (p < AIRBORNE_AT) return { stage: 1, pos: 1 / 3 };
  return { stage: 2, pos: 1 / 3 + ((p - AIRBORNE_AT) / (1 - AIRBORNE_AT)) * (2 / 3) };
}

function onClick(event) {
  const b = event.target.closest("[data-cm]");
  if (!b || !app) return;
  const what = b.dataset.cm;
  app.error = "";
  if (what === "close") return closeCartMart();
  if (what === "view") { app.view = b.dataset.v; return render(); }
  if (what === "cat") {
    app.category = b.dataset.v;
    render();
    // Jump to the list (the tiles sit above it).
    app.layer.querySelector(".cm-body").scrollTop = 0;
    return;
  }
  if (what === "color") { app.picks.set(b.dataset.id, b.dataset.v); return render(); }
  if (what === "add") {
    const key = `${b.dataset.id}|${pickOf(catalogItem(b.dataset.id))}`;
    app.cart.set(key, Math.min(99, (app.cart.get(key) || 0) + 1));
    render();
    const badge = app.layer.querySelector(".cm-badge");
    badge?.classList.remove("pop"); void badge?.offsetWidth; badge?.classList.add("pop");
    return;
  }
  if (what === "qty") {
    const n = (app.cart.get(b.dataset.key) || 0) + Number(b.dataset.d);
    if (n <= 0) app.cart.delete(b.dataset.key); else app.cart.set(b.dataset.key, Math.min(99, n));
    return render();
  }
  if (what === "remove") { app.cart.delete(b.dataset.key); return render(); }
  if (what === "checkout") {
    if (app.placing || !app.cart.size) return;
    app.placing = true;
    render();
    app.adapter.checkout(cartLines());
  }
}

function onInput(event) {
  if (!app || !event.target.matches("[data-cm-search]")) return;
  app.query = event.target.value;
  app.view = "store";
  const pos = event.target.selectionStart;
  render();
  const input = app.layer.querySelector("[data-cm-search]");
  input?.focus();
  input?.setSelectionRange(pos, pos);
}

// ---------------------------------------------------------- the drone ---
// A happy little quadcopter. `carrying` hangs a package under it.
export function droneSVG(cls = "", carrying = false) {
  return `<svg class="cm-drone ${cls}" viewBox="0 0 200 170" aria-hidden="true">
    <g class="cm-drone-body">
      <g class="cm-rotor l"><ellipse cx="38" cy="30" rx="30" ry="5" fill="rgba(180,220,255,.75)"/></g>
      <g class="cm-rotor r"><ellipse cx="162" cy="30" rx="30" ry="5" fill="rgba(180,220,255,.75)"/></g>
      <rect x="35" y="30" width="6" height="16" rx="3" fill="#475569"/><rect x="159" y="30" width="6" height="16" rx="3" fill="#475569"/>
      <path d="M38 44h124" stroke="#64748b" stroke-width="7" stroke-linecap="round"/>
      <rect x="62" y="36" width="76" height="46" rx="22" fill="#ff6f59"/>
      <rect x="62" y="36" width="76" height="20" rx="10" fill="#ffb199"/>
      <rect x="72" y="48" width="56" height="26" rx="13" fill="#0f2f36"/>
      <ellipse cx="89" cy="60" rx="6" ry="7" fill="#7dd3fc"/><ellipse cx="111" cy="60" rx="6" ry="7" fill="#7dd3fc"/>
      <circle cx="91" cy="58" r="2" fill="#fff"/><circle cx="113" cy="58" r="2" fill="#fff"/>
      <path d="M92 68q8 6 16 0" fill="none" stroke="#7dd3fc" stroke-width="3" stroke-linecap="round"/>
      <circle cx="78" cy="70" r="3.5" fill="#fb7185" opacity=".7"/><circle cx="122" cy="70" r="3.5" fill="#fb7185" opacity=".7"/>
      <path d="M100 82v${carrying ? 22 : 6}" stroke="#94a3b8" stroke-width="2.5"/>
    </g>
    ${carrying ? `${BOX_DEFS}<g class="cm-drone-box">${packageSVG(72, 102)}</g>` : ""}
  </svg>`;
}

// A 3D cardboard box (front, top and side faces), coral tape along the top
// seam, and the little Cart Mart cart printed on the front. 56 × 50 units.
function packageSVG(x, y) {
  return `<g transform="translate(${x} ${y})">
    <path d="M42 12L56 2v38L42 50z" fill="#a8703a"/>
    <path d="M0 12L14 2h42L42 12z" fill="#e3b07a"/>
    <rect x="0" y="12" width="42" height="38" fill="#c98a4b"/>
    <rect x="0" y="12" width="42" height="38" fill="url(#cmBoxShade)"/>
    <path d="M18 12L32 2h8L26 12z" fill="#ff8f7d"/>
    <rect x="18" y="12" width="8" height="7" fill="#ff6f59"/>
    <path d="M0 12h42M42 12L56 2M42 12v38" fill="none" stroke="#8a5a2b" stroke-width="1" stroke-linejoin="round" opacity=".6"/>
    <g fill="none" stroke="#0f2f36" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M6 27h3M5 31h3M6 35h3"/>
      <path d="M11 24h3l3 12h14l3-9H16"/>
    </g>
    <path d="M17 27h17l-3 9H19z" fill="#ff6f59"/>
    <circle cx="23" cy="30.5" r=".9" fill="#0f2f36"/><circle cx="28" cy="30.5" r=".9" fill="#0f2f36"/>
    <path d="M23.5 32.6q2 1.3 4 0" fill="none" stroke="#0f2f36" stroke-width=".9" stroke-linecap="round"/>
    <circle cx="20" cy="40" r="1.8" fill="#0f2f36"/><circle cx="30" cy="40" r="1.8" fill="#0f2f36"/>
  </g>`;
}
// Shading for the box's front face (once per page).
const BOX_DEFS = `<defs><linearGradient id="cmBoxShade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient></defs>`;

// A loud doorbell "DING… DONG" (high note, then low), bell-like: a pure tone
// plus a few ringing overtones that fade slowly. `delay` in seconds.
export function playDingDong(delay = 0) {
  sound.unlock?.();
  if (!sound.ready()) return;
  const ctx = sound.ctx;
  const t0 = ctx.currentTime + delay;
  const bell = (freq, at, peak) => {
    for (const [mult, gain, decay] of [[1, 1, 1.8], [2, 0.35, 1.1], [2.76, 0.22, 0.8], [5.4, 0.08, 0.4]]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq * mult;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak * gain, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      osc.connect(g).connect(sound.master);
      osc.start(at);
      osc.stop(at + decay + 0.05);
    }
  };
  bell(659.25, t0, 0.9);        // DING (E5)
  bell(523.25, t0 + 0.55, 0.9); // DONG (C5)
}

const CHEER = [
  "Have a Mart-velous day!",
  "Happiness: delivered.",
  "Your joy is our #1 metric!",
  "Every package is a little hug from Cart Mart!",
  "Thank you for being a valued shopper-friend!",
];

// The drone drops off a delivery. orders: [{ lines: [{ name, qty }] }].
// onDone runs when the player taps the button.
export function showDroneDelivery(orders, name = "", onDone = () => {}) {
  const lines = orders.flatMap((o) => o.lines);
  const what = lines.map((l) => `${escapeHtml(l.name)}${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(", ");
  const droneNo = 1000 + Math.floor(Math.random() * 8999);
  const layer = document.createElement("div");
  layer.className = "cm-delivery";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", "Cart Mart delivery");
  const art = lines.length ? artOf(catalogItem(lines[0].id), lines[0].color) : "";
  layer.innerHTML = `<div class="cm-deliv-card">
      <div class="cm-deliv-sky">
        <span class="cm-cloud c1"></span><span class="cm-cloud c2"></span><span class="cm-cloud c3"></span>
        <div class="cm-deliv-drone">${droneSVG("", false)}<span class="cm-tether"></span></div>
        <div class="cm-deliv-box">${`<svg viewBox="0 0 62 56" aria-hidden="true">${BOX_DEFS}${packageSVG(3, 3)}</svg>`}</div>
        <div class="cm-deliv-ground"></div>
        <div class="cm-deliv-sparkles">${Array.from({ length: 14 }, (_, i) => `<i style="--a:${(i / 14) * 360}deg;--d:${(i % 4) * 60}ms"></i>`).join("")}</div>
        <div class="cm-deliv-ding">DING DONG!</div>
      </div>
      <div class="cm-deliv-text">
        <div class="cm-deliv-brand">${cartMartLogoSVG(40)}${cartMartWordmark()}</div>
        <h2>Your ${what} ${lines.length === 1 && lines[0].qty === 1 ? "has" : "have"} arrived! 📦</h2>
        ${art ? `<div class="cm-deliv-item">${art}</div>` : ""}
        <p>Delivered with love by <b>Cart Mart Drone #${droneNo}</b>${name ? ` to <b>${escapeHtml(name)}</b>` : ""}. ${CHEER[droneNo % CHEER.length]} ✨</p>
        <p class="cm-deliv-fine">It's in your Equipment now.<br>Please rate your drone ★★★★★ (it has feelings).</p>
        <button type="button" class="cm-buy" data-ok>Yay! 🎉</button>
      </div>
    </div>`;
  document.body.append(layer);
  // DING DONG plays as the words pop up (2 s in; at once with calmer effects).
  playDingDong(document.body.classList.contains("reduced") ? 0.05 : 2.0);
  const close = () => { layer.classList.add("closing"); setTimeout(() => layer.remove(), 250); onDone(); };
  layer.querySelector("[data-ok]").addEventListener("click", close);
  return close;
}
