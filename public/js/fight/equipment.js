// The Equipment tab and Cart Mart: wearing, holsters, the Mech slot, orders, Explore Features' shopping.
// Split out of main.js (2026-11-29) so each part of the fight screen is its
// own smaller file; the code itself is unchanged.
import { QUICK_CHANGE_SECONDS, ownsAbility, checkBonus } from "../engine/abilities.js";
import { ARMOR_SLOTS, SLOT_NAMES, armorTrack } from "../engine/armor.js";
import { gearMoveOf } from "../engine/gearmove.js";
import { Combat } from "../engine/combat.js";
import { ARMOR_RULES, ATTACHMENTS, ATTACHMENT_FITS, MAX_ATTACHMENTS, WEAPONS } from "../engine/config.js";
import { clockMs, formatCountdown, gameDate, isBirthday } from "../engine/playclock.js";
import { SELL_FEE, discardItem, sellItem, sellProfit, sellValue, CARRY_SLOTS, HOLSTER_NAMES, needsRepair, repairCost, repairItem, attachTo, attachmentsOf, catalogItem, deliverDue, detachFrom, gunStatsOf, holsteredGuns, placeOrder, primeAction, primeBill, slotFits, wearItem, wornArmor, wornItems } from "../engine/shop.js";
import { armorChipsHTML, cartMartArt, cartMartError, cartMartLogoSVG, cartMartOrderPlaced, cartMartPrimeDone, cartMartRefresh, cartMartWordmark, openCartMart, showDroneDelivery } from "../ui/cartmart.js";
import { escapeHtml } from "../ui/history.js";
import { doubleTap } from "../ui/doubletap.js";
import { dealerSignals } from "../engine/dealersignal.js"; // Signal Hunter: Signal to Noise
import { BM_RULES, placeBmOrder, scheduleDrop, dueDrops, receiveBmOrder, glyph, cleanBmRoom, bmRotate, bmLeave, bmState, bmPlayerRoom, bmPlayerOrders, bmDealer, cheatChance, burnDealer, bmInsight, exposeFake, bmItem } from "../engine/blackmarket.js";
import { aftermarketRolls, aftermarketTags, aftermarketDice, diceText as amDice } from "../engine/aftermarket.js"; // Black Courier: Aftermarket
import { openBlackMarket, blackMarketRefresh, blackMarketError, bmArtURL, showCounterfeit } from "../ui/blackmarket.js";
import { useRule, usable, useTargets, useItem, COUPON_DISCOUNT } from "../engine/itemuse.js";
import { MANDELA, mandelaPool, mandelaSwap } from "../engine/mandela.js";
import { NPC, canGive, giveable, giveMax, giveTargets, giveThing } from "../engine/give.js"; // Give (Charm 5)
import { ATTRIBUTE_COLORS } from "../ui/attrcolors.js";
import { COURIER, canFence, canExchange, fenceValue, fenceItem, exchange } from "../engine/courier.js";
import { checkTotal } from "../engine/dice.js";
import { POCKET_SLOTS, pocketFits, colorName } from "../engine/shop.js";
import { hasPockets } from "../engine/couriertricks.js"; // Smuggler's Pockets
import { isCybernetic, installedCybernetics } from "../engine/cybernetics.js";
import { skillForRolls, corePenalty } from "../engine/rules.js";
import { resultKind } from "../ui/resulttext.js";
import { confirmBox, showNotice, openModal, createPlayerPopups } from "../ui/playerui.js";
import { sound } from "../ui/sound.js";
import { renderSheet, sheetUnit } from "./sheet.js";
import { $, ENCOUNTER, app, combat, guest, host, isMine, lobbyClient, map, mirrorShop, playClock, playerViewOf, readRoster, writeRoster, roller, PRACTICE } from "../main.js";
// ---------- Equipment tab and Cart Mart ----------
// A player shops for their own character (the GM's computer runs the order).
// Explore Features: each fighter starts with 100 Karma to try Cart Mart, and
// deliveries run on the real clock, so the whole thing can be tried alone.
export const exploreShop = () => !guest && !ENCOUNTER && !PRACTICE; // practice: no shop, no Explore Karma
// Explore Features only (Jason, 2026-11-28: "to test guns"): every fighter
// has 9,999 Karma and every delivery takes 5 seconds. Real games (lobby,
// encounters, players' phones) never come through here.
export const EXPLORE_KARMA = 9999;
export const EXPLORE_DELIVERY_MS = 5000;
export function exploreFund(c) {
  if (!c || !exploreShop()) return;
  // Explore Features: some Yomi to try the Black Market with (also for fighters funded before it existed).
  if (!c.yomiUnlocked) { c.yomi = BM_RULES.exploreYomi; c.yomiUnlocked = true; }
  if (c.exploreFunded) return;
  c.karma = EXPLORE_KARMA;
  c.exploreFunded = true;
}
export function myShopper(c) {
  if (guest) {
    const me = lobbyClient?.character;
    if (!me || (c && !isMine(c))) return null;
    // Mid-fight the fighter is the up-to-date copy (armor broken this fight).
    return app.fightLive && c ? c : me;
  }
  return exploreShop() ? c : null;
}
// Armor and holsters can be changed any time, mid-fight too (Jason,
// 2026-11-28, changing the earlier between-fights rule: "If guns are
// delivered mid fight, the character should be able to draw them and use
// them in that fight. It's silly but that's a very Vector feel."). The one
// limit: a gun in a hand, or the one this fighter's action is using, stays put.
export const canChangeArmor = () => (guest ? Boolean(lobbyClient) : exploreShop());
export function gunBusyError(unit, slot, uid) {
  if (!unit) return null;
  const busy = (u) => u && ((unit.hands || []).includes(u) || unit.action?.gunUid === u);
  return busy(unit.character.worn?.[slot]) || busy(uid) ? "That gun is in use right now (in a hand or mid-shot)." : null;
}
// The fighter whose sheet this is, when they're in a running fight.
export function fightingUnit() {
  if (combat.state.status !== "running") return null;
  if (guest) return app.fightLive && guest.seat ? combat.unit(guest.seat) : null;
  return sheetUnit() || null;
}
// Armor mid-fight: 10 s, or 5 s with Quick Change (Ability).
export const armorSeconds = (c) => (ownsAbility(c, "quick-change") ? QUICK_CHANGE_SECONDS : ARMOR_RULES.changeSeconds);
export function changeArmor(slot, uid) {
  if (!canChangeArmor()) return;
  // A Mech is climbed into (Enter Mech), not put on, during a fight.
  if (slot === "mech" && fightingUnit()) {
    showNotice("Mid-fight", "During a fight, use Enter Mech (next to an empty Mech) and Exit Mech. The Mech you wear here is the one you start the next fight in.", "#ffcf42");
    return;
  }
  // Armor mid-fight: 10 s, all Recovery, on this fighter's turn (Jason,
  // 2026-11-28). Holsters stay instant.
  const fighting = ARMOR_SLOTS.includes(slot) ? fightingUnit() : null;
  if (fighting) {
    const p = combat.state.pending;
    const secs = armorSeconds(fighting.character);
    if (p?.type !== "decision" || p.unitId !== fighting.id) {
      showNotice("Wait for your turn", `Putting on or taking off armor takes ${secs} seconds, so it's an action: do it when ${fighting.character.name}'s Decision is full.`, "#ffcf42", fighting.character.name);
      return;
    }
    const item = uid && (fighting.character.items || []).find((i) => i.uid === uid);
    const worn = fighting.character.worn?.[slot] && (fighting.character.items || []).find((i) => i.uid === fighting.character.worn[slot]);
    confirmBox({
      kicker: `${secs} seconds${secs < ARMOR_RULES.changeSeconds ? " (Quick Change)" : ""}`,
      title: item ? `Put on the ${item.name}?` : `Take off the ${worn?.name || "armor"}?`,
      text: `⚠️ This uses your turn and takes ${secs} seconds. It all counts as Recovery: you can't stop partway, and any hit on you meanwhile counts ×2. The armor ${item ? "protects you" : "comes off"} once the ${secs} seconds are up.`,
      yes: item ? "Put it on" : "Take it off", no: "Not now", color: "#ffcf42",
      onYes: () => {
        const result = combat.choose(fighting.id, { id: "armor", slot, uid: uid || null });
        if (result && result.ok === false) showNotice("Couldn't change armor", result.error, "#ff3fa4");
        app.sel = null; app.sig = "";
        if ($("cabinet").classList.contains("open")) renderSheet();
      },
    });
    return;
  }
  if (guest) { lobbyClient.equip(slot, uid); return; }
  const unit = sheetUnit();
  const c = unit?.character;
  const busy = gunBusyError(unit, slot, uid);
  if (busy) { combat.log(busy, { kind: "warn" }); return; }
  if (c && wearItem(c, slot, uid).ok) { app.sig = ""; renderSheet(); }
}
// Repairs (Jason): pay 25%, a drone swaps it for a new one (normal delivery).
export function repairGear(uid) {
  if (!canChangeArmor()) return;
  if (fightingUnit()) { showNotice("Between fights", "Repairs happen between fights.", "#ffcf42"); return; }
  if (guest) { lobbyClient.equip(null, null, { repair: uid }); return; }
  const c = sheetUnit()?.character;
  const result = c ? repairItem(c, uid, shopClockMs() ?? Date.now(), exploreShop() ? { fixedDeliveryMs: EXPLORE_DELIVERY_MS } : {}) : { ok: false, error: "No character." };
  if (!result.ok) { showNotice("Couldn't repair it", result.error, "#ff3fa4"); return; }
  showNotice("Repair ordered", `A Cart Mart drone took it away. A new one is on its way (${result.cost} Karma).`, "#3ee0b8");
  refreshEquipment();
}
// Sell (half price, minus the fee) or Discard an item you own (between fights).
export function sellGear(ref, discard = false) {
  if (!canChangeArmor()) return;
  if (fightingUnit()) { showNotice("Between fights", "Sell or discard things between fights.", "#ffcf42"); return; }
  const c = guest ? lobbyClient?.character : sheetUnit()?.character;
  const item = (c?.items || []).find((i) => (i.uid && i.uid === ref) || (!i.uid && i.catalogId === ref));
  if (!item) return;
  const one = item.ammo ? `${item.amount} ${item.name}` : item.name;
  const go = () => {
    if (guest) { lobbyClient.equip(null, null, discard ? { discard: ref } : { sell: ref }); return; }
    const r = discard ? discardItem(c, ref) : sellItem(c, ref);
    if (!r.ok) { showNotice("Couldn't do that", r.error, "#ff3fa4"); return; }
    if (!discard) sound.raiseChime?.();
    refreshEquipment();
  };
  // Two prompts (Jason, 2026-11-30: "so you don't accidently discard your
  // rocket launcher"); the second waits for the first to close.
  const again = (opts) => setTimeout(() => confirmBox(opts), 250);
  if (discard) {
    confirmBox({ kicker: "discard", title: `Throw away the ${one}?`, text: "It's gone for good. You get nothing back.", yes: "Discard", no: "Keep it", color: "#ff3fa4", safe: true,
      onYes: () => again({ kicker: "are you sure?", title: `Really throw away the ${one}?`, text: "This can't be undone.", yes: "Yes, throw it away", no: "No, keep it", color: "#ff3fa4", safe: true, onYes: go }) });
  } else {
    const value = sellValue(item);
    confirmBox({ kicker: "sell", title: `Sell the ${one}?`, text: `${needsRepair(item) ? "It's broken: a quarter of its price" : "Half its price"} is ${value} Karma, minus Cart Mart's ${SELL_FEE} Karma fee: you get ${value - SELL_FEE} Karma.`, yes: `Sell for ${value - SELL_FEE} Karma`, no: "Keep it", color: "#4ade80",
      onYes: () => again({ kicker: "are you sure?", title: `Really sell the ${one}?`, text: "A drone takes it away. You can't buy it back at this price.", yes: "Yes, sell it", no: "No, keep it", color: "#4ade80", onYes: go }) });
  }
}

