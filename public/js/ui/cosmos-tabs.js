// "You feel the cosmos!" (ui/cosmos.js), inside the character sheet: every tab grows new Attributes, holsters, tasks and
// cards that look like its own, more and more of them, and near the end the tab never stops. All of it is made up.
// Jason, 2026-12-21: "The new information in the tabs should be expanded."
//   tabPieces(tab)   [{ into?, html }]: in the order they appear. into: a list on the page they join (else between its parts)
//   extraPiece()     one more, for the bottom of a tab that never ends
//   digHTML()        a line to tap; opened, it explains itself with another one (wireDigs)
const R = Math.random, pick = (a) => a[Math.floor(R() * a.length)];
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const COLORS = ["#ad86ff", "#4ade80", "#48c8ff", "#ffcf42", "#ff7ac8", "#ff9d5c", "#e4efe6", "#7ff5d8"];
export const num = (lo, hi, dec) => (lo + R() * (hi - lo)).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
export const live = (lo, hi, unit = "", dec = 0) => `<b data-live="${lo}|${hi}|${dec}|${esc(unit)}">${num(lo, hi, dec)}${esc(unit)}</b>`;

// ---- lines to tap: [the question, the answer]
const DIGS = [
  ["Why?", "Because it was already like that when we got here."], ["Since when?", "Since the second Tuesday. The first one was a rehearsal."], ["Who measured this?", "A man with a very long ruler and nobody waiting at home."],
  ["Is that bad?", "Compared to what? No, really. We need something to compare it to."], ["Show the math", "11 + 4 = 15. Nobody can explain the rest."], ["Can I change it?", "You just did."], ["What does it mean?", "It means the same as the one above it, but louder."],
  ["Compare to others", "Others: also yes."], ["History of this number", "It was once a 6. It doesn't talk about it."], ["Margin of error", "You."], ["Read the full report", "The full report is 9,412 pages. Page 1: “Hello again.”"], ["Sources", "A pigeon, two bolts and a strong feeling."],
  ["What happens at 0?", "Quiet."], ["What happens at 100?", "The other kind of quiet."], ["Is it watching me?", "Only when you blink."], ["Explain it simply", "Big thing go small. Small thing go home."], ["Explain it properly", "See “Explain it simply.”"],
  ["Whose handwriting is this?", "Yours. From later."], ["Convert to spoons", "Eleven."], ["Undo", "That's what caused this."], ["And below that?", "Another one of these."], ["Is there an end?", "There was. Somebody left it open."],
];
const LABELS = ["+", "▸", "…", "↓"];
export function digHTML(told = []) { const [q, a] = pick(DIGS.filter((d) => !told.includes(d[0])).concat(told.length >= DIGS.length ? DIGS : [])); return `<details class="cz-dig"><summary>${pick(LABELS)} ${esc(q)}</summary><p>${esc(a)}</p></details>`; }
// Opened: another one appears inside it, for as long as anyone keeps going.
export function wireDigs(e) {
  const d = e.target;
  if (!d.matches?.(".cz-dig") || !d.open || d.querySelector(".cz-dig")) return;
  const told = []; for (let p = d; p; p = p.parentElement.closest(".cz-dig")) told.push(p.querySelector("summary").textContent.slice(2)); // never the same one twice on the way down
  d.insertAdjacentHTML("beforeend", digHTML(told));
}

// ---- a card like the sheet's own. rows: [label, value, a small line under it]; a value is text or [low, high, unit, decimals]
const val = (v) => (Array.isArray(v) ? live(...v) : `<b>${esc(v)}</b>`);
const card = (title, side, rows, { fx = "", note = "" } = {}) => ({
  html: `<div class="cz-head"><strong>${esc(title)}</strong><span>${esc(side)}</span></div>${rows.map(([l, v, s]) => `<div class="cz-line"><span>${esc(l)}</span>${val(v)}</div>${s ? `<small>${esc(s)}</small>` : ""}`).join("")}${fx ? `<div class="cz-fx">${esc(fx)}</div>` : ""}${note ? `<p>${esc(note)}</p>` : ""}${digHTML()}`,
});
const chart = (title, side, bars, note) => ({
  html: `<div class="cz-head"><strong>${esc(title)}</strong><span>${esc(side)}</span></div>${bars.map((b) => `<div class="cz-gauge"><span>${esc(b)}</span><i data-bar style="transform:scaleX(${R().toFixed(2)})"></i></div>`).join("")}<p>${esc(note)}</p>${digHTML()}`,
});

