const VECTOR_DICE = true;
import * as THREE from "./vendor/three.module.min.js";
import * as CANNON from "./vendor/cannon-es.js";

const UP = new THREE.Vector3(0, 1, 0);

function randomUnit() {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] / 4294967296;
}

function randomBetween(min, max) {
  return min + (max - min) * randomUnit();
}

function generatedThrow(index = 0, count = 1) {
  const columns = Math.min(4, Math.ceil(Math.sqrt(count)));
  const rows = Math.ceil(count / columns);
  const column = index % columns;
  const row = Math.floor(index / columns);
  const laneX = (column - (columns - 1) / 2) * 1.45;
  const laneZ = (row - (rows - 1) / 2) * 1.28;
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(
    randomBetween(-Math.PI, Math.PI),
    randomBetween(-Math.PI, Math.PI),
    randomBetween(-Math.PI, Math.PI),
  )).normalize();
  return {
    position: [laneX + randomBetween(-0.2, 0.2), randomBetween(2.45, 3.25), laneZ + randomBetween(-0.22, 0.22)],
    quaternion: [quaternion.x, quaternion.y, quaternion.z, quaternion.w],
    velocity: [-laneX * 0.38 + randomBetween(-0.45, 0.45), randomBetween(-0.35, 0.1), -laneZ * 0.28 + randomBetween(-0.55, 0.55)],
    angularVelocity: [randomBetween(-11, 11), randomBetween(-11, 11), randomBetween(-11, 11)],
  };
}

function numberTexture(value, accent, stroke = "rgba(1, 5, 10, .98)") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, 512, 512);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `900 ${String(value).length > 1 ? 300 : 390}px "Arial Black", Impact, sans-serif`;
  context.lineWidth = 30;
  context.strokeStyle = stroke;
  context.strokeText(String(value), 256, 270);
  context.fillStyle = accent;
  context.shadowColor = accent;
  context.shadowBlur = 28;
  context.fillText(String(value), 256, 270);
  if (Number(value) === 6 || Number(value) === 9) {
    context.shadowBlur = 12;
    context.lineCap = "round";
    context.lineWidth = 24;
    context.strokeStyle = stroke;
    context.beginPath();
    context.moveTo(144, 458);
    context.lineTo(368, 458);
    context.stroke();
    context.lineWidth = 11;
    context.strokeStyle = accent;
    context.beginPath();
    context.moveTo(152, 458);
    context.lineTo(360, 458);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function faceLabel(value, normal, position, accent, size, stroke, upHint = null) {
  const material = new THREE.MeshBasicMaterial({
    map: numberTexture(value, accent, stroke),
    transparent: true,
    depthWrite: false,
    alphaTest: 0.04,
    toneMapped: false,
    side: VECTOR_DICE ? THREE.FrontSide : THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.position.copy(position).addScaledVector(normal, 0.025);
  const zAxis = normal.clone().normalize();
  let yAxis = upHint?.clone() || new THREE.Vector3(0, 1, 0);
  yAxis.addScaledVector(zAxis, -yAxis.dot(zAxis));
  if (yAxis.lengthSq() < 0.0001) {
    yAxis = Math.abs(zAxis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, -1);
    yAxis.addScaledVector(zAxis, -yAxis.dot(zAxis));
  }
  yAxis.normalize();
  const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
  const orientation = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
  mesh.quaternion.setFromRotationMatrix(orientation);
  mesh.renderOrder = 4;
  mesh.userData.baseScale = size;
  mesh.userData.faceValue = value; // lets tintVisual redraw the number in a colour
  mesh.userData.faceStroke = stroke;
  return mesh;
}

function materialFor(color, emissive) {
  return new THREE.MeshPhysicalMaterial({
    color: VECTOR_DICE ? 0xeafff4 : color,
    opacity: VECTOR_DICE ? 0.22 : 1,
    transmission: VECTOR_DICE ? 0.65 : 0,
    thickness: 0.4,
    depthWrite: !VECTOR_DICE,
    metalness: VECTOR_DICE ? 0 : 0.3,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    emissive,
    emissiveIntensity: VECTOR_DICE ? 0.08 : 0.68,
    transparent: true,
  });
}

function d6Visual({ color = 0x18354e, accent = "#b9f4ff" } = {}) {
  const group = new THREE.Group();
  const die = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.48, 1.48, 2, 2, 2), materialFor(color, 0x071725));
  group.add(die);
  const faces = [
    { value: 1, normal: new THREE.Vector3(1, 0, 0) },
    { value: 6, normal: new THREE.Vector3(-1, 0, 0) },
    { value: 2, normal: new THREE.Vector3(0, 1, 0) },
    { value: 5, normal: new THREE.Vector3(0, -1, 0) },
    { value: 3, normal: new THREE.Vector3(0, 0, 1) },
    { value: 4, normal: new THREE.Vector3(0, 0, -1) },
  ].map((face) => {
    const label = faceLabel(face.value, face.normal, face.normal.clone().multiplyScalar(0.755), accent, 1.05);
    group.add(label);
    return { ...face, label };
  });
  return {
    group,
    normals: faces,
    shape: new CANNON.Box(new CANNON.Vec3(0.74, 0.74, 0.74)),
  };
}

function orientFace(indices, vertices) {
  const a = vertices[indices[0]];
  const b = vertices[indices[1]];
  const c = vertices[indices[2]];
  const normal = new THREE.Vector3().crossVectors(
    new THREE.Vector3().subVectors(b, a),
    new THREE.Vector3().subVectors(c, a),
  );
  const center = indices.reduce((sum, index) => sum.add(vertices[index]), new THREE.Vector3()).multiplyScalar(1 / indices.length);
  return normal.dot(center) < 0 ? [...indices].reverse() : indices;
}

function d10Definition() {
  const radius = 1;
  const height = 1.08;
  const ringY = height * (1 - Math.cos(Math.PI / 5)) / (3 - Math.cos(Math.PI / 5));
  const vertices = [new THREE.Vector3(0, height, 0), new THREE.Vector3(0, -height, 0)];
  for (let index = 0; index < 10; index += 1) {
    const angle = Math.PI * 2 * index / 10;
    vertices.push(new THREE.Vector3(
      Math.cos(angle) * radius,
      index % 2 === 0 ? ringY : -ringY,
      Math.sin(angle) * radius,
    ));
  }
  const faces = [];
  for (let index = 0; index < 10; index += 2) faces.push(orientFace([0, 2 + index, 2 + (index + 1) % 10, 2 + (index + 2) % 10], vertices));
  for (let index = 1; index < 10; index += 2) faces.push(orientFace([1, 2 + index, 2 + (index + 1) % 10, 2 + (index + 2) % 10], vertices));
  return { vertices, faces };
}

function d10Visual({ color = 0x17354e, alternate = 0x10283d, accent = "#b9f4ff" } = {}) {
  const { vertices, faces } = d10Definition();
  const group = new THREE.Group();
  const normals = [];
  faces.forEach((face, index) => {
    const points = face.map((vertexIndex) => vertices[vertexIndex]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([
      ...points[0].toArray(), ...points[1].toArray(), ...points[2].toArray(),
      ...points[0].toArray(), ...points[2].toArray(), ...points[3].toArray(),
    ], 3));
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, materialFor(index % 2 ? alternate : color, 0x07111e)));
    const edgeGeometry = new THREE.BufferGeometry().setFromPoints([...points, points[0]]);
    const edgeMaterial = new THREE.LineBasicMaterial({ color: new THREE.Color(accent), transparent: true });
    group.add(new THREE.Line(edgeGeometry, edgeMaterial));

    const normal = new THREE.Vector3().crossVectors(
      new THREE.Vector3().subVectors(points[1], points[0]),
      new THREE.Vector3().subVectors(points[2], points[0]),
    ).normalize();
    const center = points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(0.25);
    const value = index + 1;
    const tip = points.reduce((best, point) => Math.abs(point.y) > Math.abs(best.y) ? point : best, points[0]);
    const label = faceLabel(value === 10 ? 0 : value, normal, center, accent, 0.78, undefined, tip.clone().sub(center));
    group.add(label);
    normals.push({ value, normal, label });
  });
  return {
    group,
    normals,
    shape: new CANNON.ConvexPolyhedron({
      vertices: vertices.map((vertex) => new CANNON.Vec3(vertex.x, vertex.y, vertex.z)),
      faces,
    }),
  };
}

