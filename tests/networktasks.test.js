// The Network's tasks and requests (Jason, 2026-12-04/05).
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage ||= {
  getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; },
};
globalThis.addEventListener ||= () => {};
globalThis.sessionStorage ||= globalThis.localStorage;
const realInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { const t = realInterval(fn, ms); t.unref?.(); return t; };
const N = await import("../public/js/engine/networktasks.js");
const { NETWORK_TASKS } = await import("../public/js/engine/networktasklist.js");
const { LobbyHost } = await import("../public/js/net/lobby.js");
const { createCharacter, RACES, CLASSES } = await import("../public/js/engine/creation.js");
const { campaignFile, readCampaignFile } = await import("../public/js/engine/campaignfile.js");
const { beginSession, passTime } = await import("../public/js/engine/playclock.js");

const MIN = 60000;
const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };
const pc = (name = "Tess") => ({ ...createCharacter({ name, race: RACES[0], className: CLASSES[0], skills: ["Awareness", "Athletics", "Melee", "Firearms"] }), karma: 0 });
const room = () => N.cleanNetRoom({ words: N.DEMO_WORDS });

test("the task list: 100 tasks, Jason's first, Karma set, timers and answers read from the list", () => {
  assert.equal(NETWORK_TASKS.length, 100);
  assert.equal(NETWORK_TASKS.filter((t) => t.jason).length, 12);
  assert.ok(NETWORK_TASKS.every((t) => t.teaser && t.text && t.karma > 0));
  assert.equal(NETWORK_TASKS[3].limit, 60, "crosswalk: 1 hour");
  assert.equal(NETWORK_TASKS[11].karma, 75);
  assert.equal(NETWORK_TASKS[11].limit, 2 * 24 * 60, "The Big Mix: 2 days");
  assert.ok(NETWORK_TASKS[5].midnight, "\"at some point today\": until midnight");
  assert.deepEqual([NETWORK_TASKS[16].liveIn, NETWORK_TASKS[16].limit], [30, 10], "the kiosk: live in 30, 10 to do it");
  assert.equal(NETWORK_TASKS[14].answer, "number");
  assert.ok(NETWORK_TASKS[1].text.includes("Username: XXX"), "XXX is literal");
  // Teasers never name the campaign's words.
  assert.ok(NETWORK_TASKS.every((t) => !/\((street|public|private|NPC)\)/.test(t.teaser + t.info)));
  // Every task has More Info that says more than its one line (Jason, 2026-12-05).
  assert.ok(NETWORK_TASKS.every((t) => t.info && t.info.length > t.teaser.length));
});

test("words fill in; two of the same kind are different", () => {
  const text = N.fillWords("Stand where (street) meets (street) near (NPC).", N.DEMO_WORDS, seq(0, 0, 0));
  const streets = N.DEMO_WORDS.street.filter((s) => text.includes(s));
  assert.equal(streets.length, 2);
  assert.ok(!text.includes("("));
  assert.equal(N.wordsReady(N.cleanWords({ street: ["a"] })), false);
  assert.equal(N.wordsReady(N.DEMO_WORDS), true);
});

test("an unclaimed task shows only its teaser; a claimed one shows the whole task", () => {
  const c = pc();
  const t = N.makeTask(NETWORK_TASKS[0], { now: 0, words: N.DEMO_WORDS, key: 0 });
  N.giveTask(c, t);
  let v = N.playerTasksView(c, 0).tasks[0];
  assert.equal(v.teaser, "Ask for directions.");
  assert.ok(v.info.startsWith("Stop someone on a street"), "More Info explains the task");
  assert.equal(v.text, undefined);
  assert.equal(N.claimTask(c, t.id, { a: c }, 0), "");
  v = N.playerTasksView(c, 0).tasks[0];
  assert.ok(v.text.startsWith("Go to "));
});

