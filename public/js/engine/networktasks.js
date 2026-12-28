// The Network's tasks (Jason, 2026-12-04/05; doc-updates/batch-2026-12-04-network.txt). Plain data, DOM-free.
// Each PC holds up to 5 tasks (c.netTasks). Every 5 minutes of play time there's a 50% chance one random PC with
// room (whose player is in the room) gets a random task; every 7 minutes each unclaimed task has a 25% chance of
// being "CLAIMED" by someone else, which then fades out after 10 minutes. Timers run on the play clock.
// The GM fills in the campaign's words (5 streets, 5 public places, 5 private places, 5 NPC descriptions) and can
// make tasks: now, at a random time, for one player ("Just for you"), for anyone, or as a chain of events.
// Players can also "Request Something" (c.netRequest) for 100+ Karma.
import { NETWORK_TASKS } from "./networktasklist.js";
import { giveYomi } from "./blackmarket.js";
import { CHAOTIC_NATURE, hasChaoticNature, clampScore } from "./network.js";

export const NET_RULES = {
  maxTasks: 5,
  rollEvery: 5 * 60000, rollChance: 0.5,   // a new task
  takeEvery: 7 * 60000, takeChance: 0.25,  // someone else claims one
  fadeMs: 10 * 60000,                      // CLAIMED / EXPIRED tasks fade out
  vectorDrop: 1, vectorDropBig: 2, vectorDropBigChance: 0.25, // after a finished task
  marketRise: 4,                           // a Black Market task raises it by 1D4 instead (Jason, 2026-12-27)
  requestStep: 100,                        // Request Something: 100+ Karma, in hundreds
  refundOnFail: 0.5,
  doneAfter: 60000,                        // Done is refused for the first 60 s after Claim (Jason, 2026-12-05)
  catchUp: 2 * 60 * 60000,                 // a long Pass time: only the last 2 hours are rolled step by step
  loopCap: 5000,                           // (a safety stop)
};
const MIN = 60000;
const DAY = 24 * 60 * MIN;
export const WORD_KINDS = [
  { key: "street", label: "Street names", tag: "(street)" },
  { key: "public", label: "Public locations", tag: "(public)" },
  { key: "private", label: "Private locations", tag: "(private)" },
  { key: "npc", label: "NPC descriptions", tag: "(NPC)" },
];
export const WORDS_EACH = 5;
// The grey examples in the GM's 20 word boxes. A box left blank uses its example, so a GM who never fills them in
// still gets proper nouns (Jason, 2026-12-05). Explore Features uses all of them.
export const DEMO_WORDS = {
  street: ["Oak Street", "Bourbon Street", "Kessler Avenue", "Dock Road", "West Earnest Street"],
  public: ["Almony Park", "the Union Station concourse", "the night market", "Lakeview Mall", "the central library"],
  private: ["the Halvorsen Tower", "the Rook & Pawn club", "a members-only gym", "the Meridian Hotel", "Grayline Storage"],
  npc: ["a woman in a yellow raincoat", "a man with a silver prosthetic arm", "a courier in a white helmet", "an old man feeding pigeons", "a teenager with green hair"],
};
// Jason, 2026-12-05: the only apology there is.
export const APOLOGY = "Dear User,\nYour Algorithm has failed. We are sorry for any inconvenience you may have felt.\nAs a courtesy, 50% of your Karma has been returned. The rest was used responsibly.\nYour satisfaction remains important to us.\nThanks for using The Network!";

const str = (v, n) => String(v ?? "").trim().slice(0, n);
const uid = (rng) => `nt-${Date.now().toString(36)}-${Math.floor(rng() * 1e9).toString(36)}`;

// ---- the GM's words ----
export function cleanWords(raw) {
  const out = {};
  for (const { key } of WORD_KINDS) out[key] = Array.from({ length: WORDS_EACH }, (_, i) => str(raw?.[key]?.[i], 60));
  return out;
}
// wordsReady: the GM filled in all 20 themselves. wordsInUse: their words, examples in the blanks.
export const wordsInUse = (words) => Object.fromEntries(WORD_KINDS.map(({ key }) => [key, DEMO_WORDS[key].map((d, i) => str(words?.[key]?.[i], 60) || d)]));
export const wordsReady = (words) => WORD_KINDS.every(({ key }) => (words?.[key] || []).filter(Boolean).length === WORDS_EACH);

