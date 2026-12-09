"""Near and distant arrivals, using the painted cast and walk cycles from Exodus 12."""

from dataclasses import dataclass
from functools import lru_cache
from math import sin
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFilter

DEPARTURE = Path(__file__).resolve().parents[3] / "exodus-12" / "departure"
sys.path.insert(0, str(DEPARTURE / "04"))
from walk import POSES, SIZES, thumbnail


@dataclass(frozen=True)
class Arrival:
    actor: int
    x: int
    lane: int
    far: bool
    phase: float


# Each household has its own spacing. The last entries begin outside the shot.
NEAR = [(0, 329, 0), (1, 359, 7), (8, 416, 11), (9, 467, -4),
        (2, 565, 2), (10, 597, 12), (3, 699, 1), (8, 777, 12),
        (12, 806, -4), (13, 838, 4), (9, 890, 0), (7, 966, 1)]
FAR = [(5, 373, 0), (13, 384, 4), (8, 409, 3), (12, 448, 0),
       (7, 462, 2), (9, 484, 1), (1, 521, 2), (4, 533, 1),
       (2, 590, 3), (9, 617, 0), (3, 658, 0), (8, 673, 3),
       (6, 722, 1), (10, 738, 3), (12, 767, 0), (1, 779, 2),
       (9, 807, 1), (8, 824, 3)]
CAST = [Arrival(actor, x, lane, far, (i * .38197) % 1)
        for far, entries in [(True, FAR), (False, NEAR)]
        for i, (actor, x, lane) in enumerate(entries)]


@lru_cache(maxsize=512)
def shadow_for(height, width):
    shadow = Image.new("L", (width + height, max(5, height // 5 + 5)))
    ImageDraw.Draw(shadow).ellipse((2, 2, width + height - 4, shadow.height - 3), fill=77)
    return shadow.filter(ImageFilter.GaussianBlur(max(1, height * .024)))


def draw_arrivals(frame, t, scale):
    layers = []
    for person in CAST:
        speed = (9 if person.far else 27) * (1 + .04 * sin(person.phase * 6))
        x = person.x - speed * t
        # The road comes in from the right behind the camp and dips toward the
        # far edge of the clearing. Leftward mirroring keeps feet facing travel.
        if person.far:
            y = 210 + .029 * (768 - x) + person.lane
            adult_height = 14 + .022 * (768 - x)
        else:
            y = 304 - .039 * (768 - x) + person.lane
            adult_height = 71 - .024 * (768 - x) + person.lane * .20
        h = max(3, adult_height * SIZES[person.actor])
        if x < -h or x > 768 + h:
            continue
        phase = int(POSES * (t * (.90 + person.phase * .16) + person.phase)) % POSES
        sprite, foot = thumbnail(person.actor, phase, round(h * scale), True,
                                 25 if person.far else 11, -1)
        px, py = round(x * scale), round(y * scale)
        shade = shadow_for(round(h * .64 * scale), round(h * .20 * scale))
        layers.append((y, sprite, (px - sprite.width // 2, py - foot), shade,
                       (px - round(h * .15 * scale), py - shade.height // 3)))

    for _, _, _, shade, (x, y) in layers:
        frame.paste((88, 66, 71), (x, y, x + shade.width, y + shade.height), shade)
    for _, sprite, xy, _, _ in sorted(layers, key=lambda layer: layer[0]):
        frame.paste(sprite, xy, sprite)
