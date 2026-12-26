// The Soccer Ball's look (Jason, 2026-12-25; engine/soccerball.js): stitched leather, 12 black and 20 white panels, a little
// dirt. The same drawing as "03 Other Resources/The Soccer Ball Preview.html".
// soccer(n, M): n = which way this spot faces the viewer; M = how the ball is turned.
export const SOCCER_LOOK = /* glsl */`
float skH(vec3 p){ p=fract(p*.3183+vec3(.71,.113,.419)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float skN(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(skH(i),skH(i+vec3(1,0,0)),f.x),mix(skH(i+vec3(0,1,0)),skH(i+vec3(1,1,0)),f.x),f.y),mix(mix(skH(i+vec3(0,0,1)),skH(i+vec3(1,0,1)),f.x),mix(skH(i+vec3(0,1,1)),skH(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 sk_n1,sk_n2; float sk_d1,sk_d2,sk_k1;
void skF(vec3 p, vec3 c, float w, float k){ float d=dot(p,c)*w; if(d>sk_d1){ sk_d2=sk_d1; sk_n2=sk_n1; sk_d1=d; sk_n1=c; sk_k1=k; } else if(d>sk_d2){ sk_d2=d; sk_n2=c; } }
// The 12 black and 20 white panels: which one this spot is on, and how far its nearest seam is.
void skPanels(vec3 p){ sk_d1=sk_d2=-9.; sk_k1=0.; sk_n1=sk_n2=vec3(0.);
  skF(p,vec3(0.00000,0.52573,0.85065),.97415,1.); skF(p,vec3(0.52573,0.85065,0.00000),.97415,1.); skF(p,vec3(0.85065,0.00000,0.52573),.97415,1.); skF(p,vec3(0.00000,0.52573,-0.85065),.97415,1.); skF(p,vec3(0.52573,-0.85065,0.00000),.97415,1.); skF(p,vec3(-0.85065,0.00000,0.52573),.97415,1.); skF(p,vec3(0.00000,-0.52573,0.85065),.97415,1.); skF(p,vec3(-0.52573,0.85065,0.00000),.97415,1.); skF(p,vec3(0.85065,0.00000,-0.52573),.97415,1.); skF(p,vec3(0.00000,-0.52573,-0.85065),.97415,1.); skF(p,vec3(-0.52573,-0.85065,0.00000),.97415,1.); skF(p,vec3(-0.85065,0.00000,-0.52573),.97415,1.);
  skF(p,vec3(0.35682,0.00000,0.93417),1.,0.); skF(p,vec3(0.93417,0.35682,0.00000),1.,0.); skF(p,vec3(0.00000,0.93417,0.35682),1.,0.); skF(p,vec3(0.57735,0.57735,0.57735),1.,0.); skF(p,vec3(0.57735,0.57735,-0.57735),1.,0.); skF(p,vec3(0.35682,0.00000,-0.93417),1.,0.); skF(p,vec3(-0.93417,0.35682,0.00000),1.,0.); skF(p,vec3(0.00000,-0.93417,0.35682),1.,0.); skF(p,vec3(0.57735,-0.57735,0.57735),1.,0.); skF(p,vec3(0.57735,-0.57735,-0.57735),1.,0.); skF(p,vec3(-0.35682,0.00000,0.93417),1.,0.); skF(p,vec3(0.93417,-0.35682,0.00000),1.,0.); skF(p,vec3(0.00000,0.93417,-0.35682),1.,0.); skF(p,vec3(-0.57735,0.57735,0.57735),1.,0.); skF(p,vec3(-0.57735,0.57735,-0.57735),1.,0.); skF(p,vec3(-0.35682,0.00000,-0.93417),1.,0.); skF(p,vec3(-0.93417,-0.35682,0.00000),1.,0.); skF(p,vec3(0.00000,-0.93417,-0.35682),1.,0.); skF(p,vec3(-0.57735,-0.57735,0.57735),1.,0.); skF(p,vec3(-0.57735,-0.57735,-0.57735),1.,0.); }
vec3 soccer(vec3 n, mat3 M){ vec3 p=n*M, L=normalize(vec3(-.45,.62,.64)); skPanels(p);
  float e=(sk_d1-sk_d2)/length(sk_n1-sk_n2), seam=smoothstep(.030,.006,e), puff=smoothstep(.17,.0,e); vec3 across=normalize(sk_n2-sk_n1);
  float grain=skN(p*62.)*.6+skN(p*120.)*.4; vec3 q=p+across*(puff*puff*.30+seam*.22)+(vec3(skN(p*62.+3.),skN(p*62.+9.),skN(p*62.+17.))-.5)*.055; vec3 N=normalize(M*normalize(q));
  float stitch=smoothstep(.55,.75,sin(dot(p,normalize(cross(sk_n1,sk_n2)))*118.))*smoothstep(.034,.026,e)*smoothstep(.012,.020,e);
  float dirt=smoothstep(.52,.80,skN(p*2.3+5.)*.6+skN(p*7.)*.4);
  vec3 c=mix(vec3(.93,.93,.90),vec3(.045,.047,.055),sk_k1); c=mix(c,mix(vec3(.74,.70,.60),vec3(.13,.125,.11),sk_k1),dirt*.34); c*=.95+.10*grain; c=mix(c,vec3(.07,.07,.075),seam*.93); c=mix(c,vec3(.60,.59,.55),stitch*.35);
  float d=max(0.,dot(N,L)), sky=.5+.5*N.y, rim=pow(1.-max(0.,n.z),3.); vec3 r=reflect(vec3(0.,0.,-1.),N);
  return c*(.17+.13*sky+.83*pow(d,.9))+vec3(1.,.98,.94)*(pow(max(0.,dot(r,L)),26.)*(.16+.20*sk_k1))*(1.-seam)+vec3(.45,.60,.85)*rim*(.16+.10*sky)-vec3(.05)*smoothstep(-.2,-.9,n.y); }`;
