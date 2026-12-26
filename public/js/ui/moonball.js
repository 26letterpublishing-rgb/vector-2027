// The Full Moon's ball (Jason, 2026-12-25; engine/moon.js): the moon, going through its phases. The same drawing as
// "03 Other Resources/Full Moon Preview.html". The ground's noise and craters come from ui/planetballs.js.
import { PLANET_LOOK } from "./planetballs.js";
// n: which way this spot faces the viewer; p: the spot on the moon; S: the sun as seen; L: the sun, turned with the moon; lit: how full.
export const MOON_LOOK = /* glsl */`${PLANET_LOOK}
float mare(vec3 p, vec3 c, float r){ return smoothstep(r*1.18,r*.72,distance(p,c)); }
vec3 moonLook(vec3 n, vec3 p, vec3 S, vec3 L, float lit){ float w=ef(p*3.), f=ef(p*9.); vec3 k=p+(vec3(en(p*4.),en(p*4.+9.),en(p*4.+17.))-.5)*.20+(vec3(en(p*11.),en(p*11.+5.),en(p*11.+13.))-.5)*.05;
  float m=0.; m=max(m,mare(k,vec3(-0.270,0.550,0.790),0.330)); m=max(m,mare(k,vec3(0.300,0.470,0.830),0.215)); m=max(m,mare(k,vec3(0.470,0.150,0.870),0.250)); m=max(m,mare(k,vec3(0.830,0.290,0.476),0.135)); m=max(m,mare(k,vec3(0.740,-0.060,0.670),0.190)); m=max(m,mare(k,vec3(0.530,-0.270,0.804),0.120)); m=max(m,mare(k,vec3(-0.660,0.220,0.718),0.400)); m=max(m,mare(k,vec3(-0.600,-0.400,0.693),0.140)); m=max(m,mare(k,vec3(-0.250,-0.360,0.899),0.230)); m=max(m,mare(k,vec3(-0.420,-0.100,0.902),0.240)); m=max(m,mare(k,vec3(0.060,0.170,0.984),0.130));
  m=max(m,smoothstep(.075,.04,abs(k.y-.80-.10*k.x*k.x))*smoothstep(.62,.35,abs(k.x))*step(0.,p.z)*.8);
  vec3 c=mix(vec3(.70,.69,.67),vec3(.90,.89,.86),w*.7+f*.35); c=mix(c,vec3(.36,.37,.40)*(.82+.4*f),m*.82);
  // young craters with bright rays: Tycho and Copernicus
  { vec3 t=vec3(-0.140,-0.680,0.720), d=p-t; float l=length(d), an=atan(dot(d,normalize(cross(t,vec3(0.,1.,0.)))),dot(d,normalize(vec3(0.,1.,0.)-t*t.y))); float ray=pow(.5+.5*sin(an*7.+3.*sin(an*2.)+en(p*5.)*2.),5.)*smoothstep(0.75,.05,l)+smoothstep(.10,.03,l)*.8; c=mix(c,vec3(1.,.99,.96),clamp(ray*0.42,0.,1.)); }
  { vec3 t=vec3(-0.330,0.160,0.930), d=p-t; float l=length(d), an=atan(dot(d,normalize(cross(t,vec3(0.,1.,0.)))),dot(d,normalize(vec3(0.,1.,0.)-t*t.y))); float ray=pow(.5+.5*sin(an*7.+3.*sin(an*2.)+en(p*5.)*2.),5.)*smoothstep(0.30,.05,l)+smoothstep(.10,.03,l)*.8; c=mix(c,vec3(1.,.99,.96),clamp(ray*0.29,0.,1.)); }
  float up=1.-.62*m, cr=(craters(p,3.4,L)*.8+craters(p+4.,7.,L)*.8)*up+craters(p+9.,15.,L)*.55; float d=dot(n,S), edge=smoothstep(.9,.1,d);
  float sun=smoothstep(-.045,.10,d+cr*.10*edge)*(.55+.50*pow(max(0.,d),.55)); c*=1.+cr*(.35+.75*edge);
  vec3 o=c*sun*1.05+c*vec3(.115,.145,.21)*(1.-lit*.75)+vec3(.30,.40,.60)*pow(1.-n.z,3.)*.55*(1.-lit); return clamp(o,0.,1.); }`;
// A ball shows a whole cycle in this many seconds.
export const MOON_SECONDS = 24;
export const moonColor = /* glsl */`
  float ma=uT/${MOON_SECONDS}.*6.2831853+2.2, ml=(1.-cos(ma))*.5; vec3 mn=normalize(vNormal), mS=vec3(sin(ma)*.993,sin(ma)*.12,-cos(ma));
  mat3 mm=transpose(mat3(modelViewMatrix)); gl_FragColor=vec4(pow(moonLook(mn,normalize(vP),mS,normalize(mm*mS),ml),vec3(2.2)),1.);`;
export const moonGlow = (t) => (1 - Math.cos((t / MOON_SECONDS) * Math.PI * 2 + 2.2)) / 2;

// The painted picture (the claw machine): a full moon.
export function paintMoon(g, W, H) {
  g.fillStyle = "#d9d8d2"; g.fillRect(0, 0, W, H);
  const spot = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * W, y * H, w * W, h * H, 0, 0, Math.PI * 2); g.fill(); };
  for (let i = 0; i < 40; i += 1) spot((i * 0.381) % 1, 0.08 + ((i * 0.617) % 0.84), 0.006 + (i % 4) * 0.003, 0.012 + (i % 4) * 0.006, i % 3 ? "#bcbbb6" : "#efeee9");
  for (const u of [0.25, 0.75]) for (const [x, y, w, h] of [[-0.05, -0.16, 0.055, 0.1], [0.045, -0.13, 0.035, 0.065], [0.075, -0.03, 0.04, 0.07], [-0.1, 0.0, 0.05, 0.14], [-0.04, 0.12, 0.035, 0.06], [0.115, 0.03, 0.022, 0.05]]) spot(u + x, 0.5 + y, w, h, "#84868c");
}
