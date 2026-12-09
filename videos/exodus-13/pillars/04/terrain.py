"""Relight the registered EX09-03 painting without moving any terrain pixels."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from fire import BASE

HERE = Path(__file__).resolve().parent
SIZE = (768, 512)
Y, X = np.mgrid[:SIZE[1], :SIZE[0]].astype("float32")


def smooth(low, high, value):
    u = np.clip((value - low) / (high - low), 0, 1)
    return u * u * (3 - 2 * u)


def facet(vertices, softness):
    # Supersample the matte so the chiseled edges keep the underlying brushwork.
    im = Image.new("L", (SIZE[0] * 2, SIZE[1] * 2))
    ImageDraw.Draw(im).polygon([(2*x, 2*y) for x, y in vertices], fill=255)
    im = im.filter(ImageFilter.GaussianBlur(softness * 2))
    return np.asarray(im.resize(SIZE, Image.Resampling.LANCZOS), dtype="float32") / 255


def glow(x, y, rx, ry):
    return np.exp(-((X-x)/rx)**2 - ((Y-y)/ry)**2)


class Terrain:
    def __init__(self):
        with Image.open(HERE / "art/wilderness.jpg") as source:
            pixels = source.convert("RGB").resize(SIZE, Image.Resampling.LANCZOS)
        rgb = np.asarray(pixels, dtype="float32") / 255
        luma = rgb @ np.array([.30, .52, .18], dtype="float32")
        # Detect the actual sky/mountain edge in the common painting.
        ridge = 157 + np.argmin(luma[158:204] - luma[157:203], axis=0)
        ridge = np.convolve(np.pad(ridge, 2, mode="edge"), [1,4,6,4,1], mode="valid") / 16
        land = smooth(-.5, 1.25, Y-ridge)
        air = 1-land
        high = np.minimum(Y/205, 1)
        brush = (luma - (.43+.41*high)) * 32
        sky = np.stack([10+47*high**1.9+.70*brush,
                        20+41*high**1.7+.92*brush,
                        41+49*high**1.3+1.15*brush], axis=-1)
        rng = np.random.default_rng(132104)
        for _ in range(230):
            x, y = rng.integers(2, 766), rng.integers(2, 194)
            if air[y,x] < .99 or rng.random() < y/320:
                continue
            intensity = rng.uniform(.28, 1.0)**2 * (1-.60*high[y,x])
            sky[y,x] += intensity*np.array([144,150,145])
            sky[y-1:y+2,x-1:x+2] += intensity*np.array([8,9,10])

        # Knock back the baked-in daylight cast shadow to reveal the sand grain.
        old_shadow = facet([(213,365),(231,364),(271,367),(295,371),(281,375),
                            (243,380),(200,381),(184,377)], 1.8)
        floor_luma = luma + old_shadow * np.maximum(0, .68-luma)*.86
        stone = facet([(145,374),(151,355),(162,347),(169,344),(177,338),
                       (193,335),(201,337),(211,342),(211,345),(216,343),
                       (226,353),(232,364),(233,372),(215,376),(190,379),
                       (172,378),(153,378)], .45)
        # The split is visible in both films. It separates the warm right slab
        # from the cool left slab, which was sunlit in the day shot.
        right_slab = facet([(179,375),(185,366),(198,355),(208,347),(216,343),
                             (224,352),(229,358),(232,366),(232,370),
                             (224,372),(209,375),(191,377),(183,378)], .60)
        high_facet = facet([(201,351),(209,347),(216,343),(225,354),(230,363),
                             (225,361),(221,358),(213,355)], .70)
        back_edge = facet([(196,336),(202,338),(210,341),(211,345),
                            (207,347),(202,346)], .55)
        cast_shadow = facet([(147,373),(191,374),(227,370),(213,377),(163,387),
                             (109,395),(88,393),(119,383)], 1.8)
        # The road is the light band of the painting. Its actual two switchbacks
        # receive the key light and the shoulders remain in cool reflected light.
        road = smooth(.645, .845, floor_luma)
        mountains = np.clip((rgb[:,:,2]-rgb[:,:,0]+.025)*5, 0, 1)
        earth = (1-mountains) * smooth(.5, 4, Y-ridge)
        sand = np.stack([18+41*floor_luma, 19+41*floor_luma,
                         33+47*floor_luma], axis=-1)
        haze = np.exp(-np.maximum(Y-200, 0)/38)
        sand += (haze + mountains*.4)[:,:,None] * [12,11,19]
        self.base = sky*air[:,:,None] + sand*land[:,:,None]
        self.base -= (cast_shadow*.22*land)[:,:,None]*sand

        # A broad pool follows the light-coloured road. Its falloff crosses the
        # road edges gradually, instead of keying every bright grain of sand.
        soft_road = Image.fromarray(np.uint8(road*255)).filter(ImageFilter.GaussianBlur(3.1))
        albedo = .49*road + .51*np.asarray(soft_road)/255
        distance = .23 + .52*glow(427,319,474,264)
        distance *= 1-.48*haze*(1-glow(*BASE,165,83))
        strength = distance*(.17+.96*albedo)*earth
        strength += .65*glow(*BASE,80,12) + .24*glow(*BASE,128,37)
        strength *= (1-.98*stone) * (1-.82*cast_shadow)
        grain = 1 + 2.0*(luma-.46)
        facing = .49+.26*np.clip((X-182)/47, 0, 1)
        strength += grain*(facing*right_slab + .30*high_facet + .33*back_edge)
        self.spill = (strength*land)[:,:,None]*[190,108,39]
        halo = glow(BASE[0]+5, BASE[1]-62, 135, 107)
        self.spill += (halo*(.58+.42*air))[:,:,None]*[59,28,4]

    def at(self, strength):
        return Image.fromarray(np.uint8(np.clip(self.base + self.spill*strength, 0, 255)))
