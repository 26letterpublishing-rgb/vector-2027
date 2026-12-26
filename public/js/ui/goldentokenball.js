// The Golden Token's ball (Jason, 2026-12-25): "two halves of clear plastic, with a gold arcade token that rattles around
// inside of it", the plastic a tiny bit scratched and foggy. The token is a real disc in a round room (tokenMove); one
// token is simulated for all of these balls. Also in "The Golden Token Preview.html".
export const TOKEN_LOOK = /* glsl */`
uniform mat3 uCoin; uniform vec3 uCoinAt;
const float tkR=.60, tkT=.055;
vec3 tkRoom(vec3 r){ float y=r.y; vec3 c=mix(vec3(.20,.13,.10),vec3(.62,.72,.92),smoothstep(-.5,.9,y)); c+=vec3(1.5,1.42,1.25)*smoothstep(.16,.0,abs(y-.55-.12*r.x))*smoothstep(1.,.2,abs(r.x+.2)); c+=vec3(.75,.6,.5)*smoothstep(.10,.0,abs(y+.32)); c*=.75+.35*sin(r.x*5.+r.y*3.); return c; }
float tkSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
// How high the tkCoin's tkFace is: the rim, a ring of dots, and a V.
float tkFace(vec2 p){ float r=length(p)/tkR, h=smoothstep(.86,.90,r); float a=atan(p.y,p.x), k=6.2831853/28., m=(fract(a/k)-.5)*k; vec2 d=vec2(cos(m),sin(m))*r-vec2(.78,0.); h=max(h,smoothstep(.042,.026,length(d)));
  h=max(h,smoothstep(.018,.0,abs(r-.665)-.008)*.8); float s=min(tkSeg(p,vec2(-.205,.20),vec2(0.,-.215)),tkSeg(p,vec2(.205,.20),vec2(0.,-.215))); return max(h,smoothstep(.062,.040,s)); }
vec3 tkGold(vec3 n, vec3 p, float shade){ vec3 r=reflect(vec3(0.,0.,-1.),n), L=normalize(vec3(-.45,.6,.66)); float d=max(0.,dot(n,L)); vec3 g=vec3(1.,.73,.24); vec3 c=g*(.34+.62*d)*shade+g*tkRoom(r)*.85*(.5+.5*shade)+vec3(1.,.95,.75)*pow(max(0.,dot(r,L)),38.)*1.3; return c; }
vec4 tkCoin(vec2 q){ vec3 o=(vec3(q,2.)-uCoinAt)*uCoin, d=vec3(0.,0.,-1.)*uCoin; float best=1e9; vec3 n=vec3(0.); float sh=1.;
  if(abs(d.z)>1e-4){ float t=(tkT*sign(-d.z)-o.z)/d.z; vec3 h=o+d*t; if(length(h.xy)<tkR){ best=t; float e=.006; vec2 p=h.xy; if(d.z>0.)p.x=-p.x; float f=tkFace(p); vec2 g=vec2(tkFace(p+vec2(e,0.))-tkFace(p-vec2(e,0.)),tkFace(p+vec2(0.,e))-tkFace(p-vec2(0.,e)))/(2.*e)*.020; if(d.z>0.)g.x=-g.x; n=normalize(vec3(-g,sign(-d.z))); sh=.80+.34*f; } }
  float a=dot(d.xy,d.xy), b=dot(o.xy,d.xy), c=dot(o.xy,o.xy)-tkR*tkR, D=b*b-a*c;
  if(a>1e-6&&D>0.){ float t=(-b-sqrt(D))/a; vec3 h=o+d*t; if(abs(h.z)<tkT&&t<best){ best=t; float an=atan(h.y,h.x), w=sin(an*90.); n=normalize(vec3(h.xy/tkR+vec2(-sin(an),cos(an))*cos(an*90.)*.45,0.)); sh=.75+.25*w; } }
  if(best>1e8) return vec4(0.); vec3 N=uCoin*n; return vec4(tkGold(N,vec3(0.),sh),1.); }
// The seam where the two halves meet: x = how much of the tkLip, y = its light.
float tkLip(vec3 p, float w){ return smoothstep(w,w*.45,abs(p.y)); }
// Handled plastic: fine tkScratches, two rubbed patches, and a haze that is a little thicker in places.
float tkH(float n){ n=fract(n*.1031); n*=n+33.33; n*=n+n; return fract(n); }
vec3 tkH3(float n){ return vec3(tkH(n*7.13+1.),tkH(n*3.71+57.3),tkH(n*5.37+141.9))-.5; }
float tkN(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec3 k=vec3(1.,57.,113.); float n=dot(i,k); return mix(mix(mix(tkH(n),tkH(n+1.),f.x),mix(tkH(n+57.),tkH(n+58.),f.x),f.y),mix(mix(tkH(n+113.),tkH(n+114.),f.x),mix(tkH(n+170.),tkH(n+171.),f.x),f.y),f.z); }
float tkScratches(vec3 p){ float s=0.; for(int i=0;i<34;i++){ float f=float(i)*3.1; vec3 k=normalize(tkH3(f)), m=tkH3(f+90.); m=normalize(m-k*dot(m,k)); float d=abs(dot(p,k)-tkH3(f+7.).x*.9+.006*sin(dot(p,m)*9.)), w=.0035+.003*tkH(f+5.); s+=smoothstep(w,w*.2,d)*smoothstep(.88,.985,dot(p,m)+.14*tkH(f+2.)*tkH(f+2.))*(.35+.65*tkH(f+3.)); }
  for(int i=0;i<3;i++){ float f=float(i)*11.+300.; vec3 c=normalize(tkH3(f)), k=tkH3(f+5.); k=normalize(k-c*dot(k,c)); float a=smoothstep(.93,.995,dot(p,c)+.03*tkN(p*9.)); s+=a*smoothstep(.72,.95,tkN(vec3(dot(p,k)*85.,dot(p,cross(k,c))*8.,f)))*.5; } return min(s,1.); }
// q: the spot on the ball as seen; n: which way it faces; pf, pb: the front and the back of the shell there, turning with it.
// Returns color and how solid it is.
vec4 tokenLook(vec2 q, vec3 n, vec3 pf, vec3 pb){ float r=length(q); vec3 L=normalize(vec3(-.45,.6,.66));
  float rim=pow(1.-n.z,2.4); vec4 o=vec4(vec3(.35,.45,.55)*.10,.12);
  float lb=tkLip(pb,.032); o=mix(o,vec4(vec3(.62,.74,.86)*.55,.55),lb*.55);
  // the shadow the tkCoin throws on the back, then the tkCoin (bent a little by the plastic)
  vec4 sh=tkCoin(q*.98+vec2(-.05,.07)); o.rgb*=1.-.55*sh.a; o.a=max(o.a,.35*sh.a);
  vec4 c=tkCoin(q*(1.-.05*r*r)); o=mix(o,c,c.a);
  // the front half of the shell: tint at the edge, the seam, tkScratches of light
  o=mix(o,vec4(.72,.86,.98,1.),rim*.62);
  float lf=tkLip(pf,.036), edge=smoothstep(.012,.0,abs(abs(pf.y)-.030)); o=mix(o,vec4(vec3(.80,.90,1.)*(.55+.45*max(0.,dot(n,L))),1.),lf*.34); o.rgb+=vec3(1.)*edge*.20*(.35+max(0.,dot(n,L)));
  float fog=.35+.65*tkN(pf*2.6+4.)*(.6+.4*tkN(pf*9.)), lit=.55+.45*max(0.,dot(n,L)); o=mix(o,vec4(vec3(.80,.86,.92)*lit,1.),(.12+.15*rim+.06*smoothstep(.55,.95,r))*fog*1.4);
  o=mix(o,vec4(vec3(.90,.95,1.)*lit,1.),tkScratches(pf)*(.20+.42*max(0.,dot(n,L)))); o=mix(o,vec4(vec3(.7,.76,.82),1.),tkScratches(pb)*.10);
  float win=smoothstep(.055,.0,abs(length(q-vec2(.10,-.16))-.93))*smoothstep(.25,.75,dot(normalize(q+1e-4),normalize(vec2(-.62,.78)))) ; float sp=smoothstep(.20,.02,length((n.xy-vec2(-.42,.50))*vec2(1.,1.5))), s2=smoothstep(.13,.02,length((n.xy-vec2(.50,-.55))*vec2(1.2,1.)))*.35;
  float dull=1.-.35*fog; float s=clamp((win*.50+sp*.85+s2)*dull,0.,1.); o=mix(o,vec4(1.),s); o.a=clamp(o.a,0.,1.); return vec4(clamp(o.rgb/max(o.a,.02),0.,1.),o.a); }`;

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.sqrt(dot(a, a));
// Turn three axes by the vector w (its length: how far).
function turn(axes, w) {
  const a = len(w); if (a < 1e-9) return axes;
  const k = mul(w, 1 / a), c = Math.cos(a), s = Math.sin(a);
  const r = axes.map((v) => add(add(mul(v, c), cross(k, v), s), k, dot(k, v) * (1 - c)));
  const x = mul(r[0], 1 / len(r[0])); let y = add(r[1], x, -dot(r[1], x)); y = mul(y, 1 / len(y));
  return [x, y, cross(x, y)];
}
const RADIUS = 0.6, HALF = 0.055, ROOM = 0.955, INERTIA = 0.3 * RADIUS * RADIUS;
export function newToken(rng = Math.random) { return { rng, axes: turn([[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.5, 0.7, 0.2]), at: [0, 0.1, 0], v: [0.6, 0, 0.2], w: [2, 3, 1], kick: 1.2 }; }
function step(t, dt) {
  t.v = add(t.v, [0, -4.1, -3.3], dt); t.at = add(t.at, t.v, dt); t.axes = turn(t.axes, mul(t.w, dt)); t.w = mul(t.w, 1 - 0.35 * dt);
  for (let i = 0; i < 32; i += 1) { // the token's rim against the plastic
    const a = (i / 16) * Math.PI * 2, r = add(add(mul(t.axes[0], Math.cos(a) * RADIUS), t.axes[1], Math.sin(a) * RADIUS), t.axes[2], i < 16 ? HALF : -HALF), x = add(t.at, r), d = len(x);
    if (d <= ROOM) continue;
    const n = mul(x, -1 / d); t.at = add(t.at, n, (d - ROOM) * 0.6);
    const rel = add(t.v, cross(t.w, r)), vn = dot(rel, n); if (vn >= 0) continue;
    const push = (dir, j) => { t.v = add(t.v, dir, j); t.w = add(t.w, cross(r, dir), j / INERTIA); }, ease = (dir) => { const c = cross(r, dir); return 1 + dot(c, c) / INERTIA; };
    const j = (-(1 + (vn < -0.5 ? 0.5 : 0)) * vn) / ease(n); push(n, j);
    let side = add(rel, n, -vn); const sl = len(side); if (sl > 1e-4) { side = mul(side, -1 / sl); push(side, Math.min(sl / ease(side), j * 0.28)); }
  }
}
// Move it by dt seconds. Every second or two the ball gets a shake, and it rattles.
export function tokenMove(t, dt) {
  t.kick -= dt;
  if (t.kick < 0) { const k = 0.75 + t.rng() * 0.4, a = t.rng() * 6.28; t.v = add(t.v, [Math.cos(a) * 1.1 * k, 2.3 * k, 1.7 * k + Math.sin(a) * 0.6 * k]); t.w = add(t.w, [(t.rng() - 0.5) * 11 * k, (t.rng() - 0.5) * 8 * k, (t.rng() - 0.5) * 11 * k]); t.kick = 1.6 + t.rng() * 1.4; }
  for (let i = 0; i < 4; i += 1) step(t, dt / 4);
}

// The painted picture (the claw machine): a token in a gray capsule.
export function paintToken(g, W, H) {
  g.fillStyle = "#33404c"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#8fa3b5"; g.fillRect(0, H * 0.485, W, H * 0.03);
  g.lineCap = "round";
  for (const u of [0.25, 0.75]) {
    const x = u * W, y = H / 2, r = H * 0.25, disc = (c, k) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r * k, 0, Math.PI * 2); g.fill(); };
    disc("#8a5a10", 1.04); disc("#ffcf4a", 1); disc("#d99a22", 0.86); disc("#f2b838", 0.66);
    g.fillStyle = "#ffe08a"; for (let i = 0; i < 20; i += 1) { const a = (i / 20) * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.76, r * 0.045, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = "#8a5a10"; g.lineWidth = r * 0.17; g.beginPath(); g.moveTo(x - r * 0.32, y - r * 0.32); g.lineTo(x, y + r * 0.36); g.lineTo(x + r * 0.32, y - r * 0.32); g.stroke();
  }
}
