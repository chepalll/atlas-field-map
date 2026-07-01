// quiz.js — Leitner spaced-repetition scheduler + focus-block loop + question rendering
// and grading. Box intervals [1,2,4,7,12,20] in question-ticks; chooseTarget weights the
// least-mastered/due country and avoids immediate repeats. Imports from map/dossier are
// used only inside Quiz methods (call-time), so the cycle with map.js resolves.
import { DATA, FLAGS, WORLDIDS } from './data.js';
import { $, shuffle, flagImg, fmtNum } from './util.js';
import { fitScope, fitCountry, clearMarks, mark, updateFogCountry } from './map.js';
import { openDossier, closeDossier } from './dossier.js';
import { saveProgress } from './persist.js';
import { Gamify } from './gamify.js';

export const Quiz={
  active:false, scope:'all', type:null, target:null, last:null, _lt:null, answered:false,
  mastery:{}, tick:0, streak:0,
  poolFor(type){
    let pool=[...WORLDIDS].filter(id=>DATA[id]&&DATA[id].name);
    if(this.scope!=='all') pool=pool.filter(id=>DATA[id].region===this.scope);
    if(type==='capital') pool=pool.filter(id=>DATA[id].capital);
    if(type==='currency') pool=pool.filter(id=>DATA[id].currency);
    if(type==='flag') pool=pool.filter(id=>DATA[id].cca2 && FLAGS[DATA[id].cca2.toLowerCase()]);
    return pool;
  },
  chooseTarget(pool){
    const t=this.tick;
    pool.forEach(id=>{ if(!this.mastery[id])this.mastery[id]={box:0,due:0}; });
    let cand=pool.filter(id=>this.mastery[id].due<=t&&id!==this.last);
    if(!cand.length) cand=pool.filter(id=>id!==this.last);
    if(!cand.length) cand=pool;
    const minBox=Math.min(...cand.map(id=>this.mastery[id].box));
    const tier=cand.filter(id=>this.mastery[id].box===minBox);
    return tier[(Math.random()*tier.length)|0];
  },
  start(){ this.active=true; this.tick=0; this.streak=0; this.focus=null; this.queue=[]; this.nextFocus(); },
  nextFocus(){
    this.answered=false; $('#qfeed').className=''; $('#qfeed').innerHTML='';
    clearMarks(); closeDossier();
    let pool=this.poolFor('locate');
    if(!pool.length){ this.scope='all'; $('#scopeSel').value='all'; pool=this.poolFor('locate'); }
    this.focus=this.chooseTarget(pool); this.last=this.focus;
    const d=DATA[this.focus], q=[];
    if(d.capital) q.push('capital');
    if(d.currency) q.push('currency');
    if(d.cca2 && FLAGS[d.cca2.toLowerCase()]) q.push('flag');
    if(d.region) q.push('region');
    if(d.founded) q.push('founded');
    if((d.borders||[]).some(c=>DATA[c]&&DATA[c].name)) q.push('neighbour');
    this.queue=shuffle(q).slice(0,4);   // mix the fact types and cap the block length
    this.type='locate'; this.target=this.focus; this.tick++;
    this.render();
  },
  next(){
    this.answered=false; $('#qfeed').className=''; $('#qfeed').innerHTML='';
    if(this.queue && this.queue.length){
      clearMarks();
      this.type=this.queue.shift(); this.target=this.focus; this.tick++;
      this.render();
    } else { this.nextFocus(); }
  },
  render(){
    const id=this.target, d=DATA[id];
    const kinds={capital:'Name the capital',currency:'Name the currency',flag:'Match the flag',locate:'Locate on the map',region:'Pick the region',founded:'Founding year',neighbour:'Name a neighbour'};
    $('#qkind').textContent=kinds[this.type];
    const choices=$('#qchoices'); choices.className=''; choices.innerHTML='';
    if(this.type==='locate'){
      $('#qprompt').innerHTML=`${flagImg(d.cca2,'flag-xs')}Find <b>${d.name}</b>`;
      fitScope(this.scope);
      choices.innerHTML=`<div class="qhint locate" style="grid-column:1/-1"><span>Tap <b>${d.name}</b> on the map</span><button class="reveal" id="revealBtn">Show me ›</button></div>`;
      const rb=$('#revealBtn'); if(rb) rb.onclick=()=>this.revealLocate();
      return;
    }
    clearMarks(); mark(id,'sel'); fitCountry(id);
    if(this.type==='capital'){
      $('#qprompt').innerHTML=`${flagImg(d.cca2,'flag-xs')}What is the capital of <b>${d.name}</b>?`;
      this.renderOpts(d.capital, this.distract(id,'capital'));
    } else if(this.type==='currency'){
      $('#qprompt').innerHTML=`${flagImg(d.cca2,'flag-xs')}What currency does <b>${d.name}</b> use?`;
      this.renderOpts(d.currency, this.distract(id,'currency'));
    } else if(this.type==='flag'){
      $('#qprompt').innerHTML=`Which flag belongs to <b>${d.name}</b>?`;
      this.renderFlagOpts(d.cca2, this.distract(id,'cca2'));
    } else if(this.type==='region'){
      $('#qprompt').innerHTML=`${flagImg(d.cca2,'flag-xs')}Which region is <b>${d.name}</b> in?`;
      this.renderOpts(d.region, this.regionDistract(id));
    } else if(this.type==='founded'){
      $('#qprompt').innerHTML=`${flagImg(d.cca2,'flag-xs')}When was <b>${d.name}</b> established?`;
      this.renderOpts(String(d.founded), this.foundedDistract(id));
    } else if(this.type==='neighbour'){
      const nb=(d.borders||[]).map(c=>DATA[c]&&DATA[c].name).filter(Boolean);
      const correct=nb[(Math.random()*nb.length)|0];
      $('#qprompt').innerHTML=`${flagImg(d.cca2,'flag-xs')}Which country borders <b>${d.name}</b>?`;
      this.renderOpts(correct, this.neighbourDistract(id, nb));
    }
  },
  distract(id,field){
    const reg=DATA[id].region; const get=x=>field==='name'?DATA[x].name:DATA[x][field];
    let pool=[...WORLDIDS].filter(x=>x!==id&&DATA[x]&&get(x)&&(field!=='cca2'||FLAGS[String(get(x)).toLowerCase()]));
    let same=shuffle(pool.filter(x=>DATA[x].region===reg)), other=shuffle(pool.filter(x=>DATA[x].region!==reg));
    const out=[],used=new Set([get(id)]);
    for(const x of same.concat(other)){ const v=get(x); if(used.has(v))continue; used.add(v); out.push(v); if(out.length>=3)break; }
    return out;
  },
  regionDistract(id){
    const all=['Africa','Americas','Asia','Europe','Oceania','Antarctic'];
    return shuffle(all.filter(r=>r!==DATA[id].region)).slice(0,3);
  },
  foundedDistract(id){                       // real founding years of other countries (§6.5)
    const used=new Set([String(DATA[id].founded)]), out=[];
    for(const v of shuffle([...WORLDIDS].filter(x=>x!==id&&DATA[x]&&DATA[x].founded).map(x=>DATA[x].founded))){
      const s=String(v); if(used.has(s))continue; used.add(s); out.push(s); if(out.length>=3)break;
    }
    return out;
  },
  neighbourDistract(id, nb){                 // countries that do NOT border the target
    const border=new Set(DATA[id].borders||[]), used=new Set(nb), out=[];
    for(const x of shuffle([...WORLDIDS].filter(x=>x!==id&&DATA[x]&&DATA[x].name&&!border.has(x)))){
      const v=DATA[x].name; if(used.has(v))continue; used.add(v); out.push(v); if(out.length>=3)break;
    }
    return out;
  },
  renderOpts(correct, distract){
    const choices=$('#qchoices'); const opts=shuffle([correct,...distract]);
    opts.forEach(v=>{
      const b=document.createElement('button');
      b.className='opt'; b.textContent=v;
      b.onclick=()=>this.answerChoice(v,correct,b);
      choices.appendChild(b);
    });
  },
  renderFlagOpts(correct, codes){
    const choices=$('#qchoices'); choices.className='flags';
    const opts=shuffle([correct,...codes]);
    opts.forEach(code=>{
      const b=document.createElement('button'); b.className='opt flag'; b.dataset.code=code;
      b.innerHTML=flagImg(code,'');
      b.onclick=()=>this.answerFlagPick(code,correct,b);
      choices.appendChild(b);
    });
  },
  answerFlagPick(code, correct, btn){
    if(this.answered)return; this.answered=true;
    const ok=code===correct;
    document.querySelectorAll('#qchoices .opt').forEach(b=>{ b.disabled=true;
      if(b.dataset.code===correct)b.classList.add('correct'); else if(b===btn)b.classList.add('incorrect'); });
    this.grade(ok);
  },
  answerChoice(val,correct,btn){
    if(this.answered)return; this.answered=true;
    const ok=val===correct;
    document.querySelectorAll('#qchoices .opt').forEach(b=>{ b.disabled=true;
      if(b.textContent===correct)b.classList.add('correct'); else if(b===btn)b.classList.add('incorrect'); });
    this.grade(ok);
  },
  answerLocate(tapped){
    if(this.answered)return; this.answered=true;
    const ok=tapped===this.target; clearMarks();
    if(ok){ mark(this.target,'right'); }
    else { if(tapped)mark(tapped,'wrong'); mark(this.target,'right'); fitCountry(this.target); }
    this.grade(ok, tapped);
  },
  grade(ok, wrongId, revealed){
    const id=this.target, d=DATA[id], m=this.mastery[id];
    if(ok){ m.box=Math.min(m.box+1,5); m.due=this.tick+[1,2,4,7,12,20][m.box]; this.streak++; }
    else { m.box=Math.max(m.box-1,0); m.due=this.tick+1; this.streak=0; }
    this.renderFeedback(ok, wrongId, revealed);
    updateMastery();
    saveProgress();        // persist SRS state after every graded answer (brief §7)
    updateFogCountry(id);  // live-light this country on the fog map when fog is on
    if(ok) Gamify.add(10); // XP only for genuine success — never for reveals/wrong (§10)
  },
  revealLocate(){
    if(this.answered)return; this.answered=true;
    clearMarks(); mark(this.target,'right'); fitCountry(this.target);
    this.grade(false, null, true);
  },
  renderFeedback(ok, wrongId, revealed){
    const d=DATA[this.target];
    const ansText = this.type==='capital'?d.capital : this.type==='currency'?d.currency : null;
    const ansLabel = this.type==='capital'?'capital' : this.type==='currency'?'currency' : null;
    let intro;
    if(revealed) intro=`Here it is — ${d.name}`;
    else if(ok) intro='Correct';
    else if(this.type==='locate' && wrongId && DATA[wrongId]) intro=`That was ${DATA[wrongId].name} — this is ${d.name}`;
    else if(ansText) intro=`Not quite — the ${ansLabel} is ${ansText}`;
    else intro='Not quite';   // the correct multiple-choice option is highlighted in green
    const tone = revealed ? 'reveal' : (ok?'ok':'no');
    const icon = revealed ? '⌖' : (ok?'✓':'✕');
    // full facts only once this country's question block is complete — no spoilers for upcoming questions
    let factsHtml='';
    if(!(this.queue && this.queue.length)){
      const facts=[];
      if(d.capital) facts.push(`<span>Capital <b>${d.capital}</b></span>`);
      if(d.population) facts.push(`<span class="m">Pop <b>${fmtNum(d.population)}</b></span>`);
      if(d.currency) facts.push(`<span>Currency <b>${d.currency}</b></span>`);
      if(d.region) facts.push(`<span>Region <b>${d.region}</b></span>`);
      if((d.alliances||[]).length) facts.push(`<span>Blocs <b>${d.alliances.join(', ')}</b></span>`);
      factsHtml=`<div class="facts">${facts.join('')}</div>`;
    }
    const f=$('#qfeed');
    f.innerHTML=`<div class="fline ${tone}"><span class="ic">${icon}</span>${flagImg(d.cca2,'flag-xs')}${intro}</div>
      ${factsHtml}
      <div class="fbtns"><button id="fDoss">Open full dossier</button><button class="next" id="fNext">Next ›</button></div>`;
    f.className='show';
    $('#fNext').onclick=()=>this.next();
    $('#fDoss').onclick=()=>{ openDossier(this.target); };
  }
};

export function updateMastery(){
  const pool=Quiz.poolFor('identify');
  const learned=pool.filter(id=>Quiz.mastery[id]&&Quiz.mastery[id].box>=3).length;
  $('#mLearned').textContent=learned; $('#mTotal').textContent=pool.length; $('#mStreak').textContent=Quiz.streak;
}
$('#qskip').onclick=()=>Quiz.next();
