// Coin Flip (Chaos Engineer): a real coin is tossed over a black glossy table (Jason, 2026-12-31).
// flipCoin({ heads, gold, twoHeaded }) → Promise that resolves once the coin lies still and the player tapped (or a moment passed).
// Heads is the V of the VECTOR logo, tails the Network's eye. No words anywhere. Coin Flip: a mirror of silver. Coin Flip II: gold.
// The toss, the bounces and the spins on its edge: engine/coinphysics.js. The sound: ui/coinsound.js.
import * as THREE from "../vendor/three.module.min.js";
import { FRAME, HALF, STEP, goodToss } from "../engine/coinphysics.js";
import { RATE, coinSound } from "./coinsound.js";
import { sound } from "./sound.js";
import { VEC } from "./terminal.js";

const SIZE = 768, FACE = 0.9; // the picture's pixels; how far out it reaches (the raised rim is the rest)

// ---- The two pictures, as heights (0 the polished field, 1 the raised design) ----
function heights(which) {
  const cv = document.createElement("canvas"); cv.width = cv.height = SIZE;
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#000"; g.fillRect(0, 0, SIZE, SIZE); g.translate(SIZE / 2, SIZE / 2); g.scale(SIZE / 2 / FACE, SIZE / 2 / FACE);
  g.fillStyle = g.strokeStyle = "#fff";
  for (let i = 0; i < 72; i += 1) { const a = (i / 72) * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * 0.825, Math.sin(a) * 0.825, 0.0155, 0, 7); g.fill(); } // beads
  if (which === "V") { // the logo's own V, with its thin top line and the cut down to its point
    const m = new DOMMatrix().scale(0.00755).translate(-24, -41).skewX(-10).translate(-6, -30).skewX(-18).scale(1.3);
    const add = (d) => { const p = new Path2D(); p.addPath(new Path2D(d), m); return p; };
    g.fill(add(VEC.V), "evenodd"); g.fill(add(VEC.VLINE), "evenodd"); g.fillStyle = "#000"; g.fill(add(VEC.VCUT));
  } else { // the Network's eye (ui/networkeye.js)
    g.scale(0.0074, 0.0074); g.translate(-100, -100);
    const eye = new Path2D("M18 100Q100 14 182 100Q100 186 18 100Z"); g.lineWidth = 12; g.lineJoin = "round"; g.fill(eye); g.stroke(eye);
    const box = (s, r, turn, c) => { g.save(); g.translate(100, 100); g.rotate(turn); g.fillStyle = c; g.beginPath(); g.moveTo(-s + r, -s); g.arcTo(s, -s, s, s, r); g.arcTo(s, s, -s, s, r); g.arcTo(-s, s, -s, -s, r); g.arcTo(-s, -s, s, -s, r); g.closePath(); g.fill(); g.restore(); };
    box(31, 11, Math.PI / 4, "#000"); box(14, 6, 0, "#fff");
  }
  const px = g.getImageData(0, 0, SIZE, SIZE).data, h = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < h.length; i += 1) h[i] = px[i * 4] / 255;
  return h;
}
function blur(src, r, passes = 2) { // (a phone's Safari can't blur a canvas)
  let a = src, b = new Float32Array(src.length);
  for (let p = 0; p < passes * 2; p += 1) { // across, then turned on its side: twice is down
    for (let y = 0; y < SIZE; y += 1) { const row = y * SIZE; let sum = a[row] * (r + 1); for (let x = 0; x < r; x += 1) sum += a[row + x]; for (let x = 0; x < SIZE; x += 1) { sum += a[row + Math.min(SIZE - 1, x + r)] - a[row + Math.max(0, x - r - 1)]; b[x * SIZE + y] = sum / (2 * r + 1); } }
    [a, b] = [b, a === src ? new Float32Array(src.length) : a];
  }
  return a;
}
const half = THREE.DataUtils.toHalfFloat, ONE = half(1), made = {};
function pictures(which) { // the slopes (which way the light bounces) and how rough each spot is; made once
  if (made[which]) return made[which];
  const flat = heights(which), sharp = blur(flat, 1), soft = blur(flat, 7), slope = new Uint16Array(SIZE * SIZE * 4), rough = new Uint8Array(SIZE * SIZE * 4);
  const at = (x, y) => { const i = Math.min(SIZE - 1, Math.max(0, y)) * SIZE + Math.min(SIZE - 1, Math.max(0, x)); return sharp[i] * 6.5 + soft[i] * 12; };
  for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) {
    const i = ((SIZE - 1 - y) * SIZE + x) * 4, k = flat[y * SIZE + x];
    // a hand-polished field is never quite flat: slow, faint waves
    let dx = (at(x - 1, y) - at(x + 1, y)) * 0.5 + 0.012 * Math.sin(x * 0.011 + y * 0.006) + 0.008 * Math.sin(y * 0.021 - x * 0.004), dy = (at(x, y + 1) - at(x, y - 1)) * 0.5 + 0.012 * Math.sin(y * 0.013 - x * 0.007);
    if (k > 0.5) { dx += (Math.random() - 0.5) * 0.1; dy += (Math.random() - 0.5) * 0.1; } // the design is a little frosted
    const l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
    slope[i] = half(dx * l * 0.5 + 0.5); slope[i + 1] = half(dy * l * 0.5 + 0.5); slope[i + 2] = half(l * 0.5 + 0.5); slope[i + 3] = ONE; // (finer steps than a normal picture has, or the polish shows rings)
    rough[i + 1] = (0.045 + 0.23 * sharp[y * SIZE + x]) * 255; rough[i + 2] = 255; rough[i + 3] = 255;
  }
  return (made[which] = { slope, rough });
}

