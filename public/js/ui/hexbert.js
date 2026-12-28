// H*xbert (Ghost Eyes hallucination #93; Jason, 2026-12-28; approved on "Hexbert Hallucination Preview 2.html"): the map
// tips back, its hexes rise into an arcade pyramid, and an arcade game plays itself on it until he has lit all 28.
// The player may light hexes and squish what chases him; he can't be squished, he only swears. He loses exactly one life.
//   await hexbert({ svg, calm, audio, drop, covered })   svg: the real map (hidden meanwhile); drop(): leave at once;
//                                                        covered(): something is over the map, the game waits
//   makeGame({ rnd, sfx, tokens, calm, low })            the game itself, without a page: step(dt), tap(x, y), draw(ctx).
//                                                        Its map is 390 wide, as measured on a phone (MAP_TOP: the map's top).
import { elementPicture } from "./screenpicture.js";
import { tokenBox } from "./tokenbox.js";

const MAP_TOP=341.9, COVERED_MAX=3*60;
const CSS = `.hx-layer{position:fixed;inset:0;z-index:30;pointer-events:none;overflow:hidden}.hx-layer canvas{position:absolute;inset:0;width:100%;height:100%}
.hx-pad{position:absolute;pointer-events:auto;touch-action:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
.map.hx-fade{transition:opacity .3s}.map.hx-gone{opacity:0!important;pointer-events:none}`;

export function hexbert({ svg, calm = false, audio = null, drop = () => false, covered = () => false }) {
  if (!document.getElementById("hx-css")) { const s = document.createElement("style"); s.id = "hx-css"; s.textContent = CSS; document.head.append(s); }
  const layer = document.createElement("div"), cv = document.createElement("canvas"), pad = document.createElement("div"), g = cv.getContext("2d");
  layer.className = "hx-layer"; layer.setAttribute("aria-hidden", "true"); pad.className = "hx-pad"; layer.append(cv, pad);
  // Where the map is right now (the page scrolls): k screen pixels to one of the game's, from the corner x, y.
  const place = () => { const m = svg.getScreenCTM(), b = svg.viewBox.baseVal, k = (m.a * b.width) / W; return { k, x: m.a * b.x + m.e, y: m.d * b.y + m.f - MAP_TOP * k }; };
  const at = place(), box = svg.getBoundingClientRect();
  const tokens = [...svg.querySelectorAll(".token-layer > g")].map((el) => ({ el, b: tokenBox(el), r: el.getBoundingClientRect() }))
    .filter(({ b, r }) => r.width && b.x > box.left && b.x < box.right && b.y > box.top && b.y < box.bottom)
    .map(({ el, b, r }) => { const img = elementPicture(el, 2); return { img, x: (b.x - at.x) / at.k, y: (b.y - at.y) / at.k, w: r.width / at.k, h: r.height / at.k, ox: (r.left + r.width / 2 - b.x) / at.k, oy: (r.top + r.height / 2 - b.y) / at.k }; });
  let out = null, play = null;
  if (audio) { out = audio.ctx.createGain(); out.gain.value = 0.7; out.connect(audio.out); play = makeSounds(audio.ctx, out); }
  const G = makeGame({ tokens, calm, low: (innerHeight - at.y) / at.k + 60, sfx: (n) => play?.(n) });
  document.body.append(layer);
  svg.classList.add("hx-fade", "hx-gone");
  pad.addEventListener("pointerdown", (ev) => { ev.preventDefault(); if (covered()) return; const p = place(); G.tap((ev.clientX - p.x) / p.k, (ev.clientY - p.y) / p.k); });
  let raf = 0;
  const draw = () => {
    const d = Math.min(2.5, devicePixelRatio || 1), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d), p = place(), r = svg.getBoundingClientRect();
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.setTransform(p.k * d, 0, 0, p.k * d, p.x * d, p.y * d);
    pad.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    G.draw(g);
  };
  return new Promise((done, fail) => {
    let last = performance.now(), waited = 0;
    const frame = (now) => {
      try {
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
        if (drop() || !svg.isConnected || waited > COVERED_MAX) return done(false);
        if (covered()) waited += dt; else { G.step(dt / 2); G.step(dt / 2); draw(); }
        if (G.over) { svg.classList.remove("hx-gone"); setTimeout(() => done(true), 320); return; }
        raf = requestAnimationFrame(frame);
      } catch (e) { fail(e); }
    };
    draw(); raf = requestAnimationFrame(frame);
  }).finally(() => {
    cancelAnimationFrame(raf); layer.remove(); svg.classList.remove("hx-gone"); setTimeout(() => svg.classList.remove("hx-fade"), 400);
    if (out) { out.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05); setTimeout(() => out.disconnect(), 500); }
  });
}

