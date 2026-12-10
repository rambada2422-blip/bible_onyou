"""Paint EX11-01 from the locked child-height camera. Python, Pillow, NumPy, FFmpeg."""
import argparse
import math
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from importlib import import_module
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
VIDEOS = HERE.parents[2]
DEPARTURE = VIDEOS / "exodus-12/departure"
sys.path.extend(map(str, (DEPARTURE, DEPARTURE / "03")))
walk = import_module("03.render")
rig = import_module("rig")

FPS, FRAMES = 24, 144
W, H = 768, 512
SS = walk.SS
SHORE = (628, 232)
ROCK = (273, 457)  # centre of the split stone at ground level
TAU = 2 * math.pi


@dataclass(frozen=True)
class Walker:
    kind: str
    x: float
    y: float
    height_ratio: float  # projected height relative to camera eye level
    rate: float          # approach to the vanishing point per second
    period: float        # duration of a full left/right stride
    phase: float
    tint: float = 0

    def ground(self, t):
        depth = 1 + self.rate * t
        return (SHORE[0] + (self.x - SHORE[0]) / depth,
                SHORE[1] + (self.y - SHORE[1]) / depth)

    def size(self, t):
        return (self.ground(t)[1] - SHORE[1]) * self.height_ratio


# Adults cross the horizon at chest height. The child's eyes stay close to it.
CARRIER = Walker("adult", 92, 432, 1.54, .150, 1.18, .14)
CHILD = Walker("child", 214, 419, 1.06, .148, .91, .39)
FOLLOWERS = (
    Walker("elder", -154, 460, 1.50, .155, 1.27, .69, -.04),
    Walker("red_child", -257, 475, .95, .148, .96, .18),
    Walker("mother", -389, 466, 1.43, .151, 1.19, .36),
)

# Small spaced households on the same sunlit strip. Their feet also plant.
DISTANT = (
    Walker("mother", 401, 306, 1.43, .090, 1.22, .27),
    Walker("red_child", 442, 308, .98, .088, .85, .76),
    Walker("traveler", 473, 289, 1.50, .078, 1.19, .51),
    Walker("elder", 500, 276, 1.45, .060, 1.30, .10),
    Walker("mother", 527, 276, 1.38, .058, 1.21, .75),
    Walker("child", 542, 273, 1.03, .055, .93, .18),
    Walker("adult", 562, 257, 1.50, .044, 1.17, .94),
    Walker("traveler", 574, 255, 1.48, .043, 1.24, .46),
    Walker("child", 583, 255, .99, .040, .87, .68),
    Walker("elder", 597, 245, 1.50, .032, 1.28, .84),
    Walker("mother", 604, 245, 1.42, .031, 1.16, .21),
)
FAMILIES = (CARRIER, CHILD, *FOLLOWERS, *DISTANT)


# The red-tunic child also appears in the distant procession of Exodus 13.
# Give the closer view two independent leg masks and ground contacts.
RED_CHILD = rig.Figure("red_child", (0, 0, 165, 386), (80, 381), 380, (
    rig.leg([(83, 257), (106, 242), (121, 236), (155, 281), (153, 335), (90, 337)],
            [(99, 252), (105, 275), (118, 305), (124, 327)], 77, .5, 12, True),
    rig.leg([(15, 252), (42, 264), (80, 253), (90, 247), (84, 283), (48, 381),
             (72, 386), (0, 386), (0, 315)],
            [(65, 257), (50, 293), (27, 344), (42, 382)], 86, 0, 13)))


