// Character files: export a character to a file on this device and load it
// back (like Spaceship Architect's .sa2character export).
//
// A file is JSON: { format: "vector-character", version: 1, exportedAt,
// character }. Loading never trusts the file: every field is rebuilt from
// known values and clamped (the GM's computer still has the final say: a
// player's loaded file waits for the GM to accept it).
import { POOL_WAIT } from "./poolballs.js";
import { ATTRIBUTES, ALL_SKILLS, EVERY_SKILL, SECRET_SKILLS, CONFIG, WEAPONS, AMMO, MECHS, GRENADES, ATTACHMENTS, ATTACHMENT_FITS, MAX_ATTACHMENTS, withAttachments } from "./config.js";
import { dicePoolForRating } from "./dice.js";
import { exertionMax } from "./rules.js";
import { cleanRecord } from "./record.js";
import { CYBERNETICS, GHOST_PENALTY, revealNull, giveGhostwalkerEyes } from "./cybernetics.js";
import { cleanBackstory } from "./backstory.js";
import { resilienceIsWil } from "./attrunlock.js";
import { raceName, splitBrutal, cleanBirthday, darkTint, upgradeClassName, upgradeSkills, upgradeSkillName } from "./creation.js";
import { ARMOR_SLOTS } from "./armor.js";
import { abilityInfo, savedStrikes, BAN_LIMIT } from "./abilities.js";
import { CARRY_SLOTS, HOLSTER_SLOTS, carryFits, RENAMED_ITEMS, fixMovedSlots } from "./shop.js";
import { cleanDrones, cleanDroneAwards } from "./drones.js"; // Drone Shepherd
import { NETWORK_STATS, newNetwork, cleanProfile, clampScore, clampRating, clampCredit } from "./network.js";
// (Vector Score files from before 2026-12-01 counted down; they're turned around on load.)

export const FILE_FORMAT = "vector-character";
export const FILE_VERSION = 1;
export const FILE_EXTENSION = ".vector.json";
const REVERENCE_MAX = 10;
const DIE_SIDES = [4, 6, 8, 10, 12];

const int = (v, lo, hi, fallback = lo) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
};
const text = (v, max) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, max);

// What goes in the file. Room-only bits (who's playing it, milestone
// choices still waiting in this room) stay behind.
export function characterFile(character, now = new Date()) {
  const c = JSON.parse(JSON.stringify(character));
  delete c.playerId;
  delete c.pendingMilestones;
  delete c.orders; // Cart Mart deliveries in the air belong to this room's play clock
  delete c.bmOrders; // so do Black Market drops
  delete c.prime; delete c.primeGoodbye; delete c.primeFeedback; // so does Prime
  delete c.ghost; // Ghost Eyes' hidden information (the GM's computer sends it fresh)
  // Explore Features' free 9,999 Karma, and everything bought with it,
  // never leaves Explore Features (Jason, 2026-11-28).
  if (c.exploreFunded) {
    delete c.exploreFunded; delete c.karma; delete c.yomi; delete c.yomiUnlocked; delete c.itemsBought; delete c.boughtAmmo; delete c.worn; delete c.ammoSpent;
    c.items = (c.items || []).filter((i) => !i.catalogId && !i.ammo);
    if (!c.items.length) delete c.items;
  }
  return { format: FILE_FORMAT, version: FILE_VERSION, exportedAt: now.toISOString(), character: c };
}

export function characterFileName(character) {
  const slug = String(character?.name || "character").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "character";
  return `${slug}${FILE_EXTENSION}`;
}

