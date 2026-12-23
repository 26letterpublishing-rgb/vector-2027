// The tombstone and the graveyard of a dead character (Jason, 2026-12-23; approved on "Death save preview" version 4).
// Drawing only: everything is painted in code on canvases. The flow around it is fight/graveyard.js.
// A gravestone lit from a height map, so the letters are really cut into it, and the graveyard it stands in.
const hash=(x,y,s)=>{ let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1442695041)|0; n=Math.imul(n^(n>>>13),1274126177); return ((n^(n>>>16))>>>0)/4294967296; };
const vn=(x,y,s,wrap=0)=>{ const xi=Math.floor(x), yi=Math.floor(y), fx=x-xi, fy=y-yi, u=fx*fx*(3-2*fx), v=fy*fy*(3-2*fy), X=(i)=>wrap?((i%wrap)+wrap)%wrap:i; const a=hash(X(xi),yi,s), b=hash(X(xi+1),yi,s), c=hash(X(xi),yi+1,s), d=hash(X(xi+1),yi+1,s); return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; };
const fbm=(x,y,s,n=4,wrap=0)=>{ let a=0,k=.5,t=0; for(let i=0;i<n;i++){ a+=k*vn(x,y,s+i*17,wrap); t+=k; x*=2; y*=2; wrap*=2; k*=.5; } return a/t; };
const rng=(s)=>()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; };
const mk=(w,h)=>{ const c=document.createElement("canvas"); c.width=Math.max(1,Math.round(w)); c.height=Math.max(1,Math.round(h)); return c; };
function blur(a,W,H,r,passes=2){ r=Math.max(1,Math.round(r)); let b=new Float32Array(a.length); const n=2*r+1;
  for(let p=0;p<passes;p++){
    for(let y=0;y<H;y++){ let s=0; for(let i=-r;i<=r;i++) s+=(i>=0&&i<W)?a[y*W+i]:0; for(let x=0;x<W;x++){ b[y*W+x]=s/n; s+=(x+r+1<W?a[y*W+x+r+1]:0)-(x-r>=0?a[y*W+x-r]:0); } }
    for(let x=0;x<W;x++){ let s=0; for(let i=-r;i<=r;i++) s+=(i>=0&&i<H)?b[i*W+x]:0; for(let y=0;y<H;y++){ a[y*W+x]=s/n; s+=(y+r+1<H?b[(y+r+1)*W+x]:0)-(y-r>=0?b[(y-r)*W+x]:0); } }
  } return a; }
const SERIF='"Cinzel","Palatino Linotype",Georgia,"Times New Roman",serif';
function outline(g,shape,x,y,w,h,s){
  const r=rng(s*91+7); g.beginPath(); g.moveTo(x,y+h);
  if(shape==="round"){ const k=w*.5; g.lineTo(x,y+k); g.ellipse(x+w/2,y+k,w/2,k,0,Math.PI,0); }
  else if(shape==="gothic"){ g.lineTo(x,y+h*.42); g.quadraticCurveTo(x+w*.04,y+h*.12,x+w/2,y); g.quadraticCurveTo(x+w*.96,y+h*.12,x+w,y+h*.42); }
  else if(shape==="shoulder"){ const a=h*.2; g.lineTo(x,y+a); g.lineTo(x+w*.13,y+a); g.quadraticCurveTo(x+w*.17,y,x+w/2,y); g.quadraticCurveTo(x+w*.83,y,x+w*.87,y+a); g.lineTo(x+w,y+a); }
  else if(shape==="broken"){ g.lineTo(x,y+h*.35); const n=9; for(let i=1;i<n;i++) g.lineTo(x+w*i/n,y+h*(.35-.02*i)+(r()-.5)*h*.1); g.lineTo(x+w,y+h*.12); }
  else g.lineTo(x,y+h*.04), g.quadraticCurveTo(x+w/2,y-h*.02,x+w,y+h*.04);
  g.lineTo(x+w,y+h); g.closePath(); }
