// "hello, [player name]" (Ghost Eyes hallucination #92; Jason, 2026-12-28; approved on "Hello Hallucination Preview 5.html").
// A Wake one: the greeting is already on the black screen when the player comes back; the first touch brings the choices.
// Then the takeover: random symbols overtake every letter and every space, then each new one cuts its own shape out of the
// black, until the app is back. Low on the screen, red (Jason's own exception): "we will meet someday". All of it made in code.
import { TALK, endText } from "../engine/hello.js";
import { leaving } from "./ghostslot.js";

const CSS = `.hl-layer{position:fixed;inset:0;z-index:9860;background:#000;color:#22ff55;font:18px/1.45 ui-monospace,Consolas,"Courier New",monospace;text-align:left;-webkit-tap-highlight-color:transparent}
.hl-talk{position:absolute;inset:0;overflow:auto;padding:calc(14px + env(safe-area-inset-top)) 14px calc(14px + env(safe-area-inset-bottom))}
.hl-talk p{margin:0 0 14px;white-space:pre-wrap;overflow-wrap:anywhere}.hl-talk p.old,.hl-talk p.me{opacity:.45}.hl-talk p.me{padding-left:18px}
.hl-talk button{display:block;width:100%;text-align:left;font:inherit;color:#22ff55;background:#000;border:1px solid #0f7a2b;border-radius:4px;padding:12px;margin:0 0 10px;cursor:pointer}.hl-talk button:focus-visible{outline:2px solid #22ff55}
.hl-talk .cur::after{content:"█";animation:hl-cur 1s steps(2) infinite}@keyframes hl-cur{50%{opacity:0}}
.hl-layer.over{background:none}.hl-layer.open{pointer-events:none}.hl-fx{position:absolute;inset:0;width:100%;height:100%}`;
const el = (tag, cls = "", text = null) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// name: the player's. awake: they're already here (a preview): the choices come by themselves. endFor(end): what the ending
// will really be for them. onEnd(end): the talk is over; do it. audio(): { ctx, out } or null. signal: the screen is needed.
// Resolves true once the talk was finished, false if it was cut short before that.
export async function helloTalk({ name, awake = false, signal = null, calm = false, audio = () => null, endFor = (e) => e, onEnd = () => {} }) {
  if (!document.getElementById("hl-css")) { const s = el("style"); s.id = "hl-css"; s.textContent = CSS; document.head.append(s); }
  const layer = el("div", "hl-layer"), talk = el("div", "hl-talk"), un = leaving(signal);
  layer.setAttribute("role", "dialog"); layer.setAttribute("aria-label", "Hallucination");
  layer.append(talk); document.body.append(layer);
  let finished = false, raf = 0, hush = () => {};
  const down = () => { talk.scrollTop = 1e6; };
  const type = async (text) => {
    const p = el("p", "cur"); talk.append(p);
    for (let i = 1; i <= text.length; i++) { p.textContent = text.slice(0, i); down(); await un(wait(/[.?,]/.test(text[i - 1]) ? 260 : 42)); }
    await un(wait(450));
    return p;
  };
  const ask = (list) => un(new Promise((done) => {
    const buttons = list.map((o) => { const b = el("button", "", o[0]); b.type = "button"; b.addEventListener("click", (ev) => { ev.stopPropagation(); buttons.forEach((x) => x.remove()); done(o); }); return b; });
    talk.append(...buttons); down();
  }));
  try {
    talk.append(el("p", "cur", `hello, ${name}`));
    if (!awake) await un(new Promise((done) => { // the touch, or the page coming back
      layer.addEventListener("pointerdown", done, { once: true });
      const back = () => { if (document.hidden) return; document.removeEventListener("visibilitychange", back); done(); };
      document.addEventListener("visibilitychange", back);
    }));
    await un(wait(awake ? 1200 : 700)); // (so that touch can't pick one)
    let list = TALK, end = null, last = null;
    while (list) {
      const [said, reply, next] = await ask(list);
      for (const p of talk.querySelectorAll("p")) { p.classList.remove("cur"); if (!p.classList.contains("me")) p.classList.add("old"); }
      talk.append(el("p", "me", `> ${said}`)); down();
      await un(wait(700));
      last = await type(reply.replace("{name}", name));
      list = Array.isArray(next) ? next : null;
      if (!list) end = endFor(next || null);
    }
    finished = true;
    onEnd(end);
    if (end) { await un(wait(900)); last.classList.remove("cur"); talk.append(el("p", "", endText(end))); down(); }
    await un(wait(500));
    await un(Promise.race([wait(2700), new Promise((r) => layer.addEventListener("click", r, { once: true }))]));
    // ---- the takeover ----
    const m = makeTakeover(letters(talk), innerWidth, innerHeight, Math.min(2, window.devicePixelRatio || 1), calm);
    layer.append(m.base.canvas, m.top.canvas); layer.classList.add("over"); talk.remove();
    const a = audio();
    if (a) { const v = a.ctx.createGain(); v.connect(a.out); takeoverSound(a.ctx, v, a.ctx.currentTime + 0.03); hush = () => { v.gain.setTargetAtTime(0, a.ctx.currentTime, 0.05); setTimeout(() => v.disconnect(), 400); }; }
    const t0 = performance.now();
    await un(new Promise((done, fail) => {
      const frame = () => {
        const t = (performance.now() - t0) / 1000;
        if (t > TIMES.open) layer.classList.add("open"); // the app is back: it can be tapped while the last letters go
        try { if (m.step(t)) return done(); } catch (e) { return fail(e); }
        raf = requestAnimationFrame(frame);
      };
      frame();
    }));
    hush = () => {}; // (its last breath rings out)
  } catch (e) { hush(); if (!signal?.aborted) throw e; } finally { cancelAnimationFrame(raf); layer.remove(); }
  return finished;
}