test("a task that goes live later stays hidden until then", () => {
  const c = pc();
  N.giveTask(c, N.makeTask(NETWORK_TASKS[16], { now: 0, words: N.DEMO_WORDS }));
  assert.equal(N.playerTasksView(c, 29 * MIN).tasks.length, 0);
  const live = N.playerTasksView(c, 30 * MIN).tasks[0];
  assert.equal(live.endsAt, 40 * MIN, "10 minutes to do it once live");
});

test("no tasks at first; every 5 minutes each PC with room has a 50% chance of one, in the room or not", () => {
  const net = room();
  const chars = { p1: pc("A"), p2: pc("B") };
  N.networkTick(net, chars, 0, { online: ["p1"], rng: () => 0.1 });
  assert.equal((chars.p1.netTasks || []).length, 0, "nothing at the start");
  N.networkTick(net, chars, 5 * MIN, { online: ["p1"], rng: () => 0.1 });
  assert.equal(chars.p1.netTasks.length, 1);
  assert.equal(chars.p2.netTasks.length, 1, "p2 gets one too, though not in the room");
  N.networkTick(net, chars, 10 * MIN, { online: ["p1"], rng: () => 0.9 });
  assert.equal(chars.p1.netTasks.length, 1, "the 50% roll failed");
  // Never more than 5
  for (let m = 15; m <= 200; m += 5) N.networkTick(net, chars, m * MIN, { online: ["p1"], rng: () => 0.1 });
  assert.ok(N.tasksHeld(chars.p1) <= 5);
});

test("blank campaign words use the grey examples, so random tasks still have proper nouns (Jason, 2026-12-05)", () => {
  const net = N.cleanNetRoom({ words: { street: ["Neon Row"] } });
  const chars = { p1: pc() };
  N.networkTick(net, chars, 0, { online: ["p1"], rng: () => 0.1 });
  N.networkTick(net, chars, 60 * MIN, { online: ["p1"], rng: () => 0.1 });
  assert.ok(chars.p1.netTasks.length > 0, "random tasks run without the GM's words");
  assert.ok(chars.p1.netTasks.every((t) => !/\((street|public|private|NPC)\)/.test(t.text)));
  const used = N.wordsInUse(net.words);
  assert.equal(used.street[0], "Neon Row");
  assert.equal(used.street[1], N.DEMO_WORDS.street[1]);
  assert.equal(N.fillWords("(NPC)", {}, () => 0), N.DEMO_WORDS.npc[0]);
});

test("every 7 minutes others may claim an open task: CLAIMED, a blank space, gone after 10 minutes", () => {
  const net = room();
  const c = pc();
  const chars = { p1: c };
  N.networkTick(net, chars, 0, { online: [], rng: () => 0.1 });
  N.giveTask(c, N.makeTask(NETWORK_TASKS[20], { now: 0, words: N.DEMO_WORDS }));
  const mine = N.makeTask(NETWORK_TASKS[21], { now: 0, words: N.DEMO_WORDS });
  N.giveTask(c, mine);
  N.claimTask(c, mine.id, chars, 0);
  const forYou = N.makeTask(NETWORK_TASKS[22], { now: 0, words: N.DEMO_WORDS, forYou: true });
  N.giveTask(c, forYou);
  let calls = 0; // the 5-minute roll gives nothing (0.99), then the 7-minute roll takes what it can (0.1)
  N.networkTick(net, chars, 7 * MIN, { online: [], rng: () => (calls++ === 0 ? 0.99 : 0.1) });
  const st = c.netTasks.map((t) => t.status);
  assert.deepEqual(st, ["taken", "claimed", "open"], "a claimed task and a Just for you task can't be taken");
  assert.equal(N.tasksHeld(c), 2, "CLAIMED counts as a blank space");
  N.networkTick(net, chars, 16 * MIN, { online: [], rng: () => 0.99 });
  assert.equal(c.netTasks.length, 3);
  N.networkTick(net, chars, 17 * MIN + 1, { online: [], rng: () => 0.99 });
  assert.equal(c.netTasks.length, 2, "faded out");
});

