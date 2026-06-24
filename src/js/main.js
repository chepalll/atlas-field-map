// main.js — entry point. Importing these modules runs the app via their top-level side
// effects: map.js builds the SVG + viewBox and wires pointer/touch; quiz/dossier/ui define
// the Quiz engine, dossier panel and controls and attach their handlers. The data, util,
// projection and water-data leaves load as dependencies. Import order is not load-bearing
// (the module graph fixes evaluation order), but map is listed first to mirror the
// reference prototype's top-to-bottom build sequence.
import './map.js';
import './ui.js';
import './quiz.js';
import './dossier.js';

// Restore persisted spaced-repetition progress (brief §7). Async, but localStorage resolves
// immediately, so mastery is populated before the user can enter quiz mode.
import { loadProgress } from './persist.js';
loadProgress();
