#!/usr/bin/env python3
"""
Renders the landing-page hero loop from the real app screenshots.

    python3 apps/web/scripts/render-hero-video.py

Writes, into apps/web/public/video/:
    hero.mp4          H.264, the broad-compatibility source (Safari/iOS first)
    hero.webm         VP9, smaller where the browser prefers it
    hero-poster.jpg   what reduced-motion visitors see, and what shows while the
                      video loads

Why a script and not a one-off export: the screenshots in src/assets change
whenever the app's UI does, and a hero video that shows last quarter's screens
is worse than none. Re-run this and commit the three files.

Requires: Python 3, Pillow, ffmpeg (with libx264 and libvpx-vp9) on PATH.
Fonts: Inter, which the site's --font-sans stack already prefers.

The loop is seamless: the first and last frames are both a bare background, and
the background drift has a period of exactly DURATION.

CLAIMS: every caption below describes something the built product does. Like the
landing page itself, this must not promise reminders (Phase 11) or anything
payment-related. Add a claim here only after adding the feature.
"""

from __future__ import annotations

import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

W, H, FPS, DURATION = 1280, 720, 30, 12.0

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "src" / "assets"
OUT = ROOT / "public" / "video"

# Tokens from src/app/globals.css — do not re-sample colours.
NAVY = (0x17, 0x32, 0x4A)
MUTED = (0x72, 0x88, 0x9A)
AQUA = (0x24, 0xD4, 0xDF)
AQUA_INK = (0x12, 0xA2, 0xBC)
POWDER = (0xEA, 0xF6, 0xFF)
PAGE = (0xF7, 0xFB, 0xFF)
HAIRLINE = (0xE6, 0xF2, 0xFB)

FONT_DIR = Path("/usr/share/fonts/opentype/inter")


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    path = FONT_DIR / f"{name}.otf"
    if not path.exists():
        sys.exit(f"Missing font {path}. Install Inter (fonts-inter) or edit FONT_DIR.")
    return ImageFont.truetype(str(path), size)


F_HEAD = font("InterDisplay-Bold", 54)
F_SUB = font("Inter-Regular", 22)
F_KICK = font("Inter-SemiBold", 15)
F_CHIP = font("Inter-SemiBold", 19)

# --------------------------------------------------------------------------- #
# easing / timing
# --------------------------------------------------------------------------- #


def clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, x))


def ease_out(x: float) -> float:
    return 1 - (1 - clamp(x)) ** 3


def ease_in_out(x: float) -> float:
    x = clamp(x)
    return 4 * x**3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


# (start, end) in seconds. A short blank tail keeps the loop seam invisible.
SCENES = {"signin": (0.0, 3.6), "book": (3.6, 7.4), "connect": (7.4, 11.4)}
ENTER, EXIT = 0.75, 0.45


def visibility(t: float, start: float, end: float) -> tuple[float, float]:
    """(entrance progress, exit progress) for a scene — both 1.0 when settled."""
    return ease_out((t - start) / ENTER), ease_in_out((end - t) / EXIT)


# --------------------------------------------------------------------------- #
# assets
# --------------------------------------------------------------------------- #


def load(name: str) -> Image.Image:
    return Image.open(ASSETS / name).convert("RGBA")


SHOT_SIGNIN = load("app-signin.png")  # 349 x 719
SHOT_THREE = load("app-three-screens.png")  # 929 x 707
SHOT_HOME = load("app-signin-home.png")  # 801 x 709


def fit_height(img: Image.Image, h: int) -> Image.Image:
    return img.resize((round(img.width * h / img.height), h), Image.LANCZOS)


def fit_width(img: Image.Image, w: int) -> Image.Image:
    return img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)


# Pre-fit at final size once; per-frame scaling then only nudges them.
SIGNIN = fit_height(SHOT_SIGNIN, 612)
THREE = fit_width(SHOT_THREE, 640)
HOME = fit_width(SHOT_HOME, 590)

