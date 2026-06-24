// map.js — the interactive core. Builds the SVG map (graticule, sea-boundary lines, land,
// lakes), owns the viewBox/projection state and all pan/zoom/fit math, wires pointer +
// touch interaction, hover/tap water naming, and the country mark classes.
//
// Every piece of mutable runtime state the prototype kept as single-scope globals
// (paths, featBounds, BX0..BY1, vb, MINW/MAXW, tip) stays LOCAL to this module, so no
// cross-module boundary ever mutates it — that is what keeps behavior bit-identical to
// reference/atlas_mobile5.html. Quiz/openDossier are imported only for use inside event
// handlers (call-time), so the import cycle resolves: their bindings need not be ready
// while this module's body runs, only when a user later clicks/taps.
import { project, geomToPath } from './projection.js';
import { SEAS, SEABOUNDS } from './water-data.js';
import { WORLD, DATA, WORLDIDS, LAKES } from './data.js';
import { $, svgNS, globe, clamp, flagImg } from './util.js';
import { Quiz } from './quiz.js';
import { openDossier } from './dossier.js';

/* ---------- build map ---------- */
const paths={}, featBounds={};
let BX0=Infinity,BY0=Infinity,BX1=-Infinity,BY1=-Infinity;

(function buildGraticule(){
  const g=document.createElementNS(svgNS,'g'); g.setAttribute('class','grat');
  for(let lon=-180;lon<=180;lon+=30){ const [x]=project(lon,0); const l=document.createElementNS(svgNS,'line'); l.setAttribute('x1',x);l.setAttribute('y1',0);l.setAttribute('x2',x);l.setAttribute('y2',180); g.appendChild(l);}
  for(let lat=-60;lat<=80;lat+=20){ const [,y]=project(0,lat); const l=document.createElementNS(svgNS,'line'); l.setAttribute('x1',0);l.setAttribute('y1',y);l.setAttribute('x2',360);l.setAttribute('y2',y); g.appendChild(l);}
  globe.appendChild(g);
})();

/* ---------- conventional sea boundaries (approximate dashed polylines, brief §6.6) ---------- */
const gSeaLines=document.createElementNS(svgNS,'g'); gSeaLines.setAttribute('class','sealine');
SEABOUNDS.forEach(line=>{
  const pts=line.map(([lon,lat])=>{const[x,y]=project(lon,lat);return x.toFixed(2)+','+y.toFixed(2);}).join(' ');
  const pl=document.createElementNS(svgNS,'polyline'); pl.setAttribute('points',pts); gSeaLines.appendChild(pl);
});
globe.appendChild(gSeaLines);

const gLand=document.createElementNS(svgNS,'g');
WORLD.features.forEach(f=>{
  if(!f.id) return;
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  const scan=co=>{ if(typeof co[0]==='number'){const[x,y]=project(co[0],co[1]); if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;} else co.forEach(scan); };
  scan(f.geometry.coordinates);
  featBounds[f.id]=[x0,y0,x1,y1];
  BX0=Math.min(BX0,x0);BY0=Math.min(BY0,y0);BX1=Math.max(BX1,x1);BY1=Math.max(BY1,y1);
  const p=document.createElementNS(svgNS,'path');
  p.setAttribute('d',geomToPath(f.geometry));
  p.setAttribute('class','cty'); p.dataset.id=f.id;
  paths[f.id]=p; gLand.appendChild(p);
});
globe.appendChild(gLand);

/* ---------- lakes (drawn as water; names appear on hover/tap) ---------- */
const gLakes=document.createElementNS(svgNS,'g'); gLakes.setAttribute('class','lakes');
LAKES.features.forEach(f=>{ const p=document.createElementNS(svgNS,'path'); p.setAttribute('d',geomToPath(f.geometry)); p.dataset.name=f.properties.name; gLakes.appendChild(p); });
globe.appendChild(gLakes);

