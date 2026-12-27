// Jidōhanbaiki (Ability, Jason 2026-11-29): the vending machine that holds a
// character's Ability lottery, in 3D (Jason: "could you make the machine look
// 3 dimensional? Could the balls look more like a gumball machine").
//   - Preview (tap the Ability on the Abilities tab): every ball in the
//     lottery piled up behind the glass (real physics), each in its
//     Attribute's colour with the Ability's icon on it. No names or rules:
//     nothing is revealed until it's drawn. Drag to turn the machine.
//   - Milestone: the machine rattles (the balls bounce), the three drawn balls
//     leave the pile and roll out of the three chutes into the tray, the
//     Japanese TV-commercial hype pops in, and the Milestone cards appear.
// openVendingMachine({ character, pool: [{ id, balls }], drawn: [id] | null, onDone })
//
// Uses the same three.js and cannon-es the dice use (in js/vendor).
import * as THREE from "../vendor/three.module.min.js";
import * as CANNON from "../vendor/cannon-es.js";
import { abilityInfo } from "../engine/abilities.js";
import { ATTRIBUTE_COLORS, abilityColor } from "./attrcolors.js";
import { abilityIcon, abilityIconURL } from "./abilityicons.js";
import { tintPicture } from "./itemart.js";
import { sound } from "./sound.js";
import { ballFlight } from "./ballflight.js";
import { FAMILY, paintBall } from "./ballskins.js";
import { ballAuras, ballMaterial, ballOrder, ballSize, RARE } from "./ballfx.js";

// Jason: "obnoxious" Japanese TV-commercial text after the draw. Each burst
// pops in somewhere around the machine: the Japanese big, romaji + English small.
const HYPE = [
  ["大当たり！", "ŌATARI · JACKPOT!"],
  ["今だけ！", "IMA DAKE · ONLY NOW!"],
  ["激アツ！", "GEKIATSU · SUPER HOT!"],
  ["新発売！", "SHIN HATSUBAI · NEW!"],
  ["おめでとう！", "OMEDETŌ · CONGRATS!"],
  ["限定！", "GENTEI · LIMITED!"],
  ["最高！", "SAIKŌ · THE BEST!"],
];
// Where the bursts land, around the machine (% of the screen), and their tilt.
const SPOTS = [[8, 14, -12], [70, 10, 10], [4, 52, 8], [74, 48, -9], [12, 80, -6], [66, 82, 12], [38, 4, -4]];
function hype(layer, t) {
  const order = [...HYPE.keys()].sort(() => Math.random() - 0.5);
  order.forEach((k, i) => {
    setTimeout(() => {
      if (!layer.isConnected) return;
      const [jp, en] = HYPE[k];
      const [x, y, tilt] = SPOTS[i % SPOTS.length];
      const b = document.createElement("div");
      b.className = `vm-hype tone${i % 3}`;
      b.style.cssText = `left:${x}%;top:${y}%;--tilt:${tilt}deg`;
      b.innerHTML = `<span class="vm-hype-jp">${jp}</span><span class="vm-hype-en">${en}</span>`;
      layer.append(b);
      sound.blip(700 + i * 90);
    }, (i * 230) * t);
  });
}

const MAX_SHOWN = 160; // a huge lottery is shown in proportion
// The glass case inside the machine (metres, roughly): where the balls pile.
const CASE = { x0: -0.85, x1: 0.85, y0: 1.25, y1: 2.95, z0: -0.43, z1: 0.56 };
const CHUTE_X = [-0.6, -0.17, 0.26]; // the coin slot sits to the right

export const ballColor = (id) => abilityColor(abilityInfo(id));