test("a timer that runs out: EXPIRED, then gone", () => {
  const net = room();
  const c = pc();
  N.networkTick(net, { p1: c }, 0, { online: [], rng: () => 0.99 });
  N.giveTask(c, N.makeTask(NETWORK_TASKS[3], { now: 0, words: N.DEMO_WORDS }));
  N.networkTick(net, { p1: c }, 61 * MIN, { online: [], rng: () => 0.99 });
  assert.equal(c.netTasks[0].status, "expired");
  N.networkTick(net, { p1: c }, 71 * MIN, { online: [], rng: () => 0.99 });
  assert.equal(c.netTasks.length, 0);
});

test("Done waits for the GM; approval pays Karma and drops the Vector Score 1% (or 2%)", () => {
  const net = room();
  const c = pc();
  c.network.vectorScore = 50;
  const chars = { p1: c };
  const t = N.makeTask(NETWORK_TASKS[14], { now: 0, words: N.DEMO_WORDS });
  N.giveTask(c, t);
  N.claimTask(c, t.id, chars, 0);
  assert.equal(N.finishTask(c, t.id, "lots"), "Enter a number.");
  assert.equal(N.finishTask(c, t.id, "14"), "");
  assert.equal(c.netTasks[0].given, "14");
  assert.equal(N.approveTask(net, chars, "p1", t.id, 0, () => 0.9).drop, 1);
  assert.equal(c.karma, t.karma); // a corporate requester adds 15%
  assert.equal(c.network.vectorScore, 49);
  const t2 = N.makeTask(NETWORK_TASKS[0], { now: 0, words: N.DEMO_WORDS });
  N.giveTask(c, t2); N.claimTask(c, t2.id, chars, 0); N.finishTask(c, t2.id);
  assert.equal(N.approveTask(net, chars, "p1", t2.id, 0, () => 0.1).drop, 2);
  assert.equal(c.network.vectorScore, 47);
  assert.equal(net.log.length, 2);
});

test("a task for anyone: every PC with room sees it, the first to claim takes it", () => {
  const net = room();
  const chars = { p1: pc("A"), p2: pc("B") };
  N.queueTask(net, { id: "x1", at: 0, target: "any", task: { teaser: "Find a briefcase.", text: "Bench in (public).", karma: 500 } });
  N.networkTick(net, chars, 0, { online: [], rng: () => 0.99 });
  assert.equal(chars.p1.netTasks[0].text, chars.p2.netTasks[0].text, "same words for everyone");
  N.claimTask(chars.p2, chars.p2.netTasks[0].id, chars, 0);
  assert.equal(chars.p1.netTasks[0].status, "taken");
});

test("chains: the next step goes to the same player; a missed step tells the GM", () => {
  const net = room();
  const chars = { p1: pc("A"), p2: pc("B") };
  net.chains.c1 = { id: "c1", idx: 0, open: true, steps: [
    { teaser: "Find a dog.", text: "Alley on (street).", karma: 40 },
    { teaser: "Free it.", text: "Almony Park.", karma: 85, liveIn: 60, limit: 120, to: "same" },
    { teaser: "Ask a man.", text: "Blue scarf.", karma: 100, limit: 30, to: "any" },
  ] };
  N.queueTask(net, { id: "c1", at: 0, target: "p2", task: net.chains.c1.steps[0], chain: { id: "c1", step: 0 } });
  N.networkTick(net, chars, 0, { online: [], rng: () => 0.99 });
  const t = chars.p2.netTasks[0];
  N.claimTask(chars.p2, t.id, chars, 0); N.finishTask(chars.p2, t.id);
  N.approveTask(net, chars, "p2", t.id, 0);
  N.networkTick(net, chars, 1, { online: [], rng: () => 0.99 });
  const step2 = chars.p2.netTasks[0];
  assert.equal(step2.teaser, "Free it.");
  assert.equal(N.playerTasksView(chars.p2, 30 * MIN).tasks.length, 0, "live in 1 hour");
  // Not finished in time: the GM is asked.
  const events = N.networkTick(net, chars, 3 * 60 * MIN + 1, { online: [], rng: () => 0.99 });
  assert.equal(events.filter((e) => e.type === "chain-broken").length, 1);
  // "NPC completed this": the next step goes to anyone.
  N.chainNext(net, "c1", null, 4 * 60 * MIN);
  N.networkTick(net, chars, 4 * 60 * MIN, { online: [], rng: () => 0.99 });
  assert.ok(chars.p1.netTasks.some((x) => x.teaser === "Ask a man."));
});

