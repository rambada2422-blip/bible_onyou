"""Fixed-camera blocking in 768 × 512 pixels. Frame zero is master frame 144."""
from bisect import bisect_right
from dataclasses import dataclass
import math

FPS, FRAMES = 24, 144
# Matched to the order of the four pieces in the EX08 painted rig.
FEET = ('far_hind', 'far_fore', 'near_hind', 'near_fore')
OFFSETS = (.28, .50, .78, 0.)


@dataclass(frozen=True)
class Walker:
    name: str
    kind: str
    x: float
    y: float
    dx: float
    dy: float
    height: float
    shrink: float
    period: float
    phase: float
    tint: float = 0.
    # Near fore strikes, including enough lead-in and tail for the edge poses.
    beats: tuple = ()

    def advance(self, t):
        return 1.20*t/(6+.20*t)

    def ground(self, t):
        u = self.advance(t)
        return self.x+self.dx*u, self.y+self.dy*u

    def size(self, t):
        return self.height*(1-self.shrink*self.advance(t))

    def strikes(self, leg):
        return [a + round((b-a)*OFFSETS[leg]) for a, b in zip(self.beats, self.beats[1:])]

    def cycle(self, leg, frame):
        beats = self.strikes(leg)
        i = bisect_right(beats, frame)-1
        return beats[i], beats[i+1]


OX = Walker('ox', 'ox', 327, 402, 192, -42, 182, .16, 1.65, 0.,
            beats=(-70, -31, 9, 49, 88, 128, 168, 208))
EWE = Walker('ewe', 'sheep', 133, 443, 214, -44, 99, .14, 1.18, 0., -.055,
             (-50, -20, 10, 40, 69, 95, 120, 145, 170, 195))
LAMB = Walker('lamb', 'sheep', 61, 480, 182, -45, 67, .13, .86, 0., .12,
              (-39, -18, 3, 25, 47, 68, 87, 105, 124, 144, 164, 184))
HERD = (OX, EWE, LAMB)
FAMILY = (
    Walker('bundle', 'adult', 526, 369, 166, -44, 160, .23, 1.15, .09),
    Walker('child', 'child', 594, 356, 131, -34, 96, .22, .92, .48),
)
# A short file on the far bank connects the walking direction to a destination.
DISTANT = (
    Walker('basket', 'mother', 594, 204, 22, -14, 43, .16, 1.20, .34),
    Walker('elder', 'elder', 614, 193, 18, -11, 37, .13, 1.35, .86),
    Walker('traveler', 'traveler', 627, 173, 14, -9, 29, .17, 1.15, .52),
    Walker('bowl', 'adult', 641, 160, 11, -8, 22, .16, 1.34, .64),
    Walker('cloth', 'child', 650, 156, 9, -7, 13, .16, .93, .19),
)


@dataclass(frozen=True)
class Hoof:
    x: float
    ground_y: float
    clearance: float
    lift: float
    phase: float

    @property
    def y(self):
        return self.ground_y-self.clearance


def hoof_at(actor, fig, leg_index, frame):
    """A sole stays at a single point in the painted terrain throughout stance."""
    leg = fig.legs[leg_index]
    start, end = actor.cycle(leg_index, frame)
    duty = .62 if actor is OX else .58
    q = (frame-start)/(end-start)

    def anchor(strike, duration):
        t = (strike+.5*duty*duration)/FPS
        x, y = actor.ground(t)
        scale = actor.size(t)/fig.height
        return x+(leg.tread-fig.root[0])*scale, y-(9*scale if leg.far else 0)

    x, y = anchor(start, end-start)
    u = max(0., (q-duty)/(1-duty))
    lift = math.sin(math.pi*u)
    if u:
        # Use the actual next interval even when the lamb quickens its pace.
        _, following = actor.cycle(leg_index, end)
        nx, ny = anchor(end, following-end)
        blend = u*u*(3-2*u)
        x += (nx-x)*blend
        y += (ny-y)*blend
    clearance = actor.size(frame/FPS)*(.096 if actor is OX else .14)*lift
    return Hoof(x, y, clearance, lift, q)
