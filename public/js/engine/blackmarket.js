// The Black Market (Jason, 2026-12-01; dealers and listings 2026-12-06). Pure rules, no DOM.
// - Yomi: the secret currency. Only the GM gives it; worth about 250 Karma
//   for pricing, but never exchangeable with Karma.
// - Unlock: the party needs (number of PCs × 25) points; each PC is worth
//   their Computers × the Milestones completed, counted fresh every time.
//   Once reached, it stays open for everyone.
// - Dealers (DECISIONS.md, "Black Market dealers"): 52 usernames with a hidden
//   honesty. 10 are online each session; every listing has its own dealer.
//   Honesty sets the price and what can go wrong (Late, Fake, No-show = "ghost" in the code, Snitch).
// - Listings: 8 at a time. Every 30 s of play clock each one has a chance to
//   change (starts at 1%; when it doesn't change, 50% of the time the chance
//   goes up 1%). Nothing changes while the Black Market is open.
// - Insight: INT + Psychology or PER + Intuition against 2D6 + 1D10, once per
//   dealer per session. It moves that dealer's cheat chance for you.
// - An order: the Yomi is paid, the GM sets a drop time and place, the
//   player hears about it 1d20 play-clock minutes later (Late adds 2d20),
//   and the GM marks it received.
import { eightOn } from "./magic8.js";
import { cyberBlocked } from "./cybernetics.js";
import { BM_SHOP_ITEMS, BM_WEAPONS } from "./bmweapondefs.js";
import { parseArmor } from "./armor.js";
import { MECHS } from "./config.js";
import { skillLevel } from "./rules.js";
import { canBuff, rollAftermarket } from "./aftermarket.js"; // Black Courier: Aftermarket
import { whitePhosFor } from "./whitephos.js"; // Black Courier: White Phosphorus

export const BM_RULES = {
  pointsPerPc: 25, unlockSkill: "Computers", yomiInKarma: 250, tellDie: 20, exploreYomi: 99, exploreTellMs: 5000,
  shown: 8, online: 10, stepMs: 30000, startChance: 1, growOdds: 0.5, maxSteps: 2000,
  mechMilestone: 9, // the Mechs section opens (Jason, 2026-12-13)
  trustStep: 5, snitchDie: 4, lateDice: 2, keepDone: 6,
  // Insight: cheat-chance change in percentage points, by result.
  insight: { "crit-win": -55, win: -10, lose: 5, "crit-lose": 20 },
};

