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
//   prime(action, answers)  "join" | "cancel" | "survey"; answer with cartMartPrimeDone / cartMartError
//   stock()       in a campaign: { ids, fresh } (weapon ids on sale, and the
//                 ones with a "NEW" sticker); null = every weapon (Explore Features)
// }
import { COUPON_DISCOUNT } from "../engine/itemuse.js";
import { colorName, BIRTHDAY_DISCOUNT, discountedTotal, hasGameUse, CATALOG, ammoIsNew, cartMartSells, isLotteryItem, catalogItem, cartTotal, cartPackages, CART_MAX_LINES, CART_MAX_QTY, deliveryLabel, swatchPaint, PRIME, PRIME_QUESTIONS, primeUnlocked, deliveryMs, withLoyalty, hasLoyalty, expressSeconds, linesPrice, couponPick } from "../engine/shop.js";
import { formatCountdown } from "../engine/playclock.js";
import { escapeHtml } from "./history.js";
import { sound } from "./sound.js";
import { CART_MART_BANNERS, pickBanner } from "./cartmartbanners.js";
import { itemArt } from "./itemart.js";
import { SLOT_NAMES } from "../engine/armor.js";
import { GEAR_MOVE, gearMoveOf } from "../engine/gearmove.js";
import { aftermarketLine } from "../engine/aftermarket.js"; // Black Courier: Aftermarket
import { WEAPONS } from "../engine/config.js";
import { ammoFit, usesAmmo } from "../engine/ammofor.js";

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
// The banner at the top: a new one each time Cart Mart opens (cartmartbanners.js),
// in one of a few cheerful colours.
const HERO_COLORS = ["#ff7a59, #ff6f59 45%, #ffb199", "#2563eb, #3b82f6 45%, #7dd3fc", "#7c3aed, #a855f7 45%, #f0abfc", "#059669, #10b981 45%, #a7f3d0", "#ea580c, #f59e0b 45%, #fde68a", "#db2777, #ec4899 45%, #fbcfe8"];
function heroHTML() {
  const b = app.banner;
  const glitch = b.index === CART_MART_BANNERS.findIndex(([t]) => t === "404 error");
  if (b.birthday) return `<section class="cm-hero birthday"><b>${escapeHtml(b.title)}</b><span>${escapeHtml(b.text)}</span></section>`;
  return `<section class="cm-hero${glitch ? " glitch" : ""}" style="background:linear-gradient(120deg, ${HERO_COLORS[b.index % HERO_COLORS.length]})"><b>${escapeHtml(b.title)}</b><span>${escapeHtml(b.text)}</span></section>`;
}

export function openCartMart(adapter) {
  closeCartMart();
  const layer = document.createElement("div");
  layer.className = "cm-app";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", "Cart Mart");
  document.body.append(layer);
  // On the shopper's birthday, the birthday banner instead.
  const birthday = Boolean(adapter.birthday?.());
  const who = adapter.character()?.name || "";
  app = { layer, adapter, birthday, banner: birthday ? { title: `Happy Birthday${who ? `, ${who}` : ""}!`, text: `${Math.round(BIRTHDAY_DISCOUNT * 100)}% off everything today. We've known it was coming for years. 🎂`, index: -1, birthday: true } : pickBanner(), cart: new Map(), picks: new Map(), view: "splash", category: "All", query: "", placing: false, lastOrders: [], survey: {}, confirmCancel: false };
  loadCart();
  app.placing = onItsWay();
  if (app.placing) setTimeout(() => { if (app?.layer === layer && app.placing && !onItsWay()) { app.placing = false; render(); } }, 8100);
  render();
  const reduced = document.body.classList.contains("reduced") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Removed from Prime since last time (or left mid-form): the goodbye comes first.
  setTimeout(() => { if (app?.layer === layer) { app.view = adapter.character()?.primeGoodbye ? "goodbye" : "store"; render(); } }, reduced ? 350 : 1500);
  app.timer = setInterval(tick, 500);
  layer.addEventListener("click", onClick);
  layer.addEventListener("input", onInput);
}

// A checkout on its way: closing Cart Mart (or opening it again) meanwhile must not leave the cart full to buy twice.
let sent = null;
const onItsWay = () => Boolean(sent && sent.key === cartKey() && Date.now() - sent.at < 8000);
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
  if (sent) { try { localStorage.removeItem(sent.key); } catch { /* storage blocked */ } sent = null; }
  if (!app) return;
  app.placing = false;
  app.cart.clear();
  app.lastOrders = (Array.isArray(orders) ? orders : [orders]).filter(Boolean);
  app.view = "placed";
  render();
}

// The GM's computer did a Prime action.
export function cartMartPrimeDone(action) {
  if (!app) return;
  app.placing = false;
  app.confirmCancel = false;
  if (action === "join") { app.view = "prime"; app.welcome = true; sound.unlockFanfare?.(); }
  else if (action === "cancel") { app.view = "goodbye"; app.survey = {}; }
  else if (action === "survey") app.view = "farewell";
  render();
  app.layer.querySelector(".cm-body")?.scrollTo?.(0, 0);
}

export function cartMartError(text) {
  sent = null;
  if (!app) return false;
  app.placing = false;
  app.error = text;
  render();
  return true; // shown (Cart Mart is open)
}

