# build_data.py — deterministic country-data join (brief §12.2 / §13.4). Merges the
# extracted base (data/sources/countries.base.json) with curated/sourced overlays
# (data/overlay/*) and writes data/dist/countries.json. Reproducible: same inputs ->
# byte-identical output. Geo/flags/lakes are static extracts and are left untouched.
#
# Merge policy for "founded" (the dossier's "Established" year):
#   1. A base value (hand-curated for ~15 major powers) always wins — highest confidence.
#   2. Otherwise fill from data/overlay/founded.json (Wikidata P571 inception, provenance-
#      tagged) ONLY when the value is >= MIN_FOUNDED. Pre-1750 inceptions tend to be
#      predecessor states, not the modern sovereign state (e.g. RUS 1263), so they are
#      dropped rather than shown as a misleading "Established" date (brief §6.1).
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent
MIN_FOUNDED = 1750

base = json.loads((ROOT / "sources" / "countries.base.json").read_text(encoding="utf-8"))
fpath = ROOT / "overlay" / "founded.json"
founded = json.loads(fpath.read_text(encoding="utf-8")) if fpath.exists() else {}

added = 0
for iso3, d in base.items():
    if d.get("founded") is None:                    # curated base wins; fill genuine gaps only
        ov = founded.get(iso3)
        if ov and isinstance(ov.get("value"), int) and ov["value"] >= MIN_FOUNDED:
            d["founded"] = ov["value"]
            added += 1

# Population gap-fill: the base matched population by NAME, dropping renamed / variant /
# disputed entries (Türkiye, DR Congo, Taiwan, ...). Fill only genuine gaps from the ISO3-
# keyed overlay (samayo + CIA); a base value always wins.
ppath = ROOT / "overlay" / "population.json"
pop = json.loads(ppath.read_text(encoding="utf-8")) if ppath.exists() else {}
padded = 0
for iso3, d in base.items():
    if d.get("population") is None:
        ov = pop.get(iso3)
        if ov and isinstance(ov.get("value"), int):
            d["population"] = ov["value"]
            padded += 1

out = json.dumps(base, ensure_ascii=False, separators=(",", ":"))
(ROOT / "dist" / "countries.json").write_text(out, encoding="utf-8")
wf = sum(1 for d in base.values() if d.get("founded") is not None)
wp = sum(1 for d in base.values() if d.get("population") is not None)
print(f"countries.json: {len(base)} countries | founded {wf} (+{added} overlay) | population {wp} (+{padded} overlay)")