// [name, honesty, price rate, what they say when the drop info comes]
export const BM_DEALERS = [
  ["M0TH", "Solid", 1.25, "drop is set. come alone."],
  ["Saint Static", "Solid", 1.25, "Your parcel waits. Go with grace, child."],
  ["quietcartographer", "Solid", 1.25, "map attached. x marks it."],
  ["Old_Ferryman", "Solid", 1.25, "The river carries it to you. Be on the bank."],
  ["nullsaint", "Solid", 1.25, "its there when you are"],
  ["Paper Lantern", "Solid", 1.25, "Apologies for any delay. It is ready."],
  ["~velvet~", "Solid", 1.25, "it's waiting for you... softly..."],
  ["Brother Ohm", "Solid", 1.25, "Current's good, friend. Go get it."],
  ["0bsidian", "Solid", 1.25, "Ready."],
  ["Mx.Ledger", "Solid", 1.25, "Receipt: 1 item, paid in full, 0 refunds."],
  ["slow_rain", "Solid", 1.25, "rain on the rooftop / a package in the shadows / go before it stops"],
  ["Tidewater", "Solid", 1.25, "Tide's out. On time, as always."],
  ["Archivist_9", "Solid", 1.25, "Catalog no. 0451-B, released to you."],
  ["gentlewire", "Solid", 1.25, "You did great. Go pick it up!"],
  ["Hollow Oak", "Solid", 1.25, "Take your time. It ain't going anywhere."],
  ["xXQuietStormXx", "Solid", 1.25, "Drop confirmed. GG."],
  ["Ladybug_Null", "Sketchy", 1, "omg ok it's out there!! 🐞✨ gotta run"],
  ["Kettle", "Sketchy", 1, "Here you go, friend! Anything for a friend!"],
  ["xXNeonViperXx", "Sketchy", 1, "this drop is INSANE. go go go"],
  ["b4rgainbin", "Sketchy", 1, "its ther. no haggel on pickup lol"],
  ["Mister Jangles", "Sketchy", 1, "Mister Jangles has done it again."],
  ["sk1pjack", "Sketchy", 1, "drop set gtg gtg"],
  ["xX_GhostHand_Xx", "Sketchy", 1, "it's... out there... somewhere..."],
  ["PorchLight", "Sketchy", 1, "Left it out for you, hon. Did you hear about Sal?"],
  ["ratking_ii", "Sketchy", 1, "the rats know the spot. so do you now."],
  ["Dollface", "Sketchy", 1, "All set, hon! Don't be a stranger!"],
  ["Static Sally", "Sketchy", 1, "Package is on site, copy? Over."],
  ["lucky_ledger", "Sketchy", 1, "Checked the date. Not the 13th. Go."],
  ["zer0sum", "Sketchy", 1, "Value delivered. Equation balanced."],
  ["Velcro", "Sketchy", 1, "it's there!! did you get it?? did you?? hello??"],
  ["Mama Glitch", "Sketchy", 1, "Go get it, and don't you dare lose it this time."],
  ["hexbunny", "Sketchy", 1, "(\\_/) drop is ready! (='.'=)"],
  ["Sidewalk Sam", "Sketchy", 1, "Ayy, it's out there, you didn't get it from me."],
  ["Pocket Moon", "Sketchy", 1, "the moon is round tonight. oh, and your thing is ready."],
  ["xXDarkSaviorXx", "Sketchy", 1, "In a world... where one package... waits."],
  ["CHERRYBOMB", "Sketchy", 1, "IT'S READY!!! GO GO GO!!!"],
  ["GR1N", "Crooked", 0.7, "LAST ONE LEFT. GRAB IT NOW."],
  ["Uncle Vellum", "Crooked", 0.8, "There you go, kiddo. Where'd you say you live again?"],
  ["xXSn1perGodXx", "Crooked", 0.7, "ez. best stock in the city. trust."],
  ["TRUSTME_100", "Crooked", 0.7, "100% legit. Totally trustworthy. Trust me."],
  ["Honest_Abacus", "Crooked", 0.8, "Delivered: 1.04 items at 99.7% quality."],
  ["Bargain Prophet", "Crooked", 0.7, "Once in a lifetime, friend. Once. In. A. Lifetime."],
  ["fastfingers", "Crooked", 0.7, "paid? good. go. now."],
  ["~smiley~", "Crooked", 0.8, "it's all set :) have fun :)"],
  ["legit_plug", "Crooked", 0.7, "legit drop, legit spot, legit deal."],
  ["Cousin Ritchie", "Crooked", 0.8, "Your aunt says hi! Package is out."],
  ["xX_DeathDealer_Xx", "Crooked", 0.7, "anyone else sells you this, they're dead."],
  ["freeshipping", "Crooked", 0.7, "Free bonus gift included!! (bonus gift coming soon)"],
  ["DealOfDaCentury", "Crooked", 0.7, "BUT WAIT, THERE'S MORE. The package is ready!"],
  ["Nice_Guy_Nate", "Crooked", 0.8, "No rush at all, buddy! Really. Take care of yourself!"],
  ["golden_handshake", "Crooked", 0.8, "Let's circle back at the drop. Synergy."],
  ["b0nafide", "Crooked", 0.7, "✔ VERIFIED DEALER ✔ drop is ready ✔"],
].map(([name, honesty, rate, says]) => ({ name, honesty, rate, says }));
export const bmDealer = (name) => BM_DEALERS.find((d) => d.name === name) || null;

// What can go wrong: chances (%) by honesty.
export const BM_ODDS = {
  Solid: { clean: 95, late: 5, fake: 0, ghost: 0, snitch: 0 },
  Sketchy: { clean: 70, late: 15, fake: 10, ghost: 5, snitch: 0 },
  Crooked: { clean: 45, late: 15, fake: 20, ghost: 15, snitch: 5 },
};
export const BM_OUTCOMES = ["clean", "late", "fake", "ghost", "snitch"];
const BAD = ["late", "fake", "ghost", "snitch"];

