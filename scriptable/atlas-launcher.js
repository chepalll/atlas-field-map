// atlas-launcher.js — Scriptable (iOS) launcher for Atlas — Field Map.
//
// Loads the offline dist/atlas.html in a full-screen WebView and bridges persistence, since
// a Scriptable WebView's file:// origin can't reliably keep localStorage (brief §7):
//   1. reads prior progress from atlas-progress.json (FileManager);
//   2. injects it (plus the __ATLAS_SCRIPTABLE__ flag) into the HTML at the
//      /*__ATLAS_BRIDGE__*/ placeholder BEFORE loading, so storage.js starts from it;
//   3. when you close the WebView, reads the app's in-memory blob (window.__ATLAS_SAVE__)
//      back and writes it to atlas-progress.json.
//
// SETUP: copy dist/atlas.html next to this script in the Scriptable folder (or set HTML_NAME
// / adjust the FileManager), then run this script in the Scriptable app.
//
// ⚠️ UNVERIFIED: this cannot be exercised outside Scriptable/iOS. The pagehide-based capture
// (step 3) depends on Scriptable's WebView firing 'pagehide' on dismissal; review/adjust on
// device. Progress is written on close — a hard kill without dismissal would lose the last
// session's unsaved changes.

const fm = FileManager.local();
const dir = fm.documentsDirectory();
const HTML_NAME = "atlas.html";
const SAVE_NAME = "atlas-progress.json";
const htmlPath = fm.joinPath(dir, HTML_NAME);
const savePath = fm.joinPath(dir, SAVE_NAME);

if (!fm.fileExists(htmlPath)) {
  const a = new Alert();
  a.title = "Atlas — missing file";
  a.message = `Put ${HTML_NAME} next to this script in:\n${dir}`;
  await a.present();
  return;
}

// 1. Load prior progress.
let saved = {};
if (fm.fileExists(savePath)) {
  try { saved = JSON.parse(fm.readString(savePath)) || {}; } catch (e) { saved = {}; }
}

// 2. Inject the bridge (flag + saved blob) at the placeholder before the app's modules run.
let html = fm.readString(htmlPath);
const inject = `window.__ATLAS_SCRIPTABLE__=true;window.__ATLAS_SAVE__=${JSON.stringify(saved)};`;
html = html.replace("/*__ATLAS_BRIDGE__*/", () => inject);
if (html.indexOf("__ATLAS_SCRIPTABLE__") === -1) {
  console.warn("Atlas: bridge placeholder not found — is this the built atlas.html?");
}

// 3. Present, then capture + persist the final blob when the WebView is dismissed.
const wv = new WebView();
await wv.loadHTML(html, "https://atlas.local/");
const capture = wv.evaluateJavaScript(
  "window.addEventListener('pagehide', function(){ completion(JSON.stringify(window.__ATLAS_SAVE__ || {})); }, { once: true });",
  true // useCallback: resolves when the page calls completion() on pagehide
);
await wv.present(true);
try {
  const json = await capture;
  if (json && json.length > 2) fm.writeString(savePath, json);
} catch (e) {
  console.error("Atlas: failed to persist progress — " + e);
}
