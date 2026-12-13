// Every item for sale (Cart Mart and the Black Market) as a card: plain data, read from the game's own tables.
// card: { id, folder, name, tag, price, unit, perUnit, item, bm, color, quote, chips, grid: [[label, value, small]], rows: [[label, value]], special }
import { WEAPONS, GRENADES, AMMO, ATTACHMENTS, ATTACHMENT_FITS, GUN_RULES, GRENADE_RULES, MECHS, MECH_WEAPONS, MECH_RULES } from "/js/engine/config.js";
import { CATALOG, deliveryLabel, diceLabel } from "/js/engine/shop.js";
import { BM_ITEMS, BM_DEALERS } from "/js/engine/blackmarket.js";
import { BM_AMP_PER_MILESTONE, BM_AMP_ROUNDS } from "/js/engine/bmweapondefs.js";
import { LOTTERY, WEAPON_TYPES, lotteryWeapons, lotteryBalls } from "/js/engine/weaponlottery.js";
import { drawSecondsOf, reloadSecondsOf } from "/js/engine/rules.js";
import { GEAR_MOVE } from "/js/engine/gearmove.js";
import { SLOT_NAMES } from "/js/engine/armor.js";
import { gunsFor } from "/js/engine/ammofor.js";
import { ITEM_USES, STIM_SECONDS } from "/js/engine/itemuse.js";

