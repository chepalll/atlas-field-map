# validate_data.py — enforce the Data Integrity Rules (brief §6) on the built dataset.
# Exits non-zero on any hard violation so it can gate the pipeline. Warnings (e.g. border
# references to territories outside the country table) are reported but non-fatal — the app
# already resolves neighbours defensively.
import json, pathlib, datetime, sys

ROOT = pathlib.Path(__file__).resolve().parent
D = json.loads((ROOT / "dist" / "countries.json").read_text(encoding="utf-8"))
fpath = ROOT / "overlay" / "founded.json"
founded_overlay = json.loads(fpath.read_text(encoding="utf-8")) if fpath.exists() else {}
YEAR = datetime.date.today().year
errors, warnings = [], []

# 1. Every country entry carries a name.
for iso3, d in D.items():
    if not d.get("name"):
        errors.append(f"{iso3}: missing name")

# 2. 'founded' is a plausible integer year (never fabricated/interpolated garbage).
for iso3, d in D.items():
    f = d.get("founded")
    if f is not None and (not isinstance(f, int) or not (-3000 < f <= YEAR)):
        errors.append(f"{iso3}: implausible founded {f!r}")

# 3. Provenance (brief §6.2): every overlay 'founded' entry has value + src + retrieved.
for iso3, o in founded_overlay.items():
    for k in ("value", "src", "retrieved"):
        if k not in o:
            errors.append(f"overlay founded {iso3}: missing '{k}'")

# 4. Border references resolve to known countries (non-fatal — territories may be absent).
for iso3, d in D.items():
    for b in (d.get("borders") or []):
        if b not in D:
            warnings.append(f"{iso3}: border '{b}' not in country table")

# 5. No obvious placeholder / fabricated-filler strings (brief §6.1).
for iso3, d in D.items():
    for k, v in d.items():
        if isinstance(v, str) and v.strip().lower() in ("tbd", "n/a", "unknown", "todo", "xxx", "???"):
            errors.append(f"{iso3}.{k}: placeholder {v!r}")

with_founded = sum(1 for d in D.values() if d.get("founded") is not None)
print(f"validated {len(D)} countries; {with_founded} with 'founded'; {len(warnings)} warnings")
for w in warnings[:10]:
    print("  warn:", w)
if errors:
    print(f"FAILED — {len(errors)} hard errors:")
    for e in errors[:30]:
        print("  ERR:", e)
    sys.exit(1)
print("OK — data integrity checks passed")
