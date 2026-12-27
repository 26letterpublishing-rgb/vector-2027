// landed: the machine was skipped, so the balls are on their cards at once.
// The drawn balls leave the machine, fly around the screen and land in the corner of their own Ability card, where
// they keep spinning (Jason, 2026-12-22). One see-through canvas over the page; positions are screen pixels.
import * as THREE from "../vendor/three.module.min.js";
import { ballCloseUp } from "./ballclose.js";
import { ballAuras, ballMaterial, ballOrder, ballSize, ballTime } from "./ballfx.js";

const FLY = 0.95, LAND = 0.72, GAP = 0.18; // seconds
// skin(id): the ball's texture; bigSkin(id): a sharper one, for a closer look (ui/ballclose.js); kind(id): which design (the rare ones: ui/ballfx.js).
export function ballFlight({ balls, skin, bigSkin = null, kind = (id) => id, color, sound = {}, reduced = false, landed = false }) {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9500;pointer-events:none;margin:0";
  document.body.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -500, 500);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x203040, 2.2));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-0.5, 0.9, 1); scene.add(key);
  const sphere = new THREE.SphereGeometry(0.5, 32, 22), dot = new THREE.SphereGeometry(0.5, 10, 8);
  let W = 0, H = 0;
  const size = () => {
    if (innerWidth === W && innerHeight === H) return;
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
    Object.assign(camera, { left: 0, right: W, top: H, bottom: 0 }); camera.updateProjectionMatrix();
  };
  size();
  const list = balls.map((b, i) => {
    const clock = { value: ballTime() }, turned = { value: new THREE.Matrix3() };
    const mesh = new THREE.Mesh(sphere, ballMaterial(kind(b.id), color(b.id), skin(b.id), { clock, turn: turned }));
    mesh.renderOrder = ballOrder(kind(b.id));
    scene.add(mesh);
    const trail = Array.from({ length: 14 }, (_, k) => {
      const m = new THREE.Mesh(dot, new THREE.MeshBasicMaterial({ color: color(b.id), transparent: true, opacity: 0.5 * (1 - k / 14), depthWrite: false }));
      m.visible = false; scene.add(m); return m;
    });
    return { ...b, i, mesh, trail, past: [], el: null, landAt: 0, from: null, down: false, d: b.d || 40, clock, turned, slip: 0, spin: 0, held: 0, turn: new THREE.Quaternion() };
  });
  const auras = ballAuras(scene, { calm: reduced, max: 900 });
  const close = ballCloseUp({ scene, camera, renderer, canvas, kind, color, skin: bigSkin, reduced, sound });
  const born = performance.now(), tilt = new THREE.Euler(), base = new THREE.Quaternion(), spun = new THREE.Matrix4();
  let frame = 0, stopped = false;
  const ease = (k) => 1 - (1 - k) ** 3;
  // Big loops round the screen, each ball a third of a turn behind the last.
  const roam = (b, t) => {
    const a = b.i * 2.1 + t * 4.8, k = ease(Math.min(1, t / 0.6));
    const x = W / 2 + Math.cos(a) * W * 0.38, y = H * 0.46 + Math.sin(a * 1.35 + b.i) * H * 0.34;
    return { x: b.x + (x - b.x) * k, y: b.y + (y - b.y) * k, d: b.d + (62 + 14 * Math.sin(a) - b.d) * k };
  };
  const spot = (b) => { const r = b.el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, d: r.width }; };
  const loop = (now) => {
    if (!canvas.isConnected) return stop();
    size();
    const t = (now - born) / 1000;
    for (const b of list) {
      let p;
      if (b.el && !b.el.isConnected) { b.mesh.visible = false; continue; }
      if (b.down) p = spot(b);
      else {
        p = reduced ? { x: b.x, y: b.y, d: b.d } : roam(b, t);
        if (b.el && t >= b.landAt) {
          b.from ||= p;
          const k = Math.min(1, (t - b.landAt) / LAND), e = k * k * (3 - 2 * k), to = spot(b);
          p = { x: p.x + (to.x - p.x) * e, y: p.y + (to.y - p.y) * e - Math.sin(k * Math.PI) * 60, d: p.d + (to.d - p.d) * e };
          if (k >= 1) { b.down = b.justDown = true; b.el.closest(".ability-ball")?.classList.add("in"); sound.land?.(b.i); }
        }
      }
      if (close.is(b)) p = close.pose(p, now) || p;
      b.mesh.position.set(p.x, H - p.y, p.z || 0);
      const bounce = b.down ? 1 + 0.25 * Math.max(0, 1 - (b.pop = (b.pop || 0) + 0.06)) : 1;
      b.mesh.scale.setScalar(p.d * bounce * ballSize(kind(b.id), reduced)); b.r = p.d / 2;
      if (b.justDown) { b.justDown = false; auras.burst(kind(b.id), color(b.id), b.mesh.position, p.d / 2); }
      b.spin += b.down ? 0.016 * (1 - b.held) : 0.16;
      b.mesh.quaternion.copy(b.turn).multiply(base.setFromEuler(tilt.set(0.25, b.spin, 0)));
      b.turned.value.setFromMatrix4(spun.makeRotationFromQuaternion(b.turn)); b.clock.value = ballTime() + b.slip;
      b.past.unshift({ ...p }); b.past.length = Math.min(b.past.length, 30);
      b.trail.forEach((m, k) => { const q = b.past[(k + 1) * 2]; m.visible = !b.down && !reduced && Boolean(q); if (q) { m.position.set(q.x, H - q.y, -60 - k); m.scale.setScalar(q.d * 0.7 * (1 - k / 15)); } });
      const banned = b.el?.closest(".banned"); b.mesh.material.color.set(banned ? 0x555555 : 0xffffff);
    }
    close.glow(now);
    auras.update(list.filter((b) => b.mesh.visible && !close.is(b)).map((b) => ({ kind: kind(b.id), own: color(b.id), at: b.mesh.position, r: b.r })), camera, renderer, now);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
  };
  function stop() { if (stopped) return; stopped = true; cancelAnimationFrame(frame); close.stop(); canvas.remove(); for (const b of list) b.mesh.material.dispose(); sphere.dispose(); dot.dispose(); for (const b of list) for (const m of b.trail) m.material.dispose(); auras.dispose(); renderer.dispose(); }
  frame = requestAnimationFrame(loop);
  if (!landed) sound.fly?.();
  return {
    // layer: the Milestone popup (the balls belong to it from here); els: one spot per ball, in order.
    land(layer, els) {
      layer.append(canvas); canvas.style.zIndex = "6";
      const t = (performance.now() - born) / 1000;
      list.forEach((b, i) => { b.el = els[i] || null; if (landed && b.el) { b.down = true; b.pop = 9; b.el.closest(".ability-ball")?.classList.add("in"); } const tag = b.el?.closest(".ability-ball"); tag?.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); close.open(b); }); b.landAt = reduced ? t : Math.max(FLY, t + 0.4) + i * GAP; });
    },
    stop,
  };
}