def red_tunic_paint():
    with Image.open(DEPARTURE / "04/art/travelers.png") as sheet:
        atlas = sheet.crop((488, 94, 653, 480)).resize((330, 772), Image.Resampling.LANCZOS)
    silhouette = atlas.getchannel("A")
    body = silhouette.copy()
    legs = []
    for leg in RED_CHILD.legs:
        region = Image.new("L", atlas.size)
        ImageDraw.Draw(region).polygon([(2*x, 2*y) for x, y in leg.mask], fill=255)
        cut = ImageChops.multiply(region, silhouette)
        legs.append(walk.piece(atlas, ImageChops.multiply(region.filter(ImageFilter.MaxFilter(5)),
                                                          silhouette)))
        body = ImageChops.subtract(body, cut)
    return walk.piece(atlas, body), legs


def shoreline():
    plate = Image.open(HERE / "art/passage.jpg").convert("RGB")
    # Carry the recognisable split stone forward from the wilderness shot.
    # Keep its original contact shadow. Feather the sand around its base.
    desert = Image.open(VIDEOS / "exodus-13/pillars/03/art/wilderness.jpg")
    area = (137, 326, 301, 389)
    stone = desert.crop(tuple(v * SS for v in area))
    mask = Image.new("L", stone.size)
    outline = [(140, 373), (145, 361), (148, 351), (169, 340), (178, 334),
               (199, 333), (207, 337), (212, 342), (217, 341), (232, 358),
               (237, 363), (267, 365), (293, 370), (278, 374), (231, 379),
               (158, 382), (141, 378)]
    ImageDraw.Draw(mask).polygon([((x-area[0])*SS, (y-area[1])*SS) for x, y in outline],
                                 fill=255)
    stone.putalpha(mask.filter(ImageFilter.GaussianBlur(1.7 * SS)))
    scale = .74
    stone = stone.resize(tuple(round(v*scale) for v in stone.size), Image.Resampling.LANCZOS)
    origin = (ROCK[0] - (191-area[0])*scale, ROCK[1] - (376-area[1])*scale)
    plate.paste(stone, tuple(round(v*SS) for v in origin), stone)

    # Map flow only inside the two water walls. The horizon, earth and stone
    # are outside this mesh's moving region, even at the strongest swell.
    water = Image.new("L", (W, H))
    draw = ImageDraw.Draw(water)
    draw.polygon([(0, 0), (89, 0), (200, 60), (327, 115), (452, 172),
                  (550, 209), (604, 229), (565, 239), (329, 271), (0, 306)], fill=255)
    draw.polygon([(735, 0), (768, 0), (768, 427), (702, 370), (650, 319),
                  (653, 270), (658, 233), (678, 153), (703, 63)], fill=255)
    return plate, water.filter(ImageFilter.GaussianBlur(7))


class Water:
    def __init__(self):
        self.plate, mask = shoreline()
        xs = np.arange(0, W + 1, 16)
        ys = np.arange(0, H + 1, 16)
        self.x, self.y = np.meshgrid(xs, ys)
        inside = np.asarray(mask)[self.y.clip(0, H-1), self.x.clip(0, W-1)] / 255.
        distance = np.clip(np.abs(self.x - SHORE[0]) / 250, .04, 1)
        self.amount = inside * distance
        self.rects = [(x*SS, y*SS, (x+16)*SS, (y+16)*SS) for y in ys[:-1] for x in xs[:-1]]

    def frame(self, t):
        x, y = self.x, self.y
        a = .039*y + .017*x - 1.9*t
        b = .021*y - .032*x + 1.2*t
        u = (x + self.amount*(1.7*np.sin(a) + .9*np.sin(b))) * SS
        v = (y + self.amount*(2.4*np.cos(b) - 1.6*np.sin(a*.77 + .6*t))) * SS
        xy = np.stack((np.clip(u, 0, W*SS), np.clip(v, 0, H*SS)), axis=-1)
        quads = np.concatenate((xy[:-1, :-1], xy[1:, :-1], xy[1:, 1:], xy[:-1, 1:]), axis=2)
        return self.plate.transform(self.plate.size, Image.Transform.MESH,
                                    list(zip(self.rects, quads.reshape(-1, 8).tolist())),
                                    Image.Resampling.BILINEAR)


