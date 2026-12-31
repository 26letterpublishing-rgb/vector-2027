// The shared whiteboard (Jason's call notes, 2026-12-03): the GM sends a picture through the inbox;
// tapping it opens this board. Everyone looking at it sees the same picture and can draw on it freehand,
// live, in their own ATB color (the GM in white), with a thin edge so a line shows on any picture (ui/inkedge.js). One pen size, small but not tiny. Drawings fade after
// about 25 s unless the GM turns fading off; only the GM can clear them. Very basic pinch-zoom.
// Strokes go through the server (server.js /api/room/CODE/board), which keeps them while it runs, so
// reopening the board shows what hasn't faded yet. Styles: css/whiteboard.css.
import { escapeHtml } from "./history.js";
import { edgeColor, edgeWidth } from "./inkedge.js";

const FLUSH_MS = 50;         // how often new points go out while drawing
const FADE_OUT_MS = 5000;    // the last part of the 25 s: strokes fade out instead of vanishing
const PEN = 0.0045;          // pen width, as a share of the picture's width
const PEN_MIN_PX = 2.5;

let open = null; // one board at a time
let guestDraws = null; // hallucination #95 (ui/impostor.js): told when a player's picture is up
export const onBoardShown = (fn) => { guestDraws = fn; };

// code: room code. file: { id, name }. color: "#rrggbb". auth: { token } (GM) or { player }.
// sample: a picture of the app's own, with no room and no server (Explore Features' preview of #95).
export function openBoard({ code, file, color = "#ffffff", auth = {}, isGm = false, sample = "" }) {
  open?.close();
  const me = Math.random().toString(36).slice(2, 8); // my stroke ids start with this
  const layer = document.createElement("div");
  layer.className = "wb-layer";
  layer.innerHTML = `
    <div class="wb-bar">
      <b class="wb-title">${escapeHtml(file.name || "Picture")}</b>
      <span class="wb-status" data-wb-status>Connecting…</span>
      ${isGm ? `<button type="button" class="mini-btn" data-wb-fade aria-pressed="true">Fading: on</button><button type="button" class="mini-btn" data-wb-clear>Clear drawings</button>` : ""}
      <button type="button" class="mini-btn" data-wb-zoom hidden>Reset zoom</button>
      <button type="button" class="mini-btn go" data-wb-close aria-label="Close">✕ Close</button>
    </div>
    <div class="wb-view" data-wb-view>
      <div class="wb-stage" data-wb-stage>
        <img class="wb-img" alt="${escapeHtml(file.name || "Picture from the GM")}" draggable="false" src="${sample ? escapeHtml(sample) : `/api/room/${encodeURIComponent(code)}/file/${encodeURIComponent(file.id)}`}">
        <canvas class="wb-canvas"></canvas>
      </div>
      <p class="wb-gone" data-wb-gone hidden>This picture is no longer on the server.</p>
    </div>
    <div class="wb-hint">Draw with your finger or mouse${isGm ? "" : " (your color)"} · pinch to zoom</div>`;
  document.body.appendChild(layer);
  const $ = (sel) => layer.querySelector(sel);
  const img = $(".wb-img"), canvas = $(".wb-canvas"), stage = $("[data-wb-stage]"), view = $("[data-wb-view]");
  const ctx = canvas.getContext("2d");
  const status = (t) => { $("[data-wb-status]").textContent = t; };

  const strokes = new Map(); // sid -> { color, pts: [[x,y]], at }
  let fade = true, fadeMs = 25000, dirty = true, lastDraw = 0, raf = 0, closed = false;
  let extra = null, hidden = false, lastInput = -1e9; // #95: its dots, the board's lines hidden meanwhile, when the player last drew
  const ears = { drew: [], other: [], close: [] };

  // ---- drawing on screen ----
  function size() {
    if (!img.naturalWidth) return;
    const box = view.getBoundingClientRect();
    const ratio = img.naturalWidth / img.naturalHeight;
    let w = box.width, h = w / ratio;
    if (h > box.height) { h = box.height; w = h * ratio; }
    stage.style.width = `${w}px`;
    stage.style.height = `${h}px`;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    dirty = true;
  }
  function draw() {
    const now = Date.now();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const w = canvas.width, h = canvas.height;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const pen = Math.max(PEN * w, PEN_MIN_PX * Math.min(2, window.devicePixelRatio || 1)), edge = pen + 2 * edgeWidth(pen);
    for (const [sid, s] of strokes) {
      const age = now - s.at;
      if (fade && age > fadeMs && !s.keep) { strokes.delete(sid); continue; }
      if (hidden || !s.pts.length) continue;
      const alpha = fade && !s.keep ? Math.max(0, Math.min(1, (fadeMs - age) / FADE_OUT_MS)) : 1;
      ctx.beginPath();
      s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
      if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] * w + 0.01, s.pts[0][1] * h);
      ctx.globalAlpha = alpha * alpha; // the edge fades a little sooner, so it doesn't darken the line on top of it
      ctx.strokeStyle = edgeColor(s.color);
      ctx.lineWidth = edge;
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = pen;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    extra?.(ctx, w, h);
    lastDraw = now;
    dirty = false;
  }
  // Redraw when something changed, and ~10 times a second while strokes are fading.
  function loop() {
    if (closed) return;
    if (dirty || extra || (fade && strokes.size && Date.now() - lastDraw > 100)) draw();
    raf = requestAnimationFrame(loop);
  }

  // ---- the server ----
  const authQuery = auth.token ? `token=${encodeURIComponent(auth.token)}` : `player=${encodeURIComponent(auth.player)}`;
  const source = sample ? { close() {} } : new EventSource(`/api/room/${encodeURIComponent(code)}/board/${encodeURIComponent(file.id)}?${authQuery}`);
  if (sample) status("Live");
  source.onopen = () => status("Live");
  source.onerror = () => { if (!closed) status("Reconnecting…"); };
  source.onmessage = (event) => {
    const m = JSON.parse(event.data);
    if (m.type === "state") {
      fade = m.fade; fadeMs = m.fadeMs || fadeMs;
      for (const [sid, s] of strokes) if (!sid.startsWith(me)) strokes.delete(sid);
      for (const s of m.strokes) if (!s.sid.startsWith(me)) strokes.set(s.sid, { color: s.color, pts: s.pts, at: Date.now() - s.age });
      showFade();
    } else if (m.type === "seg") {
      if (m.sid.startsWith(me)) return; // my own, already drawn
      const s = strokes.get(m.sid) || { color: m.color, pts: [] };
      s.pts.push(...m.pts);
      s.at = Date.now();
      strokes.set(m.sid, s);
      ears.other.forEach((fn) => fn(s.color));
    } else if (m.type === "clear") strokes.clear();
    else if (m.type === "fade") { fade = m.on; if (fade) for (const s of strokes.values()) s.at = Date.now(); showFade(); }
    else if (m.type === "gone") { $("[data-wb-gone]").hidden = false; stage.hidden = true; source.close(); status(""); }
    dirty = true;
  };
  const postBoard = (body) => sample ? Promise.resolve() : fetch(`/api/room/${encodeURIComponent(code)}/board`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ board: file.id, ...auth, ...body }),
  }).catch(() => {});

  // ---- input: one finger draws, two pinch-zoom ----
  const zoom = { scale: 1, x: 0, y: 0 };
  const applyZoom = () => {
    stage.style.transform = `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})`;
    $("[data-wb-zoom]").hidden = zoom.scale === 1 && !zoom.x && !zoom.y;
  };
  const pointers = new Map();
  let pinch = null, stroke = null, sending = false, flushTimer = 0;
  const queue = []; // points waiting to go out: [{ sid, pts }], sent in order, one request at a time
  const toImage = (e) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  const schedule = () => { if (!flushTimer && !sending) flushTimer = setTimeout(flush, FLUSH_MS); };
  const queuePoint = (sid, p) => {
    const last = queue[queue.length - 1];
    if (last && last.sid === sid && last.pts.length < 150) last.pts.push(p); else queue.push({ sid, pts: [p] });
    schedule();
  };
  async function flush() {
    flushTimer = 0;
    if (sending || !queue.length) return;
    const chunk = queue.shift();
    sending = true;
    await postBoard({ op: "seg", sid: chunk.sid, color, pts: chunk.pts });
    sending = false;
    if (queue.length) schedule();
  }
  const endStroke = () => {
    const s = stroke && strokes.get(stroke.sid);
    if (stroke) lastInput = performance.now();
    stroke = null;
    if (s) ears.drew.forEach((fn) => fn(s));
  };
  view.addEventListener("pointerdown", (e) => {
    if (stage.hidden) return;
    view.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {
      endStroke();
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], start: { ...zoom } };
      return;
    }
    if (pointers.size > 2 || e.button > 0) return;
    const sid = `${me}${Date.now().toString(36)}`;
    const p = toImage(e);
    stroke = { sid };
    strokes.set(sid, { color, pts: [p], at: Date.now() });
    queuePoint(sid, p);
    dirty = true;
  });
  view.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      zoom.scale = Math.max(1, Math.min(5, pinch.start.scale * dist / pinch.dist));
      zoom.x = pinch.start.x + ((a[0] + b[0]) / 2 - pinch.mid[0]);
      zoom.y = pinch.start.y + ((a[1] + b[1]) / 2 - pinch.mid[1]);
      if (zoom.scale === 1) { zoom.x = 0; zoom.y = 0; }
      applyZoom();
      return;
    }
    if (!stroke) return;
    const s = strokes.get(stroke.sid);
    if (!s) return;
    const p = toImage(e);
    const last = s.pts[s.pts.length - 1];
    if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 0.002) return; // skip tiny moves: fewer points to send
    s.pts.push(p);
    s.at = Date.now();
    queuePoint(stroke.sid, p);
    dirty = true;
  });
  const lift = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!pointers.size) endStroke();
  };
  view.addEventListener("pointerup", lift);
  view.addEventListener("pointercancel", lift);
  // Mouse wheel zooms on a computer.
  view.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoom.scale = Math.max(1, Math.min(5, zoom.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    if (zoom.scale === 1) { zoom.x = 0; zoom.y = 0; }
    applyZoom();
  }, { passive: false });
  $("[data-wb-zoom]").addEventListener("click", () => { Object.assign(zoom, { scale: 1, x: 0, y: 0 }); applyZoom(); });

  // ---- GM buttons ----
  function showFade() {
    const b = $("[data-wb-fade]");
    if (!b) return;
    b.textContent = fade ? "Fading: on" : "Fading: off";
    b.setAttribute("aria-pressed", String(fade));
  }
  $("[data-wb-fade]")?.addEventListener("click", () => postBoard({ op: "fade", on: !fade }));
  $("[data-wb-clear]")?.addEventListener("click", () => { strokes.clear(); dirty = true; postBoard({ op: "clear" }); });

  // ---- open / close ----
  img.addEventListener("load", size);
  img.addEventListener("error", () => { $("[data-wb-gone]").hidden = false; stage.hidden = true; status(""); });
  const onResize = () => size();
  window.addEventListener("resize", onResize);
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  function close() {
    if (closed) return;
    closed = true;
    ears.close.forEach((fn) => fn());
    endStroke();
    source.close();
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("keydown", onKey);
    layer.remove();
    if (open?.close === close) open = null;
  }
  $("[data-wb-close]").addEventListener("click", close);
  raf = requestAnimationFrame(loop);
  // What hallucination #95 may do with a player's board. Its own lines start with this player's id, so the server's news leaves them alone.
  if (!isGm && guestDraws) img.addEventListener("load", () => {
    if (closed) return;
    let n = 0;
    guestDraws({
      ratio: img.naturalHeight / img.naturalWidth, color, sample: Boolean(sample),
      add: (c) => { const s = { color: c, pts: [], at: Date.now(), guest: true }; strokes.set(`${me}-guest${n += 1}`, s); return s; },
      strokes: () => [...strokes.values()], colors: () => new Set([...strokes.values()].map((s) => s.color)),
      wipe: () => { hidden = true; }, lastInput: () => (stroke ? 0 : performance.now() - lastInput), draws: (fn) => { extra = fn; dirty = true; },
      onDrew: (fn) => ears.drew.push(fn), onOther: (fn) => ears.other.push(fn), onClose: (fn) => ears.close.push(fn), closed: () => closed,
      // Its lines go; everyone's real ones are back.
      done: () => { hidden = false; extra = null; for (const [sid, s] of strokes) if (s.guest) strokes.delete(sid); dirty = true; },
    });
  }, { once: true });
  open = { close };
  return open;
}

// A file from the GM in an inbox: a picture opens the board; a PDF opens in the device's own viewer.
export const fileUrl = (code, file) => `/api/room/${encodeURIComponent(code)}/file/${encodeURIComponent(file.id)}`;
export function fileChipHTML(code, file, { gm = false } = {}) {
  const name = escapeHtml(file.name || (file.kind === "pdf" ? "Document" : "Picture"));
  const keep = gm ? `<small class="file-keep">${file.keep === "pin" ? "📌 pinned" : "auto-delete at End Session"}</small>` : file.keep === "pin" ? `<small class="file-keep">📌</small>` : "";
  return file.kind === "pdf"
    ? `<a class="file-chip" href="${fileUrl(code, file)}" target="_blank" rel="noopener">📄 ${name}</a>${keep}`
    : `<button type="button" class="file-chip" data-open-board="${escapeHtml(file.id)}" data-board-name="${name}">🖼 ${name}</button>${keep}`;
}