/* ---------- The game, as approved in the preview ---------- */
var ROWS=7,W=390,H=800,SWEAR="$%#&@!";
var PX=45.87,PY=26.49,RX=28.75,RY=24.9,STEP=14;           // the real map's hexes, measured
var CAM0={x:172,y:398.7,s:1,t:1},CAM1={x:195,y:474,s:.628,t:.8};
var DIRS={dl:[1,0],dr:[1,1],ul:[-1,-1],ur:[-1,0]};
var clamp=function(v,a,b){return v<a?a:v>b?b:v},mix=function(a,b,k){return a+(b-a)*k},ease=function(k){k=clamp(k,0,1);return k*k*(3-2*k)};
function lerpHex(a,b,k){var o="#",i;for(i=1;i<7;i+=2){var x=parseInt(a.substr(i,2),16),y=parseInt(b.substr(i,2),16);o+=("0"+Math.round(mix(x,y,clamp(k,0,1))).toString(16)).slice(-2)}return o}
export function makeGame(o){
  var rnd=o.rnd||Math.random,sfx=o.sfx||function(){},tokens=o.tokens||[],calm=Boolean(o.calm),low=o.low||H+60;
  var G={t:0,phase:"rise",pt:0,k:0,score:0,lives:3,died:false,over:false,helped:0,squished:0,lit:[],bump:[],glow:[],foes:[],pops:[],discs:[{r:3,c:-1,on:true,x:0},{r:3,c:4,on:true,x:0}],freeze:0,spawnIn:2.2,made:{die:0,egg:0,agent:0},snakeDone:0};
  var r,c;for(r=0;r<ROWS;r++){G.lit[r]=[];G.bump[r]=[];G.glow[r]=[];for(c=0;c<=r;c++){G.lit[r][c]=false;G.bump[r][c]=0;G.glow[r][c]=0}}
  var on=function(r,c){return r>=0&&r<ROWS&&c>=0&&c<=r};
  var hero=G.hero={kind:"hero",r:0,c:0,from:null,to:null,p:0,dir:"dr",wait:.6,say:0,squash:0,state:"in",y0:-140,look:0};
  G.count=function(){var n=0,r,c;for(r=0;r<ROWS;r++)for(c=0;c<=r;c++)if(G.lit[r][c])n++;return n};
  // ---- the camera: the flat map tips back and pulls away, then the rows rise one after another ----
  function cam(){var k=ease(G.k/.7);return{x:mix(CAM0.x,CAM1.x,k),y:mix(CAM0.y,CAM1.y,k),s:mix(1,CAM1.s,k),t:mix(1,CAM1.t,k)}}
  function rise(j){return ease((G.k-.25-j*.05)/.45)}
  function spot(i,j,z){var v=cam();return{x:v.x+i*PX*v.s,y:v.y+j*PY*v.s*v.t-z}}
  function at(r,c){var b=on(r,c)?G.bump[r][c]:0;return spot(2*c-r,r,(6-r)*STEP*rise(clamp(r,0,6))-b*5)}
  G.at=at;
  function pos(e){
    if(e.state=="in"){var a=at(e.r,e.c);return{x:a.x,y:a.y+e.y0,behind:false}}
    if(e.state=="fall")return{x:e.x,y:e.y,behind:e.behind};
    if(e.state=="ride")return{x:e.x,y:e.y,behind:false};
    if(!e.to){var q=at(e.r,e.c);return{x:q.x,y:q.y,behind:false}}
    var f=at(e.r,e.c),t=at(e.to[0],e.to[1]),k=clamp(e.p,0,1);
    return{x:mix(f.x,t.x,k),y:mix(f.y,t.y,k)-Math.sin(k*Math.PI)*22,behind:!on(e.to[0],e.to[1])&&e.to[0]<e.r&&k>.5};
  }
  G.pos=pos;
  var cells=function(e){return e.state!="go"?[]:e.to?[[e.r,e.c],e.to]:[[e.r,e.c]]};
  var same=function(a,b){return a[0]==b[0]&&a[1]==b[1]};
  function pop(x,y,text,col){G.pops.push({x:x,y:y,text:text,col:col||"#fff",t:0})}
  function light(r,c,by){
    G.bump[r][c]=-1;
    if(G.lit[r][c])return false;
    G.lit[r][c]=true;G.glow[r][c]=1;G.score+=25;if(by=="player")G.helped++;return true;
  }
  function hop(e,d,to){e.to=to||[e.r+DIRS[d][0],e.c+DIRS[d][1]];e.p=0;if(d)e.dir=d}
  function drop(e,vx){var p=pos(e);e.state="fall";e.x=p.x;e.y=p.y;e.vy=60;e.vx=vx||0;e.behind=p.behind;e.to=null}
  // ---- the hero plays by himself ----
  function dist(r,c){ // hops to the nearest dark hex
    var q=[[r,c,0]],seen={},n;seen[r+","+c]=1;
    while(q.length){n=q.shift();if(!G.lit[n[0]][n[1]])return n[2];
      for(var d in DIRS){var a=n[0]+DIRS[d][0],b=n[1]+DIRS[d][1];if(on(a,b)&&!seen[a+","+b]){seen[a+","+b]=1;q.push([a,b,n[2]+1])}}}
    return 0;
  }
  function danger(cell){ // 2: something is there; 1: the snake is next to it
    var w=0;G.foes.forEach(function(f){if(f.kind=="agent"||f.dead)return;cells(f).forEach(function(x){if(same(x,cell))w=2;else if(f.kind=="snake"&&Math.abs(x[0]-cell[0])==1&&w<1&&(x[1]-cell[1]==0||x[1]-cell[1]==x[0]-cell[0]))w=1})});return w;
  }
  function think(){
    var h=hero,snake=G.foes.filter(function(f){return f.kind=="snake"&&f.state=="go"&&!f.dead})[0],best=null,bs=1e9,d,a,b;
    // Time for his one accident, if nobody has caught him: he hops off the edge.
    if(!G.died&&(G.doom||G.count()>=17)){
      for(d in DIRS){a=h.r+DIRS[d][0];b=h.c+DIRS[d][1];if(!on(a,b)&&!G.discs.some(function(s){return s.on&&s.r==a&&s.c==b})){sfx("hop");hop(h,d);return}}
      hop(h,h.c*2<h.r?"dl":"dr");sfx("hop");return;
    }
    if(snake&&Math.abs(snake.r-h.r)+Math.abs(snake.c-h.c)<=3){
      for(d in DIRS){a=h.r+DIRS[d][0];b=h.c+DIRS[d][1];for(var i=0;i<2;i++)if(G.discs[i].on&&G.discs[i].r==a&&G.discs[i].c==b){sfx("hop");hop(h,d);return}}
    }
    for(d in DIRS){a=h.r+DIRS[d][0];b=h.c+DIRS[d][1];if(!on(a,b))continue;
      var w=danger([a,b]);if(w==2)continue;
      var s=dist(a,b)+(w?(G.died?3:.6):0)+rnd()*.5+(h.last&&same(h.last,[a,b])?.7:0);
      if(s<bs){bs=s;best=d}}
    if(best){h.last=[h.r,h.c];sfx("hop");hop(h,best)}else h.wait=.12;
  }
  function swear(){hero.say=1.5;sfx("swear")}
  function die(){G.died=true;G.lives=2}
  function clearFoes(){G.foes.forEach(function(f){if(!f.dead){var p=pos(f);pop(p.x,p.y-10,"","#fff");G.pops[G.pops.length-1].puff=true}});G.foes=[]}
  function caught(){die();G.phase="hit";G.pt=0;hero.to=null;sfx("hit");hero.say=1.7;setSwear=.18}
  var setSwear=0;
  // ---- who comes down the board ----
  function spawn(){
    var live=G.foes.length,egg=G.foes.some(function(f){return f.kind=="egg"||f.kind=="snake"}),n=G.count(),k;
    if(live>=3||G.t>90)return;
    if(!egg&&G.made.egg<3&&G.made.die>0&&rnd()<.6)k="egg";
    else if(G.made.agent<2&&n>7&&!G.foes.some(function(f){return f.kind=="agent"})&&rnd()<.5)k="agent";
    else k="die";
    var c=rnd()<.5?0:1;if(danger([1,c])||cells(hero).some(function(x){return same(x,[1,c])}))c=1-c;
    if(cells(hero).some(function(x){return same(x,[1,c])}))return;
    G.made[k]++;G.foes.push({kind:k,r:1,c:c,to:null,p:0,state:"in",y0:-150,wait:.25,dir:"dr",dead:0,spin:rnd()*6});
  }
  function foeThink(f){
    var opts,h=hero,hc=cells(h),bad=function(x){return G.died&&f.kind!="agent"&&hc.some(function(y){return same(x,y)})};
    if(f.kind=="snake"){
      if(h.state=="ride"||f.leap){ // he took the puck: the snake goes after him, off the edge
        var L=f.leap||h.rode;f.leap=L;var edge=[4,L.c<0?0:4];
        if(f.r==edge[0]&&f.c==edge[1]){f.off=true;hop(f,L.c<0?"ul":"ur");sfx("slither");return}
        opts=Object.keys(DIRS).filter(function(d){return on(f.r+DIRS[d][0],f.c+DIRS[d][1])});
        opts.sort(function(a,b){return gap(f,a,edge)-gap(f,b,edge)});hop(f,opts[0]);sfx("slither");return;
      }
      var goal=h.to&&on(h.to[0],h.to[1])?h.to:[h.r,h.c];
      opts=Object.keys(DIRS).filter(function(d){var x=[f.r+DIRS[d][0],f.c+DIRS[d][1]];return on(x[0],x[1])&&!bad(x)});
      if(!opts.length){f.wait=.2;return}
      opts.sort(function(a,b){return gap(f,a,goal)-gap(f,b,goal)});
      hop(f,opts[rnd()<.8?0:Math.min(1,opts.length-1)]);sfx("slither");return;
    }
    if(f.kind=="egg"&&f.r==ROWS-1){f.hatch=(f.hatch||0)+.001;return}
    opts=["dl","dr"].filter(function(d){return !bad([f.r+1,f.c+DIRS[d][1]])});
    if(!opts.length){f.wait=.2;return}
    hop(f,opts[Math.floor(rnd()*opts.length)]);sfx(f.kind=="agent"?"step":"thud");
  }
  function gap(f,d,g){var a=f.r+DIRS[d][0],b=f.c+DIRS[d][1];return Math.abs(a-g[0])+Math.abs((2*b-a)-(2*g[1]-g[0]))}
  function moveFoe(f,dt){
    if(f.dead){f.dead+=dt;return}
    f.spin+=dt*3;
    if(f.state=="in"){f.y0+=dt*330;if(f.y0>=0){f.y0=0;f.state="go";f.sq=1;sfx("thud")}return}
    if(f.state=="fall"){f.vy+=1100*dt;f.y+=f.vy*dt;f.x+=f.vx*dt;return}
    f.sq=Math.max(0,(f.sq||0)-dt*6);
    if(f.hatch){f.hatch+=dt;if(f.hatch>.9){f.kind="snake";f.hatch=0;f.wait=.35;sfx("hatch")}return}
    if(f.to){f.p+=dt/(f.kind=="snake"?.4:.42);
      if(f.p>=1){var x=f.to;if(!on(x[0],x[1])){f.p=1;if(f.off){var q=pos(f);pop(q.x,q.y-14,"500","#d8b4fe");G.score+=500;sfx("fall")}drop(f,x[1]<0?-20:x[1]>x[0]?20:0);return}
        f.r=x[0];f.c=x[1];f.to=null;f.p=0;f.sq=1;f.wait=f.kind=="snake"?.3:.22;
        if(f.kind=="agent"&&G.lit[f.r][f.c]&&G.phase=="play"){G.lit[f.r][f.c]=false;G.bump[f.r][f.c]=-.6;sfx("unlight")}}
    }else if((f.wait-=dt)<=0)foeThink(f);
  }
  function moveHero(dt){
    var h=hero;h.squash=Math.max(0,h.squash-dt*6);
    if(h.state=="in"){h.y0+=dt*360;if(h.y0>=0){h.y0=0;h.state="go";h.squash=1;h.wait=.35;sfx("land");if(G.phase=="play")light(h.r,h.c)}return}
    if(h.state=="fall"){h.vy+=1000*dt;h.y+=h.vy*dt;h.x+=h.vx*dt;if(h.y>low){h.state="gone";G.pt=0;G.phase="lost"}return}
    if(h.state=="ride"){h.p+=dt/1.5;var a=h.a,b=at(0,0),k=ease(h.p);h.x=mix(a.x,b.x,k);h.y=mix(a.y,b.y-46,k)-Math.sin(k*Math.PI)*8;
      if(h.p>=1){h.rode.on=false;h.state="in";h.r=0;h.c=0;h.to=null;h.p=0;h.y0=-46}return}
    if(h.to){h.p+=dt/.4;if(h.p>=1){var t=h.to,disc=G.discs.filter(function(d){return d.on&&d.r==t[0]&&d.c==t[1]})[0];
        if(disc){h.a=at(disc.r,disc.c);h.x=h.a.x;h.y=h.a.y;h.state="ride";h.rode=disc;h.p=0;h.to=null;sfx("ride");return}
        if(!on(t[0],t[1])){h.p=1;die();drop(h,t[1]<0?-26:t[1]>t[0]?26:0);h.say=1.4;sfx("swear");sfx("fall");return}
        h.r=t[0];h.c=t[1];h.to=null;h.p=0;h.squash=1;h.wait=.16;light(h.r,h.c)}
    }else if((h.wait-=dt)<=0)think();
  }
  function meet(){ // someone on the same hex, or passing each other
    if(hero.state!="go")return;var hp=pos(hero);
    for(var i=0;i<G.foes.length;i++){var f=G.foes[i];if(f.dead||f.state!="go"||f.hatch&&G.died)continue;var p=pos(f);
      if(Math.abs(p.x-hp.x)<13&&Math.abs(p.y-hp.y)<13){
        if(f.kind=="agent"){f.dead=.001;G.score+=300;pop(p.x,p.y-20,"300","#86efac");sfx("catch")}
        else if(!G.died){caught();return}}}
  }
  function clean(){G.foes=G.foes.filter(function(f){return !(f.dead>.6)&&!(f.state=="fall"&&f.y>low)})}
  G.step=function(dt){
    G.t+=dt;G.pt+=dt;hero.say=Math.max(0,hero.say-dt);
    var r,c;for(r=0;r<ROWS;r++)for(c=0;c<=r;c++){G.bump[r][c]+=(0-G.bump[r][c])*Math.min(1,dt*12);G.glow[r][c]=Math.max(0,G.glow[r][c]-dt*2.5)}
    G.pops=G.pops.filter(function(p){return(p.t+=dt)<1});
    switch(G.phase){
      case"rise":if(!G.rumbled&&G.pt>.05){G.rumbled=true;sfx("rise")}G.k=clamp((G.pt-.5)/2.6,0,1);if(G.pt>3.3){G.phase="coin";G.pt=0}break;
      case"coin":if(!G.coined&&G.pt>.7){G.coined=true;sfx("coin")}if(G.pt>1.7){G.phase="play";G.pt=0;sfx("start")}break;
      case"play":
        moveHero(dt);if(G.phase!="play")break;
        G.foes.forEach(function(f){moveFoe(f,dt)});meet();clean();
        if((G.spawnIn-=dt)<=0){if(hero.state=="go")spawn();G.spawnIn=1.9+rnd()*1.5}
        if(G.count()==28&&hero.state=="go"&&!hero.to){if(!G.died)G.doom=true;else{G.phase="win";G.pt=0;clearFoes();sfx("win")}}
        break;
      case"hit":if(setSwear>0&&(setSwear-=dt)<=0)sfx("swear");if(G.pt>1.9){clearFoes();G.phase="back";G.pt=0;hero.state="in";hero.y0=-150;hero.to=null;G.spawnIn=2.5}break;
      case"lost":clearFoes();if(G.pt>.7){G.phase="back";G.pt=0;hero.state="in";hero.r=0;hero.c=0;hero.y0=-150;hero.to=null;G.spawnIn=2.5}break;
      case"back":moveHero(dt);if(hero.state=="go"){G.phase="play";light(hero.r,hero.c)}break;
      case"win":if(G.pt>3.4){G.phase="bye";G.pt=0;hero.say=1.5;hero.look=1;sfx("swear")}break;
      case"bye":if(G.pt>1.5&&hero.state=="go"){hero.look=0;sfx("fall");drop(hero,30);hero.vy=-330}
        if(hero.state=="fall"){hero.vy+=1000*dt;hero.y+=hero.vy*dt;hero.x+=hero.vx*dt;if(hero.y>low)hero.state="gone"}
        if(G.pt>2.8){G.phase="sink";G.pt=0;sfx("sink")}break;
      case"sink":G.k=1-clamp(G.pt/2.2,0,1);if(G.pt>3){G.over=true}if(!G.thunk&&G.pt>2.75){G.thunk=true;sfx("thunk")}break;
    }
  };
  G.tap=function(x,y){ // returns what was hit
    if(G.phase!="play"&&G.phase!="back"&&G.phase!="hit"&&G.phase!="coin")return null;
    var p,best=null,bd=1e9,i,d,near=function(e,up){p=pos(e);return Math.hypot(x-p.x,y-(p.y-up))};
    for(i=0;i<G.foes.length;i++){var f=G.foes[i];if(f.dead)continue;d=near(f,11);if(d<22&&d<bd){bd=d;best=f}}
    d=G.phase!="coin"&&hero.state!="gone"?near(hero,14):99;
    if(d<20&&d<bd){swear();return"hero"}
    if(best&&G.phase!="hit"){best.x=pos(best).x;best.y=pos(best).y;best.dead=.001;best.squish=true;G.squished++;var s=best.kind=="snake"?500:best.kind=="agent"?300:100;G.score+=s;pop(best.x,best.y-22,""+s,"#fde68a");sfx("squish");return"foe"}
    var hit=null;bd=1e9;for(var r=0;r<ROWS;r++)for(var c=0;c<=r;c++){p=at(r,c);var dx=Math.abs(x-p.x)/20,dy=(y-p.y-5)/17;d=dx*dx+dy*dy;if(d<1.35&&d<bd){bd=d;hit=[r,c]}}
    if(hit&&G.phase!="coin"){var was=light(hit[0],hit[1],"player");sfx(was?"zap":"tick");return"hex"}
    return null;
  };
  // ================= drawing =================
  function hexPath(g,x,y,rx,ry){g.beginPath();g.moveTo(x-rx,y);g.lineTo(x-rx/2,y-ry);g.lineTo(x+rx/2,y-ry);g.lineTo(x+rx,y);g.lineTo(x+rx/2,y+ry);g.lineTo(x-rx/2,y+ry);g.closePath()}
  function block(g,i,j,inP,r,c){
    var v=cam(),k=inP?rise(j):0,z=inP?(6-j)*STEP*k-G.bump[r][c]*-5:0,p=spot(i,j,z),rx=RX*v.s,ry=RY*v.s*v.t,shake=G.phase=="rise"&&G.pt<1?Math.sin(G.pt*70+i*3+j)*1.2*(1-G.pt):0;
    p.y+=shake;
    var real=i>=-3&&i<=4&&j>=-1&&j<=6; // on the player's own map
    var a=inP?(real?1:ease((G.k-.05)/.4)):1-ease(G.k/.45);if(a<=.01)return;g.globalAlpha=a;
    var win=G.phase=="win"?Math.floor(G.pt*(calm?1.5:9)+r+c)%4:-1,lit=inP&&G.lit[r][c]?1:0,fade=G.phase=="sink"?clamp(G.k*2-.4,0,1):k;
    var top=lerpHex("#121b16",lit?"#ffd23f":"#3a5fd6",fade);if(win>=0)top=["#ffd23f","#4ade80","#38bdf8","#f472d0"][win];
    if(inP&&k>0){var dep=(j>=5?STEP*1.9:STEP*2.15)*k+2;
      var face=function(col,pts){g.fillStyle=col;g.beginPath();g.moveTo(pts[0],pts[1]);g.lineTo(pts[2],pts[3]);g.lineTo(pts[2],pts[3]+dep);g.lineTo(pts[0],pts[1]+dep);g.closePath();g.fill()};
      face(lerpHex("#121b16","#1d4a52",fade),[p.x-rx,p.y,p.x-rx/2,p.y+ry]);
      face(lerpHex("#121b16","#357f86",fade),[p.x-rx/2,p.y+ry,p.x+rx/2,p.y+ry]);
      face(lerpHex("#121b16","#5cb3b0",fade),[p.x+rx/2,p.y+ry,p.x+rx,p.y]);}
    hexPath(g,p.x,p.y,rx,ry);g.fillStyle=top;g.fill();g.lineWidth=1.2*mix(1,.8,G.k);g.strokeStyle=lerpHex("#2f4236",lit?"#fff3b0":"#7f9bff",fade);g.stroke();
    if(!calm&&inP&&G.glow[r][c]>0){g.globalAlpha=a*G.glow[r][c]*.8;g.fillStyle="#fff";g.fill()}
    g.globalAlpha=1;
  }
  function shadow(g,e){if(e.state!="go")return;var f=at(e.r,e.c),x=f.x,y=f.y;if(e.to){if(!on(e.to[0],e.to[1]))return;var t=at(e.to[0],e.to[1]),k=e.p<.5?0:1;x=mix(f.x,t.x,e.p);y=k?t.y:f.y}g.fillStyle="rgba(0,0,0,.35)";g.beginPath();g.ellipse(x,y+1,9,4,0,0,7);g.fill()}
  // His fur: tufts laid from the bottom up, each one orange or purple by the patch it grows from.
  var COAT=[];
  function coat(back){
    if(COAT[back])return COAT[back];
    var cv=document.createElement("canvas"),q=8,g=cv.getContext("2d"),n=7+back*50;cv.width=cv.height=40*q;g.scale(q,q);g.translate(20,38);g.lineCap="round";
    var R=function(){n=(n*16807)%2147483647;return n/2147483647};R();R();
    var spots=back?[[-6,-22,5.6],[5,-12,6],[7,-25,3.6]]:[[-8,-13,5.4],[7.5,-20,4.6],[1,-29,4.4],[4,-7,3.6]];
    var purple=function(x,y){return spots.some(function(p){return Math.hypot(x-p[0],(y-p[1]))<p[2]+Math.sin(x*2+y*3)*.7})};
    var tuft=function(x,y,a,len,w,shade){var p=purple(x,y),c=p?["#5b21b6","#7c3aed","#a466f5","#c9a0ff"]:["#b84a08","#ea6f12","#fb9330","#ffc067"],ex=x+Math.cos(a)*len,ey=y+Math.sin(a)*len,nx=-Math.sin(a)*w,ny=Math.cos(a)*w;
      g.fillStyle=c[shade];g.beginPath();g.moveTo(x-nx,y-ny);g.quadraticCurveTo(x+Math.cos(a)*len*.6-nx*.7,y+Math.sin(a)*len*.6-ny*.7,ex,ey);g.quadraticCurveTo(x+Math.cos(a)*len*.6+nx*.7,y+Math.sin(a)*len*.6+ny*.7,x+nx,y+ny);g.closePath();g.fill()};
    var k,a,r;
    for(k=0;k<54;k++){a=k/54*6.283;tuft(Math.cos(a)*9,-17+Math.sin(a)*9,a+.5*Math.cos(a)*(Math.sin(a)<.3?1:.4)+(R()-.5)*.5,4.6+R()*3,1.7,R()<.5?0:1)}   // the shaggy edge
    g.fillStyle="#d9620d";g.beginPath();g.arc(0,-17,9.6,0,7);g.fill();
    for(r=9.6;r>=0;r-=1.15)for(k=0;k<Math.max(1,r*4.4);k++){a=R()*6.283;var x=Math.cos(a)*r,y=-17+Math.sin(a)*r,lightness=(-(y+17)-x*.6)/14+R()*.55;
      tuft(x,y,Math.atan2(7+y+17,x*.75)+(R()-.5)*.7,3+R()*2.2,.95,lightness>.75?3:lightness>.25?2:lightness>-.25?1:0)}
    [[-3.4,-2.1],[-.8,-1.65],[2.2,-1.2]].forEach(function(t,z){tuft(t[0]*.7,-26.4,t[1],7.4-z%2*1.4,1.5,1+z%2)});   // a cowlick
    return COAT[back]=cv;
  }
  // The hero: a shaggy orange-and-purple fellow with a tube for a mouth, and one cybernetic eye.
  function drawHero(g,x,y,e,s){
    var up=e.dir[0]=="u"&&!e.look&&!(e.say>0),flip=(e.dir[1]=="l"&&!e.look)?-1:1,air=e.to||e.state=="fall"||e.state=="in",sq=e.squash||0;
    g.save();g.translate(x,y);g.scale((s||1)*(1+sq*.16)*flip,(s||1)*(1-sq*.2));if(e.state=="fall")g.rotate((e.y-300)*.012);
    g.lineCap="round";g.lineJoin="round";
    var ly=air?-1:0; // legs
    g.strokeStyle="#c2510c";g.lineWidth=3.2;g.beginPath();g.moveTo(-4,-7);g.lineTo(air?-6:-4,ly-1);g.moveTo(4,-7);g.lineTo(air?6.5:4.5,ly-1);g.stroke();
    g.fillStyle="#ea6a12";g.beginPath();g.ellipse(air?-4.5:-2.5,ly,4,2.2,0,0,7);g.ellipse(air?8:6,ly,4,2.2,0,0,7);g.fill();
    g.drawImage(coat(up?1:0),-20,-38,40,40);
    if(up){ // his back
      g.strokeStyle="#f98a1d";g.lineWidth=5.5;g.beginPath();g.moveTo(8,-18);g.lineTo(13,-17);g.stroke();
    }else{
      var lx=e.look?0:2.2,mx=e.look?1:3;
      // the mouth: a long tube, open at the end
      var ex=e.look?1:15,ey=e.look?-6.5:-8.5,sx=e.look?1:5,sy=-14;
      g.strokeStyle="#b84a08";g.lineWidth=8.6;g.beginPath();g.moveTo(sx,sy);g.lineTo(ex,ey);g.stroke();
      g.strokeStyle="#fb9a35";g.lineWidth=6.8;g.beginPath();g.moveTo(sx,sy);g.lineTo(ex,ey);g.stroke();
      g.save();g.translate(ex+(e.look?0:2.2),ey+(e.look?2:1.4));g.rotate(e.look?0:-.95);g.fillStyle="#ffc071";g.beginPath();g.ellipse(0,0,5.2,3.4,0,0,7);g.fill();g.fillStyle="#3b0f02";g.beginPath();g.ellipse(0,0,3.5,(e.say>0?2.7:2),0,0,7);g.fill();g.restore();
      // the eyes: one real, one Ghost Eye
      g.fillStyle="#fff";g.beginPath();g.ellipse(mx-4.6,-25,4.1,5.4,0,0,7);g.fill();
      g.fillStyle="#0b2a33";g.beginPath();g.ellipse(mx+4.6,-25,4.4,5.6,0,0,7);g.fill();g.strokeStyle="#9fb4bd";g.lineWidth=1.3;g.stroke();
      g.fillStyle="#22e3ff";g.beginPath();g.arc(mx+4.6+lx*.5,-24.4,2.1,0,7);g.fill();g.fillStyle="#eaffff";g.beginPath();g.arc(mx+4.1+lx*.5,-25,.7,0,7);g.fill();
      g.fillStyle="#141414";g.beginPath();g.ellipse(mx-4.6+lx*.7,-24.2,1.9,2.9,0,0,7);g.fill();
      if(e.say>0){g.strokeStyle="#7c2d06";g.lineWidth=1.8;g.beginPath();g.moveTo(mx-9,-32);g.lineTo(mx-1.6,-29.4);g.moveTo(mx+9.4,-32);g.lineTo(mx+1.6,-29.4);g.stroke()}
    }
    g.restore();
  }
  function drawFoe(g,f){
    var p=pos(f);if(f.dead){p={x:f.x!=null?f.x:p.x,y:f.y!=null?f.y:p.y};}
    g.save();g.translate(p.x,p.y);
    var q=f.sq||0,sx=1+q*.18,sy=1-q*.22;if(f.dead){if(!f.squish){g.globalAlpha=clamp(1-f.dead*2,0,1);g.translate(0,-f.dead*30)}else{sx=1.55;sy=.16;g.globalAlpha=clamp(1.6-f.dead*2.7,0,1)}}
    g.scale(sx,sy);
    if(f.kind=="die"){ // a d20 that got loose
      g.translate(0,-9);g.rotate(f.to||f.state!="go"?f.spin:Math.round(f.spin/1.0472)*1.0472);
      g.fillStyle="#d92bb0";g.beginPath();for(var i=0;i<6;i++)g.lineTo(Math.cos(i*1.0472+.5236)*9.5,Math.sin(i*1.0472+.5236)*9.5);g.closePath();g.fill();
      g.strokeStyle="#ffc2ee";g.lineWidth=1;g.stroke();g.fillStyle="#f56bd3";g.beginPath();g.moveTo(0,-6.5);g.lineTo(5.6,3.3);g.lineTo(-5.6,3.3);g.closePath();g.fill();g.stroke();
      g.fillStyle="#3d0530";g.font="700 6px ui-monospace,Consolas,monospace";g.textAlign="center";g.fillText("20",0,2.4);
    }else if(f.kind=="egg"){
      if(f.hatch)g.rotate(Math.sin(f.hatch*45)*.22);
      var e=g.createRadialGradient(-3,-13,1,0,-9,10);e.addColorStop(0,"#e9d5ff");e.addColorStop(1,"#7e22ce");g.fillStyle=e;g.beginPath();g.ellipse(0,-9,8.6,9.4,0,0,7);g.fill();
      if(f.hatch>.35){g.strokeStyle="#2e0854";g.lineWidth=1.4;g.beginPath();g.moveTo(-8,-10);g.lineTo(-4,-7);g.lineTo(-1,-11);g.lineTo(3,-7);g.lineTo(8,-10);g.stroke()}
    }else if(f.kind=="snake"){ // a cable that wants to be plugged into something
      var fl=f.dir[1]=="l"?-1:1,st=f.to?1.35:1;g.scale(fl,1);g.lineCap="round";
      g.strokeStyle="#4c1d95";g.lineWidth=5.4;var coil=function(){g.beginPath();for(var t=0;t<=30;t++){var a=t/30;g.lineTo(Math.sin(a*Math.PI*4)*mix(8.5,3,a),-2-a*19*st)}g.stroke()};coil();g.strokeStyle="#a855f7";g.lineWidth=3.6;coil();
      g.translate(0,-22*st);g.fillStyle="#d8b4fe";g.beginPath();g.moveTo(-5,3);g.lineTo(-5,-6);g.quadraticCurveTo(0,-10,6,-6);g.lineTo(9,-3);g.lineTo(9,2);g.lineTo(4,4);g.closePath();g.fill();
      g.strokeStyle="#e5e7eb";g.lineWidth=1.7;g.beginPath();g.moveTo(9,-2);g.lineTo(13.5,-2);g.moveTo(9,1.2);g.lineTo(13.5,1.2);g.stroke();
      g.fillStyle="#fff";g.beginPath();g.arc(0,-4.4,2.6,0,7);g.arc(5,-4.4,2.4,0,7);g.fill();g.fillStyle="#1e0636";g.beginPath();g.arc(1,-4,1.2,0,7);g.arc(5.8,-4,1.2,0,7);g.fill();g.strokeStyle="#4c1d95";g.lineWidth=1.3;g.beginPath();g.moveTo(-3,-8);g.lineTo(1.6,-6);g.moveTo(8,-8);g.lineTo(4,-6);g.stroke();
    }else{ // a little Grey in a suit, putting everything back the way it was
      var fx=f.dir[1]=="l"?-1:1;g.scale(fx,1);g.fillStyle="#1f2937";g.fillRect(-4.5,-3,3.6,3.4);g.fillRect(1,-3,3.6,3.4);g.beginPath();g.moveTo(-6,-2);g.lineTo(-5,-12);g.lineTo(5,-12);g.lineTo(6,-2);g.closePath();g.fill();
      g.fillStyle="#fff";g.beginPath();g.moveTo(-1,-12);g.lineTo(4,-12);g.lineTo(1.6,-6);g.closePath();g.fill();g.fillStyle="#111";g.fillRect(1,-11.5,1.3,5);
      g.fillStyle="#86d69a";g.beginPath();g.ellipse(.5,-18,6.6,7.2,0,0,7);g.fill();g.fillStyle="#0a0a0a";g.fillRect(-4,-20.5,11.5,1.2);g.beginPath();g.ellipse(-.8,-18.6,2.9,2.4,0,0,7);g.ellipse(5,-18.6,2.7,2.4,0,0,7);g.fill();
      g.fillStyle="#111827";g.beginPath();g.ellipse(0,-23.4,8.6,1.8,0,0,7);g.fill();g.fillRect(-5,-29,10,5.4);g.fillStyle="#6b7280";g.fillRect(-5,-25.2,10,1.3);
    }
    g.restore();
    if(f.squish){g.save();g.globalAlpha=clamp(1.3-f.dead*2.4,0,1);g.fillStyle={die:"#f56bd3",egg:"#c084fc",snake:"#a855f7",agent:"#86d69a"}[f.kind];for(var n=0;n<9;n++){var an=n*.7+f.spin,di=Math.min(1,f.dead*5)*(12+n%3*7);g.beginPath();g.arc(p.x+Math.cos(an)*di,p.y-3+Math.sin(an)*di*.6+f.dead*f.dead*60,2.4-n%3*.5,0,7);g.fill()}g.restore()}
  }
  function drawDisc(g,x,y){g.save();g.translate(x,y);g.fillStyle="#7a1f58";g.beginPath();g.ellipse(0,3,13,5.4,0,0,7);g.fill();g.fillStyle="#d6428f";g.fillRect(-13,0,26,3);g.fillStyle="#2ebd68";g.beginPath();g.ellipse(0,0,13,5.4,0,0,7);g.fill();g.fillStyle="#3a1029";g.beginPath();g.ellipse(0,0,10.6,4,0,0,7);g.fill();for(var i=0;i<5;i++){var a=(G.t*3+i*1.2566)%6.283;if(Math.sin(a)>.1){g.fillStyle="#38bdf8";g.beginPath();g.ellipse(Math.cos(a)*11.6,2+Math.sin(a)*4,1.5*Math.sin(a)+.3,1.8,0,0,7);g.fill()}}g.restore()}
  function text(g,s,x,y,size,col,al){g.font="800 "+size+"px ui-monospace,Consolas,Menlo,monospace";g.textAlign=al||"left";g.lineWidth=3;g.strokeStyle="rgba(4,10,8,.9)";g.lineJoin="round";g.strokeText(s,x,y);g.fillStyle=col;g.fillText(s,x,y)}
  function bubble(g,x,y){var w=74,h=26,bx=clamp(x-w/2,4,W-w-4),by=y-68;g.save();g.fillStyle="#fff";g.strokeStyle="#111";g.lineWidth=2;g.lineJoin="round";g.beginPath();g.ellipse(bx+w/2,by+h/2,w/2,h/2+2,0,0,7);g.stroke();g.beginPath();g.moveTo(x-7,by+h-3);g.lineTo(x+1,by+h+11);g.lineTo(x+7,by+h-4);g.stroke();g.fill();g.beginPath();g.ellipse(bx+w/2,by+h/2,w/2,h/2+2,0,0,7);g.fill();g.fillStyle="#111";g.font="800 16px ui-monospace,Consolas,Menlo,monospace";g.textAlign="center";g.fillText(SWEAR,bx+w/2,by+h/2+5.5);g.restore()}
  // The real tokens (their pictures): the rising board throws them off, and they drop back where they stood.
  function drawTokens(g){tokens.forEach(function(q,n){
    var x,y,a=0,s=1,i=(q.x-CAM0.x)/PX,j=(q.y-CAM0.y)/PY;
    if(G.phase=="rise"){var u=G.pt-1.35-n*.12,inP=j>-.6&&Math.abs(i)<=j+1,p=u<0||!q.at?spot(i,j,inP?(6-clamp(j,0,6))*STEP*rise(clamp(j,0,6)):0):q.at;
      if(u<0){x=p.x;y=p.y;s=cam().s}else{q.at=p;x=p.x+u*105*(n%2?-1:1);y=p.y-u*330+u*u*520;a=u*9*(n%2?-1:1);s=.75}if(y>low+40)return}
    else if(G.phase=="sink"&&G.pt>2.2){var v=G.pt-2.2;x=q.x;y=v<.55?q.y-430*(1-v/.55):q.y-Math.abs(Math.sin((v-.55)*14))*7*Math.max(0,1-(v-.55)*4)}
    else return;
    g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);g.drawImage(q.img,(q.ox||0)-q.w/2,(q.oy||0)-q.h/2,q.w,q.h);g.restore()})}
  G.draw=function(g){
    var i,j,r,c,h=hero;
    // blocks, back to front
    for(j=-1;j<ROWS;j++)for(i=-6;i<=6;i++){
      if((i+j)&1)continue;var inP=j>=0&&Math.abs(i)<=j;r=j;c=(i+j)/2;
      if(!inP&&(i<-3||i>4))continue;if(inP)continue;if(G.k<.5)block(g,i,j,false,0,0)}
    var hp=h.state!="gone"&&G.phase!="rise"&&G.phase!="coin"&&G.phase!="sink"&&!(G.phase=="win"&&false)?pos(h):null;
    if(hp&&hp.behind)drawHero(g,hp.x,hp.y,h);
    G.foes.forEach(function(f){if(pos(f).behind)drawFoe(g,f)});
    for(r=0;r<ROWS;r++)for(c=0;c<=r;c++)block(g,2*c-r,r,true,r,c);
    if(G.k>=1&&G.phase!="sink")G.discs.forEach(function(d){if(d.on&&!(h.state=="ride"&&h.rode==d)){var p=at(d.r,d.c);drawDisc(g,p.x,p.y+Math.sin(G.t*3+d.c)*1.5)}});
    if(hp&&h.state=="ride")drawDisc(g,hp.x,hp.y+2);
    var list=G.foes.filter(function(f){return !pos(f).behind}).map(function(f){return{y:f.dead?f.y||pos(f).y:pos(f).y,f:f}});if(hp&&!hp.behind)list.push({y:hp.y+.1,h:true});
    list.sort(function(a,b){return a.y-b.y});
    list.forEach(function(q){if(q.h){shadow(g,h);if(calm||G.phase!="hit"||G.pt<1.7||Math.floor(G.pt*20)%2)drawHero(g,hp.x,hp.y,h)}else{if(!q.f.dead)shadow(g,q.f);drawFoe(g,q.f)}});
    drawTokens(g);
    G.pops.forEach(function(p){g.globalAlpha=1-p.t;if(p.puff){g.fillStyle="#fff";for(var n=0;n<6;n++){g.beginPath();g.arc(p.x+Math.cos(n)*p.t*26,p.y+Math.sin(n)*p.t*26,4*(1-p.t),0,7);g.fill()}}else text(g,p.text,p.x,p.y-p.t*18,13,p.col,"center");g.globalAlpha=1});
    if(hp&&h.say>0&&hp.y<low)bubble(g,hp.x,Math.max(hp.y,96));
    // the arcade's own writing, in the empty corners beside the top of the board
    var up=G.phase=="rise"?0:G.phase=="sink"?G.k*2-1:1;if(up>0){g.globalAlpha=clamp(up,0,1);
      text(g,"PLAYER 1",10,356,12,"#f472d0");text(g,""+Math.round(G.score),10,373,16,"#ffd23f");
      text(g,"CHANGE TO:",10,391,9,"#9fe8c0");hexPath(g,82,388,10,7);g.fillStyle="#ffd23f";g.fill();
      text(g,"H*XBERT",380,356,12,"#fb9a35","right");text(g,"LEVEL 1",380,371,10,"#9fe8c0","right");text(g,"ROUND 1",380,384,10,"#9fe8c0","right");
      for(i=0;i<G.lives;i++)drawHero(g,20+i*24,424,{dir:"dr",say:0,squash:0,state:"go"},.62);
      if(G.phase=="coin"){if(G.pt<.7){if(calm||Math.floor(G.pt*8)%2==0)text(g,"INSERT COIN",195,470,22,"#fff","center")}else text(g,"CREDIT 01",195,470,22,"#ffd23f","center")}
      if(G.phase=="play"&&G.pt<1.1&&!G.died)text(g,"READY!",195,470,22,"#fff","center");
      if(G.phase=="win"){text(g,"BOARD CLEAR!",195,455,24,"#fff","center");if(G.helped+G.squished)text(g,"PLAYER 2 HELPED: "+G.helped+" HEXES, "+G.squished+" SQUISHED",195,478,11,"#fff","center")}
      g.globalAlpha=1}
  };
  return G;
}

