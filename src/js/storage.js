// storage.js — async key/value storage abstraction (brief §7). One interface, two backends
// chosen at load:
//   • Scriptable (iOS): the launcher (scriptable/atlas-launcher.js) replaces the
//     /*__ATLAS_BRIDGE__*/ placeholder in the shipped HTML with `window.__ATLAS_SCRIPTABLE__
//     = true` and the saved blob as `window.__ATLAS_SAVE__`, then reads that blob back to a
//     file when the WebView closes. The app just maintains the in-memory blob here.
//   • Web / PWA (default): localStorage, prefixed. An IndexedDB backend could slot in later.
const scriptable = typeof window !== 'undefined' && window.__ATLAS_SCRIPTABLE__ === true;

function webBackend() {
  const PREFIX = 'atlas:';
  return {
    async get(key) {
      try { const raw = localStorage.getItem(PREFIX + key); return raw == null ? null : JSON.parse(raw); }
      catch { return null; }
    },
    async set(key, value) { try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* quota / private */ } },
    async remove(key) { try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ } },
    async getAll() {
      const out = {};
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIX)) out[k.slice(PREFIX.length)] = JSON.parse(localStorage.getItem(k)); } }
      catch { /* ignore */ }
      return out;
    },
  };
}

function scriptableBackend() {
  // The launcher injected window.__ATLAS_SAVE__ (the whole blob) before the app ran; we just
  // mutate it in place. The launcher reads it back to atlas-progress.json when the WebView
  // closes, so no per-write file I/O (and no live message channel) is needed.
  if (!window.__ATLAS_SAVE__ || typeof window.__ATLAS_SAVE__ !== 'object') window.__ATLAS_SAVE__ = {};
  const mem = window.__ATLAS_SAVE__;
  return {
    async get(key) { return key in mem ? mem[key] : null; },
    async set(key, value) { mem[key] = value; },
    async remove(key) { delete mem[key]; },
    async getAll() { return { ...mem }; },
  };
}

export const storage = scriptable ? scriptableBackend() : webBackend();
