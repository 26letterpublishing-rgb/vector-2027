// A closer look at a ball on a Milestone card (Jason, 2026-12-26): tap it and it comes up close to the viewer, drag to turn it,
// tap beside it and it goes back. No words on screen about any of it. ui/ballflight.js draws the ball and calls `pose`.
import * as THREE from "../vendor/three.module.min.js";
import { ballAuras, ballOrder, ballRoom, paintedBall, turnsItself } from "./ballfx.js";

const IN = 0.5, OUT = 0.36, DEEP = 2000; // seconds to come and to go; how far in front of the cards it lies (screen pixels)
const smooth = (k) => k * k * (3 - 2 * k), STILL = new THREE.Quaternion();
export const closeSize = (w, h, room = 1) => Math.min(w * 0.84, h * 0.62, 620) / room;
// Drag by (dx, dy) screen pixels on a ball of radius r: the spot under the finger stays under it.
export function dragTurn(dx, dy, r) {
  const far = Math.hypot(dx, dy);
  return far < 1e-6 ? new THREE.Quaternion() : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dy / far, dx / far, 0), far / r);
}

export function ballCloseUp({ scene, camera, renderer, canvas, kind, color, skin = null, reduced = false, sound = {} }) {
  camera.near = -DEEP * 2; camera.updateProjectionMatrix();
  let b = null, k = 0, out = false, drag = null, touched = false, cover = null, auras = null, fine = null, last = 0;
  const sharp = renderer.getPixelRatio(), pace = { ms: 16, n: 0 };
  const speed = { x: 0, y: 0 }; // pixels a second, after letting go
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 }));
  shade.position.z = DEEP / 2; shade.renderOrder = 10; shade.visible = false; scene.add(shade);
  const skins = [];
  const onKey = (e) => { if (e.key !== "Escape" || out) return; e.preventDefault(); e.stopImmediatePropagation(); back(); };
  const back = () => { if (!b || out) return; out = true; drag = null; sound.land?.(b.i); };

  function open(ball) {
    if (b || !ball.down) return;
    pace.ms = 16; pace.n = 0;
    b = ball; k = 0; out = false; touched = false; speed.x = speed.y = 0; last = performance.now();
    // Seen this big it needs a rounder ball and a sharper picture. It keeps both when it goes back.
    if (!b.fine) {
      b.fine = true; b.mesh.geometry = fine ||= new THREE.SphereGeometry(0.5, 96, 64);
      const map = b.mesh.material.map && paintedBall(kind(b.id)) ? skin?.(b.id) : null;
      if (map) { map.anisotropy = renderer.capabilities.getMaxAnisotropy(); b.mesh.material.map = map; skins.push(map); }
    }
    b.mesh.renderOrder = ballOrder(kind(b.id)) + 20;
    auras ||= ballAuras(scene, { calm: reduced, max: 900, quads: true, order: 20 });
    cover = document.createElement("div");
    cover.style.cssText = "position:fixed;inset:0;z-index:7;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none";
    canvas.after(cover);
    const onBall = (e) => Math.hypot(e.clientX - b.mesh.position.x, e.clientY - (innerHeight - b.mesh.position.y)) <= b.r * ballRoom(kind(b.id)) * 1.04;
    cover.addEventListener("pointerdown", (e) => {
      if (out || drag || !e.isPrimary) return;
      const on = onBall(e);
      drag = { id: e.pointerId, on, x: e.clientX, y: e.clientY, at: performance.now() };
      if (on) { touched = true; speed.x = speed.y = 0; cover.style.cursor = "grabbing"; cover.setPointerCapture(e.pointerId); }
    });
    cover.addEventListener("pointermove", (e) => {
      if (!drag) { cover.style.cursor = onBall(e) ? "grab" : ""; return; }
      if (!drag.on || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now(), dt = Math.max(0.004, (now - drag.at) / 1000);
      b.turn.premultiply(dragTurn(dx, dy, b.r)).normalize();
      const mix = Math.min(1, dt * 18); speed.x += (dx / dt - speed.x) * mix; speed.y += (dy / dt - speed.y) * mix;
      Object.assign(drag, { x: e.clientX, y: e.clientY, at: now });
    });
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { on, at } = drag; drag = null; cover.style.cursor = "";
      if (!on) { if (e.type === "pointerup") back(); } else if (reduced || performance.now() - at > 90) speed.x = speed.y = 0; // held still, then let go
    };
    cover.addEventListener("pointerup", up); cover.addEventListener("pointercancel", up);
    cover.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); });
    cover.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });
    window.addEventListener("keydown", onKey, true);
    sound.land?.(b.i);
  }
  function shut() {
    cover?.remove(); cover = null; window.removeEventListener("keydown", onKey, true); shade.visible = false;
    if (renderer.getPixelRatio() !== sharp) renderer.setPixelRatio(sharp);
    if (b) { b.turn.identity(); b.held = 0; b.mesh.renderOrder = ballOrder(kind(b.id)); }
    b = null; drag = null;
  }
  return {
    open,
    is: (ball) => ball === b,
    // Where the ball is in this frame: `home` is its place on the card. Null once it's back.
    pose(home, now) {
      // Some balls are a lot to draw at this size: a phone that can't keep up gets fewer pixels, not a jerky ball.
      const ms = now - last, dt = Math.min(0.05, ms / 1000); last = now;
      if (ms < 400) { pace.ms += (ms - pace.ms) * 0.15; pace.n += 1; }
      if (pace.n > 14 && pace.ms > 30 && renderer.getPixelRatio() > 0.75) { renderer.setPixelRatio(Math.max(0.75, renderer.getPixelRatio() * 0.72)); pace.n = 0; pace.ms = 16; }
      k = reduced ? (out ? 0 : 1) : Math.max(0, Math.min(1, k + dt / (out ? -OUT : IN)));
      if (out && k <= 0) { shut(); return null; }
      const e = smooth(k), W = innerWidth, H = innerHeight, d = closeSize(W, H, ballRoom(kind(b.id)));
      if (!drag && (speed.x || speed.y) && !out) {
        b.turn.premultiply(dragTurn(speed.x * dt, speed.y * dt, b.r)).normalize();
        const slow = Math.exp(-dt * 1.7); speed.x *= slow; speed.y *= slow;
        if (Math.hypot(speed.x, speed.y) < 4) speed.x = speed.y = 0;
      }
      if (out) b.turn.slerp(STILL, Math.min(1, dt * 9 + (1 - e) * 0.3)); // it goes back the way it was
      b.held = touched && !out ? Math.min(1, b.held + dt * 5) : Math.max(0, b.held - dt * 5); // 1: it only turns when you turn it
      if (turnsItself(kind(b.id))) b.slip -= dt * b.held;
      shade.visible = true; shade.material.opacity = 0.82 * e; shade.scale.set(W, H, 1); shade.position.x = W / 2; shade.position.y = H / 2;
      return { x: home.x + (W / 2 - home.x) * e, y: home.y + (H / 2 - home.y) * e, d: home.d + (d - home.d) * e, z: DEEP };
    },
    glow(now) { auras?.update(b ? [{ kind: kind(b.id), own: color(b.id), at: b.mesh.position, r: b.r }] : [], camera, renderer, now); },
    stop() { shut(); auras?.dispose(); fine?.dispose(); for (const s of skins) s.dispose(); scene.remove(shade); shade.geometry.dispose(); shade.material.dispose(); },
  };
}