// Called when a check that can be flipped for shows up: everything slow is done once, in quiet moments, before it is needed
// (the pictures, then one unseen coin, which makes the graphics card learn the materials).
let warmed = false;
export function readyCoin() {
  if (warmed) return; warmed = true;
  const jobs = [() => pictures("V"), () => pictures("eye"), () => { const v = stage(document.createElement("div"), { gold: false, top: "V", bottom: "eye" }); v.camera.position.set(0, 5, 5); v.draw(new THREE.Vector3()); v.ready(); v.stop(); }];
  const next = () => { const job = jobs.shift(); if (!job) return; try { job(); } catch { /* made on the spot instead */ } setTimeout(next, 120); };
  setTimeout(next, 500);
}

// ---- The scene ----
const STYLE = "position:fixed;inset:0;z-index:9000;background:#000;opacity:0;transition:opacity .22s;touch-action:none;cursor:pointer";
function stage(layer, { gold, top, bottom }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.domElement.style.cssText = "width:100%;height:100%;display:block"; layer.append(renderer.domElement);
  const junk = [], keep = (x) => { junk.push(x); return x; };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
  scene.background = new THREE.Color(0x000000);

  // What the mirror sees: a studio with broad bands of white light and black between them, like a photo of a polished
  // coin: half of it shines, half is dark, and it all slides as the coin turns. Below is the black table.
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(keep(new THREE.SphereGeometry(20, 64, 40)), keep(new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: "varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec3 d; void main(){ vec3 n=normalize(d); float el=asin(clamp(n.y,-1.,1.)), az=atan(n.x,-n.z), s=az*cos(el)+(el-.98)*.75;
      float w=sin(s*4.), band=smoothstep(-.3,.42,w), sky=band*(.55+.75*w*w)*(.8+.35*sin(el*2.+.3))+.035;
      sky+=6.*smoothstep(.14,.06,distance(vec2(az,el),vec2(-1.25,.75)))+5.*smoothstep(.1,.04,abs(az-2.1))*smoothstep(.9,.7,el);
      float low=.02+.3*smoothstep(-.7,0.,el)*band; gl_FragColor=vec4(vec3(1.,.985,.96)*mix(low,sky*1.08,smoothstep(-.03,.06,el)),1.); }` }))));
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(room, 0, 0.1, 100); pmrem.dispose();
  scene.environment = env.texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-3, 7, 2); scene.add(key);

  // The coin: two pictures, a raised rim, a grooved edge
  const color = gold ? new THREE.Color().setRGB(1, 0.67, 0.255, THREE.LinearSRGBColorSpace) : new THREE.Color().setRGB(0.93, 0.94, 0.95, THREE.LinearSRGBColorSpace);
  const metal = (o) => keep(new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.1, ...o }));
  const coin = new THREE.Group(); scene.add(coin);
  const data = (px) => { const t = keep(new THREE.DataTexture(px, SIZE, SIZE, THREE.RGBAFormat, px instanceof Uint16Array ? THREE.HalfFloatType : THREE.UnsignedByteType)); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const disc = keep(new THREE.CircleGeometry(FACE + 0.005, 96));
  for (const [which, up] of [[top, true], [bottom, false]]) {
    const p = pictures(which), rough = data(p.rough), m = new THREE.Mesh(disc, metal({ roughness: 1, metalness: 1, roughnessMap: rough, normalMap: data(p.slope) }));
    if (up) m.rotation.x = -Math.PI / 2; else m.rotation.set(Math.PI / 2, 0, Math.PI);
    m.position.y = (up ? 1 : -1) * (HALF - 0.022); coin.add(m);
  }
  const rim = [[FACE, HALF - 0.022], [FACE + 0.012, HALF - 0.016], [FACE + 0.022, HALF - 0.004], [FACE + 0.034, HALF], [0.972, HALF], [0.988, HALF - 0.004], [0.997, HALF - 0.012], [1, HALF - 0.02]].map(([x, y]) => new THREE.Vector2(x, y));
  const ring = keep(new THREE.LatheGeometry(rim.slice().reverse(), 160)), ringMat = metal({ roughness: 0.09, side: THREE.DoubleSide });
  const r1 = new THREE.Mesh(ring, ringMat), r2 = new THREE.Mesh(ring, ringMat); r2.rotation.x = Math.PI; coin.add(r1, r2);
  const grooves = new Uint8Array(32 * 4); for (let i = 0; i < 32; i += 1) { const s = Math.sin((i / 32) * Math.PI * 2) * 0.75, l = 1 / Math.hypot(s, 1); grooves.set([(s * l * 0.5 + 0.5) * 255, 127, (l * 0.5 + 0.5) * 255, 255], i * 4); }
  const gt = keep(new THREE.DataTexture(grooves, 32, 1)); gt.wrapS = THREE.RepeatWrapping; gt.repeat.set(130, 1); gt.generateMipmaps = true; gt.minFilter = THREE.LinearMipmapLinearFilter; gt.magFilter = THREE.LinearFilter; gt.needsUpdate = true;
  coin.add(new THREE.Mesh(keep(new THREE.CylinderGeometry(1, 1, 2 * (HALF - 0.02), 160, 1, true)), metal({ roughness: 0.16, normalMap: gt })));

  // The table: black glass. It shows a real reflection, drawn from below through the glass.
  const under = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), mirror = new THREE.PerspectiveCamera(), through = new THREE.Matrix4();
  const glass = new THREE.Mesh(keep(new THREE.PlaneGeometry(120, 120)), keep(new THREE.ShaderMaterial({
    uniforms: { tUnder: { value: under.texture }, through: { value: through }, eye: { value: camera.position }, px: { value: new THREE.Vector2() }, spot: { value: new THREE.Vector3() } },
    vertexShader: "uniform mat4 through; varying vec4 vUv4; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vUv4=through*w; gl_Position=projectionMatrix*viewMatrix*w; }",
    fragmentShader: `uniform sampler2D tUnder; uniform vec3 eye, spot; uniform vec2 px; varying vec4 vUv4; varying vec3 vW;
      void main(){ vec3 v=normalize(eye-vW); float fr=.2+.8*pow(1.-max(v.y,0.),3.); vec2 u=vUv4.xy/vUv4.w; vec3 r=vec3(0.); for(int i=-2;i<=2;i++) r+=texture2D(tUnder,u+vec2(float(i)*.35,float(i)*.9)*px).rgb*(i==0?.32:abs(float(i))<1.5?.22:.12);
        vec3 e=reflect(-v,vec3(0.,1.,0.)); float soft=smoothstep(.62,.2,distance(e.xz/max(e.y,.05),vec2(.1,-1.25))*.5); // the window, faintly, in the glass
        float d=length(vW.xz); vec3 c=r*fr*1.15+vec3(.09,.1,.116)*soft*fr*exp(-d*.12); c+=vec3(.006,.0065,.008)*exp(-d*.25);
        c*=1.-.55*exp(-pow(distance(vW.xz,spot.xz)/1.02,4.))*exp(-max(spot.y-.1,0.)*3.); // dark right where it touches
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))); glass.rotation.x = -Math.PI / 2; scene.add(glass);
  // Dust in the light, so the climb shows
  const dust = new Float32Array(260 * 3); for (let i = 0; i < 260; i += 1) { dust[i * 3] = (Math.random() - 0.5) * 16; dust[i * 3 + 1] = Math.random() * 16; dust[i * 3 + 2] = (Math.random() - 0.7) * 12; }
  const dg = keep(new THREE.BufferGeometry()); dg.setAttribute("position", new THREE.BufferAttribute(dust, 3));
  const motes = new THREE.Points(dg, keep(new THREE.PointsMaterial({ color: gold ? 0xffe9bd : 0xdbe8ff, size: 0.028, transparent: true, opacity: 0.4, depthWrite: false }))); scene.add(motes);

  let W = 0, H = 0;
  const size = () => {
    const w = layer.clientWidth || innerWidth, h = layer.clientHeight || innerHeight; if (w === W && h === H) return; W = w; H = h;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    const k = renderer.getPixelRatio() * 0.75; under.setSize(Math.round(W * k), Math.round(H * k)); glass.material.uniforms.px.value.set(1.6 / (W * k), 1.6 / (H * k));
  };
  const look = new THREE.Vector3();
  const draw = (at) => { // at: where the camera looks
    size(); look.copy(at); camera.lookAt(look);
    mirror.position.set(camera.position.x, -camera.position.y, camera.position.z); mirror.up.set(0, -1, 0); mirror.lookAt(look.x, -look.y, look.z); mirror.projectionMatrix.copy(camera.projectionMatrix); mirror.updateMatrixWorld();
    through.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    glass.material.uniforms.spot.value.copy(coin.position);
    glass.visible = false; renderer.setRenderTarget(under); renderer.render(scene, mirror); renderer.setRenderTarget(null); glass.visible = true; renderer.render(scene, camera);
  };
  const stop = () => { for (const x of junk) x.dispose(); env.dispose(); renderer.dispose(); renderer.forceContextLoss(); };
  const lighter = () => { renderer.setPixelRatio(1); W = 0; };
  return { scene, camera, coin, draw, stop, lighter, ready: () => renderer.getContext().finish(), wide: () => Math.max(1, 0.78 / camera.aspect) };
}

