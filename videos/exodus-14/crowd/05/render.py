"""EX11-05. A locked high view of the crossing. Run with Python, Pillow, NumPy, SciPy and FFmpeg."""
from dataclasses import dataclass
from importlib import import_module
from math import ceil, sin
from pathlib import Path
import random
import subprocess
import sys
from tempfile import TemporaryDirectory

from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
DEPARTURE = HERE.parents[2] / "exodus-12" / "departure"
# Preserve the painted cast and articulated feet of the earlier departure shots.
sys.path.extend(str(p) for p in (DEPARTURE, DEPARTURE / "03", DEPARTURE / "04"))
family = import_module("03.render")
wide = import_module("04.render")
from rig import FIGURES
from walk import POSES, SIZES, thumbnail

W, H = 768, 512
SS, FPS, FRAMES = 2, 24, 144

# Ground contact and apparent adult height in finished pixels. The centre file
# follows the left water shelf around its nose, then disappears over the far lip.
TURN = [
    (478, 169, 22), (477, 160, 20), (496, 151, 18), (541, 139, 16),
    (586, 129, 14), (624, 117, 11.5), (653, 106, 9), (680, 94, 6.8),
    (699, 85, 4.8), (713, 78, 2.9), (720, 73, 1.0), (722, 71.8, .25),
]
ROAD = wide.Trail([
    (-500, 699, 177), (-294, 579, 146), (-138, 506, 119), (-20, 452, 103),
    (86, 412, 89), (197, 370, 74), (293, 328, 62), (380, 290, 52),
    (454, 256, 43), (502, 230, 36), (523, 211, 31), (520, 197, 28),
    (499, 181, 25),
] + TURN, breadth=1.22)
# A second stream already inside the crossing fans in from the left edge.
# Its last households keep walking through the junction for the full take.
WALL_FILE = wide.Trail([
    (-320, 424, 103), (-179, 375, 82), (-51, 343, 68), (62, 316, 59),
    (176, 289, 51), (277, 263, 43), (358, 239, 37), (422, 216, 32),
    (463, 194, 28), (477, 179, 24),
] + TURN, breadth=.83)


@dataclass(frozen=True)
class Featured:
    kind: str
    start: float       # distance in local adult heights along the road
    lane: float
    speed: float       # adult heights per second
    stature: float
    period: float      # seconds between plants of the same sandal / hoof
    phase: float
    tint: float = 0.

    def place(self, t):
        return ROAD.sample(self.start + self.speed * t, self.lane)

    def ground(self, t):
        return self.place(t)[:2]

    def size(self, t):
        return self.stature * self.place(t)[2]


# Three silhouettes make a recognisable household throughout the shot. Reserve
# breathing room around the ochre load, the child's folded clothes and the ox.
house = ROAD.knots[4] - .42
herd = ROAD.knots[7] - 1.0
FEATURED = [
    Featured("adult", house, .42, .49, 1.03, 1.22, .10),
    Featured("child", house + .33, .65, .48, .64, .87, .42),
    Featured("mother", house - .67, .73, .49, .95, 1.14, .67),
    Featured("ox", herd, -.38, .46, .81, 1.35, .24),
    Featured("elder", herd + .94, -.42, .46, .98, 1.21, .50),
    Featured("sheep", herd - .83, -.28, .47, .46, .99, .70),
    Featured("sheep", herd - 1.39, -.52, .47, .39, .88, .36),
]


@dataclass(frozen=True)
class Walker:
    path: wide.Trail
    start: float
    lane: float
    speed: float
    actor: int
    stature: float
    period: float
    phase: float
    tone: int


def households():
    rng = random.Random(143705)
    people = (0, 1, 2, 3, 4, 5, 6, 7, 11, 12, 13)
    crowd = []
    # A basket carried above the head and a trailing child mark a pocket beyond
    # the bend. The gap travels with them, so the far file reads at phone size.
    far = ROAD.knots[15] + .35
    for offset, lane, actor, stature in ((0, .83, 12, 1.15), (-.81, .98, 13, 1.03),
                                          (.52, .25, 2, 1.0)):
        crowd.append(Walker(ROAD, far + offset, lane, .62, actor, stature, 1.12, rng.random(), 0))
    for path, lanes in ((ROAD, (-1.05, -.56, -.03, .50, 1.04)),
                        (WALL_FILE, (-.87, .15, .92))):
        last = path.end if path is ROAD else path.knots[10]
        for lane in lanes:
            s = rng.uniform(.05, .9)
            while s < last:
                count = rng.choice((2, 3, 3, 4, 5))
                speed = rng.uniform(.47, .57)
                flock = rng.random() < .20
                roles = rng.sample(people, count)
                if flock:
                    roles[:2] = rng.choice(((9, 8), (8, 10), (8, 8)))
                for actor in roles:
                    offset = lane + rng.uniform(-.12, .12)
                    clear = path is ROAD and (
                        lane > -.20 and house - 1.55 < s < house + 1.25
                        or lane < .65 and herd - 2.25 < s < herd + 1.80
                        or lane > -.10 and far - 2.1 < s < far + 2.50)
                    if not clear and s < last:
                        crowd.append(Walker(path, s, offset, speed, actor, rng.uniform(.92, 1.07),
                                            rng.uniform(.95, 1.32), rng.random(), rng.randint(-9, 9)))
                    s += rng.uniform(.54, .93)
                s += rng.uniform(.45, 1.4)
    return crowd


CROWD = households()


