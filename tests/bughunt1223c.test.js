// The second bug hunt of 2026-12-23: the fight's rules, a refreshed fight, and the GM's tools.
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
const { createBoard, sameHex } = await import("../public/js/engine/hexgrid.js");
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

test("Nullification: a hit that does nothing carries nothing either (no fire, no push)", () => {
  for (const gun of ["flare-pistol", "beanbag-riot-gun"]) {
    const cb = fight({ rating: 16, setup: (c) => buy(c, gun) }, { rating: 4, abilities: ["ge:nullification"] });
    useFightAbility(cb, "b", "ge:nullification");
    const was = cb.hexOf(cb.unit("b"));
    act(cb, "a", { id: "fire", targetId: "b", gunUid: gunOf(cb), aims: 0 });
    const b = cb.unit("b");
    assert.ok(cb.state.log.some((l) => /Nullification!/.test(l.text)), gun);
    assert.equal(b.fire, null, gun); assert.equal(b.prone, false, gun); assert.ok(sameHex(was, cb.hexOf(b)), gun);
  }
  const cb = fight({ rating: 8, setup: (c) => buy(c, "flare-pistol") }, { rating: 16, setup: tough });
  act(cb, "a", { id: "fire", targetId: "b", gunUid: gunOf(cb), aims: 0 }, 1);
  assert.ok(cb.unit("b").fire, "and a real hit still sets them on fire");
});

test("a refreshed fight keeps a Mech's armor as one list", () => {
  const cb = fight({ setup: (c) => { c.orders = [{ id: "o1", lines: [{ id: "titan-mk1", name: "Titan", qty: 1, color: "Grey" }], arriveAt: 0 }]; deliverDue(c, 1, () => "mech-uid"); wearItem(c, "mech", "mech-uid"); } }, {});
  const next = new Combat({ board: createBoard({ cols: 12, rows: 6 }), fighters: [], rng: () => 0.5 });
  restoreFight(next, readFight(packFight(cb, {})));
  const mech = next.state.mechs[0], c = next.unit("a").character;
  mech.points[0].broken = true;
  assert.equal(c.mechArmor[0].broken, true);
  assert.equal(c.items.find((i) => i.mech).points[0].broken, true);
});

test("leaving and coming back doesn't give once-a-fight things again", () => {
  const cb = fight({}, {});
  const a = cb.unit("a"), c = a.character;
  a.used = { afterimage: true }; a.poiseUsed = 2;
  cb.leave("a");
  assert.ok(cb.join(c, { col: 1, row: 1 }).ok);
  assert.deepEqual(cb.unit("a").used, { afterimage: true });
  assert.equal(cb.unit("a").poiseUsed, 2);
});

test("Reset Combat: someone dead before the fight stays dead, someone who died in it doesn't", () => {
  const cb = fight({ setup: (c) => { c.deceased = true; c.hp = { stability: 0, core: 0 }; } }, {});
  cb.unit("b").character.deceased = true;
  cb.reset();
  assert.equal(cb.unit("a").character.deceased, true);
  assert.equal(cb.unit("b").character.deceased, undefined);
});

test("two hands: an underbarrel launcher needs its rifle's, and nobody sidesteps out of a hold", () => {
  const cb = fight({ abilities: ["sidestep"], setup: (c) => { const p = buy(c, "ultralight-pistol"); wearItem(c, "hip-left", p.uid); } }, {}, 1);
  const a = cb.unit("a");
  assert.ok(cb.sidestepHexes(a).length);
  a.detaining = "b";
  assert.equal(cb.sidestepHexes(a).length, 0);
  assert.equal(cb.handsFor({ launcher: true, weapon: { hands: 0, parent: "combat-rifle" } }), 2);
});

test("a Shepherd back on their feet: the Drones don't fire every shot they missed at once", () => {
  const cb = fight({ abilities: [], setup: (c) => { c.className = "Drone Shepherd"; c.drones = { have: 2, broken: 0 }; } }, { rating: 3, setup: tough }, 4);
  assert.ok(turn(cb, "a")); cb.hold("a");
  for (let i = 0; i < 400; i += 1) { if (cb.state.pending?.type === "decision") cb.hold(cb.state.pending.unitId); cb.advance(0.05); }
  const f = cb.state.drones.a;
  f.setting = "offense";
  for (const d of f.flock) { d.status = "air"; d.nextShot = cb.state.time - 100; }
  const before = cb.events.filter((e) => e.type === "drone-shot").length;
  cb.tickDrones();
  assert.equal(cb.events.filter((e) => e.type === "drone-shot").length, before);
});

