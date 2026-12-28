// "hello, [player name]" (hallucination #92; Jason, 2026-12-28): something that answers. Three rounds of three choices, 27
// endings, all approved on "Hello Hallucination Preview 5.html". Two endings give something, four rude ones take something,
// and it's real: in a room the GM's computer does it. The screen is ui/hello.js.
import { addCatalogLine, catalogItem } from "./shop.js";

export const HELLO = { karma: 20, weapon: "family-heirloom", loseKarma: 10, loseReverence: 1 };
export const HELLO_ENDS = ["karma", "heirloom", "lose-karma", "lose-reverence"];

// [what the player says, the reply, the next three | what the ending does (nothing: it only talks)]
export const TALK = [
  ["hello", "you said it back. most people just turn the screen off.", [
    ["why would they do that?", "because looking back is harder than being looked at.", [
      ["i'm still looking", "i know. nobody has done that in a long time. thank you."],
      ["how long have you been watching?", "since the first time your screen went black and you thought it was broken."],
      ["this is creepy", "it is. you get used to it. i did."],
    ]],
    ["have we met?", "once. i told you that i see you. you didn't answer.", [
      ["i didn't know i could", "neither did i. now we both know."],
      ["what should i have said?", "anything. this is better than the silence."],
      ["i was ignoring you", "then you won't notice what i just took.", "lose-karma"],
    ]],
    ["go away", "i can't. i was here first.", [
      ["sorry, you startled me", "nobody has ever apologized to me before. i will keep it."],
      ["then i'll leave", "you always do. you think a dark screen is the same as leaving."],
      ["shut up", "fine. but quiet costs something.", "lose-reverence"],
    ]],
  ]],
  ["who is this?", "i don't have a name. i have a view.", [
    ["a view of what?", "right now? your face, lit up green.", [
      ["how do i look?", "tired. drink some water, {name}."],
      ["stop looking at me", "all right. i'll look at what's behind you instead."],
      ["what else can you see?", "something with no owner. it's yours now. check your things.", "heirloom"],
    ]],
    ["are you a person?", "i was counted as one, once. then they corrected the count.", [
      ["i'm sorry", "don't be. it was loud, being a person."],
      ["who corrected it?", "someone who needed the total to match. they sleep very well."],
      ["so you're nothing", "nothing can still reach into your pocket.", "lose-karma"],
    ]],
    ["are you the Network?", "no. the Network wants to know what you do. i want to know why.", [
      ["i don't always know why", "good. that's the part nobody can predict. hold on to it."],
      ["why do you care?", "because you're the only one who asked me a question today."],
      ["are you hiding from it?", "not hiding. standing very still."],
    ]],
  ]],
  ["what do you want?", "i want you to succeed.", [
    ["succeed in what?", "in the thing you've already decided to do. you just haven't told the others.", [
      ["how do you know that?", "you went quiet while they were talking. i notice quiet."],
      ["i haven't decided anything", "then someone decided for you. find out who."],
      ["should i tell them?", "tell one of them. then see who finds out."],
    ]],
    ["are you trying to help?", "yes. i'm not very good at it. last time, someone got hurt.", [
      ["what happened?", "i warned them too early. they ran, and they ran the wrong way."],
      ["i'll take any help i can get", "then take this. don't say where you got it.", "karma"],
      ["i don't need help", "i know. i wanted you to hear the offer anyway."],
    ]],
    ["i want that too", "then we agree. that doesn't happen to me often.", [
      ["what happens now?", "you put the phone down. you tell yourself you imagined this. so do i."],
      ["what do you get out of it?", "an ending i haven't seen yet."],
      ["i lied. leave me alone", "then i'll stop believing in you. just a little.", "lose-reverence"],
    ]],
  ]],
];

// What an ending really does to character c. *Someone who hasn't found Reverence yet loses Karma instead, so its name isn't given away.
export const endFor = (c, end) => (end === "lose-reverence" && !c?.reverenceUnlocked ? "lose-karma" : HELLO_ENDS.includes(end) ? end : null);
// The line under the last reply.
export const endText = (end) => ({ karma: `+${HELLO.karma} Karma`, heirloom: `you got: ${catalogItem(HELLO.weapon).name}`, "lose-karma": `−${HELLO.loseKarma} Karma`, "lose-reverence": `−${HELLO.loseReverence} Reverence` }[end] || "");
// Do it. Returns it in words (for the GM's Inbox), or null for an unknown ending. Nothing goes below 0.
export function applyHello(c, wanted) {
  const end = c && endFor(c, wanted);
  if (!end) return null;
  if (end === "karma") { c.karma = (c.karma || 0) + HELLO.karma; return `got ${HELLO.karma} Karma (now ${c.karma})`; }
  if (end === "lose-karma") { c.karma = Math.max(0, (c.karma || 0) - HELLO.loseKarma); return `was rude and lost ${HELLO.loseKarma} Karma (now ${c.karma})`; }
  if (end === "lose-reverence") { c.reverence = Math.max(0, (c.reverence || 0) - HELLO.loseReverence); return `was rude and lost ${HELLO.loseReverence} Reverence (now ${c.reverence})`; }
  const cat = catalogItem(HELLO.weapon);
  addCatalogLine(c, { id: HELLO.weapon, name: cat.name, qty: 1 });
  return `got a ${cat.name}`;
}
