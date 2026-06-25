// clues.js — "Guess the country": reveal clues one at a time (region, currency, language,
// population, neighbours, flag — most revealing last); fewer clues used means more points
// (brief §9, P1). Free-recall guess via a text input. Best score persists via storage.
import { DATA, WORLDIDS } from './data.js';
import { $, flagImg, fmtNum } from './util.js';
import { storage } from './storage.js';
import { Gamify } from './gamify.js';

export const Clues = {
  active: false, score: 0, best: 0, target: null, shown: 0, list: [], solved: false,

  start() { this.active = true; this.score = 0; this.renderScore(); this.next(); },

  build(d) {
    const arr = [];
    arr.push(`<span class="clab">Region</span> ${d.region}${d.subregion ? ' · ' + d.subregion : ''}`);
    if (d.currency) arr.push(`<span class="clab">Currency</span> ${d.currency}`);
    if (d.languages && d.languages.length) arr.push(`<span class="clab">Language</span> ${d.languages.join(', ')}`);
    if (d.population) arr.push(`<span class="clab">Population</span> ${fmtNum(d.population)}`);
    const nb = (d.borders || []).map(c => DATA[c] && DATA[c].name).filter(Boolean);
    arr.push(`<span class="clab">Neighbours</span> ${nb.length ? nb.join(', ') : 'none (island / coastal)'}`);
    arr.push(`<span class="clab">Flag</span> ${flagImg(d.cca2, 'flag-xs')}`); // most revealing -> last
    return arr;
  },

  next() {
    this.solved = false; this.shown = 1;
    $('#cFeed').className = ''; $('#cFeed').innerHTML = '';
    const g = $('#cGuess'); g.value = ''; g.disabled = false;
    const pool = [...WORLDIDS].filter(id => DATA[id] && DATA[id].name && DATA[id].region && DATA[id].cca2);
    this.target = pool[(Math.random() * pool.length) | 0];
    this.list = this.build(DATA[this.target]);
    this.render();
    g.focus();
  },

  render() {
    $('#cClues').innerHTML = this.list.slice(0, this.shown).map(c => `<div class="clue">${c}</div>`).join('');
    $('#cReveal').disabled = this.shown >= this.list.length;
  },

  reveal() { if (!this.solved && this.shown < this.list.length) { this.shown++; this.render(); } },

  guess() {
    if (this.solved) return;
    const q = $('#cGuess').value.trim().toLowerCase(); if (!q) return;
    const d = DATA[this.target];
    const ok = d.name.toLowerCase() === q || (d.cca3 && d.cca3.toLowerCase() === q) || (q.length >= 4 && d.name.toLowerCase().startsWith(q));
    if (ok) this.win(); else this.feedWrong();
  },

  win() {
    this.solved = true; $('#cGuess').disabled = true;
    const pts = Math.max(1, this.list.length - this.shown + 1); // fewer clues shown -> more points
    Gamify.add(pts * 2);
    if (this.shown === 1) Gamify.unlock('clues_ace'); // solved before revealing any extra clue
    this.score += pts; if (this.score > this.best) { this.best = this.score; this.save(); }
    this.renderScore();
    this.shown = this.list.length; this.render();
    $('#cFeed').className = 'show';
    $('#cFeed').innerHTML = `<div class="fline ok"><span class="ic">✓</span>${flagImg(DATA[this.target].cca2, 'flag-xs')}${DATA[this.target].name} — +${pts}</div>
      <div class="fbtns"><button class="next" id="cNext">Next ›</button></div>`;
    $('#cNext').onclick = () => this.next();
  },

  feedWrong() {
    $('#cGuess').value = '';
    $('#cFeed').className = 'show';
    $('#cFeed').innerHTML = `<div class="fline no"><span class="ic">✕</span>Not quite — try again or reveal a clue</div>`;
  },

  giveUp() {
    if (this.solved) return; this.solved = true; this.score = 0; $('#cGuess').disabled = true;
    this.renderScore();
    this.shown = this.list.length; this.render();
    $('#cFeed').className = 'show';
    $('#cFeed').innerHTML = `<div class="fline reveal"><span class="ic">⌖</span>It was ${flagImg(DATA[this.target].cca2, 'flag-xs')}${DATA[this.target].name}</div>
      <div class="fbtns"><button class="next" id="cNext">Next ›</button></div>`;
    $('#cNext').onclick = () => this.next();
  },

  renderScore() { $('#cScore').textContent = `Score ${this.score} · Best ${this.best}`; },
  async loadBest() { const s = await storage.get('clues'); if (s && typeof s.best === 'number') this.best = s.best; this.renderScore(); },
  save() { storage.set('clues', { best: this.best }); },
};

// Debug/inspection hook (mirrors window.atlasProgress).
if (typeof window !== 'undefined') {
  window.atlasClues = () => ({ name: Clues.target && DATA[Clues.target] ? DATA[Clues.target].name : null, shown: Clues.shown, score: Clues.score, best: Clues.best });
}
