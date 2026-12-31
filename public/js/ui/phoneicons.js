// The stream overlay's phone icons, one for each engine/phonescreen.js screen (approved on "Stream Phone Icons Preview.html",
// 2026-12-30). Pixel pictures on a phone in the player's color (currentColor).
const COLORS = { g: "#4ade80", w: "#f2fff7", o: "#fb923c", b: "#7a4a1c", y: "#facc15", r: "#fb7185", c: "#38bdf8", d: "#2f6b46", k: "#07110b" };
const NONE = ".........";
const ART = {
  map: ["...ggggg...", "..ggggggg..", ".ggggggggg.", ".gggoooggg.", "gggoooooggg", "gggoooooggg", "gggoooooggg", ".gggoooggg.", ".ggggggggg.", "..ggggggg..", "...ggggg..."],
  sheet: ["...www...", "...www...", "...www...", NONE, ".wwwwwww.", NONE, "rrrrrr...", NONE, "ccccccccc", NONE, "gggg....."],
  gear: ["...ooo...", "..o...o..", ".bbbbbbb.", "bbbbbbbbb", "boooooobb", "bbbbbbbbb", "bbyyyyybb", "bbybbbybb", "bbyyyyybb", "bbbbbbbbb", ".bbbbbbb."],
  net: [NONE, NONE, "...ggg...", ".gg...gg.", "g..ggg..g", "g..gkg..g", "g..ggg..g", ".gg...gg.", "...ggg...", NONE, NONE],
  dice: ["....w....", "...www...", "..wwwww..", ".wwwkwww.", "wwwwwwwww", "wwwwwwwww", "wwkwwwkww", ".wwwwwww.", "..wwwww..", "...www...", "....w...."],
  phone: [NONE, NONE, NONE, NONE, "ww..ww..ww", "ww..ww..ww", NONE, NONE, NONE, NONE, NONE],
  skull: [NONE, "..wwwww..", ".wwwwwww.", "wwwwwwwww", "wkkwwwkkw", "wkkwwwkkw", "wwwwkwwww", ".wwwwwww.", "..wkwkw..", "..wkwkw..", NONE], // a dead character: the overlay decides, not the phone
  off: [NONE, NONE, "..ddddd..", ".....d...", "....d....", "...d.....", "..ddddd..", NONE, NONE, NONE, NONE],
};
export function phoneIcon(screen) {
  const art = ART[screen] || ART.phone;
  const dots = art.flatMap((row, y) => [...row].map((ch, x) => (COLORS[ch] ? `<rect x="${x + (13 - row.length) / 2}" y="${y + 4}" width="1.03" height="1.03" fill="${COLORS[ch]}"/>` : ""))).join("");
  return `<svg viewBox="0 0 13 21.5" shape-rendering="crispEdges" aria-hidden="true"><rect width="13" height="21.5" rx="2" fill="currentColor" shape-rendering="auto"/><rect x="1" y="2.5" width="11" height="15" fill="${screen === "off" ? "#020403" : "#0a1a11"}"/><rect x="4.5" y="1" width="4" height=".7" fill="#04100a"/><rect x="5.3" y="18.4" width="2.4" height="2" rx="1" fill="#04100a" shape-rendering="auto"/>${dots}</svg>`;
}