// Gun attachments: on or off between fights (Jason: "attached to or taken
// off ... out of combat").
export function changeAttachment(uid, id, remove = false) {
  if (!canChangeArmor()) return;
  if (fightingUnit()) { showNotice("Between fights", "Attachments go on or come off between fights.", "#ffcf42"); return; }
  if (guest) { lobbyClient.equip(null, null, { attach: { uid, id, remove: Boolean(remove) } }); return; }
  const c = sheetUnit()?.character;
  const result = c ? (remove ? detachFrom(c, uid, id) : attachTo(c, uid, id)) : { ok: false, error: "No character." };
  if (!result.ok) { showNotice("Couldn't do that", result.error, "#ff3fa4"); return; }
  app.sig = "";
  renderSheet();
}
// Encounter (GM side): a player changes armor or holsters mid-fight. The
// party roster is the record; the seated fighter gets the change at once.
export function fightEquip(playerId, message) {
  const roster = readRoster();
  const rc = roster[playerId];
  if (!rc) return host.toPlayers({ type: "shop-error", text: "No character found for you." }, playerId);
  const unitId = Object.keys(ENCOUNTER.seats || {}).find((u) => ENCOUNTER.seats[u] === playerId);
  const unit = unitId && combat.unit(unitId);
  // Repairs: between fights only.
  if (message.repair) {
    if (unit && combat.state.status === "running") return host.toPlayers({ type: "shop-error", text: "Repairs happen between fights." }, playerId);
    const r = repairItem(rc, message.repair, clockMs(playClock));
    if (!r.ok) return host.toPlayers({ type: "shop-error", text: r.error }, playerId);
    writeRoster(roster);
    mirrorShop(playerId, rc);
    return host.toPlayers({ type: "shop-update", character: playerViewOf(rc) }, playerId);
  }
  // Sell and Discard: between fights only.
  if (message.sell || message.discard) {
    if (unit && combat.state.status === "running") return host.toPlayers({ type: "shop-error", text: "Sell or discard things between fights." }, playerId);
    const r = message.sell ? sellItem(rc, message.sell) : discardItem(rc, message.discard);
    if (!r.ok) return host.toPlayers({ type: "shop-error", text: r.error }, playerId);
    writeRoster(roster);
    mirrorShop(playerId, rc);
    return host.toPlayers({ type: "shop-update", character: playerViewOf(rc) }, playerId);
  }
  // Attachments: between fights only.
  if (message.attach) {
    if (unit && combat.state.status === "running") return host.toPlayers({ type: "shop-error", text: "Attachments go on or come off between fights." }, playerId);
    const a = message.attach;
    const r = a.remove ? detachFrom(rc, a.uid, a.id) : attachTo(rc, a.uid, a.id);
    if (!r.ok) return host.toPlayers({ type: "shop-error", text: r.error }, playerId);
    writeRoster(roster);
    mirrorShop(playerId, rc);
    return host.toPlayers({ type: "shop-update", character: playerViewOf(rc) }, playerId);
  }
  const busy = gunBusyError(unit, message.slot, message.uid || null);
  if (busy) return host.toPlayers({ type: "shop-error", text: busy }, playerId);
  // Seated fighters change armor as a 10 s action, not from here.
  if (unit && ARMOR_SLOTS.includes(message.slot)) return host.toPlayers({ type: "shop-error", text: `Armor takes ${armorSeconds(unit.character)} seconds mid-fight: do it on your turn.` }, playerId);
  const result = wearItem(rc, message.slot, message.uid || null);
  if (!result.ok) return host.toPlayers({ type: "shop-error", text: result.error }, playerId);
  writeRoster(roster);
  mirrorShop(playerId, rc);
  host.toPlayers({ type: "shop-update", character: playerViewOf(rc) }, playerId);
}
export function shopClockMs() {
  if (guest) return lobbyClient?.clockMs ?? null;
  if (playClock) return clockMs(playClock);
  return Date.now();
}
// A Mech item's line: armor left and rockets loaded.
export function mechText(i) {
  const pts = i.points || [];
  const intact = pts.filter((p) => !p.broken).length;
  return `Mech · armor ${intact}/${pts.length} · ${i.rockets ?? 0}/15 rockets (Mech Rockets load at Begin Combat)`;
}