/* ---------- view box / projection control ---------- */
let vb={x:BX0,y:BY0,w:BX1-BX0,h:BY1-BY0};
let MINW=8, MAXW=vb.w;
const aspect = ()=>{ const r=globe.getBoundingClientRect(); const a=r.height/Math.max(1,r.width); return a>0.05?a:0.62; };
const applyVB = ()=> globe.setAttribute('viewBox',`${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`);
function clampVB(){
  const mX=8,mY=8;
  if(vb.w>=BX1-BX0+2*mX) vb.x=(BX0+BX1)/2-vb.w/2; else vb.x=clamp(vb.x,BX0-mX,BX1+mX-vb.w);
  if(vb.h>=BY1-BY0+2*mY) vb.y=(BY0+BY1)/2-vb.h/2; else vb.y=clamp(vb.y,BY0-mY,BY1+mY-vb.h);
}
function fitBBox(x0,y0,x1,y1,pad){
  pad=pad==null?0.08:pad; const a=aspect();
  let w=(x1-x0)*(1+pad), h=(y1-y0)*(1+pad);
  let vbw=Math.max(w,h/a); vbw=clamp(vbw,MINW,MAXW);
  vb={x:(x0+x1)/2-vbw/2, y:(y0+y1)/2-vbw*a/2, w:vbw, h:vbw*a};
  clampVB(); applyVB();
}
export function frameWorld(){ MAXW=Math.max(BX1-BX0,(BY1-BY0)/aspect())*1.04; fitBBox(BX0,BY0,BX1,BY1,0.04); }
export function fitCountry(id){
  const b=featBounds[id]; if(!b) return;
  fitBBox(b[0],b[1],b[2],b[3],0.8);
  if(vb.w<26){ const cx=vb.x+vb.w/2,cy=vb.y+vb.h/2; vb.w=26; vb.h=vb.w*aspect(); vb.x=cx-vb.w/2; vb.y=cy-vb.h/2; clampVB(); applyVB(); }
}
export function fitScope(scope){
  if(scope==='all'){ frameWorld(); return; }
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,any=false;
  for(const id of WORLDIDS){ if(DATA[id]&&DATA[id].region===scope){ const b=featBounds[id]; x0=Math.min(x0,b[0]);y0=Math.min(y0,b[1]);x1=Math.max(x1,b[2]);y1=Math.max(y1,b[3]);any=true; } }
  if(any) fitBBox(x0,y0,x1,y1,0.12); else frameWorld();
}
export function zoomAt(px,py,factor){
  const r=globe.getBoundingClientRect();
  const fx=clamp((px-r.left)/r.width,0,1), fy=clamp((py-r.top)/r.height,0,1);
  const wx=vb.x+fx*vb.w, wy=vb.y+fy*vb.h;
  let nw=clamp(vb.w*factor,MINW,MAXW), nh=nw*aspect();
  vb.w=nw; vb.h=nh; vb.x=wx-fx*nw; vb.y=wy-fy*nh; clampVB(); applyVB();
}
function panBy(dx,dy){ const r=globe.getBoundingClientRect(); vb.x-=dx*(vb.w/r.width); vb.y-=dy*(vb.h/r.height); clampVB(); applyVB(); }

function refit(){ const cx=vb.x+vb.w/2,cy=vb.y+vb.h/2; MAXW=Math.max(BX1-BX0,(BY1-BY0)/aspect())*1.04; vb.w=clamp(vb.w,MINW,MAXW); vb.h=vb.w*aspect(); vb.x=cx-vb.w/2; vb.y=cy-vb.h/2; clampVB(); applyVB(); }
frameWorld();
addEventListener('resize',refit);
addEventListener('orientationchange',()=>setTimeout(frameWorld,120));
addEventListener('load',()=>frameWorld());
requestAnimationFrame(()=>frameWorld());
setTimeout(()=>frameWorld(),250);
/* draw the map as soon as its container actually has a size (handles slow preview layout) */
let _firstFit=false;
try{ const ro=new ResizeObserver(()=>{ const r=globe.getBoundingClientRect(); if(r.width>2&&r.height>2&&!_firstFit){ _firstFit=true; frameWorld(); } }); ro.observe(globe); }catch(e){}

/* ---------- pointer / touch ---------- */
let mouseDown=false,moved=false,lastX=0,lastY=0,suppress=false;
globe.addEventListener('mousedown',e=>{ mouseDown=true;moved=false;lastX=e.clientX;lastY=e.clientY;globe.classList.add('drag'); });
addEventListener('mousemove',e=>{
  if(!mouseDown){ hover(e.clientX,e.clientY,e.target); return; }
  const dx=e.clientX-lastX,dy=e.clientY-lastY;
  if(Math.abs(dx)+Math.abs(dy)>3) moved=true;
  panBy(dx,dy); lastX=e.clientX;lastY=e.clientY;
});
addEventListener('mouseup',()=>{ if(moved)suppress=true; mouseDown=false; globe.classList.remove('drag'); setTimeout(()=>suppress=false,40); });
globe.addEventListener('click',e=>{ if(suppress)return; const id=e.target&&e.target.dataset?e.target.dataset.id:null; if(id) tapCountry(id); });
globe.addEventListener('wheel',e=>{ e.preventDefault(); zoomAt(e.clientX,e.clientY, e.deltaY<0?0.84:1.19); },{passive:false});