// Fill (street) etc. A task with two of the same tag gets two different words.
export function fillWords(text, words, rng = Math.random) {
  const used = {};
  return String(text).replace(/\((street|public|private|NPC)\)/g, (_, tag) => {
    const key = tag === "NPC" ? "npc" : tag;
    const list = wordsInUse(words)[key];
    if (!list.length) return `(${tag})`;
    const left = list.filter((w) => !(used[key] || []).includes(w));
    const pick = (left.length ? left : list)[Math.floor(rng() * (left.length ? left : list).length)];
    (used[key] ||= []).push(pick);
    return pick;
  });
}

// ---- tasks ----
// The next in-game midnight (the campaign's day starts at 00:00 at play time 0).
export const nextMidnight = (now) => now - (((now % DAY) + DAY) % DAY) + DAY;

// Who asked for a task (Jason, 2026-12-06): More Info shows it. Anonymous half the time, a corporation a quarter
// (+15% Karma), a small business a quarter.
export const REQUESTER_RULES = { anonymous: 0.5, corporation: 0.25, corporateBonus: 0.15 };
export const CORPORATIONS = ["Cart Mart", "Simpology", "CyberLyfe", "Paramedia", "LifeLease", "EverRent"];
export const SMALL_BUSINESSES = ["Greylight Pawn & Repair", "Noodle Orbit Diner", "Halfmoon Laundry Co.", "Pixelgrain Bakery",
  "Copperwire Locksmiths", "Saucer Street Auto", "Nebula Nails & Spa", "Backalley Battery LLC", "Two Moons Pet Supply", "Flaxen Fields Florist"];
export function rollRequester(rng = Math.random) {
  const r = rng();
  const pick = (list) => list[Math.floor(rng() * list.length)];
  if (r < REQUESTER_RULES.anonymous) return { name: "Anonymous User", kind: "anonymous" };
  if (r < REQUESTER_RULES.anonymous + REQUESTER_RULES.corporation) return { name: pick(CORPORATIONS), kind: "corporation" };
  return { name: pick(SMALL_BUSINESSES), kind: "business" };
}

// Black Market tasks (Jason, 2026-12-27): a GM task with market: true can pay Yomi instead of Karma. yomi is only
// there when it does (karma is 0 then).
export const taskPay = (t) => (t?.yomi != null ? { amount: Number(t.yomi) || 0, unit: "Yomi" } : { amount: Number(t?.karma) || 0, unit: "Karma" });
export const payText = (t) => { const p = taskPay(t); return `${p.amount} ${p.unit}`; };

// spec: { teaser, info? (More Info: the nature of the task, no specifics), text, karma, answer?, limit? (min), exact?, liveIn? (min), midnight? }. Returns a task for c.netTasks.
export function makeTask(spec, { now, words, rng = Math.random, key = null, forYou = false, chain = null, share = null, gm = false }) {
  const liveAt = now + Math.max(0, Number(spec.liveIn) || 0) * MIN;
  const t = {
    id: uid(rng), key, teaser: str(spec.teaser, 120), info: str(spec.info, 400), text: fillWords(str(spec.text, 1200), words, rng),
    karma: Math.max(0, Math.round(Number(spec.karma) || 0)), status: "open", liveAt, endsAt: null, at: now,
  };
  // "By midnight": an hour at least (Jason, 2026-12-23); found at 11:40 PM, it runs to the next day's midnight.
  if (spec.midnight) t.endsAt = nextMidnight(liveAt + 60 * MIN - 1);
  else if (Number(spec.limit) > 0) t.endsAt = liveAt + Number(spec.limit) * MIN;
  if (spec.exact) t.exact = true;
  if (spec.answer === "number" || spec.answer === "text") t.answer = spec.answer;
  if (forYou) t.forYou = true;
  if (gm && spec.market) {
    t.market = true;
    if (spec.yomi != null) { t.yomi = Math.max(0, Math.round(Number(spec.yomi) || 0)); t.karma = 0; }
  }
  if (chain) t.chain = chain;
  if (share) t.share = share;
  if (gm) t.gm = true;
  // Switches (2026-12-14): the GM's step can turn a switch on or off when it's done. Players never see it.
  if (spec.sw?.name) t.sw = { name: String(spec.sw.name).slice(0, 40), to: spec.sw.to === "off" ? "off" : "on" };
  // Every task gets a requester; corporate jobs pay +15% Karma (rounded).
  // The GM's own tasks keep the Karma the GM typed: they show "Anonymous User"*.
  const who = gm ? { name: "Anonymous User", kind: "anonymous" } : rollRequester(rng);
  t.requester = who.name;
  if (who.kind === "corporation") { t.corporate = true; t.karma = Math.round(t.karma * (1 + REQUESTER_RULES.corporateBonus)); }
  return t;
}

