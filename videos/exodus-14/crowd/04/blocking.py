"""Ground coordinates in the 768 × 512 painting. Time is local to the 6 s shot."""
from dataclasses import dataclass
from functools import lru_cache
from scipy.interpolate import PchipInterpolator

FPS, FRAMES = 24, 144
W, H = 768, 512
LOCK = (1.25, 4.75)


def ease(u):
    u = min(1., max(0., u))
    return u*u*(3-2*u)


def camera(t):
    """Two short, eased pans with a completely locked middle."""
    lead = ease(t / LOCK[0])
    follow = ease((t - LOCK[1]) / (6 - LOCK[1]))
    x = 5 + 13*lead + 10*follow
    y = 17 - 4*lead - 4*follow
    return x, y, x+735, y+490


# Time, x, y. Three tributaries enter from below camera, along the flats,
# and along the foot of the water wall. Zero is the shared inside bend.
OUTLET = [(0, 453, 314), (1, 504, 302), (2.6, 559, 264),
          (4.7, 609, 213), (7.8, 654, 174), (11.6, 681, 151),
          (17, 697, 140), (25, 707, 135), (40, 713, 133)]
APPROACH = [
    [(-12, -620, 670), (-7, -125, 540), (-5.2, 55, 493), (-3.6, 200, 457),
     (-2.25, 298, 387), (-1, 381, 332)],
    [(-12, -485, 395), (-6, -60, 362), (-4.15, 89, 353), (-2.6, 218, 354),
     (-1.2, 353, 343)],
    [(-12, -196, 296), (-6.5, 91, 264), (-4.1, 212, 250),
     (-2.45, 291, 256), (-1.15, 368, 286)],
]
ROUTES = [PchipInterpolator([k[0] for k in knots + OUTLET],
                            [k[1:] for k in knots + OUTLET])
          for knots in APPROACH]


@dataclass(frozen=True)
class Walker:
    kind: str
    route: int
    start: float
    lane: float       # depth offset as a fraction of apparent adult height
    stature: float
    period: float     # time between consecutive plants of the same foot
    phase: float
    tint: float = 0.
    marked: bool = False

    @lru_cache(maxsize=4096)
    def ground(self, t):
        x, y = ROUTES[self.route](self.start + t)
        return float(x), float(y + self.lane * (y-131)*.47)

    def size(self, t):
        return max(1.2, (self.ground(t)[1]-131)*.47) * self.stature


# Members trail the head along the exact same curve. Irregular gaps survive
# the bend, with an outside lane for the family and an inside lane for herders.
FAMILY = (
    Walker('adult', 0, -5.15, .06, 1., 1.10, .12, marked=True),
    Walker('child', 0, -5.89, .12, .62, .72, .67, marked=True),
    Walker('mother', 0, -6.68, -.06, .94, 1.19, .44),
    Walker('elder', 0, -7.86, .05, .98, 1.24, .76),
    Walker('sheep', 0, -8.81, .17, .41, .86, .26),
    Walker('traveler', 0, -9.75, -.04, 1., 1.03, .53),
    Walker('child', 0, -10.51, .17, .64, .78, .91, .12),
)
HERD = (
    Walker('ox', 1, -3.65, -.03, .82, .97, .35),
    Walker('traveler', 1, -4.94, -.07, .97, .91, .74),
    Walker('sheep', 1, -5.66, .11, .45, .67, .15),
    Walker('sheep', 1, -6.42, -.09, .39, .72, .57, -.10),
    Walker('mother', 1, -7.12, .10, .99, 1.04, .08, .14),
    Walker('ox', 1, -8.31, -.05, .74, .99, .81, -.16),
    Walker('elder', 1, -9.50, -.01, 1., 1.08, .52),
)
WALL = (
    Walker('elder', 2, -2.08, -.19, 1., .93, .06),
    Walker('mother', 2, -2.94, -.22, .92, .98, .55),
    Walker('child', 2, -3.53, -.08, .62, .76, .88),
    Walker('traveler', 2, -4.58, -.16, .96, 1.01, .30),
    Walker('sheep', 2, -5.34, -.02, .43, .79, .64),
    Walker('elder', 2, -6.28, -.13, .94, 1.07, .51, -.16),
    Walker('mother', 2, -7.67, -.08, .96, 1.10, .21),
    Walker('ox', 2, -8.64, -.06, .68, .86, .73),
)

# A few households already on the last turn lead the eye to the far bank.
DISTANT = tuple(
    Walker(kind, 2, at, lane, scale, period, phase, tint)
    for at, kind, lane, scale, period, phase, tint in [
        (4.1, 'traveler', .17, .92, 1.06, .58, -.08),
        (4.8, 'child', .27, .63, .81, .19, .10),
        (5.5, 'mother', -.12, .98, 1.16, .72, .04),
        (6.9, 'sheep', .22, .46, .86, .34, -.03),
        (7.5, 'elder', -.16, 1., 1.04, .63, .08),
        (8.8, 'mother', .12, .95, 1.03, .97, -.13),
        (9.8, 'ox', -.10, .79, 1.18, .60, -.11),
        (11.3, 'traveler', .22, 1., 1.02, .08, -.07),
        (12.1, 'mother', -.10, .96, 1.11, .32, .10),
        (13.7, 'sheep', .25, .47, .82, .46, 0),
        (14.8, 'elder', -.1, 1., .96, .18, .10),
        (16.4, 'traveler', .1, .98, 1.12, .69, .06),
    ]
)