function geometryDefinition(geometry) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const position = source.getAttribute("position");
  const vertices = [];
  const vertexMap = new Map();
  const faces = [];
  const faceData = [];
  const vertexIndex = (point) => {
    const key = `${point.x.toFixed(5)}:${point.y.toFixed(5)}:${point.z.toFixed(5)}`;
    if (!vertexMap.has(key)) {
      vertexMap.set(key, vertices.length);
      vertices.push(point.clone());
    }
    return vertexMap.get(key);
  };
  for (let offset = 0; offset < position.count; offset += 3) {
    const points = [0, 1, 2].map((step) => new THREE.Vector3().fromBufferAttribute(position, offset + step));
    const indices = orientFace(points.map(vertexIndex), vertices);
    const ordered = indices.map((index) => vertices[index]);
    const normal = new THREE.Vector3().crossVectors(
      new THREE.Vector3().subVectors(ordered[1], ordered[0]),
      new THREE.Vector3().subVectors(ordered[2], ordered[0]),
    ).normalize();
    const center = ordered.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / 3);
    faces.push(indices);
    faceData.push({ normal, center, points: ordered });
  }
  return { source, vertices, faces, faceData };
}

function groupedFaceData(faceData) {
  const groups = [];
  for (const face of faceData) {
    const plane = face.normal.dot(face.center);
    let group = groups.find((candidate) => candidate.normal.dot(face.normal) > 0.999 && Math.abs(candidate.plane - plane) < 0.012);
    if (!group) {
      group = { normal: face.normal.clone(), plane, points: [] };
      groups.push(group);
    }
    face.points.forEach((point) => {
      if (!group.points.some((entry) => entry.distanceToSquared(point) < 0.00001)) group.points.push(point);
    });
  }
  return groups.map((group) => ({
    normal: group.normal,
    center: group.points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / group.points.length),
    points: group.points,
  }));
}

function polyVisual(sides, { color = 0x17354e, accent = "#b9f4ff" } = {}) {
  const geometryBySides = {
    4: () => new THREE.TetrahedronGeometry(1.02, 0),
    8: () => new THREE.OctahedronGeometry(1.02, 0),
    12: () => new THREE.DodecahedronGeometry(1.02, 0),
    20: () => new THREE.IcosahedronGeometry(1.04, 0),
  };
  const geometry = geometryBySides[sides === 2 ? 4 : sides]();
  const definition = geometryDefinition(geometry);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, materialFor(color, 0x071725)));
  group.add(new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry, 18),
    new THREE.LineBasicMaterial({ color: new THREE.Color(accent), transparent: true, opacity: 0.72 }),
  ));
  const labelSize = { 2: 0.86, 4: 0.86, 8: 0.72, 12: 0.58, 20: 0.46 }[sides];
  const normals = groupedFaceData(definition.faceData).map((face, index) => {
    const value = sides === 2 ? index % 2 + 1 : index + 1;
    const tip = face.points.reduce((best, point) => point.y > best.y || (point.y === best.y && point.x < best.x) ? point : best, face.points[0]);
    const label = faceLabel(value, face.normal, face.center, accent, labelSize, undefined, tip.clone().sub(face.center));
    group.add(label);
    return { value, normal: face.normal, label };
  });
  definition.source.dispose();
  return {
    group,
    normals,
    shape: new CANNON.ConvexPolyhedron({
      vertices: definition.vertices.map((vertex) => new CANNON.Vec3(vertex.x, vertex.y, vertex.z)),
      faces: definition.faces,
    }),
  };
}

