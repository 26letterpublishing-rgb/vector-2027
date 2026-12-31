// Tells the server which kind of screen this player has open, for the stream overlay's phone icons (engine/phonescreen.js).
// One short word, only when it changes; the server passes it to stream overlays and to nobody else.
import { phoneScreen } from "../engine/phonescreen.js";

const ZONES = [["#diceRollShell, .vector-modal", "dice"], [".cm-app", "shop"], ["#cabinet, #scrim", "sheet"], ["#app", "app"]];
const zoneOf = (el) => ZONES.find(([sel]) => el?.closest?.(sel))?.[1] || "?";
export const zonesNow = () => [0.25, 0.5, 0.75].map((y) => zoneOf(document.elementFromPoint(innerWidth / 2, innerHeight * y)));

// about(): { fight, check, live } (live: connected to the room)
export function reportPhoneScreen({ code, playerId, about }) {
  const url = `/api/room/${code}/screen`, cabinet = document.getElementById("cabinet");
  let sent = "", seen = "", live = false, busy = false, waitUntil = 0;
  const read = (a) => phoneScreen({ hidden: document.hidden, zones: document.hidden ? [] : zonesNow(), tab: cabinet?.classList.contains("open") ? cabinet.dataset.tab : "", fight: a.fight, check: a.check });
  const send = async (screen) => {
    busy = true;
    try {
      const r = await fetch(url, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ player: playerId, screen }) });
      if (!r.ok) throw 0;
      sent = screen;
    } catch { waitUntil = Date.now() + 10000; } // an icon can wait: no hurry to try again
    busy = false;
  };
  const look = (now = false) => {
    const a = about();
    if (a.live && !live) { sent = ""; waitUntil = 0; } // (a restarted server has forgotten it)
    live = a.live;
    const screen = read(a), steady = now || screen === seen; // two looks in a row: nothing flickers past
    seen = screen;
    if (live && steady && !busy && screen !== sent && Date.now() >= waitUntil) send(screen);
  };
  setInterval(look, 700);
  document.addEventListener("visibilitychange", () => look(true));
}