let touchMode=0,tStartDist=0,tStartW=0,tMidX=0,tMidY=0,tx=0,ty=0,tMoved=false,tStartT=0;
globe.addEventListener('touchstart',e=>{
  clearTimeout(tipT); tip.style.display='none';
  if(e.touches.length===1){ touchMode=1;tx=e.touches[0].clientX;ty=e.touches[0].clientY;tMoved=false;tStartT=Date.now(); }
  else if(e.touches.length===2){ touchMode=2;
    const a=e.touches[0],b=e.touches[1];
    tStartDist=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY); tStartW=vb.w;
    tMidX=(a.clientX+b.clientX)/2; tMidY=(a.clientY+b.clientY)/2; }
},{passive:false});
globe.addEventListener('touchmove',e=>{
  e.preventDefault();
  if(touchMode===1&&e.touches.length===1){ const t=e.touches[0]; const dx=t.clientX-tx,dy=t.clientY-ty;
    if(Math.abs(dx)+Math.abs(dy)>4)tMoved=true; panBy(dx,dy); tx=t.clientX;ty=t.clientY; }
  else if(touchMode===2&&e.touches.length===2){ const a=e.touches[0],b=e.touches[1];
    const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    const r=globe.getBoundingClientRect();
    const fx=clamp((tMidX-r.left)/r.width,0,1), fy=clamp((tMidY-r.top)/r.height,0,1);
    const wx=vb.x+fx*vb.w, wy=vb.y+fy*vb.h;
    let nw=clamp(tStartW*(tStartDist/Math.max(1,d)),MINW,MAXW), nh=nw*aspect();
    vb.w=nw;vb.h=nh;vb.x=wx-fx*nw;vb.y=wy-fy*nh; clampVB(); applyVB(); }
},{passive:false});
globe.addEventListener('touchend',e=>{
  if(touchMode===1&&!tMoved&&Date.now()-tStartT<450){
    const el=document.elementFromPoint(tx,ty); const id=el&&el.dataset?el.dataset.id:null;
    if(id){ tip.style.display='none'; tapCountry(id); }
    else if(!quizLock()){ const wn=waterNameAt(tx,ty,el); if(wn){ showWaterTip(tx,ty,wn,-10); clearTimeout(tipT); tipT=setTimeout(()=>tip.style.display='none',1900); } else tip.style.display='none'; }
  }
  if(e.touches.length===0) touchMode=0; else if(e.touches.length===1){touchMode=1;tx=e.touches[0].clientX;ty=e.touches[0].clientY;tMoved=true;}
},{passive:false});

/* ---------- hover / tap water naming ---------- */
const tip=$('#tip');
let tipT=null;
function waterNameAt(px,py,el){
  if(el&&el.dataset&&el.dataset.id&&DATA[el.dataset.id]) return null;      // over a country
  if(el&&el.dataset&&el.dataset.name) return el.dataset.name;             // over a lake
  const r=globe.getBoundingClientRect(); if(!r.width) return null;
  const lon=(vb.x+((px-r.left)/r.width)*vb.w)-180, lat=90-(vb.y+((py-r.top)/r.height)*vb.h);
  let best=null,bd=1e9; for(const s of SEAS){ const dd=(s.x-lon)**2+(s.y-lat)**2; if(dd<bd){bd=dd;best=s;} }
  return best?best.n:null;
}
function showWaterTip(px,py,name,offY){ tip.innerHTML=`<span class="tw">${name}</span>`; tip.style.display='block'; tip.style.left=(px+14)+'px'; tip.style.top=(py+(offY==null?14:offY))+'px'; }
function quizLock(){ return Quiz.active && !Quiz.answered && (Quiz.type==='locate'||Quiz.type==='identify'); }
function hover(px,py,target){
  if(quizLock()){ tip.style.display='none'; return; }
  const id=target&&target.dataset?target.dataset.id:null;
  if(id&&DATA[id]){ const d=DATA[id];
    tip.innerHTML=`${flagImg(d.cca2,'flag-xs')}${d.name}<small>${id}</small>`;
    tip.style.display='block'; tip.style.left=(px+14)+'px'; tip.style.top=(py+14)+'px'; return;
  }
  const wn=waterNameAt(px,py,target);
  if(wn) showWaterTip(px,py,wn); else tip.style.display='none';
}
globe.addEventListener('mouseleave',()=>tip.style.display='none');

/* ---------- state classes ---------- */
export function clearMarks(){ document.querySelectorAll('.cty.sel,.cty.qtarget,.cty.right,.cty.wrong').forEach(p=>p.classList.remove('sel','qtarget','right','wrong')); }
export function mark(id,cls){ const p=paths[id]; if(p)p.classList.add(cls); }

/* ---------- explore / quiz tap routing ---------- */
function tapCountry(id){
  if(Quiz.active){ if(Quiz.type==='locate'&&!Quiz.answered) Quiz.answerLocate(id); return; }
  clearMarks(); mark(id,'sel'); openDossier(id);
}

/* ---------- fog-of-war: shade the map by spaced-repetition mastery (brief §9, P0) ---------- */
let fogOn=false;
function fogClassFor(id){ const m=Quiz.mastery[id]; const box=m?m.box:0; return 'm'+Math.max(0,Math.min(5,box)); }
export function isFog(){ return fogOn; }
export function setFog(on){ fogOn=!!on; applyFog(); }
// Iterate the DOM, not the paths dict, so countries split into multiple same-id <path>
// features all get shaded (the dict keeps only the last path per id).
export function applyFog(){
  for(const p of globe.querySelectorAll('.cty')){ p.classList.remove('m0','m1','m2','m3','m4','m5'); if(fogOn) p.classList.add(fogClassFor(p.dataset.id)); }
}
export function updateFogCountry(id){
  if(!fogOn) return;
  for(const p of globe.querySelectorAll('.cty[data-id="'+id+'"]')){ p.classList.remove('m0','m1','m2','m3','m4','m5'); p.classList.add(fogClassFor(id)); }
}