// For sale: the gear from the Claude Sheet's "Black Market Items" tab.
// Black Market weapons (2026-12-06): bmweapondefs.js lists them, their ammo and Amp rounds.
// Cybernetics (Jason, 2026-12-06; engine/cybernetics.js): bought once (arms twice),
// installed by using them, never removed. Ghost Eyes and the Targeting Eye rule each other out.
export const BM_ITEMS = [
  ["profile-scrambler", "Profile Scrambler", 5, "Randomizes your Network Profile. Your real name shows in parentheses next to the fake one. Lasts one session."],
  ["vector-inhibitor", "Vector Score Inhibitor", 10, "Moves your Vector Score up or down by 10%, your choice. Single use."],
  ["citywide-emp", "Citywide EMP", 50, "Cuts all electricity in a 5-mile radius, yours included. You can set a timer. Single use."],
  ["qr-glasses", "QR Code Glasses", 3, "An infrared QR code on your glasses stops drones and cameras from identifying you."],
  ["algorithm-detector", "Algorithm Detector", 6, "Shows how many Network Algorithms are active in the area. Average is 25%."],
  ["kill-agent-alarm", "Kill Agent Alarm", 5, "Warns you if a Network Task nearby has killing someone as part of its reward."],
  ["burner-phone", "Burner Phone", 4, "A second phone with a blank Network Profile. Tasks done on it don't touch your Vector Score."],
  ["dealer-directory", "Dealer Directory", 5, "Shows one dealer's true honesty. Single use."],
  ["ghost-key", "Ghost Key", 4, "Opens any electronic lock once, without a trace."],
  ["camera-loop", "Camera Loop", 4, "Loops every security camera in one building for 1 hour."],
  ["face-paste", "Face Paste", 4, "A thin printed mask: facial recognition reads you as a stranger for one day."],
  ["voice-thief", "Voice Thief Chip", 5, "Sound exactly like anyone you've heard speak, for 10 minutes."],
  ["tracking-dust", "Tracking Dust", 4, "Brush it on a person or vehicle. You see where they are for 24 hours."],
  ["signal-sniffer", "Signal Sniffer", 7, "Read every text sent within one block of you for one hour."],
  ["faraday-pouch", "Faraday Pouch", 2, "Anything inside can't be tracked, scanned or hacked."],
  ["dead-mans-switch", "Dead Man's Switch", 2, "If you go down, a message, item or file you chose goes to whoever you picked."],
  ["rumor-mill", "Rumor Mill", 6, "Plant a rumor: their Vector Score drops 1D10% and their Credit Score drops 50."],
  ["thumbprint", "Thumbprint Alteration", 6, "Change your thumbprint, or copy one from something another person touched. 1 day."],
  ["coupon-exploit", "Coupon Exploit", 6, "The most expensive item in your next Cart Mart order costs 85% less Karma. It can't be sold back or Fenced. Once per session."],
  ["drone-jammer", "Drone Jammer", 8, "Every enemy drone within 10 hexes loses its signal for 30 s."],
  ["back-alley-stim", "Back-Alley Stim", 12, "Gets a downed ally back up at once, in a fight, with full Core and Stability."],
  // Stims (Jason, 2026-12-06). A second dose of the same one in a fight lowers one random Attribute Rating by 1, for good.
  ["second-wind", "Second Wind", 8, "Refills all your Exertion. For the rest of the fight, each Exertion you spend also adds +2.", "stim"],
  ["patchwork", "Patchwork", 6, "Heals all Stability and Core. +6 threshold for the rest of the fight.", "stim"],
  ["lazarus", "Lazarus", 15, "The next time you go down in a fight, you get back up with full Stability and Core. One at a time.", "stim"],
  ["overclock", "Overclock", 7, "+5 to every roll for 30 s. Crash: −4 to every roll for 40 s.", "stim"],
  ["redline", "Redline", 7, "Damage ×1.5 for 30 s. Crash: damage ×0.5 for 60 s.", "stim"],
  ["dnroid", "DNRoid", 12, "Lose 1 random HTH die (never your last), gain 1 random STR die. Permanent.", "stim"],
  ["lazarus-fusion", "Lazarus Fusion", 12, "Every fight, the first time you go down, revive with full Stability and Core. Threshold −1 forever.", "stim"],
  ["ghost-eye", "Ghost Eyes", 25, "Cybernetic eyes. You view reality through a filter that circumvents the quantum observer effect. Not compatible with the Targeting Eye. Permanent.", "cyber"],
  ["cyber-arm", "Cybernetic Arm", 60, "One arm. Amp ×1, +0.1 for each of your Milestones, on every attack that uses Strength and doesn't fire a bullet. Permanent.", "cyber"],
  ["cyber-arm-2", "Cybernetic Arm (Second)", 60, "A second arm to go with yours: their Amp becomes Amp ×1, +0.15 for each of your Milestones. Permanent.", "cyber"],
  ["subdermal-plating", "Subdermal Plating", 50, "+1 Threshold for every 2 of your Milestones. Permanent.", "cyber"],
  ["reflex-wiring", "Reflex Wiring", 45, "Your Decision meter fills twice as fast. Permanent.", "cyber"],
  ["hydraulic-legs", "Hydraulic Legs", 50, "You move twice as fast. Permanent.", "cyber"],
  ["synthetic-lungs", "Synthetic Lungs", 35, "+2 Max Exertion. Permanent.", "cyber"],
  ["pain-editor", "Pain Editor", 25, "Lost Core no longer lowers your rolls. Permanent.", "cyber"],
  ["targeting-eye", "Targeting Eye", 40, "Each shot at the same enemy gets +1 To-Hit more than the last, up to +8, for the rest of the fight. Not compatible with Ghost Eyes. Permanent.", "cyber"],
].map(([id, name, price, text, kind = "gear"]) => ({ id, name, price, text, kind }));
// Black Market weapons, their ammo and Amp rounds (engine/bmweapondefs.js).
BM_ITEMS.push(...BM_SHOP_ITEMS.map((i) => ({ ...i })));
// Black Market armor and clothing (Jason, 2026-12-08: "Black Market ones would add Triangle Armor (shields)"): worn like
// Cart Mart pieces, no colour choice*. Two pairs of shoes change Move Speed (gearmove.js). The approved list:
// ../New Gear Proposal.md. [id, name, slot, armor, Yomi, text]
export const BM_WEAR = [
  ["null-field-headband", "Null-Field Headband", "head", "5T", 10, "A thin band that hums. Turns one bad hit into a headache."],
  ["gel-layer-vest", "Gel-Layer Vest", "chest", "3T 12S 8S", 18, "Liquid armor that stiffens on impact."],
  ["carbon-weave-gloves", "Carbon-Weave Gloves", "arms", "2T 2T", 7, "Thinner than paper, harder than steel."],
  ["deflector-bracers", "Deflector Bracers", "arms", "3T 3T", 14, "Bend a punch, a blade, or a bullet just enough."],
  ["kevlar-lined-jeans", "Kevlar-Lined Jeans", "legs", "2T 2T", 8, "Look like jeans. Aren't."],
  ["blast-greaves", "Blast Greaves", "legs", "4T 4T", 16, "Made for walking away from explosions."],
  ["ghoststep-sneakers", "Ghoststep Sneakers", "feet", "2T", 18, "Silent soles that push back on the ground. Move Speed +2."],
  ["iron-tread-boots", "Iron Tread Boots", "feet", "5T 5T 8S", 20, "You won't outrun anyone. You won't need to. Move Speed −2."],
].map(([id, name, slot, armor, price, text]) => ({ id, name, price, text, kind: "wear", slot, armor: parseArmor(armor) }));
BM_ITEMS.push(...BM_WEAR);
// Mechs (Jason, 2026-12-13): their own section, always listed once the party has finished Milestone 9, outside the 8
// rotating listings. Sold by the usual dealers (a new one each session)*; never a counterfeit*. id = its MECHS id.
export const BM_MECHS = [
  ["titan-mk1", 500, "A walking tank with your name on it. Armor that stands in front of yours, Triple Rockets, a Minigun and a Laser Sword, all on Ordnance. It can't Dodge, and electricity hurts it. Arrives loaded."],
].map(([id, price, text]) => ({ id, name: MECHS[id].name, price, text, kind: "mech" }));
BM_ITEMS.push(...BM_MECHS);
const RETIRED = [];
export const bmItem = (id) => BM_ITEMS.find((i) => i.id === id) || RETIRED.find((i) => i.id === id) || null;

