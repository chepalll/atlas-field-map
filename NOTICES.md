# Third-party assets

Atlas — Field Map bundles or is built from the following third-party works, each
under its own license. The project's own code is MIT (see LICENSE).

## Fonts (embedded as base64 @font-face in the shipped file)
- **Space Grotesk** — SIL Open Font License 1.1
- **Inter** — SIL Open Font License 1.1
- **IBM Plex Mono** — SIL Open Font License 1.1

## Data (in `data/`)
- **Country backbone** (names, capitals, borders, ISO codes, flag emoji): mledoze/countries — MPL-2.0
- **Flag images** (base64 PNG): lipis/flag-icons — MIT
- **Population, religion, government**: samayo/country-json
- **Population gap-fill & Taiwan**: CIA World Factbook — public domain
- **Founding years ("Established")**: Wikidata (P571 inception) — CC0
- **Map geometry**: johan/world.geo.json (ISO3 ids)
- **Lakes**: Natural Earth — public domain

Provenance for the generated data is tracked per fact under `data/overlay/` (each
entry carries `src` + retrieval date), per the project's Data Integrity Rules.