/* ---- The takeover (as approved in the preview) ---- */
var SIGNS="ΛΣΘΞΨΩΔΠΦλξψφπ∆∇≠≈≡±÷×∞∫√∂◊§¶†‡#%&@$?!<>{}[]/\\|+=*^~¤¢£¥ßÐÞæøµ01".split("");
var rnd=Math.random,sign=function(){return SIGNS[Math.floor(rnd()*SIGNS.length)]};
var TIMES={letters:[0,1.7],spaces:[1.3,4.1],cut:[[4.3,6.9],[6,8.4],[7.7,9.8],[9.1,10.6]],size:[1,1.4,2.2,2.6],open:10.75,end:12.7},LAST={text:"we will meet someday",from:7.3,to:8.7,out:10,step:.105,blink:.3};
// Every character on the screen, and where it stands.
function letters(box){var out=[],w=document.createTreeWalker(box,4),r=document.createRange(),n;while(n=w.nextNode())for(var i=0;i<n.data.length;i++){if(!n.data[i].trim())continue;r.setStart(n,i);r.setEnd(n,i+1);var q=r.getBoundingClientRect();if(q.width&&q.bottom>0&&q.top<innerHeight)out.push({c:n.data[i],x:q.left+q.width/2,y:q.top+q.height/2,a:n.parentNode.className.match(/old|me/)?.45:1})}return out}
function shuffle(l){for(var i=l.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1)),t=l[i];l[i]=l[j];l[j]=t}return l}
export function makeTakeover(list,W,H,dpr,calm){
 var k=Math.max(1,Math.sqrt(W*H/(11*22*1500))),cw=11*k,ch=22*k,cols=Math.ceil(W/cw),rows=Math.ceil(H/ch);
 var mk=function(){var c=document.createElement("canvas");c.className="hl-fx";c.width=W*dpr;c.height=H*dpr;var g=c.getContext("2d");g.scale(dpr,dpr);g.textAlign="center";g.textBaseline="middle";return g};
 var base=mk(),top=mk(),FONT='ui-monospace,Consolas,"Courier New",monospace';
 var put=function(g,c,x,y,s,al,col){g.globalAlpha=al;g.fillStyle=col||"#22ff55";g.font=(s>1?"900 ":"")+Math.round(18*k*s)+"px "+FONT;g.fillText(c,x,y);g.globalAlpha=1};
 base.fillStyle="#000";base.fillRect(0,0,W,H);
 var FT=18/(18*k);list.forEach(function(l){put(base,l.c,l.x,l.y,FT,l.a)});
 var ops=[],live=[],full=[],cells=[],span=function(t,f){return t[0]+(t[1]-t[0])*f};
 // 1: every letter turns into a symbol, slowly at first.
 shuffle(list.slice()).forEach(function(l,i,all){ops.push([span(TIMES.letters,Math.pow((i+1)/all.length,.55)),function(){base.fillStyle="#000";base.fillRect(l.x-6,l.y-12,12,24);l.s=sign();put(base,l.s,l.x,l.y,FT,1)}])});
 // 2: symbols spread from the letters into every space.
 for(var r=0;r<rows;r++)for(var c=0;c<cols;c++){var o={x:(c+.5)*cw,y:(r+.5)*ch},d=1e9;list.forEach(function(l){d=Math.min(d,Math.hypot(l.x-o.x,l.y-o.y))});o.d=d/Math.hypot(W,H)+rnd()*.42;cells.push(o)}
 var paint=function(o,al){base.globalCompositeOperation="source-over";base.fillStyle="#000";base.fillRect(o.x-cw/2-.5,o.y-ch/2-.5,cw+1,ch+1);put(base,sign(),o.x,o.y,1,al)};
 cells.slice().sort(function(a,b){return a.d-b.d}).forEach(function(o,i,all){ops.push([span(TIMES.spaces,Math.pow((i+1)/all.length,.5)),function(){o.al=.45+rnd()*.55;paint(o,o.al);full.push(o)}])});
 // 3: each new symbol cuts its own shape out of the black. Later ones are bigger, on top of the earlier ones.
 TIMES.cut.forEach(function(t,w){shuffle(cells.slice()).forEach(function(o,i,all){var at=span(t,(i+1)/all.length);ops.push([at,function(){var s=sign(),z=TIMES.size[w];if(!w){o.cut=1;base.fillStyle="#000";base.fillRect(o.x-cw/2,o.y-ch/2,cw,ch)}
   base.globalCompositeOperation="destination-out";put(base,s,o.x,o.y,z,1,"#000");if(w>1)put(base,sign(),o.x+(rnd()-.5)*cw,o.y+(rnd()-.5)*ch,z,1,"#000");if(w===3)base.clearRect(o.x-cw/2-1,o.y-ch/2-1,cw+2,ch+2);base.globalCompositeOperation="source-over";}])})});
 ops.sort(function(a,b){return a[0]-b[0]});var n=0;
 // The last thing it says: red, low on the screen, there as the app comes back; then each letter blinks out in turn.
 var red=LAST.text.split("").map(function(c){return{c:c,on:LAST.from+rnd()*(LAST.to-LAST.from)}}),RS=Math.min(24,W*.88/LAST.text.length/.6),k2=0;red.forEach(function(q){if(q.c!==" ")q.off=LAST.out+LAST.step*k2++});
 function redLine(t){if(t<LAST.from)return;top.font="700 "+RS+"px "+FONT;var w=top.measureText("m").width,x0=W/2-w*(red.length-1)/2;red.forEach(function(q,i){if(q.c===" "||t<q.on||t>=q.off+LAST.blink)return;if(!calm&&((t-q.on<.24&&Math.floor((t-q.on)/.06)%2)||(t>=q.off&&Math.floor((t-q.off)/.06)%2===0)))return;
  top.fillStyle="#ff2222";top.fillText(q.c,x0+w*i,H*.82)})}
 return{base:base,top:top,step:function(t){while(n<ops.length&&ops[n][0]<=t)ops[n++][1]();
   // the ones already there never hold still
   if(t<TIMES.cut[0][1])for(var i=0,m=Math.ceil(full.length*.035);i<m;i++){var o=full[Math.floor(rnd()*full.length)];if(o&&!o.cut)paint(o,o.al)}
   top.clearRect(0,0,W,H);redLine(t);live=live.filter(function(q){return t-q.t<q.l});live.forEach(function(q){put(top,q.s,q.x,q.y,q.z,Math.max(0,1-(t-q.t)/q.l)*(q.z>1?.7:1),q.z>1?"#9dffb5":"#22ff55")});
   return t>=TIMES.end}}}