const signed = (n) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n)}`;
const num = (n) => Number(n).toLocaleString("en-US");
const round = (n) => Math.round(n * 100) / 100;
const avg = (dice) => round(dice.reduce((s, d) => s + (d + 1) / 2, 0));
const hexes = (n) => `${n} hex${n === 1 ? "" : "es"}`;
const CARRY = { hip: "Hip holster", back: "Back strap", sheath: "Its own sheath", bag: "In your bag" };
const PLURAL = { SMG: "SMGs", Heavy: "Heavy Guns", Melee: "Melee", "Hunting Rifle": "Hunting Rifles", "Sniper Rifle": "Sniper Rifles", "Rocket Launcher": "Rocket Launchers" };
const plural = (t) => PLURAL[t] || `${t}s`;
const sharesText = (s) => s.map((x) => `${Math.round(x * 100)}%`).join(" / ");
const phases = (p) => ["preparation", "execution", "recovery"].map((k) => p[k].base);
const damage = (w) => (w.damageDice.length ? `${diceLabel(w.damageDice)}${w.noMult ? "" : `\u00a0×\u00a0${w.damageAttribute}`}${w.share ? "\u00a0÷\u00a03" : ""}${w.separateHits ? " a burst" : ""}` : "None");
const avgText = (w) => (w.damageDice.length ? `averages ${avg(w.damageDice)}${w.noMult ? "" : ` before ×\u00a0${w.damageAttribute}${w.share ? " ÷\u00a03" : ""}`}` : "");
const rates = BM_DEALERS.map((d) => d.rate);

const draw = new Map(lotteryWeapons().map((w) => [w.id, w]));
function firstDraw(w) { for (let m = 1; m < 60; m += 1) if (lotteryBalls(w, m) > 0) return m; return null; }
function saleText(i) {
  const w = draw.get(i.id);
  if (w) return w.starter ? "On sale from session 1" : `Can be drawn from Milestone ${firstDraw(w)} on (tier ${w.tier}${w.strange ? ", strange" : ""})`;
  if (i.mech) return "Only in Explore Features; in a campaign the Black Market sells it";
  if (i.ammo === "MRK") return "On sale once you own or order a Mech";
  if (i.ammo) return "On sale once you own or order a gun that uses it";
  if (i.attachment) return "On sale once you own or order a gun it fits";
  return "Always on sale";
}

function timing(p) {
  const t = phases(p);
  return { label: "Time", value: `${t.map((x) => `${x}`).join(" / ")} s`, small: `Prep / Exec / Recovery · ${round(t.reduce((a, b) => a + b, 0))} s in all` };
}
function weaponParts(w) {
  const grid = [], rows = [];
  const add = (label, value, small = "") => grid.push([label, value, small]);
  if (w.kind === "mine") {
    add("Damage", damage(w), avgText(w)); add("Blast", hexes(w.splash.shares.length - 1), sharesText(w.splash.shares));
    add("Set it", `${w.mine.setSeconds} s`, "Preparation"); add("Arms after", `${w.mine.armSeconds} s`);
  } else if (w.kind === "melee") {
    add("Damage", damage(w), avgText(w)); add("To-Hit", signed(w.toHit), "DEX + Melee");
    add("Reach", hexes(w.reach), w.reach === 1 ? "the next hex" : "");
    const t = timing(w.phases); add(t.label, t.value, t.small);
    add("Hands", w.hands === 2 ? "Two only" : "One or two", w.oneHandDice ? `one hand: ${diceLabel(w.oneHandDice)}` : "");
    add("Draw", `${drawSecondsOf(w)} s`, CARRY[w.carry]);
    if (w.critExtra) rows.push(["Critical", `An extra ×${w.critExtra} on top of the usual ×2`]);
    if (w.charges) rows.push(["Charges", `${w.charges} per fight`]);
  } else {
    add("Damage", damage(w), w.spread ? `on the same hex · ${avgText(w)}` : avgText(w));
    add("To-Hit", signed(w.toHit), `DEX + ${w.skill || "Firearms"}`);
    if (w.cone) add("Range", `${hexes(w.cone.hexes)}`, `a ${w.cone.degrees}° cone, no range penalty`);
    else if (w.spread) add("Range", "Spread", w.maxRange ? `${hexes(w.maxRange)} at most` : "no range penalty");
    else add("Range", String(w.range), `−1 To-Hit per ${w.range === 1 ? "hex" : `${w.range} hexes`}`);
    const t = timing(w.phases); add(t.label, t.value, t.small);
    if (w.noAim) add("Aim", "Can't Aim"); else add("Aim", `+${w.aimBonus} each`, w.aimBonus ? `up to ${GUN_RULES.maxAims} Aims` : "adds a PER die only");
    if (w.hands === 2) add("Hands", "Two only"); else if (w.hands === 1) add("Hands", "One or two", `one ${signed(w.oneHandMod)} · two ${signed(w.twoHandBonus)}`);
    add("Magazine", String(w.magazine), `${w.battery ? "its own battery" : AMMO[w.ammo]}${w.roundsPerShot ? ` · ${w.roundsPerShot} a shot` : ""}`);
    if (w.battery) add("Reload", "None", "full again every fight");
    else add("Reload", `${reloadSecondsOf(w)} s`, w.oneAtATime ? `${round(reloadSecondsOf(w) / w.magazine)} s a round` : "");
    if (!w.parent) add("Draw", `${drawSecondsOf(w)} s`, w.bothHips ? "Both hip holsters" : CARRY[w.carry]);
    if (w.spread) rows.push(["Spread", w.spread.map((s, i) => `${i === 0 ? "Same hex" : `${i}${i === w.spread.length - 1 && !w.maxRange ? "+" : ""} away`}: ${diceLabel(s.dice)}${s.toHit ? `, ${signed(s.toHit)} To-Hit` : ""}`)]);
    if (w.minRange) rows.push(["Too close", `${GUN_RULES.tooCloseToHit < 0 ? "−" : "+"}${Math.abs(GUN_RULES.tooCloseToHit)} To-Hit against anyone closer than ${hexes(w.minRange)}`]);
    if (w.minHex) rows.push(["Closest target", hexes(w.minHex)]);
    if (w.proneToHit) rows.push(["Prone", `${signed(w.proneToHit)} To-Hit${w.leavesProne ? " · firing leaves you prone" : ""}`]);
    if (w.splash) rows.push(["Blast", w.splash.shares.length === 1 ? "Its own hex only" : `${sharesText(w.splash.shares)} (the center, then each hex out)`]);
    if (w.burst) rows.push(["3-Round Burst", `${signed(w.burst.toHit)} To-Hit, Recovery ×${w.burst.recoveryFactor}, multipliers keep half their bonus. Lands 3 times if the Dodge misses by 6 or more, twice by 2 to 5, once by 0 or 1.`]);
    if (w.auto) rows.push(["Full Auto", `${w.auto.bursts} bursts × ${w.auto.rounds} round${w.auto.rounds === 1 ? "" : "s"} (${w.auto.bursts * w.auto.rounds} in all), ${w.auto.recoveryFactor === 1 ? "normal Recovery" : `Recovery ×${w.auto.recoveryFactor}`}${w.split ? `, up to ${w.split} targets` : ""}`]);
    const fits = ATTACHMENT_FITS[w.id];
    if (!w.blackMarket) rows.push(["Attachments", fits?.length ? fits.map((a) => ATTACHMENTS[a].name).join(", ") : "None fit"]);
  }
  if (w.needSTR) rows.push(["Needs", `STR ${w.needSTR}`]);
  if (w.minAttr) rows.push(["Wants", `${w.minAttr.attr} ${w.minAttr.rating} (${signed(w.minAttr.toHit)} To-Hit below that)`]);
  if (w.needSkill) rows.push(["Wants", `${w.needSkill.skill} ${w.needSkill.level} (${signed(w.needSkill.toHit)} To-Hit below that)`]);
  if (w.blackMarket && !w.parent) rows.push(["Amp", w.amp === "milestone" ? `×1, +${BM_AMP_PER_MILESTONE} for each of your Milestones` : w.amp ? `×${w.amp}, always` : "None of its own"]);
  return { grid, rows };
}
const armorPoints = (pts) => pts.map((p) => ({ shape: p.shape, n: p.threshold }));
function wearParts(i, id) {
  const move = GEAR_MOVE[id] || 0; const total = i.armor.reduce((s, p) => s + p.threshold, 0);
  return { armor: armorPoints(i.armor), grid: [["Worn on", SLOT_NAMES[i.slot]], ["Armor pieces", i.armor.length ? String(i.armor.length) : "None", i.armor.length ? `thresholds add up to ${total}` : "style only"], ...(move ? [["Move Speed", signed(move), "while worn"]] : [])] };
}

export function allCards() {
  const out = [];
  for (const i of CATALOG) {
    const c = { id: i.id, store: "Cart Mart", name: i.name, price: num(i.price), amount: i.price, unit: "Karma", item: i, color: i.colors?.[0] || null, quote: i.blurb, folder: i.category, tag: i.category, grid: [], rows: [], special: "", delivery: deliveryLabel(i.deliverySeconds), sale: saleText(i) };
    if (i.weapon) {
      const w = WEAPONS[i.weapon]; Object.assign(c, weaponParts(w), { tag: w.type, folder: plural(w.type), special: (w.special || "").replace(/^Spread: same hex[^()]*\(no range penalty\)\.\s*/, "") }); // the Spread row lists it
      for (const u of [].concat(w.underbarrel || [])) (c.modes ||= []).push({ name: WEAPONS[u].name, ...weaponParts(WEAPONS[u]) });
    } else if (i.knuckles) Object.assign(c, { folder: "Melee", tag: "Melee", grid: [], rows: i.stats });
    else if (i.grenade) {
      const g = GRENADES[i.grenade];
      Object.assign(c, { folder: "Grenades", tag: "Grenade", quote: "", special: g.text });
      const t = timing(GRENADE_RULES.phases);
      c.grid = [["Damage", damage(g), avgText(g)], ["Blast", hexes(g.splash.shares.length - 1), g.damageDice.length ? sharesText(g.splash.shares) : ""], ["Throw", "STR + Athletics", "hexes"], ["To-Hit", "DEX + Athletics", g.sticky ? "vs their Dodge" : `vs ${GRENADE_RULES.targetNumber}, +1 per ${GRENADE_RULES.perHexes} hexes thrown`], [t.label, t.value, t.small],
        ["Fuse", g.impact ? "None" : `${g.sticky?.fuse || GRENADE_RULES.fuse} s`]];
    } else if (i.mech) {
      const m = MECHS[i.mech]; c.rows = i.stats.filter(([k]) => k !== "Armor" && k !== "Weapons");
      c.mechArmor = armorPoints(i.armor); c.tag = "Mech";
      c.modes = m.weapons.map((id) => { const w = MECH_WEAPONS[id]; const t = timing(w.phases);
        const hit = w.toHitByTargets ? Object.entries(w.toHitByTargets).map(([n, v]) => `${signed(v)} (${n})`).join(" ") : signed(w.toHit);
        const extra = id === "mech-rockets" ? [["How it works", `${w.perVolley} rockets a volley, each landing within ${hexes(w.scatter)} of the target hex with the damage above. Blast ${sharesText(w.splash.shares)}. ${w.rackVolleys} volleys in the rack, then ${w.reloadSeconds} s to load the next.`]]
          : id === "mech-minigun" ? [["How it works", `${w.bursts} bursts at 1 to 3 targets in a ${w.coneDegrees}° cone. Each burst is ${w.damageDice.length} separate 1d${w.damageDice[0]} hits. Magazine ${w.magazine}, ${w.roundsPerBurst} a burst; reloads itself in ${w.reloadSeconds} s.`]]
          : [["How it works", `Skips every △ Shield. Dash: +${w.dash.seconds} s Preparation to fly up to ${hexes(w.dash.hexes)}, then ${signed(w.dash.toHit)} To-Hit and ×${w.dash.diceFactor} damage dice.`]];
        return { name: w.name, grid: [["Damage", damage(w), avgText(w)], ["To-Hit", hit, w.toHitByTargets ? "by number of targets" : "Ordnance"], [w.reach ? "Reach" : "Range", w.reach ? hexes(w.reach) : String(w.range)], [t.label, t.value, t.small]], rows: extra }; });
    } else if (i.attachment) {
      const guns = Object.entries(ATTACHMENT_FITS).filter(([, l]) => l.includes(i.attachment)).map(([id]) => WEAPONS[id].name);
      c.rows = [[`Fits ${guns.length} guns`, guns.join(", ")], ["Attach", i.stats[2][1]]]; c.special = i.stats[0][1]; c.tag = "Gun attachment";
    } else if (i.ammo) {
      const w = i.ammo === "MRK" ? ["Mech (Triple Rockets)"] : gunsFor(i.ammo).map((n) => (Object.values(WEAPONS).some((x) => x.name === n && x.ammoPerSwing === i.ammo) ? `${n} (1 a swing)` : n));
      c.grid = [["In the box", String(i.rounds), i.rounds === 1 ? "single" : "rounds"], ["Each round", `${round(i.price / i.rounds)} Karma`]]; c.rows = [["Used by", w.join(", ")]]; c.quote = "";
    } else if (i.medical) {
      const u = ITEM_USES[i.id]; c.special = i.blurb; c.quote = ""; const t = timing(u.fight.phases);
      c.grid = [["Uses", i.charges ? `${i.charges} charges` : "Single use"], ["Time", t.value, t.small]];
    } else if (i.flavor) c.folder = `Everyday/${i.category}`;
    else Object.assign(c, wearParts(i, i.id), { folder: `Wearables/${SLOT_NAMES[i.slot]}`, tag: `${SLOT_NAMES[i.slot]} · ${i.category}` });
    out.push(c);
  }
  const KINDS = { gear: ["Gear", "Gear"], stim: ["Stims", "Stim"], cyber: ["Cybernetics", "Cybernetic"], ammo: ["Ammo", "Ammo"], wear: ["Wearables", "Wearable"], mech: ["Mechs", "Mech"], weapon: ["Weapons", "Weapon"] };
  for (const i of BM_ITEMS) {
    const c = { id: `bm:${i.id}`, store: "Black Market", name: i.name, price: num(i.price), amount: i.price, unit: "Yomi", bm: true, item: i, quote: "", special: i.text, folder: `Black Market/${KINDS[i.kind][0]}`, tag: KINDS[i.kind][1], grid: [], rows: [],
      dealers: `${Math.max(1, Math.round(i.price * Math.min(...rates)))} to ${Math.max(1, Math.round(i.price * Math.max(...rates)))} Yomi, depending on the dealer` };
    const u = ITEM_USES[`bm:${i.id}`];
    if (i.weapon) {
      const w = WEAPONS[i.weapon]; Object.assign(c, weaponParts(w), { tag: w.type });
      for (const x of [].concat(w.underbarrel || [])) (c.modes ||= []).push({ name: WEAPONS[x].name, ...weaponParts(WEAPONS[x]) });
    } else if (i.ammo) { const amp = i.ammo.startsWith("AMP-"); c.grid = [["In the box", String(i.rounds), i.rounds === 1 ? "single" : "rounds"], ["Each round", `${round(i.price / i.rounds)} Yomi`], ...(amp ? [["Amp", `×${BM_AMP_ROUNDS}`]] : [])];
      const base = i.ammo.replace("AMP-", ""); c.rows = [["Used by", (amp ? gunsFor(base).filter((n) => Object.values(WEAPONS).some((w) => w.name === n && w.blackMarket)) : gunsFor(base)).join(", ")]]; }
    else if (i.kind === "mech") { const cm = out.find((x) => x.item.mech === i.id); Object.assign(c, { rows: [["For sale", "Always listed from Milestone 9, once the Black Market is open"], ...cm.rows], mechArmor: cm.mechArmor, modes: cm.modes }); }
    else if (i.kind === "wear") { Object.assign(c, wearParts(i, i.id), { tag: `${SLOT_NAMES[i.slot]} · Armor`, quote: i.text, special: "" }); }
    else if (u) {
      if (u.fight === "stim") c.grid.push(["In a fight", `${STIM_SECONDS} s to use`]);
      else if (u.stim) c.grid.push(["In a fight", "Can't be used"]);
      if (u.freeDoses) c.grid.push(["Safe doses", String(u.freeDoses), u.sessionDoses ? "per session" : "per fight"]);
      else if (u.stim && u.fight === "stim") c.grid.push(["Safe doses", "1", "per fight"]);
      if (u.stim && u.fight === "stim") c.rows.push(["Past that", "Each extra dose lowers one random Attribute Rating by 1, for good"]);
    }
    out.push(c);
  }
  const ORDER = [...WEAPON_TYPES.map(plural), "Black Market/Weapons", "Black Market/Mechs", "Attachments", "Ammo", "Wearables", "Mechs", "Medical", "Black Market/Ammo", "Black Market/Wearables", "Black Market/Stims", "Black Market/Cybernetics", "Black Market/Gear", "Everyday"];
  const at = (f) => { const n = ORDER.findIndex((o) => f === o || f.startsWith(`${o}/`)); if (n < 0) throw new Error(`No place for ${f}`); return n; };
  const slots = Object.values(SLOT_NAMES);
  // By kind, then (wearables) body part or (everyday) aisle, then cheapest first.
  return out.sort((a, b) => at(a.folder) - at(b.folder) || (a.folder.startsWith("Wear") ? slots.findIndex((s) => a.folder.endsWith(s)) - slots.findIndex((s) => b.folder.endsWith(s)) : a.folder.localeCompare(b.folder)) || a.amount - b.amount || a.name.localeCompare(b.name));
}

// Every item for sale has exactly one card, with the game's own price.
export function check() {
  const cards = allCards(), wrong = [];
  const want = [...CATALOG.map((i) => [i.id, i.price]), ...BM_ITEMS.map((i) => [`bm:${i.id}`, i.price])];
  for (const [id, price] of want) { const c = cards.filter((x) => x.id === id); if (c.length !== 1 || c[0].price.replace(/,/g, "") !== String(price)) wrong.push(id); }
  const sold = new Set(cards.flatMap((c) => [c.item.weapon, c.item.grenade, ...[].concat(WEAPONS[c.item.weapon]?.underbarrel || [])]));
  for (const id of [...Object.keys(WEAPONS), ...Object.keys(GRENADES)]) if (!sold.has(id)) wrong.push(`${id} has no card`);
  for (const c of cards) if (/undefined|NaN|null|\[object/.test(JSON.stringify([c.name, c.tag, c.grid, c.rows, c.special, c.modes || [], c.sale || "", c.dealers || ""]))) wrong.push(`${c.id} has a blank`);
  return { cards: cards.length, items: want.length, wrong };
}