// Optional per-die colour (Claude Code, 2026-11-28): glowing edges in the
// colour, the glass faintly lit with it, and the face numbers tinted.
// "negative" (Jason, 2026-12-16, Null dice): black dice with a strobe, "more of a strobe effect with two closely
// matching colors" (not a fade); then "The dice outlines and numbers should be white. Triple the strobe speed". So white
// edges and numbers on a black glass die whose glow snaps between magenta and purple, six times a second.
// The game's "No flashing" setting (vector.noFlash) holds them on the first colour.
export const NEGATIVE_TINT = "negative";
export const NEGATIVE_STROBE = {
  // Jason, 2026-12-16, picked on null-dice-preview.html: "28 a second", #800083 and #ff5cee ("i think these settings are oksy")
  hz: 17, // final pick ("lets do this"): 17 a second, #36fffb / #d600a6, glow ×0.5, 78% clear, 2 sparks, size 6, ×3
  edge: [new THREE.Color("#ffffff"), new THREE.Color("#ffffff")],
  num: [new THREE.Color("#ffffff"), new THREE.Color("#ffffff")],
  glow: [new THREE.Color("#36fffb"), new THREE.Color("#d600a6")],
  // "I wish the hot pink color didn't get muted on the actual dice": the glass is mostly see-through, so the glow is
  // turned up (and the glass itself takes the colour) to show the picked colours close to true.
  strength: 0.5,
  opacity: 0.22, // a coloured die's glass is 0.36; a bit more body keeps the pink from washing out (still see-through)
  // "a subtle electricity effect on the white dice lines": a few jagged sparks crawl along the edges.
  // "The electricity max setting is too subtle": bigger zigzags, drawn three strands thick, with forks.
  sparks: { count: 2, everyMs: 55, color: new THREE.Color("#ffffff"), opacity: 1, jag: 0.06, strands: 3, forks: true },
};
const noFlash = () => { try { return localStorage.getItem("vector.noFlash") === "1"; } catch { return false; } };
function negativeVisual(group) {
  const pulse = { edges: [], numbers: [], bodies: [], sparks: null };
  let edgeLines = null;
  group.traverse((child) => {
    const material = child.material;
    if (!material) return;
    if (child.isLineSegments) {
      material.color.copy(NEGATIVE_STROBE.edge[0]); material.blending = THREE.NormalBlending; pulse.edges.push(material);
      if (!edgeLines && child.geometry?.attributes?.position) edgeLines = child;
    } else if (material.isMeshPhysicalMaterial) {
      // Glass, still see-through like every other die (Jason: "The dice lost their "see through" effect"),
      // lit from inside by the strobe.
      material.emissiveIntensity = NEGATIVE_STROBE.strength;
      material.transmission = Math.min(material.transmission, 0.3);
      pulse.bodies.push(material);
    } else if (material.isMeshBasicMaterial && material.map && child.userData.faceValue != null) {
      material.map.dispose();
      material.map = numberTexture(child.userData.faceValue, "#ffffff", child.userData.faceStroke);
      pulse.numbers.push(material);
    }
  });
  // The sparks: one more set of lines on top of the edges, redrawn as fresh jagged bolts every few frames.
  if (edgeLines) {
    const src = edgeLines.geometry.attributes.position.array;
    const pieces = 6, max = SPARK_MAX * (pieces + 3) * 4 * 2; // room for the most sparks, strands and forks
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(max * 3), 3));
    geometry.setDrawRange(0, 0);
    const material = new THREE.LineBasicMaterial({ color: NEGATIVE_STROBE.sparks.color, transparent: true, opacity: NEGATIVE_STROBE.sparks.opacity, blending: THREE.AdditiveBlending, depthWrite: false });
    const lines = new THREE.LineSegments(geometry, material);
    lines.renderOrder = 10;
    edgeLines.parent.add(lines);
    lines.position.copy(edgeLines.position); lines.quaternion.copy(edgeLines.quaternion); lines.scale.copy(edgeLines.scale);
    pulse.sparks = { src, geometry, material, lines, pieces, next: 0 };
  }
  group.userData.negative = pulse;
}
const SPARK_MAX = 24;
const sparkA = new THREE.Vector3(), sparkB = new THREE.Vector3(), sparkD = new THREE.Vector3(), sparkN = new THREE.Vector3(), sparkP = new THREE.Vector3(), sparkQ = new THREE.Vector3();
function drawSparks(sp) {
  const cfg = NEGATIVE_STROBE.sparks, out = sp.geometry.attributes.position.array, edges = sp.src.length / 6;
  const strands = Math.max(1, Math.min(4, cfg.strands || 1));
  let w = 0;
  const seg = (p, q) => { if (w + 6 > out.length) return; p.toArray(out, w); q.toArray(out, w + 3); w += 6; };
  const bolt = [];
  for (let n = 0; n < Math.min(SPARK_MAX, cfg.count); n++) {
    const e = Math.floor(Math.random() * edges) * 6;
    sparkA.fromArray(sp.src, e); sparkB.fromArray(sp.src, e + 3);
    sparkD.subVectors(sparkB, sparkA);
    const len = sparkD.length(), amp = len * cfg.jag;
    bolt.length = 0;
    for (let i = 0; i <= sp.pieces; i++) {
      const q = sparkA.clone().addScaledVector(sparkD, i / sp.pieces);
      if (i > 0 && i < sp.pieces) { // jagged in between, pinned at both ends of the edge
        sparkN.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
        sparkN.addScaledVector(sparkD, -sparkN.dot(sparkD) / (len * len || 1)).normalize().multiplyScalar(amp * (0.4 + Math.random()));
        q.add(sparkN);
      }
      bolt.push(q);
    }
    // Lines are one pixel wide, so a thicker bolt is the same zigzag drawn again, nudged a hair each time
    for (let t = 0; t < strands; t++) {
      sparkN.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(t ? len * 0.012 : 0);
      for (let i = 0; i < bolt.length - 1; i++) seg(sparkP.copy(bolt[i]).add(sparkN), sparkQ.copy(bolt[i + 1]).add(sparkN));
    }
    if (cfg.forks) { // a short branch off a middle corner
      const from = bolt[1 + Math.floor(Math.random() * (bolt.length - 2))];
      sparkN.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(len * 0.18);
      sparkQ.copy(from).add(sparkN);
      seg(sparkP.copy(from), sparkQ);
      sparkP.copy(sparkQ); sparkQ.addScaledVector(sparkD, (Math.random() - 0.5) * 0.15).add(sparkN.multiplyScalar(0.5));
      seg(sparkP, sparkQ);
    }
  }
  sp.geometry.attributes.position.needsUpdate = true;
  sp.geometry.setDrawRange(0, w / 3);
}
// Called every frame: which of the two colours this moment is, and fresh sparks now and then.
function pulseNegative(group, time) {
  const pulse = group.userData.negative;
  if (!pulse) return;
  const calm = noFlash();
  const k = calm ? 0 : Math.floor((time / 1000) * NEGATIVE_STROBE.hz) % 2;
  for (const m of pulse.edges) m.color.copy(NEGATIVE_STROBE.edge[k]);
  for (const m of pulse.numbers) m.color.copy(NEGATIVE_STROBE.num[k]);
  for (const m of pulse.bodies) { m.emissive.copy(NEGATIVE_STROBE.glow[k]); m.color.copy(NEGATIVE_STROBE.glow[k]); // A bright colour pushed past full brightness washes out to white (the hot pink did), so the boost stops there
    const c = NEGATIVE_STROBE.glow[k];
    m.emissiveIntensity = Math.min(NEGATIVE_STROBE.strength, 1 / Math.max(0.05, c.r, c.g, c.b)); m.opacity = NEGATIVE_STROBE.opacity; }
  const sp = pulse.sparks;
  if (sp) {
    sp.lines.visible = !calm && NEGATIVE_STROBE.sparks.count > 0; // No flashing: no sparks
    sp.material.opacity = NEGATIVE_STROBE.sparks.opacity;
    if (sp.lines.visible && time >= sp.next) { drawSparks(sp); sp.next = time + NEGATIVE_STROBE.sparks.everyMs * (0.6 + Math.random() * 0.8); }
  }
}
function tintVisual(group, color) {
  if (color === NEGATIVE_TINT) { negativeVisual(group); return; }
  const white = new THREE.Color("#ffffff");
  group.traverse((child) => {
    const material = child.material;
    if (!material) return;
    if (child.isLineSegments) material.color.set(color);
    else if (material.isMeshPhysicalMaterial) {
      // Glass lit from inside by the colour, so even deep reds read clearly.
      material.emissive.set(color);
      material.emissiveIntensity = 0.9;
      material.color.set(color).lerp(white, 0.35);
      material.transmission = Math.min(material.transmission, 0.3);
      material.opacity = Math.max(material.opacity, 0.36);
    } else if (material.isMeshBasicMaterial && material.map && child.userData.faceValue != null) {
      // Redraw the face number in a bright version of the colour.
      const bright = `#${new THREE.Color(color).lerp(white, 0.3).getHexString()}`;
      material.map.dispose();
      material.map = numberTexture(child.userData.faceValue, bright, child.userData.faceStroke);
    }
  });
}