class Person(walk.Sprite):
    def paint(self, art):
        body, legs = art
        p, h = self.phase, self.fig.height
        sway = math.sin(TAU*p)
        # After either heel lands, weight settles first at the shoulder, then
        # at the bottom of the sling. The knot remains fixed to the shoulder.
        sink = h*.011*math.cos(2*TAU*(p-.055))
        load = math.cos(2*TAU*(p-.14))
        for pixels, leg, foot in zip(legs, self.fig.legs, self.feet):
            self.draw_leg(pixels, leg, foot, sink)
        l, top, r, bottom = body.box
        kind = self.walker.kind

        def inverse(x, y):
            down = np.clip((y-top)/(bottom-top), 0, 1)
            hem = down**4
            dx = h*(.006*sway*(1-down) + .020*math.sin(TAU*(p-.10))*hem)
            dy = sink + h*.008*load*hem
            if kind == "adult":
                sling = np.clip((208-x)/57, 0, 1) * np.clip((y-37)/41, 0, 1)
                sling *= np.clip((155-y)/32, 0, 1)
                dx += h*.019*math.sin(TAU*(p-.17))*sling
                dy += h*.021*load*sling
                hand = np.clip((x-229)/23, 0, 1)*np.clip((y-87)/47, 0, 1)
                dx += h*.040*sway*hand
            elif kind == "child":
                folds = np.clip((x-560)/38, 0, 1)*np.clip((150-y)/29, 0, 1)
                dy += h*.009*load*folds
            return x-dx, y-dy

        pad = h*.065
        self.warp(body, (l-pad, top-pad, r+pad, bottom+pad), 14, 24, inverse)
        rgb = self.image.convert("RGB")
        # Reflected blue light and a little desert haze unify the painted layers.
        height = self.walker.size(self.t)
        air = min(.33, .032 + 3.6/height)
        rgb = Image.blend(rgb, Image.new("RGB", rgb.size, (192, 160, 133)), air)
        if self.walker.tint:
            rgb = Image.blend(rgb, Image.new("RGB", rgb.size, (70, 97, 115)), abs(self.walker.tint))
        return rgb, self.image.getchannel("A")


class Shot:
    def __init__(self):
        self.water = Water()
        self.art = walk.load_paint()
        self.art["red_child"] = red_tunic_paint()
        self.figures = {**walk.FIGURES, "red_child": RED_CHILD}

    def frame(self, frame):
        t = frame/FPS
        ground = self.water.frame(t)
        layers = []
        for actor in sorted(FAMILIES, key=lambda a: a.ground(t)[1]):
            x, _ = actor.ground(t)
            if x + actor.size(t)*1.1 < 0:
                continue
            person = Person(actor, self.figures[actor.kind], t)
            rgb, alpha = person.paint(self.art[actor.kind])
            person.shadow(ground, alpha)
            layers.append((rgb, (person.left, person.top), alpha))
        for rgb, pos, alpha in layers:
            ground.paste(rgb, pos, alpha)
        return ground.resize((W, H), Image.Resampling.LANCZOS)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--still", type=int, choices=range(FRAMES), metavar="0..143")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    shot = Shot()
    if args.still is not None:
        shot.frame(args.still).save(args.output or f"frame-{args.still:03}.png")
        return
    target = args.output or HERE / "shot.mp4"
    with tempfile.TemporaryDirectory(dir=target.parent) as folder:
        movie = Path(folder) / "shot.mp4"
        cmd = ["ffmpeg", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
               "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-an", "-c:v", "libx264",
               "-pix_fmt", "yuv420p", "-preset", "slow", "-crf", "17", "-movflags", "+faststart", str(movie)]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
            try:
                for frame in range(FRAMES):
                    encoder.stdin.write(shot.frame(frame).tobytes())
            finally:
                encoder.stdin.close()
        if encoder.returncode:
            raise SystemExit(encoder.returncode)
        movie.replace(target)


if __name__ == "__main__":
    main()
