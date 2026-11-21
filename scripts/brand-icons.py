"""Builds every favicon and app icon from the master artwork.

    python scripts/brand-icons.py          (needs Pillow: pip install pillow)

Source: apps/web/public/brand/hackathonfinder-icon.png (640x640, the ticket mark).

Large icons are resampled from the artwork itself, grain included. At 16-48 px that
grain turns into a grey smudge, so browser-tab icons are drawn from a vector traced
from the same artwork (geometry below, on the 640 grid). If the artwork changes,
update the geometry, rerun, and copy the path from `mark.svg` into
apps/web/src/components/BrandMark.tsx.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "apps" / "web"
SOURCE = WEB / "public" / "brand" / "hackathonfinder-icon.png"

YELLOW = (255, 198, 41, 255)  # #ffc629, the site's signboard yellow
BLACK = (0, 0, 0, 255)
G = 640

TILE_R = 64
TICKET = dict(x0=30, y0=141, x1=609, y1=498, r=40)
NOTCH_R, NOTCH_CY = 66, 319.5
V_X0, V_X1, V_APEX_TOP, V_APEX_BOTTOM = 384, 447, 195, 444
PERF_X, PERF_W = 409, 14
DASHES = [(212, 42), (270, 42), (328, 42), (386, 42)]
H = dict(x0=159, x1=316, y0=228, y1=410, stem=40, bar_y0=303, bar_y1=335)


def perforation(small):
    # At 16-32 px a 14-unit dash is under a pixel wide; widen it so it still reads.
    return (PERF_X - 4, PERF_W + 8) if small else (PERF_X, PERF_W)


def mark_path(small=False):
    """Ticket outline with the H and perforation as holes (use fill-rule evenodd)."""
    t, cx = TICKET, (V_X0 + V_X1) / 2
    px, pw = perforation(small)
    outline = (
        f"M{t['x0'] + t['r']} {t['y0']}H{V_X0}L{cx:g} {V_APEX_TOP}L{V_X1} {t['y0']}H{t['x1'] - t['r']}"
        f"A{t['r']} {t['r']} 0 0 1 {t['x1']} {t['y0'] + t['r']}V{NOTCH_CY - NOTCH_R:g}"
        f"A{NOTCH_R} {NOTCH_R} 0 0 0 {t['x1']} {NOTCH_CY + NOTCH_R:g}V{t['y1'] - t['r']}"
        f"A{t['r']} {t['r']} 0 0 1 {t['x1'] - t['r']} {t['y1']}H{V_X1}L{cx:g} {V_APEX_BOTTOM}L{V_X0} {t['y1']}"
        f"H{t['x0'] + t['r']}A{t['r']} {t['r']} 0 0 1 {t['x0']} {t['y1'] - t['r']}V{NOTCH_CY + NOTCH_R:g}"
        f"A{NOTCH_R} {NOTCH_R} 0 0 0 {t['x0']} {NOTCH_CY - NOTCH_R:g}V{t['y0'] + t['r']}"
        f"A{t['r']} {t['r']} 0 0 1 {t['x0'] + t['r']} {t['y0']}Z"
    )
    h = H
    letter = (
        f"M{h['x0']} {h['y0']}h{h['stem']}V{h['bar_y0']}H{h['x1'] - h['stem']}V{h['y0']}h{h['stem']}"
        f"V{h['y1']}h-{h['stem']}V{h['bar_y1']}H{h['x0'] + h['stem']}V{h['y1']}h-{h['stem']}Z"
    )
    dashes = "".join(f"M{px} {y}h{pw}v{hgt}h-{pw}Z" for y, hgt in DASHES)
    return outline + letter + dashes


def mark_svg(small=False):
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640">'
        f'<rect width="640" height="640" rx="{TILE_R}" fill="#000"/>'
        f'<path fill="#ffc629" fill-rule="evenodd" d="{mark_path(small)}"/>'
        "</svg>\n"
    )


def draw_vector(size, small=False, full_bleed=False, scale=1.0, ss=8):
    """Rasterises the traced geometry at `ss`x and downsamples, for crisp small icons."""
    S = size * ss
    k = S / G * scale
    off = (S - G * k) / 2

    def P(x, y):
        return (off + x * k, off + y * k)

    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if full_bleed:
        d.rectangle([0, 0, S, S], fill=BLACK)
    else:
        d.rounded_rectangle([*P(0, 0), *P(G, G)], radius=TILE_R * k, fill=BLACK)

    m = Image.new("L", (S, S), 0)
    md = ImageDraw.Draw(m)
    t, cx = TICKET, (V_X0 + V_X1) / 2
    md.rounded_rectangle([*P(t["x0"], t["y0"]), *P(t["x1"], t["y1"])], radius=t["r"] * k, fill=255)
    for x in (t["x0"], t["x1"]):
        md.ellipse([*P(x - NOTCH_R, NOTCH_CY - NOTCH_R), *P(x + NOTCH_R, NOTCH_CY + NOTCH_R)], fill=0)
    md.polygon([P(V_X0, t["y0"] - 1), P(V_X1, t["y0"] - 1), P(cx, V_APEX_TOP)], fill=0)
    md.polygon([P(V_X0, t["y1"] + 1), P(V_X1, t["y1"] + 1), P(cx, V_APEX_BOTTOM)], fill=0)
    h = H
    md.rectangle([*P(h["x0"], h["y0"]), *P(h["x0"] + h["stem"], h["y1"])], fill=0)
    md.rectangle([*P(h["x1"] - h["stem"], h["y0"]), *P(h["x1"], h["y1"])], fill=0)
    md.rectangle([*P(h["x0"], h["bar_y0"]), *P(h["x1"], h["bar_y1"])], fill=0)
    px, pw = perforation(small)
    for y, hgt in DASHES:
        md.rectangle([*P(px, y), *P(px + pw, y + hgt)], fill=0)
    img.paste(Image.new("RGBA", (S, S), YELLOW), (0, 0), m)
    return img.resize((size, size), Image.LANCZOS)


def from_artwork(src, size, full_bleed=False):
    im = src.resize((size, size), Image.LANCZOS)
    if full_bleed:
        bg = Image.new("RGBA", (size, size), BLACK)
        bg.alpha_composite(im)
        im = bg.convert("RGB")
    return im


def save_png(im, path):
    # The grain compresses badly as truecolour (512 px: 186 KB); a 256-colour palette
    # looks the same and is about 28 KB.
    im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(path, optimize=True)


def main():
    src = Image.open(SOURCE).convert("RGBA")
    assert src.size == (G, G), f"expected a {G}x{G} source, got {src.size}"
    app, brand = WEB / "src" / "app", WEB / "public" / "brand"

    # Browser tabs: vector, with the wider perforation for small sizes.
    (app / "icon.svg").write_text(mark_svg(small=True), encoding="utf-8")
    ico = [draw_vector(48), draw_vector(32, small=True), draw_vector(16, small=True)]
    ico[0].save(app / "favicon.ico", sizes=[(48, 48), (32, 32), (16, 16)], append_images=ico[1:])

    # iOS home screen: opaque square, iOS rounds the corners itself.
    save_png(from_artwork(src, 180, full_bleed=True), app / "apple-icon.png")

    # Web app manifest, Google's logo (JSON-LD) and emails: the artwork itself.
    save_png(from_artwork(src, 192), brand / "icon-192.png")
    save_png(from_artwork(src, 512), brand / "icon-512.png")
    # Android adaptive icons crop to a circle or squircle: keep the ticket inside the
    # central safe zone (a circle of 80% of the width) on a full-bleed background.
    draw_vector(512, full_bleed=True, scale=0.7).convert("RGB").save(brand / "icon-maskable-512.png", optimize=True)

    # Vector for press kits and partner listings.
    (brand / "mark.svg").write_text(mark_svg(), encoding="utf-8")
    print("mark path (for BrandMark.tsx):\n" + mark_path())


if __name__ == "__main__":
    main()
