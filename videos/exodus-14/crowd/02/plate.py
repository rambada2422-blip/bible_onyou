"""Reframe the EX14 dry road and grade its water under the crossing's sunrise."""
from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parents[2]/'art'
W, H = 768, 512


def smooth(a):
    a = np.clip(a, 0, 1)
    return a*a*(3-2*a)


def sample(paint, x, y):
    x = np.clip(x, 0, paint.shape[1]-1.001)
    y = np.clip(y, 0, paint.shape[0]-1.001)
    i, j = x.astype(int), y.astype(int)
    u, v = (x-i)[..., None], (y-j)[..., None]
    return ((1-u)*paint[j,i] + u*paint[j,i+1])*(1-v) + ((1-u)*paint[j+1,i]+u*paint[j+1,i+1])*v


class Plate:
    def __init__(self):
        opened = np.asarray(Image.open(ART/'wind-open.png').convert('RGB'), dtype=np.float32)
        crossing = np.asarray(Image.open(ART/'crossing.png').convert('RGB'), dtype=np.float32)
        y, x = np.mgrid[0:H, 0:W].astype(np.float32)
        sy = 141+y*.716
        left = 239+114*(1-smooth((sy-147)/175))
        right = 653-15*smooth((sy-220)/130)
        sx = left+(right-left)*x/W
        crest = np.interp(sx, (228,292,345,367,388,418,473,524,557,586,601,623,653),
                         (198,195,188,202,196,192,195,199,199,202,202,192,174))
        bed_left = np.interp(sx, (220,275,315,400,475,543,576,602,653),
                            (376,354,339,309,281,252,235,210,210))
        bed_right = np.interp(sx, (228,600,606,619,629,634,649,653),
                             (210,210,245,292,325,362,389,394))
        bed = np.maximum(bed_left, bed_right)
        wet = smooth((bed-sy)/6)
        self.wave = wet*smooth((sy-crest+4)/10)
        # Fixed bank and surface texture. Displace only the water between them.
        self.motion = self.wave*smooth((bed-sy)/19)
        terrain = sample(opened, sx, sy)
        sky = sample(crossing, 288+x*.24, 1+np.clip(y/(86+10*x/W),0,1)*52)
        haze = (1-smooth(np.abs(sx-601)/245)) * (1-smooth(np.abs(sy-212)/165))
        terrain += (np.array([18,16,17]) + haze[...,None]*[47,34,32])*(.28+.72*wet[...,None])
        terrain = terrain*.92 + [14,10,8]
        # Fine ochre silt fills the rock bed along the walking lane. Leave the
        # larger fixed stones exposed as landmarks between the footfalls.
        road = ART.parents[1]/'exodus-12'/'departure'/'03'/'art'/'road.jpg'
        silt = sample(np.asarray(Image.open(road), dtype=np.float32),
                      640+x*.99, 678+y*.65)*.89 + [20,23,23]
        cover = .77*smooth((sy-bed-2)/32)
        for px, py, rx, ry in ((48,398,39,17),(140,466,46,23),(650,465,52,27)):
            cover *= smooth(((x-px)/rx)**2+((y-py)/ry)**2)
        terrain = terrain*(1-cover[...,None]) + silt*cover[...,None]
        alpha = smooth((sy-crest+2)/6)[...,None]
        self.paint = np.uint8(np.clip(sky*(1-alpha) + terrain*alpha,0,255))
        self.x, self.y = x, y
        self.phase = (x*.059 + y*.091 + 2*np.sin(x*.017+y*.012))

    def frame(self, n):
        t = n/24
        # Foam drifts within the walls; the dry soil never moves beneath a hoof.
        dy = self.motion*(1.32*np.sin(self.phase-2.6*t)+.70*np.sin(self.x*.031+2*t))
        dx = self.motion*.85*np.sin(self.phase*.74-2.1*t)
        rows = 315
        img = self.paint.copy()
        img[:rows] = sample(self.paint, (self.x+dx)[:rows], (self.y+dy)[:rows]).round()
        return Image.fromarray(img)