const live = (t, now) => t.liveAt <= now;
const fading = (t) => t.status === "taken" || t.status === "expired";
// Spaces in use: a CLAIMED / EXPIRED task counts as a blank space.
export const tasksHeld = (c) => (c.netTasks || []).filter((t) => !fading(t)).length;
export const hasRoom = (c) => tasksHeld(c) < NET_RULES.maxTasks;

// Put a task on a character, taking the place of a fading one if the list is full.
export function giveTask(c, task) {
  const list = (c.netTasks ||= []);
  if (!hasRoom(c)) return false;
  if (list.length >= NET_RULES.maxTasks) {
    const old = list.filter(fading).sort((a, b) => a.goneAt - b.goneAt)[0];
    if (old) list.splice(list.indexOf(old), 1);
  }
  list.push(task);
  return true;
}

// A random task from the list: not one this character was offered since the list last ran out, and not one
// another player holds right now.
export function pickLibraryTask(c, characters, rng = Math.random) {
  const held = new Set(Object.values(characters).flatMap((x) => (x.netTasks || []).map((t) => t.key)).filter((k) => k != null));
  let seen = new Set(c.netSeen || []);
  let pool = NETWORK_TASKS.map((_, i) => i).filter((i) => !seen.has(i) && !held.has(i));
  if (!pool.length) { c.netSeen = []; seen = new Set(); pool = NETWORK_TASKS.map((_, i) => i).filter((i) => !held.has(i)); }
  if (!pool.length) return null;
  const key = pool[Math.floor(rng() * pool.length)];
  (c.netSeen ||= []).push(key);
  return key;
}
export function giveRandomTask(c, characters, { now, words, rng = Math.random }) {
  if (!hasRoom(c)) return null;
  const key = pickLibraryTask(c, characters, rng);
  if (key == null) return null;
  const task = makeTask(NETWORK_TASKS[key], { now, words, rng, key });
  giveTask(c, task);
  return task;
}

const takeTask = (t, at) => { t.status = "taken"; t.goneAt = at + NET_RULES.fadeMs; };

// ---- the clock ----
// net: the room's Network state ({ words, roll5, roll7, queue, log, chains }). characters: { pid: c }.
// Every PC gets tasks, in the room or not (Jason, 2026-12-05: "as time passes players get more tasks"). online is
// no longer used for the rolls. Returns events for the GM's screen:
//   { type: "chain-broken", pid, task } · { type: "fulfilled", pid, request } · { type: "failed", pid, request, refund }.
export function networkTick(net, characters, now, { online = [], rng = Math.random } = {}) {
  const events = [];
  const all = Object.entries(characters);
  if (net.roll5 == null || net.roll5 > now) net.roll5 = now;
  if (net.roll7 == null || net.roll7 > now) net.roll7 = now;
  // A long Pass time (16 days...): settle everything before the last 2 hours at once (timers run out, and each
  // unclaimed task is claimed by someone else at the usual odds), then roll the last 2 hours step by step, so the
  // players end up with a fresh batch.
  const skipTo = now - NET_RULES.catchUp;
  if (Math.min(net.roll5, net.roll7) < skipTo) {
    expireAndFade(all, skipTo, events);
    const rolls = Math.max(0, Math.floor((skipTo - net.roll7) / NET_RULES.takeEvery));
    const taken = 1 - (1 - NET_RULES.takeChance) ** rolls;
    for (const [pid, c] of all) for (const t of c.netTasks || []) if (t.status === "open" && live(t, skipTo) && !t.forYou && rng() < taken) othersClaim(all, pid, t, skipTo, events);
    net.roll5 = skipTo; net.roll7 = skipTo;
  }
  let steps = 0;
  // Step through time in order: expiries and both rolls, so a long Pass time plays out like real play.
  for (;;) {
    const next5 = net.roll5 + NET_RULES.rollEvery;
    const next7 = net.roll7 + NET_RULES.takeEvery;
    const at = Math.min(next5, next7);
    if (at > now || ++steps > NET_RULES.loopCap) { expireAndFade(all, now, events); break; }
    expireAndFade(all, at, events);
    if (at === next7) {
      net.roll7 = next7;
      for (const [pid, c] of all) for (const t of c.netTasks || []) {
        if (t.status !== "open" || !live(t, at) || t.forYou || rng() >= NET_RULES.takeChance) continue;
        othersClaim(all, pid, t, at, events);
      }
    } else {
      net.roll5 = next5;
      // Each PC with room has its own 50% chance (Claude, 2026-12-05: with one roll for the whole party, more
      // players meant fewer tasks each).
      for (const [, c] of all) if (hasRoom(c) && !c.deceased && rng() < NET_RULES.rollChance) giveRandomTask(c, characters, { now: at, words: net.words, rng });
    }
  }
  if (steps > NET_RULES.loopCap) { net.roll5 = now; net.roll7 = now; }
  deliverQueue(net, characters, now, rng, events);
  // Requests
  for (const [pid, c] of all) {
    const r = c.netRequest;
    if (!r) continue;
    if (r.status === "underway" && r.endsAt != null && r.endsAt <= now) { delete c.netRequest; events.push({ type: "fulfilled", pid, request: r }); }
    else if (r.status === "failing" && r.failAt <= now) {
      const refund = Math.floor(spent(r, r.paid) * NET_RULES.refundOnFail);
      c.karma = (c.karma || 0) + refund;
      delete c.netRequest;
      events.push({ type: "failed", pid, request: r, refund });
    }
  }
  return events;
}

