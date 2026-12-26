// The 26letterpublishing ball (Jason, 2026-12-26; engine/secretballs.js): glossy black, the 26 Letter Publishing logo in white,
// on both sides. The mark is img/26-letter-mark.svg.
export const LOGO_PATH = "M-0.8 0.0L0.0 -0.4L0.7 0.0L38.7 38.0L33.0 39.5L30.0 39.6L17.0 42.6L8.0 45.6L0.0 48.8L-0.9 48.0ZM369.5 3.0L370.0 2.6L371.2 3.0L371.0 45.0L367.7 40.0L361.0 27.8L360.0 27.6L345.5 34.0L335.0 39.3L333.0 40.1L333.6 39.0ZM369.6 84.0L371.0 83.8L371.2 85.0L371.0 150.0L362.0 142.8L357.0 139.6L351.0 136.5L339.0 132.6L334.0 131.6L325.8 131.0L322.0 130.7L317.0 131.0L306.0 132.7L305.6 132.0L315.0 121.3L328.0 108.6L341.0 98.7L353.0 91.5L363.0 86.6ZM35.5 91.0L41.0 90.4L52.0 90.5L56.0 91.6L62.0 94.6L66.2 98.0L69.3 103.0L70.5 108.0L70.3 113.0L65.3 127.0L60.3 137.0L51.3 153.0L33.4 182.0L14.4 210.0L0.3 230.0L-0.7 230.0L-0.8 108.0L-0.6 107.0L2.0 104.6L14.0 97.7L27.0 92.8ZM126.6 127.0L127.0 126.6L128.0 127.3L186.0 185.3L187.0 185.5L231.0 141.5L232.0 140.6L232.4 141.0L227.6 152.0L224.7 160.0L221.7 170.0L219.6 179.0L217.7 190.0L217.4 196.0L216.6 200.0L216.5 215.0L216.0 215.5L187.0 186.4L186.0 186.4L170.5 202.0L114.0 258.4L107.0 259.5L95.0 259.6L49.0 259.6L47.7 259.0L70.3 228.0L91.2 197.0L103.3 178.0L111.2 164.0L119.5 147.0L124.2 135.0ZM303.0 177.0L310.0 176.7L317.0 177.7L321.0 178.8L328.0 181.7L334.0 185.5L337.0 188.0L343.5 195.0L347.3 201.0L350.5 209.0L352.3 219.0L352.3 224.0L351.3 231.0L349.5 237.0L345.5 245.0L341.0 251.0L334.0 257.5L328.0 261.3L320.0 264.5L312.0 266.0L305.0 266.3L298.0 265.3L294.0 264.2L287.0 261.3L282.0 258.2L278.0 255.0L271.5 248.0L267.7 242.0L264.5 234.0L262.7 224.0L262.7 219.0L263.7 212.0L265.5 206.0L269.5 198.0L274.0 192.0L281.0 185.5L287.0 181.7L295.0 178.5ZM369.8 291.0L371.0 290.5L371.2 292.0L371.2 369.0L370.0 369.5L344.5 344.0L316.6 316.0L317.0 315.6L327.0 314.3L335.0 312.3L348.0 307.2L358.0 301.4L363.0 297.5ZM-0.8 313.0L0.0 312.4L59.0 312.4L59.5 313.0L30.0 342.5L0.0 372.5L-0.8 372.0Z";
export const logoSVG = (cls = "") => `<svg viewBox="-2 -2 375 412" class="${cls}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${LOGO_PATH}"/><text x="185" y="405" text-anchor="middle" textLength="371" lengthAdjust="spacingAndGlyphs" font-family="Arial,Helvetica,sans-serif" font-size="37" fill="currentColor">LETTER PUBLISHING</text></svg>`;
// n: which way this spot faces the viewer; p: the spot on the ball.
export const LOGO_LOOK = /* glsl */`
uniform sampler2D uLogo;
float lgWin(vec3 r, vec3 c, float w, float h){ vec3 x=normalize(cross(vec3(0.,1.,0.),c)), y=cross(c,x); float k=dot(r,c); if(k<=0.) return 0.; vec2 q=vec2(dot(r,x),dot(r,y))/k; q.y+=q.x*q.x*.35; return smoothstep(w,w-.05,abs(q.x))*smoothstep(h,h-.05,abs(q.y)); }
vec3 logoLook(vec3 n, vec3 p){ vec3 L=normalize(vec3(-.45,.6,.66)); float s=p.z<0.?-1.:1.; float a=acos(clamp(abs(p.z),0.,1.)); vec2 k=normalize(p.xy+1e-6)*a; k.x*=s; vec2 u=k/1.72+.5; float m=(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)?texture2D(uLogo,u).r:0.;
  float d=max(0.,dot(n,L)); vec3 c=mix(vec3(.012,.013,.017)+vec3(.05,.055,.07)*d,vec3(.95,.96,.97)*(.74+.26*d),m); vec3 e=reflect(vec3(0.,0.,-1.),n); float fr=.05+.75*pow(1.-n.z,4.);
  c+=vec3(1.)*lgWin(e,normalize(vec3(-.60,.80,.10)),.36,.22)*.55*(1.-.8*m); c+=vec3(.55,.68,.9)*fr*(.35+.35*n.y)+vec3(1.)*pow(max(0.,dot(e,normalize(vec3(.6,-.55,.5)))),30.)*.14; return clamp(c,0.,1.); }`;

// Draws the logo in white, w wide, centered on x, y.
export function drawLogo(g, x, y, w) {
  const k = w / 375; g.save(); g.translate(x - w / 2, y - (412 * k) / 2); g.scale(k, k); g.translate(2, 2);
  g.fillStyle = "#fff"; g.fill(new Path2D(LOGO_PATH), "evenodd");
  g.font = "37px Arial, Helvetica, sans-serif"; g.textAlign = "left"; g.textBaseline = "alphabetic";
  const text = "LETTER PUBLISHING", wide = g.measureText(text).width || 371; g.scale(371 / wide, 1); g.fillText(text, 0, 405); g.restore();
}
let picture = null;
export function logoPicture() { // the shader's picture of it, made once
  if (picture) return picture;
  picture = document.createElement("canvas"); picture.width = picture.height = 1024;
  const g = picture.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 1024); drawLogo(g, 512, 512, 700);
  return picture;
}
// The painted picture (the claw machine).
export function paintLogo(g, W, H) { g.fillStyle = "#07080a"; g.fillRect(0, 0, W, H); for (const u of [0.25, 0.75]) drawLogo(g, u * W, H / 2, H * 0.46); }
