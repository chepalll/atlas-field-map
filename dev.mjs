// dev.mjs — minimal static server for desktop-browser testing of the built app.
// Serves dist/ on http://localhost:5173 (override with PORT). Run `node build.mjs` first;
// a watch/rebuild loop can be layered on later (brief §3).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const distDir = join(root, 'dist');
const PORT = Number(process.env.PORT) || 5173;
const TYPES = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml', '.webmanifest':'application/manifest+json' };

createServer(async (req, res) => {
  let path = decodeURIComponent((req.url || '/').split('?')[0]);
  if (path === '/') path = '/atlas.html';
  const file = normalize(join(distDir, path));
  if (!file.startsWith(distDir)) { res.writeHead(403).end('403'); return; } // no path traversal
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('404 — run `node build.mjs` first');
  }
}).listen(PORT, () => console.log(`Atlas dev server → http://localhost:${PORT}/  (serving dist/)`));