// Someone else claimed it (CLAIMED, fades out); an "anyone" task goes for every copy.
function othersClaim(all, pid, t, at, events) {
  takeTask(t, at);
  if (t.share) for (const [, o] of all) for (const x of o.netTasks || []) if (x !== t && x.share === t.share && x.status === "open") takeTask(x, at);
  if (t.chain) chainBroken(events, pid, t);
}

// One note per broken chain step (an "anyone" step has a copy on every PC).
function chainBroken(events, pid, t) {
  if (!events.some((e) => e.type === "chain-broken" && e.task.chain?.id === t.chain.id && e.task.chain.step === t.chain.step)) events.push({ type: "chain-broken", pid, task: { ...t } });
}

function expireAndFade(all, at, events) {
  for (const [pid, c] of all) {
    if (!c.netTasks?.length) continue;
    for (const t of c.netTasks) {
      if ((t.status === "open" || t.status === "claimed") && t.endsAt != null && t.endsAt <= at) {
        // A claimed task that ran out: OBJECTIVE FAILED on the player's screen (Jason, 2026-12-16).
        if (t.status === "claimed") events.push({ type: "timeout", pid, task: { ...t } });
        t.status = "expired";
        t.goneAt = t.endsAt + NET_RULES.fadeMs;
        // A chain step that ran out (an "anyone" step: only once, when no copy was claimed).
        if (t.chain && (!t.share || !all.some(([, o]) => (o.netTasks || []).some((x) => x.share === t.share && x !== t && (x.status === "open" || x.status === "claimed" || x.status === "waiting"))))) chainBroken(events, pid, t);
      }
    }
    c.netTasks = c.netTasks.filter((t) => !(fading(t) && t.goneAt <= at));
  }
}

// ---- the GM's tasks ----
// GM spec: { teaser (required), info?, text, karma, answer?, limit?, liveIn? } + target: "any" | "random" | pid,
// forYou (only with a pid), when: { at } (play-clock ms; now, or a random time the GM picked).
export function gmTaskError(spec) {
  if (!str(spec.teaser, 120)) return "Write a brief description (players see only that before they claim it).";
  if (!str(spec.text, 1200)) return "Write the task.";
  if (spec.market && spec.yomi != null) { if (!(Number(spec.yomi) >= 0)) return "Set the Yomi."; }
  else if (!(Number(spec.karma) >= 0)) return "Set the Karma.";
  return "";
}
export function queueTask(net, item) { (net.queue ||= []).push(item); }

