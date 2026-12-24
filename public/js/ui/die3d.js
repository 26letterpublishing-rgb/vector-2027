// A small spinning 3D die (or a row of them) for showcase popups, built with
// the same three.js as the game's dice and in the same style: clear glass,
// glowing edges and numbered faces. Tinted in the given colour.
// (The original dice-roller.js is left untouched.)
import * as THREE from "../vendor/three.module.min.js";

function numberTexture(value, color) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.font = "900 78px 'Arial Black', Impact, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(String(value), 64, 70);
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.strokeText(String(value), 64, 70);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const GEOMETRY = {
  4: () => new THREE.TetrahedronGeometry(1.15, 0),
  6: () => new THREE.BoxGeometry(1.4, 1.4, 1.4),
  8: () => new THREE.OctahedronGeometry(1.1, 0),
  10: () => new THREE.DodecahedronGeometry(1.0, 0), // stand-in shape for the showcase
  12: () => new THREE.DodecahedronGeometry(1.0, 0),
};

function buildDie(sides, color) {
  const geometry = (GEOMETRY[sides] || GEOMETRY[4])().toNonIndexed();
  const group = new THREE.Group();
  const tint = new THREE.Color(color);
  group.add(new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({
    color: 0xeafff4, transparent: true, opacity: 0.26, transmission: 0.6, thickness: 0.4,
    roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1, emissive: tint, emissiveIntensity: 0.22, depthWrite: false,
  })));
  group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 18), new THREE.LineBasicMaterial({ color: tint })));
  // One number per flat face (grouped by normal), like the game's dice.
  const pos = geometry.attributes.position;
  const faces = [];
  for (let i = 0; i < pos.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(pos, i);
    const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1);
    const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2);
    const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    let face = faces.find((f) => f.normal.dot(normal) > 0.999);
    if (!face) faces.push(face = { normal, sum: new THREE.Vector3(), n: 0, area: 0 });
    const area = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).length() / 2;
    face.sum.add(a.clone().add(b).add(c).multiplyScalar(area / 3));
    face.area += area;
  }
  faces.slice(0, sides).forEach((face, i) => {
    const center = face.sum.multiplyScalar(1 / face.area);
    const size = sides === 4 ? 0.9 : sides === 6 ? 0.8 : 0.55;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({
      map: numberTexture(i + 1, color), transparent: true, depthWrite: false, toneMapped: false,
    }));
    label.position.copy(center).addScaledVector(face.normal, 0.02);
    label.lookAt(center.clone().add(face.normal));
    group.add(label);
  });
  return group;
}

// Mount spinning dice into `host`. pool: array of die sizes, e.g. [4] or [4, 4].
export function spinDice(host, pool, color = "#4ade80") {
  if (pool.length > 2) host.style.width = "100%"; // three or four need the room (Jason, 2026-12-24: 4d12 was cropped at both ends)
  const width = host.clientWidth || 220;
  const height = host.clientHeight || 200;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }) /* keeps its picture so the pinch lens can copy it */;
  } catch {
    host.textContent = pool.map((d) => `d${d}`).join(" ");
    return { stop() {} };
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(width, height);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 50);
  const spread = pool.length > 1 ? 2.6 : 0;
  camera.position.set(0, 0.4, 6 + Math.max(0, pool.length - 1) * 1.6);
  scene.add(new THREE.AmbientLight(0xffffff, 1.2));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(3, 4, 5);
  scene.add(key);
  const glow = new THREE.PointLight(new THREE.Color(color), 18, 12);
  glow.position.set(-2, -1, 3);
  scene.add(glow);

  const dice = pool.map((sides, i) => {
    const die = buildDie(sides, color);
    die.position.x = (i - (pool.length - 1) / 2) * spread;
    die.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    scene.add(die);
    return die;
  });

  // Far enough back that the whole row fits across, however the dice turn.
  const reach = Math.max(...dice.map((die) => new THREE.Box3().setFromObject(die).getBoundingSphere(new THREE.Sphere()).radius));
  const across = ((pool.length - 1) / 2) * spread + Math.min(reach, 1.35);
  camera.position.z = Math.max(camera.position.z, across / (Math.tan((16 * Math.PI) / 180) * camera.aspect) + 0.9);

  const start = performance.now();
  let frame = 0;
  let running = true;
  const tick = (now) => {
    if (!running) return;
    const t = (now - start) / 1000;
    dice.forEach((die, i) => {
      // Arrives with a fast spin that eases into a steady tumble, and bobs.
      const burst = Math.max(0, 1 - t / 1.2);
      die.rotation.y += 0.012 + burst * 0.22;
      die.rotation.x += 0.007 + burst * 0.12;
      die.position.y = Math.sin(t * 2 + i) * 0.12;
      const pop = Math.min(1, t / 0.45);
      die.scale.setScalar(pop < 1 ? 0.2 + 1.05 * (1 - Math.pow(1 - pop, 3)) : 1 + Math.sin(t * 3) * 0.02);
    });
    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  return {
    stop() {
      running = false;
      cancelAnimationFrame(frame);
      scene.traverse((obj) => {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
        for (const m of mats) { m.map?.dispose?.(); m.dispose?.(); }
      });
      renderer.dispose();
      renderer.forceContextLoss?.();
      renderer.domElement.remove();
    },
  };
}
