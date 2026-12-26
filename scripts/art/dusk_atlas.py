"""Dusk Atlas: Python-coded stills for the Mixmedia Studio.

Renders a few surrealist pieces in the Dusk Atlas palette (the same colours
as components/studio/dusk.ts) and writes them to public/studio/ as PNGs,
where the studio gallery picks them up.

    pip install -r scripts/art/requirements.txt
    python3 scripts/art/dusk_atlas.py            # all pieces, fixed seeds
    python3 scripts/art/dusk_atlas.py --seed 7   # re-dream with a new seed

Every piece is pure numpy maths: no brushes, no source images.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "public" / "studio"

DUSK = {
    "ink": "#120b19",
    "night": "#1b1028",
    "violet": "#3d2a5c",
    "rose": "#d96c75",
    "clay": "#b5654f",
    "apricot": "#f2a65a",
    "sand": "#e9d8b4",
    "sky": "#7fb7be",
    "moon": "#fff4dc",
}


def rgb(name: str) -> np.ndarray:
    h = DUSK[name].lstrip("#")
    return np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], dtype=np.float32) / 255.0


def ramp(t: np.ndarray, names: list[str]) -> np.ndarray:
    """Map t in [0, 1] onto a smooth gradient through the named colours."""
    t = np.clip(t, 0.0, 1.0)
    cols = np.stack([rgb(n) for n in names])
    pos = t * (len(names) - 1)
    i = np.minimum(pos.astype(int), len(names) - 2)
    f = (pos - i)[..., None]
    return cols[i] * (1 - f) + cols[i + 1] * f


def value_noise(h: int, w: int, scale: float, rng: np.random.Generator) -> np.ndarray:
    """Smooth value noise: a random lattice, bicubically eased."""
    gh, gw = int(h / scale) + 3, int(w / scale) + 3
    grid = rng.random((gh, gw)).astype(np.float32)
    y = np.arange(h, dtype=np.float32)[:, None] / scale
    x = np.arange(w, dtype=np.float32)[None, :] / scale
    y0, x0 = y.astype(int), x.astype(int)
    fy, fx = y - y0, x - x0
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    a = grid[y0, x0]
    b = grid[y0, x0 + 1]
    c = grid[y0 + 1, x0]
    d = grid[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(h: int, w: int, base: float, rng: np.random.Generator, octaves: int = 5) -> np.ndarray:
    out = np.zeros((h, w), np.float32)
    amp, total = 1.0, 0.0
    for o in range(octaves):
        out += amp * value_noise(h, w, base / (2**o), rng)
        total += amp
        amp *= 0.5
    return out / total


def grain(img: np.ndarray, rng: np.random.Generator, amount: float = 0.035) -> np.ndarray:
    n = rng.normal(0, amount, img.shape[:2]).astype(np.float32)[..., None]
    return np.clip(img + n, 0, 1)


TILE_MAX = 1600  # long edge of the light gallery copy


def save(img: np.ndarray, name: str) -> None:
    """Write the full print (opened when a visitor steps inside) and a light
    "-tile" copy the gallery grid loads first."""
    OUT.mkdir(parents=True, exist_ok=True)
    im = Image.fromarray((img * 255).astype(np.uint8))
    im.save(OUT / name, quality=84, optimize=True, progressive=True)
    scale = min(1.0, TILE_MAX / max(im.size)) if im.width > im.height else min(1.0, 900 / im.height)
    tile = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    tile_name = name.replace(".jpg", "-tile.jpg")
    tile.save(OUT / tile_name, quality=76, optimize=True, progressive=True)
    print("wrote", OUT / name, "and", OUT / tile_name)


# ───────── 1. Dream topography ─────────
def dream_topography(seed: int, w: int = 1200, h: int = 1500) -> None:
    """A contour map of a landscape that only exists while you sleep."""
    rng = np.random.default_rng(seed)
    warp_x = fbm(h, w, 420, rng) * 260
    warp_y = fbm(h, w, 420, rng) * 260
    field = fbm(h, w, 340, rng)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # domain warp: resample the field through itself
    sx = np.clip((xx + warp_x - 130).astype(int), 0, w - 1)
    sy = np.clip((yy + warp_y - 130).astype(int), 0, h - 1)
    height = field[sy, sx]
    height = (height - height.min()) / (np.ptp(height) + 1e-6)

    bands = 14
    q = np.floor(height * bands) / bands
    img = ramp(q, ["night", "violet", "rose", "clay", "apricot", "sand", "moon"])

    # thin moon-coloured contour lines at every band edge
    frac = (height * bands) % 1.0
    line = (frac < 0.06) | (frac > 0.94)
    img[line] = img[line] * 0.35 + rgb("moon") * 0.65

    # a sun that has fallen into the map: a disc with its own concentric contours
    cx, cy, r = w * 0.62, h * 0.3, w * 0.17
    d = np.hypot(xx - cx, yy - cy)
    disc = d < r
    rings = ((d / r * 9) % 1.0) < 0.5
    img[disc & rings] = rgb("apricot")
    img[disc & ~rings] = rgb("moon")
    halo = np.clip(1 - (d - r) / (r * 0.6), 0, 1)[..., None] * (~disc)[..., None]
    img = img * (1 - halo * 0.35) + rgb("ink") * halo * 0.35

    save(grain(img, rng), "dream-topography.jpg")


# ───────── 2. Clifford attractor print ─────────
def attractor_print(seed: int, w: int = 1200, h: int = 1500) -> None:
    """Twenty million steps of a chaotic map, exposed like a long photograph."""
    rng = np.random.default_rng(seed)
    a, b = rng.uniform(-2.0, -1.2), rng.uniform(1.4, 2.0)
    c, d = rng.uniform(-1.2, 1.2), rng.uniform(-1.2, 1.2)
    n_walkers, steps = 20000, 1000
    x = rng.uniform(-1, 1, n_walkers).astype(np.float64)
    y = rng.uniform(-1, 1, n_walkers).astype(np.float64)
    hist = np.zeros((h, w), np.float64)
    for i in range(steps):
        x, y = np.sin(a * y) + c * np.cos(a * x), np.sin(b * x) + d * np.cos(b * y)
        if i < 20:
            continue
        px = ((x + 2.6) / 5.2 * w).astype(int)
        py = ((y + 2.6) / 5.2 * h * (w / h) + h * (1 - w / h) / 2).astype(int)
        ok = (px >= 0) & (px < w) & (py >= 0) & (py < h)
        np.add.at(hist, (py[ok], px[ok]), 1)
    v = np.log1p(hist)
    v = v / (v.max() + 1e-9)
    v = v**0.75
    bg = ramp(np.linspace(0, 1, h)[:, None].repeat(w, 1) * 0.5, ["ink", "night", "violet"])
    fg = ramp(v, ["night", "violet", "rose", "apricot", "moon"])
    m = np.clip(v * 2.2, 0, 1)[..., None]
    save(grain(bg * (1 - m) + fg * m, rng, 0.025), "attractor-print.jpg")


# ───────── 3. Halftone horizon ─────────
def halftone_horizon(seed: int, w: int = 2100, h: int = 900) -> None:
    """A dusk seascape printed as a field of dots, like a dream newspaper."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    hz = h * 0.58
    sun_x, sun_r = w * (0.35 + rng.random() * 0.3), h * 0.26

    # 1) the hidden scene, as brightness + hue position
    sky = 1 - yy / hz
    sun = np.clip(1 - np.hypot(xx - sun_x, yy - hz) / sun_r, 0, 1) ** 0.6
    scene = np.where(yy < hz, 0.25 + 0.35 * (1 - sky) + sun * 0.9, 0.0)
    sea_t = (yy - hz) / (h - hz)
    ripple = fbm(h, w, 60, rng) * 0.6 + np.sin(yy * 0.35) * 0.2
    refl = np.clip(1 - np.abs(xx - sun_x) / (sun_r * (1 + sea_t * 2.5)), 0, 1) * (1 - sea_t) * ripple
    scene = np.where(yy >= hz, 0.12 + refl * 1.4, scene)
    scene = np.clip(scene, 0, 1)

    # 2) print it as dots on a rotated grid
    cell = 14.0
    ang = np.deg2rad(18)
    u = xx * np.cos(ang) + yy * np.sin(ang)
    v = -xx * np.sin(ang) + yy * np.cos(ang)
    cu = (np.floor(u / cell) + 0.5) * cell
    cv = (np.floor(v / cell) + 0.5) * cell
    du, dv = u - cu, v - cv
    dist = np.hypot(du, dv) / (cell / 2)
    dot = dist < np.sqrt(scene) * 1.15

    paper = ramp(np.clip(yy / h, 0, 1), ["night", "violet", "night"])
    ink_sky = ramp(np.clip(yy / hz, 0, 1), ["violet", "rose", "apricot"])
    ink_sea = ramp(np.clip(sea_t, 0, 1), ["apricot", "rose", "violet"])
    ink = np.where((yy < hz)[..., None], ink_sky, ink_sea)
    ink = np.where(((sun > 0.55) & (yy < hz))[..., None], rgb("moon"), ink)
    img = np.where(dot[..., None], ink, paper)
    img[np.abs(yy - hz) < 1.2] = rgb("moon")
    save(grain(img, rng, 0.02), "halftone-horizon.jpg")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--seed", type=int, default=11)
    args = p.parse_args()
    dream_topography(args.seed)
    attractor_print(args.seed + 1)
    halftone_horizon(args.seed + 2)


if __name__ == "__main__":
    main()