export function cartMartRefresh() {
  if (!app || app.view === "splash") return;
  // What they're typing keeps the keyboard and the cursor.
  const box = document.activeElement, typing = app.layer.contains(box) && box.matches("input, textarea") ? [...app.layer.querySelectorAll("input, textarea")].indexOf(box) : -1;
  const from = typing >= 0 ? box.selectionStart : null, to = typing >= 0 ? box.selectionEnd : null;
  render();
  if (typing < 0) return;
  const now = app.layer.querySelectorAll("input, textarea")[typing];
  now?.focus({ preventScroll: true });
  try { if (from != null) now?.setSelectionRange(from, to); } catch { /* not a text box */ }
}

// The cart: "id|colour" → quantity. picks: the colour chosen on each card.
// The cart's total (with a birthday discount), shown beside the Karma (Jason, 2026-12-04).
// The birthday discount on everything; a Coupon Exploit (Black Market): 85% off the most expensive item (Jason,
// 2026-12-07); Loyalty Card (Black Courier): 20% off on top. Same sum as the GM's computer (shop.js linesPrice).
const couponOn = () => Boolean(app.adapter.character?.()?.coupon);
function cartCost() { return cartPackages(cartLines()).reduce((sum, p) => sum + linesPrice(app.adapter.character?.(), p.lines, app.birthday ? BIRTHDAY_DISCOUNT : 0, couponOn() ? COUPON_DISCOUNT : 0, couponOn() ? couponPick(cartLines()) : null), 0); }
function cartCount() { return [...app.cart.values()].reduce((a, b) => a + b, 0); }
function cartLines() { return [...app.cart].map(([key, qty]) => { const [id, color] = key.split("|"); return { id, color, qty, key }; }); }
const pickOf = (item) => app.picks.get(item.id) || item.colors?.[0] || "";

// An item's armor as icons: □10 △20 (or "Style only" for hats). move: footwear's Move Speed change (gearmove.js).
export function armorChipsHTML(points, { broken = false, move = 0 } = {}) {
  const speed = move ? `<span class="cm-pt move" title="Move Speed while worn">Move Speed ${move > 0 ? "+" : "−"}${Math.abs(move)}</span>` : "";
  if (!points?.length) return speed || `<span class="cm-pt none">Style only · no armor</span>`;
  return speed + points.map((p) => `<span class="cm-pt ${p.shape}${broken && p.broken ? " broken" : ""}" title="${p.shape === "shell" ? "Shell" : "Shield"} ${p.threshold}">${p.shape === "shell" ? "□" : "△"}${p.threshold}</span>`).join("");
}

const SAD_VIEWS = ["goodbye", "farewell"];
const shopper = () => app.adapter.character() || {};
const isPrime = () => Boolean(shopper().prime);

function header() {
  const c = shopper();
  const sad = SAD_VIEWS.includes(app.view);
  return `<header class="cm-head">
    <button type="button" class="cm-back" data-cm="close" aria-label="Back to Vector">‹</button>
    <div class="cm-brand">${cartMartLogoSVG(46)}${cartMartWordmark()}${isPrime() ? `<span class="cm-prime-badge">prime</span>` : ""}</div>
    ${sad ? "" : `<button type="button" class="cm-cart-btn" data-cm="view" data-v="cart" aria-label="Cart, ${cartCount()} items">🛒<span class="cm-badge ${cartCount() ? "" : "empty"}">${cartCount()}</span></button>`}
  </header>
  ${sad ? "" : `<div class="cm-search"><input type="search" placeholder="Search Cart Mart" value="${escapeHtml(app.query)}" data-cm-search aria-label="Search Cart Mart"></div>`}
  <div class="cm-deliver">📍 Deliver to <b>${escapeHtml(c.name || "you")}</b> · wherever you are! ${cartCount() ? `<span class="cm-cart-cost${cartCost() > (c.karma || 0) ? " short" : ""}" title="Total in your cart">🛒 ${cartCost()} Karma</span>` : ""}<span class="cm-karma">✦ ${c.karma || 0} Karma</span></div>
  ${app.notice ? `<p class="cm-warn cm-notice">${escapeHtml(app.notice)}</p>` : ""}`;
}

// "8 sec", "1 min 15 sec", "6 hr", "1 day 18 hr": a delivery time in words.
export function humanTime(sec) {
  sec = Math.round(sec);
  const parts = [[86400, "day"], [3600, "hr"], [60, "min"], [1, "sec"]];
  const out = [];
  for (const [n, name] of parts) {
    if (sec >= n || (n === 1 && !out.length)) {
      const v = Math.floor(sec / n);
      out.push(`${v} ${name}${name === "day" && v !== 1 ? "s" : ""}`);
      sec -= v * n;
    }
    if (out.length === 2) break;
  }
  return out.filter((p) => !p.startsWith("0 ") || out.length === 1).join(" ");
}
// An item's delivery time; Prime members see the normal time struck through.
function etaHTML(seconds) {
  // Explore Features: every delivery takes the same few seconds.
  const fixed = app.adapter.fixedDeliverySeconds;
  if (fixed) return `<s>${deliveryLabel(seconds)}</s> <b class="cm-prime-eta">${humanTime(fixed)}</b> <span class="cm-prime-mini">explore</span>`;
  const fast = expressSeconds(app.adapter.character?.(), seconds); // Express Lane
  if (!isPrime()) return fast === seconds ? `<b>${deliveryLabel(seconds)}</b>` : `<s>${deliveryLabel(seconds)}</s> <b>${deliveryLabel(fast)}</b>`;
  return `<s>${deliveryLabel(seconds)}</s> <b class="cm-prime-eta">${humanTime(deliveryMs(fast, true) / 1000)}</b> <span class="cm-prime-mini">prime</span>`;
}

