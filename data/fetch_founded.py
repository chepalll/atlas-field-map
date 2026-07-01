# fetch_founded.py — one-time fetch of country "inception" years (Wikidata property P571)
# keyed by ISO3, written to data/overlay/founded.json WITH PROVENANCE. This populates the
# dossier's "Established" field beyond the 15 hand-curated entries.
#
# Honesty note (brief §6.1): P571 "inception" is a real, sourced value — NOT a fabricated
# "independence date". For many modern states it coincides with independence; for others
# (e.g. successor republics) it is the founding of the current state. The field is shown as
# "Established", which matches that meaning. Every value carries src + retrieval date.
# Re-run to refresh: python data/fetch_founded.py
import json, pathlib, urllib.request, urllib.parse, datetime

ROOT = pathlib.Path(__file__).resolve().parent
OVERLAY = ROOT / "overlay"; OVERLAY.mkdir(parents=True, exist_ok=True)

QUERY = """
SELECT ?iso3 (MAX(YEAR(?inc)) AS ?year) WHERE {
  ?c wdt:P298 ?iso3 .
  ?c wdt:P31 wd:Q3624078 .                     # instance of: sovereign state
  ?c wdt:P571 ?inc .
  FILTER NOT EXISTS { ?c wdt:P576 ?dissolved }  # still exists (not dissolved)
  FILTER(?inc > "0500-01-01"^^xsd:dateTime)
}
GROUP BY ?iso3
"""

url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": QUERY, "format": "json"})
req = urllib.request.Request(url, headers={
    "User-Agent": "AtlasFieldMap/0.1 (offline geography learning app; data pipeline)",
    "Accept": "application/sparql-results+json",
})
print("Querying Wikidata SPARQL for inception (P571) by ISO3 ...")
with urllib.request.urlopen(req, timeout=120) as r:
    data = json.load(r)

today = datetime.date.today().isoformat()
out = {}
for b in data["results"]["bindings"]:
    iso3 = (b.get("iso3", {}).get("value") or "").upper()
    yv = b.get("year", {}).get("value")
    if not iso3 or len(iso3) != 3 or not yv:
        continue
    try:
        y = int(yv)
    except ValueError:
        continue
    if -3000 < y <= datetime.date.today().year:
        out[iso3] = {"value": y, "src": "wikidata:P571", "retrieved": today}

path = OVERLAY / "founded.json"
path.write_text(json.dumps(out, indent=1, sort_keys=True) + "\n", encoding="utf-8")
print(f"founded.json: {len(out)} countries (min inception year each)")
