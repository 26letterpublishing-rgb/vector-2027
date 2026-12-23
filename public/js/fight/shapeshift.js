// Race starting Abilities on the sheet (Jason, 2026-12-07), and Draco Prime's Shapeshift: "Players can shapeshift to
// look like other characters. allow them to change their character icons at any time."
// - Abilities tab: a Race card with the Race's starting Ability (engine/creation.js RACE_ABILITY).
// - Draco Prime: "Change your look" opens every icon in the game (and "Your own look"). Between fights the GM's
//   computer changes the party roster (LobbyHost.shapeshift); mid-fight it is the fight's Shapeshift (no time used;
//   engine/fightabilities.js), and the GM's computer writes it to the roster too, so the look stays after the fight*.
import { RACE_ABILITY, SHAPESHIFT_RACE, ownSprite, shapeshift } from "../engine/creation.js";
import { SPRITES } from "../ui/sprites.js";
import { escapeHtml } from "../ui/history.js";
import { openModal, showNotice } from "../ui/playerui.js";
import { ENCOUNTER, app, combat, guest, host, lobbyClient, playerViewOf, readRoster, writeRoster } from "../main.js";
import { rosterFor } from "./partysync.js";
import { fightingUnit } from "./equipment.js";
import { renderSheet, sheetUnit } from "./sheet.js";

// Can the viewer change this character's look? Their own (a phone), or anyone in Explore Features / the GM.
function canChange(c) {
  if (c?.race !== SHAPESHIFT_RACE) return false;
  if (guest) return Boolean(lobbyClient?.character && c.id === lobbyClient.character.id);
  return true;
}

export function raceAbilityHTML(c) {
  const a = c?.team === "pc" && RACE_ABILITY[c.race];
  if (!a) return "";
  const button = canChange(c) ? `<button type="button" class="chip-btn" data-shapeshift style="margin-top:8px">Change your look</button>` : "";
  return `<div class="vital race-ability"><div class="vital-head"><strong>${escapeHtml(a.name)}</strong><span>${escapeHtml(c.race)}</span></div>
    <small class="calc">${escapeHtml(a.text)}</small>${button}</div>`;
}

const thumb = (s) => `<span class="sprite-thumb"><img src="assets/sprites/${s}-256x64.png" alt=""></span>`;

export function openShapeshift() {
  const c = sheetUnit()?.character;
  if (!c || !canChange(c)) return;
  const own = ownSprite(c);
  const { layer, close } = openModal(`
    <div class="confirm-card shapeshift-card pop-in" style="--attr:#a3e635" role="dialog" aria-label="Shapeshift">
      <div class="kicker">shapeshift</div>
      <h2>Who do you look like?</h2>
      <div class="shift-grid">
        <button type="button" class="shift-pick own${c.sprite === own ? " on" : ""}" data-shift="${own}" aria-label="Your own look">${thumb(own)}<small>You</small></button>
        ${SPRITES.filter((s) => s !== own).map((s) => `<button type="button" class="shift-pick${c.sprite === s ? " on" : ""}" data-shift="${s}" aria-label="${escapeHtml(s.replaceAll("-", " "))}">${thumb(s)}</button>`).join("")}
      </div>
      <div class="confirm-actions"><button class="menu-btn" data-answer="no" type="button">Close</button></div>
    </div>`);
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  layer.querySelector('[data-answer="no"]').addEventListener("click", close);
  layer.querySelectorAll("[data-shift]").forEach((b) => b.addEventListener("click", () => {
    close();
    changeLook(c, b.dataset.shift);
  }));
}

function changeLook(c, sprite) {
  if (sprite === c.sprite) return;
  const fighter = fightingUnit();
  if (fighter && fighter.character.id === c.id) {
    const result = combat.useFightAbility(fighter.id, "race:shapeshift", { sprite });
    if (result?.ok === false) showNotice("Shapeshift", result.error, "#ff3fa4");
    app.sig = "";
    return;
  }
  if (guest) { lobbyClient.bmTell({ type: "shapeshift", sprite }); return; }
  // Explore Features: the fighter on screen (and its fight copy, if there is one).
  shapeshift(c, sprite);
  const u = combat.state.units.find((x) => x.character === c || x.character.id === c.id);
  if (u && u.character !== c) shapeshift(u.character, sprite);
  app.sig = "";
  renderSheet();
}

// The GM's computer, in an encounter: a Shapeshift mid-fight goes into the party roster as well.
export function shapeshiftEvent(event) {
  if (event?.type !== "shapeshift") return;
  app.sig = "";
  if (guest || !ENCOUNTER || !host) return;
  const pid = (ENCOUNTER.seats || {})[event.unitId];
  const roster = pid ? readRoster() : null;
  const rc = roster && rosterFor(roster, event.unitId);
  const unit = combat.unit(event.unitId);
  if (!rc || !unit) return;
  rc.sprite = unit.character.sprite;
  if (unit.character.trueSprite) rc.trueSprite = unit.character.trueSprite; else delete rc.trueSprite;
  writeRoster(roster);
  host.toPlayers({ type: "shop-update", character: playerViewOf(rc) }, pid);
}