// ---- the GM's tools
const pc = (o = {}) => createCharacter({ name: "Tess", race: "Human", className: "Black Courier", skills: ["Awareness", "Athletics", "Melee", "Firearms"], ...o });
function host(characters) {
  store.clear();
  const h = new LobbyHost({});
  Object.assign(h, { code: "ABCD", token: "t", sent: [], characters });
  h.players = Object.keys(characters).map((id) => ({ id, name: id, online: true }));
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  return h;
}

test("Inverted Outcome never tells a Secret Difficulty", () => {
  const h = host({ p1: pc(), p2: pc({ name: "Chaos" }) });
  Object.assign(h.characters.p2, { reverence: 5, reverenceUnlocked: true, abilities: [{ id: INVERTED_OUTCOME }] });
  for (const secret of [true, false]) {
    h.checks = [{ id: "k1", status: "done", doneAt: Date.now(), playerId: "p1", name: "Tess", attr: "PER", skill: "Awareness", dc: 77, total: 5, critical: "fail", ...(secret ? { secret } : {}) }];
    h.sent.length = 0; delete h.characters.p2.diceTricks;
    assert.ok(invertCheck(h, "p2", { checkId: "k1" }));
    const text = h.sent.find((m) => m.type === "dt-note" && m.to === "p1").text;
    assert.equal(/77|\d/.test(text), !secret, text);
    const saved = [...store.values()].some((v) => v.includes('"inverted":"Chaos"'));
    assert.ok(saved, "a GM reload keeps the new result");
  }
});

test("giving Reverence to someone at 10 counts nobody; a Keyword's name loses the colons at its ends", () => {
  const h = host({ p1: pc(), p2: pc({ name: "Two" }) });
  Object.assign(h.characters.p1, { reverence: 10, reverenceUnlocked: true });
  assert.equal(h.give("p1", "Reverence", 1), 0);
  assert.equal(h.give("all", "Reverence", 1), 1);
  assert.equal(h.give("all", "XP", 1), 2);
  assert.equal(keywordName("Vault Door:"), "Vault Door");
  assert.equal(keywordName(":"), "");
});

test("your own Inverted Outcome on a secret check: the stream gets the result, no number", () => {
  const h = host({ p1: pc() });
  const sent = [];
  h.streamEvent = (feature, pid, data) => sent.push(data);
  const entry = { id: "k", attr: "PER", skill: "Awareness", dc: 40, secret: true, total: 80, critical: "success", success: true };
  h.streamCheck("p1", entry, { inverted: true, character: h.characters.p1 });
  assert.equal(sent[0].total, null);
  assert.equal(sent[0].kind, "crit-win");
  assert.equal(JSON.stringify(sent[0]).includes("80"), false);
});

test("someone who died in the fight, left and came back: Reset Combat still undoes it", () => {
  const cb = fight({}, {});
  const c = cb.unit("a").character, was = { ...c.hp };
  c.deceased = true; c.hp = { stability: 0, core: 0 };
  cb.leave("a"); cb.join(c, { col: 1, row: 1 }); cb.reset();
  assert.equal(c.deceased, undefined);
  assert.deepEqual(c.hp, was);
});

test("Permanently Kill breaks a chain step once, not again when they make a new character", () => {
  const h = host({ p1: pc() });
  h.characters.p1.netTasks = [{ id: "t1", status: "open", chain: { id: "ch", step: 0 } }];
  h.net.chains = { ch: { open: true, idx: 0 } };
  const broken = [];
  h.netEvent = (e) => broken.push(e.type);
  h.killForever("p1");
  h.forgetBusiness("p1", h.characters.p1);
  assert.deepEqual(broken, ["chain-broken"]);
});

