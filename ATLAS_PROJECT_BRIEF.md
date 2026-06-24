# Atlas — Field Map: Project Brief

> **For Claude Code.** Read this whole brief before writing code. It defines the architecture, data rules, and roadmap for turning an existing single-file geography-learning web app into a maintainable, modular repository. Do not skip the *Data Integrity Rules* — they are hard constraints, not suggestions.

---

## 1. What this is

**Atlas — Field Map** is an offline, mobile-first geography learning app. It renders an interactive world map (clickable countries) and teaches via quizzes using spaced repetition. A working single-file prototype already exists (`reference/atlas.html`, ~700 KB, vanilla HTML/CSS/JS, no framework). The goal of this project is to:

1. Refactor the prototype into a clean modular repo with a build step.
2. Fix persistence (currently in-memory only — the biggest blocker).
3. Expand per-country data (economy, industry, demographics, history) **with provenance and no fabrication**.
4. Add gamified learning modes that exploit active recall, spaced repetition, and dual coding.

The shipped output must remain a **single self-contained `atlas.html` that makes zero external network requests** (it runs inside Apple's Scriptable WebView and/or as an installed PWA, both offline). All assets are embedded at build time.

---

## 2. Current prototype — technical reference

The existing app (`reference/atlas.html`) is the reference implementation. Refactor from it; preserve behavior unless this brief says otherwise.

**Rendering**
- Hand-rolled **equirectangular projection**, no D3: `project(lon, lat) => [lon + 180, 90 - lat]`. SVG `viewBox="0 0 360 180"`.
- Country polygons rendered as SVG `<path>` from GeoJSON. Non-scaling strokes. Pan/zoom via viewBox manipulation (`fitBBox`, `frameWorld`, `fitCountry`, `zoomAt`, `clampVB`).
- Interaction: mouse (drag-pan, wheel-zoom, hover tooltip) + touch (1-finger pan, 2-finger pinch, tap detection via `elementFromPoint`).
- Lakes drawn as filled polygons (Natural Earth 110m). Sea/ocean **boundary lines** drawn as approximate dashed polylines. Sea/lake **names are hover/tap only** (no persistent labels) — nearest-sea lookup by geographic distance; lakes carry `dataset.name` for exact hit.
- iOS safe-area handled via `env(safe-area-inset-*)` + `viewport-fit=cover`, with a fallback floor (Scriptable can under-report insets). Robust first-render via `ResizeObserver` + `requestAnimationFrame` fallbacks (container can have zero size during slow preview layout).

**Quiz engine**
- Leitner-style spaced repetition: `mastery[iso3] = {box, due}`, box intervals `[1,2,4,7,12,20]` in question-ticks. `chooseTarget` weights least-mastered/due, avoids immediate repeat.
- **Focus-block flow**: pick a country → ask *Locate on map* first → then drain a queue of fact questions about the **same** country (*capital*, *currency*, *flag*), with the country highlighted on the map → then move to the next country.
- Question types implemented: `locate`, `capital`, `currency`, `flag`. (`identify` existed but was dropped.)
- Anti-cheat: hover/tap name tooltips suppressed during an unanswered `locate` question. "Show me" reveal button counts as missed.
- Feedback bar (Capital / Pop / Currency / Region / Blocs) shown **only at the end of a country's block** to avoid spoiling upcoming questions in the same block.

**Data pipeline (Python, already prototyped)**
- Map geometry: `johan/world.geo.json` (`id` = ISO3), coords reduced to 2 decimals.
- Country backbone: `mledoze/countries` (names, cca2/cca3, capital, region, currencies, languages, borders, flag emoji, latlng).
- Population/religion/government: `samayo/country-json` (keyed by country name, matched to ISO via normalization + alias dict).
- GDP: World Bank (`datasets/gdp`), latest year per country.
- Lakes: `nvkelso/natural-earth-vector` `ne_110m_lakes.geojson`.
- Flags: `lipis/flag-icons` 4x3 SVGs rendered to ~96px PNG via `cairosvg`, base64-encoded, keyed by lowercase ISO2 (emoji flags render as letter-pairs on some platforms — must use images).
- Alliances/blocs hardcoded as verified ISO3 sets (NATO, EU, G7, BRICS, ASEAN, OPEC, AU).

**Known limitations to fix**
- Progress is in-memory and resets on reload (no persistence).
- Deep curated facts only exist for ~15 major powers.
- All data is embedded in one HTML file (fine for offline, but the build is currently a manual string-replace script).

---

## 3. Target architecture

```
atlas/
├─ README.md                 # this brief (or a pointer to it)
├─ package.json              # node tooling (esbuild) for app build
├─ build.mjs                 # bundles src -> dist/atlas.html (single file, offline)
├─ dev.mjs                   # local dev server + watch (browser testing)
├─ scriptable/
│  └─ atlas-launcher.js      # Scriptable launcher (loads dist/atlas.html in WebView, bridges storage)
├─ data/
│  ├─ sources/               # raw downloaded datasets (gitignored if large; document fetch in build_data.py)
│  ├─ overlay/               # hand-curated facts (independence dates, "known for"), each with provenance
│  ├─ build_data.py          # deterministic join -> data/dist/*.json
│  └─ dist/                  # generated: countries.json, flags.json, lakes.json, geo.json
├─ src/
│  ├─ index.html             # HTML shell with inline placeholders
│  ├─ css/                   # styles split by concern (map, quiz, ui, base)
│  └─ js/
│     ├─ main.js             # entry; wires modules
│     ├─ projection.js       # project/unproject, viewbox math
│     ├─ map.js              # render + pan/zoom + interaction
│     ├─ water.js            # seas/lakes/boundaries + hover/tap naming
│     ├─ data.js             # parse embedded data, country lookups
│     ├─ ui/                 # dossier, top bar, hint, feedback
│     ├─ quiz/
│     │  ├─ engine.js        # SRS scheduler, focus-block loop, session state
│     │  └─ modes/           # one file per question/game mode
│     └─ storage.js          # Storage abstraction (see §7)
└─ dist/
   └─ atlas.html             # build output (single self-contained file)
```

**Build model.** Develop with real ES modules; bundle to one file for shipping.
- `data/build_data.py` regenerates `data/dist/*.json` deterministically from `data/sources/` + `data/overlay/`.
- `build.mjs` uses **esbuild** to bundle `src/js/main.js` into one IIFE, inlines all CSS, inlines the bundled JS, and inlines the data JSON into `src/index.html` placeholders → writes `dist/atlas.html`. No external `<script>`/`<link>`/`fetch` in the output. Add a post-build assertion that the output contains no `http://`/`https://` resource URLs and no `fetch(`/`XMLHttpRequest` against remote hosts.
- `dev.mjs` serves `dist/` (or an unbundled dev build) on localhost for desktop browser testing; watch mode rebuilds on change.
- `scriptable/atlas-launcher.js` is the on-device runner (see §7 for the storage bridge).

Keep the app **dependency-free at runtime** (esbuild is a dev/build dependency only). No React/Vue. No CDN.

---

## 4. Data schema

Every country is one object keyed by ISO3. **Every fact carries a value, the year it refers to, and a source code.** Missing facts are simply absent — never invented or interpolated.

```jsonc
{
  "iso3": "MOZ",
  "iso2": "MZ",
  "name": "Mozambique",
  "official": "Republic of Mozambique",
  "region": "Africa",
  "subregion": "Eastern Africa",
  "capital": "Maputo",
  "latlng": [-18.25, 35.0],
  "borders": ["MWI", "ZAF", "SWZ", "TZA", "ZMB", "ZWE"],
  "currency": { "code": "MZN", "name": "Mozambican metical" },
  "languages": ["Portuguese"],
  "flagRef": "mz",                       // key into flags.json (lowercase iso2)
  "blocs": ["AU", "SADC"],               // simplified; see Data Integrity Rules
  "facts": {
    "population":     { "value": 32077072,    "year": 2023, "src": "WB" },
    "gdpUsd":         { "value": 21900000000, "year": 2023, "src": "WB" },
    "gdpPerCapita":   { "value": 683,         "year": 2023, "src": "WB" },
    "area_km2":       { "value": 801590,      "year": 2020, "src": "WB" },
    "lifeExpectancy": { "value": 59.3,        "year": 2022, "src": "WB" },
    "medianAge":      { "value": 17.6,        "year": 2023, "src": "OWID" },
    "urbanPct":       { "value": 38.0,        "year": 2023, "src": "WB" },
    "topExports":     { "value": ["Aluminium", "Coal briquettes", "Natural gas"], "year": 2022, "src": "OEC" },
    "industries":     { "value": ["aluminium", "petroleum products", "food", "beverages"], "src": "CIA" },
    "independence":   { "value": "1975-06-25", "label": "from Portugal", "src": "curated", "note": "verified <date>" },
    "knownFor":       { "value": "…one curated sentence…", "src": "curated", "note": "verified <date>" }
  }
}
```

A separate `sources` registry maps source codes to full citation + license + retrieval date:

```jsonc
{
  "WB":   { "name": "World Bank Open Data",         "license": "CC BY 4.0",      "url": "…", "retrieved": "…" },
  "CIA":  { "name": "CIA World Factbook",           "license": "public domain",  "url": "…", "retrieved": "…" },
  "OWID": { "name": "Our World in Data",            "license": "CC BY 4.0",      "url": "…", "retrieved": "…" },
  "OEC":  { "name": "Observatory of Economic Complexity", "license": "…",        "url": "…", "retrieved": "…" },
  "NE":   { "name": "Natural Earth",                "license": "public domain",  "url": "…" },
  "curated": { "name": "Hand-verified by maintainer", "note": "see data/overlay/ with per-fact verification date" }
}
```

The app reads `facts.*` generically: a dossier section lists whatever facts exist, each rendered as `Label  Value  (year, source)` (source shown subtly, e.g. tooltip). Quiz modes that need a field skip any country missing it.

---

## 5. Data sources (authoritative; license-checked)

Use these. Prefer original/official sources; avoid scraped aggregators.

- **CIA World Factbook** — public domain. Best single source for industries, government, geography prose. Offline-friendly bulk download exists.
- **World Bank Open Data** — population, GDP, GDP per capita, area, urbanization, life expectancy (value + year per indicator).
- **Our World in Data** (CC BY) — median age, education, additional demographics.
- **Observatory of Economic Complexity (OEC)** — top export products / economic complexity.
- **Natural Earth** — geometry, lakes (public domain).
- **mledoze/countries**, **lipis/flag-icons** — backbone + flags (already used).

History is the highest fabrication risk. Independence dates are fine (structured, verifiable). **Do not auto-generate historical prose.** Any "known for" / history sentence must live in `data/overlay/` and be hand-verified with a date.

---

## 6. Data Integrity Rules (HARD CONSTRAINTS)

These override convenience. Violations are bugs.

1. **Never fabricate a per-country fact.** If a value is not present in a source dataset, omit the field. Do not estimate, interpolate, round-trip from memory, or have an LLM "fill in" values.
2. **Every fact carries provenance** (`year` where applicable + `src`). The UI must be able to show the source. No source ⇒ the fact does not ship.
3. **Curated facts** (independence, "known for") go in `data/overlay/`, are flagged `src: "curated"`, and include a `note` with a verification date. Keep them short and checkable.
4. **Generated JSON is never hand-edited.** All corrections happen in `data/sources/`, `data/overlay/`, or `build_data.py`. The build is reproducible: same inputs ⇒ same `data/dist/*.json`.
5. **Quiz distractors** must be real values from other countries (plausible but unambiguously wrong). Never present an invented value as the correct answer.
6. **Approximations are labeled.** Sea/ocean extents and boundaries, and bloc memberships, are simplified — mark them as approximate in the UI and in code comments. Sensitive naming (e.g. Sea of Japan/East Sea) stays neutral and documented.
7. **No external requests at runtime.** Everything embedded at build. The build asserts this.

---

## 7. Persistence (fix this early — it blocks everything)

Spaced repetition, the fog-of-war map, XP, and streaks are useless without durable per-user state. The prototype loses all progress on reload.

**Decision: abstract storage behind one interface, ship two backends.**

```js
// storage.js
export const storage = {
  async get(key) { /* -> value | null */ },
  async set(key, value) { /* persist */ },
  async getAll() { /* -> object, for export/import */ }
};
```

- **Web/PWA backend (primary):** IndexedDB (or `localStorage` for the small progress blob to start). Works automatically when the app is served over https and installed via "Add to Home Screen".
- **Scriptable backend (secondary):** the WebView's `file://` origin can't reliably persist. Bridge to the launcher:
  - On change, the app calls `window.webkit.messageHandlers...` / Scriptable's WebView message channel to hand the progress JSON to `atlas-launcher.js`, which writes `progress.json` via `FileManager`.
  - On launch, the launcher reads `progress.json` and injects it (e.g. sets `window.__ATLAS_SAVE__` before/after load via `evaluateJavaScript`), which the `storage` Scriptable backend reads.
  - Document this bridge clearly; it's the trickiest integration.

**Recommendation:** treat the **hosted PWA** (e.g. GitHub Pages, free) as the primary distribution for "real" use — persistence, offline (service worker), and a real home-screen icon all work natively. Keep the single-file build as the offline/Scriptable fallback. The same `src/` builds both: PWA = `dist/` served with a manifest + service worker; single-file = inlined `atlas.html`.

State to persist: `mastery[iso3] = {box, due, seen, correct, wrong}`, fog-of-war unlock state, XP/level, streak + last-played date, settings, per-mode stats. Version the schema (`saveVersion`) and write a migration path.

---

## 8. Learning design principles

These drive every mode. Encode them, don't just decorate.

- **Spaced repetition** as the backbone (Leitner now; consider SM-2-style scheduling later). Due items resurface; correct answers push the interval out, wrong answers pull it in.
- **Active recall** over recognition where possible: prefer free recall (type the capital) *before* showing multiple choice. Recognition is the easy fallback.
- **Interleaving**: mix countries and question types rather than blocking. (Focus-blocks on one country are still valuable for first exposure — interleave the *focus countries*.)
- **Dual coding**: pair visual (map position, country shape, flag) with verbal (name, facts). Keep the country visible on the map during its fact questions.
- **Desirable difficulty**: a small amount of struggle strengthens memory. Reveal-on-give-up counts as a miss.
- **Immediate, specific feedback**: tell the user the answer to the question just asked; save the full fact recap for the end of a block (no spoilers).
- **Mastery-gated progression**: unlock new regions/content as earlier ones are learned.

---

## 9. Game & task modes (prioritized backlog)

Build in this order (highest learning-value / effort first). Each mode reuses the SRS scheduler and the `facts` schema; each must degrade gracefully when a country lacks a needed field.

**P0 — foundation**
- **Fog-of-war world** *(flagship)*: countries start dim/grey; mastery progressively "lights up" and colours them. Progress is visible directly on the map — strongly motivating for geography. Drives review by surfacing the least-mastered regions.

**P1 — high value, low effort**
- **Higher or Lower**: two countries; which has greater population / GDP / area / GDP-per-capita? Builds magnitude intuition; uses the new numeric facts directly.
- **Progressive clues ("guess the country")**: reveal clues one at a time (currency → language → neighbours → flag → shape); fewer clues = more points. Doubles as a daily challenge.

**P2 — variety & depth**
- **Neighbour chains**: name a neighbour of the given country; build chains (uses `borders`).
- **Sorting / bucketing**: drag countries into categories — continent, currency zone, bloc (NATO/EU/ASEAN), hemisphere.
- **Odd one out**: four countries, three share a trait; pick the outlier.
- **Economy/industry mode**: "which country's top export is X?" / "this economy is dominated by Y".

**Cross-cutting**
- **Daily challenge**: fixed seed per day, shareable spoiler-free result (Wordle-style grid).
- **Review session**: pure SRS queue of everything due across modes.

---

## 10. Gamification layer (calibrated)

Add *after* P0/P1 modes and persistence work. Prefer mechanics that are **tightly coupled to learning** (the map fills as you master it) over generic dopamine loops.

- XP + levels; daily goal tied to the SRS review queue.
- Mastery-gated content unlocks (new regions/modes).
- In-session combo multiplier; "boss" round = mixed review of a completed region.
- Achievement badges for genuine milestones (e.g. "all of South America mastered").
- Shareable daily-challenge result.

**Guardrail (state this in code comments):** over-gamification can crowd out intrinsic motivation and deep learning (points-chasing, streak anxiety). Keep streaks forgiving (streak-freeze / grace day). Never let scoring reward guessing. The map-fills-with-mastery loop is the primary motivator; everything else is secondary.

---

## 11. Technical constraints & conventions

- **Vanilla JS, ES modules in dev, single IIFE in the shipped file.** No runtime dependencies, no framework, no CDN.
- **Offline, zero external requests** in the shipped `atlas.html`. Build asserts this.
- **Mobile-first.** iOS safe-area via `env(safe-area-inset-*)` + `viewport-fit=cover` with fallback floors. Tap targets ≥ 44px. Respect `prefers-reduced-motion`.
- **Two runtimes:** desktop browser (dev/testing) and Apple **Scriptable** WebView (`WebView.loadFile`/`loadHTML`, full-screen) and/or installed PWA. Account for Scriptable quirks: `file://` origin (no remote fetch, storage via bridge), possibly under-reported safe-area insets, its own Close/share chrome at the top.
- **Robust first render:** containers may report zero size during slow preview layout — fit the map on `ResizeObserver` + `requestAnimationFrame` + `load` fallbacks, and guard divide-by-aspect against zero.
- **Performance budget:** shipped file is ~700 KB today. Keep it lean. If embedded data grows large, consider: (a) for PWA, serve gzipped + lazy-load deep `facts` on demand; (b) for single-file, keep only essential facts inline and gate deep data behind an optional second file the launcher can load. Don't silently bloat the offline file.
- **Accessibility & i18n:** keep strings centralized (the maintainer is Finnish; UI may later need Finnish/English toggle — don't hardcode user-facing strings scattered through logic).
- **Code style:** small modules, one concern each; pure functions for projection/data; no global mutable soup. Add unit tests for projection math, SRS scheduling, and the data-validation step.

---

## 12. Roadmap (phased)

1. **Repo + parity refactor.** Init git; create the structure in §3; move the prototype to `reference/atlas.html`. Split it into `src/` modules with **no behavior change**; `build.mjs` must produce a `dist/atlas.html` that behaves identically to the reference. Add the "no external requests" build assertion.
2. **Deterministic data pipeline.** Port the Python join into `data/build_data.py`; reproducible `data/dist/*.json`. Add a validation step enforcing the Data Integrity Rules (every fact has provenance; generated files match a schema).
3. **Persistence.** Implement `storage.js` + IndexedDB web backend; wire SRS/progress to persist and survive reload. Add the Scriptable bridge + launcher write/read. Version + migrate saves.
4. **PWA.** Add manifest + service worker; verify installable and fully offline; "Add to Home Screen" gives a real icon. (This becomes the primary distribution.)
5. **Data expansion.** Extend the schema and pipeline to the full `facts` set (economy, industry, demographics) for all countries, with provenance. Hand-curate the small `overlay/` facts.
6. **Modes.** Fog-of-war (P0) → Higher/Lower + Progressive clues (P1) → the rest (P2).
7. **Gamification layer** (calibrated, per §10).

---

## 13. First tasks for Claude Code (Phase 1 — Definition of Done)

Start here. Do not jump ahead to modes before parity + persistence exist.

1. Initialize the git repo and the directory structure from §3. Add `package.json` with esbuild, a `build` script, and a `dev` script. Move the existing single-file app to `reference/atlas.html` untouched.
2. Refactor `reference/atlas.html` into `src/` (HTML shell + split CSS + ES-module JS per §3) **with no behavior change**. Implement `build.mjs` (esbuild bundle + inline CSS/JS/data into `src/index.html` → `dist/atlas.html`). The output must be a single self-contained file that runs offline and behaves like the reference. Add a post-build assertion: no remote resource URLs, no remote `fetch`/XHR.
3. Stand up `dev.mjs` (local static server + watch) so the app can be opened in a desktop browser for testing.
4. Port the data join to `data/build_data.py` (deterministic, reproducible) and emit `data/dist/*.json`. Add a `validate_data.py` (or a build step) enforcing the Data Integrity Rules.
5. Implement `storage.js` with the IndexedDB web backend; make SRS mastery + session state persist and survive a reload. Add a manual "reset progress" action.
6. Update `scriptable/atlas-launcher.js` to load `dist/atlas.html` and stub the storage bridge (read/write `progress.json`).

**Acceptance:** `python data/build_data.py && node build.mjs` produces `dist/atlas.html`; opening it in a browser shows the working map + quiz with **progress that survives reload**; the build assertion confirms zero external requests; the reference app's behavior is preserved.

---

## 14. Open questions to surface (don't guess — ask the maintainer)

- Primary distribution: hosted **PWA** vs **Scriptable** single-file (affects persistence design and how much data is inlined)?
- UI language: English only, or Finnish/English toggle from the start (affects string handling)?
- How deep should history go, given the no-fabrication rule (independence dates only, or a curated "known for" line per country)?
- File-size ceiling for the offline single-file build (drives whether deep facts ship inline or lazy-load)?

**Resolved (2026-06-24, maintainer):**
1. **Distribution:** BOTH fully — hosted PWA *and* Scriptable single-file. Requires both storage backends (web IndexedDB/localStorage + Scriptable file-bridge) and a fully self-contained single-file build (no lazy-load reliance; Scriptable cannot fetch).
2. **UI language:** English only. Still centralize user-facing strings in one module so a FI/EN toggle can be added later without refactoring (§11).
3. **History depth:** Independence dates only (structured, verifiable). No curated "known for" prose — lowest fabrication risk (§6.1).
4. **File-size ceiling:** Generous (~2–3 MB acceptable). Embed everything inline — fonts (base64 @font-face) and deep facts — rather than lazy-loading. Keeps the single-file / Scriptable path simple.

**Progress:** Pass A (modular parity refactor + offline build) ✓ · Pass C web persistence ✓ · font embedding ✓ — all committed 2026-06-24. Remaining: PWA (manifest + SW), Scriptable bridge + launcher, Pass B data pipeline (independence dates), modes (fog-of-war P0 first).

---

*End of brief. Follow §6 (Data Integrity) and §11 (constraints) strictly; sequence work per §12–§13.*
