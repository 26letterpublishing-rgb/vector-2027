// The second bug hunt of 2026-12-23: money and growth, rooms and connections.
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; } };
globalThis.sessionStorage = globalThis.localStorage;
globalThis.addEventListener ||= () => {};
globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
const every = globalThis.setInterval;
globalThis.setInterval = (f, ms) => { const t = every(f, ms); t.unref?.(); return t; };

const { LobbyHost, LobbyGuest, buildRoomCharacter } = await import("../public/js/net/lobby.js");
const { createCharacter } = await import("../public/js/engine/creation.js");
const { newSetup } = await import("../public/js/engine/roomsetup.js");
const { bmItem, BM_ITEMS, cleanBmRoom } = await import("../public/js/engine/blackmarket.js");
const { fenceItem, fenceValue } = await import("../public/js/engine/courier.js");
const { useItem, undoUse } = await import("../public/js/engine/itemuse.js");
const { characterFile, cleanCharacter } = await import("../public/js/engine/charfile.js");
const { campaignFile, readCampaignFile } = await import("../public/js/engine/campaignfile.js");
const { addCatalogLine, repairItem, sellItem, wearItem, CATALOG } = await import("../public/js/engine/shop.js");
const { teachAtMilestone } = await import("../public/js/engine/teaching.js");
const { addToInbox, inboxEntry, INBOX_MAX } = await import("../public/js/engine/inbox.js");
const { networkTick, cleanNetRoom } = await import("../public/js/engine/networktasks.js");
const { keepForPlayer, unconfirmed, dropFiles } = await import("../public/js/net/outbox.js");
const { pausedClock } = await import("../public/js/ui/snapshots.js");
const { WEAPONS } = await import("../public/js/engine/config.js");