// Several enemies in a column below "a"; a fires a gun that hits everyone in its cone.
function crowd(gun, hexes = [[4, 2], [4, 3], [4, 4]]) {
  const cb = new Combat({ board: createBoard({ cols: 12, rows: 8 }), fighters: [fighter("a", { rating: 16, setup: (c) => buy(c, gun) }), ...hexes.map((h, i) => fighter("n" + (i + 1), { team: "npc", rating: 1 }))], rng: () => 0.5, carryOver: true });
  cb.session = 1;
  cb.place("a", { col: 4, row: 1 }); hexes.forEach(([col, row], i) => cb.place("n" + (i + 1), { col, row }));
  assert.ok(cb.begin());
  return cb;
}
const hurt = (cb, id) => cb.unit(id).character.hp.stability + cb.unit(id).character.hp.core < 20;
function fireAll(cb, before) {
  assert.ok(turn(cb, "a"));
  const g = cb.guns(cb.unit("a"))[0];
  const r = cb.choose("a", { id: "fire", gunUid: g.uid, targetId: "n1" });
  assert.ok(r.ok, r.error);
  before?.();
  for (let i = 0; i < 600; i += 1) {
    const p = cb.state.pending;
    if (p?.type === "resolution") resolve(cb, 99); else if (p?.type === "decision") { if (p.unitId === "a") break; cb.hold(p.unitId); }
    cb.advance(0.05);
  }
  return g.item.mag;
}

test("the Punt Gun's one round hits everyone in the cone", () => {
  const cb = crowd("punt-gun");
  assert.equal(fireAll(cb), 0);
  assert.deepEqual(["n1", "n2", "n3"].map((id) => hurt(cb, id)), [true, true, true]);
});

test("it's paid for even when the first target is already gone", () => {
  const cb = crowd("punt-gun");
  assert.equal(fireAll(cb, () => { const u = cb.unit("n1"); u.character.hp = { stability: 0, core: 0 }; cb.defeat(u); cb.state.deathChoices = []; }), 0);
  assert.equal(hurt(cb, "n2"), true);
});

test("asleep is not dying: no question for the GM; back up, a real death asks again", () => {
  const cb = fight({}, {});
  const u = cb.unit("a");
  u.asleep = true; cb.defeat(u);
  assert.deepEqual(cb.state.deathChoices || [], []);
  cb.revive(u);
  assert.equal(u.asleep, false);
});

test("fire goes out when you go down", () => {
  const cb = fight({}, {});
  const u = cb.unit("b");
  cb.setOnFire(u, 6, "a"); cb.defeat(u);
  assert.equal(u.fire, null);
});

test("Permanently Kill: a claimed chain step is asked about too, and the task fades", () => {
  const h = host({ p1: pc() });
  h.characters.p1.netTasks = [{ id: "t1", status: "claimed", chain: { id: "ch", step: 0 } }];
  h.net.chains = { ch: { open: true, idx: 0 } };
  const broken = [];
  h.netEvent = (e) => broken.push(e.type);
  h.killForever("p1");
  assert.deepEqual(broken, ["chain-broken"]);
  assert.ok(h.characters.p1.netTasks[0]?.goneAt > 0);
});

test("an Amp round in a cone counts for everyone it hits, and is used up", () => {
  const cb = crowd("punt-gun");
  cb.guns(cb.unit("a"))[0].item.ampRounds = 1;
  fireAll(cb);
  assert.equal(cb.guns(cb.unit("a"))[0].item.ampRounds, 0);
  assert.equal(cb.unit("a").character.items[0].mag, 0);
});

// (Jason, 2026-12-23: falling asleep doesn't use up Lazarus any more.)
test("asleep, then a real death: Lazarus works, and the next time they can still die", () => {
  const cb = fight({ setup: (c) => { c.lazarus = true; } }, {});
  const u = cb.unit("a");
  u.asleep = true; cb.defeat(u);
  assert.deepEqual([u.defeated, u.asleep, u.character.lazarus], [true, true, true]);
  cb.wakeUp(u);
  u.character.hp = { stability: 0, core: 0 }; cb.defeat(u);
  assert.deepEqual([u.defeated, u.asleep, u.character.lazarus], [false, false, undefined]);
  u.character.hp = { stability: 0, core: 0 }; cb.defeat(u);
  assert.deepEqual(cb.state.deathChoices, ["a"]);
});

test("Special Delivery goes where a hidden character is seen, not where they are", () => {
  const cb = fight({ abilities: ["bc:special-delivery"] }, {}, 6);
  const b = cb.unit("b"), seen = { ...cb.unit("a").pos };
  b.unseen = { pos: { x: seen.x, y: seen.y }, facing: 0 };
  assert.ok(useFightAbility(cb, "a", "bc:special-delivery", { targetId: "b" }).ok);
  assert.ok(sameHex(cb.state.strikes[0].hex, cb.hexOf(cb.unit("a"))));
});
