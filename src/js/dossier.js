// dossier.js — the country dossier panel: builds the Identity/People/Economy/Power
// sections from DATA and opens/closes the slide-in aside. Imports from map/quiz/ui are
// used only inside handlers (call-time), so the import cycles resolve.
import { DATA } from './data.js';
import { $, flagImg, fmtNum, fmtMoney } from './util.js';
import { clearMarks } from './map.js';
import { Quiz, updateMastery } from './quiz.js';
import { setMode } from './ui.js';

const dossier=$('#dossier'), dbody=$('#dbody');
function neighbours(d){ return (d.borders||[]).map(c=>DATA[c]&&DATA[c].name).filter(Boolean); }
function row(k,v,num){ if(v==null||v===''||v==='—')return ''; return `<div class="row"><div class="rk">${k}</div><div class="rv${num?' num':''}">${v}</div></div>`; }
function buildDossier(id){
  const d=DATA[id]; if(!d) return '';
  const coord=d.latlng?`${d.latlng[0].toFixed(1)}°, ${d.latlng[1].toFixed(1)}°`:'';
  const nb=neighbours(d);
  const borderVal = nb.length? `<div class="chips">${nb.map(n=>`<span class="chip-n">${n}</span>`).join('')}</div>` : 'No land borders';
  const al=(d.alliances||[]);
  const alVal = al.length? `<div class="tags">${al.map(a=>`<span class="tag">${a}</span>`).join('')}</div>` : '—';
  const cur = d.currency? `${d.currency}${d.currencyCode?` · ${d.currencyCode}`:''}${d.currencySymbol?` (${d.currencySymbol})`:''}` : '—';
  const gdp = d.gdpUsd? `${fmtMoney(d.gdpUsd)}${d.gdpYear?` · ${d.gdpYear}`:''}` : '—';

  let identity = row('Capital',d.capital)+row('Government',d.government)+(d.founded?row('Established',d.founded,true):'')+`<div class="row"><div class="rk">Borders</div><div class="rv">${borderVal}</div></div>`;
  let people = row('Population',fmtNum(d.population),true)+row('Languages',(d.languages||[]).join(', '))+row('Religion',d.religion);
  let economy = row('Currency',cur)+row('GDP',gdp,true)+(d.industries?`<div class="row"><div class="rk">Industries</div><div class="rv">${d.industries.join(' · ')}</div></div>`:'');
  let power = `<div class="row"><div class="rk">Alliances</div><div class="rv">${alVal}</div></div>`+row('Neighbours',nb.length?nb.length+' state'+(nb.length>1?'s':''):'None',true)+(d.milNote?row('Defense',d.milNote):'');

  return `
    <div class="dhead">
      <p class="deyebrow">${id} · ${d.region||''}${d.subregion?' · '+d.subregion:''}</p>
      <div class="dflag">${flagImg(d.cca2,'flag-lg')}</div>
      <h2 class="dname">${d.name}</h2>
      <p class="doff">${d.official||''}</p>
      ${coord?`<p class="dcoord">⌖ ${coord}</p>`:''}
    </div>
    <div class="sect"><p class="slabel">Identity</p>${identity}</div>
    <div class="sect"><p class="slabel">People</p>${people}</div>
    <div class="sect"><p class="slabel">Economy</p>${economy}</div>
    <div class="sect"><p class="slabel">Power &amp; relations</p>${power}</div>
    <div class="dfoot"><button class="qbtn" id="quizRegion">Quiz me on ${d.region||'the world'} ›</button></div>`;
}
export function openDossier(id){
  if(!DATA[id]) return;
  dbody.innerHTML=buildDossier(id);
  dossier.classList.add('open');
  const qr=$('#quizRegion');
  if(qr) qr.onclick=()=>{ closeDossier(); setMode('quiz'); const sc=DATA[id].region||'all'; $('#scopeSel').value=['Africa','Americas','Asia','Europe','Oceania'].includes(sc)?sc:'all'; Quiz.scope=$('#scopeSel').value; Quiz.next(); updateMastery(); };
}
export function closeDossier(){ dossier.classList.remove('open'); }
$('#dclose').onclick=()=>{ closeDossier(); if(!Quiz.active){ clearMarks(); } };
