# make_icons.py — rasterize the Atlas mark to PNG icons (192, 512) for the PWA manifest
# (apple-touch-icon + Android maskable). Draws the same globe motif as src/icons/icon.svg
# with Pillow so no SVG rasterizer / browser is needed. Re-run when the icon changes:
#   python tools/make_icons.py
from PIL import Image, ImageDraw
import pathlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "src" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

BG      = (11, 20, 34)      # #0b1422 (solid; the SVG's subtle gradient is dropped for the raster)
AMBER   = (231, 161, 58)    # #e7a13a
AMBER85 = (198, 140, 54)    # amber over bg at 0.85
TEAL70  = (41, 140, 125)    # teal over bg at 0.70

def make(size):
    s = size / 512.0
    def S(v): return v * s
    img = Image.new("RGB", (size, size), BG)            # full-bleed, opaque -> maskable-safe + small
    d = ImageDraw.Draw(img)
    def ell(cx, cy, rx, ry, color, w):
        d.ellipse([S(cx - rx), S(cy - ry), S(cx + rx), S(cy + ry)], outline=color, width=max(1, round(S(w))))
    ell(256, 256, 150, 150, AMBER, 11)                  # globe outline
    d.line([S(108), S(256), S(404), S(256)], fill=AMBER85, width=max(1, round(S(9))))  # equator line
    ell(256, 256, 62, 150, AMBER85, 9)                  # meridian
    ell(256, 256, 150, 62, TEAL70, 8)                   # equator ellipse
    r = S(21)
    d.ellipse([S(256) - r, S(256) - r, S(256) + r, S(256) + r], fill=AMBER)  # brand dot
    return img

for sz in (192, 512):
    p = OUT / f"icon-{sz}.png"
    make(sz).save(p, optimize=True)
    print(f"{p.name}  {p.stat().st_size // 1024} KB")
