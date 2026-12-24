// A fresh start (Jason, 2026-12-22): "let's do an update that removes all "old characters" from previous versions. I
// don't have any real ongoing games currently, and it would be nice to start fresh everywhere."
// Once per browser, before anything else on the page reads a save (a plain script in the <head>, not a module): every
// character and the progress of every room goes. What the GM wrote stays: story scripts (with their room and its
// setup), the NPC library. So do settings (sound, colors, stream) and files saved on the computer.
// To do it again one day: change FRESH.
(function (root) {
  const FRESH = "2026-12-22";
  const KEY = "vector.freshStart";
  // One per room, character or player: vector.NAME.CODE...
  const PER_ROOM = ["bdays", "blackmarket", "bmroom", "cart", "charMade", "checks", "clock", "clockSeen", "got", "outbox", "pool", "ghostChapter", "ghostClock", "guestLobby", "held",
    "heldSeen", "inbox", "lastBackup", "leak", "loads", "lore", "loreVideos", "messages", "milestones", "netroom", "newbieRoom", "nullSeen",
    "roster", "secretDc", "topDamage", "tomb", "graves", "tutorials", "weaponStock"];
  const SINGLE = ["vector.join", "vector.personalMilestones", "vector.cmPersonalized", "vector.tutorials"];
  const PER_TAB = ["vector.wizard", "vector.join", "vector.practice", "vector.encounter", "vector.encounterHost", "vector.fightSave", "vector.duelHost",
    "vector.newChar", "vector.newbieLink", "vector.startCards", "vector.tutorial", "vector.heldMessages", "vector.backstoryNote", "vector.gmTab"];
  const isOld = (key) => SINGLE.includes(key) || PER_ROOM.some((name) => key.startsWith(`vector.${name}.`));

  function clearRooms(local) {
    const keys = [];
    for (let i = 0; i < local.length; i += 1) keys.push(local.key(i));
    const scripts = new Set(keys.filter((k) => k.startsWith("vector.story.")).map((k) => k.slice(13)));
    for (const key of keys) {
      // A room with a script can still be reopened (its setup and its place as the last room stay); any other is gone.
      const empty = (key.startsWith("vector.setup.") && !scripts.has(key.slice(13)))
        || (key === "vector.lastHostedRoom" && ![...scripts].some((code) => (local.getItem(key) || "").includes(code)));
      if (isOld(key) || empty) local.removeItem(key);
    }
  }

  // The automatic backups (ui/snapshots.js) hold the same keys: their characters go too, their scripts stay.
  function clearBackups() {
    if (!root.indexedDB) return;
    const open = root.indexedDB.open("vector-snapshots", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("snaps", { keyPath: "id" });
    open.onsuccess = () => {
      const db = open.result, work = db.transaction("snaps", "readwrite");
      work.objectStore("snaps").openCursor().onsuccess = (event) => {
        const at = event.target.result;
        if (!at) return;
        const snap = at.value, data = Object.fromEntries(Object.entries(snap.data || {}).filter(([key]) => !isOld(key)));
        if (Object.keys(data).some((key) => key.startsWith("vector.story."))) at.update({ ...snap, data, party: 0, milestones: 0 });
        else at.delete();
        at.continue();
      };
      work.oncomplete = () => db.close();
    };
  }

  function freshStart(local, session) {
    let did = false;
    if (session.getItem(KEY) !== FRESH) { for (const key of PER_TAB) session.removeItem(key); session.setItem(KEY, FRESH); }
    if (local.getItem(KEY) !== FRESH) { clearRooms(local); local.setItem(KEY, FRESH); did = true; }
    return did;
  }
  root.vectorFreshStart = freshStart;
  if (!root.document) return; // the tests
  try { if (freshStart(root.localStorage, root.sessionStorage)) clearBackups(); } catch { /* storage blocked: nothing saved either */ }
})(globalThis);