// Suggested drop spots, prefilled for the GM (they can type their own).
export const BM_PLACES = ["behind the noodle stand on 9th", "locker 41, Greyline station", "under the third bench in Halfmoon Park", "the dumpster behind Pixelgrain Bakery", "rooftop vent, Saucer Street Auto", "the broken vending machine on Copper Ave", "a taped box under the overpass", "the drain grate by the laundromat"];
export const BM_TIMES = ["tonight, 11:40 PM", "in 20 minutes", "before sunrise", "at the next shift change", "midnight sharp", "in one hour"];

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

const die = (n, rng) => 1 + Math.floor(rng() * n);
const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const shuffled = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// ---- The room's side (the GM's computer keeps it): who's online this session.
// room = { session, online: [names], difficulty: { name: { total, dice } }, burned: [names], removed: [names] }
// removed: dealers the GM took out of the campaign (Jason, 2026-12-28). Never sent to players.
const names = (list) => (Array.isArray(list) ? [...new Set(list.filter((n) => bmDealer(n)))] : []);
const newDifficulty = (rng) => { const dice = [die(6, rng), die(6, rng), die(10, rng)]; return { total: dice[0] + dice[1] + dice[2], dice }; };
export function cleanBmRoom(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const removed = names(r.removed);
  const online = Array.isArray(r.online) ? r.online.filter((n) => bmDealer(n) && !removed.includes(n)).slice(0, BM_RULES.online) : [];
  const difficulty = {};
  for (const n of online) {
    const d = r.difficulty?.[n];
    if (d && Number.isFinite(Number(d.total))) difficulty[n] = { total: Number(d.total), dice: Array.isArray(d.dice) ? d.dice.map(Number).slice(0, 3) : [] };
  }
  const room = { session: Math.max(0, Math.floor(Number(r.session) || 0)), online, difficulty, burned: names(r.burned), removed };
  if (!room.online.length || room.online.some((n) => !room.difficulty[n])) bmNewSession(room);
  return room;
}
// A new session: 10 dealers come online, each with a fresh Insight difficulty (2D6 + 1D10).
export function bmNewSession(room, rng = Math.random) {
  room.session = (room.session || 0) + 1;
  room.online = shuffled(BM_DEALERS.filter((d) => !room.removed?.includes(d.name)), rng).slice(0, BM_RULES.online).map((d) => d.name);
  room.difficulty = {};
  for (const n of room.online) room.difficulty[n] = newDifficulty(rng);
  room.burned ||= [];
  room.removed ||= [];
  return room;
}
// The GM removes a dealer for the rest of the campaign (killed, arrested, gone). If they were online, someone else comes
// online in their place; bmState then hands their listings on. Orders already paid for stay with the GM. The last one stays*.
export function removeDealer(room, name, rng = Math.random) {
  room.removed ||= [];
  if (!bmDealer(name) || room.removed.includes(name) || room.removed.length >= BM_DEALERS.length - 1) return false;
  room.removed.push(name);
  const at = room.online.indexOf(name);
  if (at < 0) return true;
  delete room.difficulty[name];
  const free = BM_DEALERS.map((d) => d.name).filter((n) => !room.removed.includes(n) && !room.online.includes(n));
  if (!free.length) { room.online.splice(at, 1); return true; }
  const next = pick(free, rng);
  room.online[at] = next;
  room.difficulty[next] = newDifficulty(rng);
  return true;
}
// Back in the draw from the next session on*.
export function bringBackDealer(room, name) {
  if (!room.removed?.includes(name)) return false;
  room.removed = room.removed.filter((n) => n !== name);
  return true;
}