test("Request Something: 100+ in hundreds; deny refunds; fail later returns half; a higher price can be paid or refunded", () => {
  const net = room();
  const c = pc();
  c.karma = 1000;
  assert.match(N.makeRequest(c, "A car", 150, 0), /hundreds/);
  assert.equal(N.makeRequest(c, "A car", 300, 0), "");
  assert.equal(c.karma, 700);
  assert.equal(N.playerTasksView(c, 0).request.status, "new");
  assert.equal(N.gmRequest(c, "deny", null, 0), "");
  assert.equal(c.karma, 1000);
  N.makeRequest(c, "A car", 400, 0);
  N.gmRequest(c, "fail", 30, 0);
  assert.equal(N.playerTasksView(c, 10 * MIN).request.status, "underway", "it looks underway");
  const ev = N.networkTick(net, { p1: c }, 31 * MIN, { online: [], rng: () => 0.99 });
  assert.equal(ev.find((e) => e.type === "failed").refund, 200);
  assert.equal(c.karma, 800);
  N.makeRequest(c, "A boat", 200, 31 * MIN);
  assert.match(N.gmRequest(c, "increase", 250, 0), /hundreds/);
  N.gmRequest(c, "increase", 500, 0);
  assert.equal(N.playerTasksView(c, 0).request.ask, 500);
  assert.equal(N.answerPrice(c, true), "");
  assert.equal(c.karma, 300);
  N.gmRequest(c, "accept", "", 40 * MIN);
  assert.equal(c.netRequest.endsAt, null, "blank: the GM decides");
  assert.equal(N.gmRequest(c, "fulfilled", null, 0), "");
  assert.equal(c.netRequest, undefined);
});

test("Explore Features: every PC starts with 5 tasks", () => {
  const chars = { a: pc("A"), b: pc("B") };
  for (const c of Object.values(chars)) N.seedExploreTasks(c, chars, 0);
  assert.equal(chars.a.netTasks.length, 5);
  assert.equal(chars.b.netTasks.length, 5);
  const keys = [...chars.a.netTasks, ...chars.b.netTasks].map((t) => t.key);
  assert.equal(new Set(keys).size, 10, "no task shown to two players at once");
  assert.equal(N.playerTasksView(chars.a, 0).tasks.length, 5, "all five live");
});