export const soccerColor = /* glsl */`
  float sa=uT*.55, sc=cos(sa), ss=sin(sa); mat3 sm=mat3(modelViewMatrix); sm=mat3(normalize(sm[0]),normalize(sm[1]),normalize(sm[2]));
  gl_FragColor=vec4(pow(clamp(soccer(normalize(vNormal),sm*mat3(sc,0.,-ss,0.,1.,0.,ss,0.,sc)),0.,1.),vec3(2.2)),1.);`;

// The painted picture (the claw machine). onBall draws a shape on the ball's surface (ui/ballskins.js).
export function paintSoccer(g, W, H, onBall) {
  const PHI = (1 + Math.sqrt(5)) / 2, P = [];
  for (const s of [1, -1]) for (const t of [1, -1]) P.push([0, s, t * PHI], [s, t * PHI, 0], [t * PHI, 0, s]);
  const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const near = (p) => P.filter((q) => q !== p && Math.hypot(...p.map((x, i) => x - q[i])) < 2.1);
  g.fillStyle = "#ecebe5"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#17181b";
  for (const p of P) {
    const c = unit(p), x = unit(cross(c, Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), y = cross(c, x), around = (v) => Math.atan2(dot(v, y), dot(v, x));
    onBall(g, W, H, near(p).map((q) => unit(mix(p, q, 1 / 3))).sort((a, b) => around(a) - around(b)));
    for (const q of near(p)) {
      if (P.indexOf(q) < P.indexOf(p)) continue;
      const side = unit(cross(p, q)).map((v) => v * 0.014);
      for (let i = 0; i < 4; i += 1) {
        const a = unit(mix(p, q, 1 / 3 + i / 12)), b = unit(mix(p, q, 1 / 3 + (i + 1) / 12));
        onBall(g, W, H, [a.map((v, k) => v - side[k]), b.map((v, k) => v - side[k]), b.map((v, k) => v + side[k]), a.map((v, k) => v + side[k])]);
      }
    }
  }
}