// Without 3D graphics: the coin lies there, plainly, for a moment.
const plainCoin = (heads, gold) => { const c = gold ? "#d9b565" : "#cfd6da"; return `<svg viewBox="0 0 200 200" style="position:absolute;inset:0;margin:auto;width:min(56vw,260px)" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="${c}"/><circle cx="100" cy="100" r="88" fill="none" stroke="#0006" stroke-width="2"/>${heads ? `<g transform="translate(63 76) skewX(-10) skewX(-18) scale(.78)"><path d="${VEC.V}"/><path d="${VEC.VLINE}"/></g>` : `<g transform="translate(40 40) scale(.6)"><path d="M18 100Q100 14 182 100Q100 186 18 100Z"/><rect x="69" y="69" width="62" height="62" rx="11" fill="${c}" transform="rotate(45 100 100)"/><rect x="86" y="86" width="28" height="28" rx="6"/></g>`}</svg>`; };

const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
// toss: a toss worked out beforehand (previews and tests); clock: another clock than the real one, in seconds.
export function flipCoin({ heads, gold = false, twoHeaded = false, toss = null, clock = null }) {
  if (twoHeaded) heads = true;
  const layer = document.createElement("div");
  layer.className = "coinflip-layer"; layer.style.cssText = STYLE;
  layer.setAttribute("role", "img"); layer.setAttribute("aria-label", "A coin is tossed"); // for screen readers; nothing is written
  document.body.append(layer);
  return new Promise((resolve) => {
    let done = false, view = null;
    const finish = () => { if (done) return; done = true; layer.style.opacity = "0"; setTimeout(() => { view?.stop(); layer.remove(); resolve(); }, 230); };
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      toss ||= goodToss();
      // The same toss either way: the side that lands up gets the face that was tossed.
      const shown = heads ? "V" : "eye", hidden = twoHeaded || !heads ? "V" : "eye";
      view = stage(layer, { gold, top: toss.up > 0 ? shown : hidden, bottom: toss.up > 0 ? hidden : shown });
    } catch { view = null; }
    if (!view) { layer.innerHTML = plainCoin(heads, gold); layer.style.opacity = "1"; layer.addEventListener("click", finish); setTimeout(finish, 1800); return; }

    const { frames, time, firstHit } = toss, last = frames.length / 7 - 1, per = FRAME * STEP, a = new THREE.Quaternion(), b = new THREE.Quaternion(), { coin, camera } = view;
    const REVEAL = twoHeaded ? 1.5 : 0, over = time + 0.25 + REVEAL, hold = over + 1.3, from = still ? time : 0;
    const pose = (t) => {
      const f = Math.min(last, t / per), i = Math.floor(f), j = Math.min(last, i + 1), k = f - i, p = i * 7, q = j * 7;
      coin.position.set(frames[p] + (frames[q] - frames[p]) * k, frames[p + 1] + (frames[q + 1] - frames[p + 1]) * k, frames[p + 2] + (frames[q + 2] - frames[p + 2]) * k);
      coin.quaternion.copy(a.fromArray(frames, p + 3)).slerp(b.fromArray(frames, q + 3), k);
      // Two heads: it hops up once more and turns all the way over, to show its other side.
      const r = REVEAL ? (t - time - 0.3) / 1.3 : 0;
      if (r > 0 && r < 1) { coin.position.y += 1.9 * 4 * r * (1 - r) * (1.15 - 0.15 * r); coin.quaternion.premultiply(b.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI * 2 * smooth(r))); }
    };
    let born = 0, before = 0; const at = new THREE.Vector3(), want = new THREE.Vector3();
    const now = clock || (() => performance.now() / 1000);
    const show = (t, dt) => {
      pose(t);
      // The camera: low and close for the throw, chases it up, comes back down with it, then leans over to read it.
      const settle = smooth((t - firstHit) / Math.max(0.8, time - firstHit)), y = coin.position.y;
      want.set(coin.position.x, THREE.MathUtils.lerp(y - 0.25, 0.05, settle), coin.position.z);
      if (t <= from + 0.001) at.copy(want); else at.lerp(want, 1 - Math.exp(-dt * 26));
      const lift = THREE.MathUtils.lerp(0.3, 0.98, settle), dist = view.wide() * (THREE.MathUtils.lerp(6.2, 5.3, settle) + Math.min(2, Math.max(0, y - 1) * 0.2)), turn = THREE.MathUtils.lerp(0.35, 0, settle);
      camera.position.set(at.x + Math.sin(turn) * Math.cos(lift) * dist, at.y * 0.8 + Math.sin(lift) * dist, at.z + Math.cos(turn) * Math.cos(lift) * dist);
      // Once it lies still, the light slides over it.
      view.scene.environmentRotation.y = 0.75 - 0.72 * smooth((t - time + 0.9) / 1.7);
      view.draw(at);
    };
    let slow = 0;
    const loop = () => {
      if (!layer.isConnected) { view.stop(); return; }
      const real = now(), t = from + real - born, dt = Math.min(0.05, real - before); before = real;
      if (!clock && dt > 0.03 && (slow += 1) === 10) view.lighter(); // a slow phone: a little less sharp, and smooth again
      show(t, dt);
      if (t > hold) return finish();
      if (!done) requestAnimationFrame(loop);
    };
    show(from, 0); view.ready(); // everything is made ready first, so the throw and its sound start together
    const samples = sound.ready?.() ? coinSound(toss, { gold, tail: 1.1 + REVEAL, hop: REVEAL ? [time + 0.3, time + 1.58] : null }) : null;
    if (samples && !still) sound.playSamples(samples, RATE);
    born = before = now(); requestAnimationFrame(loop); layer.style.opacity = "1";
    layer.addEventListener("click", () => { if (now() - born + from > time) finish(); });
    if (!clock) setTimeout(finish, (hold - from + 4) * 1000); // never stuck, even if the phone stops drawing
  });
}
