"""Fixed-camera blocking. Distances are in finished 768 × 512 frame pixels."""
import math
import random
from dataclasses import dataclass

VP = (690, 243)
STONE = (347, 466)
FPS = 24
FRAMES = 144


def ease(q):
    q = min(1., max(0., q))
    return q*q*(3-2*q)


@dataclass(frozen=True)
class Walker:
    name: str
    kind: str
    start: tuple
    end_x: float
    slope: float       # final lane radiates from VP
    height: float      # painted character height at frame zero
    period: float      # seconds between plants of the same foot
    phase: float
    recession: float = .09
    tint: float = 0

    def ground(self, t):
        x0, y0 = self.start
        progress = (1 + 6*self.recession)*t / (6*(1 + self.recession*t))
        x = x0 + (self.end_x-x0)*progress
        lane_start = VP[1] + self.slope*(VP[0]-x0)
        y = VP[1] + self.slope*(VP[0]-x) + (y0-lane_start)*(1-ease(t/4.7))
        return x, y

    def size(self, t):
        return self.height*(self.ground(t)[1]-VP[1])/(self.start[1]-VP[1])


CLOSE = [
    Walker('bowl', 'adult', (98, 444), 416, .47, 193, 1.24, .08),
    Walker('clothes', 'child', (321, 448), 539, .54, 120, .87, .34),
    Walker('cattle', 'ox', (220, 373), 563, .40, 131, 1.34, .19),
    Walker('ewe', 'sheep', (204, 474), 484, .55, 83, 1.01, .62),
    Walker('pitcher', 'mother', (410, 363), 621, .46, 124, 1.15, .72),
    Walker('yearling', 'sheep', (-63, 389), 351, .36, 59, .91, .36, .07, .13),
    Walker('second-ewe', 'sheep', (44, 374), 393, .33, 52, 1.04, .14, .07, -.12),
]


def distant_procession():
    # World-distance spacing projects to ever closer clusters in the distance.
    rng = random.Random(123703)
    walkers = []
    kinds = ['traveler', 'elder', 'mother', 'adult', 'child', 'sheep', 'ox']
    for lane, slope in enumerate((.175, .241, .312)):
        distance = (1.23, 1.58, 1.37)[lane]
        for i in range(20):
            x0 = VP[0] - 330/distance
            s = slope + rng.uniform(-.023, .023)
            y0 = VP[1] + (VP[0]-x0)*s
            k = rng.choices(kinds, weights=(5, 5, 3, 1, 2, 2, 1))[0]
            if i < 5:
                k = (('elder', 'sheep', 'mother', 'traveler', 'adult'),
                     ('child', 'elder', 'traveler', 'sheep', 'mother'),
                     ('traveler', 'mother', 'ox', 'child', 'elder'))[lane][i]
            factor = {'child': .60, 'sheep': .40, 'ox': .68}.get(k, .98)
            # Everyone in a lane continues past the joining family.
            end_x = VP[0]-330/(distance + .36 + rng.uniform(-.035, .035))
            walkers.append(Walker(f'road-{lane}-{i}', k, (x0, y0), end_x, s,
                                  (y0-VP[1])*factor*rng.uniform(.92, 1.04),
                                  rng.uniform(1.02, 1.46), rng.random(), .056/distance,
                                  rng.uniform(-.17, .21)))
            distance += rng.uniform(.17, .38)*(1 + distance*.13)
    return walkers


def footfall(walker, figure, leg, t):
    """Plant in terrain coordinates. Swing interpolates between two fixed plants."""
    duty = .61 if figure.animal else .60
    cycle = t/walker.period + walker.phase + leg.phase
    q = cycle % 1
    landing = t - q*walker.period

    def plant(at):
        mid = at + .5*duty*walker.period
        x, y = walker.ground(mid)
        scale = walker.size(mid)/figure.height
        return x + (leg.tread-figure.root[0])*scale, y - (2.7*scale if leg.far else 0)

    a = plant(landing)
    if q <= duty:
        return *a, 0., q
    b = plant(landing + walker.period)
    u = (q-duty)/(1-duty)
    s = ease(u)
    lift = math.sin(math.pi*u)**1.5
    height = walker.size(t)*(.058 if figure.animal else .042)
    return a[0]+(b[0]-a[0])*s, a[1]+(b[1]-a[1])*s-height*lift, lift, q
