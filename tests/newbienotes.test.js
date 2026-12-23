// Jason's notes after the newbie room (2026-12-22): Milestones drawn when opened, the last three left out, lost
// connections, no Melee while prone, Showstopper off in practice, a stopwatch on every timed Ability.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const store = new Map();
globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.sessionStorage ||= globalThis.localStorage;
globalThis.addEventListener ||= () => {};
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const { LobbyHost, LobbyGuest } = await import("../public/js/net/lobby.js");
const { GuestRoom } = await import("../public/js/net/room.js");
const { watchStream, SILENT_MS } = await import("../public/js/net/watchdog.js");
const { addAward, rollOffer, recentOffers } = await import("../public/js/engine/milestoneoffers.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
const { Combat } = await import("../public/js/engine/combat.js");
const { makeDuelFighter } = await import("../public/js/engine/rules.js");
const { createBoard } = await import("../public/js/engine/hexgrid.js");
const { lottery } = await import("../public/js/engine/abilities.js");

const newbie = () => createCharacter({ name: "Nub", race: RACES[0], className: CLASSES[0], skills: ["Computers", "Psychology", "Awareness", "Athletics"] });
const copy = (x) => JSON.parse(JSON.stringify(x));
function host(c) {
  const h = new LobbyHost({});
  h.code = `N${Math.random().toString(36).slice(2, 7)}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.save = () => {}; h.broadcast = () => {}; h.onChange = () => {};
  h.players = [{ id: "p1", name: "Jo" }];
  h.characters = { p1: c };
  return h;
}

test("the last three Milestones' offers stay out of the next one, 15 in a row", () => {
  const c = newbie(), h = host(c), seen = [];
  for (let i = 0; i < 15; i++) h.milestoneComplete();
  while (c.pendingMilestones) {
    const m = c.pendingMilestones[0];
    h.openMilestone("p1", m.n);
    assert.equal(m.options.length, 3);
    for (const id of seen.slice(-3).flat()) assert.ok(!m.options.includes(id), `${id} came back too soon`);
    seen.push([...m.options]);
    h.chooseMilestone("p1", { n: m.n, pick: "xp" });
  }
  assert.equal(seen.length, 15);
  assert.equal(recentOffers(c).length, 3);
});

test("what they buy first counts for the Milestones after it", () => {
  const c = newbie(), h = host(c);
  h.milestoneComplete(); h.milestoneComplete();
  h.openMilestone("p1", 1);
  h.chooseMilestone("p1", { n: 1, pick: "xp" });
  const before = new Set(lottery(c).map((e) => e.id));
  c.skills.Melee = 5; c.skills.Dodge = 5; c.attributes.STR.visible = true;
  const after = new Set(lottery(c).map((e) => e.id));
  assert.ok([...after].some((id) => !before.has(id)));
  let found = false;
  for (let i = 0; i < 200 && !found; i++) { const k = copy(c); k.pendingMilestones[0].seed = i; rollOffer(k, k.pendingMilestones[0]); found = k.pendingMilestones[0].options.some((id) => !before.has(id)); }
  assert.ok(found, "new Abilities can be drawn by a Milestone awarded before the purchase");
});

test("a phone on its own draws the same three as the GM's computer, and closing doesn't reroll", () => {
  const gm = newbie(), h = host(gm);
  for (let i = 0; i < 4; i++) h.milestoneComplete();
  const phone = copy(gm);
  for (const c of [gm, phone]) rollOffer(c, c.pendingMilestones[0]);
  assert.deepEqual(phone.pendingMilestones[0], gm.pendingMilestones[0]);
  const first = [...gm.pendingMilestones[0].options];
  rollOffer(gm, gm.pendingMilestones[0]);
  assert.deepEqual(gm.pendingMilestones[0].options, first);
  assert.equal(rollOffer(gm, gm.pendingMilestones[1]), false, "only the oldest opens");
  for (const id of first) assert.ok(gm.pendingMilestones[0].balls[id] >= 1);
});

test("offline: opening and choosing on the phone, then the GM's computer ends up the same", async () => {
  const gm = newbie(); gm.xp = 0;
  const h = host(gm);
  for (let i = 0; i < 3; i++) h.milestoneComplete();
  const g = new LobbyGuest({ code: "OFFL", name: "Jo", playerId: "p1" });
  g.status = "closed"; g.characters = { p1: copy(gm) };
  const picks = [];
  for (let i = 0; i < 3; i++) {
    const m = await g.openMilestone(g.character.pendingMilestones[0].n);
    assert.equal(m.options.length, 3);
    picks.push(m.options[0]);
    await g.chooseMilestone(m.n, m.options[0]);
  }
  clearInterval(g.pumpTimer); g.pumpTimer = null;
  for (const m of g.held) { h.fromPlayer("p1", m); h.fromPlayer("p1", m); } // each arrives twice
  assert.deepEqual(gm.abilities.map((a) => a.id || a.name), g.character.abilities.map((a) => a.id || a.name));
  assert.equal(new Set(picks).size, 3);
  assert.equal(gm.pendingMilestones, undefined);
});

test("too few Abilities left: the oldest Milestone's come back in", () => {
  const c = newbie();
  const all = lottery(c).map((e) => e.id);
  c.recentOffers = [all.slice(0, 3), all.slice(3, 6), all.slice(6)];
  const m = addAward(c, { n: 9 });
  rollOffer(c, m);
  assert.equal(m.options.length, 3);
  assert.ok(m.options.every((id) => all.slice(0, 3).includes(id)));
});

test("a refused choice is answered, so the phone isn't left waiting", () => {
  const c = newbie(), h = host(c);
  h.milestoneComplete();
  h.openMilestone("p1", 1);
  h.fromPlayer("p1", { type: "milestone-choice", n: 1, pick: "not-offered" });
  assert.ok(h.sent.some((m) => m.type === "milestone-refused" && m.to === "p1"));
});

test("anything from the GM's computer shows the GM online again", () => {
  const g = new LobbyGuest({ code: "ONLN", name: "Jo", playerId: "p1" });
  g.receive({ type: "gm", online: false });
  assert.equal(g.gmOnline, false);
  g.receive({ type: "beat" });
  assert.equal(g.gmOnline, false, "the server's own beat says nothing about the GM");
  g.receive({ type: "message", from: "gm", text: "hi" });
  assert.equal(g.gmOnline, true);
  const r = new GuestRoom({ code: "ONLN", name: "Jo", playerId: "p1", onOther() {} });
  r.receive({ type: "gm", online: false });
  r.receive({ type: "lobby", players: [], characters: {} });
  assert.equal(r.gmOnline, true);
});

test("the Black Market opens on a phone that still has changes waiting", () => {
  const g = new LobbyGuest({ code: "BMKT", name: "Jo", playerId: "p1" });
  g.characters = { p1: { ...newbie(), blackMarket: false } };
  g.held = [{ type: "spend-xp", heldId: "x1" }];
  g.receive({ type: "lobby", players: [], characters: { p1: { ...newbie(), blackMarket: true } } });
  assert.equal(g.character.blackMarket, true);
  clearInterval(g.pumpTimer);
});

test("a check sent while the phone was away is sent again, and opens once", () => {
  const c = newbie(), h = host(c);
  h.sendCheck("p1", { attr: "INT", dc: 8 });
  h.sent.length = 0;
  h.resendChecks("p1");
  assert.equal(h.sent.filter((m) => m.type === "check").length, 1);
  const opened = [];
  const g = new LobbyGuest({ code: "CHEK", name: "Jo", playerId: "p1", onCheck: (k) => opened.push(k.id) });
  g.receive(h.sent[0]); g.receive(h.sent[0]);
  assert.equal(opened.length, 1);
});

test("a stream that went silent is connected again, once a beat was ever heard", () => {
  let t = 0, tick = null, again = 0;
  const dog = watchStream(() => { again += 1; }, { now: () => t, page: null, win: null, every: (fn) => { tick = fn; return {}; } });
  t = SILENT_MS * 2; tick();
  assert.equal(again, 0, "an old server never beats");
  dog.heard({ type: "beat" });
  t += SILENT_MS - 1; tick();
  assert.equal(again, 0);
  t += 2; tick(); tick();
  assert.equal(again, 1);
});

// John and OP share a hex; John's turn.
function duel() {
  const combat = new Combat({ board: createBoard({ cols: 8, rows: 5 }), fighters: [makeDuelFighter({ id: "john", name: "John", team: "pc", rating: 3 }), makeDuelFighter({ id: "op", name: "OP", team: "npc", rating: 1 })], rng: () => 0.25 });
  combat.place("john", { col: 1, row: 1 });
  combat.place("op", { col: 1, row: 1 });
  combat.begin();
  for (let t = 0; t < 200; t += 0.05) {
    const q = combat.state.pending;
    if (q?.type === "decision" && q.unitId === "john") return combat;
    if (q?.type === "decision") combat.hold(q.unitId);
    combat.advance(0.05);
  }
  throw new Error("John never got a turn");
}
test("no Melee while prone: fists and blades; Stand Up first", () => {
  const c = duel(), john = c.unit("john");
  const find = (id) => c.availableActions("john").find((x) => x.id === id);
  assert.equal(find("punch").enabled, true);
  john.prone = true;
  assert.deepEqual([find("punch").enabled, find("punch").note], [false, "stand up first"]);
  assert.match(c.choose("john", { id: "punch", targetId: "op" }).error, /Stand Up first/);
  john.character.items = [{ uid: "k1", kind: "Item", catalogId: "katana", name: "Katana", weapon: "katana", slot: "sheath", amount: 1 }];
  john.character.worn = { sheath: "k1" };
  assert.ok(find("slash"), "carries the Katana");
  assert.deepEqual([find("slash").enabled, find("slash").note], [false, "stand up first"]);
  assert.match(c.choose("john", { id: "slash", targetId: "op" }).error, /Stand Up first/);
  john.prone = false;
  assert.equal(find("slash").enabled, true);
});

test("Showstopper does nothing in practice", () => {
  const c = duel();
  c.unit("john").character.abilities = [{ id: "showstopper", name: "Showstopper" }];
  const p = { attackerId: "john" };
  assert.equal(c.hasShowstopper(p), true);
  c.state.practice = true;
  assert.equal(c.hasShowstopper(p), false);
  assert.equal(c.afterHitStep(p), "damage-confirm");
});

test("the GM reconnecting never leaves the players with \"GM offline\"", async () => {
  const port = 3900 + Math.floor(Math.random() * 90);
  const server = spawn(process.execPath, ["server.js", "--no-open"], { env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  const base = `http://127.0.0.1:${port}`, stops = [];
  const listen = async (path) => {
    const ac = new AbortController(); stops.push(ac);
    const res = await fetch(base + path, { signal: ac.signal });
    const got = [];
    (async () => { let buf = ""; const dec = new TextDecoder(); try { for await (const chunk of res.body) { buf += dec.decode(chunk, { stream: true }); let i; while ((i = buf.indexOf("\n\n")) >= 0) { const d = buf.slice(0, i); buf = buf.slice(i + 2); if (d.startsWith("data: ")) got.push(JSON.parse(d.slice(6))); } } } catch { /* closed */ } })();
    return { got, stop: () => ac.abort() };
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    let room = null;
    for (let i = 0; i < 40 && !room; i++) { await wait(100); room = await fetch(`${base}/api/room`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then((r) => r.json()).catch(() => null); }
    assert.ok(room?.code && room?.gmToken);
    const gm1 = await listen(`/api/room/${room.code}/stream?token=${room.gmToken}`);
    const player = await listen(`/api/room/${room.code}/stream?player=player01&name=Jo`);
    await listen(`/api/room/${room.code}/stream?token=${room.gmToken}`);
    gm1.stop();
    await wait(400);
    const last = player.got.filter((m) => m.type === "gm").at(-1);
    assert.notEqual(last?.online, false);
  } finally { for (const s of stops) s.abort(); server.kill(); }
});

test("no rarity word on a card's label: that belongs to Rarity Detector (Jason, 2026-12-22)", async () => {
  const { abilityInfo, SKILL_ABILITIES } = await import("../public/js/engine/abilities.js");
  for (const id of Object.keys(SKILL_ABILITIES)) assert.doesNotMatch(abilityInfo(id).tag || "", /\b(rare|uncommon|common|frequent)\b/i, id);
});