// A ball's skin (ui/ballskins.js): its own pattern, the Ability's icon on two sides. The icon comes a moment later.
const SKIN_W = 384, SKIN_H = 192;
const skinCache = new Map(); // "id color" -> { texture, paint, moving, at }
function skinOf(id) {
  const info = abilityInfo(id), color = ballColor(id), key = `${id} ${color}`;
  if (skinCache.has(key)) return skinCache.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = SKIN_W; canvas.height = SKIN_H;
  const g = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const skin = { texture, icon: null, paint(t = 0) { paintBall(g, SKIN_W, SKIN_H, info.kind, color, skin.icon, t); texture.needsUpdate = true; } };
  skin.paint();
  const png = abilityIconURL(info.kind);
  // 16-bit icon in the ball's colour; the line drawing with no PNG.
  const svg = png ? null : abilityIcon(info.kind)
    .replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" color="${color}" `);
  const img = new Image();
  img.onload = () => { skin.icon = img; skin.paint(); };
  if (png) tintPicture(png, color).then((url) => { img.src = url; }).catch(() => { img.src = png; });
  else img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  skinCache.set(key, skin);
  return skin;
}
export const ballSkin = (id) => skinOf(id).texture;
export function dropSkin(id) { const key = `${id} ${ballColor(id)}`; skinCache.get(key)?.texture.dispose(); skinCache.delete(key); } // (Examine Balls: too many to keep)
// The same skin, painted big (a ball up close: ui/ballclose.js). Whoever asks for it throws it away.
export function bigSkin(id) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048; canvas.height = 1024;
  paintBall(canvas.getContext("2d"), 2048, 1024, abilityInfo(id).kind, ballColor(id), skinOf(id).icon);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
export const kindOf = (id) => FAMILY(abilityInfo(id).kind);
// The red sign: 自動販売機 / JIDŌHANBAIKI, lit.
function signTexture() {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#ff4a68"); grad.addColorStop(1, "#c8102e");
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  g.shadowColor = "rgba(255,255,255,.8)"; g.shadowBlur = 18;
  g.font = `900 120px "Noto Sans JP","Hiragino Sans","Yu Gothic","Meiryo",sans-serif`;
  g.fillText("自動販売機", 512, 110);
  g.shadowBlur = 6;
  g.font = `700 40px ui-monospace, Menlo, Consolas, monospace`;
  g.fillText("J I D Ō H A N B A I K I", 512, 210);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function box(w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// The machine's body, with an open front where the glass case is.
function buildMachine(group) {
  const shell = new THREE.MeshStandardMaterial({ color: 0xdfe6ef, metalness: 0.35, roughness: 0.38 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x7c8a9c, metalness: 0.6, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0d131b, metalness: 0.1, roughness: 0.8 });
  const inside = new THREE.MeshStandardMaterial({ color: 0x142436, roughness: 0.9 });
  group.add(box(2.2, 3.6, 0.06, shell, 0, 1.8, -0.67));            // back
  group.add(box(0.2, 3.6, 1.4, shell, -1.0, 1.8, 0));               // left side
  group.add(box(0.2, 3.6, 1.4, shell, 1.0, 1.8, 0));                // right side
  group.add(box(1.8, 0.65, 1.4, shell, 0, 3.275, 0));               // above the case
  group.add(box(1.8, 1.25, 1.4, shell, 0, 0.625, 0));               // below the case
  group.add(box(1.8, 1.7, 0.04, inside, 0, 2.1, -0.45));            // inside back wall
  group.add(box(1.8, 0.04, 1.0, inside, 0, 1.25, 0.05));            // case floor
  // A metal frame round the glass.
  group.add(box(1.86, 0.06, 0.06, trim, 0, 2.97, 0.62));
  group.add(box(1.86, 0.06, 0.06, trim, 0, 1.23, 0.62));
  group.add(box(0.06, 1.8, 0.06, trim, -0.9, 2.1, 0.62));
  group.add(box(0.06, 1.8, 0.06, trim, 0.9, 2.1, 0.62));
  // The glass.
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.68, 0.02), new THREE.MeshPhysicalMaterial({
    color: 0xddeeff, transparent: true, depthWrite: false, opacity: 0.16, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05,
  }));
  glass.position.set(0, 2.1, 0.6);
  group.add(glass);
  // The lit sign.
  const signMap = signTexture();
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.48, 0.06), [dark, dark, dark, dark, new THREE.MeshStandardMaterial({ map: signMap, emissive: 0xffffff, emissiveMap: signMap, emissiveIntensity: 0.75 }), dark]);
  sign.position.set(0, 3.28, 0.72);
  group.add(sign);
  // Coin slot and a little button panel.
  group.add(box(0.24, 0.5, 0.05, dark, 0.72, 0.95, 0.72));
  group.add(box(0.04, 0.22, 0.02, new THREE.MeshStandardMaterial({ color: 0x000000 }), 0.72, 1.02, 0.75));
  // Three chutes, each with a flap that swings open.
  const flaps = CHUTE_X.map((x) => {
    group.add(box(0.38, 0.26, 0.05, dark, x, 1.02, 0.72));
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.15, 0.76);
    const flap = box(0.34, 0.22, 0.02, new THREE.MeshStandardMaterial({ color: 0x39475a, metalness: 0.5, roughness: 0.4, emissive: 0x000000 }), 0, -0.11, 0);
    pivot.add(flap);
    group.add(pivot);
    return { pivot, flap };
  });
  // The tray the balls roll into.
  group.add(box(1.7, 0.05, 0.45, dark, 0, 0.3, 0.93));
  group.add(box(1.7, 0.16, 0.04, trim, 0, 0.38, 1.15));
  group.add(box(0.04, 0.16, 0.45, trim, -0.85, 0.38, 0.93));
  group.add(box(0.04, 0.16, 0.45, trim, 0.85, 0.38, 0.93));
  return { flaps };
}

