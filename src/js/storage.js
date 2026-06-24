// storage.js — async key/value storage abstraction (brief §7). One interface, swappable
// backends. The web backend uses localStorage for the small progress blob "to start"
// (brief §7); an IndexedDB backend and the Scriptable file-bridge backend can be slotted
// behind this same interface later without touching callers.
const PREFIX = 'atlas:';

export const storage = {
  async get(key) {
    try { const raw = localStorage.getItem(PREFIX + key); return raw == null ? null : JSON.parse(raw); }
    catch { return null; }
  },
  async set(key, value) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* quota / private mode */ }
  },
  async remove(key) {
    try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
  },
  async getAll() { // for export/import (brief §7)
    const out = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) out[k.slice(PREFIX.length)] = JSON.parse(localStorage.getItem(k));
      }
    } catch { /* ignore */ }
    return out;
  }
};
