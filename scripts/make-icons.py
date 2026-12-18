"""Render PWA icons with Pillow (mirrors public/favicon.svg). Run: python3 scripts/make-icons.py"""
from PIL import Image, ImageDraw

INK, PAPER, ACCENT = (23, 23, 27, 255), (247, 246, 243, 255), (228, 87, 46, 255)

def draw(size, maskable=False, rounded=True):
    S = size * 4
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    k = S / 512
    if maskable or not rounded:
        d.rectangle([0, 0, S, S], fill=INK)
    else:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(112 * k), fill=INK)
    sc = 0.72 if maskable else 1.0
    def t(x, y):
        return (256 + (x - 256) * sc) * k, (256 + (y - 256) * sc) * k
    d.polygon([t(168, 128), t(224, 128), t(224, 328), t(352, 328), t(352, 384), t(168, 384)], fill=PAPER)
    cx, cy = t(340, 168); r = 40 * sc * k
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=ACCENT)
    return img.resize((size, size), Image.LANCZOS)

draw(192).save("public/pwa-192.png")
draw(512).save("public/pwa-512.png")
draw(512, maskable=True).save("public/pwa-maskable-512.png")
draw(180, rounded=False).convert("RGB").save("public/apple-touch-icon.png")