// The lines that fit: the name on one or two lines, then the dates.
function layout(w,h,name,dates){
  const g=mk(4,4).getContext("2d"), max=w*.8, width=(t,sz)=>{ g.font=`700 ${sz}px ${SERIF}`; return [...t].reduce((s,ch)=>s+g.measureText(ch).width,0)+sz*.06*(t.length-1); };
  const words=name.toUpperCase().split(/\s+/).filter(Boolean); let best=null;
  for(let cut=words.length;cut>=1;cut--) for(let two=cut;two<=words.length;two++){ const ls=[words.slice(0,cut).join(" "),words.slice(cut,two).join(" "),words.slice(two).join(" ")].filter(Boolean); let sz=w*(ls.length===1?.2:ls.length===2?.175:.13); for(const l of ls) sz=Math.min(sz,sz*max/width(l,sz)); if(!best||sz*(ls.length===1?1.15:1)>best.sz*(best.ls.length===1?1.15:1)) best={sz,ls}; }
  const out=[], top=h*(best.ls.length===1?.42:best.ls.length===2?.34:.3); best.ls.forEach((t,i)=>out.push({t,sz:best.sz,y:top+i*best.sz*1.18}));
  let d=w*.098, y=top+(best.ls.length-1)*best.sz*1.18+w*.2; const rows=dates.map((t)=>t.toUpperCase()); for(const t of rows) d=Math.min(d,d*max/width(t,d)); rows.forEach((t,i)=>out.push({t,sz:d,y:y+i*d*1.5,date:true}));
  return out; }
export const fontReady=()=>Promise.race([document.fonts?.load?.(`700 40px "Cinzel"`)||0,new Promise((r)=>setTimeout(r,1500))]).catch(()=>{});
// { blank, carved, letters }: the same stone before and after the chisel, and where each letter is.
export function makeStone({w,h,shape="round",seed=1,name="",dates=[],worn=false,moss=.4,tone=1}){
  const dep=Math.max(2,Math.round(w*.045)), W=Math.round(w)+dep*2, H=Math.round(h)+dep; const m=mk(W,H), g=m.getContext("2d",{willReadFrequently:true});
  g.fillStyle="#fff"; outline(g,shape,dep,dep,w,h-1,seed); g.fill(); const px=g.getImageData(0,0,W,H).data, mask=new Float32Array(W*H); for(let i=0;i<mask.length;i++) mask[i]=px[i*4+3]/255;
  const bevel=blur(mask.slice(),W,H,w*.022,2), letters=[]; let cut=null;
  g.clearRect(0,0,W,H); g.textBaseline="alphabetic"; g.textAlign="left";
  if(worn){ const r=rng(seed*13+5), n=w>40?4:3; for(let l=0;l<n;l++){ const len=(.35+r()*.3)*w, sz=w*(l?.07:.12), y=dep+h*(.36+l*.12); let x=dep+w/2-len/2; g.font=`700 ${sz}px ${SERIF}`; while(x<dep+w/2+len/2){ const ch="IVXLNUCEOHTR"[Math.floor(r()*12)]; if(r()>.18) g.fillText(ch,x,y); x+=sz*.75; } } }
  else for(const l of layout(w,h,name,dates)){ g.font=`700 ${l.sz}px ${SERIF}`; const ws=[...l.t].map((ch)=>g.measureText(ch).width), gap=l.sz*.06, total=ws.reduce((a,b)=>a+b,0)+gap*(ws.length-1); let x=dep+w/2-total/2; [...l.t].forEach((ch,i)=>{ if(ch.trim()){ g.fillText(ch,x,dep+l.y); letters.push({x:x-gap,y:dep+l.y-l.sz*.95,w:ws[i]+gap*2,h:l.sz*1.25,date:l.date}); } x+=ws[i]+gap; }); }
  const tx=g.getImageData(0,0,W,H).data; cut=new Float32Array(W*H); for(let i=0;i<cut.length;i++) cut[i]=tx[i*4+3]/255; blur(cut,W,H,Math.max(1,w*(worn?.008:.0045)),worn?2:1);
  if(worn) for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const n=fbm(x/w*7,y/w*7,seed+50,3); cut[y*W+x]*=Math.max(0,Math.min(1,(n-.42)*5))*.6; }
  const near=worn?new Float32Array(W*H):blur(cut.slice(),W,H,w*.03,2); const rough=new Float32Array(W*H), F=9/w; for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x; if(mask[i]>0){ const crack=Math.abs(fbm(x*F*.22,y*F*.22,seed+9,4)-.5); rough[i]=fbm(x*F,y*F,seed,4)*.2+fbm(x*F*5,y*F*5,seed+3,2)*.05-(crack<.006?.15*(1-crack/.006)*(1-Math.min(1,near[i]*9)):0); } }
  const K=w*.085, paint=(withText)=>{ const c=mk(W,H), q=c.getContext("2d");
    // its thickness, behind and to the right
    q.fillStyle="#0c1211"; for(let k=dep;k>0;k--){ outline(q,shape,dep+k,dep-k*.35,w,h-1,seed); q.fill(); }
    const im=q.createImageData(W,H), o=im.data; const at=(i)=>bevel[i]*1.5+rough[i]-(withText?cut[i]*1.05:0);
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x; if(mask[i]<=0) continue; const l=x?i-1:i, r=x<W-1?i+1:i, u=y?i-W:i, d=y<H-1?i+W:i, dx=(at(r)-at(l))*K, dy=(at(d)-at(u))*K, n=1/Math.sqrt(dx*dx+dy*dy+1); let L=Math.max(0,(-dx*-.55+-dy*-.62+.56)*n); L=.2+L*1.02; const t=withText?cut[i]:0; L*=1-t*.62; L*=1-.34*(y/H); const sp=.92+.16*hash(x,y,seed);
      let R=118*L*sp*tone, G=126*L*sp*tone, B=122*L*sp*tone; const mo=Math.max(0,Math.min(1,(fbm(x*F*.7,y*F*.7,seed+30,4)-.62+moss*.28*(y/H)+(1-bevel[i])*.22+t*.06)*7))*.8; R+=(46*L-R)*mo; G+=(74*L-G)*mo; B+=(44*L-B)*mo;
      const p=i*4; o[p]=R; o[p+1]=G; o[p+2]=B; o[p+3]=mask[i]*255; }
    const f=mk(W,H); f.getContext("2d").putImageData(im,0,0); q.drawImage(f,0,0); return c; };
  return {W,H,w,h,dep,letters,blank:worn?null:paint(false),carved:paint(true)}; }
