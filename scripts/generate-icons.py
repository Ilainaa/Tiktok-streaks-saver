#!/usr/bin/env python3
"""Generate all web/app icons from public/tiktok-icon.png (v1.0.5).

`tiktok-icon.png` is the source artwork (transparent TikTok logo). This
script composites it centered
onto a solid pink background (#EC4899, the app's primary theme color) and
exports crisp PNGs into public/:

  icon-180.png    iOS apple-touch-icon
  icon-192.png    PWA manifest / browser tab
  icon-512.png    PWA manifest (any + maskable)
  favicon-32.png  browser tab favicon
  favicon.ico     browser tab favicon (16/32/48)

Usage:  python3 scripts/generate-icons.py
"""
import os

from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..")
PUBLIC = os.path.join(ROOT, "public")
SOURCE = os.path.join(PUBLIC, "tiktok-icon.png")
PINK = (236, 72, 153)  # #EC4899 — matches config/app.config.js themeColor
ARTWORK_FRACTION = 0.62  # artwork height as a fraction of the canvas


def composite(size: int) -> Image.Image:
    art = Image.open(SOURCE).convert("RGBA")
    target_h = round(size * ARTWORK_FRACTION)
    target_w = max(1, round(art.width * target_h / art.height))
    if target_w > size * 0.82:  # keep wide artwork inside the canvas
        target_w = round(size * 0.82)
        target_h = max(1, round(art.height * target_w / art.width))
    resized = art.resize((target_w, target_h), Image.LANCZOS)
    canvas = Image.new("RGB", (size, size), PINK)
    canvas.paste(resized, ((size - target_w) // 2, (size - target_h) // 2), resized)
    return canvas


def main() -> None:
    for name, size in [
        ("icon-180.png", 180),
        ("icon-192.png", 192),
        ("icon-512.png", 512),
        ("favicon-32.png", 32),
    ]:
        composite(size).save(os.path.join(PUBLIC, name))
        print(f"wrote public/{name} ({size}x{size})")
    base = composite(48)
    base.save(
        os.path.join(PUBLIC, "favicon.ico"),
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48)],
    )
    print("wrote public/favicon.ico (16/32/48)")


if __name__ == "__main__":
    main()
