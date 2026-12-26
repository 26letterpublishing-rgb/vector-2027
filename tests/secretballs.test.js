// The two secret balls (engine/secretballs.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { LOGO_BALL, SECRET, TELEPATHY, logoStep, pickableSkills, secretBallFor } from "../public/js/engine/secretballs.js";
import { abilityInfo, everyAbilityId, lottery, ownsAbility } from "../public/js/engine/abilities.js";
import { addAward, rollOffer } from "../public/js/engine/milestoneoffers.js";
import { nextPool, poolOf, tokenPool } from "../public/js/engine/tokenpool.js";
import { ALL_SKILLS, EVERY_SKILL, SECRET_SKILLS } from "../public/js/engine/config.js";
import { abilityDetails } from "../public/js/engine/abilitydetails.js";
import { gainAbility } from "../public/js/engine/clawprize.js";
import { costOf } from "../public/js/engine/advancement.js";
import { characterFile, readCharacterFile } from "../public/js/engine/charfile.js";
import { skillFamily } from "../public/js/engine/creation.js";
import { makeLogoCaller } from "../public/js/ui/logocall.js";
import { makeDuelFighter } from "../public/js/engine/rules.js";

const hero = (race = "Human", score = 80) => {
  const c = makeDuelFighter({ id: "a", name: "A", team: "pc", rating: 6 });
  Object.assign(c, { race, network: { ...(c.network || {}), vectorScore: score }, abilities: [], xp: 5000 });
  return c;
};
const roll = (c, seed) => { c.pendingMilestones = []; addAward(c, { n: 1 }, () => 0.5); const e = c.pendingMilestones[0]; e.seed = seed; rollOffer(c, e); return e; };
const rate = (c) => { let k = 0; for (let i = 1; i <= 4000; i += 1) if (roll(c, i * 7919).secret) k += 1; return k / 4000; };

test("5% of Milestones have one in the pool, from a Vector Score of 70, by Race", () => {
  assert.equal(SECRET.chance, 0.05);
  const human = hero(), other = hero("Reptile");
  assert.ok(Math.abs(rate(human) - 0.05) < 0.012, String(rate(human)));
  assert.equal(rate(hero("Human", 69)), 0);
  assert.equal(secretBallFor(hero("Human", 70), 70), LOGO_BALL);
  assert.equal(secretBallFor(other, 70), TELEPATHY);
});

test("in the pool as one ball, drawn like any other; the same on both computers", () => {
  const base = hero("Reptile"), c = structuredClone(base), seeds = Array.from({ length: 40000 }, (_, i) => i + 1);
  let inPool = 0, drawn = 0;
  for (const s of seeds.slice(0, 6000)) { const e = roll(c, s); if (!e.secret) continue; inPool += 1; assert.deepEqual(poolOf(c, e).filter((x) => x.id === TELEPATHY), [{ id: TELEPATHY, balls: 1 }]); if (e.options.includes(TELEPATHY)) { drawn += 1; assert.equal(e.balls?.[TELEPATHY] ?? 1, 1); } const a = structuredClone(base), b = structuredClone(base); assert.deepEqual(roll(a, s).options, roll(b, s).options); }
  assert.ok(inPool > 200 && drawn < inPool * 0.15, `${drawn}/${inPool}`);
});

test("mentioned nowhere: no list of Abilities, chances, Golden Token, or Skills has them", () => {
  for (const c of [hero(), hero("Reptile")]) for (const id of [TELEPATHY, LOGO_BALL]) {
    for (const list of [lottery(c), nextPool(c), tokenPool(c)]) assert.ok(!list.some((e) => e.id === id));
    assert.ok(!everyAbilityId(c).includes(id));
  }
  assert.ok(!ALL_SKILLS.includes("Telepathy"));
  const secret = Object.values(SECRET_SKILLS);
  assert.ok(!pickableSkills(EVERY_SKILL, secret, [hero()]).includes("Telepathy"));
  assert.ok(pickableSkills(EVERY_SKILL, secret, [{ skills: { Telepathy: 1 } }]).includes("Telepathy"));
});

test("their descriptions are question marks, on the card and in its details", () => {
  for (const id of [TELEPATHY, LOGO_BALL]) {
    const d = abilityDetails(id, hero());
    assert.deepEqual([d.text, d.use, d.example, d.info.tag, ...d.rules], ["???", "???", "???", "???", "???"]);
    assert.deepEqual([d.you || "", d.words], ["", []]);
  }
});