// Deliver what's due. target "any": every PC with room sees it, the first to claim takes it.
// A task for someone without room waits for a space.
function deliverQueue(net, characters, now, rng, events = []) {
  if (!net.queue?.length) return;
  const keep = [];
  for (const item of net.queue) {
    if (item.at > now) { keep.push(item); continue; }
    const entries = Object.entries(characters).filter(([, c]) => !c.deceased);
    const spec = item.task;
    const opts = { now, words: net.words, rng, gm: true, chain: item.chain || null };
    if (item.target === "any") {
      const open = entries.filter(([, c]) => hasRoom(c));
      if (!open.length) { keep.push(item); continue; }
      const share = `sh-${item.id}`;
      const text = fillWords(spec.text, net.words, rng); // everyone sees the same words
      for (const [, c] of open) giveTask(c, makeTask({ ...spec, text }, { ...opts, share }));
    } else if (item.target === "random") {
      const open = entries.filter(([, c]) => hasRoom(c));
      if (!open.length) { keep.push(item); continue; }
      giveTask(open[Math.floor(rng() * open.length)][1], makeTask(spec, opts));
    } else {
      const c = characters[item.target];
      if (!c || c.deceased) { // the character is gone: a chain asks the GM what happens next
        if (item.chain) chainBroken(events, item.target, { ...makeTask(spec, opts), status: "gone" });
        continue;
      }
      if (!hasRoom(c)) { keep.push(item); continue; }
      giveTask(c, makeTask(spec, { ...opts, forYou: Boolean(item.forYou) }));
    }
  }
  net.queue = keep;
}

// ---- chains ----
// chain: { id, steps: [{ teaser, info?, text, karma, answer?, limit?, liveIn?, to: "same" | "any" | "random" | pid }], open }
// Step 0 goes out like any GM task; each finished step sends the next. Players never see that it's a chain.
export function chainNext(net, chainId, completerPid, now) {
  const chain = net.chains?.[chainId];
  if (!chain || !chain.open) return null;
  chain.idx = (chain.idx || 0) + 1;
  const step = chain.steps[chain.idx];
  if (!step) { chain.open = false; return null; }
  let target = step.to || "any";
  if (target === "same") target = completerPid || "any"; // an NPC finished the last step: anyone can take this one
  const item = { id: `${chainId}-${chain.idx}`, at: now, target, task: step, chain: { id: chainId, step: chain.idx } };
  queueTask(net, item);
  return item;
}
export function endChain(net, chainId) { if (net.chains?.[chainId]) net.chains[chainId].open = false; }

// ---- what players do ----
export function claimTask(c, id, characters, now) {
  const t = (c.netTasks || []).find((x) => x.id === id);
  if (!t || t.status !== "open" || !live(t, now)) return "That task isn't available.";
  t.status = "claimed";
  t.claimedAt = now;
  if (t.share) for (const o of Object.values(characters)) for (const x of o.netTasks || []) if (x !== t && x.share === t.share && x.status === "open") takeTask(x, now);
  return "";
}
export function dismissTask(c, id) {
  const t = (c.netTasks || []).find((x) => x.id === id);
  if (!t || t.status === "claimed" || t.status === "waiting") return "That task can't be dismissed.";
  c.netTasks = c.netTasks.filter((x) => x !== t);
  return "";
}
// A claimed task can be given up (no penalty). Returns the task (a chain step: the GM is told).
export function abandonTask(c, id) {
  const t = (c.netTasks || []).find((x) => x.id === id && x.status === "claimed");
  if (!t) return null;
  c.netTasks = c.netTasks.filter((x) => x !== t);
  return t;
}
// Done: it waits for the GM. answer: what the task asked for (a number or text).
export const DONE_TOO_SOON = "Complete the task first!";
export const doneTooSoon = (t, now) => t.claimedAt != null && now - t.claimedAt < NET_RULES.doneAfter;
export function finishTask(c, id, answer = "", now = Infinity) {
  const t = (c.netTasks || []).find((x) => x.id === id && x.status === "claimed");
  if (!t) return "That task isn't yours to finish.";
  if (doneTooSoon(t, now)) return DONE_TOO_SOON;
  const a = str(answer, 200);
  if (t.answer === "number" && !/^-?\d+(\.\d+)?$/.test(a)) return "Enter a number.";
  if (t.answer === "text" && !a) return "Enter your answer.";
  t.status = "waiting";
  if (Number.isFinite(t.endsAt) && Number.isFinite(now)) t.timeLeft = Math.max(0, t.endsAt - now); // the clock stops while the GM decides
  if (t.answer) t.given = a;
  return "";
}
// The GM approves: Karma, the Vector Score drops 1% (25% chance: 2%), and the next chain step goes out.
// A Black Market task raises it 1D4 instead, whatever Abilities they have (drop is then below 0).
export function approveTask(net, characters, pid, id, now, rng = Math.random) {
  const c = characters[pid];
  const t = (c?.netTasks || []).find((x) => x.id === id && x.status === "waiting");
  if (!t) return null;
  c.netTasks = c.netTasks.filter((x) => x !== t);
  if (t.yomi != null) { if (t.yomi > 0) giveYomi(c, t.yomi); } else c.karma = (c.karma || 0) + t.karma;
  let drop = rng() < NET_RULES.vectorDropBigChance ? NET_RULES.vectorDropBig : NET_RULES.vectorDrop;
  if (hasChaoticNature(c)) drop += CHAOTIC_NATURE.taskDrop;
  if (ownsPerk(c, "ge:unwritten")) drop = 0; // Unwritten (Ghost Eyes)
  if (t.market) drop = -(1 + Math.floor(rng() * NET_RULES.marketRise));
  if (c.network) c.network.vectorScore = clampScore((Number(c.network.vectorScore) || 0) - drop);
  (net.log ||= []).push({ pid, name: c.name, teaser: t.teaser, karma: t.karma, ...(t.yomi != null ? { yomi: t.yomi } : {}), at: now });
  net.log = net.log.slice(-200);
  if (t.chain) chainNext(net, t.chain.id, pid, now);
  return { task: t, drop };
}
// The GM says no: it goes back to "claimed" with the time it had when they tapped Done (Jason, 2026-12-23: "Give back
// the time they had").
export function rejectTask(c, id, now = NaN) {
  const t = (c?.netTasks || []).find((x) => x.id === id && x.status === "waiting");
  if (!t) return false;
  t.status = "claimed";
  if (t.timeLeft != null && Number.isFinite(now)) t.endsAt = now + t.timeLeft;
  delete t.timeLeft;
  delete t.given;
  return true;
}

