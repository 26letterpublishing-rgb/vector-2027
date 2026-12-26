// The seven other planets' balls (Jason, 2026-12-25; engine/planets.js): the shader that draws each one, turning in sunlight that
// stays still, and a simple painted map for places without shaders. The same drawing as "03 Other Resources/The Planets Preview.html".
// A planet's number: 1 Mercury, 2 Venus, 4 Mars, 5 Jupiter, 6 Saturn, 7 Uranus, 8 Neptune.
export const PLANET_LOOK = /* glsl */`
float eh(vec3 p){ p=fract(p*.3183+vec3(.71,.113,.419)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float en(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(eh(i),eh(i+vec3(1,0,0)),f.x),mix(eh(i+vec3(0,1,0)),eh(i+vec3(1,1,0)),f.x),f.y),mix(mix(eh(i+vec3(0,0,1)),eh(i+vec3(1,0,1)),f.x),mix(eh(i+vec3(0,1,1)),eh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float ef(vec3 p){ return en(p)*.5+en(p*2.1+3.)*.27+en(p*4.3+7.)*.15+en(p*8.7+1.)*.08; }
// Craters: x = light or dark from the bowl and its rim. L: the sun, turned with the ground.
float craters(vec3 p, float s, vec3 L){ vec3 q=p*s, i=floor(q); float o=0.;
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){ vec3 g=i+vec3(float(a),float(b),float(c)); vec3 k=g+.5+(vec3(eh(g),eh(g+7.),eh(g+13.))-.5)*.7, d=q-k; float R=.2+.28*eh(g+21.), l=length(d)/R;
    if(l<1.35){ float side=dot(d/(R*max(l,.05)),L); o+=(l<1.?-side*smoothstep(.15,.95,l)*.42-.10*(1.-l):side*(1.35-l)/.35*.30+.10*(1.35-l)/.35); } }
  return o; }
float gauss(float x, float w){ return exp(-x*x/(w*w)); }
// p: the spot on the planet (it turns); n: which way it faces the viewer; Lp: the sun, turned with p; kind: 1 Mercury ... 8 Neptune.
vec3 planetLook(vec3 p, vec3 n, vec3 Lp, float t, float kind){
  vec3 c, air=vec3(0.), L=normalize(vec3(-.45,.5,.74)); float lat=p.y, lon=atan(p.z,-p.x), d=clamp(dot(n,L),0.,1.), gloss=0.;
  if(kind<1.5){ c=mix(vec3(.34,.31,.29),vec3(.66,.60,.54),ef(p*3.)); c*=1.+craters(p,3.2,Lp)+.8*craters(p+4.,6.5,Lp)+.5*craters(p+9.,13.,Lp); c+=vec3(.25,.23,.2)*pow(max(0.,ef(p*9.)-.55),1.)*1.2; air=vec3(.22,.20,.18)*.5; }
  else if(kind<2.5){ vec3 q=vec3(p.x*cos(t*.06)-p.z*sin(t*.06),p.y,p.x*sin(t*.06)+p.z*cos(t*.06)); float w=ef(q*vec3(1.6,3.4,1.6)+1.3*vec3(en(q*2.),en(q*2.+5.),en(q*2.+9.))), v=.5+.5*sin(lat*9.+abs(sin(lon))*1.8+w*7.); c=mix(vec3(.80,.52,.22),vec3(.99,.90,.66),clamp(w*.9+v*.35-.05,0.,1.)); c=mix(c,vec3(1.,.96,.82),smoothstep(.62,.9,w+v*.12)); air=vec3(1.,.80,.42); }
  else if(kind<4.5){ float w=ef(p*2.4), f=ef(p*8.); c=mix(vec3(.62,.27,.13),vec3(.90,.52,.28),f*.7+w*.4); c=mix(c,vec3(.30,.14,.10),smoothstep(.50,.66,ef(p*2.1+11.))*.8); c*=1.+.35*craters(p,4.6,Lp)+.2*craters(p+3.,9.,Lp);
    float sc=lat+.12+.05*sin(lon*5.)+.03*(en(p*9.)-.5); c=mix(c,vec3(.20,.07,.05),gauss(sc,.028)*smoothstep(.95,.5,abs(lon-1.45))*.95); c=mix(c,vec3(.97,.96,.95),smoothstep(.90,.93,lat+.05*(f-.5))+smoothstep(.93,.96,-lat+.05*(f-.5))); air=vec3(.95,.55,.35)*.8; }
  else if(kind<5.5){ float dr=sin(lat*16.)*.04*t; vec3 q=vec3(p.x*cos(dr)-p.z*sin(dr),p.y,p.x*sin(dr)+p.z*cos(dr)); float w=ef(q*vec3(3.,7.,3.)+vec3(en(q*6.)*1.2)), y=lat+(w-.5)*.085;
    float b=.5+.5*sin(y*19.+1.2*sin(y*7.)); c=mix(vec3(.66,.40,.24),vec3(.97,.91,.80),smoothstep(.25,.75,b)); c=mix(c,vec3(.86,.62,.40),gauss(y-.17,.06)*.8); c=mix(c,vec3(.55,.30,.19),gauss(y+.17,.055)*.75); c=mix(c,vec3(.58,.52,.50),smoothstep(.62,.95,abs(lat))*.75); c*=.86+.3*w;
    vec2 s=vec2((lon-1.75)*.95,lat+.36); float r=length(s*vec2(1./.27,1./.145)), an=atan(s.y*1.9,s.x); float sw=.5+.5*sin(r*9.-an*2.+t*.5); c=mix(c,vec3(.97,.90,.80),smoothstep(1.4,1.05,r)); c=mix(c,mix(vec3(.74,.25,.14),vec3(.88,.42,.25),sw),smoothstep(1.03,.9,r)); air=vec3(.95,.78,.58)*.6; }
  else if(kind<6.5){ float y=lat+(ef(p*vec3(2.,7.,2.))-.5)*.035, b=.5+.5*sin(y*23.+sin(y*9.)); c=mix(vec3(.80,.64,.41),vec3(.96,.87,.67),b); c=mix(c,vec3(.70,.60,.46),smoothstep(.7,.98,lat)*.7); air=vec3(.98,.86,.62)*.6; }
  else if(kind<7.5){ float y=lat+(ef(p*vec3(1.5,4.,1.5))-.5)*.05; c=mix(vec3(.52,.80,.84),vec3(.67,.90,.92),.5+.5*sin(y*7.)); c=mix(c,vec3(.86,.97,.97),smoothstep(.45,1.,lat)*.75); c+=vec3(.12)*smoothstep(.55,.8,ef(p*vec3(1.6,9.,1.6)+4.)); air=vec3(.65,.95,1.); gloss=.12; }
  else { vec3 q=vec3(p.x*cos(t*.05)-p.z*sin(t*.05),p.y,p.x*sin(t*.05)+p.z*cos(t*.05)); float y=lat+(ef(q*vec3(2.,6.,2.))-.5)*.09, b=.5+.5*sin(y*11.); c=mix(vec3(.08,.20,.66),vec3(.20,.46,.94),b*.6+.4*ef(q*3.)); vec2 s=vec2(lon-1.6,lat+.30); float r=length(s*vec2(1./.30,1./.13)); c=mix(c,vec3(.04,.09,.38),smoothstep(1.1,.6,r)*.9);
    float k=smoothstep(.52,.80,ef(q*vec3(1.3,11.,1.3)+vec3(0.,en(q*2.)*1.5,0.)))*smoothstep(.35,.6,en(q*1.7+5.)); c=mix(c,vec3(.93,.97,1.),k*.75+gauss(r-1.15,.12)*step(s.y,-.02)*.7); air=vec3(.30,.55,1.); gloss=.12; }
  float sun=.10+1.06*pow(d,.8), rim=pow(1.-max(0.,n.z),2.6); return c*sun*(1.-rim*.3)+air*rim*(.12+.75*d)+vec3(1.)*gloss*pow(max(0.,dot(reflect(-L,n),vec3(0.,0.,1.))),14.);
}
// Rings: x = how far out (1 = the planet's edge). rgb and how solid.
vec4 ringLook(float r, float kind){
  if(kind>6.5) return vec4(.80,.92,.95,clamp(gauss(r-1.36,.022)*.4+gauss(r-1.45,.018)*.3+gauss(r-1.56,.034)*.85,0.,1.));
  if(r<1.22||r>2.15) return vec4(0.); float f=en(vec3(r*38.,3.,1.))*.5+en(vec3(r*95.,7.,2.))*.5; vec3 c=mix(vec3(.62,.51,.38),vec3(.97,.88,.70),f);
  float a=(r<1.48?.32:r<1.86?.95:.72)*(.62+.45*f); a*=1.-.96*gauss(r-1.895,.032); a*=1.-.7*gauss(r-2.09,.010); return vec4(c,clamp(a*smoothstep(1.22,1.26,r)*smoothstep(2.15,2.12,r),0.,1.));
}`;
// Saturn and Uranus have rings: their ball is bigger and clear, with the planet and its rings drawn inside it.
export const RINGED = (k) => k === 6 || k === 7;
export const planetColor = (k) => /* glsl */`
  mat3 mv=transpose(mat3(modelViewMatrix)); float sp=uT*${k === 5 ? ".5" : "-.35"}; mat3 R=mat3(cos(sp),0.,-sin(sp),0.,1.,0.,sin(sp),0.,cos(sp)); vec3 L=normalize(vec3(-.45,.5,.74)), vn=normalize(vNormal);
  ${RINGED(k) ? `vec2 q=vn.xy*${k === 6 ? "1.72" : "1.62"}; float r2=dot(q,q), l=sqrt(r2), al=smoothstep(1.,.96,r2); vec3 up=normalize(mat3(modelViewMatrix)*vec3(0.,1.,0.)), n=vec3(q,sqrt(max(0.,1.-r2)))/max(1.,l); vec4 o=vec4(0.);
  float nz=abs(up.z)<.02?.02:up.z, z=-dot(up.xy,q)/nz; vec3 h=vec3(q,z); vec4 ring=ringLook(length(h)*${k === 6 ? "1.26" : "1."},${k}.); float b=dot(h,L), s=length(h-L*b); ring.rgb*=.2+.87*(b<0.?smoothstep(.97,1.03,s):1.);
  if(al>0.){ vec3 c=planetLook(normalize(R*mv*n),n,normalize(R*mv*L),uT,${k}.); ${k === 6 ? "float u=-dot(up,n)/dot(up,L); if(u>0.) c*=1.-.6*ringLook(length(n+L*u)*1.26,6.).a;" : ""} o=vec4(clamp(c,0.,1.)*al,al); }
  o=z>0.?vec4(ring.rgb*ring.a,ring.a)+o*(1.-ring.a):o+vec4(ring.rgb*ring.a,ring.a)*(1.-o.a);
  if(o.a<.06) discard;
  gl_FragColor=vec4(pow(clamp(o.rgb/max(o.a,.001),0.,1.),vec3(2.2)),o.a);`
  : `gl_FragColor=vec4(pow(clamp(planetLook(normalize(R*vP),vn,normalize(R*normalize(mv*L)),uT,${k}.),0.,1.),vec3(2.2)),1.);`}`;