// ---- Stats: Attributes and Skills nobody knew they had
const attribute = (key, name, rating, dice, color) => ({
  into: ".character-attribute-grid", bare: true,
  html: `<article class="character-attribute" style="--attribute-accent:${color}"><header><h3>${key}</h3><div class="character-attribute-rating"><strong>${rating}</strong><span>${esc(name)}</span></div></header><div class="character-dice">${dice.map((d) => `<span class="cz-die">${d}</span>`).join("")}</div></article>`,
});
const skills = (key, color, list) => ({ bare: true, html: `<div class="skill-group" style="--attr:${color}"><span class="skill-group-attr" style="color:${color}">${key}</span><span class="skill-chips">${list.map(([n, v]) => `<span class="skill-chip">${esc(n)} <b>${v}</b></span>`).join("")}</span></div>` });

// ---- Network: tasks in its own list
const task = (text, karma, time) => ({
  into: ".nw-list", bare: true,
  html: `<article class="nw-task open"><div class="nw-head"><span class="nw-pin cz-pin">${pick(["◉", "⊙", "⊗", "☉"])}</span><p class="nw-teaser">${esc(text)}</p></div><div class="nw-row"><span class="nw-pill nw-karma">◆ ${karma} Karma</span><span class="nw-pill nw-timer">\u23f1 ${time}</span></div></article>`,
});

// ---- Equipment: places to carry things, and things
const slot = (where, item, sub) => ({ into: ".equip-slots", bare: true, html: `<div class="equip-slot on"><span class="equip-slot-name">${esc(where)}</span><span class="equip-slot-item"><b>${esc(item)}</b><small>${esc(sub)}</small></span></div>` });
const thing = (name, sub) => ({ into: ".equip-list", bare: true, html: `<div class="equip-item"><span class="cz-pic">${pick(["△", "◯", "◇", "⬡", "⌇", "∿"])}</span><b>${esc(name)}</b><small>${esc(sub)}</small></div>` });

