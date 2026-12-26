// Examine Balls (Explore Features › Animations; Jason, 2026-12-26): every Ability's ball in one long list, with what it needs
// (engine/ballneeds.js). Tap one to see it on a Milestone card. Nothing is ever given.
// One canvas lies inside the scrolling list (so the balls scroll with their names), a bit taller than the screen; it only moves
// when the list reaches its edge. Only the balls near the screen have a skin; the others give theirs back.
import * as THREE from "../vendor/three.module.min.js";
import { abilityInfo } from "../engine/abilities.js";
import { ballSections, firstBalls, mostText, needsLines } from "../engine/ballneeds.js";
import { SECRETS } from "../engine/secretballs.js";
import { RARE, ballAuras, ballMaterial, ballOrder, ballSize } from "./ballfx.js";
import { escapeHtml } from "./history.js";
import { openModal, previewMilestoneCard } from "./playerui.js";
import { codeWatcher } from "./secretexplore.js";
import { sound } from "./sound.js";
import { ballColor, ballSkin, dropSkin, kindOf } from "./vending.js";

const TALL = 1.7, PAINT_MS = 7; // the canvas: screens tall; time for new skins in one frame
const cellHTML = (id) => `<button type="button" class="bg-ball" data-bg-ball="${escapeHtml(id)}" style="--ab:${ballColor(id)}"><span class="bg-spot"></span><b>${escapeHtml(abilityInfo(id).name)}</b><i>${mostText(id)}</i><span class="bg-needs">${needsLines(id).map((l) => `<span>${escapeHtml(l)}</span>`).join("")}</span></button>`;
export function openBallGallery(character) {
  const sections = ballSections((id) => Boolean(RARE[kindOf(id)])), count = sections.reduce((n, [, ids]) => n + ids.length, 0);
  let paused = false;
  const { layer, close } = openModal(`<div class="bg-box" role="dialog" aria-label="Examine Balls">
    <header class="bg-head"><h2>Examine Balls <small data-bg-count>${count} balls</small></h2><button type="button" class="bg-x" data-bg-close aria-label="Close">✕</button>
      <nav class="bg-jump" aria-label="Sections">${sections.map(([t], i) => `<button type="button" class="chip-btn" data-bg-jump="${i}">${escapeHtml(t)}</button>`).join("")}</nav></header>
    <div class="bg-scroll" tabindex="0"><div class="bg-in">
      <p class="fine">Most common first, by the most balls each Ability can ever have. Tap one to see it on a Milestone card. Nothing is given.</p>
      ${sections.map(([title, ids, note], i) => `<section data-bg-sec="${i}"><h3>${escapeHtml(title)} <small>${ids.length}</small></h3>${note ? `<p class="fine">${escapeHtml(note)}</p>` : ""}
        <div class="bg-grid">${ids.map(cellHTML).join("")}</div></section>`).join("")}
      <canvas class="bg-canvas" aria-hidden="true"></canvas>
    </div></div></div>`, { onClose: () => stop() });
  layer.classList.add("bg-layer");
  const box = layer.querySelector(".bg-scroll"), inner = layer.querySelector(".bg-in"), canvas = layer.querySelector("canvas");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(0, 1, 1, 0, -500, 500);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x203040, 2.2));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-0.5, 0.9, 1); scene.add(key);
  const sphere = new THREE.SphereGeometry(0.5, 40, 28), auras = ballAuras(scene, { calm });
  const entry = (el, i) => ({ id: el.dataset.bgBall, el, spot: el.querySelector(".bg-spot"), i, mesh: null, at: new THREE.Vector3(), r: 0 });
  const list = [...layer.querySelectorAll("[data-bg-ball]")].map(entry);

  // Where every ball is, in the list's own pixels (y counts down, so the scene's is the minus of it).
  let W = 0, H = 0, all = 0, top = -1;
  const measure = () => {
    const o = inner.getBoundingClientRect();
    for (const b of list) { const r = b.spot.getBoundingClientRect(); b.at.set(r.left - o.left + r.width / 2, -(r.top - o.top + r.height / 2), 0); b.r = r.width / 2; }
    W = inner.clientWidth; all = inner.clientHeight; H = Math.min(all, Math.round(box.clientHeight * TALL)); top = -1;
    if (W && H) renderer.setSize(W, H);
  };
  const watch = new ResizeObserver(measure); watch.observe(inner); watch.observe(box);
  const place = () => {
    const s = box.scrollTop, v = box.clientHeight;
    if (top >= 0 && s >= top && s + v <= top + H) return;
    top = Math.max(0, Math.min(all - H, Math.round(s - (H - v) / 2)));
    canvas.style.top = `${top}px`;
    Object.assign(camera, { left: 0, right: W, top: -top, bottom: -(top + H) }); camera.updateProjectionMatrix();
  };
  const show = (b) => {
    const kind = kindOf(b.id);
    b.mesh = new THREE.Mesh(sphere, ballMaterial(kind, ballColor(b.id), ballSkin(b.id)));
    b.mesh.position.copy(b.at); b.mesh.rotation.set(0.25, b.i * 0.7, 0); b.mesh.renderOrder = ballOrder(kind);
    scene.add(b.mesh);
  };
  const drop = (b) => { scene.remove(b.mesh); b.mesh.material.dispose(); b.mesh = null; dropSkin(b.id); };
  let frame = 0, last = performance.now();
  const loop = (now) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (paused || document.hidden || !H) return;
    place();
    const from = performance.now(), near = [];
    for (const b of list) {
      const y = -b.at.y, on = y > top - b.r * 2 && y < top + H + b.r * 2;
      if (!on) { if (b.mesh) drop(b); continue; }
      if (!b.mesh) { if (performance.now() - from > PAINT_MS) continue; show(b); }
      const kind = kindOf(b.id);
      b.mesh.position.copy(b.at); b.mesh.scale.setScalar(b.r * 2 * ballSize(kind, calm));
      if (!calm) b.mesh.rotation.y += dt * 0.9;
      if (RARE[kind]) near.push({ kind, own: ballColor(b.id), at: b.at, r: b.r });
    }
    auras.update(near, camera, renderer, now);
    renderer.render(scene, camera);
  };
  frame = requestAnimationFrame(loop);
  function stop() {
    document.removeEventListener("keydown", onKey);
    cancelAnimationFrame(frame); watch.disconnect();
    for (const b of list) if (b.mesh) drop(b);
    auras.dispose(); sphere.dispose(); renderer.dispose(); renderer.forceContextLoss();
  }

  layer.querySelector("[data-bg-close]").addEventListener("click", close);
  layer.querySelectorAll("[data-bg-jump]").forEach((el) => el.addEventListener("click", () => { box.scrollTop = layer.querySelector(`[data-bg-sec="${el.dataset.bgJump}"]`).offsetTop; }));
  const bind = (b) => b.el.addEventListener("click", () => {
    if (paused) return;
    paused = true;
    const r = b.spot.getBoundingClientRect();
    previewMilestoneCard(character, b.id, { balls: firstBalls(b.id), needs: needsLines(b.id), from: { x: r.left + r.width / 2, y: r.top + r.height / 2, d: r.width }, onDone: () => { paused = false; } });
  });
  list.forEach(bind);

  // The secret balls (Jason, 2026-12-26): only after the Konami code, typed on a keyboard (a phone
  // can't: "it requires a pc. thats fine") while looking at the list. Gone again once it's closed*. Say nothing about it on screen.
  let shown = false;
  const reveal = () => {
    if (shown) return;
    shown = true;
    const sec = document.createElement("section");
    sec.innerHTML = `<h3>??? <small>${SECRETS.length}</small></h3><div class="bg-grid">${SECRETS.map(cellHTML).join("")}</div>`;
    [...layer.querySelectorAll("[data-bg-sec]")].pop().after(sec);
    for (const el of sec.querySelectorAll("[data-bg-ball]")) { const b = entry(el, list.length); list.push(b); bind(b); }
    layer.querySelector("[data-bg-count]").textContent = `${count + SECRETS.length} balls`;
    measure();
    box.scrollTo({ top: sec.offsetTop, behavior: "instant" });
    sound.unlockFanfare();
  };
  const typed = codeWatcher();
  const onKey = (e) => { if (!paused && !e.repeat && typed(e.key)) reveal(); };
  document.addEventListener("keydown", onKey);
}
