// persist.js — durable spaced-repetition progress (brief §7: "fix this early — it blocks
// everything"). Wires Quiz's mastery state to storage so it survives reload. Versioned
// blob with a migration seam. Imports of Quiz are used only at call-time, so the import
// cycle with quiz.js resolves.
import { storage } from './storage.js';
import { Quiz, updateMastery } from './quiz.js';

const KEY = 'progress';
const SAVE_VERSION = 1;

// Load saved progress into the Quiz engine. Mastery boxes (the learning state) persist
// across reloads; `due` is session-relative and self-corrects as the tick advances.
export async function loadProgress() {
  const saved = await storage.get(KEY);
  if (saved && saved.v === SAVE_VERSION && saved.mastery) {
    Quiz.mastery = saved.mastery;
  }
  // future: if (saved && saved.v < SAVE_VERSION) migrate(saved)
  updateMastery();
}

let saveT = null;
export function saveProgress() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    storage.set(KEY, { v: SAVE_VERSION, mastery: Quiz.mastery, savedAt: Date.now() });
  }, 300); // debounce rapid answers into one write
}

export async function resetProgress() {
  await storage.remove(KEY);
  Quiz.mastery = {}; Quiz.streak = 0;
  updateMastery();
}

// Manual reset + snapshot hooks (brief §13.5) until a settings UI exists.
if (typeof window !== 'undefined') {
  window.atlasResetProgress = () => resetProgress();
  window.atlasProgress = () => ({
    version: SAVE_VERSION,
    tracked: Object.keys(Quiz.mastery).length,
    learned: Object.values(Quiz.mastery).filter(m => m.box >= 3).length,
    streak: Quiz.streak,
    target: Quiz.target,
    mastery: Quiz.mastery
  });
}
