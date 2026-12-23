// Using items in a fight (Jason, 2026-12-06): the Use Item action's window,
// and what the GM's fight page does when someone uses one.
// - The window: pick the item and who it's for (yourself or an ally on your
//   hex, standing or down, or only someone down on your hex); the timing shows like any action.
// - The GM: the small card slides in (smaller in fights); roleplay items and
//   counterfeits stay until OK is clicked*, so the fight isn't blocked.
// - The party roster on this computer is kept up to date at once (used up,
//   charges, Lazarus, Attribute changes), so a Cart Mart update can't bring a
//   used item back.
import { useRule, useKey, freeDoses } from "../engine/itemuse.js";
import { bmArtURL } from "../ui/blackmarket.js";
import { ITEM_PICTURES } from "../ui/itempictures.js";
import { escapeHtml } from "../ui/history.js";
import { openPrompt } from "../ui/rollprompt.js";
import { sound } from "../ui/sound.js";
import { ENCOUNTER, app, combat, readRoster, writeRoster } from "../main.js";
import { rosterFor } from "./partysync.js";

const iconOf = (item) => (item?.blackMarket ? `<img src="${bmArtURL(item.name, 3)}" alt="">` : ITEM_PICTURES.has(item?.catalogId) ? `<img src="assets/items/${item.catalogId}.png" alt="">` : `<span><img class="generic-item-art" src="assets/cartmart/generic-item.png" alt=""></span>`);

export function openUseItemPrompt(unitId) {
  const unit = combat.unit(unitId);
  const option = combat.availableActions(unitId).find((a) => a.id === "use-item");
  if (!option?.enabled) return;
  const c = unit.character;
  const items = option.items.filter((i) => i.enabled);
  const nameOf = (id) => (id === unitId ? "Yourself" : `${combat.unit(id)?.character.name || "?"}${combat.unit(id)?.defeated ? " (down)" : ""}`);
  const label = (i) => `${i.name}${i.charges != null ? ` (${i.charges} charge${i.charges === 1 ? "" : "s"})` : ""}`;
  const timingOf = (i) => combat.previewTiming(unitId, "use-item", null, { index: i.index });
  const timeText = (t) => `${t.preparation.seconds.toFixed(1)} / ${t.execution.seconds.toFixed(1)} / ${t.recovery.seconds.toFixed(1)} s`;
  const whoHTML = (i) => (i.target
    ? `<label class="vector-roll-option">${i.target === "downed" ? "Who's down" : "Who is it for"}<select data-use-who>${i.targets.map((id) => `<option value="${escapeHtml(id)}">${escapeHtml(nameOf(id))}</option>`).join("")}</select></label>`
    : "");
  const textOf = (i) => (combat.state.practice ? "Practice: you go through the motions. Nothing is used and nothing heals." : useRule(c.items[i.index])?.kind === "roleplay" ? "The GM handles what happens." : "");
  // The next dose of this Stim would cost a Rating (Jason, 2026-12-06: warn in the fight window only).
  const warnOf = (i) => {
    const item = c.items[i.index];
    const rule = useRule(item);
    const taken = (rule?.sessionDoses ? c.stimDoses?.[useKey(item)] : unit.doses?.[useKey(item)]) || 0;
    if (!rule?.stim || taken < freeDoses(rule) || combat.state.practice) return "";
    const times = taken === 1 ? "" : taken === 2 ? " twice" : ` ${taken} times`;
    return `⚠ You've already taken ${i.name}${times} this ${rule.sessionDoses ? "session" : "fight"}. Another dose lowers one random Attribute Rating by 1, for good.`;
  };
  openPrompt({
    kind: "attack",
    key: `attack:${unitId}`, // the decision windows key (syncPrompts keeps it open)
    kicker: "Use Item",
    title: `${c.name} uses an item`,
    extraHTML: `<label class="vector-roll-option">Item<select data-use-item-pick>${items.map((i) => `<option value="${i.index}">${escapeHtml(label(i))}</option>`).join("")}${option.items.filter((i) => i.blocked).map((i) => `<option disabled>${escapeHtml(i.name)} (still waiting: one at a time)</option>`).join("")}</select></label>
      <div data-use-who-box>${whoHTML(items[0])}</div>
      <div class="vector-roll-summary"><div class="line"><span>Prep / Exec / Recovery</span><b data-use-time>${timeText(timingOf(items[0]))}</b></div><div class="note" data-use-note>${escapeHtml(textOf(items[0]))}</div><div class="use-dose-warn" data-use-warn ${warnOf(items[0]) ? "" : "hidden"}>${escapeHtml(warnOf(items[0]))}</div></div>`,
    confirmLabel: "Use it",
    cancelLabel: "Cancel",
    onMount: (node) => {
      const pick = node.querySelector("[data-use-item-pick]");
      pick.addEventListener("change", () => {
        const i = items.find((x) => x.index === Number(pick.value));
        node.querySelector("[data-use-who-box]").innerHTML = whoHTML(i);
        node.querySelector("[data-use-time]").textContent = timeText(timingOf(i));
        node.querySelector("[data-use-note]").textContent = textOf(i);
        const warn = node.querySelector("[data-use-warn]");
        warn.textContent = warnOf(i);
        warn.hidden = !warn.textContent;
      });
    },
    readExtra: (node) => ({ index: Number(node.querySelector("[data-use-item-pick]").value), targetId: node.querySelector("[data-use-who]")?.value || null }),
    onConfirm: ({ extra }) => {
      const i = items.find((x) => x.index === extra.index);
      const result = combat.choose(unitId, { id: "use-item", index: i.index, name: i.name, targetId: extra.targetId });
      app.sel = null;
      app.sig = "";
      if (result?.ok === false) combat.log(result.error, { kind: "warn" });
    },
    onCancel: () => { app.sel = null; app.sig = ""; },
  });
}