function host() {
  const h = new LobbyHost({});
  h.code = `N${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  h.sent = [];
  h.send = (m, to) => { h.sent.push({ ...m, to }); return Promise.resolve(); };
  h.players = [{ id: "p1", name: "Jo", online: true }];
  h.characters = { p1: pc() };
  beginSession(h.clock);
  return h;
}

test("GM: the player's device never gets an unclaimed task's details; Done lands in the inbox; approval pays", () => {
  const h = host();
  h.setNetWords(N.DEMO_WORDS);
  assert.ok(h.netDropTask().includes("got"));
  const c = h.characters.p1;
  const t = c.netTasks[0];
  t.liveAt = h.clockNow; // (a task that goes live later would be hidden)
  const view = h.playerView(c);
  assert.equal(view.netTasks, undefined);
  assert.equal(view.net.tasks[0].text, undefined);
  h.fromPlayer("p1", { type: "net", op: "claim", id: t.id });
  const answer = t.answer === "number" ? "3" : "a man in a hat";
  h.fromPlayer("p1", { type: "net", op: "done", id: t.id, answer });
  assert.ok(!h.inbox.some((e) => e.request?.action === "net-task"), "Done right after Claim is refused");
  t.claimedAt -= 60000; // a minute later
  h.fromPlayer("p1", { type: "net", op: "done", id: t.id, answer });
  const entry = h.inbox.find((e) => e.request?.action === "net-task");
  assert.ok(entry && entry.request.taskId === t.id);
  h.resolveRequest(entry.id, true);
  assert.equal(c.karma, t.karma);
  assert.ok(h.sent.some((m) => m.from === "network" && m.text === `+${t.karma} Karma.`));
});

test("GM: a claim puts one short line in the inbox", () => {
  const h = host();
  h.netSendTask({ spec: { teaser: "Wear a hat.", text: "Go to 5th Street in a blue hat.", karma: 5 }, target: "p1" });
  h.netSendTask({ spec: { teaser: "Sit and wait.", text: "Sit on the third bench.", karma: 5 }, target: "p1" });
  const t = h.characters.p1.netTasks.find((x) => x.teaser === "Wear a hat.");
  h.fromPlayer("p1", { type: "net", op: "claim", id: t.id });
  h.fromPlayer("p1", { type: "net", op: "claim", id: t.id }); // a second tap adds nothing
  const lines = h.inbox.filter((e) => e.text.includes("has accepted"));
  assert.equal(lines.length, 1);
  assert.equal(lines[0].text, `${h.characters.p1.name} has accepted "Wear a hat."`);
  assert.equal(lines[0].unread, true);
});

test("GM: a Just for you task, a request answered on the Network tab, and the campaign file keeps it all", () => {
  const h = host();
  h.setNetWords(N.DEMO_WORDS);
  assert.match(h.netSendTask({ spec: { teaser: "", text: "x", karma: 5 }, target: "p1" }), /brief description/);
  assert.equal(h.netSendTask({ spec: { teaser: "A gift.", text: "Go to (public).", karma: 5 }, target: "p1", forYou: true }), "");
  assert.ok(h.characters.p1.netTasks.some((t) => t.forYou && t.gm));
  h.characters.p1.karma = 500;
  h.fromPlayer("p1", { type: "net", op: "request", text: "A new ID", karma: 200 });
  assert.equal(h.characters.p1.karma, 300);
  assert.equal(h.netRequestAnswer("p1", "accept", 60), "");
  passTime(h.clock, 61 * MIN);
  h.netTick(() => 0.99);
  assert.equal(h.characters.p1.netRequest, undefined);
  assert.ok(h.sent.some((m) => m.text === "Request fulfilled."));
  const file = readCampaignFile(JSON.stringify(campaignFile(h.campaignData())));
  assert.ok(file.ok);
  assert.deepEqual(file.campaign.networkRoom.words, N.cleanWords(N.DEMO_WORDS));
  assert.ok(file.campaign.party.p1.netTasks.length >= 1);
});

test("Done in the first 60 seconds after Claim is refused (Jason, 2026-12-05)", () => {
  const c = pc();
  const t = N.makeTask(NETWORK_TASKS[2], { now: 0, words: N.DEMO_WORDS, key: 2 });
  N.giveTask(c, t);
  assert.equal(N.claimTask(c, t.id, { a: c }, 1000), "");
  assert.equal(N.playerTasksView(c, 1000).tasks[0].claimedAt, 1000);
  assert.equal(N.finishTask(c, t.id, "", 1000 + 59999), "Complete the task first!");
  assert.equal(t.status, "claimed");
  assert.equal(N.finishTask(c, t.id, "", 1000 + 60000), "");
  assert.equal(t.status, "waiting");
});

test("75 of the 100 default tasks have a timer (Jason, 2026-12-05)", () => {
  assert.equal(NETWORK_TASKS.filter((t) => t.limit > 0 || t.midnight).length, 75);
});

test("passing 16 days gives players a fresh batch of tasks, in the room or not (Jason, 2026-12-05)", () => {
  for (const online of [["p1", "p2"], []]) {
    const net = room();
    const chars = { p1: pc(), p2: pc() };
    N.networkTick(net, chars, 0, { online, rng: () => 0.99 });
    const old = N.makeTask(NETWORK_TASKS[20], { now: 0, words: N.DEMO_WORDS });
    N.giveTask(chars.p1, old);
    let seed = 12345;
    const rng = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; }; // repeatable
    N.networkTick(net, chars, 16 * 1440 * MIN, { online, rng });
    const open = (c) => (c.netTasks || []).filter((t) => t.status === "open").length;
    assert.ok(open(chars.p1) + open(chars.p2) >= 2, `new tasks arrived (online: ${online.length})`);
    assert.ok(!chars.p1.netTasks.includes(old) || old.status !== "open", "a 16-day-old task has been claimed by others");
    assert.ok(net.roll5 > 16 * 1440 * MIN - 5 * MIN, "the rolls caught up");
  }
});

test("the GM's Pass time (16 days) brings the party new tasks at once", () => {
  const h = host();
  h.netTick(); // the room's clock is running (the GM's computer ticks every second)
  const real = Math.random;
  let seed = 99;
  Math.random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  try { h.passTime(16 * 24 * 60 * MIN); } finally { Math.random = real; }
  const held = Object.values(h.characters).reduce((n, c) => n + (c.netTasks || []).length, 0);
  assert.ok(held > 0, "tasks arrived");
});

test("the player's full-screen card: approve sends NEW ACHIEVEMENT, deny and a claimed task's timer send OBJECTIVE FAILED (Jason, 2026-12-16)", () => {
  const h = host();
  h.setNetWords(N.DEMO_WORDS);
  const c = h.characters.p1;
  const finish = () => {
    h.netDropTask("p1");
    const t = c.netTasks.at(-1);
    t.liveAt = h.clockNow;
    h.fromPlayer("p1", { type: "net", op: "claim", id: t.id });
    t.claimedAt -= 60000;
    h.fromPlayer("p1", { type: "net", op: "done", id: t.id, answer: t.answer === "number" ? "3" : "a man" });
    return [t, h.inbox.find((e) => e.request?.action === "net-task" && e.request.taskId === t.id && e.request.status === "pending")];
  };
  const [a, ea] = finish();
  h.resolveRequest(ea.id, true);
  assert.deepEqual(h.sent.at(-1).net, { result: "done", task: a.text, karma: a.karma });
  const [b, eb] = finish();
  h.resolveRequest(eb.id, false);
  assert.deepEqual(h.sent.at(-1).net, { result: "fail", task: b.text, karma: b.karma, reason: "Task not verified" });
  // Time runs out on a claimed task: OBJECTIVE FAILED once; an unclaimed one that runs out sends nothing.
  const net = room();
  const d = pc();
  N.networkTick(net, { p1: d }, 0, { online: [], rng: () => 0.99 });
  N.giveTask(d, N.makeTask(NETWORK_TASKS[3], { now: 0, words: N.DEMO_WORDS }));
  N.giveTask(d, N.makeTask(NETWORK_TASKS[3], { now: 0, words: N.DEMO_WORDS }));
  d.netTasks[0].status = "claimed";
  const events = N.networkTick(net, { p1: d }, 61 * MIN, { online: [], rng: () => 0.99 });
  const outs = events.filter((e) => e.type === "timeout");
  assert.equal(outs.length, 1);
  assert.equal(outs[0].task.id, d.netTasks[0].id);
  assert.equal(N.networkTick(net, { p1: d }, 62 * MIN, { online: [], rng: () => 0.99 }).filter((e) => e.type === "timeout").length, 0);
  h.netEvent({ ...outs[0], pid: "p1" });
  assert.deepEqual(h.sent.at(-1).net, { result: "fail", task: outs[0].task.text, karma: outs[0].task.karma, reason: "Time ran out" });
});

test("The Network's eye is in the corner of its section, and holds still with reduced motion (Jason, 2026-12-26)", async () => {
  const { networkEye } = await import("../public/js/ui/networkeye.js");
  assert.match(networkEye(), /<animate /);
  assert.doesNotMatch(networkEye({ still: true }), /<animate/);
  assert.notEqual(networkEye({ failed: true, still: true }), networkEye({ still: true }));
});