// ---- Request Something ----
// Network Discount (Chaos Engineer): requests cost 50% less Karma. r.paid stays the request's value
// (what the GM sees); r.rate is the share of it the player really pays, so refunds match*.
const ownsPerk = (c, id) => (c?.abilities || []).some((a) => (a.id || a.name) === id);
export const requestRate = (c) => (ownsPerk(c, "ce:network-discount") ? 0.5 : 1);
const spent = (r, karma) => Math.ceil(karma * (r?.rate ?? 1));
export function requestError(c, text, karma) {
  if (c.netRequest) return "You already have a request with The Network.";
  if (!str(text, 300)) return "Describe what you want.";
  const k = Number(karma);
  if (!Number.isInteger(k) || k < NET_RULES.requestStep || k % NET_RULES.requestStep) return `Karma comes in hundreds (${NET_RULES.requestStep} or more).`;
  if ((c.karma || 0) < Math.ceil(k * requestRate(c))) return "Not enough Karma.";
  return "";
}
export function makeRequest(c, text, karma, now, rng = Math.random) {
  const error = requestError(c, text, karma);
  if (error) return error;
  const rate = requestRate(c);
  c.karma -= Math.ceil(Number(karma) * rate);
  c.netRequest = { id: uid(rng), text: str(text, 300), paid: Number(karma), status: "new", at: now, ...(rate !== 1 ? { rate } : {}) };
  return "";
}
// The GM: accept (minutes, or null: the GM decides), deny (full refund), fail later (minutes: half back then),
// raise the price (total), or mark an open-ended one fulfilled.
export function gmRequest(c, op, value, now) {
  const r = c?.netRequest;
  if (!r) return "That request is gone.";
  if (op === "deny") { if (r.status === "price" || r.status === "new") { c.karma = (c.karma || 0) + spent(r, r.paid); delete c.netRequest; return ""; } return "It's already underway."; }
  if (op === "accept") {
    if (r.status !== "new") return "It isn't waiting for you.";
    const m = Number(value);
    Object.assign(r, { status: "underway", startedAt: now, endsAt: value === "" || value == null || !(m > 0) ? null : now + m * MIN });
    return "";
  }
  if (op === "fail") {
    if (r.status !== "new") return "It isn't waiting for you.";
    const m = Number(value);
    if (!(m > 0)) return "Set when it fails (minutes of play time).";
    Object.assign(r, { status: "failing", startedAt: now, failAt: now + m * MIN });
    return "";
  }
  if (op === "increase") {
    if (r.status !== "new") return "It isn't waiting for you.";
    const total = Number(value);
    if (!Number.isInteger(total) || total <= r.paid || total % NET_RULES.requestStep) return `The new cost must be more than ${r.paid}, in hundreds.`;
    Object.assign(r, { status: "price", ask: total });
    return "";
  }
  if (op === "fulfilled") {
    if (r.status !== "underway") return "It isn't underway.";
    delete c.netRequest;
    return "";
  }
  return "Unknown choice.";
}
// The player answers a higher price: pay the difference, or take everything back.
export function answerPrice(c, pay) {
  const r = c?.netRequest;
  if (!r || r.status !== "price") return "Nothing to answer.";
  if (!pay) { c.karma = (c.karma || 0) + spent(r, r.paid); delete c.netRequest; return ""; }
  const extra = spent(r, r.ask) - spent(r, r.paid);
  if ((c.karma || 0) < extra) return "Not enough Karma.";
  c.karma -= extra;
  Object.assign(r, { paid: r.ask, status: "new" });
  delete r.ask;
  return "";
}

