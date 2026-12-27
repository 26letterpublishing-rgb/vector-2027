// Telepathy's ball (Jason, 2026-12-26; engine/secretballs.js): the Golden Token's plastic ball with a jelly brain inside. The
// brain sits on springs (brainMove); one brain is simulated for all of these balls. Also in "Secret Balls Preview.html".
import { TOKEN_LOOK } from "./goldentokenball.js";
const BRAIN = /* glsl */`
uniform mat3 uBrain; uniform vec3 uBrainAt, uJelly; uniform float uT;
float bkEl(vec3 p, vec3 r){ float a=length(p/r), b=length(p/(r*r)); return a*(a-1.)/b; }
float bkSm(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
// jelly: the top lags behind the bottom, and it squashes
vec3 bkJel(vec3 l){ float y=l.y+.34; l.xz-=uJelly.xz*y*(.8+y); l.y*=1.+uJelly.y*.5; l.xz*=1.-uJelly.y*.22; return l; }
float bkSmoothB(vec3 l){ vec3 h=vec3(abs(l.x),l.yz); float d=bkEl(h-vec3(.195,.035,.0),vec3(.215,.335,.50)); d=bkSm(d,bkEl(h-vec3(.255,-.13,.10),vec3(.165,.18,.29)),.05); d=min(d,bkEl(l-vec3(0.,-.265,-.31),vec3(.25,.13,.17))); return min(d,bkEl(l-vec3(0.,-.33,-.13),vec3(.075,.19,.085))); }
// the folds: worms that wander over the surface
float bkFolds(vec3 l){ bool back=l.z<-.12&&l.y<-.17&&abs(l.x)<.27; if(back) return .5*smoothstep(.55,.05,abs(sin(l.y*58.+l.z*10.))); if(l.y<-.25&&abs(l.x)<.09) return 0.;
  vec3 q=vec3(abs(l.x)+(l.x>0.?.0:3.1),l.yz)*17.; q+=1.35*sin(q.yzx*.50+vec3(0.,1.7,3.1)); q+=.55*sin(q.zxy*1.25+1.3); float g=dot(sin(q),cos(q.yzx)); return smoothstep(.60,.0,abs(g)); }
float bkMap(vec3 p){ vec3 l=bkJel((p-uTurn*uBrainAt)*(uTurn*uBrain))/1.16; float d=bkSmoothB(l); if(d<.05) d+=.021*bkFolds(l); return d*.80; }
vec4 bkBrain(vec2 q){ vec3 o=vec3(q,1.05), d=vec3(0.,0.,-1.); if(length(q-(uTurn*uBrainAt).xy)>.86) return vec4(0.); float t=0., m=1e3; for(int i=0;i<46;i++){ float h=bkMap(o+d*t); if(h<.0018||t>2.1) break; m=min(m,h); t+=h; } if(t>2.05) return vec4(0.);
  vec3 p=o+d*t; vec2 e=vec2(.006,-.006); vec3 n=normalize(e.xyy*bkMap(p+e.xyy)+e.yyx*bkMap(p+e.yyx)+e.yxy*bkMap(p+e.yxy)+e.xxx*bkMap(p+e.xxx));
  vec3 l=bkJel((p-uTurn*uBrainAt)*(uTurn*uBrain))/1.16; float f=bkFolds(l), wide=bkSmoothB(l); vec3 L=normalize(vec3(-.45,.6,.66)); float df=dot(n,L), wrap=clamp(df*.6+.4,0.,1.);
  // light soaks through the thin parts
  float thick=0.; for(int i=1;i<5;i++){ thick+=max(0.,-bkSmoothB(bkJel((p-L*(-.07)*float(i)-n*.03-uTurn*uBrainAt)*(uTurn*uBrain))/1.16)); } float through=exp(-thick*4.2);
  vec3 deep=vec3(.62,.11,.27), skin=vec3(1.,.60,.66); vec3 c=mix(skin,deep,f*.72); c*=.36+.70*wrap; c+=vec3(1.,.25,.34)*through*.42; c=mix(c,c*vec3(.92,.72,.98)+vec3(.05,.0,.08),smoothstep(.2,-.45,l.y)*.6); c+=vec3(.55,.25,.85)*pow(1.-max(0.,n.z),2.5)*.55;
  c+=vec3(.50,.20,.95)*(.10+.10*sin(uT*1.7+l.z*7.))*f; vec3 r=reflect(d,n); float s=pow(max(0.,dot(r,L)),46.)*1.0+pow(max(0.,dot(r,normalize(vec3(.55,.25,.8)))),22.)*.22; c+=vec3(1.,.93,.95)*s; return vec4(clamp(c,0.,1.),.90+.08*wrap); }
`;
// The token's capsule, with the brain where the token was.
export const BRAIN_LOOK = TOKEN_LOOK.replace("vec4 tokenLook(", () => `${BRAIN}vec4 brainLook(`)
  .replace("vec4 sh=tkCoin(q*.98+vec2(-.05,.07));", "vec4 sh=vec4(0.);").replace("tkCoin(q*(1.-.05*r*r))", "bkBrain(q*(1.-.05*r*r))");

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.sqrt(dot(a, a));
function turn(axes, w) {
  const a = len(w); if (a < 1e-9) return axes;
  const k = mul(w, 1 / a), c = Math.cos(a), s = Math.sin(a);
  const r = axes.map((v) => add(add(mul(v, c), cross(k, v), s), k, dot(k, v) * (1 - c)));
  const x = mul(r[0], 1 / len(r[0])); let y = add(r[1], x, -dot(r[1], x)); y = mul(y, 1 / len(y));
  return [x, y, cross(x, y)];
}
const HOME = [0, -0.2, 0], UP = [0, Math.cos(0.3), Math.sin(0.3)];
export function newBrain(rng = Math.random) { return { rng, axes: turn(turn([[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0, -0.95, 0]), [0.3, 0, 0]), w: [0, 0.25, 0], at: [...HOME], v: [0, 0, 0], j: [0, 0, 0], jv: [0, 0, 0], kick: 1.4 }; }
// Move it by dt seconds; every few seconds the ball gets a shake and the jelly wobbles.
export function brainMove(b, dt) {
  b.kick -= dt;
  if (b.kick < 0) {
    const k = 0.55 + b.rng() * 0.4, a = b.rng() * 6.28, r = () => b.rng() - 0.5;
    b.v = add(b.v, [Math.cos(a) * 1.3 * k, 1.5 * k, Math.sin(a) * 0.8 * k]); b.jv = add(b.jv, [-Math.cos(a) * 7 * k, 5 * k, -Math.sin(a) * 7 * k]);
    b.w = add(b.w, [r() * 2.5 * k, r() * 4 * k, r() * 2 * k]); b.kick = 2.2 + b.rng() * 1.8;
  }
  for (let i = 0; i < 4; i += 1) {
    const h = dt / 4;
    b.v = add(b.v, add(mul(add(HOME, b.at, -1), 46), b.v, -3.6), h); b.at = add(b.at, b.v, h);
    b.jv = add(add(b.jv, add(mul(b.j, -190), b.jv, -4.6), h), [-b.v[0] * 26, b.v[1] * 10, -b.v[2] * 26], h);
    b.j = add(b.j, b.jv, h).map((x) => Math.max(-0.42, Math.min(0.42, x)));
    const out = add(b.at, [0, 0.1, 0]), d = len(out); if (d > 0.24) { b.at = add(mul(out, 0.24 / d), [0, -0.1, 0]); b.v = mul(b.v, 0.75); }
  }
  const e = Math.min(1, 0.9 * dt); b.w = add(mul(b.w, 1 - e), [0, 0.34, 0], e);
  b.axes = turn(b.axes, mul(b.w, dt)); b.axes = turn(b.axes, mul(cross(b.axes[1], UP), Math.min(1, 2.2 * dt))); // it rights itself
}
// The wobble, turned with the brain (what the shader wants).
export const brainJelly = (b) => { const l = b.axes.map((a) => dot(a, [b.j[0], 0, b.j[2]])); return [l[0], b.j[1], l[2]]; };

// The painted picture (the claw machine): a brain in a gray capsule.
export function paintBrain(g, W, H) {
  g.fillStyle = "#2c2f3d"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#8fa3b5"; g.fillRect(0, H * 0.485, W, H * 0.03);
  for (const u of [0.25, 0.75]) {
    const x = u * W, y = H * 0.52, r = H * 0.24, blob = (dx, dy, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + dx * r, y + dy * r, rx * r, ry * r, 0, 0, Math.PI * 2); g.fill(); };
    blob(0.05, 0.75, 0.16, 0.42, "#e07a90"); blob(0.45, 0.62, 0.42, 0.26, "#d96a86"); blob(-0.42, 0, 0.62, 0.72, "#ff9fb0"); blob(0.42, 0, 0.62, 0.72, "#ff9fb0");
    g.strokeStyle = "#b8405f"; g.lineCap = "round"; g.lineWidth = r * 0.09;
    g.beginPath(); g.moveTo(x, y - r * 0.68); g.lineTo(x, y + r * 0.6); g.stroke();
    for (const s of [-1, 1]) for (const [a, b, c, d] of [[0.2, -0.42, 0.62, -0.3], [0.25, -0.05, 0.85, -0.05], [0.2, 0.32, 0.66, 0.38]]) { g.beginPath(); g.moveTo(x + s * a * r, y + b * r); g.quadraticCurveTo(x + s * (a + c) * 0.5 * r, y + (b - 0.24) * r, x + s * c * r, y + d * r); g.stroke(); }
  }
}
