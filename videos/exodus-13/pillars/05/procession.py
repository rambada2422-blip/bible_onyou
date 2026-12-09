"""EX09-05 blocking, in pixels of the final wide view and seconds from the 24-second cut."""
from dataclasses import dataclass
from importlib import import_module
from pathlib import Path
import random
import sys

# Reuse the painted cast, articulated sandals/hooves and perspective trails of EX08.
DEPARTURE = Path(__file__).resolve().parents[3] / 'exodus-12' / 'departure'
sys.path.extend(str(p) for p in (DEPARTURE, DEPARTURE/'03', DEPARTURE/'04'))
family_paint = import_module('03.render')
wide_paint = import_module('04.render')
from walk import SIZES

FPS, FRAMES = 24, 144
W, H = 768, 512


def framing(t):
    """The opening follows the family, then eases into a locked wide composition."""
    u = min(1., max(0., (t - .20) / 3.55))
    remaining = 1 - u*u*(3 - 2*u)
    width = W - 293*remaining
    x, y = 103*remaining, 106*remaining
    return x, y, x+width, y+width*H/W


@dataclass(frozen=True)
class Relative:
    kind: str
    origin: tuple
    end: tuple
    height: float
    final_height: float
    period: float
    phase: float
    tint: float = 0.

    def progress(self, t):
        # Projection of constant walking speed into depth. Also defined just
        # before and after the cut so plants spanning its edges stay grounded.
        return 1.42*t/(6 + .42*t)

    def ground(self, t):
        u = self.progress(t)
        return tuple(a + (b-a)*u for a, b in zip(self.origin, self.end))

    def size(self, t):
        return self.height + (self.final_height-self.height)*self.progress(t)


FAMILY = (
    Relative('adult', (177, 397), (405, 338), 131, 78, 1.18, .16),
    Relative('mother', (129, 375), (336, 337), 113, 74, 1.23, .62),
    Relative('child', (235, 395), (439, 342), 76, 48, .89, .30),
)
LIVESTOCK = (
    Relative('ox', (307, 342), (472, 312), 60, 37, 1.29, .23),
    Relative('sheep', (261, 348), (425, 320), 33, 22, .97, .71),
    Relative('sheep', (218, 346), (390, 321), 29, 20, 1.06, .34),
)

# Each knot is a ground contact (x, y) and the apparent height of an adult.
# The wide sand fan, inside bend, and side file join below the distant fire.
SWITCHBACK = [
    (534, 302, 29), (589, 296, 25), (624, 286, 21), (631, 280, 19),
    (609, 271, 17), (563, 263, 16), (501, 258, 14.5), (420, 254, 13),
    (396, 252, 12), (437, 249, 11), (511, 246, 10), (570, 240, 8.5),
    (604, 233, 7), (588, 228, 5.8), (546, 222, 4.5),
    (535, 218.8, 3.3), (549, 215, 1.2),
]
FAN = [(-400, 581, 172), (-180, 490, 144), (-18, 420, 121), (120, 386, 102),
       (232, 358, 81), (344, 334, 62), (444, 315, 42)] + SWITCHBACK
HOOK = [(536, 541, 126), (317, 476, 103), (162, 442, 86), (76, 414, 74),
        (54, 387, 66), (75, 367, 59), (136, 346, 53), (241, 327, 46),
        (364, 317, 39), (457, 311, 33)] + SWITCHBACK[:3]
INNER = [(-58, 301, 36), (134, 295, 35), (266, 297, 33), (391, 299, 29),
         (490, 297, 26), (566, 291, 24), (624, 286, 21)]
FAR = [(277, 227, 5), (218, 230, 6), (161, 236, 8), (143, 242, 9.4),
       (180, 247, 10.5), (258, 250, 11), (335, 252, 12), (396, 252, 12)]
TRAILS = [wide_paint.Trail(knots, width) for knots, width in
          ((FAN, 1.32), (HOOK, 1.02), (INNER, .93), (FAR, .70))]


@dataclass(frozen=True)
class Traveler:
    trail: int
    lane: float
    start: float
    speed: float
    actor: int
    size: float
    cycle: float
    phase: float
    tone: int

    def place(self, t):
        path = TRAILS[self.trail]
        distance = self.start + t*self.speed
        if distance < 0 or distance >= path.end:
            return None
        x, y, height, heading = path.sample(distance, self.lane)
        return x, y, height*self.size*SIZES[self.actor], heading < 0


def cast():
    rng = random.Random(132122)
    people = (3, 4, 5, 6, 7, 11, 12, 13, 1, 2)
    crowd = []
    for index, lanes in enumerate(((-.85, -.16, .64), (-.74, .43), (-.46, .58), (-.42, .60))):
        path = TRAILS[index]
        for file, lane in enumerate(lanes):
            # Feeder trails stop where they join the more densely populated main
            # road. Keep each cast member here until they are safely past the cut.
            end = path.end
            if index in (1, 2, 3):
                end -= 4.2
            s = rng.uniform(0, 1.5)
            while s < end:
                x, y, h, _ = path.sample(s, lane)
                # Reserve space around the featured family and their livestock.
                opening = index == 0 and -120 < x < 354 and y > 310
                # The outer hook is seen edge-on in the foreground. Leave a
                # break between households where it passes behind the family.
                outer_bend = index == 1 and s < path.knots[6]
                if not opening and not (outer_bend and file == 1):
                    actor = rng.choice(people)
                    if file == 0 and rng.random() < .17:
                        actor = rng.choice((8, 8, 9, 10))
                    crowd.append(Traveler(index, lane+rng.uniform(-.12, .12), s,
                                          rng.uniform(.48, .61), actor, rng.uniform(.88, 1.03),
                                          rng.uniform(.71, .98), rng.random(), rng.choice((-8, 0, 8))))
                spacing = rng.uniform(.82, 1.58)
                if outer_bend:
                    spacing *= 2.3
                if rng.random() < .16:
                    spacing += rng.uniform(.42, 1.1)
                s += spacing
    return crowd


CROWD = cast()