/* ---------- Its sounds, made in code ---------- */
function makeSounds(ac,out){
  function tone(type,f0,f1,t,len,vol){var t0=ac.currentTime+t,o=ac.createOscillator(),v=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t0);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t0+len);v.gain.setValueAtTime(0,t0);v.gain.linearRampToValueAtTime(vol,t0+.006);v.gain.setValueAtTime(vol,t0+len*.6);v.gain.linearRampToValueAtTime(0,t0+len);o.connect(v);v.connect(out);o.start(t0);o.stop(t0+len+.02)}
  function noise(t,len,vol,f0,f1){var n=Math.floor(ac.sampleRate*len),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0),i;for(i=0;i<n;i++)d[i]=Math.random()*2-1;var s=ac.createBufferSource(),f=ac.createBiquadFilter(),v=ac.createGain(),t0=ac.currentTime+t;s.buffer=b;f.type="lowpass";f.frequency.setValueAtTime(f0,t0);f.frequency.exponentialRampToValueAtTime(f1,t0+len);v.gain.setValueAtTime(vol,t0);v.gain.linearRampToValueAtTime(0,t0+len);s.connect(f);f.connect(v);v.connect(out);s.start(t0)}
  function seq(list,step,type,vol){list.forEach(function(f,i){if(f)tone(type,f,f,i*step,step*.9,vol)})}
  // Nonsense in a robot voice: a buzz through a moving mouth.
  function swear(){var t=0,i;for(i=0;i<7;i++){var len=.09+Math.random()*.09,f=110+Math.random()*190,t0=ac.currentTime+t,o=ac.createOscillator(),b=ac.createBiquadFilter(),b2=ac.createBiquadFilter(),v=ac.createGain();o.type="sawtooth";o.frequency.setValueAtTime(f,t0);o.frequency.linearRampToValueAtTime(f*(.7+Math.random()*.9),t0+len);b.type=b2.type="bandpass";b.Q.value=5;b2.Q.value=8;b.frequency.setValueAtTime(400+Math.random()*700,t0);b.frequency.linearRampToValueAtTime(400+Math.random()*900,t0+len);b2.frequency.value=1200+Math.random()*1500;v.gain.setValueAtTime(0,t0);v.gain.linearRampToValueAtTime(.55,t0+.012);v.gain.linearRampToValueAtTime(0,t0+len);o.connect(b);o.connect(b2);b.connect(v);b2.connect(v);v.connect(out);o.start(t0);o.stop(t0+len+.02);t+=len*(.95+Math.random()*.4)}}
  var S={
    rise:function(){noise(0,3.1,.4,90,420);for(var i=0;i<7;i++)tone("square",70+i*22,60+i*22,.9+i*.24,.16,.07)},
    sink:function(){noise(0,2.3,.32,420,80);for(var i=0;i<7;i++)tone("square",200-i*22,170-i*20,i*.24,.15,.06)},
    coin:function(){tone("square",988,988,0,.08,.13);tone("square",1319,1319,.08,.4,.13)},
    start:function(){seq([392,523,659,784,659,1047],.085,"square",.1)},
    hop:function(){tone("square",300,640,0,.1,.08)},land:function(){tone("triangle",240,90,0,.12,.25)},
    thud:function(){tone("triangle",170,80,0,.09,.2)},step:function(){tone("square",880,660,0,.05,.05)},
    slither:function(){tone("sawtooth",150,260,0,.1,.06)},hatch:function(){seq([220,277,330,440],.05,"sawtooth",.07)},
    unlight:function(){tone("square",520,260,0,.12,.07)},zap:function(){tone("square",660,1320,0,.09,.09)},tick:function(){tone("square",420,400,0,.03,.05)},
    catch:function(){seq([784,988,1175],.05,"square",.09)},squish:function(){noise(0,.16,.4,1800,160);tone("sine",420,70,0,.17,.3)},
    hit:function(){tone("sawtooth",330,70,0,.35,.16);noise(0,.2,.2,1200,200)},
    fall:function(){tone("square",1100,120,0,1.05,.08);tone("triangle",90,40,1.1,.25,.4)},
    ride:function(){for(var i=0;i<14;i++)tone("square",330*Math.pow(1.0595,i*1.6),340*Math.pow(1.0595,i*1.6),i*.1,.08,.07)},
    thunk:function(){tone("triangle",140,45,0,.22,.5);noise(0,.08,.2,900,200)},swear:swear,
    win:function(){seq([523,523,659,784,659,784,1047,0,880,1047,1319,1047,1319,1568,1568,1568],.105,"square",.1);seq([131,0,196,0,131,0,196,0,175,0,262,0,196,0,262,262],.105,"triangle",.22)}
  };
  return function(n){try{S[n]&&S[n]()}catch(e){}};
}