// Rebuild a clean character from untrusted data. Returns null if it isn't
// recognisably a character.
export function cleanCharacter(raw) {
  if (!raw || typeof raw !== "object" || !raw.attributes || typeof raw.attributes !== "object") return null;
  const name = text(raw.name, 32);
  if (!name) return null;
  const color = /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : "#14b8a6";
  const attributes = {};
  for (const key of ATTRIBUTES) {
    const a = raw.attributes[key] || {};
    let dice = Array.isArray(a.dice) ? a.dice.map(Number).filter((d) => DIE_SIDES.includes(d)).slice(0, 8) : [];
    if (!dice.length) dice = dicePoolForRating(1);
    dice.sort((x, y) => y - x);
    attributes[key] = { dice, visible: Boolean(a.visible) };
  }
  // Null (Ghost Eyes): kept when the character has it.
  if (raw.attributes.NUL && typeof raw.attributes.NUL === "object") {
    let dice = Array.isArray(raw.attributes.NUL.dice) ? raw.attributes.NUL.dice.map(Number).filter((d) => DIE_SIDES.includes(d)).slice(0, 8) : [];
    if (!dice.length) dice = [4];
    attributes.NUL = { dice: dice.sort((x, y) => y - x), visible: true };
  }
  const skills = {};
  for (const [skill, level] of Object.entries(upgradeSkills(raw.skills))) {
    if (EVERY_SKILL.includes(skill) && (ALL_SKILLS.includes(skill) || Object.values(SECRET_SKILLS).includes(skill) || attributes.NUL)) {
      const n = int(level, 0, 99, 0);
      if (n > 0) skills[skill] = n;
    }
  }
  const network = newNetwork();
  if (raw.network && typeof raw.network === "object") {
    if (raw.network.vectorScore != null) network.vectorScore = clampScore(raw.network.scoreUp ? raw.network.vectorScore : 100 - raw.network.vectorScore);
    for (const s of NETWORK_STATS) if (raw.network.ratings?.[s.key] != null) network.ratings[s.key] = clampRating(raw.network.ratings[s.key]);
    if (raw.network.elimination != null) network.elimination = clampRating(raw.network.elimination);
    if (raw.network.creditScore != null) network.creditScore = clampCredit(raw.network.creditScore);
    network.creditChange = int(raw.network.creditChange, -1000, 1000, 0);
  }
  const c = {
    id: /^[\w-]{1,40}$/.test(raw.id) ? raw.id : `pc-${Math.random().toString(36).slice(2, 10)}`,
    name,
    team: "pc",
    sprite: /^[\w-]{1,40}$/.test(raw.sprite) ? raw.sprite : "Commuter",
    color,
    colorDark: darkTint(color),
    race: raceName(text(raw.race, 40)) || null,
    className: upgradeClassName(text(raw.className, 40)) || null,
    startingSkills: (Array.isArray(raw.startingSkills) ? raw.startingSkills : []).map(upgradeSkillName).filter((s) => ALL_SKILLS.includes(s)).slice(0, 8),
    attributes,
    skills,
    hp: {
      stability: int(raw.hp?.stability, 0, CONFIG.stabilityMarks, CONFIG.stabilityMarks),
      core: int(raw.hp?.core, 0, CONFIG.coreMarks, CONFIG.coreMarks),
    },
    exertion: { current: 0, max: 0 },
    xp: int(raw.xp, 0, 1e7, 0),
    profile: cleanProfile(raw.profile || {}),
    network,
    created: typeof raw.created === "string" && !Number.isNaN(Date.parse(raw.created)) ? raw.created : new Date().toISOString(),
  };
  if (raw.xpSpent) c.xpSpent = int(raw.xpSpent, 0, 1e9, 0);
  const record = cleanRecord(raw.record); // engine/record.js
  if (record) c.record = record;
  if (Array.isArray(raw.attrAwards)) c.attrAwards = [6, 8].filter((n) => raw.attrAwards.includes(n)); // had the 6 / 8 Attribute XP (engine/attrawards.js)
  // D8/D10 upgrades left from the last Milestone XP (engine/advancement.js)
  if (raw.bigDice && typeof raw.bigDice === "object") {
    const used = {}, used12 = {};
    for (const k of [...ATTRIBUTES, "NUL"]) {
      const n = int(raw.bigDice.used?.[k], 0, 99, 0), m = int(raw.bigDice.used12?.[k], 0, 99, 0);
      if (n) used[k] = n;
      if (m) used12[k] = m;
    }
    c.bigDice = { allow: int(raw.bigDice.allow, 0, 999, 2), used, used12, spent: Boolean(raw.bigDice.spent) };
  }
  if (raw.raceStart) c.raceStart = true; // the Race starting Ability was applied (creation.js applyRaceStart)
  if (raw.karma) c.karma = int(raw.karma, 0, 1e7, 0);
  // Cart Mart items bought so far (Prime unlocks at 10). A Prime membership
  // itself runs on one room's play clock, so it isn't in the file.
  if (raw.itemsBought) c.itemsBought = int(raw.itemsBought, 0, 1e7, 0);
  if (cleanBirthday(raw.birthday)) c.birthday = cleanBirthday(raw.birthday);
  // The backstory (Network Profile), written from the backstory questions or by the player.
  if (raw.backstory) c.backstory = cleanBackstory(raw.backstory);
  if (Array.isArray(raw.boughtAmmo)) { const types = raw.boughtAmmo.filter((t) => typeof t === "string" && /^[A-Z]{2,4}$/.test(t)).slice(0, 30); if (types.length) c.boughtAmmo = types; }
  // Yomi (Black Market): only the GM gives it.
  if (raw.yomiUnlocked) { c.yomiUnlocked = true; c.yomi = int(raw.yomi, 0, 1e6, 0); }
  // Insight's Milestone/session gate (engine/insight.js) and the GM's Null note.
  if (raw.insightUnlocked != null) { c.insightUnlocked = int(raw.insightUnlocked, 0, 14, 0); if (raw.insightInt != null) c.insightInt = int(raw.insightInt, 0, 99, 0); }
  if (raw.nullNoted) c.nullNoted = true;
  if (raw.reverenceUnlocked) {
    c.reverenceUnlocked = true;
    c.reverence = int(raw.reverence, 0, REVERENCE_MAX, 0);
  }
  // Ghost Eyes (2026-12-16): #68 armed (an id), the id it last used; #47 bit them (for #69).
  if (raw.revGlitch) c.revGlitch = int(raw.revGlitch, 1, 1e15, 1);
  if (raw.revGlitchDone) c.revGlitchDone = int(raw.revGlitchDone, 1, 1e15, 1);
  if (raw.skullBitten) c.skullBitten = true;
  if (Number.isFinite(raw.ghostPenalty)) c.ghostPenalty = int(raw.ghostPenalty, 0, GHOST_PENALTY); // hallucinations' odds
  if (raw.lensHeadSeen) c.lensHeadSeen = true; // found #67 (for #79)
  if (raw.extraDie?.id) c.extraDie = { id: int(raw.extraDie.id, 1, 1e15, 1), sides: raw.extraDie.sides === 20 ? 20 : 12 }; // the extra die, waiting (#76)
  if (raw.deathSaveHarder) c.deathSaveHarder = int(raw.deathSaveHarder, 1, 99, 1); // the wheel of misfortune's skull (#75)
  const items = (Array.isArray(raw.items) ? raw.items : []).slice(0, 500)
    .map((i) => {
      const item = { kind: text(i?.kind, 20) || "Item", name: text(i?.name, 80) || "Item", amount: int(i?.amount, 1, 999999, 1) };
      if (Number.isFinite(i?.charges)) item.charges = int(i.charges, 0, 999, 0); // a Defibrillator's shocks left
      if (typeof i?.catalogId === "string" && /^[\w-]{1,40}$/.test(i.catalogId)) item.catalogId = i.catalogId;
      if (RENAMED_ITEMS[item.catalogId]) item.name = RENAMED_ITEMS[item.catalogId]; // e.g. Brass → Third-Eye Knuckles
      // Black Market items keep where they came from (and whether they are fake).
      if (typeof i?.blackMarket === "string" && /^[\w-]{1,40}$/.test(i.blackMarket)) { item.blackMarket = i.blackMarket; if (i.fake) item.fake = true; if (typeof i.dealer === "string") item.dealer = text(i.dealer, 40); }
      // Wearables: their own id, colour, slot and armor points (broken or not).
      if (typeof i?.uid === "string" && /^[\w-]{1,40}$/.test(i.uid) && ARMOR_SLOTS.includes(i.slot)) {
        Object.assign(item, { uid: i.uid, slot: i.slot, color: text(i.color, 24) || null, amount: 1 });
        item.points = (Array.isArray(i.points) ? i.points : []).slice(0, 20)
          .filter((p) => p && (p.shape === "shell" || p.shape === "shield"))
          .map((p) => ({ shape: p.shape, threshold: int(p.threshold, 1, 1e6, 1), ...(p.broken ? { broken: true } : {}) }));
      } else if (typeof i?.uid === "string" && /^[\w-]{1,40}$/.test(i.uid) && ["holster", "back", "sheath", "bag"].includes(i.slot) && WEAPONS[i.weapon]) {
        // Weapons: their own id, colour and (guns) the rounds left in the magazine.
        const w = WEAPONS[i.weapon];
        Object.assign(item, { uid: i.uid, slot: i.slot, weapon: i.weapon, color: text(i.color, 24) || null, amount: 1 });
        // Attachments: only ones that fit, each once, 4 at most.
        const on = [...new Set(Array.isArray(i.attachments) ? i.attachments : [])].filter((a) => ATTACHMENTS[a] && (ATTACHMENT_FITS[i.weapon] || []).includes(a)).slice(0, MAX_ATTACHMENTS);
        if (on.length) item.attachments = on;
        if (i.broken) item.broken = true; // Fragile guns, the Riot Shield: until repaired
        // Underbarrel guns (the Hydra has two: mag2 and mag3); Amp rounds loaded (Black Market weapons).
        [].concat(w.underbarrel || []).forEach((id, n) => { const key = n ? `mag${n + 2}` : "mag2"; if (i[key] != null) item[key] = int(i[key], 0, WEAPONS[id].magazine, 0); });
        if (i.ampRounds) item.ampRounds = int(i.ampRounds, 0, 999, 0);
        if (i.ampSub && typeof i.ampSub === "object") item.ampSub = { mag2: int(i.ampSub.mag2, 0, 999, 0), mag3: int(i.ampSub.mag3, 0, 999, 0) };
        if (w.magazine) item.mag = int(i.mag, 0, withAttachments(w, on).magazine, 0);
      } else if (typeof i?.uid === "string" && /^[\w-]{1,40}$/.test(i.uid) && i.slot === "mech" && MECHS[i.mech]) {
        // A Mech (2026-11-29): its own armor (broken points stay broken) and the rockets loaded in it.
        Object.assign(item, { uid: i.uid, slot: "mech", mech: i.mech, color: text(i.color, 24) || null, amount: 1, rockets: int(i.rockets, 0, MECHS[i.mech].rockets, 0) });
        item.points = (Array.isArray(i.points) ? i.points : []).slice(0, 200)
          .filter((p) => p && (p.shape === "shell" || p.shape === "shield"))
          .map((p) => ({ shape: p.shape, threshold: int(p.threshold, 1, 1e6, 1), ...(p.broken ? { broken: true } : {}) }));
      } else if (typeof i?.ammo === "string" && AMMO[i.ammo]) item.ammo = i.ammo;
      else if (typeof i?.grenade === "string" && GRENADES[i.grenade]) item.grenade = i.grenade;
      else if (typeof i?.attachment === "string" && ATTACHMENTS[i.attachment]) item.attachment = i.attachment;
      else if (i?.knuckles) item.knuckles = true;
      if (item.uid && item.weapon && i.aftermarket && typeof i.aftermarket === "object") { // Aftermarket buffs are for good
        const am = Object.fromEntries(["mult", "amp", "dice", "bigger"].filter((k) => i.aftermarket[k]).map((k) => [k, true]));
        if (Object.keys(am).length) item.aftermarket = am;
      }
      if (item.uid && item.weapon && i.whitePhos) item.whitePhos = true; // White Phosphorus is for good
      if (item.uid && i.couponed) item.couponed = true; // Coupon Exploit buy: no resale
      if (!item.uid && i.couponAmt) item.couponAmt = int(i.couponAmt, 1, item.amount, 1);
      return item;
    });
  if (items.length) c.items = items;
  if (raw.holdLocked) c.holdLocked = true;
  if (Number.isInteger(raw.holdUnlockedAt)) c.holdUnlockedAt = raw.holdUnlockedAt;
  // What's worn: only real wearables, each in its own slot. Pieces that moved slot (Combat Boots → Feet) move first.
  const rawWorn = { ...(raw.worn && typeof raw.worn === "object" ? raw.worn : {}) };
  fixMovedSlots({ items, worn: rawWorn });
  const worn = {};
  for (const slot of ARMOR_SLOTS) {
    const uid = rawWorn[slot];
    if (items.some((it) => it.uid && it.uid === uid && it.slot === slot)) worn[slot] = uid;
  }
  for (const slot of CARRY_SLOTS) {
    const uid = raw.worn?.[slot];
    const it = items.find((x) => x.uid && x.uid === uid && carryFits(slot, x));
    // An Akimbo pair sits on both hips; anything else is in one place.
    if (it && (!Object.values(worn).includes(uid) || (WEAPONS[it.weapon]?.bothHips && HOLSTER_SLOTS.includes(slot)))) worn[slot] = uid;
  }
  if (items.some((it) => it.slot === "mech" && it.uid === raw.worn?.mech)) worn.mech = raw.worn.mech; // the Mech they pilot
  if (Object.keys(worn).length) c.worn = worn;
  const abilities = splitBrutal({ abilities: Array.isArray(raw.abilities) ? raw.abilities : [] }).abilities.slice(0, 100)
    .map((a) => {
      const info = abilityInfo(a?.id);
      // Known Abilities keep their id (that's what gives them their effect).
      return info.kind
        ? { id: info.id, name: info.name, milestone: int(a?.milestone, 0, 9999, 0) }
        : { name: text(a?.name, 40), milestone: int(a?.milestone, 0, 9999, 0) };
    }).filter((a) => a.name);
  if (abilities.length) c.abilities = abilities;
  // Milestones so far (Milestone-based implants, Guard Up), saved strikes, bans, locks and the last offers.
  if (raw.milestonesSeen) c.milestonesSeen = int(raw.milestonesSeen, 0, 9999, 0);
  if (raw.poolWait) { const wait = int(raw.poolWait, 0, POOL_WAIT, 0); if (wait) c.poolWait = wait; }
  if (["ready", "spent"].includes(raw.goldenToken)) c.goldenToken = raw.goldenToken; // the Golden Token: one time only
  if ([0, 1, 2].includes(raw.logoCall)) c.logoCall = raw.logoCall; // 26letterpublishing: one time only
  if (raw.sevenSpent) c.sevenSpent = true; // the 7 Ball: one time only
  const strikes = savedStrikes(raw); if (strikes.length) c.customStrikes = strikes;
  const known = (list, max) => [...new Set(Array.isArray(list) ? list : [])].filter((id) => typeof id === "string" && abilityInfo(id).kind).slice(0, max);
  const had = known(raw.hadInPool, 600); if (had.length) c.hadInPool = had; // every Ability that has been in their pool
  const bans = known(raw.bannedAbilities, BAN_LIMIT); if (bans.length) c.bannedAbilities = bans;
  const locks = Object.entries(raw.lockedAbilities && typeof raw.lockedAbilities === "object" ? raw.lockedAbilities : {}).filter(([slot, id]) => /^[0-9]$/.test(slot) && known([id], 1).length);
  if (locks.length) c.lockedAbilities = Object.fromEntries(locks);
  if (Array.isArray(raw.recentOffers)) { const recent = raw.recentOffers.slice(-3).map((l) => known(l, 6)); if (recent.length) c.recentOffers = recent; }
  // Lasting effects: a Lazarus waiting, Lazarus Fusion and its threshold, a Coupon Exploit, death saves made.
  if (raw.lazarus) c.lazarus = true;
  if (raw.lazarusFusion) c.lazarusFusion = true;
  if (int(raw.thresholdMod, -99, 99, 0)) c.thresholdMod = int(raw.thresholdMod, -99, 99, 0);
  if (raw.coupon) c.coupon = true;
  if (raw.deceased) { c.deceased = true; if (raw.diedHow) c.diedHow = text(raw.diedHow, 20); if (/^\d{4}-\d{2}-\d{2}$/.test(raw.diedOn || "")) c.diedOn = raw.diedOn; } // the dead stay dead (Jason, 2026-12-23)
  if (int(raw.deathSaves, 0, 99, 0)) c.deathSaves = int(raw.deathSaves, 0, 99, 0);
  if (/^[\w-]{1,40}$/.test(raw.trueSprite || "")) c.trueSprite = raw.trueSprite; // Draco Prime: their own look
  // How often each Ability was passed on (Ban Hammer's extra balls): known ones only.
  const passed = {};
  for (const [id, n] of Object.entries(raw.passed && typeof raw.passed === "object" ? raw.passed : {}).slice(0, 500)) {
    if (abilityInfo(id).kind && int(n, 0, 999, 0)) passed[id] = int(n, 0, 999, 0);
  }
  if (Object.keys(passed).length) c.passed = passed;
  // Installed Cybernetics: known ones only, never past their maximum.
  const cyber = {};
  for (const [id, n] of Object.entries(raw.cybernetics && typeof raw.cybernetics === "object" ? raw.cybernetics : {})) {
    if (CYBERNETICS[id] && !CYBERNETICS[id].installs) { const k = int(n, 0, CYBERNETICS[id].max, 0); if (k) cyber[id] = k; }
  }
  if (Object.keys(cyber).length) c.cybernetics = cyber;
  if (c.cybernetics?.["ghost-eye"]) revealNull(c);
  giveGhostwalkerEyes(c);
  // Drone Shepherd: the flock (how many, how many broken) and the +1 Drone awards.
  const drones = cleanDrones(raw.drones); if (drones) c.drones = drones;
  const awards = cleanDroneAwards(raw.droneAwards); if (awards) c.droneAwards = awards;
  resilienceIsWil(c); // Resilience is a Willpower Skill since 2026-12-23
  c.exertion.max = exertionMax(c);
  c.exertion.current = int(raw.exertion?.current, 0, c.exertion.max, c.exertion.max);
  return c;
}

// Read a file's text. Returns { ok: true, character } or { ok: false, error }.
export function readCharacterFile(source) {
  let data;
  try { data = JSON.parse(source); } catch { return { ok: false, error: "That file isn't a Vector character (it isn't readable)." }; }
  // Accept a bare character too (older or hand-made files).
  const raw = data?.format === FILE_FORMAT ? data.character : data?.character && !data.attributes ? data.character : data;
  if (data?.format === FILE_FORMAT && Number(data.version) > FILE_VERSION) {
    return { ok: false, error: "That file was saved by a newer version of Vector." };
  }
  const character = cleanCharacter(raw);
  return character ? { ok: true, character } : { ok: false, error: "That file isn't a Vector character." };
}
