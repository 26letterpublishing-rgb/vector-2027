// Jason's rulings on the open questions of the second bug hunt (2026-12-23).
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; } };
globalThis.sessionStorage = globalThis.localStorage;
globalThis.addEventListener ||= () => {};
globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
const every = globalThis.setInterval;
globalThis.setInterval = (f, ms) => { const t = every(f, ms); t.unref?.(); return t; };

const { Combat } = await import("../public/js/engine/combat.js");
const { makeDuelFighter, exertionMax } = await import("../public/js/engine/rules.js");
const { createBoard, sameHex, hexCenter } = await import("../public/js/engine/hexgrid.js");
const { addCatalogLine, catalogItem, wearItem, deliverDue } = await import("../public/js/engine/shop.js");
const { useFightAbility } = await import("../public/js/engine/fightabilities.js");
const { packFight, readFight, restoreFight } = await import("../public/js/engine/fightsave.js");
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { createCharacter } = await import("../public/js/engine/creation.js");
const { invertCheck, INVERTED_OUTCOME } = await import("../public/js/engine/dicetricks.js");
const { keywordName } = await import("../public/js/engine/story.js");

let n = 0;
const uid = () => `it-${++n}`;
const buy = (c, id, qty = 1) => { addCatalogLine(c, { id, name: catalogItem(id).name, qty, color: null }, uid); return c.items.at(-1); };
const tough = (c) => { c.hp = { stability: 10, core: 10 }; };
function fighter(id, { team = "pc", rating = 6, abilities = [], skills = {}, setup } = {}) {
  const c = makeDuelFighter({ id, name: id, team, rating });
  c.abilities = abilities.map((x) => ({ id: x }));
  Object.assign(c.skills, skills);
  setup?.(c);
  c.exertion.max = exertionMax(c); c.exertion.current = c.exertion.max;
  return c;
}
function fight(a, b, d = 2) {
  const cb = new Combat({ board: createBoard({ cols: 12, rows: 6 }), fighters: [fighter("a", a), fighter("b", { team: "npc", ...b })], rng: () => 0.5, carryOver: true });
  cb.session = 1; cb.events = []; cb.on((e) => cb.events.push(e));
  cb.place("a", { col: 1, row: 1 }); cb.place("b", { col: 1 + d, row: 1 });
  assert.ok(cb.begin());
  return cb;
}
// Advance until it's this fighter's decision; everyone else holds.
function turn(cb, id) {
  for (let i = 0; i < 4000; i += 1) {
    const p = cb.state.pending;
    if (p?.type === "decision" && p.unitId === id) return true;
    if (p?.type === "decision") cb.hold(p.unitId); else if (p) return false;
    cb.advance(0.05);
  }
  return false;
}
// Play what's pending: the attacker rolls top dice, the defender 1s.
function resolve(cb, dmg = 5, dodge = 1) {
  for (let i = 0; i < 80 && cb.state.pending?.type === "resolution"; i += 1) {
    const p = cb.state.pending;
    if (p.step.endsWith("-exertion")) cb.chooseExertion(0);
    else if (p.step === "damage-confirm") cb.confirmDamageRoll(0);
    else if (p.step.startsWith("poise")) cb.answerPoise({});
    else if (p.step === "sidestep") return;
    else { const s = cb.rollSpec(); cb.submitRoll(s.sides.map((x) => (p.step === "attack-roll" ? x : p.step === "defense-roll" ? Math.min(x, dodge) : Math.min(x, dmg)))); }
  }
}
function act(cb, id, choice, dmg) {
  assert.ok(turn(cb, id));
  const r = cb.choose(id, choice);
  assert.ok(r.ok, r.error);
  for (let i = 0; i < 400; i += 1) {
    const p = cb.state.pending;
    if (p?.type === "resolution") { resolve(cb, dmg); break; }
    if (p?.type === "decision") cb.hold(p.unitId);
    cb.advance(0.05);
  }
}
const gunOf = (cb, id = "a") => cb.guns(cb.unit(id))[0].uid;
const { neighbors } = await import("../public/js/engine/terrain.js");
const { sellValue, sellItem } = await import("../public/js/engine/shop.js");
const { fenceValue, fenceItem } = await import("../public/js/engine/courier.js");
const { cleanCharacter } = await import("../public/js/engine/charfile.js");
const { useItem, undoUse, undoBlocked } = await import("../public/js/engine/itemuse.js");
const { makeTask } = await import("../public/js/engine/networktasks.js");
const { newClock, stopIfAway, clockMs, resumeClock, loadClock, saveClock } = await import("../public/js/engine/playclock.js");
const { birthdayNote } = await import("../public/js/net/lobby.js");
const { HostRoom } = await import("../public/js/net/room.js");
const { keptThrow, keepThrow, keptRoll, forgetRoll, clearKept } = await import("../public/js/ui/keptroll.js");
const { CLASSES } = await import("../public/js/engine/creation.js");

