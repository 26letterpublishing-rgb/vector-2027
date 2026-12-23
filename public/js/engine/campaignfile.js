// Campaign files (Jason, 2026-11-29: "Spaceship Architect has a system where
// the GM can export campaign data locally and load later on. We should add
// this asap."). Everything a campaign keeps in the GM's browser goes in one
// file the GM saves on their computer:
//   - the party (every character, with everything on it: Milestone choices
//     still waiting, Cart Mart orders on the way, Prime, Custom Strikes...)
//   - the play clock (saved paused), the Milestone count
//   - the GM's NPC library and Command Window bonus
//
// A file is JSON: { format: "vector-campaign", version: 1, savedAt, room,
// party: { playerId: character }, clock, milestones, npcs, settings }.
// Loading checks it: each character is rebuilt by cleanCharacter (the same
// safety net as character files) and keeps the room-only extras the GM's
// own file carries.
import { cleanCharacter } from "./charfile.js";
import { cleanSetup } from "./roomsetup.js";
import { cleanBmRoom } from "./blackmarket.js";
import { cleanStartDate, clockMs, newClock } from "./playclock.js";
import { cleanLore } from "./lorevideos.js";
import { cleanNpc, validateNpc, retireOpJohnson } from "./npcs.js";

export const CAMPAIGN_FORMAT = "vector-campaign";
import { cleanStock } from "./weaponlottery.js";
import { cleanStory } from "./story.js";
import { cleanNetRoom } from "./networktasks.js";
import { cleanTopDamage } from "./topdamage.js";
import { cleanGraves } from "./graves.js";
export const CAMPAIGN_VERSION = 1;
export const CAMPAIGN_EXTENSION = ".vector-campaign.json";
const MAX_PARTY = 40;
const MAX_NPCS = 200;

const int = (v, lo, hi, fallback = lo) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
};

// What goes in the file. The clock is saved paused (its reading right now).
export function campaignFile({ graves = [], bmRoom = null, room = null, characters = {}, clock = null, milestones = 0, npcs = [], commandWindowBonus = 0, weaponStock = null, story = null, setup = null, blackMarket = false, networkRoom = null, lore = null, topDamage = null }, now = new Date()) {
  const c = clock || newClock();
  return {
    format: CAMPAIGN_FORMAT,
    version: CAMPAIGN_VERSION,
    savedAt: now.toISOString(),
    room,
    party: JSON.parse(JSON.stringify(characters)),
    clock: { totalMs: clockMs(c, now.getTime()), runningSince: null, session: c.session || 0, heldByFight: false, startDate: cleanStartDate(c.startDate), ended: c.ended || 0, skippedMs: c.skippedMs || 0 },
    milestones: int(milestones, 0, 1e6, 0),
    // Cart Mart's weapon lottery: which weapons the Milestones have added.
    weaponStock: cleanStock(weaponStock),
    blackMarket: Boolean(blackMarket),
    // The Story Console: chapters, Keywords, Quick Checks.
    story: cleanStory(story),
    // The GM's campaign setup (backstory questions, Races, how the party meets...).
    setup: cleanSetup(setup),
    npcs: JSON.parse(JSON.stringify(npcs || [])),
    // The Network: the GM's campaign words, waiting tasks, chains, who finished what.
    networkRoom: cleanNetRoom(networkRoom),
    // Lore Videos: the setting, what's released, who has been shown what.
    lore: cleanLore(lore, c),
    // The highest damage of the campaign and who dealt it (the end credits).
    topDamage: cleanTopDamage(topDamage),
    // The party's dead (the graveyard).
    graves: cleanGraves(graves),
    // The Black Market's dealers, the burned ones and its session number (once-per-session limits count by it).
    ...(bmRoom ? { bmRoom: cleanBmRoom(bmRoom) } : {}),
    settings: { commandWindowBonus: int(commandWindowBonus, 0, 3600, 0) },
  };
}

export function campaignFileName(room, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  return `vector-campaign-${room ? `${String(room).toLowerCase().replace(/[^a-z0-9]+/g, "")}-` : ""}${day}${CAMPAIGN_EXTENSION}`;
}

// One character from the file: cleanCharacter rebuilds every rules field
// safely; anything else the GM's own save carried (room-only extras that
// cleanCharacter leaves out, like waiting Milestone choices or orders) is
// kept as it was.
function restoreCharacter(raw, playerId) {
  const clean = cleanCharacter(raw);
  if (!clean) return null;
  const extras = {};
  for (const [key, value] of Object.entries(raw)) if (!(key in clean) && value !== undefined) extras[key] = value;
  return { ...extras, ...clean, playerId };
}

// Read a file's text. Returns { ok: true, campaign, summary } or { ok: false, error }.
export function readCampaignFile(source) {
  let data;
  try { data = JSON.parse(source); } catch { return { ok: false, error: "That file isn't a Vector campaign (it isn't readable)." }; }
  if (data?.format !== CAMPAIGN_FORMAT) {
    return { ok: false, error: data?.format === "vector-character" ? "That's a single character file. Load it under Load a character from a file." : "That file isn't a Vector campaign." };
  }
  if (Number(data.version) > CAMPAIGN_VERSION) return { ok: false, error: "That campaign was saved by a newer version of Vector." };
  const party = {};
  const skipped = [];
  for (const [playerId, raw] of Object.entries(data.party && typeof data.party === "object" ? data.party : {}).slice(0, MAX_PARTY)) {
    if (!/^[\w-]{1,80}$/.test(playerId)) continue;
    const c = restoreCharacter(raw, playerId);
    if (c) party[playerId] = c; else skipped.push(String(raw?.name || "a character"));
  }
  const k = data.clock || {};
  const clock = { ...newClock(), totalMs: int(k.totalMs, 0, 1e13, 0), session: int(k.session, 0, 1e6, 0), startDate: cleanStartDate(k.startDate), skippedMs: int(k.skippedMs, 0, 1e13, 0), ended: Math.min(int(k.ended, 0, 1e6, 0), int(k.session, 0, 1e6, 0)) };
  const npcs = retireOpJohnson((Array.isArray(data.npcs) ? data.npcs : []).slice(0, MAX_NPCS)
    .filter((t) => t && typeof t === "object" && typeof t.id === "string" && !validateNpc(t))
    .map(cleanNpc));
  const campaign = {
    room: typeof data.room === "string" ? data.room.slice(0, 12) : null,
    savedAt: typeof data.savedAt === "string" ? data.savedAt : null,
    party,
    clock,
    milestones: int(data.milestones, 0, 1e6, 0),
    // Files saved before the weapon lottery: the standard weapons only.
    weaponStock: cleanStock(data.weaponStock),
    blackMarket: Boolean(data.blackMarket),
    story: data.story ? cleanStory(data.story) : null, // older files: keep the GM's current story
    setup: cleanSetup(data.setup), // older files: null (the room keeps its own)
    npcs: npcs.length ? npcs : null, // null: keep the GM's current library
    commandWindowBonus: int(data.settings?.commandWindowBonus, 0, 3600, 0),
    lore: cleanLore(data.lore, clock),
    topDamage: cleanTopDamage(data.topDamage), // older files: none yet
    graves: cleanGraves(data.graves),
    bmRoom: data.bmRoom ? cleanBmRoom(data.bmRoom) : null, // older files: the room keeps its own
    networkRoom: data.networkRoom ? cleanNetRoom(data.networkRoom) : null, // older files: the room keeps its own
  };
  return { ok: true, campaign, skipped };
}