// ---- A character's side: their 8 listings, Insight reads, trust.
// c.bm = { showing: [{ id, dealer, chance, fresh }], at, session, reads: { name: { ok } }, mods: { name: pts }, trust: { name: deals } }
// A Cybernetic the character can't buy (has it, or the one it rules out) isn't listed.
// The Magic 8 Ball's award 8: every listable item at once, and no dealer cheats.
const listable = (c) => BM_ITEMS.filter((i) => i.kind !== "mech" && (i.kind !== "cyber" || !cyberBlocked(c, i.id)));
function newListing(c, room, rng) {
  const taken = new Set(c.bm.showing.map((l) => l.id));
  const pool = listable(c).filter((i) => !taken.has(i.id));
  if (!pool.length) return null;
  return { id: pick(pool, rng).id, dealer: pick(room.online, rng), chance: BM_RULES.startChance };
}
export function bmState(c, room, nowMs = 0, rng = Math.random) {
  const s = (c.bm && typeof c.bm === "object") ? c.bm : {};
  c.bm = s;
  s.showing = Array.isArray(s.showing) ? s.showing.filter((l) => l && bmItem(l.id) && !bmItem(l.id).retired && !cyberBlocked(c, l.id)) : [];
  s.reads ||= {}; s.mods ||= {}; s.trust ||= {};
  if (!Number.isFinite(s.at)) s.at = nowMs;
  // A new session: new dealers sell the same listings; reads start over.
  if (s.session !== room.session) {
    s.session = room.session;
    s.reads = {};
  }
  for (const l of s.showing) if (!room.online.includes(l.dealer)) l.dealer = pick(room.online, rng); // (or the GM removed theirs)
  const every = eightOn(c, "market");
  if (!every && s.showing.length > BM_RULES.shown) s.showing.length = BM_RULES.shown; // (the award is over)
  while (every || s.showing.length < BM_RULES.shown) {
    const l = newListing(c, room, rng);
    if (!l) break;
    s.showing.push(l);
  }
  // Mechs: room.milestones is the party's count (set by the GM's computer). NEW until the next time it closes.
  const had = Array.isArray(s.mechs) ? s.mechs : [];
  s.mechs = (room.milestones || 0) < BM_RULES.mechMilestone ? [] : BM_MECHS.map((m) => {
    const l = had.find((x) => x?.id === m.id) || { id: m.id, fresh: true };
    return room.online.includes(l.dealer) ? l : { ...l, dealer: pick(room.online, rng) };
  });
  return s;
}
// Time passes while the Black Market is closed: every 30 s of play clock each
// listing may change. Returns how many changed. Call it when it opens.
export function bmRotate(c, room, nowMs, rng = Math.random) {
  const s = bmState(c, room, nowMs, rng);
  for (const l of s.showing) delete l.fresh; // NEW means new since the last visit*
  const steps = Math.max(0, Math.min(BM_RULES.maxSteps, Math.floor((nowMs - s.at) / BM_RULES.stepMs)));
  s.at = nowMs;
  let changed = 0;
  for (let k = 0; k < steps; k++) {
    for (let i = 0; i < s.showing.length; i++) {
      const l = s.showing[i];
      if (rng() * 100 >= l.chance) { if (rng() < BM_RULES.growOdds) l.chance = Math.min(100, l.chance + 1); continue; }
      const next = newListing(c, room, rng);
      if (!next) continue;
      s.showing[i] = { ...next, fresh: true };
      changed++;
    }
  }
  return changed;
}
// The Black Market closed: the clock for changes starts from now.
export function bmLeave(c, nowMs) {
  if (!c.bm) return;
  c.bm.at = nowMs;
  for (const l of c.bm.mechs || []) delete l.fresh;
}