function visualFor(spec) {
  if(VECTOR_DICE)spec={...spec,accent:'#b8ffd7'};
  if (spec.sides === 10) return d10Visual(spec);
  if (spec.sides === 6) return d6Visual(spec);
  return polyVisual(spec.sides, spec);
}

// fuseGroups (optional, Vector Abilities): one key per die; only dice with the
// same key fuse, and a null key never fuses. Without it every die can fuse.
// partners (optional): unfused dice from an earlier throw, [{ group, value }].
// A new die can pair with one (index -1 - its place); two partners never pair.
function matchingPairs(results, fuseGroups = null, partners = []) {
  const groups = new Map();
  partners.forEach(({ group, value }, j) => {
    const key = `${group}:${value}`;
    if (!groups.has(key)) groups.set(key, { value, indices: [] });
    groups.get(key).indices.push(-1 - j);
  });
  results.forEach((value, index) => {
    const group = fuseGroups ? fuseGroups[index] : "";
    if (group == null) return;
    const key = `${group}:${value}`;
    if (!groups.has(key)) groups.set(key, { value, indices: [] });
    groups.get(key).indices.push(index);
  });
  const pairs = [];
  groups.forEach(({ value, indices }) => {
    for (let offset = 0; offset + 1 < indices.length; offset += 2) {
      if (indices[offset] < 0 && indices[offset + 1] < 0) continue;
      pairs.push({ indices: [indices[offset], indices[offset + 1]], sourceValue: value, value: value * 2 });
    }
  });
  return pairs;
}

// Fade a die out from how see-through each part already is (the glass body
// starts at 0.22). Fading every part from 1 made the glass turn solid and
// milky for a moment, hiding the lines behind it, before it faded.
function fadeGroup(group, amount) {
  group.traverse((child) => {
    const m = child.material;
    if (!m) return;
    m.userData.baseOpacity ??= m.opacity;
    m.transparent = true;
    m.opacity = m.userData.baseOpacity * amount;
  });
}

function fusedResultVisual(value) {
  const group = new THREE.Group();
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xff54e8,
    emissive: 0x6f0fff,
    emissiveIntensity: 2.2,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1,
    transparent: true,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.66, 1), material);
  group.add(core);
  const label = faceLabel(value, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0.68, 0), "#05070a", 0.72, "#ffeaff");
  group.add(label);
  return { group, material, label };
}

function disposeObject(object) {
  object.traverse((child) => {
    child.geometry?.dispose?.();
    if (Array.isArray(child.material)) {
      child.material.forEach((material) => {
        material.map?.dispose?.();
        material.dispose?.();
      });
    } else {
      child.material?.map?.dispose?.();
      child.material?.dispose?.();
    }
  });
}