// GM side: the small card (fights: a smaller one). Roleplay items and
// counterfeits stay until OK.
export function fightUseCard({ name, item, text, kind }) {
  let box = document.querySelector(".use-cards");
  if (!box) { box = document.createElement("div"); box.className = "use-cards fight"; document.body.append(box); }
  const card = document.createElement("div");
  const stays = kind !== "auto";
  card.className = `use-card${kind === "counterfeit" ? " fake" : ""}`;
  card.setAttribute("role", "status");
  card.innerHTML = `<span class="use-icon">${iconOf(item)}</span><div><b>${escapeHtml(name)} used ${escapeHtml(item?.name || "an item")}</b><small>${escapeHtml(kind === "counterfeit" ? "It was counterfeit: nothing happened." : text)}</small>${stays ? `<button type="button" class="use-ok">OK</button>` : ""}</div>`;
  box.append(card);
  sound.uiTone?.(stays ? 660 : 1500, 0.05, 0.03, "sine", stays ? 880 : 1800);
  const go = () => { card.classList.add("out"); setTimeout(() => card.remove(), 360); };
  if (stays) card.querySelector(".use-ok").addEventListener("click", go);
  else setTimeout(go, 4000);
}

// GM side, in an encounter: the roster catches up with a use at once.
// Returns the player id of the user (or null).
export function fightUseToRoster(event) {
  if (!ENCOUNTER) return null;
  const seats = ENCOUNTER.seats || {};
  const pid = seats[event.unitId];
  if (!pid) return null;
  const roster = readRoster();
  const rc = rosterFor(roster, event.unitId);
  if (!rc) return pid;
  const c = combat.unit(event.unitId)?.character;
  if (event.type === "item-used") {
    const use = event.use || {};
    const items = rc.items || [];
    const i = items.findIndex((x) => useKey(x) === use.key && x.name === event.name);
    if (i >= 0) {
      if (use.charge) items[i].charges = Math.max(0, (items[i].charges || 0) - 1);
      else if (use.single) { if ((items[i].amount || 1) > 1) items[i].amount -= 1; else items.splice(i, 1); }
    }
    // Lazarus taken in the fight (and still waiting), and the session's dose count.
    if (c?.lazarus) rc.lazarus = true;
    if (c?.stimDoses) rc.stimDoses = { ...c.stimDoses };
    // Permanent changes: an Attribute lost to a second dose.
    if (event.cost && c?.attributes?.[event.cost] && rc.attributes?.[event.cost]) rc.attributes[event.cost] = { ...rc.attributes[event.cost], dice: [...c.attributes[event.cost].dice] };
  }
  if (event.type === "lazarus" && event.name === "Lazarus") delete rc.lazarus;
  writeRoster(roster);
  return pid;
}
