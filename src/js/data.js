// data.js — parse the build-time-embedded datasets and expose country lookups.
// The four <script type="application/json"> blobs are inlined by build.mjs ahead of
// the bundle, so getElementById() resolves at module-eval time (script sits at end of body).
export const WORLD = JSON.parse(document.getElementById('world-data').textContent);
export const DATA  = JSON.parse(document.getElementById('country-data').textContent);
export const FLAGS = JSON.parse(document.getElementById('flag-data').textContent);
export const LAKES = JSON.parse(document.getElementById('lake-data').textContent);
export const WORLDIDS = new Set(WORLD.features.map(f => f.id).filter(Boolean));
