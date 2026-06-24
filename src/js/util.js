// util.js — pure DOM/number/flag helpers shared across modules.
import { FLAGS } from './data.js';

export const $ = s => document.querySelector(s);
// `globe` lives here (not in map.js) so its binding is initialized before any module body
// in the map↔quiz↔dossier↔ui import cycle accesses it — keeps ui.js's top-level
// `globe.addEventListener` (hint-fade) out of the temporal dead zone. Pure DOM lookup;
// resolves because the bundle runs at end-of-body, after #globe exists.
export const svgNS = 'http://www.w3.org/2000/svg';
export const globe = $('#globe');

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function fmtNum(n) { return n == null ? '—' : Number(n).toLocaleString('en-US'); }
export function fmtMoney(n) {
  if (n == null) return '—';
  if (n >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
  if (n >= 1e9)  return '$' + (n / 1e9).toFixed(1) + 'B';
  if (n >= 1e6)  return '$' + (n / 1e6).toFixed(1) + 'M';
  return '$' + Math.round(n).toLocaleString();
}
export function flagURI(code) { return code && FLAGS[code.toLowerCase()] ? FLAGS[code.toLowerCase()] : ''; }
export function flagImg(code, cls) { const u = flagURI(code); if (!u) return ''; return '<img class="' + (cls || '') + '" src="' + u + '" alt="">'; }
