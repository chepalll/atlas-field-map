// ui.js — top-bar + control wiring: search-to-country, the one-time hint fade, the zoom
// buttons, and the Explore/Quiz mode switch (setMode). Map/quiz/dossier are imported and
// used inside handlers (call-time). globe comes from util.js so the top-level hint-fade
// listeners below are never in the TDZ during the import cycle.
import { DATA, WORLDIDS } from './data.js';
import { $, globe } from './util.js';
import { fitScope, fitCountry, frameWorld, zoomAt, clearMarks, mark, setFog, isFog } from './map.js';
import { openDossier, closeDossier } from './dossier.js';
import { Quiz, updateMastery } from './quiz.js';

/* ---------- search ---------- */
const search=$('#search');
search.addEventListener('keydown',e=>{ if(e.key!=='Enter')return;
  const q=search.value.trim().toLowerCase(); if(!q)return;
  let hit=null;
  for(const id of WORLDIDS){ const d=DATA[id]; if(d&&(d.name.toLowerCase()===q||d.cca3?.toLowerCase()===q)){hit=id;break;} }
  if(!hit) for(const id of WORLDIDS){ const d=DATA[id]; if(d&&d.name.toLowerCase().startsWith(q)){hit=id;break;} }
  if(hit){ fitCountry(hit); clearMarks(); mark(hit,'sel'); openDossier(hit); search.blur(); }
});

/* ---------- hint fade ---------- */
let hintGone=false; const hintEl=$('#hint');
function killHint(){ if(hintGone)return; hintGone=true; hintEl.style.opacity='0'; setTimeout(()=>hintEl.remove(),600); }
globe.addEventListener('mousedown',killHint,{once:true}); globe.addEventListener('touchstart',killHint,{once:true});

/* ---------- zoom buttons ---------- */
const cw=()=>{const r=globe.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];};
$('#zin').onclick=()=>zoomAt(...cw(),0.7); $('#zout').onclick=()=>zoomAt(...cw(),1.43); $('#zreset').onclick=frameWorld;

/* ---------- fog-of-war toggle ---------- */
const fogBtn=$('#zfog');
fogBtn.onclick=()=>{ const on=!isFog(); setFog(on); fogBtn.classList.toggle('on',on); };

/* ---------- mode switch ---------- */
export function setMode(m){
  document.querySelectorAll('#modeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.mode===m));
  if(m==='quiz'){ $('#qscope').classList.add('show'); search.style.display='none'; $('#quiz').classList.add('show');
    closeDossier(); Quiz.start(); killHint(); }
  else { $('#qscope').classList.remove('show'); search.style.display=''; $('#quiz').classList.remove('show');
    Quiz.active=false; clearMarks(); frameWorld(); }
}
document.querySelectorAll('#modeSeg button').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
$('#scopeSel').onchange=e=>{ Quiz.scope=e.target.value; fitScope(Quiz.scope); Quiz.next(); updateMastery(); };
