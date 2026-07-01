# fetch_population.py — fill population gaps. The prototype matched population by country
# NAME, so renamed / variant / disputed entries were dropped, leaving 17 countries without
# a population even though the data exists. This recovers them from real sources, keyed to
# ISO3, into data/overlay/population.json WITH PROVENANCE; build_data.py fills only genuine
# gaps (a base value always wins). Re-run: python data/fetch_population.py
#
#  • samayo/country-json (the base's own population source): matched by name — recovers the
#    name-mismatches it contains (e.g. "Turkey" -> TUR, "The Democratic Republic of Congo"
#    -> COD).
#  • CIA World Factbook (public domain; brief §5): for entries samayo omits for political
#    reasons — Taiwan is the notable case the user flagged.
import json, pathlib, urllib.request, datetime, unicodedata, re

ROOT = pathlib.Path(__file__).resolve().parent
OVERLAY = ROOT / "overlay"; OVERLAY.mkdir(parents=True, exist_ok=True)
today = datetime.date.today().isoformat()

def get(url):
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "AtlasFieldMap/0.1 (data pipeline)"}), timeout=90))

def norm(s):
    return unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower().strip()

out = {}

# 1. samayo — match every base country by (normalized) name, with aliases for the known
#    rename/variant mismatches. The merge only uses these for genuine gaps.
base = json.loads((ROOT / "sources" / "countries.base.json").read_text(encoding="utf-8"))
samayo = get("https://raw.githubusercontent.com/samayo/country-json/master/src/country-by-population.json")
by_name = {norm(x["country"]): x["population"] for x in samayo if isinstance(x.get("population"), int)}
ALIASES = {
    "turkiye": "turkey",
    "dr congo": "the democratic republic of congo",
    "czechia": "czech republic",
    "cape verde": "cabo verde",
    "fiji": "fiji islands",
}
for iso3, d in base.items():
    nm = norm(d.get("name", ""))
    p = by_name.get(ALIASES.get(nm, nm))
    if isinstance(p, int) and p > 0:
        out[iso3] = {"value": p, "src": "samayo/country-json", "retrieved": today}

# 2. CIA World Factbook — for entries the population dataset omits (Taiwan + disputed
#    territories). ISO3 -> (region folder, FIPS/GEC file code). A wrong/absent code just
#    404s and is skipped (no fabrication — values come from the actual Factbook file).
CIA = {
    "TWN":   ("east-n-southeast-asia", "tw"),         # Taiwan
    "CS-KM": ("europe", "kv"), "UNK": ("europe", "kv"),  # Kosovo (non-standard ids in the geo data)
    "JEY":   ("europe", "je"),                         # Jersey
    "GGY":   ("europe", "gk"),                         # Guernsey
    "IMN":   ("europe", "im"),                         # Isle of Man
    "MAF":   ("central-america-n-caribbean", "rn"),    # Saint Martin
    "BLM":   ("central-america-n-caribbean", "tb"),    # Saint Barthelemy
    "SXM":   ("central-america-n-caribbean", "nn"),    # Sint Maarten
    "CUW":   ("central-america-n-caribbean", "uc"),    # Curacao
}
for iso3, (region, gec) in CIA.items():
    try:
        fb = get(f"https://raw.githubusercontent.com/factbook/factbook.json/master/{region}/{gec}.json")
        txt = fb["People and Society"]["Population"]["total"]["text"]
        p = int(re.sub(r"[^\d]", "", txt.split("(")[0]))
        if p > 0:
            out[iso3] = {"value": p, "src": "CIA World Factbook", "retrieved": today}
            print(f"  factbook {iso3}: {p:,}")
    except Exception as e:
        print(f"  factbook {iso3} skipped ({type(e).__name__})")

(OVERLAY / "population.json").write_text(json.dumps(out, indent=1, sort_keys=True) + "\n", encoding="utf-8")
print(f"population.json: {len(out)} countries (samayo + CIA)")
