// build.mjs — assemble the single, self-contained, offline dist/atlas.html (brief §3, §13).
// Inlines (1) the CSS concatenated in cascade order, (2) the four build-time data JSON
// blobs, and (3) the esbuild-bundled JS IIFE into src/index.html's placeholders, then
// asserts the output makes zero external requests (brief §6.7 / §13.2).
import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = dirname(fileURLToPath(import.meta.url));
const r = (...p) => join(root, ...p);

// 1. CSS — concatenate in cascade order (MUST match the reference's top-to-bottom order).
const CSS_ORDER = ['fonts.css', 'base.css', 'map.css', 'ui.css', 'quiz.css', 'responsive.css'];
const css = CSS_ORDER.map(f => readFileSync(r('src/css', f), 'utf8').trim()).join('\n');

// 2. Data — inline as <script type="application/json"> blobs, keyed exactly as data.js reads.
const DATA_BLOBS = [
  ['world-data',   'geo.json'],
  ['country-data', 'countries.json'],
  ['flag-data',    'flags.json'],
  ['lake-data',    'lakes.json'],
];
const dataHtml = DATA_BLOBS
  .map(([id, file]) => `<script id="${id}" type="application/json">${readFileSync(r('data/dist', file), 'utf8')}</script>`)
  .join('\n');

// 3. JS — bundle the ES modules into one IIFE; no runtime deps, no import statements remain.
const result = await build({
  entryPoints: [r('src/js/main.js')],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  legalComments: 'none',
  write: false,
});
const js = result.outputFiles[0].text.trim();

// 4. Inline into the shell.
let html = readFileSync(r('src/index.html'), 'utf8');
html = html.replace('<!-- INLINE:CSS -->', () => `<style>\n${css}\n</style>`);
html = html.replace('<!-- INLINE:DATA -->', () => dataHtml);
html = html.replace('<!-- INLINE:JS -->', () => `<script>\n${js}\n</script>`);

// 5. Offline assertion (brief §6.7 / §13.2): no remote resource URLs, no remote fetch/XHR.
//    www.w3.org URLs are XML/SVG *namespace identifiers* (svgNS, the select-arrow data URI) —
//    they are never fetched, so they are the one allowed exception.
const violations = [];
for (const m of html.matchAll(/https?:\/\/[^\s"')]+/g)) {
  if (/^https?:\/\/www\.w3\.org\//.test(m[0])) continue; // XML/SVG namespace, not a request
  violations.push(`remote URL: ${m[0]}`);
}
if (/\bfetch\s*\(/.test(html)) violations.push('fetch( call present');
if (/\bXMLHttpRequest\b/.test(html)) violations.push('XMLHttpRequest present');
if (/<link\b[^>]*\bhref\s*=\s*["']https?:/i.test(html)) violations.push('external <link href>');
if (/<script\b[^>]*\bsrc\s*=/i.test(html)) violations.push('external <script src>');
if (violations.length) {
  console.error('✗ build assertion FAILED — output is not self-contained:');
  for (const v of violations) console.error('  - ' + v);
  process.exit(1);
}

// 6. Write.
mkdirSync(r('dist'), { recursive: true });
writeFileSync(r('dist/atlas.html'), html);

// PWA sidecars (brief §7, Phase 4): a hosting entry (index.html, identical to atlas.html),
// the manifest, the service worker, and the icons. The single-file atlas.html still works
// standalone — its SW registration no-ops on file://.
writeFileSync(r('dist/index.html'), html);
cpSync(r('src/manifest.webmanifest'), r('dist/manifest.webmanifest'));
// Stamp the service worker's cache name with a content hash so updates propagate to clients.
const ver = createHash('sha1').update(html).digest('hex').slice(0, 8);
writeFileSync(r('dist/sw.js'), readFileSync(r('src/sw.js'), 'utf8').replace('__ATLAS_CACHE__', `atlas-${ver}`));
cpSync(r('src/icons'), r('dist/icons'), { recursive: true });

const kb = (Buffer.byteLength(html) / 1024).toFixed(0);
console.log(`✓ dist/atlas.html (+ index.html, manifest, sw.js, icons/) — ${kb} KB, zero external requests (CSS ${(Buffer.byteLength(css)/1024).toFixed(0)}KB, JS ${(Buffer.byteLength(js)/1024).toFixed(0)}KB, data inlined)`);