/* ---- Its sound, made in code: ticks that gather into a swarm, then something is still there. ---- */
export function takeoverSound(ac,out,t0){
 var lim=ac.createDynamicsCompressor(),vol=ac.createGain();lim.threshold.value=-14;lim.ratio.value=8;lim.attack.value=.003;vol.gain.value=.8;lim.connect(vol);vol.connect(out);
 var env=function(g,pts){g.gain.setValueAtTime(pts[0][1],t0+pts[0][0]);pts.slice(1).forEach(function(p){g.gain.linearRampToValueAtTime(p[1],t0+p[0])})};
 // one symbol: a tiny bent chirp with a second tone shaking it
 var chirp=function(t,f,len,v,bend,ratio){var o=ac.createOscillator(),m=ac.createOscillator(),mg=ac.createGain(),g=ac.createGain(),p=ac.createStereoPanner?ac.createStereoPanner():null;o.frequency.setValueAtTime(f,t0+t);o.frequency.exponentialRampToValueAtTime(f*bend,t0+t+len);m.frequency.value=f*ratio;mg.gain.setValueAtTime(f*1.6,t0+t);mg.gain.exponentialRampToValueAtTime(1,t0+t+len);m.connect(mg);mg.connect(o.frequency);g.gain.setValueAtTime(0,t0+t);g.gain.linearRampToValueAtTime(v,t0+t+.003);g.gain.exponentialRampToValueAtTime(.0001,t0+t+len);o.connect(g);if(p){p.pan.value=rnd()*1.6-.8;g.connect(p);p.connect(lim)}else g.connect(lim);o.start(t0+t);m.start(t0+t);o.stop(t0+t+len+.02);m.stop(t0+t+len+.02)};
 var i,t,N=170;for(i=0;i<N;i++){t=4.15*Math.pow(i/N,.55);chirp(t,350+rnd()*rnd()*3800,.03+rnd()*.05,.05+.05*(1-t/4.2),.4+rnd()*1.8,[1.41,2.76,.53,3.9][i%4])}
 // the swarm underneath
 var len=Math.ceil(ac.sampleRate*2),buf=ac.createBuffer(1,len,ac.sampleRate),d=buf.getChannelData(0);for(i=0;i<len;i++)d[i]=rnd()*2-1;
 var hiss=ac.createBufferSource(),bp=ac.createBiquadFilter(),hg=ac.createGain();hiss.buffer=buf;hiss.loop=true;bp.type="bandpass";bp.Q.value=2.2;bp.frequency.setValueAtTime(260,t0);bp.frequency.exponentialRampToValueAtTime(3400,t0+4.15);bp.frequency.exponentialRampToValueAtTime(500,t0+4.45);bp.frequency.exponentialRampToValueAtTime(6000,t0+10.6);env(hg,[[0,0],[1,.02],[4.1,.3],[4.2,0],[4.5,.1],[10.8,0]]);hiss.connect(bp);bp.connect(hg);hg.connect(lim);hiss.start(t0);hiss.stop(t0+10.9);
 [55,55.7,82.9].forEach(function(f){var o=ac.createOscillator(),lp=ac.createBiquadFilter(),g=ac.createGain();o.type="sawtooth";o.frequency.setValueAtTime(f,t0);o.frequency.exponentialRampToValueAtTime(f*1.5,t0+4.15);lp.type="lowpass";lp.frequency.setValueAtTime(120,t0);lp.frequency.exponentialRampToValueAtTime(1500,t0+4.15);env(g,[[0,0],[1.5,.05],[4.1,.13],[4.2,0]]);o.connect(lp);lp.connect(g);g.connect(lim);o.start(t0);o.stop(t0+4.3)});
 // the reveal: something is still there. Sour tones a hair apart that sag as they fade, whispers, and symbols that fall.
 var E=11;
 for(i=0;i<80;i++){var q=Math.pow(i/80,1.25);t=4.5+5.6*q;chirp(t,(180+rnd()*620)*(1-q*.55),.12+.5*q,.045,.35+rnd()*.3,[1.06,1.41,2.09][i%3])}
 [[110,-.09],[116.9,-.05],[155.9,-.12],[164.2,-.07],[466.8,-.16],[493.1,-.11]].forEach(function(c,n){var o=ac.createOscillator(),g=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain(),hi=n>3,v=hi?.012:.05;o.type=hi?"sine":"triangle";
  o.frequency.setValueAtTime(c[0],t0+4.4);o.frequency.linearRampToValueAtTime(c[0]*(1+c[1]*.3),t0+8);o.frequency.exponentialRampToValueAtTime(c[0]*(1+c[1])*.94,t0+E+1.4);
  l.frequency.value=.7+n*.37;lg.gain.value=c[0]*.006;l.connect(lg);lg.connect(o.frequency);env(g,[[4.4,0],[6.6+n*.15,v],[9.6,v*1.25],[E,v*.6],[E+1.4,0]]);o.connect(g);g.connect(lim);o.start(t0+4.4);l.start(t0+4.4);o.stop(t0+E+1.5);l.stop(t0+E+1.5)});
 // whispers: noise through a mouth's two resonances, in uneven syllables, closer and closer to a word
 var wh=ac.createBufferSource(),wg=ac.createGain();wh.buffer=buf;wh.loop=true;wh.playbackRate.value=.8;[[700,1900],[430,2500],[850,1300]].forEach(function(m,n){m.forEach(function(f){var q=ac.createBiquadFilter(),g=ac.createGain();q.type="bandpass";q.Q.value=7;q.frequency.value=f;g.gain.setValueAtTime(0,t0);for(var s=5+n*.27;s<10.7;s+=.42+rnd()*.5){var p=.3+rnd()*.5;g.gain.setValueAtTime(0,t0+s);g.gain.linearRampToValueAtTime(p,t0+s+.07);g.gain.linearRampToValueAtTime(0,t0+s+.13+rnd()*.12)}wh.connect(q);q.connect(g);g.connect(wg)})});
 env(wg,[[4.8,0],[8.5,.5],[10.7,.7],[11,0]]);wg.connect(lim);wh.start(t0);wh.stop(t0+11.1);
 for(i=0;i<LAST.text.replace(/ /g,"").length;i++)chirp(LAST.out+LAST.step*i+.24,95-i*2,.05,.16,.5,3.3);
 // and one low breath out when the last letter is gone
 var ex=ac.createBufferSource(),el2=ac.createBiquadFilter(),eg=ac.createGain();ex.buffer=buf;ex.loop=true;el2.type="lowpass";el2.frequency.setValueAtTime(900,t0+12);el2.frequency.exponentialRampToValueAtTime(120,t0+13.7);env(eg,[[12,0],[12.3,.22],[13.8,0]]);ex.connect(el2);el2.connect(eg);eg.connect(lim);ex.start(t0+12);ex.stop(t0+13.9)}
function label(fx){return fx===W?"you got: "+W:fx.replace("-","−")}
