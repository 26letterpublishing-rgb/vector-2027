// The Solar Eclipse's ball (Jason, 2026-12-26; engine/eclipse.js): a black moon crosses a burning sun, and the corona flares out
// while it's dark. It always faces the viewer; turned by hand (uTurn, ui/ballclose.js) the moon swings around the sun. The same drawing as "03 Other Resources/Solar Eclipse Preview.html".
export const ECLIPSE_LOOK = /* glsl */`
float ecH(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ecN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ecH(i),ecH(i+vec2(1.,0.)),f.x),mix(ecH(i+vec2(0.,1.)),ecH(i+vec2(1.,1.)),f.x),f.y); }
float ecF(vec2 p){ return ecN(p)*.5+ecN(p*2.1+7.)*.3+ecN(p*4.3+13.)*.2; }
// q: across the ball, -1 to 1 (the sun is .54 wide of it, the rest is the corona's room). Color, and how solid it is.
const float EC_S=.54, EC_SECONDS=18.;
float ecMoon(float t){ float k=fract(t/EC_SECONDS+.45); return k<.32?mix(-1.3,-.03,sin(k/.32*1.5708)):k<.76?mix(-.03,.03,(k-.32)/.44):mix(.03,1.3,1.-cos((k-.76)/.24*1.5708)); }
vec4 eclipseLook(vec2 q, float t){
  float x0=ecMoon(t), r=length(q); vec3 m3=uTurn*vec3(x0,x0*.28,.95); vec2 mo=m3.xy; float x=length(mo)/1.0385+3.*smoothstep(.0,-.2,m3.z), md=length(q-mo)+step(m3.z,0.)*3., total=1.-smoothstep(.02,.075,abs(x));
  float a=atan(q.y,q.x), px=.012; vec2 d=q/max(r,1e-4);
  // the corona: long streamers that turn, breathe, and flow outward
  float o=max(0.,r-EC_S), breath=1.+.13*sin(t*1.3)+.07*sin(t*2.9+1.), wide=ecN(d*2.1+vec2(t*.17,3.-t*.08)), rays=ecF(d*13.+vec2(-t*.20,t*.13)), flow=ecN(d*17.+vec2(o*4.-t*.9,t*.25));
  float reach=(.13+.40*wide*wide+.05*(1.-abs(d.y)))*breath, c=exp(-o/reach)*(.12+1.0*rays*rays*1.7)*(.62+.6*flow)*breath+exp(-o*5.)*.15*breath;
  float edge=smoothstep(1.,.72,r); c*=edge*(.10+.90*total); float warm=exp(-o*7.)*(1.-total)*(1.-smoothstep(.0,1.,1.-abs(x)*1.1))*edge;
  vec3 col=mix(vec3(1.,.93,.80),vec3(.62,.78,1.),smoothstep(0.,.34,o))*c*1.25; float al=clamp(c*1.15,0.,1.); col+=vec3(1.,.55,.16)*warm*.8; al=max(al,warm*.7);
  // red flames at the sun's edge, only in the dark
  float fl=exp(-o*48.)*smoothstep(.54,.8,ecN(d*5.+t*.11))*total*1.8; col+=vec3(1.,.25,.3)*fl; al=max(al,clamp(fl,0.,1.));
  // the sun
  float sun=smoothstep(EC_S+px,EC_S-px,r), mu=sqrt(max(0.,1.-(r/EC_S)*(r/EC_S))), g=ecF((vec3(q,mu*EC_S)*uTurn).xy*9.+vec2(t*.1,-t*.06));
  vec3 s=mix(vec3(1.,.36,.03),vec3(1.,.86,.36),clamp(mu*.75+g*.5-.08,0.,1.)); s+=vec3(.5,.35,.12)*smoothstep(.62,.8,g);
  col=mix(col,s,sun); al=max(al,sun);
  // the moon: black, and only seen against something bright
  float moon=smoothstep(EC_S*1.03+px,EC_S*1.03-px,md); vec3 dark=vec3(.008,.009,.014)+vec3(.03,.035,.05)*ecF(q*6.+4.)*total;
  float hide=moon*max(sun,step(r,EC_S*1.03)); col=mix(col,dark,hide);
  // the diamond ring, just before and just after
  float ring=exp(-abs(md-EC_S*1.03)*60.)*smoothstep(.12,.03,abs(x)); col+=vec3(1.,.95,.85)*ring*.7*step(.0,r-.3); al=max(al,ring*.7);
  float bead=smoothstep(.030,.045,abs(x))*smoothstep(.13,.06,abs(x)); vec2 at=-mo/max(length(mo),1e-4)*EC_S; float l=length(q-at);
  float fx=bead*(exp(-l*22.)*1.6+exp(-l*7.)*.55+.5*exp(-abs(q.y-at.y)*70.)*exp(-abs(q.x-at.x)*5.)+.35*exp(-abs(q.x-at.x)*70.)*exp(-abs(q.y-at.y)*7.))*edge; col+=vec3(1.,.97,.9)*fx; al=clamp(max(al,fx),0.,1.);
  return vec4(clamp(col,0.,1.),al); }`;
export const eclipseColor = /* glsl */`
  vec4 ek=eclipseLook(normalize(vNormal).xy,uT); if(ek.a<.004) discard; gl_FragColor=vec4(pow(ek.rgb,vec3(2.2)),ek.a);`;
export const eclipseGlow = (t) => 1 + 0.16 * Math.sin(t * 1.3) + 0.08 * Math.sin(t * 2.9 + 1);

// The painted picture (the claw machine): fully dark, with its ring of light.
export function paintEclipse(g, W, H, disc) {
  g.fillStyle = "#0a0f1c"; g.fillRect(0, 0, W, H);
  for (const x of [W / 4, (W * 3) / 4]) { for (const [r, c] of [[100, "#3a3324"], [84, "#a08a5a"], [72, "#ffe9b8"], [66, "#ffffff"]]) { g.fillStyle = c; disc(g, x, H / 2, r); } g.fillStyle = "#020204"; disc(g, x, H / 2, 61); }
}