const give = (c, id, line = {}) => { addCatalogLine(c, { id, name: catalogItem(id).name, qty: 1, color: null, ...line }, uid); return c.items.at(-1); };
const run = (cb, secs) => { for (let t = 0; t < secs; t += 0.05) { const p = cb.state.pending; if (p?.type === "decision") cb.hold(p.unitId); else if (p) return; cb.advance(0.05); } };
const pcOf = (name, birthday = null) => { const c = createCharacter({ name, race: "Human", className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"], birthday }); return c; };
function lobby(chars) {
  const h = new LobbyHost({});
  h.code = `R${Math.random().toString(36).slice(2, 7)}`; h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.characters = chars; h.players = Object.keys(chars).map((id) => ({ id, online: true, name: id }));
  return h;
}

test("3: a reload keeps the first roll; a paid reroll doesn't; an old or wrong one is ignored", () => {
  keepThrow("fight:R:1", 0, [5, 3]);
  assert.deepEqual(keptThrow("fight:R:1", 0, [6, 6]), [5, 3]);
  assert.equal(keptThrow("fight:R:1", 0, [4, 6]), null, "doesn't fit the dice");
  assert.equal(keptThrow("fight:R:1", 1, [6]), null);
  keepThrow("fight:R:1", 1, [4]); keepThrow("check:9", 0, [2], 1);
  forgetRoll("fight:R:1", 1);
  assert.deepEqual(keptRoll("fight:R:1").throws, [[5, 3]]);
  forgetRoll("fight:R:1");
  assert.equal(keptRoll("fight:R:1"), null);
  keepThrow("fight:R:2", 0, [1]); clearKept("fight:");
  assert.equal(keptRoll("fight:R:2"), null);
  assert.equal(keptRoll("check:9").extra, 1);
});

test("4: the Command Window waits for a dropped phone, 30 s at most", () => {
  const cb = fight({}, {});
  assert.ok(turn(cb, "a"));
  const left = cb.state.pending.commandRemaining;
  cb.windowHeld = true;
  for (let i = 0; i < 299; i += 1) cb.advance(0.1);
  assert.equal(cb.state.pending.commandRemaining, left); assert.equal(cb.state.pending.held, true);
  for (let i = 0; i < 10; i += 1) cb.advance(0.1);
  assert.ok(cb.state.pending.commandRemaining < left); assert.equal(cb.state.pending.held, false);
});

test("5: a phone that just dropped is waited for 10 s", () => {
  const h = new HostRoom({ combat: { on: () => {} }, storageKey: "x" });
  h.seats = { a: "p1" }; h.players = [{ id: "p1", online: false }]; h.wentOff = { p1: Date.now() - 4000 };
  assert.equal(h.justDropped("a", 10000), true);
  assert.equal(h.justDropped("b", 10000), false);
  h.wentOff.p1 = Date.now() - 11000;
  assert.equal(h.justDropped("a", 10000), false);
  h.wentOff.p1 = Date.now(); h.players[0].online = true;
  assert.equal(h.justDropped("a", 10000), false);
});

test("6: Mandela Teleport while a punch is on its way: the fight goes on cleanly", () => {
  const cb = fight({ setup: tough }, { abilities: ["ge:mandela-teleport"], setup: tough }, 1);
  assert.ok(turn(cb, "a"));
  assert.ok(cb.choose("a", { id: "punch", targetId: "b" }).ok);
  cb.advance(0.1);
  cb.state.freeze = null;
  const was = [{ ...cb.hexOf(cb.unit("a")) }, { ...cb.hexOf(cb.unit("b")) }];
  assert.ok(useFightAbility(cb, "b", "ge:mandela-teleport", { targetId: "a" }).ok);
  assert.ok(sameHex(cb.hexOf(cb.unit("a")), was[1]) && sameHex(cb.hexOf(cb.unit("b")), was[0]));
  for (let i = 0; i < 400; i += 1) { if (cb.state.pending?.type === "resolution") resolve(cb); else if (cb.state.pending?.type === "decision") cb.hold(cb.state.pending.unitId); cb.advance(0.05); }
  assert.equal(cb.state.status, "running"); assert.ok(cb.unit("a").phase);
});

test("15, 16, 17: asleep 30 s at most; an ally on the hex wakes them in 1 s; an enemy can't", () => {
  const sleepy = (cb) => { const u = cb.unit("b"); u.asleep = true; u.sleepUntil = cb.state.time + 30; u.character.hp = { stability: 3, core: 5 }; cb.defeat(u); return u; };
  const cb = fight({}, {}, 1), u = sleepy(cb);
  cb.unit("b").pos = { ...cb.unit("a").pos };
  assert.deepEqual(cb.wakeTargets(cb.unit("a")), [], "an enemy");
  u.character.team = "pc"; // now friends
  assert.equal(cb.wakeTargets(cb.unit("a")).length, 1);
  assert.ok(cb.availableActions("a").some((x) => x.id === "wake"));
  cb.wakeUp(u, cb.unit("a"));
  assert.deepEqual([u.defeated, u.asleep, u.sleepUntil, u.character.hp.core], [false, false, null, 5]);
});

test("14, 35: a Riot Shield stops an explosion from any side", () => {
  const cb = fight({ setup: (c) => { const g = buy(c, "riot-shield"); wearItem(c, ["backL", "backR", "back", "hipL", "hipR"].find((x) => wearItem(c, x, g.uid).ok), g.uid); } }, {}, 1);
  const a = cb.unit("a"), b = cb.unit("b"), hp = JSON.stringify(a.character.hp);
  for (const facing of [0, 90, 180, 270]) { a.facing = facing; assert.ok(cb.riotShield(a, b, true), String(facing)); }
  a.facing = 180;
  assert.equal(cb.riotShield(a, b), null, "a bullet from behind still gets past");
  const r = cb.dealDamage(b, a, { applied: 5, total: 5, mults: [] }, { results: [5], raw: 5, pf: { kind: "grenade" }, critical: false, targetPhase: "decision" });
  assert.equal(JSON.stringify(a.character.hp), hp); assert.equal(r.shielded, true);
});

test("19: a drifting grenade stops at the near side of a wall", () => {
  const cb = fight({}, {});
  const free = cb.driftFrom({ col: 5, row: 3 }, 2);
  assert.deepEqual([free.moved, free.wall], [2, false]);
  const hex = { col: 5, row: 3 }, at = hexCenter(cb.board, hex);
  cb.board.walls = neighbors(cb.board, hex).map((n, i) => { // walled in on every side
    const c = hexCenter(cb.board, n), m = { x: (at.x + c.x) / 2, y: (at.y + c.y) / 2 }, dx = (c.x - at.x) / 2, dy = (c.y - at.y) / 2;
    return { id: `w${i}`, type: "wall", a: { x: m.x - dy, y: m.y + dx }, b: { x: m.x + dy, y: m.y - dx } };
  });
  const shut = cb.driftFrom(hex, 2);
  assert.deepEqual([shut.hex, shut.moved, shut.wall], [hex, 0, true]);
});

test("20, 23: weapons can be fenced; broken gear is worth half as much", () => {
  const c = fighter("f", { abilities: ["bc:fence"] }); c.items = [];
  const g = give(c, "riot-shield"), price = catalogItem("riot-shield").price;
  assert.equal(sellValue(g), Math.floor(price / 2));
  assert.equal(fenceValue(g), Math.floor(price / 500));
  g.broken = true;
  assert.equal(sellValue(g), Math.floor(price / 4));
  assert.equal(fenceValue(g), Math.floor(price / 1000));
  delete g.broken;
  if (fenceValue(g)) assert.equal(fenceItem(c, 0, g.name).yomi, Math.floor(price / 500));
});

test("21: nothing in a stack bought with a Coupon Exploit is resold", () => {
  const c = fighter("s"); c.items = []; c.karma = 0;
  const id = "ammo-hnt", rounds = catalogItem(id).rounds;
  const box = give(c, id, { coupon: 1 });
  assert.equal(sellValue(box), null); assert.equal(sellItem(c, id).ok, false);
  give(c, id);
  assert.equal(box.amount, rounds * 2);
  assert.equal(sellValue(box), Math.floor(catalogItem(id).price / 2));
  assert.equal(cleanCharacter({ ...pcOf("Zed"), items: [box] }).items[0].couponAmt, rounds, "kept in a file");
  box.amount = 3; give(c, id); // used most of the coupon ones: 3 left of them
  assert.equal(box.couponAmt, 3);
});

test("22: no undo for a Coupon Exploit once the discount is used", () => {
  const party = { p: fighter("p") };
  party.p.items = [{ kind: "Item", name: "Coupon Exploit", blackMarket: "coupon-exploit", amount: 1 }];
  const r = useItem({ party, userId: "p", index: 0, session: 1, online: ["p"] });
  assert.ok(r.ok, r.error);
  assert.equal(undoBlocked(party, r.use), "");
  delete party.p.coupon;
  assert.match(undoBlocked(party, r.use), /already used/);
  assert.equal(undoUse(party, r.use), false);
  party.p.coupon = true;
  assert.equal(undoUse(party, r.use), true);
});

test("24: the dead stay dead in a file", () => {
  assert.equal(cleanCharacter({ ...pcOf("Zed"), deceased: true }).deceased, true);
  assert.equal(cleanCharacter(pcOf("Zed")).deceased, undefined);
});

test("26: the play clock stops when Vector is closed; a refresh changes nothing", () => {
  const c = { ...newClock(), session: 2, totalMs: 1000, runningSince: 10_000 };
  assert.equal(stopIfAway(c, 50_000, 50_000 + 60_000), false);
  assert.equal(stopIfAway(c, 0, 9e9), false, "no record: left alone");
  assert.equal(stopIfAway(c, 50_000, 9e9), true);
  assert.deepEqual([clockMs(c, 9e9), c.runningSince, c.stoppedAt], [41_000, null, 50_000]);
  resumeClock(c, 9e9);
  assert.equal(c.stoppedAt, undefined);
  const k = { ...newClock(), session: 1, runningSince: Date.now() - 3600_000 };
  saveClock("CLK", k); localStorage.setItem("vector.clockSeen.CLK", String(Date.now() - 1800_000));
  const back = loadClock("CLK");
  assert.equal(back.runningSince, null); assert.ok(Math.abs(back.totalMs - 1800_000) < 2000);
  assert.equal(loadClock("CLK").totalMs, back.totalMs);
});

test("27: a task due by midnight gives at least an hour", () => {
  const H = 3600_000, due = (h) => makeTask({ teaser: "t", text: "t", midnight: true }, { now: h * H, words: {} }).endsAt / H;
  assert.equal(due(20), 24); assert.equal(due(23), 24); assert.equal(due(23.5), 48); assert.equal(due(0), 24);
});

test("29, 32: birthday notes start after session 2; a missed one up to 2 weeks late", () => {
  const h = lobby({ p1: pcOf("Zoe", { month: 3, day: 5 }), p2: pcOf("Al") });
  const notes = () => h.sent.filter((m) => m.type === "message").map((m) => m.text);
  const at = (startDate, days, session, ended = 0) => { h.sent = []; h._bdays = []; h._bdaysCode = h.code; h.clock = { ...newClock(), startDate, totalMs: days * 86400_000, session, ended }; h.noteBirthdays(); return notes(); };
  assert.deepEqual(at("2082-03-01", 4, 1), []);
  assert.deepEqual(at("2082-03-01", 4, 2), []);
  assert.deepEqual(at("2082-03-01", 4, 2, 2), [birthdayNote("Zoe")]);
  assert.deepEqual(at("2082-03-01", 7, 3), ["You missed Zoe's birthday, 3 days ago."]);
  h.noteBirthdays(); assert.equal(notes().length, 1, "once");
  assert.deepEqual(at("2082-03-01", 18, 3).length, 1, "14 days");
  assert.deepEqual(at("2082-03-01", 19, 3), []);
  assert.deepEqual(at("2082-03-06", 2, 3), [], "before the campaign began");
});

test("30: kept out of fights until the first tour is done", async () => {
  const h = lobby({ p1: Object.assign(pcOf("New"), { touring: true }) });
  assert.equal(h.playerView(h.characters.p1).touring, true, "the phone sees it");
  h.fromPlayer("p1", { type: "tour-done" });
  assert.equal(h.characters.p1.touring, undefined);
});

test("31: \"All\" and Milestones skip the dead; by name they still get it", () => {
  const h = lobby({ p1: pcOf("Al"), p2: Object.assign(pcOf("Bo"), { deceased: true }) });
  assert.deepEqual(h.targets("all"), ["p1"]); assert.deepEqual(h.targets("p2"), ["p2"]);
  h.give("all", "Karma", 5);
  assert.equal(h.characters.p2.karma || 0, pcOf("Bo").karma || 0);
});