def cast_shadow(ground, mask, xy, foot, height):
    """Project the moving silhouette away from the light on the far bank."""
    px, py = xy
    flat, shear = .22, -.52
    if height < 22:
        radius = max(1., height * .11)
        cx, cy = px + mask.width / 2, py + foot
        ImageDraw.Draw(ground, "RGBA").ellipse(
            (cx - 2.5*radius, cy - .25*radius, cx + radius, cy + .65*radius),
            fill=(64, 53, 70, 80))
        return
    left = int(shear * foot) - 2
    size = (mask.width - left + 2, ceil(foot * flat) + 2)
    shadow = mask.transform(size, Image.Transform.AFFINE,
                            (1, -shear/flat, left, 0, -1/flat, foot),
                            Image.Resampling.BILINEAR)
    shadow = shadow.filter(ImageFilter.GaussianBlur(float(max(.6, height*.009))))
    ground.paste((79, 66, 80), (px + left, py + foot),
                 shadow.point(lambda v: round(.42*v)))


class Crossing:
    def __init__(self):
        self.plate = Image.open(HERE / "seabed.jpg").convert("RGB")
        if self.plate.size != (W * SS, H * SS):
            raise ValueError("The ground marks are registered to a 1536 x 1024 plate")
        self.art = family.load_paint()
        self.swell_box = (0, 0, 850, 465)
        self.water = self.plate.crop(self.swell_box)
        inside = Image.new("L", self.water.size)
        ImageDraw.Draw(inside).polygon([
            (-30,-30), (413,-30), (488,16), (563,39), (624,72), (714,105),
            (822,133), (827,252), (756,280), (659,310), (534,358),
            (440,382), (291,406), (166,426), (-30,461)
        ], fill=255)
        self.water_mask = inside.filter(ImageFilter.GaussianBlur(12))
        # Restore the crown of the embedded stone in front of feet passing behind it.
        rim = [(153,414), (156,410), (160,407), (166,406), (171,407),
               (175,407), (182,411), (180,413), (174,414), (160,415)]
        stencil = Image.new("L", self.plate.size)
        ImageDraw.Draw(stencil).polygon([(x*SS, y*SS) for x, y in rim], fill=255)
        box = stencil.getbbox()
        self.stone = (414, self.plate.crop(box), stencil.crop(box), box[:2])

    def swell(self, ground, t):
        # Advect the inner brushwork only. The waterline, rocks and camera stay fixed.
        w, h = self.water.size
        xs, ys = [*range(0, w, 20), w], [*range(0, h, 20), h]
        nodes = {}
        for x in xs:
            for y in ys:
                fade = min(1., x/30, (w-x)/30, y/30, (h-y)/30)
                dx = (2.4*sin(.033*y+.015*x-2.1*t) + 1.6*sin(.046*x+2.7*t)) * fade
                dy = (4.5*sin(.025*x+.02*y-2.3*t) + 1.8*sin(.05*y-3.3*t)) * fade
                nodes[x,y] = (x+dx, y+dy)
        mesh = [((a,c,b,d), (*nodes[a,c], *nodes[a,d], *nodes[b,d], *nodes[b,c]))
                for a,b in zip(xs, xs[1:]) for c,d in zip(ys, ys[1:])]
        wave = self.water.transform((w,h), Image.Transform.MESH, mesh, Image.Resampling.BILINEAR)
        ground.paste(wave, self.swell_box[:2], self.water_mask)

    def frame(self, n):
        t = n / FPS
        ground = self.plate.copy()
        self.swell(ground, t)
        layers = [self.stone]
        for person in CROWD:
            step = person.start + t * person.speed
            if step >= person.path.end:
                continue
            x, y, h, heading = person.path.sample(step, person.lane)
            h *= SIZES[person.actor] * person.stature
            if x < -h or x > W+h or y-h > H or h < .9:
                continue
            phase = int((person.phase + t/person.period) * POSES) % POSES
            haze = 0 if h > 45 else (7 if h > 16 else 15)
            height = max(2, round(h * SS))
            rgba, foot = thumbnail(person.actor, phase, height, heading < 0,
                                   haze, person.tone if h > 16 else 0)
            xy = (round(x*SS - rgba.width/2), round(y*SS) - foot)
            mask = rgba.getchannel("A")
            cast_shadow(ground, mask, xy, foot, height)
            layers.append((y, rgba, mask, xy))

        for actor in FEATURED:
            sprite = family.Sprite(actor, FIGURES[actor.kind], t)
            paint, mask = sprite.paint(self.art[actor.kind])
            _, y = actor.ground(t)
            xy = sprite.left, sprite.top
            cast_shadow(ground, mask, xy, round(y*SS) - sprite.top, actor.size(t)*SS)
            layers.append((y, paint, mask, xy))

        for _, paint, mask, xy in sorted(layers, key=lambda row: row[0]):
            ground.paste(paint, xy, mask)
        return ground.resize((W, H), Image.Resampling.LANCZOS)


def render():
    shot = Crossing()
    with TemporaryDirectory(dir=HERE) as directory:
        output = Path(directory) / "shot.mp4"
        cmd = ["ffmpeg", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
               "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-an", "-c:v", "libx264",
               "-threads", "3", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p",
               "-vf", "scale=out_color_matrix=bt709", "-colorspace", "bt709",
               "-color_primaries", "bt709", "-color_trc", "bt709",
               "-movflags", "+faststart", str(output)]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
            try:
                for n in range(FRAMES):
                    encoder.stdin.write(shot.frame(n).tobytes())
            finally:
                encoder.stdin.close()
        if encoder.returncode:
            raise subprocess.CalledProcessError(encoder.returncode, cmd)
        output.replace(HERE / "shot.mp4")


if __name__ == "__main__":
    render()
