// A second tap on the same button right after the first is a slip, not a second order (2026-12-23): the GM's Give
// handed out XP twice, and Fence sold the next identical item too. doubleTap(key) is true for that second tap.
// (Windows made with openModal look after themselves.)
const last = new Map();
export function doubleTap(key, { ms = 600, now = performance.now() } = {}) {
  const before = last.get(key);
  if (before != null && now - before < ms) return true;
  last.set(key, now);
  return false;
}