// The painted maps: bands from top to bottom, then spots { x, y, w, h, color } in parts of the map.
const MAPS = {
  1: { bands: ["#8d837a", "#75695f", "#94897f", "#6b6058"], spots: Array.from({ length: 26 }, (_, i) => [(i * 0.381) % 1, 0.12 + ((i * 0.617) % 0.76), 0.018 + (i % 4) * 0.007, 0.036 + (i % 4) * 0.014, i % 3 ? "#5a5049" : "#a89d92"]) },
  2: { bands: ["#f7e3a6", "#e0ac52", "#f4d98f", "#d99c46", "#f7e6b4", "#dfa94f"] },
  4: { bands: ["#f4efe9", "#c96a3a", "#b9552c", "#cf7440", "#a94a28", "#f4efe9"], spots: [[0.2, 0.45, 0.1, 0.08, "#5e2a1c"], [0.55, 0.6, 0.13, 0.07, "#5e2a1c"], [0.8, 0.38, 0.07, 0.09, "#5e2a1c"]] },
  5: { bands: ["#8c7a72", "#f3e4cc", "#a5643c", "#f7ead2", "#dca066", "#f5e6cc", "#8c4d30", "#f0dfc4", "#a5643c", "#8c7a72"], spots: [[0.25, 0.66, 0.075, 0.075, "#f6e6cf"], [0.25, 0.66, 0.06, 0.055, "#c4502e"]] },
  6: { bands: ["#b39a75", "#f3deac", "#cfa56a", "#f0d7a0", "#d6b077", "#f3deac", "#c79c62"] },
  7: { bands: ["#dff8f8", "#a9e4e8", "#92d5da", "#a5e2e6", "#86cbd2"] },
  8: { bands: ["#1b45b8", "#3672e8", "#1f4fc6", "#3f7ff0", "#173a9e"], spots: [[0.25, 0.6, 0.075, 0.07, "#0b1a66"], [0.62, 0.42, 0.09, 0.012, "#e8f3ff"], [0.75, 0.7, 0.07, 0.01, "#e8f3ff"]] },
};
export function paintPlanet(g, W, H, k) {
  const { bands, spots = [] } = MAPS[k], s = g.createLinearGradient(0, 0, 0, H);
  bands.forEach((c, i) => s.addColorStop(i / (bands.length - 1), c));
  g.fillStyle = s; g.fillRect(0, 0, W, H);
  for (const [x, y, w, h, c] of spots) { g.fillStyle = c; g.beginPath(); g.ellipse(x * W, y * H, w * W, h * H, 0, 0, Math.PI * 2); g.fill(); }
}