export function drawStone(g,s,img,cx,base,w){ const k=w/s.w; g.drawImage(img,cx-(s.dep+s.w/2)*k,base-s.H*k,s.W*k,s.H*k); }
function tufts(g,cx,base,w,r,size,color){ g.lineCap="round"; for(let i=0,n=Math.round(w/size*2.6);i<n;i++){ const x=cx-w*.6+r()*w*1.2, l=size*(1+r()*2.1), b=(r()-.5)*size*1.6; g.strokeStyle=color[Math.floor(r()*color.length)]; g.lineWidth=Math.max(.7,size*.24); g.beginPath(); g.moveTo(x,base+size*.6); g.quadraticCurveTo(x,base-l*.5,x+b,base-l); g.stroke(); } }
// The whole place. stones: [{ name, dates, own }]. Returns { frame, own, hit, resize, stop }.
export function graveyard(canvas,{own,others=[],stone}){
  const D=Math.min(2,window.devicePixelRatio||1); let W,H,back,front,fog,graves=[],raf=0,me=null,flies=[]; const g=canvas.getContext("2d");
  const small=new Map(); const get=(key,o)=>{ if(!small.has(key)) small.set(key,makeStone(o)); return small.get(key); };
  function build(){
    W=canvas.clientWidth||innerWidth; H=canvas.clientHeight||innerHeight; canvas.width=W*D; canvas.height=H*D; small.clear(); graves=[];
    const layer=()=>{ const c=mk(W*D,H*D), q=c.getContext("2d"); q.scale(D,D); return [c,q]; }; let q; [back,q]=layer(); const r=rng(77), hz=H*.4;
    let sky=q.createLinearGradient(0,0,0,hz*1.1); sky.addColorStop(0,"#03070a"); sky.addColorStop(.55,"#0a1a1c"); sky.addColorStop(1,"#1d3a35"); q.fillStyle=sky; q.fillRect(0,0,W,H);
    for(let i=0;i<70;i++){ q.fillStyle=`rgba(214,235,226,${.12+r()*.5})`; const s=r()*1.3+.3; q.fillRect(r()*W,r()*hz*.75,s,s); }
    const mx=W*.24, my=H*.185, mr=Math.min(W*.085,46); const halo=q.createRadialGradient(mx,my,mr*.6,mx,my,mr*5); halo.addColorStop(0,"rgba(196,226,210,.42)"); halo.addColorStop(.3,"rgba(140,190,170,.13)"); halo.addColorStop(1,"rgba(120,180,160,0)"); q.fillStyle=halo; q.fillRect(0,0,W,H);
    { const n=Math.round(mr*2*D), c=mk(n,n), z=c.getContext("2d"), im=z.createImageData(n,n); for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const dx=(x-n/2)/(n/2), dy=(y-n/2)/(n/2), e=dx*dx+dy*dy; if(e>1) continue; const v=fbm(x/n*4,y/n*4,5,4), k=(.72+v*.42)*(1-e*.18), p=(y*n+x)*4; im.data[p]=222*k; im.data[p+1]=232*k; im.data[p+2]=214*k; im.data[p+3]=255*Math.min(1,(1-e)*n*.25); } z.putImageData(im,0,0); q.drawImage(c,mx-mr,my-mr,mr*2,mr*2); }
    // the city, far off
    for(const [shade,tall,win] of [["#0d2020",.15,0],["#081415",.105,1]]){ let x=-6; while(x<W+6){ const bw=9+r()*24, bh=H*tall*(.35+r()*.75); q.fillStyle=shade; q.fillRect(x,hz-bh,bw,bh+20); if(r()<.25) q.fillRect(x+bw/2,hz-bh-9,1.2,9); if(win) for(let i=0;i<bw*bh/150;i++) if(r()<.5){ q.fillStyle=["rgba(120,240,190,.55)","rgba(255,214,130,.5)","rgba(120,200,255,.4)"][Math.floor(r()*3)]; q.fillRect(x+2+r()*(bw-5),hz-bh+3+r()*(bh-6),1.3,1.3); } x+=bw+r()*3; } }
    // the hill
    const hill=(y0,amp,c1,c2,sd)=>{ const gr=q.createLinearGradient(0,y0-amp,0,H); gr.addColorStop(0,c1); gr.addColorStop(1,c2); q.fillStyle=gr; q.beginPath(); q.moveTo(0,H); for(let x=0;x<=W;x+=4) q.lineTo(x,y0+(vn(x/90,1,sd)-.5)*amp); q.lineTo(W,H); q.fill(); };
    hill(hz+2,14,"#0f211c","#0a1512",3);
    // iron fence
    q.strokeStyle="#050b0a"; q.fillStyle="#050b0a"; const fy=hz+14; q.lineWidth=1.3; for(let x=3;x<W;x+=8){ q.beginPath(); q.moveTo(x,fy+6); q.lineTo(x,fy-17); q.stroke(); q.beginPath(); q.moveTo(x-2,fy-16); q.lineTo(x,fy-21); q.lineTo(x+2,fy-16); q.fill(); } q.fillRect(0,fy-12,W,1.4); q.fillRect(0,fy+1,W,1.4);
    hill(hz+20,12,"#152a22","#070f0c",8);
    // a dead tree
    const limb=(x,y,a,l,t)=>{ if(t<.5||l<3) return; const x2=x+Math.cos(a)*l, y2=y+Math.sin(a)*l; q.strokeStyle="#040908"; q.lineWidth=t; q.lineCap="round"; q.beginPath(); q.moveTo(x,y); q.quadraticCurveTo((x+x2)/2+(r()-.5)*l*.3,(y+y2)/2,x2,y2); q.stroke(); const n=r()<.35?3:2; for(let i=0;i<n;i++) limb(x2,y2,a+(r()-.5)*1.5+(i-.5)*.35,l*(.62+r()*.2),t*.63); };
    limb(W*.86,hz+44,-Math.PI/2-.12,H*.1,Math.min(11,W*.026));
    const grass=["#0b1a13","#12281c","#1a3524","#0e2018"];
    const put=(z,x,base,w,o,info)=>{ const key=JSON.stringify([o.seed,o.name||"",Math.round(w)]), s=get(key,{...o,w:Math.round(w*D),h:Math.round(w*D*(o.ratio||1.22))}); const sh=z.createRadialGradient(x,base,1,x,base,w*.85); sh.addColorStop(0,"rgba(0,0,0,.6)"); sh.addColorStop(1,"rgba(0,0,0,0)"); z.save(); z.translate(0,base); z.scale(1,.22); z.translate(0,-base); z.fillStyle=sh; z.fillRect(x-w,base-w,w*2,w*2); z.restore(); z.save(); z.translate(x,base+w*.05); z.rotate(o.tilt||0); drawStone(z,s,s.carved,0,0,w); z.restore(); tufts(z,x,base+w*.04,w,r,Math.max(1.4,w*.045),grass); graves.push({x:x-w/2,y:base-w*1.25,w,h:w*1.3,o,info}); };
    const shapes=["round","gothic","shoulder","slab","broken"], u=Math.min(W,560), mid=W/2;
    // far rows, nobody can read these any more
    [[.07,.475,.075],[.2,.468,.06],[.33,.48,.07],[.47,.47,.062],[.6,.482,.075],[.73,.47,.06],[.12,.545,.1],[.3,.55,.085],[.68,.548,.095]].forEach(([x,y,w],i)=>put(q,W*x,H*y,u*w,{seed:20+i*3,shape:shapes[(i*3+1)%5],worn:true,moss:.5+r()*.5,tone:.42+y*.5,tilt:(r()-.5)*.16}));
    // the party's dead
    const spots=[[.17,.655],[.83,.65],[.5,.6],[.33,.6],[.67,.605]]; others.slice(0,5).forEach((p,i)=>{ const [x,y]=spots[i]; put(q,W*x,H*y,u*(i<2?.2:.14),{seed:60+i*7,shape:shapes[(i+1)%3],name:p.name,dates:p.dates,moss:.45,tone:.82,tilt:(i%2?1:-1)*.025},p); });
    let z; [front,z]=layer(); const oy=H*(H<620?.74:.765), ow=Math.min(W*.4,H*.24,230);
    // the new grave: turned earth
    const s=stone, sh=z.createRadialGradient(mid,oy,2,mid,oy,ow*1.1); sh.addColorStop(0,"rgba(0,0,0,.7)"); sh.addColorStop(1,"rgba(0,0,0,0)"); z.save(); z.translate(0,oy); z.scale(1,.25); z.translate(0,-oy); z.fillStyle=sh; z.fillRect(mid-ow*1.2,oy-ow*1.2,ow*2.4,ow*2.4); z.restore();
    for(let i=0;i<620;i++){ const a=r()*Math.PI*2, d=Math.sqrt(r()), x=mid+Math.cos(a)*d*ow*.62, y=oy+ow*.13+Math.sin(a)*d*ow*.14, c=30+r()*34+(Math.sin(a)<0?10:0); z.fillStyle=`rgb(${c*.78+4},${c*.72+2},${c*.55})`; z.beginPath(); z.ellipse(x,y,1+r()*3.4,.8+r()*2,r()*3,0,7); z.fill(); }
    [[.08,.84,.17],[.93,.85,.18]].forEach(([x,y,w],i)=>put(z,W*x,H*y,u*w,{seed:120+i*5,shape:i?"broken":"slab",worn:true,moss:.9,tone:.8,tilt:i?.09:-.1}));
    tufts(z,mid-ow*.62,oy+4,ow*.5,r,4,grass); tufts(z,mid+ow*.62,oy+4,ow*.5,r,4,grass); for(let i=0;i<9;i++) tufts(z,r()*W,H*(.86+r()*.14),50,r,4+r()*3,grass);
    me={x:mid,base:oy+ow*.1,w:ow}; graves.push({x:mid-ow/2,y:oy-ow*1.25,w:ow,h:ow*1.3,own:true,info:own});
    if(!fog){ const fw=512,fh=128; fog=mk(fw,fh); const f=fog.getContext("2d"), im=f.createImageData(fw,fh); for(let y=0;y<fh;y++) for(let x=0;x<fw;x++){ const v=fbm(x/64,y/40,3,4,8), e=Math.sin(Math.PI*y/fh), p=(y*fw+x)*4; im.data[p]=176; im.data[p+1]=206; im.data[p+2]=194; im.data[p+3]=Math.max(0,v-.36)*e*330; } f.putImageData(im,0,0); }
    flies=Array.from({length:9},(_,i)=>({x:r()*W,y:H*(.5+r()*.35),p:r()*7,s:.3+r()*.5}));
  }
  const mist=(t,y,h,v,a)=>{ const w=Math.max(W*1.5,760), o=((t*v)%w+w)%w; g.globalAlpha=a; g.drawImage(fog,-o,y,w,h); g.drawImage(fog,w-o,y,w,h); };
  function frame(t,alpha=1,withOwn=true){ g.setTransform(D,0,0,D,0,0); g.globalAlpha=1; g.fillStyle="#000"; g.fillRect(0,0,W,H); const base=g; base.globalAlpha=alpha; g.drawImage(back,0,0,W,H); mist(t,H*.4,H*.2,7,.5*alpha); mist(t+40,H*.52,H*.2,-11,.42*alpha); g.globalAlpha=alpha; g.drawImage(front,0,0,W,H);
    if(withOwn) drawStone(g,stone,stone.carved,me.x,me.base,me.w);
    g.globalAlpha=alpha; tufts(g,me.x,me.base+1,withOwn?me.w:0,rng(5),4,["#12281c","#1a3524","#234430"]);
    mist(t+90,H*.7,H*.26,15,.36*alpha);
    for(const f of flies){ const b=.5+.5*Math.sin(t*1.6*f.s+f.p); g.globalAlpha=alpha*b*.8; const x=f.x+Math.sin(t*f.s+f.p)*22, y=f.y+Math.cos(t*f.s*.8+f.p)*14; g.fillStyle="#7dffb8"; g.beginPath(); g.arc(x,y,1.2,0,7); g.fill(); g.globalAlpha*=.18; g.beginPath(); g.arc(x,y,5,0,7); g.fill(); }
    g.globalAlpha=1; }
  build(); const still=matchMedia("(prefers-reduced-motion: reduce)").matches; const go=(n)=>{ if(!canvas.isConnected) return; if(!document.hidden) frame(n/1000); if(!still) raf=requestAnimationFrame(go); };
  const onSize=()=>{ if(!canvas.isConnected){ removeEventListener("resize",onSize); return; } if(canvas.clientWidth!==W||Math.abs(canvas.clientHeight-H)>90){ build(); frame(performance.now()/1000); } }; addEventListener("resize",onSize);
  return { frame:(a,o)=>frame(performance.now()/1000,a,o), start:()=>{ cancelAnimationFrame(raf); raf=requestAnimationFrame(go); }, stop:()=>cancelAnimationFrame(raf), get own(){ return me; }, D, hit:(x,y)=>[...graves].reverse().find((b)=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)||null };
}
// The stone falls, the letters are cut, and the view pulls back to the graveyard. T: { black, fall, letter, hold, back } in seconds.
export async function tombstone({layer,yard,stone,T,sfx,live=()=>true}){
  const c=document.createElement("canvas"); c.style.cssText="position:absolute;inset:0;width:100%;height:100%"; layer.append(c); const D=Math.min(2,window.devicePixelRatio||1), W=layer.clientWidth, H=layer.clientHeight; c.width=W*D; c.height=H*D; const g=c.getContext("2d");
  const w=Math.min(W*.76,H*.5,380), X=W/2, base=H*.75, k=w/stone.w, sheet=mk(stone.W,stone.H), sg=sheet.getContext("2d"); sg.drawImage(stone.blank,0,0); const bits=[]; let shake=0;
  const glow=g.createRadialGradient(X,base-w*.6,10,X,base-w*.6,Math.max(W,H)*.62); glow.addColorStop(0,"#1c2b28"); glow.addColorStop(.5,"#0a1110"); glow.addColorStop(1,"#000");
  const yc=yard.canvas; let last=performance.now();
  const earth=mk(W*D,H*D), eg=earth.getContext("2d"); eg.scale(D,D); { const r=rng(4), gr=eg.createLinearGradient(0,base-12,0,H); gr.addColorStop(0,"#17231c"); gr.addColorStop(.35,"#0a120e"); gr.addColorStop(1,"#000"); eg.fillStyle=gr; eg.beginPath(); eg.moveTo(0,H); for(let x=0;x<=W;x+=4) eg.lineTo(x,base-4+(vn(x/70,2,6)-.5)*12); eg.lineTo(W,H); eg.fill(); }
  const grassOver=mk(W*D,H*D), og=grassOver.getContext("2d"); og.scale(D,D); tufts(og,X,base+4,w*1.05,rng(9),7,["#10231a","#1a3524","#254a34"]);
  const paint=(y,p=0)=>{ const now=performance.now(), dt=Math.min(.05,(now-last)/1000); last=now; g.setTransform(D,0,0,D,0,0); g.globalAlpha=1; if(p>0){ yard.api.frame(1,false); g.drawImage(yc,0,0,W,H); } const a=1-Math.min(1,p*1.6), sx=(Math.random()-.5)*shake, sy=(Math.random()-.5)*shake; shake*=Math.exp(-dt*9);
    if(a>0){ g.globalAlpha=a; g.fillStyle="#000"; g.fillRect(0,0,W,H); g.fillStyle=glow; g.fillRect(0,0,W,H); g.drawImage(earth,sx,sy,W,H); }
    const e=p<.5?4*p*p*p:1-((-2*p+2)**3)/2, me=yard.api.own; g.globalAlpha=1; drawStone(g,stone,sheet,X+(me.x-X)*e+sx,base+y+(me.base-base)*e+sy,w+(me.w-w)*e);
    if(a>0&&y>=0){ g.globalAlpha=a; g.drawImage(grassOver,sx,sy,W,H); }
    for(let i=bits.length-1;i>=0;i--){ const b=bits[i]; b.t+=dt; if(b.t>b.life){ bits.splice(i,1); continue; } b.x+=b.vx*dt; b.y+=b.vy*dt; b.vy+=b.g*dt; if(b.dust) b.vx*=1-dt*1.8; const f=1-b.t/b.life; g.globalAlpha=f*b.a; g.fillStyle=b.c; if(b.dust){ const R=b.r*(1+b.t*2.2), d=g.createRadialGradient(b.x,b.y,0,b.x,b.y,R); d.addColorStop(0,b.c); d.addColorStop(1,"rgba(120,130,122,0)"); g.fillStyle=d; g.fillRect(b.x-R,b.y-R,R*2,R*2); } else g.fillRect(b.x,b.y,b.r,b.r); }
    g.globalAlpha=1; };
  const phase=(sec,fn)=>new Promise((done)=>{ const t0=performance.now(); const f=()=>{ if(!live()) return; const t=Math.min(1,(performance.now()-t0)/(sec*1000)); fn(t); if(t<1) requestAnimationFrame(f); else done(); }; f(); });
  await phase(T.black,()=>paint(-H*2));
  sfx.whoosh(T.fall); await phase(T.fall,(t)=>paint(-(base+w*.4)*(1-t*t)));
  sfx.thud(); shake=26; for(let i=0;i<46;i++){ const s=Math.random()<.5?-1:1; bits.push({x:X+s*w*(.1+Math.random()*.45),y:base-Math.random()*8,vx:s*(30+Math.random()*190),vy:-(10+Math.random()*70),g:-6,r:12+Math.random()*20,t:0,life:.9+Math.random()*1.1,a:.34,c:"rgba(134,146,136,.6)",dust:1}); } for(let i=0;i<34;i++) bits.push({x:X+(Math.random()-.5)*w,y:base-4,vx:(Math.random()-.5)*330,vy:-90-Math.random()*280,g:760,r:1.5+Math.random()*3,t:0,life:.9,a:.9,c:["#3a3327","#54493a","#26332a"][i%3]});
  await phase(1,()=>paint(0));
  let wasDate=false; for(const l of stone.letters){ if(l.date&&!wasDate){ wasDate=true; await phase(.4,()=>paint(0)); } const at=()=>{ const o=X-(stone.dep+stone.w/2)*k, v=base-stone.H*k; return [o+(l.x+l.w/2)*k,v+(l.y+l.h/2)*k]; }, hits=l.date?1:2, sec=l.date?T.letter*.36:T.letter; let done=0;
    await phase(sec,(t)=>{ const want=Math.min(hits,Math.floor(t*hits)+1); while(done<want){ done++; sfx.chisel(l.date); shake=Math.max(shake,l.date?1.2:2.6); const cut=done/hits; sg.save(); sg.beginPath(); sg.rect(l.x,l.y,l.w,l.h*cut); sg.clip(); sg.drawImage(stone.carved,0,0); sg.restore(); const [bx,by]=at(); for(let i=0;i<(l.date?4:9);i++) bits.push({x:bx+(Math.random()-.5)*l.w*k*.7,y:by+(cut-.5)*l.h*k*.6,vx:(Math.random()-.5)*150,vy:-30-Math.random()*110,g:620,r:1+Math.random()*2.2,t:0,life:.75,a:.95,c:["#aab5ae","#7f8b84","#d5ddd7"][i%3]}); if(!l.date) bits.push({x:bx,y:by,vx:0,vy:-6,g:0,r:9,t:0,life:.7,a:.3,c:"rgba(190,200,192,.6)",dust:1}); } paint(0); }); }
  sg.clearRect(0,0,stone.W,stone.H); sg.drawImage(stone.carved,0,0);
  await phase(T.hold,()=>paint(0)); await phase(T.back,(t)=>paint(0,t));
}