test("Telepathy: a WIL Skill at level 1 that XP can raise, and it stays in the character file", () => {
  const c = hero("Reptile");
  assert.ok(!costOf(c, { type: "skill", skill: "Telepathy" }));
  gainAbility(c, TELEPATHY, 3);
  assert.equal(c.skills.Telepathy, 1);
  assert.equal(skillFamily("Telepathy"), "WIL");
  assert.ok(costOf(c, { type: "skill", skill: "Telepathy" }) > 0);
  assert.equal(secretBallFor(c, 90), null);
  const back = readCharacterFile(JSON.stringify(characterFile(c)));
  assert.equal((back.character || back).skills.Telepathy, 1);
  assert.ok(ownsAbility(back.character || back, TELEPATHY));
});

test("the logo: once; answered pays once; declined twice gives nothing", () => {
  const c = hero(); c.abilities = [{ id: LOGO_BALL, milestone: 2 }];
  assert.equal(logoStep(c, "answered", 2).ok, false);
  assert.equal(logoStep(c, "start").ok, true);
  assert.equal(ownsAbility(c, LOGO_BALL), false);
  assert.equal(logoStep(c, "start").ok, false);
  assert.equal(logoStep(c, "declined", 2).ok, true);
  assert.equal(logoStep(c, "declined", 2).ok, false, "a repeated message counts once");
  assert.equal(logoStep(c, "answered", 1).reward, true);
  assert.equal(logoStep(c, "answered", 1).ok, false);
  assert.equal(secretBallFor(c, 90), null, "never again");
  const d = hero(); d.abilities = [{ id: LOGO_BALL }]; logoStep(d, "start"); logoStep(d, "declined", 2); logoStep(d, "declined", 1);
  assert.equal(d.logoCall, 0); assert.equal(logoStep(d, "answered", 0).ok, false);
});

test("the phone: rings, calls back 15 seconds after a decline, and a cut-off ring isn't a decline", async () => {
  const c = { id: "x", logoCall: 2 }, sent = []; let answer = null, rings = 0, free = true;
  const client = { logoCall: (s, l) => { sent.push([s, l]); if (s === "declined") c.logoCall -= 1; else c.logoCall = 0; } };
  const tick = makeLogoCaller(), go = (now) => tick({ c, client, now, free: () => free, ring: async ({ onAnswer }) => { rings += 1; if (answer === "accept") onAnswer(); return answer; } });
  await go(0); await go(1000); assert.equal(rings, 0);
  free = false; await go(2000); assert.equal(rings, 0); free = true;
  await go(3000); assert.equal(rings, 1); assert.deepEqual(sent, []);
  answer = "decline"; await go(10000); assert.equal(rings, 1); await go(18000); assert.deepEqual(sent, [["declined", 2]]);
  await go(19000); await go(33000); assert.equal(rings, 2); answer = "accept";
  await go(34000); assert.deepEqual(sent[1], ["answered", 1]);
  await go(60000); await go(90000); assert.equal(rings, 3);
});

test("in a room: +1,111 Karma and 77 Yomi, once", async () => {
  const store = new Map();
  globalThis.localStorage ||= { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.sessionStorage ||= globalThis.localStorage;
  globalThis.addEventListener ||= () => {};
  const real = globalThis.setInterval; globalThis.setInterval = (fn, ms) => { const t = real(fn, ms); t.unref?.(); return t; };
  const { LobbyHost } = await import("../public/js/net/lobby.js");
  const h = new LobbyHost({}); h.code = "LOGO"; h.players = [{ id: "p1", name: "Jo" }]; h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  const c = hero(); c.playerId = "p1"; c.karma = 5; c.abilities = [{ id: LOGO_BALL, milestone: 1 }]; h.characters = { p1: c };
  const inbox = h.inbox.length;
  h.fromPlayer("p1", { type: "logo-call", step: "answered", left: 2 }); assert.equal(c.karma, 5);
  h.fromPlayer("p1", { type: "logo-call", step: "start" });
  h.fromPlayer("p1", { type: "logo-call", step: "answered", left: 2 }); h.fromPlayer("p1", { type: "logo-call", step: "answered", left: 2 });
  assert.equal(c.karma, 1116); assert.equal(c.yomi, 77); assert.equal(c.logoCall, 0);
  assert.equal(h.inbox.length, inbox, "nothing in the GM's inbox");
});
