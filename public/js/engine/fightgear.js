// Gear that changed hands or was used up in a fight (2026-12-23): a thrown grenade, a looted, disarmed or grabbed weapon,
// an item used. Each one is written down (combat.gearLog, in order) and sent out as a "gear" event, so
//   - the party roster records it at once (main.js; items used go through fight/useitem.js), and
//   - Reset Combat can put every bit of it back, on the fighters and in the roster.
// Entries: { kind: "grenade", unitId, grenade, item }, { kind: "move", uid, from, to, slot, item }, { kind: "use", unitId, use, cost }, { kind: "lazarus", unitId }.
import { undoUse } from "./itemuse.js";

const copy = (x) => JSON.parse(JSON.stringify(x));

export function noteGear(combat, entry) {
  if (combat.state?.practice) return; // nothing is spent in practice
  (combat.gearLog ||= []).push(entry);
  combat.emit({ type: "gear", entry });
}
// A weapon leaves one fighter for another: the entry to note (call it before the item moves).
export function moveEntry(from, to, item) {
  const slot = Object.keys(from.character.worn || {}).find((s) => from.character.worn[s] === item.uid) || null;
  const clean = copy(item);
  delete clean.thrown;
  return { kind: "move", uid: item.uid, from: from.id, to: to.id, slot, item: clean };
}

function dropUid(c, uid) {
  if (!c) return;
  c.items = (c.items || []).filter((i) => i.uid !== uid);
  for (const s of Object.keys(c.worn || {})) if (c.worn[s] === uid) delete c.worn[s];
}
const addItem = (c, item) => { if (c && !(c.items || []).some((i) => i.uid === item.uid)) (c.items ||= []).push(copy(item)); };

// The same change on another copy of the characters (the party roster). charOf(unitId) = that character, or null.
export function applyGear(charOf, entry) {
  if (entry.kind === "grenade") {
    const c = charOf(entry.unitId);
    const stack = (c?.items || []).find((i) => i.grenade === entry.grenade && !i.uid && i.amount > 0);
    if (!stack) return false;
    stack.amount -= 1;
    if (stack.amount <= 0) c.items = c.items.filter((i) => i !== stack);
    return true;
  }
  if (entry.kind === "move") {
    const from = charOf(entry.from), to = charOf(entry.to);
    dropUid(from, entry.uid);
    addItem(to, entry.item);
    return Boolean(from || to);
  }
  return false;
}

// Everything in the log undone, last first. vitals: false leaves HP, Exertion and the like alone (the roster keeps its own).
export function undoGear(charOf, log, { vitals = true } = {}) {
  for (const entry of [...(log || [])].reverse()) {
    if (entry.kind === "grenade") {
      const c = charOf(entry.unitId);
      if (!c) continue;
      const stack = (c.items || []).find((i) => i.grenade === entry.grenade && !i.uid);
      if (stack) stack.amount = (stack.amount || 0) + 1; else (c.items ||= []).push({ ...copy(entry.item), amount: 1 });
    } else if (entry.kind === "move") {
      const from = charOf(entry.from), to = charOf(entry.to);
      const now = (to?.items || []).find((i) => i.uid === entry.uid);
      dropUid(to, entry.uid);
      if (!from) continue;
      addItem(from, now || entry.item);
      if (entry.slot && !from.worn?.[entry.slot]) (from.worn ||= {})[entry.slot] = entry.uid;
    } else if (entry.kind === "lazarus") {
      const c = charOf(entry.unitId);
      if (c) c.lazarus = true;
    } else if (entry.kind === "use") {
      const c = charOf(entry.unitId);
      if (!c) continue;
      const before = copy(entry.use.before || {});
      undoUse({ [entry.use.playerId]: c, ...(vitals ? Object.fromEntries(Object.keys(before).map((id) => [id, charOf(id)]).filter(([, x]) => x)) : {}) }, { ...entry.use, before: vitals ? before : {}, after: null, undone: false });
      if (vitals) continue;
      const was = before[entry.use.playerId] || {};
      if (entry.cost && was.attributes?.[entry.cost] && c.attributes?.[entry.cost]) c.attributes[entry.cost].dice = [...was.attributes[entry.cost].dice];
      if (was.stimDoses) c.stimDoses = was.stimDoses; else delete c.stimDoses;
      if (was.lazarus) c.lazarus = true; else delete c.lazarus;
    }
  }
}