function staticBox(world, w, h, d, x, y, z) {
  const b = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)) });
  b.position.set(x, y, z);
  world.addBody(b);
}

export function openVendingMachine({ character, pool = [], drawn = null, onDone = (flight) => flight?.stop() }) {
  const preview = !drawn;
  const total = pool.reduce((s, e) => s + e.balls, 0);
  const scale = total > MAX_SHOWN ? MAX_SHOWN / total : 1;
  let ids = [];
  for (const e of pool) for (let i = 0; i < Math.max(1, Math.round(e.balls * scale)); i += 1) ids.push(e.id);
  ids = ids.sort(() => Math.random() - 0.5);
  // Ball size: the pile fills about half the case, whatever the count.
  const caseVol = (CASE.x1 - CASE.x0) * (CASE.y1 - CASE.y0) * (CASE.z1 - CASE.z0);
  const r = Math.max(0.065, Math.min(0.2, Math.cbrt((caseVol * 0.32) / Math.max(1, ids.length) / (4 / 3 * Math.PI))));

  const layer = document.createElement("div");
  layer.className = `vm-layer${preview ? " preview" : " drawing"}`;
  layer.innerHTML = `
    <div class="vm3d" role="dialog" aria-label="Jidōhanbaiki">
      <div class="vm3d-stage" data-stage></div>
      <div class="vm-panel"><div class="vm-count"><b>${total}</b> ball${total === 1 ? "" : "s"} · <b>${pool.length}</b> Abilit${pool.length === 1 ? "y" : "ies"}</div>${ids.length ? "" : "<span>Empty: raise your Attributes and Skills to fill it.</span>"}</div>
      ${preview ? `<p class="vm-note">Patterns and icons only: what a ball is stays a secret until it's drawn at a Milestone. Drag to turn the machine.</p><button type="button" class="chip-btn vm-close" data-close>Close</button>` : `<p class="vm-note">Tap to skip</p>`}
    </div>`;
  document.body.append(layer);
  const stage = layer.querySelector("[data-stage]");

  // ---- the 3D scene ----
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }) /* keeps its picture so the pinch lens can copy it */;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(2.4, 2.4, 7.6);
  camera.lookAt(0, 1.85, 0.3);
  scene.add(new THREE.HemisphereLight(0xe6f2ff, 0x0b1018, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(3, 6, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -1 });
  scene.add(key);
  const caseLight = new THREE.PointLight(0xfff6e0, 3, 3);
  caseLight.position.set(0, 2.8, 0.3);
  scene.add(caseLight);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const machine = new THREE.Group();
  scene.add(machine);
  const { flaps } = buildMachine(machine);

  // ---- physics: the case and the tray ----
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.8, 0) });
  world.allowSleep = true;
  world.defaultContactMaterial.friction = 0.15;
  world.defaultContactMaterial.restitution = 0.35;
  staticBox(world, 1.8, 0.1, 1.1, 0, CASE.y0 - 0.05, 0.06);   // case floor
  staticBox(world, 1.8, 2.4, 0.1, 0, 2.3, CASE.z0 - 0.05);    // case back
  staticBox(world, 1.8, 2.4, 0.1, 0, 2.3, CASE.z1 + 0.05);    // the glass
  staticBox(world, 0.1, 2.4, 1.1, CASE.x0 - 0.05, 2.3, 0.06); // left
  staticBox(world, 0.1, 2.4, 1.1, CASE.x1 + 0.05, 2.3, 0.06); // right
  staticBox(world, 1.7, 0.1, 0.5, 0, 0.27, 0.93);              // tray floor
  staticBox(world, 1.7, 0.4, 0.05, 0, 0.45, 1.16);             // tray lip
  staticBox(world, 0.05, 0.4, 0.5, -0.86, 0.45, 0.93);
  staticBox(world, 0.05, 0.4, 0.5, 0.86, 0.45, 0.93);
  staticBox(world, 1.8, 1.2, 0.05, 0, 0.6, 0.71);              // machine front, behind the tray

  const sphere = new THREE.SphereGeometry(r, 24, 16);
  const balls = ids.map((id, i) => {
    const mesh = new THREE.Mesh(sphere, ballMaterial(kindOf(id), ballColor(id), ballSkin(id)));
    mesh.castShadow = !RARE[kindOf(id)]?.clear;
    mesh.renderOrder = ballOrder(kindOf(id));
    machine.add(mesh);
    const body = new CANNON.Body({ mass: 0.05, shape: new CANNON.Sphere(r), linearDamping: 0.05, angularDamping: 0.1, sleepSpeedLimit: 0.05 });
    const cols = Math.max(1, Math.floor((CASE.x1 - CASE.x0) / (r * 2.2)));
    const rows = Math.max(1, Math.floor((CASE.z1 - CASE.z0) / (r * 2.2)));
    const layerN = cols * rows;
    body.position.set(
      CASE.x0 + r * 1.1 + ((i % cols) + Math.random() * 0.3) * r * 2.2,
      CASE.y0 + r + Math.floor(i / layerN) * r * 2.1 + 0.2,
      CASE.z0 + r * 1.1 + ((Math.floor(i / cols) % rows) + Math.random() * 0.3) * r * 2.2,
    );
    body.quaternion.setFromEuler(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    world.addBody(body);
    return { id, mesh, body };
  });
  // Let the pile settle before the first frame.
  for (let k = 0; k < 220; k += 1) world.step(1 / 60);

  const resize = () => {
    const w = stage.clientWidth || 360, h = stage.clientHeight || 520;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(stage);

  // Drag to turn the machine (preview); otherwise it sways a little.
  let turn = 0, drag = null;
  stage.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, turn }; stage.setPointerCapture?.(e.pointerId); });
  stage.addEventListener("pointermove", (e) => { if (drag) turn = Math.max(-0.9, Math.min(0.9, drag.turn + (e.clientX - drag.x) / 200)); });
  for (const type of ["pointerup", "pointercancel"]) stage.addEventListener(type, () => { drag = null; });

  let shake = 0, frame = 0, last = performance.now();
  const start = last;
  const drops = [];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, auras = ballAuras(scene, { calm });
  // The rare balls, for what flies off them (ui/ballfx.js)
  const rareNow = (now) => balls.concat(drops).filter((b) => b.mesh.visible && RARE[kindOf(b.id)]).map((b) => {
    const kind = kindOf(b.id), big = drops.includes(b);
    b.mesh.scale.setScalar(ballSize(kind, calm));
    b.at ||= new THREE.Vector3(); b.mesh.getWorldPosition(b.at);
    if (big && !b.shown) { b.shown = true; auras.burst(kind, ballColor(b.id), b.at, 0.13); }
    return { kind, own: ballColor(b.id), at: b.at, r: big ? 0.13 : r };
  });
  const loop = (now) => {
    if (!layer.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    world.step(1 / 60, dt, 4);
    for (const b of balls.concat(drops)) { b.mesh.position.copy(b.body.position); b.mesh.quaternion.copy(b.body.quaternion); }
    const sway = drag ? 0 : Math.sin((now - start) / 2600) * 0.18;
    machine.rotation.y = turn + sway;
    if (shake > 0) {
      machine.position.x = (Math.random() - 0.5) * 0.06 * shake;
      machine.rotation.z = (Math.random() - 0.5) * 0.02 * shake;
    } else { machine.position.x = 0; machine.rotation.z = 0; }
    for (const f of flaps) f.pivot.rotation.x += ((f.open ? -1.2 : 0) - f.pivot.rotation.x) * 0.2;
    machine.updateMatrixWorld();
    auras.update(rareNow(now), camera, renderer, now);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
  };

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let finished = false, flight = null;
  frame = requestAnimationFrame(loop);
  // The drawn balls fly out over the page (ui/ballflight.js); onDone(flight) lands them on the Milestone cards.
  // Skipped before they came out: they're on their cards at once.
  const launch = (landed) => {
    const rect = renderer.domElement.getBoundingClientRect();
    const at = (id) => {
      const d = drops.find((x) => x.id === id);
      if (!d) return { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.8 };
      const p = new THREE.Vector3();
      d.mesh.getWorldPosition(p);
      p.project(camera);
      return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height };
    };
    try {
      flight = ballFlight({ skin: ballSkin, bigSkin, kind: kindOf, color: ballColor, reduced, landed, sound: { fly: () => sound.ballsFly(), land: (i) => sound.blip(620 + i * 140) },
        balls: drawn.slice(0, 3).map((id) => ({ id, d: 40, ...at(id) })) });
      for (const d of drops) d.mesh.visible = false;
    } catch (err) { console.error("the balls couldn't fly", err); } // the cards still show the numbers
  };
  const close = () => {
    if (finished) return;
    finished = true;
    if (drawn?.length && !flight) launch(true);
    layer.classList.add("closing");
    setTimeout(() => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      auras.dispose();
      renderer.dispose();
      sphere.dispose();
      layer.remove();
      onDone(flight);
    }, 220);
  };
  if (preview) {
    layer.querySelector("[data-close]").addEventListener("click", close);
    layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
    return { close };
  }

  // Milestone: rattle, then the drawn balls roll out of the chutes.
  const t = reduced ? 0.4 : 1;
  layer.querySelector(".vm-note").addEventListener("click", close);
  layer.addEventListener("click", (e) => { if (e.target === layer) close(); });
  // Starts once the machine has been drawn (the first picture can take a moment on a slow phone).
  const begin = () => {
    if (finished) return;
    setTimeout(() => {
      shake = 1;
      sound.diceRoll();
      // The balls bounce in the case.
      for (const b of balls) { b.body.wakeUp(); b.body.applyImpulse(new CANNON.Vec3((Math.random() - 0.5) * 0.06, 0.12 + Math.random() * 0.08, (Math.random() - 0.5) * 0.06)); }
    }, 350 * t);
    setTimeout(() => {
      shake = 0;
      drawn.slice(0, 3).forEach((id, i) => {
        // A ball of that Ability leaves the pile…
        const k = balls.findIndex((b) => b.id === id);
        if (k >= 0) { const [b] = balls.splice(k, 1); world.removeBody(b.body); machine.remove(b.mesh); }
        // …and rolls out of chute i into the tray.
        flaps[i].open = true;
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 28, 18), ballMaterial(kindOf(id), ballColor(id), ballSkin(id)));
        mesh.castShadow = true;
        mesh.renderOrder = ballOrder(kindOf(id));
        machine.add(mesh);
        const body = new CANNON.Body({ mass: 0.08, shape: new CANNON.Sphere(0.13), linearDamping: 0.2, angularDamping: 0.2 });
        body.position.set(CHUTE_X[i], 1.0, 0.86);
        body.velocity.set((i - 1) * 0.3, -0.5, 0.6);
        body.angularVelocity.set(4, 0, 0);
        world.addBody(body);
        drops.push({ id, mesh, body });
      });
      if (drawn.length) {
        sound.blip(330); setTimeout(() => sound.blip(262), 120); setTimeout(() => sound.blip(392), 240);
        hype(layer, t);
      }
    }, 1250 * t);
    // The balls leave the tray and fly to their cards (Jason, 2026-12-22).
    setTimeout(() => {
      if (finished) return;
      launch(false);
      close();
    }, 3000 * t);
  };
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(begin)));
  return { close };
}