export const bmPrice = (item, dealerName) => Math.max(1, Math.round(item.price * (bmDealer(dealerName)?.rate ?? 1)));
// The chance (%) this dealer cheats you: their honesty's odds, less trust (5 per
// clean deal, down to half), plus what Insight did. Never below 0.
// Black Courier (Jason, 2026-12-05): Vouched For halves every dealer's cheat chance; Off the Books means
// no dealer can Snitch; No Questions Asked brings the drop info at once.
const ownsPerk = (c, id) => (c?.abilities || []).some((a) => (a.id || a.name) === id);
export function cheatChance(c, dealerName) {
  const d = bmDealer(dealerName);
  if (!d || eightOn(c, "market")) return 0;
  const base = 100 - BM_ODDS[d.honesty].clean;
  const trust = Math.min(base / 2, BM_RULES.trustStep * (c?.bm?.trust?.[dealerName] || 0));
  const chance = Math.max(0, Math.min(100, base - trust + (c?.bm?.mods?.[dealerName] || 0)));
  return ownsPerk(c, "bc:vouched-for") ? Math.round(chance / 2) : chance;
}
// item: a Mech is never a counterfeit*.
const canFake = (item) => item?.kind !== "mech";
export const bmOutcomesFor = (itemName) => (canFake(BM_MECHS.find((m) => m.name === itemName)) ? BM_OUTCOMES : BM_OUTCOMES.filter((k) => k !== "fake"));
export function rollOutcome(c, dealerName, rng = Math.random, item = null) {
  if (rng() * 100 >= cheatChance(c, dealerName)) return "clean";
  const odds = BM_ODDS[bmDealer(dealerName).honesty];
  const bad = BAD.filter((k) => !(k === "snitch" && ownsPerk(c, "bc:off-the-books")) && !(k === "fake" && !canFake(item)));
  const total = bad.reduce((s, k) => s + odds[k], 0);
  if (!total) return "late";
  let r = rng() * total;
  for (const k of bad) { if ((r -= odds[k]) < 0) return k; }
  return "late";
}
// How many play-clock minutes until the player hears: 1d20, Late adds 2d20.
export function rollTellMinutes(rng = Math.random, outcome = "clean") {
  let m = die(BM_RULES.tellDie, rng);
  if (outcome === "late") for (let i = 0; i < BM_RULES.lateDice; i++) m += die(BM_RULES.tellDie, rng);
  return m;
}
export const maxTellMinutes = () => BM_RULES.tellDie * (1 + BM_RULES.lateDice);

// Insight came back: kind is resultKind's "crit-win" | "win" | "lose" | "crit-lose".
export function bmInsight(c, dealerName, kind) {
  const change = BM_RULES.insight[kind];
  if (change == null || !c.bm) return null;
  c.bm.mods[dealerName] = (c.bm.mods[dealerName] || 0) + change;
  c.bm.reads[dealerName] = { ok: change < 0 };
  return change;
}

