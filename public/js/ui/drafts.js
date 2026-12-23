// What someone is typing survives a redraw (2026-12-23). The menu and GM pages rebuild themselves whenever anything in
// the room changes, which used to empty a half-typed message, check or Keyword.
// takeDrafts() before the redraw, putDrafts() after it, focusDraft() once the page is wired up.
// Two kinds of box:
//  - a form that only counts once its button is pressed (FORMS): kept until the button's handler calls clearDrafts().
//  - every other box saves itself as it's changed: kept only while it's being typed in and not saved yet.
// Either way a box the page now draws with another value (the GM's own change arrived) takes that value.
// A new form with its own Send button goes in FORMS, and its handler calls clearDrafts().
export const FORMS = "[data-p],[data-g],[data-m],[data-ib],[data-pass],[data-drop],[data-kw],[data-kw-sw],[data-fx],[data-ins='sw'],[data-ins='kw'],[data-nw-r-min],[data-nw-r-fail],[data-nw-r-more],[data-load-to]";
const BOXES = "input,select,textarea";
const SKIP = ["file", "radio", "range", "color", "button", "submit", "hidden"];

const isCheck = (el) => el.type === "checkbox";
const now = (el) => (isCheck(el) ? el.checked : el.value);
// The value the page drew it with.
export function drawnValue(el) {
  if (isCheck(el)) return el.defaultChecked;
  if (el.tagName !== "SELECT") return el.defaultValue;
  const options = [...el.options];
  return (options.filter((o) => o.defaultSelected).at(-1) || options[0])?.value ?? "";
}
export function boxKey(el) {
  const data = Object.entries(el.dataset).map(([k, v]) => `${k}=${v}`).sort().join("&");
  if (!data && !el.id) return null;
  return [el.tagName, el.id, data, el.closest("[data-drop-form]")?.dataset.dropForm || ""].join("|");
}
const boxesIn = (roots) => roots.flatMap((r) => [...r.querySelectorAll(BOXES)]).filter((el) => !SKIP.includes(el.type) && !el.readOnly);

export function takeDrafts(roots) {
  const active = document.activeElement, kept = new Map();
  let focus = null;
  for (const el of boxesIn(roots)) {
    const key = boxKey(el);
    if (!key) continue;
    if (el === active) {
      focus = { key, scroll: el.scrollTop, start: null, end: null };
      try { focus.start = el.selectionStart; focus.end = el.selectionEnd; } catch { /* not a text box */ }
    }
    const drawn = drawnValue(el), value = now(el);
    const typing = el === active && !el.vectorSaved && !isCheck(el) && el.tagName !== "SELECT";
    if (value !== drawn && (el.matches(FORMS) || typing)) kept.set(key, { drawn, value, form: el.matches(FORMS) });
    el.vectorGone = true;
  }
  return { kept, focus };
}

// Replace the page's boxes: the browser sends a "change" and a "blur" for the box being typed in as it's taken off the page,
// which saved half a number and started a second redraw inside the first.
let swapping = false;
if (typeof addEventListener === "function") for (const type of ["change", "blur", "focusout"]) addEventListener(type, (e) => { if (swapping) e.stopImmediatePropagation(); }, true);
export function swap(redraw) {
  swapping = true;
  try { redraw(); } finally { swapping = false; }
}

export function putDrafts(roots, { kept }) {
  for (const el of boxesIn(roots)) {
    el.addEventListener("change", () => { el.vectorSaved = true; });
    el.addEventListener("input", () => { el.vectorSaved = false; });
    const was = kept.get(boxKey(el));
    if (!was || drawnValue(el) !== was.drawn) continue;
    if (isCheck(el)) { el.checked = was.value; continue; }
    el.value = was.value;
    if (el.tagName === "SELECT") { if (el.value !== was.value) el.value = was.drawn; continue; } // that choice is gone
    // A box that saves on leaving it: the browser doesn't count the text put back here as a change, so say it.
    if (!el.matches(FORMS)) el.addEventListener("blur", () => { if (!el.vectorSaved && !el.vectorGone && el.isConnected) el.dispatchEvent(new Event("change", { bubbles: true })); });
  }
}

export function focusDraft(roots, { focus }) {
  const el = focus && boxesIn(roots).find((x) => boxKey(x) === focus.key);
  if (!el || document.activeElement === el) return;
  el.focus({ preventScroll: true });
  if (focus.start != null) try { el.setSelectionRange(focus.start, focus.end); } catch { /* not a text box */ }
  el.scrollTop = focus.scroll;
}

// A form was sent (or closed): back to how it was drawn, so the next redraw doesn't fill it in again.
export function clearDrafts(selector, root = document) {
  for (const el of root.querySelectorAll(selector)) {
    if (!el.matches(BOXES) || el.type === "radio" || el.type === "file") continue;
    if (isCheck(el)) el.checked = el.defaultChecked; else el.value = drawnValue(el);
  }
}
