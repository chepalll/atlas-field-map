// hilo.js — "Higher or Lower": pick which of two countries is greater on a numeric fact
// (population, GDP, GDP per capita). Builds magnitude intuition (brief §9, P1). Standalone
// score game; the best streak persists via storage. Imports are used at call-time.
import { DATA, WORLDIDS } from './data.js';
import { $, shuffle, flagImg, fmtNum, fmtMoney } from './util.js';
import { storage } from './storage.js';
import { Gamify } from './gamify.js';

// area is absent from the dataset (0/252), so the third metric is GDP-per-capita (derived).
const METRICS = [
  { key: 'pop',   label: 'population',     get: d => d.population, fmt: fmtNum },
  { key: 'gdp',   label: 'GDP',            get: d => d.gdpUsd,     fmt: fmtMoney },
  { key: 'gdppc', label: 'GDP per capita', get: d => (d.gdpUsd && d.population) ? d.gdpUsd / d.population : null, fmt: v => fmtMoney(Math.round(v)) },
];

export const HiLo = {
  active: false, streak: 0, best: 0, metric: null, a: null, b: null, answered: false,

  start() { this.active = true; this.streak = 0; this.renderScore(); this.next(); },

  poolFor(m) { return [...WORLDIDS].filter(id => DATA[id] && DATA[id].name && m.get(DATA[id]) != null); },

  next() {
    this.answered = false; $('#hFeed').className = ''; $('#hFeed').innerHTML = '';
    const m = METRICS[(Math.random() * METRICS.length) | 0]; this.metric = m;
    const pool = this.poolFor(m);
    let a, b, va, vb, tries = 0;
    do { const s = shuffle([...pool]); a = s[0]; b = s[1]; va = m.get(DATA[a]); vb = m.get(DATA[b]); tries++; }
    while (tries < 40 && (a === b || va === vb || Math.max(va, vb) / Math.min(va, vb) < 1.15)); // avoid near-ties
    this.a = a; this.b = b;
    this.render();
  },

  render() {
    $('#hPrompt').innerHTML = `Which has the higher <b>${this.metric.label}</b>?`;
    const card = id => `<button class="hcard" data-id="${id}">${flagImg(DATA[id].cca2, '')}<div class="hn">${DATA[id].name}</div><div class="hv"></div></button>`;
    const pair = $('#hPair'); pair.innerHTML = card(this.a) + card(this.b);
    pair.querySelectorAll('.hcard').forEach(btn => btn.onclick = () => this.answer(btn.dataset.id));
  },

  answer(id) {
    if (this.answered) return; this.answered = true;
    const m = this.metric, va = m.get(DATA[this.a]), vb = m.get(DATA[this.b]);
    const higher = va >= vb ? this.a : this.b;
    const ok = id === higher;
    $('#hPair').querySelectorAll('.hcard').forEach(c => {
      const cid = c.dataset.id;
      c.querySelector('.hv').textContent = m.fmt(m.get(DATA[cid]));
      c.classList.add(cid === higher ? 'correct' : 'incorrect');
      c.disabled = true;
    });
    if (ok) { this.streak++; if (this.streak > this.best) { this.best = this.streak; this.saveBest(); } Gamify.add(5); }
    else { this.streak = 0; }
    this.renderScore();
    $('#hFeed').innerHTML = `<div class="fline ${ok ? 'ok' : 'no'}"><span class="ic">${ok ? '✓' : '✕'}</span>${ok ? 'Correct' : 'Not this time'}</div>
      <div class="fbtns"><button class="next" id="hNext">Next ›</button></div>`;
    $('#hFeed').className = 'show';
    $('#hNext').onclick = () => this.next();
  },

  renderScore() { $('#hScore').textContent = `Streak ${this.streak} · Best ${this.best}`; },
  async loadBest() { const s = await storage.get('hilo'); if (s && typeof s.best === 'number') this.best = s.best; this.renderScore(); },
  saveBest() { storage.set('hilo', { best: this.best }); },
};