const TABS = {
  attributes: () => [
    attribute("SPN", "Spoon", 7, ["d7"], "#7ff5d8"), attribute("TUE", "Tuesday", 2, ["d2", "d2"], "#ff9d5c"),
    skills("SPN", "#7ff5d8", [["Stirring", 4], ["Bending", 6], ["Balancing on Nose", 1], ["Soup Law", 3]]),
    card("What Strength is made of", "by weight", [["Arms", [40, 44, "%"]], ["Lunch", [21, 26, "%"]], ["Spite", [18, 24, "%"]], ["A very good chair, once", [6, 9, "%"], "You sat in it for eleven minutes. It never left."]], { fx: "STR = arms + (spite × lunch) − stairs" }),
    attribute("GRG", "Greg", 11, ["d11"], "#ff7ac8"), attribute("MST", "Moist", 5, ["d4", "d½"], "#48c8ff"),
    skills("GRG", "#ff7ac8", [["Being Greg", 9], ["Knowing Greg", 5], ["Not Mentioning Greg", 0]]),
    chart("Your dice, by mood", "measured asleep", ["The d4", "The d6", "The d8", "The d10", "The other d4"], "The d4 is pointy because nobody asked how its day was."),
    card("Where your Intellect goes at night", "GPS", [["Kitchen", [11, 14, "×"]], ["The roof", [2, 3, "×"]], ["A small lake", "1×", "It came back wet and said nothing."], ["Your old school", [4, 6, "×"], "It still can't find the classroom."]]),
    skills("TUE", "#ff9d5c", [["Standing", 8], ["Napkin Law", 2], ["Angry Whistling", 5], ["Door Sense", 3], ["Leaving a Party", 0], ["Remembering Why You Came In Here", 0]]),
    card("Attribute weather", "next 3 hours", [["STR", "sunny, windy at the elbows"], ["DEX", "slippery"], ["INT", "fog until lunch"], ["CHA", [40, 60, "% chance of charm"]], ["REA", "already happened"]]),
    attribute("YES", "Yes", "Yes", ["yes"], "#4ade80"), attribute("???", "Ask later", "−√2", ["dπ"], "#ffcf42"),
    card("Dodge, a history", "all of it", [["Things dodged", [2104, 2110, ""]], ["Of those, moving", [30, 34, ""]], ["Questions dodged", [890, 960, ""]], ["The one that hit", "1", "You know the one."]], { fx: "Dodge = −(being there)" }),
    chart("Perception, by direction", "live", ["Front", "Left", "Right", "Behind", "Behind behind"], "Something is very good at staying behind behind."),
    card("Your numbers' numbers", "each has its own sheet", [["The 1", "HP 3, afraid of the 0"], ["The 4", "reliable, a little smug"], ["The 7", [6.9, 7.1, "", 3], "Nobody has told it."], ["The 8", "just a tired ∞"]]),
  ],
  vitals: () => [
    { bare: false, html: `<div class="cz-head"><strong>Second HP</strong><span>for the inside one</span></div><div class="cz-marks">${"<i>●</i>".repeat(9)}<i>\u25d0</i></div><p>The half is not lost. It's thinking.</p>${digHTML()}` },
    card("Blood, itemized", "4 aisles", [["Red", [71, 74, "%"]], ["Redder", [20, 22, "%"]], ["Coffee", [5, 8, "%"]], ["Glitter", [0.1, 0.3, "%", 2], "From the party. It will never leave. It's you now."]], { fx: "blood in − blood out = a good day" }),
    chart("Pain, by flavor", "tongue not needed", ["Mint", "Copper", "Old battery", "Monday", "Somebody else's"], "New today: pistachio."),
    card("Bones, employee of the month", "206 applied", [["Left shin", "12 wins"], ["Jaw", "never on time"], ["The small one in the ear", [98, 99, "% productive"], "It has heard everything. It has asked for a transfer."], ["Skull", "management"]]),
    card("Heartbeats", "running total", [["Used", [1201334000, 1201334900, ""]], ["Skipped for drama", [14, 16, ""]], ["On loan to a hummingbird", [9000, 9999, "/min"]], ["The next one", "probably"]], { note: "Please do not think about it. It gets shy." }),
    card("Death saves, everyone else's", "nearby", [["The upstairs neighbor", "fine"], ["The plant", [1, 3, " attempts left"], "Water it."], ["The vending machine", "has died twice, came back hungry"], ["The moon", "rolling now"]]),
    chart("Organs, live", "seen from inside", ["Heart", "Lungs", "Liver", "Spleen", "The new one"], "The new one has been very polite so far."),
    card("Breathing, manual mode", "ON", [["In", "now"], ["Out", "in a moment"], ["In again", "you see the problem"], ["Tongue position", [1, 9, " mm off", 1], "It was comfortable until you read this."]]),
    card("Threshold, for feelings", "damage per mark", [["Compliment", [20, 24, ""]], ["“We need to talk”", [88, 99, ""]], ["Being waved at, waving back, it wasn't for you", "∞"]], { fx: "marks = ⌈embarrassment ÷ years since⌉, never 0" }),
    card("Move Speed, unabridged", "from here", [["To the door", [3.1, 3.4, " s", 2]], ["To the sea", [9.1, 9.6, " h", 2]], ["To 2 AM kitchen", [0.4, 0.6, " s", 2]], ["Away from this screen", "not yet"]]),
    card("Temperature", "of each part", [["Hands", "cold"], ["Heart", [36.9, 37.1, "°C", 1]], ["Head", "steam"], ["Shadow", [-4, -2, "°C", 1], "Wear a second shadow in winter."]]),
  ],
  actions: () => [
    card("Punch, but slower", "4 years total", [["Preparation", "meet someone"], ["Execution", "grow apart"], ["Recovery", [3, 9, " years"]], ["Reach", "emotional"]], { fx: "To-Hit = 1d8 + honesty" }),
    card("Blink", "Ability · always on", [["Times today", [9100, 9900, ""]], ["What you missed", [31, 34, " min"], "Somebody waved. Somebody else left."], ["Upgrade: Blink II", "one eye at a time"]], { note: "Close your eyes. Open them. You keep doing it for free." }),
    card("Be Furniture", "Ability · until noticed", [["Chair", [90, 94, "% convincing"]], ["Lamp", [61, 66, "% convincing"]], ["Two chairs", "requires a friend"]], { fx: "stealth = stillness × upholstery" }),
    chart("Abilities, opinion of you", "anonymous survey", ["Loyal", "Neutral", "Tired", "Writing a book"], "One of them has asked to be used less. It won't say which."),
    card("Say It Again But Louder", "Ability · 0.4 s", [["Chance it helps", [2, 4, "%"]], ["Times used at airports", [40, 44, ""]], ["Counter", "headphones"]]),
    card("Remember It at 3 AM", "Ability · passive", [["Range", [18, 22, " years back"]], ["Damage", "yes"], ["Can be blocked by", "nothing known"]], { note: "Triggers when you are comfortable." }),
    card("Unused movements", "still in the box", [["Backward somersault", "sealed"], ["A graceful exit", "sealed"], ["Third arm wave", "missing part"], ["The thing with the knee", [1, 2, " uses left"], "Do not do the thing with the knee."]]),
    card("Ability pool, seen from above", "depth", [["Shallow end", [1.1, 1.3, " m", 1]], ["Deep end", [400, 440, " m"]], ["Lifeguards", "0"], ["Shape under the water", [12, 15, " m long"], "It was a Milestone once."]]),
    chart("How your fists feel about it", "left and right", ["Left", "Right", "Left, about right", "Right, about left"], "They have not spoken since the jar."),
    card("Dramatic Pause", "Ability · …", [["Length", [1.8, 9.9, " s", 1]], ["Tension gained", [70, 90, "%"]], ["Coat required", "strongly advised"]], { fx: "drama = silence² + wind" }),
    card("Counter-Counter-Counterattack", "Ability · loops", [["They swing", "you knew"], ["You swing", "they knew you knew"], ["Nobody swings", [4, 7, " h"], "Lunch is served. Friendships form."]]),
  ],
  network: () => [
    task("Apologize to a door.", 12, "0:04:11"), task("Stand where the pigeon was.", 31, "yesterday"),
    card("People thinking about you", "right now", [["Fondly", [2, 3, ""]], ["By accident", [14, 19, ""]], ["In a dream, as a horse", "1", "You were a good horse."], ["As “what's-their-name”", [40, 47, ""]]]),
    task("Return the other glove.", 7, "9 years"), task("Do not turn aro", 88, "0:00:09"),
    chart("Your reputation, by room", "live", ["Kitchens", "Elevators", "Rooftops", "Group chats", "The ocean"], "Enormous with the ocean. Nobody knows why."),
    card("Degrees of separation", "from you to…", [["Anyone alive", [5, 6, ""]], ["The baker", "2"], ["The bread", "1"], ["Yourself", [3, 4, ""], "There was a detour through Greg."]], { fx: "you → Greg → a bus → you" }),
    task("Teach a vending machine your birthday.", 45, "it knows"), task("Leave a signal. No, a bigger one.", 19, "2:59:59"),
    card("Score of your score", "and its score", [["Score", [34, 36, "%"]], ["Score's score", [61, 66, "%"]], ["Score's score's score", [0.1, 0.9, "", 3]], ["Final score", "purple"]]),
    card("Messages almost sent to you", "drafts", [["“Hey”", [208, 214, ""]], ["“nvm”", [207, 213, ""]], ["“is that you by the”", "1", "Sent from 4 m away. Unsent."], ["Just a picture of soup", [3, 5, ""]]]),
    task("Count the birds. Report the extra one.", 60, "dusk"), task("Accept this task to decline it.", 0, "always"),
    chart("Signals near you", "including quiet ones", ["Phones", "Streetlights", "Teeth", "Under the floor", "From later"], "The one from later keeps saying “go back up.”"),
    card("Your face, elsewhere", "matches", [["Cameras today", [81, 96, ""]], ["Mistaken for you", [2, 3, ""]], ["In a painting, 1640", [97, 99, "% match"], "Same jacket."], ["In the clouds, Thursday", "partial"]]),
  ],
  equipment: () => [
    slot("Third hip", "A smaller holster", "holds a smaller holster"), slot("Behind left ear", "Pencil", "4/6 opinions loaded"),
    thing("Half a key", "opens half a door"), thing("The good scissors", "missing since 2079, in your hand"),
    card("Pocket report", "depth and contents", [["Left pocket", [11, 13, " cm", 1]], ["Right pocket", [11, 13, " cm", 1]], ["Right pocket, at night", [38, 44, " m", 1], "Do not reach. It reaches."], ["Lint", [2, 4, " citizens"], "They hold elections."]]),
    slot("Old pocket", "Today's keys", "you'll laugh about it"), slot("Inside other coat", "Other coat", "2 coats deep"),
    card("Your weapon's diary", "last entries", [["Monday", "“Holster again.”"], ["Tuesday", "“Loud day. Proud of me.”"], ["Wednesday", "“They cleaned me. They hummed.”"], ["Today", "“Who is reading this”"]]),
    thing("Receipt", "4.2 km long, for the receipt"), thing("Spare bones (assorted)", "fits most"), thing("Bag of bags", "contains itself"),
    chart("Item loyalty", "if you tripped", ["Pistol", "Ammo", "Boots", "Left boot", "Hat you don't have"], "The hat you don't have would have stayed."),
    card("Previous owners", "of everything here", [["The pistol", [3, 4, ""]], ["The boots", "1, still in them?"], ["The air in the holster", [9000, 9900, ""]], ["You", [2, 3, ""], "You were very well looked after."]]),
    card("True price", "all taxes included", [["Ammo, per regret", [19, 22, " Yomi"]], ["Silence", "sold out"], ["This screen", "1 afternoon"], ["Delivery drone's feelings", [0, 3, " Yomi"], "Tip it. It has a name. It's Doug."]], { fx: "price = want × how late it is" }),
    slot("Hip of your shadow", "Shadow pistol", "12/12 shadows loaded"), thing("A photo of this list", "one item longer"),
    card("What it all weighs", "scale is crying", [["Carried", [11.2, 11.9, " kg", 1]], ["Emotionally", [340, 390, " kg"]], ["On the moon", [1.8, 2.0, " kg", 1]], ["If you just put it down", "…"]]),
  ],
};
export const tabPieces = (tab) => (TABS[tab]?.() || []);
// A tab that never ends: any card from any tab, as if they had leaked, or one that has given up.
const TIRED = [["This space", "is also information"], ["End of the sheet", "(1 of 90,211)"], ["You scrolled", "it noticed"], ["More", "of the same, but behind you"], ["Below this", "somebody else's sheet"], ["Intermission", "please stay"], ["Bottom", "sold separately"], ["Are you still reading?", "so is it"]];
export function extraPiece() {
  if (R() < 0.3) { const [t, s] = pick(TIRED); return card(t, s, [["Pages left", [90000, 99999, ""]], ["Distance scrolled", [4, 90, " m", 1]]]); }
  return pick(tabPieces(pick(Object.keys(TABS))).filter((p) => !p.into && !p.bare));
}