const pc = (o = {}) => createCharacter({ name: "Tess", race: "Human", className: "Black Courier", skills: ["Awareness", "Athletics", "Melee", "Firearms"], ...o });
const own = (c, ...ids) => { (c.abilities ||= []).push(...ids.map((id) => ({ id, name: id, milestone: 1 }))); return c; };
let codes = 0;
function host(characters = { p1: pc() }) {
  const h = new LobbyHost({});
  h.code = `HB${codes += 1}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.players = Object.keys(characters).map((id) => ({ id, name: id, online: true }));
  h.characters = characters;
  return h;
}

test("Fence: a box of ammo is sold once, all of it, paid by the rounds left", () => {
  const box = BM_ITEMS.find((i) => i.kind === "ammo" && i.price >= 10);
  const c = own(pc(), "bc:fence");
  c.items = [{ kind: "Item", name: box.name, blackMarket: box.id, ammo: box.ammo, amount: box.rounds }];
  assert.equal(fenceValue(c.items[0]), Math.floor(box.price / 2));
  assert.equal(fenceItem(c, 0).yomi, Math.floor(box.price / 2));
  assert.equal(c.items.length, 0);
});

test("Fence: a double tap never sells the next item", () => {
  const c = own(pc(), "bc:fence");
  const [a, b] = BM_ITEMS.filter((i) => i.kind === "gear");
  c.items = [a, b].map((i) => ({ kind: "Item", name: i.name, amount: 1, blackMarket: i.id }));
  const h = host({ p1: c });
  h.courier("p1", { op: "fence", index: 0, name: a.name });
  h.courier("p1", { op: "fence", index: 0, name: a.name });
  assert.deepEqual(c.items.map((i) => i.name), [b.name]);
});

test("Undo on a used item leaves what happened since alone", () => {
  const c = pc();
  c.items = [{ kind: "Item", name: "DNRoid", amount: 1, blackMarket: "dnroid" }];
  c.attributes.STR.dice = [6, 4]; c.attributes.HTH.dice = [8, 4];
  const r = useItem({ party: { p1: c }, userId: "p1", index: 0, name: "DNRoid", rng: () => 0 });
  assert.equal(r.ok, true);
  assert.deepEqual([c.attributes.STR.dice, c.attributes.HTH.dice], [[6, 4, 4], [4]]);
  c.attributes.STR.dice = [10, 6, 4, 4]; // bought since
  c.attributes.REA.dice = [8, 8];
  c.cybernetics = { "subdermal-plating": 1 };
  c.hp.core = 2;
  undoUse({ p1: c }, r.use);
  assert.deepEqual(c.attributes.STR.dice, [10, 6, 4]);
  assert.deepEqual(c.attributes.HTH.dice, [8, 4]);
  assert.deepEqual(c.attributes.REA.dice, [8, 8]);
  assert.deepEqual(c.cybernetics, { "subdermal-plating": 1 });
  assert.equal(c.hp.core, 2);
  assert.equal(c.items.length, 1);
});

test("a character file keeps Milestones, strikes, bans, lasting effects, Aftermarket buffs and an Akimbo pair", () => {
  const c = pc();
  Object.assign(c, { milestonesSeen: 12, customStrikes: [{ name: "Jab", type: "punch", prep: 1, exec: 0, rec: 0 }], bannedAbilities: ["brutal-fusion"], lockedAbilities: { 1: "lock-on" }, lazarusFusion: true, thresholdMod: -1, deathSaves: 3, coupon: true });
  const pair = CATALOG.find((i) => i.weapon && WEAPONS[i.weapon].bothHips);
  addCatalogLine(c, { id: pair.id, name: pair.name, qty: 1 });
  const gun = c.items.at(-1);
  gun.aftermarket = { mult: true };
  assert.equal(wearItem(c, "hip-left", gun.uid).ok, true);
  const back = cleanCharacter(JSON.parse(JSON.stringify(characterFile(c).character)));
  for (const k of ["milestonesSeen", "bannedAbilities", "lockedAbilities", "lazarusFusion", "thresholdMod", "deathSaves", "coupon", "worn"]) assert.deepEqual(back[k], c[k], k);
  assert.equal(back.customStrikes.length, 1);
  assert.deepEqual(back.items.find((i) => i.uid === gun.uid).aftermarket, { mult: true });
});

test("a repaired weapon keeps its buffs and its no-resale mark; one Defibrillator sold takes its charges", () => {
  const c = pc();
  c.karma = 1e6;
  const w = CATALOG.find((i) => i.weapon);
  addCatalogLine(c, { id: w.id, name: w.name, qty: 1 });
  Object.assign(c.items.at(-1), { broken: true, aftermarket: { amp: true }, couponed: true });
  const r = repairItem(c, c.items.at(-1).uid, 0);
  addCatalogLine(c, r.order.lines[0]);
  assert.deepEqual([c.items.at(-1).aftermarket, c.items.at(-1).couponed], [{ amp: true }, true]);
  c.items = [];
  addCatalogLine(c, { id: "cm-defib", name: "Defibrillator", qty: 2 });
  const full = c.items[0].charges;
  assert.equal(sellItem(c, "cm-defib").ok, true);
  assert.equal(c.items[0].charges, full / 2);
});

test("Mentor reveals the Attribute of the Skill it teaches", () => {
  const teacher = own(pc({ name: "T" }), "mentor"), student = pc({ name: "S" });
  teacher.skills = { Medical: 5 }; student.skills = {};
  student.attributes.INT.visible = false;
  teachAtMilestone({ a: teacher, b: student }, 1, () => 0);
  assert.equal(student.skills.Medical, 1);
  assert.equal(student.attributes.INT.visible, true);
});

test("the inbox never drops what still waits for the GM", () => {
  let list = [inboxEntry({ kind: "request", from: "p1", request: { action: "rest", label: "Rest" } })];
  for (let i = 0; i < INBOX_MAX + 50; i += 1) list = addToInbox(list, inboxEntry({ from: "p1", text: `${i}` }));
  assert.equal(list.length, INBOX_MAX);
  assert.equal(list[0].request.status, "pending");
});

test("orders and finished tasks are asked again when their inbox line is gone; a deleted character's lines go", () => {
  const c = pc();
  c.bmOrders = [{ id: "o1", itemId: "x", name: "Ghost Key", price: 5, dealer: "nobody", outcome: "clean", status: "placed", suggest: { minutes: 3, time: "x", place: "y" } }];
  c.netTasks = [{ id: "t1", teaser: "Go", text: "Go there", karma: 5, status: "waiting" }];
  const h = host({ p1: c });
  h.rescueInbox();
  h.rescueInbox();
  assert.deepEqual(h.inbox.map((e) => e.drop?.stage || e.request?.taskId), ["schedule", "t1"]);
  h.deleteCharacter("p1");
  assert.equal(h.inbox.length, 0);
});

test("a tab that takes the room back reads the newest script and inbox", () => {
  const h = host();
  h.toInbox({ from: "p1", text: "old" });
  const other = host();
  other.code = h.code;
  other.toInbox({ from: "p1", text: "new" });
  assert.equal(h.inbox.length, 1);
  h.forgetCopies();
  assert.equal(h.inbox.length, 2);
});

test("a snapshot's play clock comes back paused where it was", () => {
  const snap = { code: "ABCD", at: 5000, data: { "vector.clock.ABCD": JSON.stringify({ totalMs: 1000, runningSince: 4000 }) } };
  const clock = JSON.parse(pausedClock(snap)["vector.clock.ABCD"]);
  assert.deepEqual([clock.totalMs, clock.runningSince], [2000, null]);
});

test("a campaign file keeps skipped time and the Black Market's session", () => {
  const bmRoom = cleanBmRoom(null); bmRoom.session = 4;
  const r = readCampaignFile(JSON.stringify(campaignFile({ characters: {}, clock: { totalMs: 9e6, runningSince: null, session: 2, skippedMs: 8e6 }, bmRoom })));
  assert.equal(r.campaign.clock.skippedMs, 8e6);
  assert.equal(r.campaign.bmRoom.session, 4);
});

test("a chain's next step for someone who is gone or dead asks the GM", () => {
  for (const characters of [{}, { p9: { ...pc(), deceased: true, netTasks: [] } }]) {
    const net = cleanNetRoom(null);
    net.chains = { c1: { id: "c1", steps: [{ teaser: "A", text: "a", karma: 1 }], open: true, idx: 0 } };
    net.queue = [{ id: "c1-0", at: 0, target: "p9", task: { teaser: "A", text: "a", karma: 1 }, chain: { id: "c1", step: 0 } }];
    assert.equal(networkTick(net, characters, 10, { online: [], rng: () => 0.99 }).filter((e) => e.type === "chain-broken").length, 1);
  }
});

test("a character made while the GM was away isn't lost to a taken color", () => {
  const setup = { ...newSetup(), backstory: "unused", locked: true };
  const choices = { name: "Bo", race: "Human", className: "Black Courier", skills: ["Awareness", "Athletics", "Melee", "Firearms"], sprite: "Commuter", color: "#14b8a6", profile: {} };
  const others = [{ name: "Ann", color: "#14b8a6" }];
  assert.match(buildRoomCharacter("p2aaaaaa", choices, setup, others).error || "", /Color ID/);
  const { character } = buildRoomCharacter("p2aaaaaa", choices, setup, others, { built: true });
  assert.equal(character.name, "Bo");
  assert.notEqual(character.color, "#14b8a6");
});

test("missed messages: kept per player, and a deleted file's message isn't sent again", () => {
  keepForPlayer("OUT1", "p1", { type: "message", text: "private" });
  for (let i = 0; i < 60; i += 1) keepForPlayer("OUT1", "p2", { type: "message", text: `${i}`, file: { id: `f${i}` } });
  assert.equal(unconfirmed("OUT1", "p1").length, 1);
  assert.equal(unconfirmed("OUT1", "p2").length, 40);
  dropFiles("OUT1", ["f59"]);
  assert.equal(unconfirmed("OUT1", "p2").length, 39);
});

test("the phone hears that a Milestone choice was refused", () => {
  let heard = 0;
  const g = new LobbyGuest({ code: "ABCD", name: "x", playerId: "p1aaaaaa", onMilestoneRefused: () => { heard += 1; } });
  g.handlers.onMilestoneRefused?.({});
  assert.equal(heard, 1);
});

test("full browser storage: the room goes on and the GM is told once", () => {
  const h = host();
  const set = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = () => { throw new Error("full"); };
  try { h.save(); h.save(); } finally { globalThis.localStorage.setItem = set; }
  assert.equal(h.inbox.filter((e) => /storage is full/.test(e.text)).length, 1);
});

// ---------- round four ----------
test("a check that couldn't be sent waits, and goes out when the GM is back", () => {
  const h = host();
  h.fromPlayer("p1", { type: "load-character", character: characterFile(pc({ name: "Old" })) });
  const back = [];
  h.resendChecks = (pid) => back.push(pid);
  h.receive({ type: "players", players: h.players });
  assert.deepEqual(back, []);
  h.cameBack = true;
  h.receive({ type: "players", players: h.players });
  h.receive({ type: "players", players: h.players });
  assert.deepEqual(back, ["p1"]);
});

test("a Load request survives the GM's reload", () => {
  const h = host();
  h.loadRequests = { p1: { character: pc({ name: "Old" }), at: Date.now() } };
  const again = host(h.characters);
  again.code = h.code;
  assert.equal(again.loadRequests.p1.character.name, "Old");
  again.declineLoad("p1");
  h._loads = null;
  assert.deepEqual(h.loadRequests, {});
});

test("a task that goes live by itself reaches the phones", () => {
  const h = host();
  h.netTick();
  h.characters.p1.netTasks = [{ id: "t", teaser: "Soon", text: "x", karma: 5, status: "open", liveAt: h.clockNow + 1000, endsAt: h.clockNow + 9e6 }];
  h.netTick();
  h.sent.length = 0;
  h.netTick();
  assert.equal(h.sent.some((m) => m.type === "lobby"), false);
  h.clock.totalMs = (h.clock.totalMs || 0) + 2000;
  h.netTick();
  assert.ok(h.sent.some((m) => m.type === "lobby"));
});

test("a phone ignores a late, older update, and lets a character go", () => {
  const g = new LobbyGuest({ code: "HBGG", playerId: "p1", name: "T", handlers: {} });
  const at = (seq, name, boot = "a") => g.receive({ type: "lobby", boot, seq, players: [], characters: { p1: { name } } });
  at(2, "new"); at(1, "old");
  assert.equal(g.character.name, "new");
  at(1, "reloaded", "b");
  assert.equal(g.character.name, "reloaded");
  g.held = [{ heldId: "h1" }];
  g.heldAck({ id: "h1", character: null, gone: true });
  assert.equal(g.character, null);
});

test("a check that reveals Willpower gives its Exertion", () => {
  const c = pc(), h = host({ p1: c });
  c.attributes.WIL = { ...c.attributes.WIL, visible: false, dice: [4, 4, 4, 4, 4, 4] };
  c.exertion = { current: 0, max: 0 };
  h.sendCheck("p1", { attr: "WIL" });
  assert.ok(c.exertion.max > 0 && c.exertion.current === c.exertion.max);
});
