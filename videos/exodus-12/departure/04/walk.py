"""Build repeatable walking poses from the two transparent, painted cast sheets."""

from functools import cache, lru_cache
from math import cos, pi, sin
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

ART = Path(__file__).resolve().parent / "art"
POSES = 36
HEIGHT = 224
PAD = 46

# Original pixel bounds, followed by the split between feet and the left/right
# hem heights in fractions of the cropped figure. The staff has its own mask.
CAST = [
    ((63, 7, 290, 491), 0.60, 0.71, 0.68),  # ochre bundle
    ((488, 94, 653, 480), 0.58, 0.64, 0.63),  # red tunic, child
    ((821, 16, 1066, 489), 0.57, 0.81, 0.77),  # blue veil
    ((1220, 6, 1468, 488), 0.54, 0.73, 0.70),  # staff
    ((74, 521, 282, 1009), 0.53, 0.70, 0.70),
    ((429, 527, 671, 1011), 0.57, 0.79, 0.74),
    ((845, 520, 1059, 1012), 0.55, 0.68, 0.68),
    ((1210, 527, 1443, 1010), 0.55, 0.80, 0.74),
    ((79, 23, 447, 473), 0.54, 0.61, 0.59),  # sheep
    ((563, 17, 1010, 467), 0.45, 0.57, 0.55),  # cow
    ((1141, 113, 1426, 436), 0.44, 0.58, 0.55),  # lamb
    ((120, 471, 377, 1018), 0.54, 0.74, 0.73),
    ((650, 477, 879, 1020), 0.53, 0.84, 0.82),
    ((1199, 533, 1375, 999), 0.53, 0.65, 0.64),
]
ANIMALS = {8, 9, 10}
SIZES = (
    1.03,
    0.58,
    0.96,
    1.01,
    1.00,
    0.94,
    1.03,
    0.99,
    0.55,
    0.92,
    0.34,
    1.02,
    1.1,
    0.65,
)


@lru_cache
def sheet(flock):
    return Image.open(
        ART / ("flock-and-travelers.png" if flock else "travelers.png")
    ).convert("RGBA")


@lru_cache
def layers(actor):
    box, split, left_root, right_root = CAST[actor]
    base = sheet(actor >= 8).crop(box)
    width = round(HEIGHT * base.width / base.height)
    base = base.resize((width, HEIGHT), Image.Resampling.LANCZOS)
    rgba = np.array(base)
    yy, xx = np.mgrid[:HEIGHT, :width]
    staff = (actor == 3) & (xx / width > 1.02 - 0.26 * yy / HEIGHT)
    left = (xx < width * split) & (yy >= HEIGHT * left_root) & ~staff
    right = (xx >= width * split) & (yy >= HEIGHT * right_root) & ~staff
    result = []
    for mask in (right, left, ~(left | right)):
        part = rgba.copy()
        part[:, :, 3] *= mask
        # Interpolate premultiplied colour at a transparent edge.
        result.append(Image.fromarray(part).convert("RGBa"))
    return result


def displaced_rows(layer, x_shift, y_shift, root=0):
    """Inverse-map each scan band, keeping the cloth-to-leg joint continuous."""
    width, height = layer.size
    src = np.arange(height + 1)
    dest = src + y_shift + PAD
    mesh = []
    for top in range(max(0, int(root) + PAD - 5), height + PAD + 12, 3):
        bottom = top + 3
        y0, y1 = np.interp([top, bottom], dest, src, left=-1, right=height)
        x0, x1 = -PAD - np.interp([y0, y1], src, x_shift)
        end = width + 2 * PAD
        mesh.append(
            ((0, top, end, bottom), (x0, y0, x1, y1, end + x1, y1, end + x0, y0))
        )
    return layer.transform(
        (width + 2 * PAD, height + 2 * PAD),
        Image.Transform.MESH,
        mesh,
        Image.Resampling.BILINEAR,
    ).convert("RGBA")


@cache
def pose(actor, phase):
    theta = 2 * pi * phase / POSES
    right, left, upper = layers(actor)
    _, _, left_root, right_root = CAST[actor]
    y = np.arange(HEIGHT + 1) / HEIGHT
    # The loose hem and shoulders counterbalance the two alternating steps.
    sway = HEIGHT * (
        0.009 * np.cos(pi * y) * sin(theta) + 0.010 * np.sin(pi * y) ** 2 * cos(theta)
    )
    rise = HEIGHT * 0.008 * (1 - cos(2 * theta))
    canvas = Image.new("RGBA", (right.width + 2 * PAD, HEIGHT + 2 * PAD))
    for leg, root, side, end in (
        (right, right_root, 1, 0.87),
        (left, left_root, -1, 0.99),
    ):
        u = np.clip((y - root) / (end - root), 0, 1)
        # A half cycle exchanges the leading and trailing feet. Lift the foot
        # on its return stroke while the other sandal stays on the ground.
        reach = 0.102 if actor in ANIMALS else 0.119
        advance = side * reach * (cos(theta) - 1)
        swing = max(0, -side * sin(theta))
        knee = 0.022 * np.sin(pi * u) * swing
        dx = sway * (1 - u) + HEIGHT * (advance * u + knee)
        dy = -rise * (1 - u) + HEIGHT * (-0.36 * advance - 0.050 * swing) * u
        canvas.alpha_composite(displaced_rows(leg, dx, dy, root * HEIGHT))
    canvas.alpha_composite(displaced_rows(upper, sway, np.full_like(y, -rise)))
    return canvas


@lru_cache
def sole(actor, phase):
    alpha = pose(actor, phase).getchannel("A")
    return alpha.point(lambda a: 255 if a > 88 else 0).getbbox()[3] - 1


@lru_cache
def grading(haze, tone):
    table = []
    for air, shift in zip((204, 177, 152), (tone, tone // 2, -tone // 2)):
        table.extend(
            round(max(0, min(255, (i + shift) * (1 - haze / 100) + air * haze / 100)))
            for i in range(256)
        )
    return table + list(range(256))


@lru_cache(maxsize=4096)
def thumbnail(actor, phase, height, leftward, haze, tone):
    im = pose(actor, phase)
    scale = height / HEIGHT
    im = im.resize(
        (max(1, round(im.width * scale)), max(1, round(im.height * scale))),
        Image.Resampling.LANCZOS if height > 70 else Image.Resampling.BOX,
    )
    if leftward:
        im = ImageOps.mirror(im)
    if tone or haze:
        im = im.point(grading(haze, tone))
    return im, round(sole(actor, phase) * scale)