function topFace(visual, body) {
  const quaternion = new THREE.Quaternion(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
  let best = visual.normals[0];
  let bestDot = -Infinity;
  for (const face of visual.normals) {
    const dot = face.normal.clone().applyQuaternion(quaternion).dot(UP);
    if (dot > bestDot) {
      best = face;
      bestDot = dot;
    }
  }
  return best;
}


// How a die turns so this face is on top with its number the right way up, starting from `from`.
function faceUp(face, from) {
  const normal = face.normal.clone().applyQuaternion(from).normalize();
  const target = new THREE.Quaternion().setFromUnitVectors(normal, UP).multiply(from.clone()).normalize();
  const labelUp = new THREE.Vector3(0, 1, 0).applyQuaternion(face.label.quaternion).applyQuaternion(target);
  labelUp.y = 0;
  if (labelUp.lengthSq() <= 0.0001) return target;
  labelUp.normalize();
  const screenUp = new THREE.Vector3(0, 0, -1);
  const angle = Math.atan2(UP.dot(labelUp.clone().cross(screenUp)), labelUp.dot(screenUp));
  return new THREE.Quaternion().setFromAxisAngle(UP, angle).multiply(target).normalize();
}

// Dice from earlier throws of the same roll wait in rows at the top of the table, a little smaller than the live ones.
const TABLE_SCALE = 0.72;
const TABLE_CELL = 1.2;
const DIE_ROOM = 3.2; // floor each rolling die needs

export class PhysicalDiceRoller {
  // Where a pool rolls (Jason, 2026-12-13): the part of the table that's on the screen. Dice are the same size in every
  // roll (4.7 units to half the dice screen) and only get smaller when there are too many to fit.
  layOut(count, kept) {
    const full = Math.max(140, this.stage.clientHeight || this.canvasHost.clientHeight);
    const w = Math.max(180, this.canvasHost.clientWidth), h = Math.max(140, this.canvasHost.clientHeight);
    // Below the title, however many lines it takes
    const words = this.title.parentElement?.getBoundingClientRect().bottom - this.canvasHost.getBoundingClientRect().top;
    const clear = Math.max(84, Math.min(h * 0.35, (words || 0) + 12));
    const base = Math.max(4.7, Math.ceil(count / 4) * 1.15 + 1.35);
    for (let grow = 1; ; grow *= 1.05) {
      const unit = (base * grow * 2) / full; // table units in one pixel
      const seen = (unit * h) / 2, x = Math.min(4.7 * grow, (unit * w) / 2 - 0.08);
      const top = Math.max(-3.15 * grow, -seen + unit * clear);
      const under = kept && h >= 700 ? 235 : 0; // tall screens: room under the dice for the result text
      const front = Math.min(3.15 * grow, seen - Math.max(0.08, unit * under));
      const perRow = Math.max(1, Math.floor((2 * x) / TABLE_CELL));
      const rows = Math.ceil(kept / perRow);
      const first = -seen + unit * clear < top ? Math.max(-seen + unit * clear, top - rows * TABLE_CELL) : top; // use the room above, when there is some
      const back = kept ? Math.max(top, first + rows * TABLE_CELL) : top;
      const depth = front - back;
      // deeper than a die turned corner-up (1.48 cube, 2.56 across, plus the walls), or a tilted die wedges between them and hangs in the air
      if ((depth > 2.9 && x > 1 && 2 * x * depth >= count * DIE_ROOM) || grow > 4) return { seen, x, back, front, first, perRow };
    }
  }

  tableSpot(index, count) {
    const { first, perRow } = this.field, row = Math.floor(index / perRow);
    const inRow = Math.min(perRow, count - row * perRow);
    return new THREE.Vector3(((index % perRow) - (inRow - 1) / 2) * TABLE_CELL, 0.82, first + (row + 0.5) * TABLE_CELL);
  }

  // Start the dice apart from each other inside the field
  spread(config, index, count) {
    const { x, back, front } = this.field, gap = 1.5;
    const fitX = Math.max(1, Math.floor((2 * x - 1.7) / gap) + 1), fitZ = Math.max(1, Math.floor((front - back - 1.7) / gap) + 1);
    const columns = Math.min(fitX, Math.max(Math.ceil(Math.sqrt(count)), Math.ceil(count / fitZ)));
    const rows = Math.min(fitZ, Math.ceil(count / columns));
    const row = Math.floor(index / columns) % rows, layer = Math.floor(index / (columns * rows));
    const dx = ((index % columns) - (columns - 1) / 2) * gap, dz = (row - (rows - 1) / 2) * gap;
    return { ...config, position: [dx + randomBetween(-0.1, 0.1), config.position[1] + layer * 1.8, (back + front) / 2 + dz + randomBetween(-0.1, 0.1)] };
  }


  constructor(elements) {
    this.shell = elements.shell;
    this.stage = elements.stage;
    this.title = elements.title;
    this.subtitle = elements.subtitle;
    this.result = elements.result;
    this.actions = elements.actions;
    this.canvasHost = elements.canvasHost;
    this.onRollStart = elements.onRollStart;
    this.active = null;
    this.frame = null;
    this.lastTime = 0;
    this.settleStart = 0;
    this.startedAt = 0;
    this.resizeObserver = new ResizeObserver(() => this.resize());
  }

  isActive() {
    return Boolean(this.active);
  }

  positionAt(anchor) {
    this.positionAnchor = anchor;
    const rect = anchor?.getBoundingClientRect?.();
    let top = 0, bottom = window.innerHeight, offset = 0, child = window;
    try {
      while (child.parent !== child && child.frameElement) {
        offset += child.frameElement.getBoundingClientRect().top + child.frameElement.clientTop;
        child = child.parent;
        top = Math.max(top, -offset);
        bottom = Math.min(bottom, child.innerHeight - offset);
      }
    } catch { /* Cross-origin embeds retain their local viewport. */ }
    if (bottom <= top) { top = 0; bottom = window.innerHeight; }
    const preferredX = rect ? rect.left + rect.width * 0.68 : window.innerWidth / 2;
    const preferredY = rect ? rect.top + rect.height / 2 - 58 : (top + bottom) / 2;
    const x = Math.min(window.innerWidth - 130, Math.max(130, preferredX));
    const margin = Math.min(135, (bottom - top) / 2);
    const y = Math.min(bottom - margin, Math.max(top + margin, preferredY));
    this.stage.style.maxHeight = `${Math.max(140, bottom - top - 24)}px`;
    this.stage.style.setProperty("--dice-left", `${x}px`);
    this.stage.style.setProperty("--dice-top", `${y}px`);
  }

  roll({ sides, title, subtitle, config, onConfig, onResolved, onSettled, anchor }) {
    const visual = sides === 10
      ? { sides: 10, color: 0x17354e, alternate: 0x10283d, accent: "#b9f4ff" }
      : { sides: 6, color: 0x18354e, accent: "#b9f4ff" };
    return this.rollDice({
      dice: [visual],
      title,
      subtitle,
      config: config ? [config] : null,
      onConfig: (configs) => onConfig?.(configs[0]),
      onResolved: (results) => onResolved?.(results[0]),
      onSettled: (results) => onSettled?.(results[0]),
      anchor,
    });
  }

  rollPercentile({ title, subtitle, config, onConfig, onResolved, onSettled, anchor }) {
    const percentileResult = (results) => {
      const tens = results[0] === 10 ? 0 : results[0];
      const ones = results[1] === 10 ? 0 : results[1];
      return { tens, ones, total: tens === 0 && ones === 0 ? 100 : tens * 10 + ones };
    };
    return this.rollDice({
      dice: [
        { sides: 10, role: "tens", color: 0x7a101d, alternate: 0x4f0913, accent: "#ffb5bf" },
        { sides: 10, role: "ones", color: 0x17354e, alternate: 0x10283d, accent: "#b9f4ff" },
      ],
      title,
      subtitle,
      config,
      onConfig,
      onResolved: (results) => onResolved?.(percentileResult(results)),
      onSettled: (results) => onSettled?.(percentileResult(results)),
      anchor,
    });
  }

  // colors (optional): one CSS colour per die to tint it (Settings > Dice
  // colours). Without it the dice look exactly as before.
  // table (optional): the dice already in this roll's pool, from throws before it (Dice Explosions!; engine/abilities.js
  //   tableDice): { sides, value, group, tint } or { fused: true, value }. They stay on the table in view.
  // holdFused(results) (optional): true when more dice will be thrown after
  // this one (Dice Explosions!), so fused dice stay lit instead of fading.
  // fusePartners: unfused dice already in the pool a new die may fuse with.
  // fuseValue(face) (optional): what a fused pair is worth (default: both dice).
  // speed (optional, default 1): the whole throw plays this many times faster (the GM's x2/x4/x8 for NPC rolls).
  // slow (optional, 0 to 1): slow motion, e.g. 0.35 (the death save). The throw runs that much slower.
  // showValues (optional, 2026-12-18): one number per die; each die turns to that face as it settles, and that is the
  //   result (the stream overlay replays a roll made on another screen). Without it nothing changes.
  rollPool({ sides, title, subtitle, onResolved, onSettled, anchor, fusion = true, damage = false, colors = null, fuseGroups = null, holdFused = null, fusePartners = [], fuseValue = null, keepDice = false, speed = 1, slow = 0, greyFused = false, table = null, showValues = null }) {
    this.showValues = Array.isArray(showValues) ? showValues : null;
    this.greyFused = greyFused; // (optional) fused dice shimmer white instead of rainbow
    this.speed = speed > 1 ? speed : 1;
    this.keepDice = keepDice;
    this.fuseGroups = fuseGroups;
    this.fuseValue = fuseValue;
    this.fusePartners = fusePartners || [];
    this.holdFused = holdFused;
    const look = (dieSides) => (damage ? { color: 0xa40d20, alternate: 0x670817, accent: "#fff0e9" } : palette[dieSides] || palette[6]);
    const palette = {
      4: { color: 0x3f1955, accent: "#eac5ff" },
      6: { color: 0x18354e, accent: "#b9f4ff" },
      8: { color: 0x174d42, accent: "#b9ffea" },
      10: { color: 0x5a3212, alternate: 0x3d210b, accent: "#ffe0a8" },
      12: { color: 0x365517, accent: "#e0ffc2" },
      20: { color: 0x28396c, accent: "#c7d3ff" },
    };
    return this.rollDice({
      dice: sides.map((dieSides, index) => ({ sides: dieSides, ...look(dieSides), tint: colors?.[index] || null })),
      table: (table || []).map((item) => (item.fused ? item : { ...look(item.sides || 6), ...item, sides: item.sides || 6 })),
      title,
      subtitle,
      onResolved,
      onSettled,
      anchor,
      fusion,
      pool: true,
      slow,
    });
  }

  async rollDice({ dice, title, subtitle, config, onConfig, onResolved, onSettled, anchor, fusion = false, pool = false, slow = 0, table = [] }) {
    this.stop();
    this.slow = slow > 0 && slow < 1 ? slow : 0;
    this.slowClock = 0;
    this.slowLast = performance.now();
    try {
      this.onRollStart?.({ dice });
    } catch {
      // Audio feedback must never prevent a physical roll.
    }
    this.shell.hidden = false;
    this.shell.classList.remove("celebrating", "choices-ready");
    this.shell.classList.toggle("pool-roll", pool);
    this.title.textContent = title;
    this.subtitle.textContent = subtitle;
    this.result.hidden = true;
    this.actions.innerHTML = "";
    this.positionAt(pool ? null : anchor);

    this.scene = new THREE.Scene();
    this.shell.classList.toggle("has-table", table.length > 0);
    this.field = pool ? this.layOut(dice.length, table.length) : null;
    this.viewHalfHeight = pool ? this.field.seen : 2.9;
    this.camera = new THREE.OrthographicCamera(-3.7, 3.7, this.viewHalfHeight, -this.viewHalfHeight, 0.1, 30);
    this.camera.position.set(0, 12, 0);
    this.camera.up.set(0, 0, -1);
    this.camera.lookAt(0, 0, 0);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.canvasHost.replaceChildren(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight(0xdaf7ff, 0x07101a, 2.6));
    const key = new THREE.DirectionalLight(0xffffff, 4.6);
    key.position.set(-3, 8, 4);
    key.castShadow = true;
    this.scene.add(key);
    const rim = new THREE.PointLight(0x2bd8ff, 9, 16);
    rim.position.set(3, 4, -2);
    this.scene.add(rim);

    const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(pool ? 40 : 8, pool ? 40 : 6), new THREE.ShadowMaterial({ opacity: 0.28 }));
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.receiveShadow = true;
    this.scene.add(shadowFloor);

    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -34, 0) });
    this.world.allowSleep = true;
    this.world.defaultContactMaterial.friction = 0.44;
    this.world.defaultContactMaterial.restitution = 0.2;
    const floorBody = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(floorBody);
    this.addWalls(pool);

    const throwConfigs = config || dice.map((_, index) => generatedThrow(index, dice.length));
    const crowded = pool && (table.length || this.field.x < 3.6 || this.field.back > -2.6 || dice.length > 12);
    const activeDice = dice.map((spec, index) => {
      const visual = this.makeDie(spec);
      this.scene.add(visual.group);
      const body = new CANNON.Body({
        mass: 1,
        shape: visual.shape,
        linearDamping: 0.26,
        angularDamping: 0.24,
        sleepSpeedLimit: 0.1,
        sleepTimeLimit: 0.42,
      });
      let throwConfig = throwConfigs[index] || generatedThrow(index, dice.length);
      if (crowded) throwConfig = this.spread(throwConfig, index, dice.length);
      body.position.set(...throwConfig.position);
      body.quaternion.set(...throwConfig.quaternion);
      body.velocity.set(...throwConfig.velocity);
      body.angularVelocity.set(...throwConfig.angularVelocity);
      this.world.addBody(body);
      return { body, visual, spec, winningFace: null };
    });
    onConfig?.(throwConfigs);

    this.active = {
      dice: activeDice,
      onResolved,
      onSettled,
      resolved: false,
      delivered: false,
      resolvedAt: 0,
      results: null,
      fusion,
      pool,
      fuseGroups: pool ? this.fuseGroups || null : null,
      fusePartners: pool ? this.fusePartners || [] : [],
      holdFused: pool ? this.holdFused || null : null,
      keep: pool ? Boolean(this.keepDice) : false,
      hold: false,
      fusionPairs: [],
      fusedVisuals: [],
      table: [],
    };
    // The pool so far slides from where it landed into rows at the top.
    const landed = [...(this.landed || [])];
    table.forEach((spec, index) => {
      const visual = spec.fused ? fusedResultVisual(spec.value) : this.makeDie(spec);
      const spot = this.tableSpot(index, table.length);
      const was = landed.findIndex((l) => l.value === spec.value && Boolean(l.fused) === Boolean(spec.fused) && (spec.fused || l.sides === spec.sides));
      const from = was >= 0 ? landed.splice(was, 1)[0] : { position: spot.clone(), scale: TABLE_SCALE };
      const item = { spec, value: spec.value, group: spec.group ?? null, fused: Boolean(spec.fused), visual, spot, from, face: null, used: false };
      if (!spec.fused) {
        item.face = visual.normals.find((f) => f.value === spec.value) || visual.normals[0];
        visual.group.quaternion.copy(faceUp(item.face, new THREE.Quaternion()));
        for (const mask of visual.depthMasks || []) mask.visible = true;
        item.face.label.material.blending = THREE.AdditiveBlending;
      }
      visual.group.position.copy(from.position);
      visual.group.scale.setScalar(from.scale);
      this.scene.add(visual.group);
      this.active.table.push(item);
    });
    this.landed = [];
    this.slideFrom = performance.now();
    this.startedAt = performance.now();
    this.settleStart = 0;
    this.lastTime = performance.now();
    this.resizeObserver.observe(this.canvasHost);
    this.resize();
    this.frame = requestAnimationFrame((time) => this.tick(time));
  }

  makeDie(spec) {
    const visual = visualFor(spec);
    if(VECTOR_DICE){
      const bodies=[];visual.group.traverse(child=>{if(child.isMesh&&child.material?.isMeshPhysicalMaterial)bodies.push(child);if(child.isLineSegments){child.material.color.set('#38ff9b');child.material.opacity=1;}});
      for(const body of bodies){const edges=new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry,18),new THREE.LineBasicMaterial({color:0x38ff9b,transparent:true,opacity:1,blending:THREE.AdditiveBlending}));body.add(edges);}
    }
    if (spec.tint) tintVisual(visual.group, spec.tint);
    visual.group.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    // Glass while it rolls; once it settles, the lines on its far side
    // vanish as if it were solid (Jason). An invisible copy of the body
    // writes depth only, so lines behind its front faces are hidden while
    // the edges on its surface (pushed just in front) still show.
    if (VECTOR_DICE) {
      visual.depthMasks = [];
      const bodies = [];
      visual.group.traverse((child) => { if (child.isMesh && child.material?.isMeshPhysicalMaterial) bodies.push(child); });
      for (const glass of bodies) {
        const mask = new THREE.Mesh(glass.geometry, new THREE.MeshBasicMaterial({
          colorWrite: false, depthWrite: true, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2,
        }));
        mask.visible = false;
        mask.renderOrder = -1;
        glass.add(mask);
        visual.depthMasks.push(mask);
      }
    }
    return visual;
  }

  addWalls(pool = false) {
    const halfWidth = pool ? this.field.x : 3.4;
    const back = pool ? this.field.back : -2.45, front = pool ? this.field.front : 2.45;
    const middle = (back + front) / 2, halfDepth = (front - back) / 2;
    const tall = pool ? 10 : 1.6; // too high to bounce over
    const walls = [
      { half: [halfWidth, tall, 0.12], position: [0, 1.5, back] },
      { half: [halfWidth, tall, 0.12], position: [0, 1.5, front] },
      { half: [0.12, tall, halfDepth], position: [-halfWidth, 1.5, middle] },
      { half: [0.12, tall, halfDepth], position: [halfWidth, 1.5, middle] },
    ];
    for (const wall of walls) {
      const body = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(...wall.half)) });
      body.position.set(...wall.position);
      this.world.addBody(body);
    }
  }

  tick(time) {
    if (!this.active) return;
    for (const item of this.active.dice) pulseNegative(item.visual.group, time); // Null's negative dice
    // Faster rolls run on a sped-up clock: the physics, the settle and every timing after it.
    const speed = this.speed || 1;
    if (speed > 1) time = this.startedAt + (time - this.startedAt) * speed;
    // Slow motion: its own clock, a little quicker once the dice have landed.
    if (this.slow) {
      this.slowClock += Math.min(50, Math.max(0, time - this.slowLast)) * (this.active.resolved ? Math.max(this.slow, 0.7) : this.slow);
      this.slowLast = time;
      time = this.startedAt + this.slowClock;
    }
    if (!this.lastPositionTime || time - this.lastPositionTime > 100) {
      this.positionAt(this.positionAnchor);
      this.lastPositionTime = time;
    }
    const elapsed = Math.min((time - this.lastTime) / 1000, 0.05 * speed);
    this.lastTime = time;

    if (!this.active.resolved) {
      this.world.step((1 / 60) * (this.slow || 1), elapsed, 4 * speed); // smaller steps keep slow motion smooth
      for (const item of this.active.dice) {
        // Whatever the bounces do, no die ever leaves the screen
        if (this.field) {
          const { position: at, velocity: v } = item.body, { x, back, front } = this.field;
          for (const [axis, low, high] of [["x", -x + 0.72, x - 0.72], ["z", back + 0.72, front - 0.72]]) {
            if (at[axis] < low) { at[axis] = low; if (v[axis] < 0) v[axis] *= -0.3; }
            else if (at[axis] > high) { at[axis] = high; if (v[axis] > 0) v[axis] *= -0.3; }
          }
        }
        item.visual.group.position.copy(item.body.position);
        item.visual.group.quaternion.copy(item.body.quaternion);
      }
      const slow = this.active.dice.every(({ body }) => body.velocity.length() < 0.14 && body.angularVelocity.length() < 0.2);
      if (slow && time - this.startedAt > 650) {
        if (!this.settleStart) this.settleStart = time;
        if (time - this.settleStart > 360) this.resolve(time);
      } else {
        this.settleStart = 0;
      }
      if (time - this.startedAt > 1900) this.resolve(time);
    } else {
      this.animateResolution(time);
    }

    if (!this.active || !this.renderer || !this.scene || !this.camera) return;
    // Dice already in the pool: slide to their places, then wait there; they fade with the rest of this throw unless
    // still more dice are coming.
    const slide = 1 - (1 - Math.min(1, ((performance.now() - this.slideFrom) / 380) * speed)) ** 3;
    for (const item of this.active.table || []) {
      if (item.used) continue; // fusing with a new die (animateResolution)
      item.visual.group.position.lerpVectors(item.from.position, item.spot, slide);
      item.visual.group.scale.setScalar(item.from.scale + (TABLE_SCALE - item.from.scale) * slide);
      if (item.fused) this.shimmer(item.visual.material, time - this.startedAt);
      const age = this.active.resolved ? time - this.active.resolvedAt : 0;
      if (age > 1380 && !this.active.hold && !this.active.keep) fadeGroup(item.visual.group, Math.max(0, 1 - (age - 1380) / 420));
    }
    this.renderer.render(this.scene, this.camera);
    if (this.active) this.frame = requestAnimationFrame((nextTime) => this.tick(nextTime));
  }

  resolve(time = performance.now()) {
    if (!this.active || this.active.resolved) return;
    this.active.resolved = true;
    this.active.resolvedAt = time;
    // Ghost Eyes hallucination (2026-12-06): showOnes turns every die to its 1 on screen for one throw;
    // the real result (what landed) is still the one used and reported.
    const showOnes = this.showOnes;
    this.showOnes = false;
    const showValues = this.showValues;
    this.showValues = null;
    this.active.results = this.active.dice.map((item, index) => {
      item.winningFace = topFace(item.visual, item.body);
      let landed = item.winningFace.value;
      if (showOnes) item.winningFace = item.visual.normals.find((f) => f.value === 1) || item.winningFace;
      const want = showValues?.[index];
      const shown = want != null && item.visual.normals.find((f) => f.value === want);
      if (shown) { item.winningFace = shown; landed = want; }
      item.settleQuaternion = item.visual.group.quaternion.clone();
      item.targetQuaternion = faceUp(item.winningFace, item.settleQuaternion);
      item.settlePosition = item.visual.group.position.clone();
      item.targetPosition = item.settlePosition.clone();
      item.targetPosition.y = Math.max(item.targetPosition.y, 0.82);
      for (const mask of item.visual.depthMasks || []) mask.visible = true; // settled: hide the far-side lines
      item.body.type = CANNON.Body.STATIC;
      item.body.velocity.setZero();
      item.body.angularVelocity.setZero();
      return landed;
    });
    if (this.active.fusion) {
      const worth = this.fuseValue;
      this.active.fusionPairs = matchingPairs(this.active.results, this.active.fuseGroups, this.active.fusePartners).map((pair) => {
        if (worth) pair.value = worth(pair.sourceValue);
        // A die fusing with one already in the pool: that one comes down from its row to meet it.
        const second = this.active.dice[pair.indices[1]];
        const waiting = pair.indices[0] < 0 ? this.active.fusePartners[-1 - pair.indices[0]] : null;
        const partner = waiting ? this.active.table.find((d) => !d.used && !d.fused && d.group === (waiting.group ?? null) && d.value === waiting.value) || null : null;
        if (partner) partner.used = true;
        const first = partner || this.active.dice[pair.indices[0]] || second;
        const midpoint = first.visual.group.position.clone().add(second.visual.group.position).multiplyScalar(0.5);
        midpoint.y = Math.max(0.82, midpoint.y + 0.5);
        return {
          ...pair,
          partner,
          midpoint: partner ? second.visual.group.position.clone().setY(1.32) : midpoint,
          starts: [first.visual.group.position.clone(), second.visual.group.position.clone()],
          visual: null,
        };
      });
    }
    try {
      this.active.hold = Boolean(this.active.holdFused?.(this.active.results));
    } catch {
      this.active.hold = false;
    }
    // Where everything is now, so a following throw can start its table from here.
    const fusing = new Set(this.active.fusionPairs.flatMap((pair) => pair.indices));
    this.landed = [
      ...this.active.table.filter((d) => !d.used).map((d) => ({ value: d.value, sides: d.spec.sides, fused: d.fused, position: d.spot.clone(), scale: TABLE_SCALE })),
      ...this.active.fusionPairs.map((pair) => ({ value: pair.value, fused: true, position: pair.midpoint.clone(), scale: 1 })),
      ...this.active.dice.flatMap((d, i) => (fusing.has(i) ? [] : [{ value: this.active.results[i], sides: d.spec.sides, position: d.targetPosition.clone(), scale: 1 }])),
    ];
    // With dice waiting on the table, the result text goes under the lowest die (css/resulttext.css)
    if (this.active.table.length) {
      const h = this.canvasHost.clientHeight, low = Math.max(...this.active.dice.map((d) => d.targetPosition.z)) + 1;
      this.shell.style.setProperty("--dice-low", `${Math.round(h / 2 + (low * h) / (2 * this.viewHalfHeight))}px`);
    }
    try {
      this.active.onResolved?.(this.active.results);
    } catch {
      // A notification should never interrupt the physical roll.
    }
  }

  shimmer(material, t) {
    if (this.greyFused) { material.color.setHSL(0, 0, 0.72 + Math.sin(t / 260) * 0.14); material.emissive.setHSL(0, 0, 0.3); return; }
    material.color.setHSL((t / 850) % 1, 0.88, 0.58);
    material.emissive.setHSL((t / 850 + 0.16) % 1, 0.92, 0.42);
  }

  animateResolution(time) {
    const age = time - this.active.resolvedAt;
    const pairedIndices = new Set(this.active.fusionPairs.flatMap((pair) => pair.indices));
    // The two best in the whole pool pulse (dice on the table count from -1 down)
    const topTwo=new Set([...this.active.results.map((value,index)=>({value,index})),...this.active.table.filter((d)=>!d.used).map((d,j)=>({value:d.value,index:-1-j}))].sort((a,b)=>b.value-a.value||Math.abs(a.index)-Math.abs(b.index)).slice(0,2).map(entry=>entry.index));
    this.active.table.filter((d)=>!d.used).forEach((d,j)=>d.face?.label.scale.setScalar(!topTwo.has(-1-j)?1:age < 1350 ? 1.16 * (1 + Math.sin(age / 85) * 0.12) : 1.08));
    for (const [index, item] of this.active.dice.entries()) {
      const settleProgress = Math.min(1, age / 260);
      const settleEase = 1 - (1 - settleProgress) ** 3;
      item.visual.group.quaternion.slerpQuaternions(item.settleQuaternion, item.targetQuaternion, settleEase);
      item.visual.group.position.lerpVectors(item.settlePosition, item.targetPosition, settleEase);
      if (pairedIndices.has(index)) continue;
      const pulse = 1 + Math.sin(age / 85) * 0.12;
      item.winningFace.label.scale.setScalar(VECTOR_DICE&&!topTwo.has(index)?1:age < 1350 ? 1.16 * pulse : 1.08);
      item.winningFace.label.material.blending = THREE.AdditiveBlending;
      if (age > 1420 && !this.active.keep && !this.active.hold) fadeGroup(item.visual.group, Math.max(0, 1 - (age - 1420) / 360));
    }

    for (const pair of this.active.fusionPairs) {
      const progress = Math.min(1, age / 430);
      const eased = 1 - (1 - progress) ** 3;
      pair.indices.forEach((diceIndex, pairIndex) => {
        const item = diceIndex < 0 ? pair.partner : this.active.dice[diceIndex];
        if (!item) return;
        if (age < 430) {
          item.visual.group.visible = true;
          item.visual.group.position.lerpVectors(pair.starts[pairIndex], pair.midpoint, eased);
          item.visual.group.position.y += Math.sin(progress * Math.PI) * 0.8;
          item.visual.group.scale.setScalar(1);
          item.visual.group.rotation.y += 0.075;
        } else {
          item.visual.group.visible = false;
        }
      });
      if (age >= 390 && !pair.visual) {
        pair.visual = fusedResultVisual(pair.value);
        pair.visual.group.position.copy(pair.midpoint);
        pair.visual.group.scale.setScalar(0.05);
        this.scene.add(pair.visual.group);
        this.active.fusedVisuals.push(pair.visual);
      }
      if (pair.visual) {
        const birth = Math.max(0, age - 390);
        const scale = Math.min(1, birth / 190);
        pair.visual.group.scale.setScalar((1 - (1 - scale) ** 3) * (1 + Math.sin(birth / 62) * 0.06));
        this.shimmer(pair.visual.material, birth);
        pair.visual.group.rotation.y += 0.055;
        if (age > 1380 && !this.active.hold && !this.active.keep) fadeGroup(pair.visual.group, Math.max(0, 1 - (age - 1380) / 420));
      }
    }

    const deliveryAge = this.active.fusionPairs.length ? 1840 : 1800;
    if (age >= deliveryAge && !this.active.delivered) {
      this.active.delivered = true;
      if (!this.active.keep && !this.active.hold) {
        this.active.dice.forEach((item) => { item.visual.group.visible = false; });
        this.active.fusedVisuals.forEach((item) => { item.group.visible = false; });
      }
      this.active.onSettled?.(this.active.results);
    }
  }

  showPersistedResult({ title, subtitle, result, anchor }) {
    this.stop();
    this.shell.hidden = false;
    this.shell.classList.remove("celebrating");
    this.title.textContent = `${title}: ${result}`;
    this.subtitle.textContent = subtitle;
    this.canvasHost.replaceChildren();
    this.actions.innerHTML = "";
    this.positionAt(anchor);
    this.active = { persisted: true };
  }

  showChoices(choices) {
    this.actions.innerHTML = "";
    for (const choice of choices) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = choice.label;
      button.className = choice.className || "";
      button.addEventListener("click", choice.action, { once: true });
      this.actions.append(button);
    }
    this.shell.classList.add("choices-ready");
  }

  reroll(options) {
    return this.roll(options);
  }

  celebrate(duration = 450) {
    if (!this.active) return Promise.resolve();
    this.shell.style.setProperty("--celebration-duration", `${duration}ms`);
    this.shell.classList.add("celebrating");
    return new Promise((resolve) => {
      window.setTimeout(() => {
        this.stop();
        this.shell.hidden = true;
        resolve();
      }, duration);
    });
  }

  stop() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.resizeObserver.disconnect();
    if (this.active?.dice) this.active.dice.forEach((item) => disposeObject(item.visual.group));
    if (this.active?.table) this.active.table.forEach((item) => disposeObject(item.visual.group));
    if (this.active?.fusedVisuals) this.active.fusedVisuals.forEach((item) => disposeObject(item.group));
    this.renderer?.dispose?.();
    this.canvasHost?.replaceChildren();
    this.active = null;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.world = null;
    this.shell?.classList.remove("choices-ready");
    this.shell?.classList.remove("pool-roll");
    if (this.shell) this.shell.hidden = true;
  }

  resize() {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(180, this.canvasHost.clientWidth);
    const height = Math.max(140, this.canvasHost.clientHeight);
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    const halfHeight = this.viewHalfHeight || 2.9;
    this.camera.left = -halfHeight * aspect;
    this.camera.right = halfHeight * aspect;
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;
    this.camera.updateProjectionMatrix();
  }
}