# --------------------------------------------------------------------------- #
# background
# --------------------------------------------------------------------------- #


def make_background() -> Image.Image:
    grad = Image.linear_gradient("L").resize((W, H)).rotate(0)
    base = ImageOps.colorize(grad, black=(0xFB, 0xFD, 0xFF), white=(0xE6, 0xF3, 0xFE))
    return base.convert("RGBA")


def make_blob(diameter: int, colour: tuple[int, int, int], strength: int) -> Image.Image:
    blob = Image.new("RGBA", (diameter, diameter), colour + (0,))
    mask = Image.new("L", (diameter, diameter), 0)
    pad = diameter // 5
    ImageDraw.Draw(mask).ellipse((pad, pad, diameter - pad, diameter - pad), fill=strength)
    blob.putalpha(mask.filter(ImageFilter.GaussianBlur(diameter // 7)))
    return blob


BG = make_background()
BLOB_A = make_blob(820, AQUA, 70)
BLOB_B = make_blob(700, (0x8A, 0xF5, 0xFF), 90)
BLOB_C = make_blob(560, (0x74, 0xB9, 0xF2), 46)


def background(t: float) -> Image.Image:
    img = BG.copy()
    phase = 2 * math.pi * t / DURATION  # period == DURATION, so the loop is seamless

    def place(blob: Image.Image, cx: float, cy: float, ax: float, ay: float, k: float):
        x = cx + ax * math.sin(phase * k)
        y = cy + ay * math.cos(phase * k)
        img.alpha_composite(blob, (round(x - blob.width / 2), round(y - blob.height / 2)))

    place(BLOB_A, 1010, 230, 70, 46, 1)
    place(BLOB_B, 240, 640, 56, 40, 1)
    place(BLOB_C, 760, 700, 48, 30, 2)
    return img


# --------------------------------------------------------------------------- #
# drawing helpers
# --------------------------------------------------------------------------- #


def with_alpha(layer: Image.Image, k: float) -> Image.Image:
    k = clamp(k)
    if k >= 0.999:
        return layer
    out = layer.copy()
    out.putalpha(out.getchannel("A").point(lambda v: int(v * k)))
    return out


def paste(canvas: Image.Image, layer: Image.Image, x: float, y: float, k: float = 1.0):
    canvas.alpha_composite(with_alpha(layer, k), (round(x), round(y)))


def text_layer(width: int, height: int) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    return layer, ImageDraw.Draw(layer)


def draw_runs(draw: ImageDraw.ImageDraw, x: int, y: int, runs, fnt) -> None:
    """One line made of (text, colour) runs, so a phrase can carry an accent colour."""
    for text, colour in runs:
        draw.text((x, y), text, font=fnt, fill=colour)
        x += round(draw.textlength(text, font=fnt))


SS = 4  # PIL's shape primitives are not anti-aliased; draw big, then shrink.


def shapes(w: int, h: int, paint) -> Image.Image:
    """Run `paint(draw, k)` on a SS-times canvas (k = SS) and downsample it smooth."""
    big = Image.new("RGBA", (w * SS, h * SS), (0, 0, 0, 0))
    paint(ImageDraw.Draw(big), SS)
    return big.resize((w, h), Image.LANCZOS)


def kicker(label: str) -> Image.Image:
    pad_x, h = 18, 36
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    w = round(probe.textlength(label, font=F_KICK)) + pad_x * 2 + 20

    def paint(d, k):
        d.rounded_rectangle((0, 0, w * k - 1, h * k - 1), radius=h * k // 2,
                            fill=(255, 255, 255, 255), outline=HAIRLINE, width=k)
        d.ellipse(((pad_x) * k, (h // 2 - 4) * k, (pad_x + 8) * k, (h // 2 + 4) * k), fill=AQUA)

    layer = shapes(w, h, paint)
    ImageDraw.Draw(layer).text((pad_x + 20, h // 2), label, font=F_KICK, fill=AQUA_INK, anchor="lm")
    return layer


def chip(label: str, width: int = 360) -> Image.Image:
    """A feature chip with a tick, in the dashboard's pill-and-powder language."""
    h = 58
    cx, cy = 34, h // 2

    def paint(d, k):
        d.rounded_rectangle((0, 0, width * k - 1, h * k - 1), radius=h * k // 2,
                            fill=(255, 255, 255, 255), outline=HAIRLINE, width=2 * k)
        d.ellipse(((cx - 15) * k, (cy - 15) * k, (cx + 15) * k, (cy + 15) * k), fill=POWDER)
        d.line([((cx - 7) * k, (cy + 1) * k), ((cx - 2) * k, (cy + 6) * k), ((cx + 8) * k, (cy - 5) * k)],
               fill=AQUA_INK, width=3 * k, joint="curve")

    layer = shapes(width, h, paint)
    ImageDraw.Draw(layer).text((cx + 28, cy), label, font=F_CHIP, fill=NAVY, anchor="lm")
    return layer


TEXT_X = 84


def copy_block(
    canvas: Image.Image,
    t: float,
    start: float,
    end: float,
    label: str,
    head: list[list[tuple[str, tuple[int, int, int]]]],
    sub: str,
    extra: list[str] | None = None,
    top: int = 168,
):
    """Kicker, headline, sub-line (and optional chips), each rising in on a stagger."""
    enter, exit_ = visibility(t, start, end)

    def k(delay: float) -> float:
        # Per-element entrance, then the whole scene's exit multiplies on top.
        return ease_out((t - start - delay) / ENTER) * exit_

    def rise(delay: float) -> float:
        return (1 - ease_out((t - start - delay) / ENTER)) * 22 + (1 - exit_) * -10

    y = top
    paste(canvas, kicker(label), TEXT_X, y + rise(0), k(0))
    y += 66

    for i, line in enumerate(head):
        layer, d = text_layer(700, 72)
        draw_runs(d, 0, 0, line, F_HEAD)
        paste(canvas, layer, TEXT_X, y + rise(0.08 + i * 0.06), k(0.08 + i * 0.06))
        y += 66

    layer, d = text_layer(600, 80)
    # Wrap the sub-line by hand: PIL has no layout, and two fixed lines is the contract.
    for j, part in enumerate(sub.split("\n")):
        d.text((0, j * 32), part, font=F_SUB, fill=MUTED)
    y += 14
    paste(canvas, layer, TEXT_X, y + rise(0.3), k(0.3))
    y += 84

    for n, label_ in enumerate(extra or []):
        delay = 0.42 + n * 0.1
        paste(canvas, chip(label_), TEXT_X, y + rise(delay), k(delay))
        y += 70


def device(
    canvas: Image.Image,
    t: float,
    start: float,
    end: float,
    shot: Image.Image,
    cx: float,
    cy: float,
):
    """A device shot sliding in from the right, then floating, then easing out."""
    enter, exit_ = visibility(t, start, end)
    bob = 7 * math.sin(2 * math.pi * (t - start) / 3.6)
    scale = 0.94 + 0.06 * enter
    img = shot.resize((round(shot.width * scale), round(shot.height * scale)), Image.LANCZOS)
    x = cx - img.width / 2 + (1 - enter) * 70 - (1 - exit_) * 40
    y = cy - img.height / 2 + bob + (1 - enter) * 22
    paste(canvas, img, x, y, enter * exit_)


def progress(canvas: Image.Image, t: float):
    """Three small bars bottom-left; the active one fills as its scene plays."""
    # Faded in over the first beat and out over the last, so the loop seam is a
    # bare background on both sides — the bars are the only thing that differs
    # between frame 0 (empty) and the final frame (full).
    k = min(ease_out(t / 0.6), ease_out((DURATION - t) / 0.5))
    if k <= 0:
        return

    x, y, w, h, gap = TEXT_X, 656, 54, 6, 10
    strip = Image.new("RGBA", (3 * w + 2 * gap, h), (0, 0, 0, 0))
    for i, name in enumerate(SCENES):
        start, end = SCENES[name]
        fill = clamp((t - start) / (end - start))

        def paint(d, kk, fill=fill):
            d.rounded_rectangle((0, 0, w * kk - 1, h * kk - 1), radius=3 * kk, fill=(0xD3, 0xE6, 0xF5, 255))
            if fill > 0:
                d.rounded_rectangle((0, 0, max(h, round(w * fill)) * kk - 1, h * kk - 1),
                                    radius=3 * kk, fill=AQUA_INK + (255,))

        strip.alpha_composite(shapes(w, h, paint), (i * (w + gap), 0))
    paste(canvas, strip, x, y, k)


# --------------------------------------------------------------------------- #
# frame
# --------------------------------------------------------------------------- #

NAVY_ = NAVY
ACCENT = AQUA_INK


def frame(t: float) -> Image.Image:
    canvas = background(t)

    s, e = SCENES["signin"]
    if s <= t < e + 0.1:
        copy_block(
            canvas, t, s, e, "SIGN IN",
            [[("Sign in with", NAVY_)], [("Apple or Google.", ACCENT)]],
            "No password to invent,\nand none for us to lose.",
        )
        device(canvas, t, s, e, SIGNIN, 930, 372)

    s, e = SCENES["book"]
    if s <= t < e + 0.1:
        copy_block(
            canvas, t, s, e, "BOOK",
            [[("Pick a time that", NAVY_)], [("actually exists.", ACCENT)]],
            "Live openings from the practice\ncalendar. Confirm, and it is booked.",
        )
        device(canvas, t, s, e, THREE, 905, 384)

    s, e = SCENES["connect"]
    if s <= t < e + 0.1:
        copy_block(
            canvas, t, s, e, "STAY CONNECTED",
            [[("Video visits, chat", NAVY_)], [("and aftercare.", ACCENT)]],
            "One app for the questions that\nnever needed a drive across town.",
            extra=["Video consultations", "Secure messaging", "Post-op instructions"],
            # Three chips make this the tall scene: start higher so the last
            # one clears the progress bars instead of sitting on them.
            top=96,
        )
        device(canvas, t, s, e, HOME, 925, 372)

    progress(canvas, t)
    return canvas.convert("RGB")


# --------------------------------------------------------------------------- #
# encode
# --------------------------------------------------------------------------- #


def run(cmd: list[str]):
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        sys.exit(f"ffmpeg failed:\n{' '.join(cmd)}\n{proc.stderr[-1500:]}")


def main():
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg not found on PATH")
    OUT.mkdir(parents=True, exist_ok=True)

    total = round(DURATION * FPS)
    with tempfile.TemporaryDirectory() as tmp:
        tmpdir = Path(tmp)
        for i in range(total):
            frame(i / FPS).save(tmpdir / f"f{i:04d}.png")
            if i % 60 == 0:
                print(f"  frame {i}/{total}", flush=True)

        src = ["-framerate", str(FPS), "-i", str(tmpdir / "f%04d.png")]
        print("encoding mp4…")
        run(
            ["ffmpeg", "-y", "-loglevel", "error", *src, "-an",
             "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "26",
             "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(OUT / "hero.mp4")]
        )
        print("encoding webm…")
        run(
            ["ffmpeg", "-y", "-loglevel", "error", *src, "-an",
             "-c:v", "libvpx-vp9", "-crf", "36", "-b:v", "0", "-row-mt", "1",
             "-pix_fmt", "yuv420p", str(OUT / "hero.webm")]
        )

    # The poster is what a reduced-motion visitor sees for good, so it is the
    # richest frame (three screens, copy settled), not the first one.
    frame(5.6).save(OUT / "hero-poster.jpg", quality=84, optimize=True, progressive=True)

    for f in ("hero.mp4", "hero.webm", "hero-poster.jpg"):
        print(f"{f:18s} {(OUT / f).stat().st_size / 1024:8.0f} KB")


if __name__ == "__main__":
    main()