function nav() {
  if (SAD_VIEWS.includes(app.view)) return "";
  const tab = (v, icon, label) => `<button type="button" class="${app.view === v ? "on" : ""}" data-cm="view" data-v="${v}"><span>${icon}</span>${label}</button>`;
  const orders = (app.adapter.character()?.orders || []).length;
  return `<nav class="cm-nav">${tab("store", "🏠", "Home")}${tab("orders", `<span class="cm-heli">${cmIcon("delivery-drone")}</span>`, `Orders${orders ? ` (${orders})` : ""}`)}${tab("cart", "🛒", `Cart${cartCount() ? ` (${cartCount()})` : ""}`)}</nav>`;
}

// Categories grow with the catalog (Jason, 2026-11-28): every item's
// category (Armor, Apparel, …) and every body slot in use (Head, Chest, …)
// becomes a category; an icon is looked up, with a cheerful default.
// 16-bit icons (GPT, 2026-12-08) in assets/cartmart/, named after the category ("Beauty & Health" → beauty-and-health).
export const cmIcon = (file) => `<img class="cm-ico" src="assets/cartmart/${file}.png" alt="">`;
const iconFile = (name) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const CATEGORY_ICON_FILES = new Set(["Armor", "Apparel", "Weapons", "Grenades", "Ammo", "Electronics", "Food", "Tools", "Medical", "Home", "Toys",
  "Toys and Games", "Groceries", "Home Improvement", "Books", "Pets", "Beauty & Health", "Automotive", "Cybernetics", "Outdoors", "Attachments", "Mechs"]);