// The room's Network state from a campaign file or storage.
export function cleanNetRoom(raw) {
  const net = raw && typeof raw === "object" ? JSON.parse(JSON.stringify(raw)) : {};
  return {
    words: cleanWords(net.words),
    roll5: Number.isFinite(net.roll5) ? net.roll5 : null,
    roll7: Number.isFinite(net.roll7) ? net.roll7 : null,
    queue: Array.isArray(net.queue) ? net.queue.slice(0, 200) : [],
    log: Array.isArray(net.log) ? net.log.slice(-200) : [],
    chains: net.chains && typeof net.chains === "object" ? net.chains : {},
  };
}

// ---- what a player's device is sent ----
// Not-yet-live tasks stay hidden; an unclaimed task shows only its teaser and More Info (no specifics). A request that will fail looks like any
// other underway request.
// chains: the room's net.chains, for Outcome Foresight (Signal Hunter since 2026-12-07; was Chaos Engineer): a chain step shows the next two steps' teasers.
export function playerTasksView(c, now, chains = null) {
  const foresight = ownsPerk(c, "sh:outcome-foresight") || ownsPerk(c, "ce:outcome-foresight");
  const tasks = (c.netTasks || []).filter((t) => live(t, now)).map((t) => {
    const view = { id: t.id, teaser: t.teaser, info: t.info || t.teaser, karma: t.karma, status: t.status, endsAt: t.status === "waiting" ? null : t.endsAt, ...(t.goneAt ? { goneAt: t.goneAt } : {}), ...(t.forYou ? { forYou: true } : {}), ...(t.market ? { market: true } : {}), ...(t.yomi != null ? { yomi: t.yomi } : {}), ...(t.answer ? { answer: t.answer } : {}), ...(t.requester ? { requester: t.requester, corporate: Boolean(t.corporate) } : {}) };
    if (t.status === "claimed" || t.status === "waiting") { view.text = t.text; if (t.claimedAt != null) view.claimedAt = t.claimedAt; }
    const steps = foresight && t.chain ? chains?.[t.chain.id]?.steps : null;
    if (steps) { const next = steps.slice(t.chain.step + 1, t.chain.step + 3).map((s) => String(s.teaser || "")).filter(Boolean); if (next.length) view.next = next; }
    return view;
  });
  const r = c.netRequest;
  const request = r ? { text: r.text, paid: r.paid, ...(r.rate ? { rate: r.rate } : {}), status: r.status === "failing" ? "underway" : r.status, ...(r.startedAt != null ? { startedAt: r.startedAt } : {}), ...(r.ask ? { ask: r.ask } : {}) } : null;
  return { tasks, request };
}

// Explore Features (Jason, 2026-12-05): every PC starts with 5 tasks.
export function seedExploreTasks(c, characters, now, rng = Math.random) {
  if (c.netTasks?.length) return;
  c.netTasks = [];
  for (let i = 0; i < NET_RULES.maxTasks; i++) giveRandomTask(c, characters, { now, words: DEMO_WORDS, rng });
  // All five on screen at once: a "goes live later" task starts live here.
  for (const t of c.netTasks) if (t.liveAt > now) { if (t.endsAt != null) t.endsAt -= t.liveAt - now; t.liveAt = now; }
}