export const TAB_CSS = `
.cz-sec:not(.cz-bare) { margin: 10px 0; padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--c) 55%, transparent); border-left: 3px solid var(--c); border-radius: 10px; background: color-mix(in srgb, var(--c) 7%, #090d12); font: 12px/1.45 ui-monospace, Consolas, monospace; color: #dfe9e3; animation: czGrow .45s ease-out both; }
.cz-sec.cz-bare { display: contents; } .cz-bare > * { animation: czGrow .45s ease-out both; }
.cz-sec .cz-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin-bottom: 6px; } .cz-sec .cz-head strong { font-size: 14px; color: var(--c); } .cz-sec .cz-head span { font-size: 10.5px; color: #9bb0a2; text-align: right; }
.cz-sec .cz-line { display: flex; justify-content: space-between; gap: 12px; padding: 2px 0; border-bottom: 1px dotted rgba(255, 255, 255, .12); } .cz-sec .cz-line b { color: var(--c); text-align: right; font-variant-numeric: tabular-nums; }
.cz-sec small { display: block; color: #9bb0a2; font-size: 11px; } .cz-sec p { margin: 6px 0 0; color: #c4d3ca; }
.cz-sec .cz-fx { margin-top: 6px; font: italic 700 13px/1.3 Georgia, serif; color: var(--c); }
.cz-sec .cz-gauge { display: grid; grid-template-columns: 112px 1fr; gap: 8px; align-items: center; padding: 2px 0; } .cz-gauge i { height: 8px; border-radius: 3px; background: var(--c); transform-origin: left; transition: transform .5s; }
.cz-sec .cz-marks { display: flex; gap: 7px; font-size: 20px; line-height: 1; } .cz-marks i { font-style: normal; color: var(--c); }
.cz-dig { margin-top: 7px; padding-left: 8px; border-left: 1px solid color-mix(in srgb, var(--c) 45%, transparent); } .cz-dig > summary { cursor: pointer; color: var(--c); font-weight: 700; list-style: none; padding: 3px 0; } .cz-dig > summary::-webkit-details-marker { display: none; }
.cz-die { display: grid; place-items: center; width: 44px; height: 50px; border: 1px solid color-mix(in srgb, var(--attribute-accent) 55%, transparent); border-radius: 6px; font: 700 14px ui-monospace, Consolas, monospace; color: #fff; }
.cz-pin { display: grid; place-items: center; font-size: 20px; } .cz-pic { display: grid; place-items: center; width: 44px; height: 44px; font-size: 26px; color: var(--c); }
@keyframes czGrow { from { opacity: 0; transform: translateY(8px) scale(.97); } }
`;