const cyberText = (id) => String(bmItem(id)?.text || "").replace(/\s*Permanent\.$/, "");
export function equipmentHTML(c) {
  const shopper = myShopper(c);
  const view = shopper || c;
  if (shopper && exploreShop()) exploreFund(shopper);
  const items = view.items || [];
  const orders = [...(view.orders || [])].sort((a, b) => a.arriveAt - b.arriveAt);
  const mine = Boolean(shopper);
  const unlocked = mine && canChangeArmor();
  // Black Market items show their own green pixel picture.
  const art = (i) => { if (i.blackMarket) return `<img class="bm-equip-art" src="${bmArtURL(i.name, 3)}" alt="">`; const cat = i.catalogId && catalogItem(i.catalogId); return cat ? cartMartArt(cat, i.color) : '<span><img class="generic-item-art" src="assets/cartmart/generic-item.png" alt=""></span>'; };
  const label = (i) => `${i.color && catalogItem(i.catalogId)?.colors?.length > 1 ? `${escapeHtml(colorName(i.color))} ` : ""}${escapeHtml(i.name)}`;
  const worn = wornItems(view);
  const wornUids = new Set(Object.values(worn).map((i) => i.uid));
  // Wearing: the four slots. Bought armor has to be put on here.
  const slotRow = (slot) => {
    const i = worn[slot];
    return `<div class="equip-slot ${i ? "on" : ""}"><span class="equip-slot-name">${SLOT_NAMES[slot]}</span>
      ${i ? `${art(i)}<span class="equip-slot-item"><b>${label(i)}</b><span class="cm-pts">${armorChipsHTML(i.points, { broken: true, move: gearMoveOf(i) })}</span></span>
        ${unlocked ? `<button type="button" class="chip-btn" data-unwear="${slot}">Take off</button>` : ""}${i ? repairBtn(i) : ""}`
        : `<span class="equip-empty">nothing worn</span>`}</div>`;
  };
  const track = armorTrack({ ...wornArmor(view), extra: null, six: null });
  const orderLine = track.length
    ? `<div class="equip-track" title="The order a hit meets your armor"><span class="equip-track-label">Hits meet:</span>${armorChipsHTML(track, { broken: true })}<span class="equip-track-then">then ○ Stability, ✕ Core</span></div>`
    : "";
  // Owned but not worn: wearables with a Wear button, then other items.
  // Holsters: two hips. Guns go in here to be drawn in a fight.
  const holstered = holsteredGuns(view);
  const holsteredUids = new Set(Object.values(holstered).map((i) => i.uid));
  const magText = (i) => { const w = gunStatsOf(i); return !w ? "" : `${i.broken ? "⚠️ BROKEN · " : ""}${w.kind === "melee" ? `Melee · ${w.hands === 2 ? "two hands" : "one or two hands"}` : `${w.ammo} · ${i.mag || 0}/${w.magazine} loaded${w.hands === 2 ? " · two hands" : ""}`}`; };
  // Repairs: a Repair button on anything broken (between fights).
  const repairBtn = (i) => (unlocked && !fightingUnit() && needsRepair(i) && repairCost(i) != null ? `<button type="button" class="chip-btn repair" data-repair="${escapeHtml(i.uid)}" title="A drone takes it away; a new one arrives like a fresh order">🔧 Repair · ${repairCost(i)} Karma</button>` : "");
  // Aftermarket (Black Courier): the weapon's buffs, for good.
  const amHTML = (i) => {
    const wp = i.whitePhos ? `<div class="am-tags" data-no-tint><span class="am-star">White Phosphorus</span><span class="am-tag am-wp">No Fire cap</span></div>` : "";
    const tags = aftermarketTags(i.aftermarket);
    if (!tags.length) return wp;
    const base = gunStatsOf(i)?.damageDice || [];
    const dice = (i.aftermarket.dice || i.aftermarket.bigger) && base.length ? `<small class="am-dmg">Damage dice: <s>${amDice(base)}</s> <b>${amDice(aftermarketDice(base, i.aftermarket))}</b></small>` : "";
    return `<div class="am-tags" data-no-tint><span class="am-star">Aftermarket</span>${tags.map((t) => `<span class="am-tag am-${t.key}">${t.text}</span>`).join("")}</div>${dice}${wp}`;
  };
  // Gun attachments (2026-11-29): what's on, and buttons to add or remove
  // one (between fights only).
  const owned = attachmentsOf(view);
  const between = !fightingUnit();
  const attHTML = (i) => {
    const fits = ATTACHMENT_FITS[i.weapon] || [];
    if (!fits.length) return "";
    const on = i.attachments || [];
    const name = (a) => ATTACHMENTS[a].name;
    const buttons = unlocked && between
      ? on.map((a) => `<button type="button" class="chip-btn" data-detach="${escapeHtml(i.uid)}" data-att="${a}">− ${name(a)}</button>`).join("")
        + fits.filter((a) => !on.includes(a) && owned[a] && on.length < MAX_ATTACHMENTS).map((a) => `<button type="button" class="chip-btn go" data-attach="${escapeHtml(i.uid)}" data-att="${a}">+ ${name(a)}</button>`).join("")
      : "";
    return `<div class="equip-attach"><small>🔧 ${on.length ? on.map(name).join(", ") : "no attachments"} · takes ${fits.map(name).join(", ")}</small>${buttons}</div>`;
  };
  // Mid-fight, a gun in a hand (or being fired) can't be taken out.
  const fighter = combat.state.units.find((u) => u.character === c || (c?.id && u.character?.id === c.id));
  const inUse = (uid) => Boolean(fighter && ((fighter.hands || []).includes(uid) || fighter.action?.gunUid === uid));
  const holsterRow = (slot) => {
    const i = holstered[slot];
    return `<div class="equip-slot ${i ? "on" : ""}"><span class="equip-slot-name">${HOLSTER_NAMES[slot]}</span>
      ${i ? `${art(i)}<span class="equip-slot-item"><b>${label(i)}</b><small>${magText(i)}${inUse(i.uid) ? " · in hand" : ""}</small>${attHTML(i)}${amHTML(i)}</span>
        ${unlocked && !inUse(i.uid) ? `<button type="button" class="chip-btn" data-unwear="${slot}">Take out</button>` : ""}${repairBtn(i)}`
        : `<span class="equip-empty">${slot === "back" ? "empty strap" : slot === "sheath" ? "empty sheath" : slot === "bag" ? "no bag" : POCKET_SLOTS.includes(slot) ? "empty pocket" : "empty holster"}</span>`}</div>`;
  };
  // Smuggler's Pockets (Black Courier): a free hidden pocket for a pistol or blade (only the owner sees them).
  const pocketFor = (i) => (hasPockets(view) && pocketFits(i) ? POCKET_SLOTS.find((s) => !holstered[s]) : null);
  // Where a weapon would go: a free hip for pistols, the back strap for long
  // guns, the sheath for the katana.
  const freeSlotFor = (i) => CARRY_SLOTS.find((s) => slotFits(s) === i.slot && !holstered[s]);
  const spare = items.filter((i) => i.uid && !wornUids.has(i.uid) && !holsteredUids.has(i.uid) && i.uid !== view.worn?.mech);
  const other = items.filter((i) => !i.uid);
  const CARRY_WORD = { holster: "Holster", back: "Sling on back", sheath: "Sheathe", bag: "Carry" };
  // Sell (greyed out with "(no profit)" when the fee eats it) and Discard.
  const sellButtons = (i) => {
    if (!unlocked || !between) return ""; // (Give goes here too: one group that wraps on a phone)
    const ref = escapeHtml(i.uid || i.catalogId || "");
    if (!ref) return giveBtn(i);
    const profit = sellProfit(i);
    const sell = profit == null ? ""
      : profit > 0 ? `<button type="button" class="chip-btn sell" data-sell="${ref}" title="${needsRepair(i) ? "Broken: a quarter of the price" : "Half price"}, minus the ${SELL_FEE} Karma fee">Sell · +${profit}</button>`
        : `<span class="sell-off"><button type="button" class="chip-btn sell" disabled>Sell</button><small>(no profit)</small></span>`;
    return `<span class="equip-sell">${giveBtn(i)}${sell}<button type="button" class="chip-btn discard" data-discard="${ref}">Discard</button></span>`;
  };
  const spareRow = (i) => CARRY_WORD[i.slot]
    ? `<div class="equip-item">${art(i)}<span class="equip-slot-item"><b>${label(i)}</b><small>${{ holster: "Hip holster", back: "Back strap", sheath: "Sheath", bag: "Bag" }[i.slot]} · ${magText(i)}</small>${attHTML(i)}${amHTML(i)}</span>
      ${unlocked && freeSlotFor(i) ? `<button type="button" class="chip-btn go" data-wear="${escapeHtml(i.uid)}" data-slot="${freeSlotFor(i)}">${CARRY_WORD[i.slot]}</button>` : ""}${unlocked && pocketFor(i) ? `<button type="button" class="chip-btn go" data-wear="${escapeHtml(i.uid)}" data-slot="${pocketFor(i)}" title="Smuggler's Pockets">Hide</button>` : ""}${repairBtn(i)}${mandelaBtn(i)}${fenceBtn(i)}${sellButtons(i)}</div>`
    : `<div class="equip-item">${art(i)}<span class="equip-slot-item"><b>${label(i)}</b><small>${i.mech ? mechText(i) : SLOT_NAMES[i.slot]}</small>${i.mech ? "" : `<span class="cm-pts">${armorChipsHTML(i.points, { broken: true, move: gearMoveOf(i) })}</span>`}</span>
    ${unlocked ? `<button type="button" class="chip-btn go" data-wear="${escapeHtml(i.uid)}" data-slot="${i.slot}">${i.mech ? "Pilot" : "Wear"}</button>` : ""}${repairBtn(i)}${mandelaBtn(i)}${fenceBtn(i)}${sellButtons(i)}</div>`;
  // Mech (Jason, 2026-11-29): the one you wear is the one you start a fight in.
  const mechItem = items.find((i) => i.uid && i.uid === view.worn?.mech);
  const mechRow = `<div class="equip-slot ${mechItem ? "on" : ""}"><span class="equip-slot-name">Mech</span>
    ${mechItem ? `${art(mechItem)}<span class="equip-slot-item"><b>${label(mechItem)}</b><small>${mechText(mechItem)}</small></span>
      ${unlocked ? `<button type="button" class="chip-btn" data-unwear="mech">Park it</button>` : ""}` : `<span class="equip-empty">no Mech</span>`}</div>`;
  // Use (Jason, 2026-12-06): items with a use get a Use button, between fights*.
  const useBtn = (i) => (mine && between && useRule(i) && useRule(i).between !== false ? `<button type="button" class="chip-btn go" data-use-item="${items.indexOf(i)}" ${usable(i) ? "" : "disabled"}>${isCybernetic(i.blackMarket) ? "Install" : "Use"}</button>` : "");
  // Mandela Catalog (Ghost Eyes): change an item, between fights.
  const mandelaBtn = (i) => (mine && between && ownsAbility(view, MANDELA.id) && mandelaPool(view, i).length ? `<button type="button" class="chip-btn" data-mandela="${items.indexOf(i)}" title="Mandela Catalog">Mandela</button>` : "");
  // Fence (Black Courier): sell it on the Black Market for Yomi.
  const fenceBtn = (i) => (mine && between && canFence(view) && fenceValue(i) ? `<button type="button" class="chip-btn" data-fence="${items.indexOf(i)}" data-name="${escapeHtml(i.name)}" title="Sell on the Black Market">Fence · +${fenceValue(i)} ¥</button>` : "");
  // Give (Charm 5): to another PC or an NPC, outside of combat.
  const giver = mine && giveOpen() && canGive(view);
  const giveBtn = (i) => (giver && giveable(view, i) ? `<button type="button" class="chip-btn give" data-give="item" data-index="${items.indexOf(i)}">Give</button>` : "");
  const charges = (i) => (i.charges != null ? ` · ${i.charges} charge${i.charges === 1 ? "" : "s"}` : "");
  const otherRow = (i) => `<div class="equip-item">${art(i)}<b>${escapeHtml(i.name)}</b><small>${i.ammo ? `${i.amount} round${i.amount === 1 ? "" : "s"}` : i.amount > 1 ? `×${i.amount}` : ""}${charges(i)}${i.kind && i.kind !== "Item" ? ` ${escapeHtml(i.kind)}` : ""}</small>${useBtn(i)}${mandelaBtn(i)}${fenceBtn(i)}${sellButtons(i)}</div>`;
  // The warning (Jason: "There should be a warning to the players about this").
  const lockNote = mine && fightingUnit()
    ? `<div class="equip-lock">⏱️ Mid-fight, putting armor on or taking it off takes <b>${armorSeconds(fightingUnit().character)} seconds</b> per piece. It uses your turn and counts as Recovery (hits on you are ×2). Holstering a gun is instant.</div>`
    : "";
  // Armor (Jason, 2026-11-29): the Wearing slots wait until there is armor.
  const hasArmor = items.some((i) => i.uid && Array.isArray(i.points) && i.points.length && !i.weapon && !i.mech) || ARMOR_SLOTS.some((s) => worn[s]);
  // Karma, big and green at the top (Jason, 2026-11-29).
  return `<div class="karma-hero" aria-label="Karma ${view.karma || 0}"><span class="karma-label">Karma</span><b class="karma-value">${(view.karma || 0).toLocaleString()}</b>${giver && view.karma >= 1 ? `<button type="button" class="chip-btn" data-give="karma">Give Karma</button>` : ""}${exploreShop() ? "<small>Explore Features only: every fighter has 9,999 Karma and deliveries take 5 seconds.</small>" : ""}</div>
    ${shopper ? `<button type="button" class="cm-shop-btn" data-shop>${cartMartLogoSVG(64)}<span>${cartMartWordmark()}<small>Shop Cart Mart · drone delivery to wherever you are!</small></span></button>` : ""}
    ${orders.length ? `<div class="equip-head">On the way</div>${orders.map((o) => `<div class="equip-order"><span><span class="cm-heli">🚁</span> ${o.lines.map((l) => `${l.color ? `${escapeHtml(colorName(l.color))} ` : ""}${escapeHtml(l.name)}${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(", ")}</span><span data-eta-arrive="${o.arriveAt}">…</span></div>`).join("")}` : ""}
    ${hasArmor ? `<div class="equip-head">Wearing</div>
    ${lockNote}
    <div class="equip-slots">${ARMOR_SLOTS.map(slotRow).join("")}</div>` : ""}
    ${orderLine}
    ${(() => {
      // A carry slot shows only once something could go in it (Jason,
      // 2026-11-29): something's in it, or a weapon you own fits it.
      const fits = new Set(items.filter((i) => i.uid && i.weapon && !i.thrown).map((i) => i.slot));
      const shown = CARRY_SLOTS.filter((s) => !POCKET_SLOTS.includes(s) && (holstered[s] || fits.has(slotFits(s))));
      return shown.length ? `<div class="equip-head">Holsters</div><div class="equip-slots">${shown.map(holsterRow).join("")}</div>` : "";
    })()}
    ${hasPockets(view) ? `<div class="equip-head">Hidden pockets</div><div class="equip-slots">${POCKET_SLOTS.map(holsterRow).join("")}</div><small class="fine">Smuggler's Pockets: one pistol or blade each. No search finds them, and drawing from one takes half the time.</small>` : ""}
    ${(() => {
      // Cybernetics (2026-12-06): installed for good; the Black Market picture and what it does.
      const list = installedCybernetics(view);
      return list.length ? `<div class="equip-head">Cybernetics</div><div class="equip-list">${list.map((x) => `<div class="equip-item cyber-item"><img class="bm-equip-art" src="${bmArtURL(x.name, 3)}" alt=""><b>${escapeHtml(x.name)}${x.count > 1 ? ` ×${x.count}` : ""}</b><small>${escapeHtml(cyberText(x.id))}</small></div>`).join("")}</div>` : "";
    })()}
    ${items.some((i) => i.mech) ? `<div class="equip-head">Mech</div><div class="equip-slots">${mechRow}</div>` : ""}
    ${spare.length ? `<div class="equip-head">Owned · not worn</div><div class="equip-list">${spare.map(spareRow).join("")}</div>` : ""}
    ${other.length ? `<div class="equip-head">Other items</div><div class="equip-list">${other.map(otherRow).join("")}</div>` : ""}
    ${blackMarketHTML(view, shopper)}
    `;
}
// Near the bottom (Jason, 2026-12-01): the Yomi count, in IBM green, once the
// GM has given some; and the Black Market, once the party has unlocked it.
const bmOpenFor = (view) => (guest ? Boolean(lobbyClient?.character?.blackMarket) : exploreShop()) && Boolean(view);
function blackMarketHTML(view, shopper) {
  const yomi = view?.yomiUnlocked ? `<div class="yomi-line" aria-label="Yomi ${view.yomi || 0}">¥ΘΜΙ :: ${(view.yomi || 0).toLocaleString()}</div>` : "";
  const give = shopper && view.yomiUnlocked && view.yomi >= 1 && giveOpen() && canGive(view) ? `<div class="gm-row" style="justify-content:flex-start;margin-top:6px"><button type="button" class="chip-btn" data-give="yomi">Give Yomi</button></div>` : "";
  const door = shopper && bmOpenFor(view) ? `<button type="button" class="bm-open" data-blackmarket>░▒▓ ßĿΛСҜ МΛЯҜΣΓ ▓▒░ <small>${glyph("connect")}</small></button>` : "";
  // Exchange Rate (Black Courier): Karma ⇄ Yomi, 250 to 1.
  const mine = guest ? lobbyClient?.character : sheetUnit()?.character;
  const swap = view && canExchange(view) && view === mine
    ? `<div class="gm-row" style="justify-content:flex-start;gap:6px;flex-wrap:wrap"><button type="button" class="chip-btn" data-exchange="yomi">${COURIER.karmaPerYomi} Karma → 1 ¥</button><button type="button" class="chip-btn" data-exchange="karma">1 ¥ → ${COURIER.karmaPerYomi} Karma</button></div>` : "";
  return yomi + give + swap + door;
}
// Fence and Exchange Rate: the GM's computer does it (Explore Features: here).
export function courierAct(op, args) {
  if (op === "fence" && doubleTap("fence")) return; // the next identical item slides into its place
  if (guest) { lobbyClient.bmTell({ type: "courier", op, ...args }); return; }
  const c = sheetUnit()?.character;
  if (!c) return;
  const result = op === "fence" ? fenceItem(c, args.index, args.name) : exchange(c, args.dir, 1);
  if (!result.ok) { showNotice(op === "fence" ? "Fence" : "Exchange Rate", result.error, "#ff3fa4"); return; }
  itemUsed({ name: op === "fence" ? "Fence" : "Exchange Rate", text: op === "fence" ? `Sold the ${result.name} for ${result.yomi} Yomi.` : result.text });
}
export function openBlackMarketFor() {
  const c = sheetUnit()?.character;
  const shopper = myShopper(c);
  if (!shopper) return;
  exploreFund(shopper);
  if (guest) {
    openBlackMarket({
      character: () => lobbyClient?.character,
      buy: (itemId) => lobbyClient.bmBuy(itemId),
      insight: (dealer, attr) => lobbyClient.bmInsight(dealer, attr),
      burn: (dealer) => lobbyClient.bmBurn(dealer),
      opened: () => lobbyClient.bmOpen(),
      closed: () => lobbyClient.bmClose(),
    });
    return;
  }
  // Explore Features: no GM; this page keeps the dealers and plays the GM's part.
  bmRotate(shopper, exploreRoom, Date.now());
  openBlackMarket({
    character: () => exploreBmView(shopper),
    buy: (itemId) => {
      const result = placeBmOrder(shopper, exploreRoom, itemId, Date.now(), Math.random, partyAftermarket(shopper));
      if (result.ok) { blackMarketRefresh(); refreshEquipment(); } else blackMarketError(result.error);
    },
    insight: (dealer, attr) => exploreInsight(shopper, dealer, attr),
    burn: (dealer) => { burnDealer(exploreRoom, dealer); blackMarketRefresh(); },
    closed: () => bmLeave(shopper, Date.now()),
  });
}
// ---- Explore Features: the Black Market with no GM ----
const exploreRoom = Object.assign(cleanBmRoom(null), { milestones: BM_RULES.mechMilestone }); // Mechs listed too
// What a player's phone would get from the GM (see LobbyHost.bmView).
function exploreBmView(c) {
  bmState(c, exploreRoom, Date.now());
  const known = {};
  for (const name of new Set([...Object.keys(c.bm.reads).filter((n) => c.bm.reads[n].ok), ...Object.keys(c.bm.known || {})])) known[name] = { honesty: bmDealer(name).honesty, cheat: Math.round(cheatChance(c, name)) };
  return { ...c, bmOrders: bmPlayerOrders(c.bmOrders), bmRoom: bmPlayerRoom(exploreRoom), bmKnown: known, bmSignals: dealerSignals(c, exploreRoom) };
}
// Insight with no GM: the same check popup, rolled here.
let explorePopups = null;
function exploreInsight(c, dealer, attr) {
  const skill = attr === "INT" ? "Psychology" : "Intuition";
  const dc = exploreRoom.difficulty[dealer]?.total;
  if (!dc || c.bm.reads[dealer]) return;
  c.attributes[attr].visible = true;
  let current = null;
  explorePopups ||= createPlayerPopups({
    getCharacter: () => current?.c,
    getRoller: () => roller,
    lobby: {
      sendCheckResult: (id, values, throws, manual, extra) => {
        const k = current;
        if (!k) return;
        const total = manual ?? checkTotal({ results: values, skill: skillForRolls(k.c, k.skill), corePenalty: extra?.exertion ? Math.min(0, corePenalty(k.c)) : corePenalty(k.c), modifier: checkBonus(k.c, values, { sevens: (throws || []).flat().filter((v) => v === 7).length }) }).total;
        bmInsight(k.c, k.dealer, resultKind(total, k.dc));
        current = null;
        blackMarketRefresh();
      },
      spendReverence: () => {},
    },
  });
  current = { c, dealer, skill, dc };
  explorePopups.onCheck({ id: `insight-${Date.now()}`, attr, skill, dc, text: `Insight: read @${dealer} before you buy.`, self: true, kicker: "Insight", quiet: true });
}
// Explore Features: no GM, so the dealer drops it 5 seconds later, somewhere close.
setInterval(() => {
  if (!exploreShop()) return;
  for (const u of combat.state.units) {
    const now = Date.now();
    for (const o of (u.character.bmOrders || []).filter((x) => x.status === "placed" && now - x.placedAt >= BM_RULES.exploreTellMs)) {
      scheduleDrop(o, { time: "now", place: "the dumpster behind you", minutes: 1 }, now - 60000);
      dueDrops(u.character, now);
      const got = receiveBmOrder(u.character, o);
      sound.raiseChime?.();
      const says = bmDealer(o.dealer)?.says;
      showNotice(`ßĿΛСҜ МΛЯҜΣΓ :: ${o.name}`, `${says ? `@${o.dealer}: "${says}" ` : ""}Explore Features: dropped in the dumpster behind you. ${got.outcome === "ghost" ? "Nobody shows. The drop spot is empty. The Yomi is gone." : got.outcome === "snitch" ? `It's in your inventory. Then someone talked: Vector Score −${got.vectorDrop}%.` : "It's in your inventory."}`, "#3ce15f", u.character.name);
      blackMarketRefresh();
      refreshEquipment();
    }
  }
}, 1000);
// Live delivery countdowns on the Equipment tab.
setInterval(() => {
  const els = document.querySelectorAll("#sheetBody [data-eta-arrive]");
  if (!els.length) return;
  const now = shopClockMs();
  const running = guest ? lobbyClient?.clock?.running : playClock ? playClock.runningSince != null : true;
  for (const el of els) {
    const left = now == null ? null : Number(el.dataset.etaArrive) - now;
    el.textContent = left == null ? "waiting for the GM" : left <= 0 ? "arriving!" : `${formatCountdown(left)}${running ? "" : " · clock paused"}`;
  }
}, 500);
export function openShop() {
  const c = sheetUnit()?.character;
  const shopper = myShopper(c);
  if (!shopper) return;
  exploreFund(shopper);
  openCartMart({
    character: () => (guest ? lobbyClient?.character : shopper),
    fixedDeliverySeconds: exploreShop() ? EXPLORE_DELIVERY_MS / 1000 : null,
    // Campaign: the weapons the lottery has put on sale. Explore Features: all.
    stock: () => {
      const c = guest ? lobbyClient?.character : null;
      return Array.isArray(c?.shopStock) ? { ids: new Set(c.shopStock), fresh: new Set(c.shopNew || []) } : null;
    },
    clockMs: shopClockMs,
    // Is it the shopper's birthday (in-game date)? Only in a game room.
    birthday: () => {
      const c = guest ? lobbyClient?.character : null;
      const ms = shopClockMs();
      return Boolean(c?.birthday && lobbyClient?.clock && ms != null && isBirthday(c.birthday, gameDate(lobbyClient.clock.startDate, ms)));
    },
    clockRunning: () => (guest ? Boolean(lobbyClient?.clock?.running) : true),
    checkout: (cart) => {
      if (guest) return lobbyClient.buy(cart);
      const result = placeOrder(shopper, cart, Date.now(), undefined, { fixedDeliveryMs: EXPLORE_DELIVERY_MS, coupon: shopper.coupon ? COUPON_DISCOUNT : 0, aftermarket: partyAftermarket(shopper) });
      if (result.ok) { delete shopper.coupon; cartMartOrderPlaced(result.orders); refreshEquipment(); }
      else cartMartError(result.error);
    },
    prime: (action, answers) => {
      if (guest) return lobbyClient.prime(action, answers);
      const result = primeAction(shopper, { action, answers }, Date.now());
      if (result.ok) { cartMartPrimeDone(action); refreshEquipment(); }
      else cartMartError(result.error);
    },
  });
}
export function refreshEquipment() {
  app.sig = "";
  if ($("cabinet").classList.contains("open") && app.sheetTab === "equipment") renderSheet();
  cartMartRefresh();
}
// A delivery: the drone card shows right away, even mid-fight (Jason, 2026-11-28).
export function droneArrived(orders, name) {
  sound.unlock?.();
  showDroneDelivery(orders, name);
  refreshEquipment();
}
// Explore Features: deliver orders on the real clock.
setInterval(() => {
  if (!exploreShop()) return;
  for (const u of combat.state.units) {
    const bill = primeBill(u.character, Date.now());
    if (bill.charged || bill.lapsed) refreshEquipment();
    const done = deliverDue(u.character, Date.now());
    if (done.length) droneArrived(done, u.character.name);
  }
}, 1000);

// Explore Features: sample hits that show the multiplier slams at every size.

// ---------- Using items (Jason, 2026-12-06; engine/itemuse.js) ----------
// Confirm, pick who or what it's for, then the GM's computer applies it
// (Explore Features: this page does).
const ask = ({ kicker, title, text = "", color = "#4ade80", buttons }) => new Promise((resolve) => {
  const esc = escapeHtml;
  const { layer, close } = openModal(`<div class="confirm-card pop-in" style="--attr:${color}" role="dialog" aria-label="${esc(title)}">
    <div class="kicker">${esc(kicker)}</div><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ""}
    <div class="${buttons.length > 2 ? "use-pick" : "confirm-actions"}">${buttons.map((b, i) => `<button class="menu-btn${b.primary ? " primary" : ""}" data-i="${i}" type="button">${esc(b.label)}</button>`).join("")}</div></div>`, { onClose: () => resolve(undefined) });
  layer.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("click", () => { const v = buttons[Number(b.dataset.i)].value; resolve(v); close(); }));
});
// The party (who it can be for): the room's characters, or Explore's fighters.
function useParty() {
  if (guest) return { party: lobbyClient?.characters || {}, me: lobbyClient?.playerId };
  const mine = sheetUnit();
  const party = Object.fromEntries(combat.state.units.filter((u) => u.team === mine?.team).map((u) => [u.id, u.character]));
  return { party, me: mine?.id };
}
// Give (Jason, 2026-12-23): "Clicking give will bring up a popup for the player to choose a PC or 'Give to an NPC'."
// In a room only while no fight runs (the GM's computer checks too).
const giveOpen = () => (guest ? !app.fightLive : !fightingUnit());
export async function giveAway(what, index) {
  if (!giveOpen()) { showNotice("Not during a fight", "Give things away once the fight is over.", "#ffcf42"); return; }
  const c = guest ? lobbyClient?.character : sheetUnit()?.character;
  const item = what === "item" ? c?.items?.[index] : null;
  if (!canGive(c) || (what === "item" && !giveable(c, item))) return;
  const max = item ? giveMax(item) : Math.floor(c[what] || 0);
  if (max < 1) return;
  const word = item ? item.name : what === "karma" ? "Karma" : "Yomi";
  const { party, me } = useParty();
  const people = giveTargets(party, me), color = ATTRIBUTE_COLORS.CHA;
  const { layer, close } = openModal(`<div class="confirm-card pop-in give-card" style="--attr:${color}" role="dialog" aria-label="Give ${escapeHtml(word)}">
    <div class="kicker">Give</div><h2>${item && max === 1 ? `Give the ${escapeHtml(word)} to…` : `Give ${escapeHtml(word)} to…`}</h2>
    ${max > 1 ? `<label class="give-amount">How many? <input type="number" inputmode="numeric" min="1" max="${max}" step="1" value="${item && !item.ammo ? 1 : ""}" placeholder="1 to ${max.toLocaleString("en-US")}"><small>You have ${max.toLocaleString("en-US")}.</small></label>` : ""}
    <p class="give-error" role="alert" hidden></p>
    <div class="use-pick">${people.map((p) => `<button class="menu-btn primary" data-to="${escapeHtml(p.id)}" type="button">${escapeHtml(p.name)}</button>`).join("")}<button class="menu-btn" data-to="${NPC}" type="button">Give to an NPC</button><button class="menu-btn" data-cancel type="button">Cancel</button></div></div>`);
  const input = layer.querySelector("input"), error = layer.querySelector(".give-error");
  layer.querySelector("[data-cancel]").addEventListener("click", close);
  layer.querySelectorAll("[data-to]").forEach((b) => b.addEventListener("click", () => {
    const amount = input ? Number(input.value) : 1;
    if (!Number.isInteger(amount) || amount < 1 || amount > max) { error.textContent = `Choose a number from 1 to ${max.toLocaleString("en-US")}.`; error.hidden = false; input.focus(); return; }
    close();
    const order = { what, index, name: item?.name || "", amount, to: b.dataset.to };
    if (guest) { lobbyClient.bmTell({ type: "give", ...order }); return; }
    const r = giveThing({ party, from: me, ...order });
    if (!r.ok) { showNotice("Give", r.error, "#ff3fa4"); return; }
    itemUsed({ name: "Give", title: "Given", text: `You gave ${r.thing} to ${r.to || "an NPC"}.` });
  }));
}
// Mandela Catalog: the item becomes a random one of equal or lesser value from where it came from.
export async function mandelaFor(index) {
  if (fightingUnit()) { showNotice("Between fights", "Use Mandela Catalog between fights.", "#ffcf42"); return; }
  const c = guest ? lobbyClient?.character : sheetUnit()?.character;
  const item = c?.items?.[index];
  if (!item) return;
  const ok = await ask({ kicker: "Mandela Catalog", title: `Change the ${item.name}?`, text: `It becomes something else of equal or lesser value. ${MANDELA.perSession} times a session.`, buttons: [{ label: "Not now", value: false }, { label: "Change it", value: true, primary: true }] });
  if (!ok) return;
  if (guest) { lobbyClient.bmTell({ type: "mandela", index, name: item.name }); return; }
  const result = mandelaSwap(c, index, { session: exploreRoom.session });
  if (!result.ok) { showNotice("Mandela Catalog", result.error, "#ff3fa4"); return; }
  itemUsed({ name: "Mandela Catalog", text: `Your ${result.from} was always a ${result.to}.` });
}
export async function useItemFor(index) {
  if (fightingUnit()) { showNotice("Between fights", "Use items between fights.", "#ffcf42"); return; }
  const c = guest ? lobbyClient?.character : sheetUnit()?.character;
  const item = c?.items?.[index];
  const rule = item && useRule(item);
  if (!rule || !usable(item)) return;
  const cyber = isCybernetic(item.blackMarket);
  const gone = cyber ? "It's permanent: once installed, it can't be removed." : item.charges != null ? `Uses 1 of ${item.charges} charge${item.charges === 1 ? "" : "s"}.` : rule.single === false ? "" : "It's gone after this.";
  const ok = await ask({ kicker: cyber ? "Cybernetic" : "Use item", title: `${cyber ? "Install" : "Use"} ${item.name}?`, text: gone, buttons: [{ label: "Not now", value: false }, { label: cyber ? "Install" : "Use", value: true, primary: true }] });
  if (!ok) return;
  const { party, me } = useParty();
  let target = null, choice = null;
  const wait = () => new Promise((r) => setTimeout(r, 230)); // the last card closes first
  if (rule.target === "ally" || rule.target === "downed") {
    const list = useTargets(rule, party, me);
    if (!list.length) { await wait(); showNotice(item.name, rule.target === "downed" ? "Nobody is down." : "Nobody to use it on.", "#ffcf42"); return; }
    await wait();
    target = await ask({ kicker: item.name, title: "Who is it for?", text: rule.target === "downed" ? "Someone who is down." : "You or an ally.", buttons: [...list.map((t) => ({ label: t.name, value: t.id, primary: true })), { label: "Not now", value: null }] });
    if (!target) return;
  } else if (rule.target === "updown") {
    await wait();
    choice = await ask({ kicker: item.name, title: "Up or down?", text: "Moves your Vector Score 10%.", buttons: [{ label: "Down 10%", value: "down", primary: true }, { label: "Up 10%", value: "up", primary: true }] });
    if (!choice) return;
  } else if (rule.target === "dealer") {
    const online = guest ? lobbyClient?.character?.bmRoom?.online || [] : exploreRoom.online;
    await wait();
    choice = await ask({ kicker: item.name, title: "Which dealer?", text: "Dealers online this session.", buttons: [...online.map((n) => ({ label: `@${n}`, value: n, primary: true })), { label: "Not now", value: null }] });
    if (!choice) return;
  } else if (rule.target === "anyone") {
    const others = Object.entries(party).filter(([pid, x]) => pid !== me && x && !x.deceased).map(([, x]) => x.name);
    await wait();
    choice = await ask({ kicker: item.name, title: "Who is it for?", text: "Anyone: tell the GM who if they're not listed.", buttons: [...others.map((n) => ({ label: n, value: n, primary: true })), { label: "Someone else (tell the GM)", value: `someone ${c.name} names`, primary: true }, { label: "Not now", value: null }] });
    if (!choice) return;
  }
  if (guest) { lobbyClient.useItem(index, item.name, target, choice); return; }
  // Explore Features: no GM, so it happens here.
  const result = useItem({ party, userId: me, index, name: item.name, target, choice, session: exploreRoom.session, online: exploreRoom.online });
  if (!result.ok) { showNotice(item.name, result.error, "#ff3fa4"); return; }
  if (result.counterfeit) exposeFake(c, result.item);
  itemUsed({ name: result.item.name, text: result.text, counterfeit: result.counterfeit });
}
// The GM's computer answered a use.
export function itemUsed({ name, text, counterfeit, title }) {
  refreshEquipment();
  app.sig = "";
  if (counterfeit) { setTimeout(() => showCounterfeit(name), 250); return; }
  sound.blip?.(880);
  setTimeout(() => showNotice(title || `Used ${name}`, text, "#4ade80"), 250);
}
// Kill Agent Alarm (Jason, 2026-12-06): the GM sets it off. Three pulsing beeps
// and a red flashing light. (A counterfeit one stays silent.)
export function killAgentAlarm({ fake } = {}) {
  if (fake) return;
  for (let i = 0; i < 3; i++) setTimeout(() => { sound.uiTone?.(1320, 0.18, 0.16, "square", 1320); setTimeout(() => sound.uiTone?.(990, 0.16, 0.12, "square", 990), 190); }, i * 520);
  const light = document.createElement("div");
  light.className = "kill-alarm";
  light.setAttribute("aria-hidden", "true");
  document.body.append(light);
  setTimeout(() => light.remove(), 3200);
  setTimeout(() => showNotice("Kill Agent Alarm", "A Network Task nearby has killing someone as part of its reward.", "#ff3fa4"), 1600);
}

// Aftermarket (Black Courier): everyone on the shopper's side counts.
function partyAftermarket(shopper) {
  const mine = combat.state.units.find((u) => u.character === shopper);
  return aftermarketRolls(combat.state.units.filter((u) => u.team === (mine?.team ?? "pc")).map((u) => u.character));
}