const newId = () => `bm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

// The player orders one listed item. Pays the Yomi at once; the outcome is
// rolled now (the GM sees it and can change it).
// aftermarket: how many Black Couriers in the party have Aftermarket (the weapon's buffs are rolled when it's picked up).
export function placeBmOrder(c, room, itemId, nowMs = Date.now(), rng = Math.random, aftermarket = 0) {
  const s = bmState(c, room, nowMs, rng);
  const listing = [...s.mechs, ...s.showing].find((l) => l.id === itemId);
  const item = listing && bmItem(itemId);
  if (!item) return { ok: false, error: "That isn't for sale." };
  const blocked = cyberBlocked(c, item.id);
  if (blocked) return { ok: false, error: blocked };
  const price = bmPrice(item, listing.dealer);
  if ((c.yomi || 0) < price) return { ok: false, error: `Not enough Yomi: it costs ${price}.` };
  c.yomi -= price;
  const outcome = rollOutcome(c, listing.dealer, rng, item);
  const order = {
    id: newId(), itemId: item.id, name: item.name, price, dealer: listing.dealer, outcome, placedAt: nowMs, status: "placed",
    suggest: { minutes: rollTellMinutes(rng, outcome), time: pick(BM_TIMES, rng), place: pick(BM_PLACES, rng) },
  };
  if (ownsPerk(c, "bc:no-questions-asked")) { order.instant = true; order.suggest.minutes = 0; }
  const w = BM_WEAPONS[item.weapon || listing.weapon];
  if (aftermarket && canBuff(w)) order.am = aftermarket;
  if (whitePhosFor(c, w, BM_WEAPONS)) order.wp = true; // White Phosphorus
  (c.bmOrders ||= []).push(order);
  return { ok: true, order };
}
export const bmOrder = (c, id) => (c?.bmOrders || []).find((o) => o.id === id) || null;
// The GM changes what happens (before it's received).
export function setOutcome(order, outcome, c = null) {
  if (!order || order.status === "done" || !BM_OUTCOMES.includes(outcome)) return false;
  if (outcome === "fake" && !canFake(bmItem(order.itemId))) return false;
  if (outcome === "snitch" && ownsPerk(c, "bc:off-the-books")) return false;
  order.outcome = outcome;
  return true;
}

// The GM sets the drop: a time and a place (their words), and in how many
// play-clock minutes the player hears about it (1d20, Late adds 2d20).
export function scheduleDrop(order, { time, place, minutes }, nowMs) {
  if (!order || order.status !== "placed") return { ok: false, error: "That order isn't waiting for a drop." };
  const t = String(time || "").trim().slice(0, 60), p = String(place || "").trim().slice(0, 120);
  const min = Math.floor(Number(minutes));
  if (!t || !p) return { ok: false, error: "Enter a time and a place." };
  if (!((min >= 1 || (order.instant && min === 0)) && min <= maxTellMinutes())) return { ok: false, error: `Minutes: 1 to ${maxTellMinutes()} (roll a d${BM_RULES.tellDie}; Late adds 2d${BM_RULES.tellDie}).` };
  Object.assign(order, { status: "scheduled", drop: { time: t, place: p }, minutes: min, tellAt: nowMs + min * 60000 });
  return { ok: true };
}

// Orders whose drop message is due now: they move to "told".
export function dueDrops(c, nowMs) {
  const due = (c?.bmOrders || []).filter((o) => o.status === "scheduled" && nowMs != null && o.tellAt <= nowMs);
  for (const o of due) o.status = "told";
  return due;
}

// The GM marks it received: what the outcome was decides what happens.
// Returns { ok, outcome, item?, vectorDrop?, text } (text is for the player).
export function receiveBmOrder(c, order, rng = Math.random) {
  if (!order || order.status !== "told") return { ok: false, error: "That drop hasn't been told yet." };
  order.status = "done";
  const outcome = order.outcome || "clean";
  const result = { ok: true, outcome };
  if (outcome === "ghost") {
    order.result = "nobody shows. the drop spot is empty. the yomi is gone.";
    order.scam = true;
  } else {
    const item = { kind: "Item", name: order.name, amount: 1, blackMarket: order.itemId, dealer: order.dealer, ...(outcome === "fake" ? { fake: true } : {}) };
    bmWeaponItem(item, bmItem(order.itemId), rng); // Black Market weapons: a real weapon or ammo box
    // Aftermarket (Black Courier): a lucky weapon arrives with buffs. A fake falls apart anyway: none.
    const am = order.am && item.weapon && !item.fake ? rollAftermarket(BM_WEAPONS[item.weapon], order.am, rng) : null;
    if (am) { item.aftermarket = am; order.aftermarket = am; }
    if (order.wp && item.weapon && !item.fake) item.whitePhos = true;
    const box = item.ammo && (c.items || []).find((i) => i.ammo === item.ammo && !i.uid); // ammo joins a box you have
    if (box) box.amount += item.amount; else (c.items ||= []).push(item);
    result.item = item;
    if (outcome === "snitch") {
      const drop = die(BM_RULES.snitchDie, rng);
      if (c.network) c.network.vectorScore = Math.max(0, (c.network.vectorScore || 0) - drop);
      result.vectorDrop = drop;
      order.result = `you got it. then someone talked: vector score -${drop}%.`;
      order.scam = true;
    } else {
      // Trust grows from deals that look clean (a fake looks clean until it's used).
      if (outcome === "clean" || outcome === "late") { c.bm ||= {}; c.bm.trust ||= {}; c.bm.trust[order.dealer] = (c.bm.trust[order.dealer] || 0) + 1; }
      order.result = outcome === "late" ? "it came late, but it's yours." : "picked up. it's yours.";
    }
  }
  result.text = order.result;
  // Finished orders stay a while (a scam can be marked burned), the newest few.
  const done = c.bmOrders.filter((o) => o.status === "done");
  if (done.length > BM_RULES.keepDone) c.bmOrders = c.bmOrders.filter((o) => o.status !== "done" || done.slice(-BM_RULES.keepDone).includes(o));
  return result;
}
// A Black Market weapon arrives as a real weapon (its own uid, carry slot and
// a full magazine); ammo and Amp rounds as a box. A counterfeit box is junk:
// it can't be loaded*.
const CARRY_SLOT = { hip: "holster", back: "back", sheath: "sheath", bag: "bag" };
let bmUidCount = 0;
function bmWeaponItem(item, listing, rng) {
  const w = listing?.weapon && BM_WEAPONS[listing.weapon];
  if (w && w.kind !== "mine") {
    Object.assign(item, { uid: `bm-${Date.now().toString(36)}${(bmUidCount++).toString(36)}${Math.floor(rng() * 1e6).toString(36)}`, slot: CARRY_SLOT[w.carry || "hip"], weapon: w.id, color: null });
    if (w.magazine) item.mag = w.magazine;
  } else if (listing?.kind === "ammo" && !item.fake) Object.assign(item, { ammo: listing.ammo, amount: listing.rounds });
  else if (listing?.kind === "mech") {
    // A real Mech, like Cart Mart's in Explore Features: loaded, whole, Grey*. Its catalogId lets a drone repair it.
    const m = MECHS[listing.id];
    Object.assign(item, { uid: `bm-${Date.now().toString(36)}${(bmUidCount++).toString(36)}${Math.floor(rng() * 1e6).toString(36)}`, catalogId: m.id, slot: "mech", mech: m.id, color: "Grey", rockets: m.rockets, points: parseArmor(m.armor) });
  } else if (listing?.kind === "wear") {
    // A counterfeit looks right, but every armor point is already broken* (and its Move Speed does nothing*).
    Object.assign(item, { uid: `bm-${Date.now().toString(36)}${(bmUidCount++).toString(36)}${Math.floor(rng() * 1e6).toString(36)}`, slot: listing.slot, color: null,
      points: listing.armor.map((p) => ({ ...p, ...(item.fake ? { broken: true } : {}) })) });
  }
}
// A fake was used: the order shows it was a scam.
export function exposeFake(c, item) {
  const o = (c?.bmOrders || []).slice().reverse().find((x) => x.status === "done" && x.itemId === item.blackMarket && x.outcome === "fake" && !x.scam);
  if (o) { o.scam = true; o.result = "it was a fake."; }
  return o || null;
}
// The party marks a dealer burned: everyone sees a warning by that name.
export function burnDealer(room, name) {
  if (!bmDealer(name) || room.burned.includes(name)) return false;
  room.burned.push(name);
  return true;
}

// What a player's device is sent: no outcomes, no fakes, no honesty.
export function bmPlayerOrders(orders) {
  return (orders || []).map(({ outcome, suggest, ...o }) => o);
}
export function bmPlayerRoom(room) {
  return { session: room.session, online: [...room.online], difficulty: Object.fromEntries(Object.entries(room.difficulty).map(([n, d]) => [n, d.total])), burned: [...room.burned] };
}

// Lookalike letters for the terminal (Jason: "most letters substitute with
// odd characters but you can still read them").
const SUB = { A: "Λ", B: "ß", C: "С", D: "Ð", E: "Σ", F: "Ƒ", H: "Η", I: "Ι", K: "Ҝ", L: "Ŀ", M: "М", N: "Ν", O: "Θ", P: "Ρ", R: "Я", S: "Ѕ", T: "Γ", U: "Ц", W: "Ш", X: "Χ", Y: "У", Z: "Ζ" };
export const glyph = (s) => [...String(s).toUpperCase()].map((c) => SUB[c] || c).join("");