const categoryIcon = (name) => (CATEGORY_ICON_FILES.has(name) ? cmIcon(iconFile(name)) : "🛍️");
// "Everything" or "Personalized" (only items with a use in the game). Remembered on this device.
const PERSONAL_KEY = "vector.cmPersonalized";
const personalized = () => { try { return localStorage.getItem(PERSONAL_KEY) === "1"; } catch { return false; } };
// Feet (2026-12-08): the old Legs icon (a pair of boots) is the Feet icon now; Legs has a pants icon (Art Handoff 3).
const SLOT_ICONS = { head: cmIcon("slot-head"), chest: cmIcon("slot-chest"), arms: cmIcon("slot-arms"), legs: cmIcon("slot-legs-pants"), feet: cmIcon("slot-feet") };
// What this shop sells: everything, except weapons the campaign's lottery
// hasn't added yet.
function shopItems() {
  const stock = app.adapter.stock?.();
  return CATALOG.filter((i) => cartMartSells(i, stock?.ids || null, app.adapter.character?.()) && (!personalized() || hasGameUse(i)));
}
// What the ammo is for, and whether one of your guns takes it (Jason, 2026-12-08).
function fitLine(type) {
  const c = app.adapter.character?.();
  const fit = ammoFit(type, c?.items ? c : null);
  return `<p class="cm-fit${c?.items && !fit.mine.length ? " none" : ""}">${escapeHtml(fit.text)}</p>`;
}
const isNew = (item) => Boolean((isLotteryItem(item) && app.adapter.stock?.()?.fresh?.has(item.id)) || (item.ammo && app.adapter.stock?.() && ammoIsNew(item, app.adapter.character?.())));
function categories() {
  const shop = shopItems();
  const byType = [...new Set(shop.map((i) => i.category))].map((name) => ({ key: `cat:${name}`, name, icon: categoryIcon(name), items: shop.filter((i) => i.category === name) }));
  const bySlot = ["head", "chest", "arms", "legs", "feet"].filter((s) => shop.some((i) => i.slot === s))
    .map((s) => ({ key: `slot:${s}`, name: SLOT_NAMES[s], icon: SLOT_ICONS[s], items: shop.filter((i) => i.slot === s) }));
  return { all: { key: "All", name: "Everything", icon: cmIcon("all"), items: shop }, byType, bySlot };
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
  const items = shopItems().filter((i) => inCategory(i, current.key) && (!q || `${i.name} ${i.category} ${SLOT_NAMES[i.slot] || ""} ${i.blurb}`.toLowerCase().includes(q)));
  const cards = items.map((i) => {
    const pick = pickOf(i);
    const inCart = app.cart.get(`${i.id}|${pick}`) || 0;
    return `<article class="cm-card">
      <div class="cm-card-art">${artOf(i, pick)}${isNew(i) ? `<span class="cm-new">NEW!</span>` : ""}<span class="cm-prime ${isPrime() ? "member" : ""}">${isPrime() ? "✦ prime" : "⚡ Drone"}</span></div>
      <h3>${escapeHtml(i.name)}</h3>
      <div class="cm-slot">${i.tag ? escapeHtml(i.tag) : escapeHtml(SLOT_NAMES[i.slot] || "")} ${i.slot && i.slot !== "holster" ? `<span class="cm-pts">${armorChipsHTML(i.armor, { move: GEAR_MOVE[i.id] || 0 })}</span>` : ""}</div>
      <div class="cm-stars">★★★★★ <small>${reviews(i.id).toLocaleString()}</small></div>
      <div class="cm-price">${i.price} <small>${escapeHtml(i.currency)}</small></div>
      <div class="cm-eta">Arrives in ${etaHTML(i.deliverySeconds)} by drone</div>
      <p class="cm-blurb">${escapeHtml(i.blurb)}${i.weapon && usesAmmo(i.weapon) ? ` <b>${escapeHtml(usesAmmo(i.weapon))}</b>` : ""}</p>
      ${i.ammo ? fitLine(i.ammo) : ""}
      ${i.stats ? `<dl class="cm-stats">${i.stats.map(([k, v]) => `<div class="${k === "Special" ? "wide" : ""}"><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join("")}</dl>` : ""}
      ${i.colors?.length > 1 ? `<div class="cm-colors" role="radiogroup" aria-label="${escapeHtml(i.name)} color">${i.colors.map((col) => `<button type="button" class="cm-swatch ${col === pick ? "on" : ""}" style="--sw:${swatchPaint(col)}" data-cm="color" data-id="${i.id}" data-v="${escapeHtml(col)}" title="${escapeHtml(colorName(col))}" aria-label="${escapeHtml(colorName(col))}"></button>`).join("")}<span class="cm-color-name">${escapeHtml(colorName(pick))}</span></div>` : `<div class="cm-colors"><span class="cm-color-name">${escapeHtml(colorName(pick))}</span></div>`}
      <button type="button" class="cm-add" data-cm="add" data-id="${i.id}">${inCart ? `Add another (${inCart} in cart)` : "Add to Cart"}</button>
    </article>`;
  }).join("");
  const browsing = current.key === "All" && !q;
  const c = shopper();
  const offer = browsing && !c.prime && !c.primeGoodbye && primeUnlocked(c);
  return `${offer ? `<button type="button" class="cm-prime-offer" data-cm="view" data-v="prime"><span class="cm-prime-word">cart<b>mart</b> <i>prime</i></span><span>✨ You've unlocked Prime! Every delivery <b>75% faster</b>. Tap to learn more ›</span></button>` : ""}
    ${browsing ? `${heroHTML()}<div class="cm-personal" role="radiogroup" aria-label="Show items"><button type="button" role="radio" aria-checked="${!personalized()}" class="${personalized() ? "" : "on"}" data-cm="personal" data-v="0">Everything</button><button type="button" role="radio" aria-checked="${personalized()}" class="${personalized() ? "on" : ""}" data-cm="personal" data-v="1">Personalized</button></div>${categoryTiles()}` : ""}
    <div class="cm-chips">${cats.map((c) => `<button type="button" class="${current.key === c.key ? "on" : ""}" data-cm="cat" data-v="${escapeHtml(c.key)}">${c.icon} ${escapeHtml(c.name)}</button>`).join("")}</div>
    <h2 class="cm-title cm-list-title">${q ? `Results for “${escapeHtml(app.query.trim())}”` : current.key === "All" ? "All items" : `${current.icon} ${escapeHtml(current.name)}`} <small>${items.length} item${items.length === 1 ? "" : "s"}</small></h2>
    <div class="cm-grid">${cards || `<p class="cm-empty">No results. Our search drones are sad! 🥺</p>`}</div>
    <p class="cm-legal">Cart Mart delivers every legal item. Prices in Karma. Smiles included at no extra cost.™</p>
    ${c.prime && !c.prime.free ? `<p class="cm-legal cm-fine">Cart Mart Prime renews automatically every week for ${PRIME.fee} Karma. <button type="button" class="cm-prime-cancel" data-cm="prime-ask">cancel prime membership</button></p>` : ""}`;
}

function cartHTML() {
  const c = app.adapter.character() || {};
  const lines = cartLines();
  if (!lines.length) return `<div class="cm-empty-cart">${cartMartLogoSVG(110)}<h2>Your cart is empty!</h2><p>Every empty cart is a happy cart waiting to happen.</p><button type="button" class="cm-buy" data-cm="view" data-v="store">Start shopping</button></div>`;
  const subtotal = cartTotal(lines);
  const total = cartCost();
  const short = total > (c.karma || 0);
  const packages = cartPackages(lines);
  return `<h2 class="cm-title">Shopping Cart</h2>
    <div class="cm-lines">${lines.map(({ id, qty, color, key }) => {
      const i = catalogItem(id);
      return `<div class="cm-line"><div class="cm-line-art">${artOf(i, color)}</div><div class="cm-line-info"><b>${escapeHtml(i.name)}</b><small>${escapeHtml(color || "")} · ${i.price} ${escapeHtml(i.currency)} each · ${isPrime() ? "✦ Prime drone" : "⚡ Drone delivery"}</small>
        <div class="cm-qty"><button type="button" data-cm="qty" data-key="${escapeHtml(key)}" data-d="-1" aria-label="One fewer">−</button><span>${qty}</span><button type="button" data-cm="qty" data-key="${escapeHtml(key)}" data-d="1" aria-label="One more">+</button><button type="button" class="cm-remove" data-cm="remove" data-key="${escapeHtml(key)}">Remove</button></div></div></div>`;
    }).join("")}</div>
    <div class="cm-summary">
      <div><span>Subtotal (${cartCount()} item${cartCount() === 1 ? "" : "s"})</span><b>${subtotal} Karma</b></div>
      ${total < subtotal ? `<div class="cm-bday-line"><span>${couponOn() ? `🏷️ Coupon Exploit (${escapeHtml(catalogItem(couponPick(lines).id).name)})` : app.birthday ? "🎂 Birthday discount" : "💳 Loyalty Card"}${hasLoyalty(c) && (couponOn() || app.birthday) ? " + 💳 Loyalty Card" : ""}</span><b>−${subtotal - total} Karma</b></div>` : ""}
      <div><span>Drone delivery</span><b class="free">FREE 🎉</b></div>
      <div><span>Your Karma</span><b>${c.karma || 0}</b></div>
      ${packages.length > 1
        ? `<div><span>Ships in</span><b>${packages.length} packages</b></div>${packages.map((p) => `<div class="cm-pkg"><span>${cmIcon("delivery-drone")} ${p.lines.map((l) => `${escapeHtml(catalogItem(l.id).name)}${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(", ")}</span><span>${etaHTML(p.seconds)}</span></div>`).join("")}<small class="cm-pkg-note">Times are play time.</small>`
        : `<div><span>Arrives in</span><span>${etaHTML(packages[0].seconds)} <small>of play time</small></span></div>`}
      ${app.adapter.clockRunning() ? "" : `<p class="cm-warn">The play clock is paused, so the drone waits on the launch pad until the GM resumes it.</p>`}
      ${short ? `<p class="cm-warn">You need ${total - (c.karma || 0)} more Karma.</p>` : ""}
      ${app.error ? `<p class="cm-warn">${escapeHtml(app.error)}</p>` : ""}
      <button type="button" class="cm-buy" data-cm="checkout" ${short || app.placing ? "disabled" : ""}>${app.placing ? "Placing your order…" : `Place your order · ${total} Karma`}</button>
    </div>`;
}

// Prime members: when the next weekly fee comes out.
function primeStatusHTML() {
  const p = shopper().prime;
  if (!p) return "";
  return `<button type="button" class="cm-prime-status" data-cm="view" data-v="prime"><span class="cm-prime-badge">prime</span> Member · next ${PRIME.fee} Karma <b data-prime-due="${p.paidThrough}">…</b></button>`;
}

function ordersHTML() {
  const orders = [...(app.adapter.character()?.orders || [])].sort((a, b) => a.arriveAt - b.arriveAt);
  if (!orders.length) return `${primeStatusHTML()}<div class="cm-empty-cart">${droneSVG("cm-idle-drone")}<h2>No orders on the way</h2><p>Our drones are bored. Give them something to do!</p><button type="button" class="cm-buy" data-cm="view" data-v="store">Shop now</button></div>`;
  return `${primeStatusHTML()}<h2 class="cm-title">Your Orders</h2>${orders.map((o) => `<article class="cm-order">
      <div class="cm-order-head"><b>${o.prime ? `<span class="cm-prime-mini">prime</span> ` : ""}${o.lines.map((l) => `${l.color ? `${escapeHtml(colorName(l.color))} ` : ""}${escapeHtml(l.name)}${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(", ")}</b><span class="cm-order-eta" data-arrive="${o.arriveAt}" data-placed="${o.placedAt}">…</span></div>
      <div class="cm-track"><i data-progress="${o.id}"></i><span class="cm-track-dot"></span><span class="cm-track-drone"><span class="cm-heli">${cmIcon("delivery-drone")}</span></span></div>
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
    ${list.map((o) => `<div class="cm-placed-eta"><span class="cm-heli">${cmIcon("delivery-drone")}</span> ${many ? `<span class="cm-pkg-items">${o.lines.map((l) => `${escapeHtml(l.name)}${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(", ")}</span> ` : ""}<b class="cm-order-eta" data-arrive="${o.arriveAt}" data-placed="${o.placedAt}">arrives in ${formatCountdown(o.arriveAt - o.placedAt)}</b></div>`).join("")}
    <div class="cm-placed-btns"><button type="button" class="cm-buy" data-cm="view" data-v="orders">Track my drone</button><button type="button" class="cm-ghost" data-cm="view" data-v="store">Keep shopping</button></div>
  </div>`;
}

// ------------------------------------------------------------- Prime ---
// The sales page (and, for members, the membership page).
function primeHTML() {
  const c = shopper();
  const vest = CATALOG.find((i) => i.id === "kevlar-vest") || CATALOG[0];
  const examples = [CATALOG.find((i) => i.id === "red-hat"), CATALOG.find((i) => i.id === "combat-boots"), vest].filter(Boolean);
  const exampleRows = examples.map((i) => `<div class="cm-pp-row"><span class="cm-pp-art">${artOf(i)}</span><b>${escapeHtml(i.name)}</b><s>${deliveryLabel(i.deliverySeconds)}</s><span class="cm-pp-arrow">→</span><em>${humanTime(deliveryMs(i.deliverySeconds, true) / 1000)}</em></div>`).join("");
  const member = Boolean(c.prime);
  return `<section class="cm-pp ${app.welcome ? "welcome" : ""}">
    <div class="cm-pp-hero">
      <div class="cm-pp-burst"></div>
      ${droneSVG("cm-pp-drone", true)}
      <div class="cm-prime-word big">cart<b>mart</b> <i>prime</i></div>
      <p>${member ? (app.welcome ? "Welcome to the family! 🎉💛" : "You're a Prime member. Life is good. ✨") : "Because waiting is for other people.™"}</p>
    </div>
    <ul class="cm-pp-perks">
      <li><span>⚡</span><b>Every delivery 75% faster.</b> Our fastest drones, now even faster. They've been training.</li>
      <li><span>✦</span><b>Only ${PRIME.fee} Karma a week.</b> Taken out automatically, so you never have to think about it ever again.</li>
      <li><span>💛</span><b>An exclusive feeling of superiority</b> while you watch other people's drones crawl across the sky.</li>
    </ul>
    <div class="cm-pp-examples"><h3>See the difference</h3>${exampleRows}</div>
    ${member
      ? `<div class="cm-pp-member"><span class="cm-prime-badge">prime</span> Next ${PRIME.fee} Karma <b data-prime-due="${c.prime.paidThrough}">…</b> of play time</div>
         <button type="button" class="cm-buy" data-cm="view" data-v="store">Start shopping faster</button>`
      : `${(c.karma || 0) < PRIME.fee ? `<p class="cm-warn">Prime needs ${PRIME.fee} Karma for the first week; you have ${c.karma || 0}.</p>` : ""}
         ${app.error ? `<p class="cm-warn">${escapeHtml(app.error)}</p>` : ""}
         <button type="button" class="cm-buy cm-pp-join" data-cm="prime-join" ${app.placing || (c.karma || 0) < PRIME.fee ? "disabled" : ""}>${app.placing ? "Rolling out the red carpet…" : `Start my Prime · ${PRIME.fee} Karma / week`}</button>
         <button type="button" class="cm-ghost" data-cm="view" data-v="store">Maybe later (we'll be right here)</button>`}
    <p class="cm-legal">Billed every in-game week on the play clock. If your Karma runs out, Prime ends and we will be very, very sad about it.</p>
  </section>`;
}

// "Are you sure?" A huge, glowing NO WAY!!! next to a barely visible cancel.
function cancelModalHTML() {
  return `<div class="cm-modal" role="alertdialog" aria-label="Cancel Cart Mart Prime?">
    <div class="cm-modal-card">
      ${droneSVG("cm-sad-drone cm-worried")}
      <h2>Wait… are you sure? 🥺</h2>
      <p>If you cancel Cart Mart Prime you'll lose <b>75% faster deliveries</b>, your <b>exclusive feeling of superiority</b>, and the friendship of every drone who ever carried your things.</p>
      <div class="cm-modal-btns">
        <button type="button" class="cm-noway" data-cm="prime-keep">NO WAY!!!</button>
        <button type="button" class="cm-meek" data-cm="prime-cancel" ${app.placing ? "disabled" : ""}>cancel</button>
      </div>
      ${app.error ? `<p class="cm-warn">${escapeHtml(app.error)}</p>` : ""}
    </div>
  </div>`;
}

// The heartbroken corporate goodbye, then the mandatory exit form.
function goodbyeHTML() {
  const g = shopper().primeGoodbye || { reason: "cancelled" };
  const s = app.survey;
  const [q1, q2, q3] = PRIME_QUESTIONS;
  const lead = g.reason === "karma"
    ? `We tried to collect your weekly <b>${PRIME.fee} Karma</b>, but your Karma balance was, regrettably, <i>insufficient</i>. Our billing drone has been informed. It took it hard.`
    : `Your Cart Mart Prime membership has been canceled, effective immediately. "Effective immediately" are the two saddest words in our entire corporate vocabulary.`;
  const tears = Array.from({ length: 14 }, (_, i) => `<i style="--x:${(i * 7.3) % 100}%;--d:${((i * 0.37) % 1.6).toFixed(2)}s;--s:${(1.1 + ((i * 0.29) % 0.9)).toFixed(2)}s"></i>`).join("");
  return `<section class="cm-bye">
    <div class="cm-bye-sky"><div class="cm-rain">${tears}</div>${droneSVG("cm-sad-drone")}<span class="cm-bye-heart">💔</span></div>
    <h2>We're so sorry to see you go.</h2>
    <p class="cm-bye-lead">${g.reason === "karma" ? "Your Cart Mart Prime membership has ended. " : ""}${lead}</p>
    <article class="cm-letter">
      <p>Dear Valued Former Prime Member,</p>
      <p>On behalf of everyone here at Cart Mart: the executives, the warehouse associates, the cheerful robots who pack your boxes and all 40,000 of our delivery drones, we want you to know that <b>this hurts</b>.</p>
      <p>Since the news broke, our drones have been flying at half speed in your honor. Our CEO was seen staring out of a rainy window for an unusually long time. The cake in the break room has gone uneaten. Someone in Accounting wrote a poem. It isn't very good, but it came from the heart.</p>
      <p>We know we're not perfect. But we were perfect <i>together</i>.</p>
      <p>Before you go, please complete this short, <b>mandatory</b> Exit Experience Survey™. Your feedback helps us understand exactly what we did wrong, so we can cry about it more efficiently.</p>
      <p class="cm-sign">With heavy hearts and slightly slower drones,<br><b>The Cart Mart Family</b> 💔</p>
    </article>
    <form class="cm-survey" onsubmit="return false">
      <h3>Exit Experience Survey™ <small>3 questions · all required</small></h3>
      <fieldset><legend>1. ${escapeHtml(q1.text)}</legend>
        ${q1.options.map((o) => `<button type="button" class="cm-opt ${s.why === o ? "on" : ""}" data-cm="survey-why" data-v="${escapeHtml(o)}">${escapeHtml(o)}</button>`).join("")}</fieldset>
      <fieldset><legend>2. ${escapeHtml(q2.text)}</legend>
        <div class="cm-scale">${Array.from({ length: q2.scale }, (_, i) => i + 1).map((n) => `<button type="button" class="${Number(s.score) === n ? "on" : ""}" data-cm="survey-score" data-v="${n}">${n}</button>`).join("")}</div>
        <div class="cm-scale-ends"><span>Not likely 😢</span><span>Extremely likely 🥰</span></div></fieldset>
      <fieldset><legend>3. ${escapeHtml(q3.text)}</legend>
        <textarea data-survey="stay" maxlength="500" rows="3" placeholder="Please be gentle.">${escapeHtml(s.stay || "")}</textarea></fieldset>
      ${app.error ? `<p class="cm-warn">${escapeHtml(app.error)}</p>` : ""}
      <button type="button" class="cm-buy cm-bye-send" data-cm="survey-send" ${app.placing ? "disabled" : ""}>${app.placing ? "Delivering your feedback to a sad drone…" : "Submit and leave forever 😢"}</button>
    </form>
  </section>`;
}

function farewellHTML() {
  return `<section class="cm-bye done">
    <div class="cm-bye-sky calm">${droneSVG("cm-sad-drone cm-wave")}<span class="cm-bye-heart">🕯️</span></div>
    <h2>Thank you for your feedback.</h2>
    <p class="cm-bye-lead">It has been printed onto a very small tissue and handed to the drone it concerns. Your answers will be read aloud at our next all-hands meeting, during the moment of silence.</p>
    <p class="cm-bye-lead">You can rejoin Cart Mart Prime at any time. We'll leave the light on. 🕯️</p>
    <button type="button" class="cm-buy" data-cm="view" data-v="store">Back to shopping (the slow way)</button>
    <button type="button" class="cm-ghost" data-cm="view" data-v="prime">Rejoin Prime 💛</button>
  </section>`;
}

// The cart stays put when Cart Mart closes (Jason, 2026-11-30), on this
// device, one cart per character.
const cartKey = () => { const id = app?.adapter.character?.()?.id; return id ? `vector.cart.${id}` : null; };
function saveCart() {
  const key = cartKey();
  if (!key) return;
  try {
    if (app.cart.size) localStorage.setItem(key, JSON.stringify([...app.cart]));
    else localStorage.removeItem(key);
  } catch { /* storage blocked */ }
}
// Only what Cart Mart still sells comes back.
function loadCart() {
  const key = cartKey();
  if (!key) return;
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(key) || "[]"); } catch { saved = []; }
  const sells = new Set(shopItems().map((i) => i.id));
  for (const [k, qty] of Array.isArray(saved) ? saved : []) {
    const id = String(k).split("|")[0];
    if (sells.has(id) && Number(qty) > 0 && app.cart.size < CART_MAX_LINES) app.cart.set(String(k), Math.min(CART_MAX_QTY, Math.floor(Number(qty))));
  }
}

function render() {
  if (!app) return;
  saveCart();
  const { layer } = app;
  if (app.view === "splash") {
    layer.innerHTML = `<div class="cm-splash">${cartMartLogoSVG(180)}${cartMartWordmark()}<p>Everything. Delivered. Joyfully!™</p></div>`;
    return;
  }
  // The exit form can't be skipped: until it's sent, the goodbye is all there is.
  if (shopper().primeGoodbye) app.view = "goodbye";
  const scroll = layer.querySelector(".cm-body")?.scrollTop || 0;
  const body = { store: storeHTML, cart: cartHTML, orders: ordersHTML, placed: placedHTML, prime: primeHTML, goodbye: goodbyeHTML, farewell: farewellHTML }[app.view]();
  layer.innerHTML = `${header()}<main class="cm-body ${SAD_VIEWS.includes(app.view) ? "sad" : ""}">${body}</main>${nav()}${app.confirmCancel ? cancelModalHTML() : ""}`;
  layer.querySelector(".cm-body").scrollTop = scroll;
  tick();
}

// Live countdowns and progress bars.
function tick() {
  if (!app) return;
  const now = app.adapter.clockMs();
  for (const el of app.layer.querySelectorAll("[data-prime-due]")) {
    const left = now == null ? null : Number(el.dataset.primeDue) - now;
    el.textContent = left == null ? "soon" : left <= 0 ? "now" : `in ${formatCountdown(left)}`;
  }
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
  app.notice = "";
  if (what === "close") return closeCartMart();
  if (what === "view") { app.view = b.dataset.v; app.welcome = false; render(); app.layer.querySelector(".cm-body")?.scrollTo?.(0, 0); return; }
  // ---- Prime ----
  if (what === "prime-join") {
    if (app.placing) return;
    app.placing = true; render();
    return app.adapter.prime("join");
  }
  if (what === "prime-ask") { app.confirmCancel = true; return render(); }
  if (what === "prime-keep") { app.confirmCancel = false; sound.raiseChime?.(); return render(); }
  if (what === "prime-cancel") {
    if (app.placing) return;
    app.placing = true; render();
    return app.adapter.prime("cancel");
  }
  if (what === "survey-why") { app.survey.why = b.dataset.v; return render(); }
  if (what === "survey-score") { app.survey.score = Number(b.dataset.v); return render(); }
  if (what === "survey-send") {
    const s = app.survey;
    if (!s.why || !s.score || !String(s.stay || "").trim()) { app.error = "Please answer all 3 questions. It's mandatory. We're sorry. 😢"; return render(); }
    if (app.placing) return;
    app.placing = true; render();
    return app.adapter.prime("survey", { why: s.why, score: s.score, stay: s.stay });
  }
  if (what === "personal") {
    try { localStorage.setItem(PERSONAL_KEY, b.dataset.v); } catch { /* storage blocked */ }
    app.category = "All"; // the current category may have no items left
    return render();
  }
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
    // A full cart (CART_MAX_LINES different items) takes no new lines; the price always matches the cart.
    if (!app.cart.has(key) && app.cart.size >= CART_MAX_LINES) { app.notice = `Your cart holds up to ${CART_MAX_LINES} different items. Check out, then shop some more.`; return render(); }
    app.cart.set(key, Math.min(CART_MAX_QTY, (app.cart.get(key) || 0) + 1));
    render();
    const badge = app.layer.querySelector(".cm-badge");
    badge?.classList.remove("pop"); void badge?.offsetWidth; badge?.classList.add("pop");
    return;
  }
  if (what === "qty") {
    const n = (app.cart.get(b.dataset.key) || 0) + Number(b.dataset.d);
    if (n <= 0) app.cart.delete(b.dataset.key); else app.cart.set(b.dataset.key, Math.min(CART_MAX_QTY, n));
    return render();
  }
  if (what === "remove") { app.cart.delete(b.dataset.key); return render(); }
  if (what === "checkout") {
    if (app.placing || !app.cart.size) return;
    app.placing = true;
    sent = { key: cartKey(), at: Date.now() };
    render();
    app.adapter.checkout(cartLines());
  }
}

function onInput(event) {
  if (app && event.target.matches("[data-survey]")) { app.survey[event.target.dataset.survey] = event.target.value; return; }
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

// The delivery drone's propeller buzz (Jason, 2026-12-04). It follows the 3.4 s flight in cartmart.css
// (cmDroneVisit): in from the right, louder as it arrives, a hover, then fading out to the left; the pitch
// drops a little as it goes, like a passing drone.
export function playDroneBuzz() {
  sound.unlock?.();
  if (!sound.ready()) return;
  const ctx = sound.ctx, t0 = ctx.currentTime + 0.02;
  const arrive = t0 + 1.2, leave = t0 + 2.3, gone = t0 + 3.4;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(0.07, arrive);
  out.gain.setValueAtTime(0.07, leave);
  out.gain.exponentialRampToValueAtTime(0.0001, gone);
  let dest = out;
  if (ctx.createStereoPanner) {
    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(0.8, t0); pan.pan.linearRampToValueAtTime(0, arrive);
    pan.pan.setValueAtTime(0, leave); pan.pan.linearRampToValueAtTime(-0.9, gone);
    out.connect(pan); dest = pan;
  }
  dest.connect(sound.master);
  const tone = ctx.createBiquadFilter(); tone.type = "lowpass"; tone.frequency.value = 1600; tone.Q.value = 0.7;
  // The blades: a fast flutter on the volume
  const flutter = ctx.createGain(); flutter.gain.value = 0.65;
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  lfo.frequency.value = 38; depth.gain.value = 0.35; lfo.connect(depth).connect(flutter.gain);
  tone.connect(flutter).connect(out);
  const oscs = [[1, "sawtooth"], [1.012, "sawtooth"], [2, "square"]].map(([m, type]) => {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(240 * m, t0); o.frequency.linearRampToValueAtTime(220 * m, arrive);
    o.frequency.setValueAtTime(220 * m, leave); o.frequency.linearRampToValueAtTime(200 * m, gone);
    const g = ctx.createGain(); g.gain.value = m === 2 ? 0.25 : 0.5;
    o.connect(g).connect(tone);
    return o;
  });
  for (const o of [...oscs, lfo]) { o.start(t0); o.stop(gone + 0.05); }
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
        ${lines.flatMap((l) => (l.aftermarket || []).map((am) => `<div class="cm-aftermarket" data-no-tint><span class="cm-am-by">✦ Aftermarket</span>${escapeHtml(aftermarketLine(l.name, am, WEAPONS[catalogItem(l.id)?.weapon])).replace("Amp ×1.2", "<span class=\"cm-am-amp\">Amp ×1.2</span>").replace("×1.5", "<span class=\"cm-am-mult\">×1.5</span>")}</div>`)).join("")}
        <p>Delivered with love by <b>Cart Mart Drone #${droneNo}</b>${name ? ` to <b>${escapeHtml(name)}</b>` : ""}. ${CHEER[droneNo % CHEER.length]} ✨</p>
        <p class="cm-deliv-fine">It's in your Equipment now.<br>Please rate your drone ★★★★★ (it has feelings).</p>
        <button type="button" class="cm-buy" data-ok>Yay! 🎉</button>
      </div>
    </div>`;
  document.body.append(layer);
  // DING DONG plays as the words pop up (2 s in; at once with calmer effects). The drone buzzes in first.
  const calm = document.body.classList.contains("reduced");
  if (!calm) playDroneBuzz();
  playDingDong(calm ? 0.05 : 2.0);
  const close = () => { layer.classList.add("closing"); setTimeout(() => layer.remove(), 250); onDone(); };
  layer.querySelector("[data-ok]").addEventListener("click", close);
  return close;
}
