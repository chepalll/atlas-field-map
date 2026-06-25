// gamify.js — calibrated gamification (brief §10): XP + levels, milestone achievements,
// a small HUD and toasts. Deliberately restrained — XP is only awarded for genuine success
// (never for guessing/revealing), streak-based achievements read the games' best scores.
// Imports of Quiz/HiLo are used at call-time, so the cycles resolve.
import { DATA, WORLDIDS } from './data.js';
import { $ } from './util.js';
import { storage } from './storage.js';
import { Quiz } from './quiz.js';
import { HiLo } from './hilo.js';

const KEY = 'gamify';
const PER_LEVEL = 120;
const levelFor = xp => 1 + Math.floor(xp / PER_LEVEL);

// Achievements evaluated against a computed state snapshot. clues_ace is unlocked directly
// by Clues.win (event-shaped, not state-shaped).
const ACH = [
  { id: 'first',   label: 'First steps',                        test: s => s.xp >= 10 },
  { id: 'learn10', label: 'Globetrotter — 10 countries learned', test: s => s.learned >= 10 },
  { id: 'learn50', label: 'Cartographer — 50 countries learned', test: s => s.learned >= 50 },
  { id: 'region',  label: 'Continental — a whole region mastered', test: s => s.regionMastered },
  { id: 'hilo10',  label: 'Sharpshooter — Hi-Lo streak of 10',   test: () => HiLo.best >= 10 },
  { id: 'lvl5',    label: 'Seasoned — reached level 5',          test: s => s.level >= 5 },
];
export const ACH_LABELS = Object.fromEntries(ACH.map(a => [a.id, a.label]).concat([['clues_ace', 'Detective — solved with a single clue']]));

export const Gamify = {
  xp: 0, level: 1, unlocked: {},

  async load() {
    const s = await storage.get(KEY);
    if (s) { this.xp = s.xp || 0; this.unlocked = s.unlocked || {}; }
    this.level = levelFor(this.xp);
    this.renderHud();
  },
  save() { storage.set(KEY, { xp: this.xp, unlocked: this.unlocked }); },

  add(n) {
    if (!n || n <= 0) return;
    const before = this.level;
    this.xp += n;
    this.level = levelFor(this.xp);
    this.renderHud();
    if (this.level > before) this.toast(`Level ${this.level}`, 'lvl');
    this.save();
    this.check();
  },

  unlock(id) {
    if (this.unlocked[id]) return;
    this.unlocked[id] = 1;
    this.toast(`🏅 ${ACH_LABELS[id] || id}`, 'ach');
    this.save();
  },

  state() {
    const pool = [...WORLDIDS].filter(id => DATA[id] && DATA[id].name);
    const isLearned = id => Quiz.mastery[id] && Quiz.mastery[id].box >= 3;
    const learned = pool.filter(isLearned).length;
    const regions = {};
    for (const id of pool) { const r = DATA[id].region; if (r) (regions[r] = regions[r] || []).push(id); }
    let regionMastered = false;
    for (const r in regions) { if (regions[r].length >= 3 && regions[r].every(isLearned)) { regionMastered = true; break; } }
    return { xp: this.xp, level: this.level, learned, regionMastered };
  },

  check() { const s = this.state(); for (const a of ACH) if (!this.unlocked[a.id] && a.test(s)) this.unlock(a.id); },

  renderHud() {
    const lv = $('#xpLevel'); if (lv) lv.textContent = 'Lv ' + this.level;
    const fill = $('#xpFill'); if (fill) fill.style.width = ((this.xp % PER_LEVEL) / PER_LEVEL * 100).toFixed(1) + '%';
  },

  toast(msg, kind) {
    const c = $('#toasts'); if (!c) return;
    const t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.textContent = msg;
    c.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 2600);
  },
};
