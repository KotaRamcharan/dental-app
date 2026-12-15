#!/usr/bin/env python3
"""
Renders the sign-in screen's ambient hero loop from assets/images/auth-hero-tooth.png.

    python3 apps/mobile/scripts/render-auth-hero-video.py

Writes assets/video/auth-hero.mp4 (square, silent, ~6 s, seamless).

Why this shape:
  * SQUARE and uncropped — the black band at the top of the source is kept on
    purpose. The screen shows the still image with `contentFit="cover"` and a
    -60pt top offset that hides the band; a square video under the same `cover`
    crops identically on every device, so the still-to-video fade has no jump.
  * Frame 0 is the still: the breathing scale is 1.0 at t=0 and the glints are
    faint, so the video can take over from the image without a visible change.
  * Ambient on purpose. It is the first thing a patient sees, and it must not
    compete with the sign-in buttons for attention.

Requires Python 3, Pillow, numpy and ffmpeg (libx264) on PATH.
"""
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SIZE, FPS, DURATION = 720, 30, 6.0
ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "images" / "auth-hero-tooth.png"
OUT = ROOT / "assets" / "video" / "auth-hero.mp4"

# (x, y) in the 1024px source: the sparkles already baked into the artwork, plus
# the two glints on the orbit ring. Each gets its own phase so they never pulse together.
GLINTS = [
    (208, 288, 0.00, 20), (574, 168, 0.17, 14), (625, 208, 0.33, 17), (247, 323, 0.50, 11),
    (292, 626, 0.66, 12), (921, 523, 0.80, 13), (891, 572, 0.92, 18), (800, 247, 0.42, 16),
]


def glint_sprite(radius: int) -> Image.Image:
    """A soft four-point star, white, with a gaussian bloom."""
    s = radius * 6
    img = Image.new("L", (s, s), 0)
    d = ImageDraw.Draw(img)
    c = s // 2
    long_, short = radius * 2.6, radius * 0.22
    d.polygon([(c, c - long_), (c + short, c - short), (c + long_, c), (c + short, c + short),
               (c, c + long_), (c - short, c + short), (c - long_, c), (c - short, c - short)], fill=255)
    bloom = img.filter(ImageFilter.GaussianBlur(radius * 0.9))
    return Image.fromarray(np.clip(np.asarray(img, dtype=float) * 0.9 + np.asarray(bloom, dtype=float) * 0.8, 0, 255).astype("uint8"))


SPRITES = {r: glint_sprite(r) for r in {g[3] for g in GLINTS}}
BASE = Image.open(SRC).convert("RGB")
W0 = BASE.width


def frame(t: float) -> Image.Image:
    phase = 2 * math.pi * t / DURATION  # period == DURATION -> seamless
    # 0 at t=0, peaks mid-loop: frame 0 is exactly the still image.
    breathe = (1 - math.cos(phase)) / 2
    scale = 1.0 + 0.035 * breathe
    drift_y = -10 * breathe  # a slow rise as it breathes in

    size = round(W0 * scale)
    img = BASE.resize((size, size), Image.LANCZOS)
    left = (size - W0) // 2
    top = (size - W0) // 2 - round(drift_y)
    canvas = Image.new("RGB", (W0, W0), (0, 0, 0))
    canvas.paste(img, (-left, -max(0, top)) if top >= 0 else (-left, -top))
    base = np.asarray(canvas, dtype=float)

    # glints, mapped through the same scale/drift so they stay on their sparkles
    glow = np.zeros((W0, W0), dtype=float)
    for x, y, off, r in GLINTS:
        # sin^6 of a half-period: mostly off, with a short bright flare
        a = max(0.0, math.sin(2 * math.pi * (t / DURATION * 2 + off))) ** 6
        if a < 0.01:
            continue
        gx = (x - W0 / 2) * scale + W0 / 2
        gy = (y - W0 / 2) * scale + W0 / 2 + drift_y
        sprite = np.asarray(SPRITES[r], dtype=float) / 255.0 * a
        h = sprite.shape[0]
        x0, y0 = round(gx - h / 2), round(gy - h / 2)
        xs, ys = max(0, x0), max(0, y0)
        xe, ye = min(W0, x0 + h), min(W0, y0 + h)
        if xe > xs and ye > ys:
            glow[ys:ye, xs:xe] = np.maximum(glow[ys:ye, xs:xe], sprite[ys - y0:ye - y0, xs - x0:xe - x0])

    out = base + (255 - base) * glow[..., None] * 0.9  # screen-style lift toward white
    return Image.fromarray(np.clip(out, 0, 255).astype("uint8")).resize((SIZE, SIZE), Image.LANCZOS)


def main():
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg not found on PATH")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    total = round(DURATION * FPS)
    with tempfile.TemporaryDirectory() as tmp:
        for i in range(total):
            frame(i / FPS).save(Path(tmp) / f"f{i:04d}.png")
        proc = subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", str(Path(tmp) / "f%04d.png"),
             "-an", "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "24",
             "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(OUT)],
            capture_output=True, text=True)
        if proc.returncode:
            sys.exit(proc.stderr[-1500:])
    print(f"{OUT.name}: {OUT.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
