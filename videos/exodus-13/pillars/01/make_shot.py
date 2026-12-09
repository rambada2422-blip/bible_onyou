"""EX09-01. Render the six-second locked-off shot from its painting and the EX08 cast."""
import math
import random
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy.interpolate import PchipInterpolator

HERE = Path(__file__).resolve().parent
DEPARTURE = HERE.parents[2] / 'exodus-12' / 'departure'
# The previous film owns the paint atlases, articulated leg masks and walking cycles.
sys.path.extend(str(DEPARTURE / shot) for shot in ('03', '04'))
from render import FIGURES, SS, Sprite, load_paint
from scene import footfall
from walk import POSES, SIZES, thumbnail

SIZE = (768, 512)
FPS = 24
FRAMES = 144

# Foot of the road and apparent adult height, measured on wilderness.png at output size.
# Consecutive points follow both sides of the ochre bend and continue to the pass.
ROAD = np.array([
    (-500, 423, 246), (-170, 428, 214), (20, 436, 183), (190, 439, 153),
    (320, 424, 129), (455, 395, 104), (563, 379, 81), (641, 357, 62),
    (675, 339, 52), (653, 326, 45), (576, 313, 38), (484, 303, 31),
    (400, 293, 25), (366, 283, 21), (380, 274, 19), (444, 262, 16),
    (522, 251.5, 13), (582, 245, 10), (605, 239.5, 8), (588, 234.5, 6),
    (570, 229, 4.2), (571, 226.3, 3.3), (581, 224.2, 2.4),
    (573, 222, 1.5), (561, 219.6, .6)
])
# Measure distance in body heights, so strides get shorter on screen with distance.
DIST = np.r_[0., np.cumsum(np.hypot(np.diff(ROAD[:, 0]), 1.55 * np.diff(ROAD[:, 1]))
                           / ((ROAD[1:, 2] + ROAD[:-1, 2]) / 2))]
CURVE = PchipInterpolator(DIST, ROAD, axis=0)
TANGENT = CURVE.derivative()


def road_at(distance, lane):
    x, y, height = map(float, CURVE(distance))
    dx, dy, _ = map(float, TANGENT(distance))
    # Lanes follow the cross-section of the road, including at a hairpin.
    flatten = .22
    length = max(.01, math.hypot(dx, dy / flatten))
    return (x - lane * height * dy / flatten / length,
            y + lane * height * flatten * dx / length, height, dx / length)


def entrance(x):
    return np.interp(x, ROAD[:9, 0], DIST[:9])


@dataclass(frozen=True)
class FamilyMember:
    kind: str
    start: float
    lane: float
    stature: float
    speed: float
    period: float
    phase: float
    tint: float = 0

    def placement(self, t):
        return road_at(self.start + self.speed * t, self.lane)

    def ground(self, t):
        x, y, _, _ = self.placement(t)
        return x, y

    def size(self, t):
        return self.placement(t)[2] * self.stature


# Stagger the walkers along AND across the road so the shoulder load, child's feet,
# horns and fleece remain separately readable as they pass the cleft stone.
FAMILY = [
    FamilyMember('adult', entrance(72), .34, 1.07, .54, 1.15, .13),
    FamilyMember('child', entrance(147), .83, .66, .55, .88, .44),
    FamilyMember('ox', entrance(229), -.66, .72, .53, 1.28, .31),
    FamilyMember('mother', entrance(305), .35, .96, .54, 1.16, .68),
    FamilyMember('sheep', entrance(12), -.93, .43, .55, .98, .61),
    FamilyMember('sheep', entrance(377), .13, .39, .54, .89, .25, -.07),
    FamilyMember('sheep', entrance(-77), .86, .39, .54, 1.02, .42, .07),
    FamilyMember('traveler', entrance(-169), .11, 1.00, .54, 1.24, .81),
    FamilyMember('sheep', entrance(-240), -.44, .43, .55, 1.03, .03, -.09),
    FamilyMember('elder', entrance(-360), .69, .98, .54, 1.16, .49)
]


@dataclass(frozen=True)
class Pilgrim:
    start: float
    lane: float
    actor: int
    speed: float
    cadence: float
    phase: float
    stature: float
    tone: int


def procession():
    rng = random.Random(131718)
    people = []
    # Three loosely spaced files. Leave gaps between households and give the
    # approaching near family an uninterrupted view through to the far return.
    for lane, first in ((-.54, 408), (.03, 470), (.53, 508)):
        start = entrance(first)
        while start < DIST[-1]:
            actor = rng.choice((0, 1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 8, 8, 9))
            people.append(Pilgrim(start, lane + rng.uniform(-.13, .13), actor,
                                  rng.uniform(.46, .54), rng.uniform(.75, 1.03),
                                  rng.random(), rng.uniform(.91, 1.06), rng.choice((-8, -3, 3, 8))))
            start += rng.uniform(.66, 1.21) + (.65 if rng.random() < .15 else 0)
    return people


def place_pilgrim(person, time):
    distance = person.start + person.speed * time
    if distance >= DIST[-1]:
        return None
    x, y, height, heading = road_at(distance, person.lane)
    h = height * SIZES[person.actor] * person.stature
    phase = int((person.phase + time * person.cadence) * POSES) % POSES
    haze = round(np.interp(height, [2, 15, 45, 80], [36, 24, 12, 4]))
    rgba, sole = thumbnail(person.actor, phase, max(2, round(h * SS)), False, haze, person.tone)
    # The reverse-view paint rotates through a narrow rear view at the switchbacks.
    # Blend the two shoulders while the face is turned away from the camera.
    turn = min(1., max(0., .5 - 2.8 * heading))
    if turn == 1.:
        rgba = ImageOps.mirror(rgba)
    elif turn > 0.:
        premult = rgba.convert('RGBa')
        rgba = Image.blend(premult, ImageOps.mirror(premult), turn).convert('RGBA')
    width = max(1, round(rgba.width * (.77 + .23 * abs(heading))))
    rgba = rgba.resize((width, rgba.height), Image.Resampling.BILINEAR)
    return y, rgba, round(x * SS - width / 2), round(y * SS) - sole, h


def distant_shadow(surface, entry):
    y, rgba, left, top, h = entry
    foot = y * SS - top
    alpha = rgba.getchannel('A')
    # Project the painted silhouette away from the light, starting at its own soles.
    shear, flat = .48, .145
    width = alpha.width + math.ceil(foot * shear)
    depth = max(1, math.ceil(foot * flat))
    mask = alpha.transform((width, depth), Image.Transform.AFFINE,
                           (1, -shear / flat, 0, 0, -1 / flat, foot),
                           Image.Resampling.BILINEAR)
    mask = mask.filter(ImageFilter.GaussianBlur(max(.4, h * .012))).point(lambda a: int(a * .33))
    surface.paste((95, 69, 70), (left, round(y * SS), left + width, round(y * SS) + depth), mask)


def trail_dust(ground, walker, time):
    # Short puffs originate at a released sole/hoof, in ground coordinates.
    # They settle in place as the walker moves on.
    fig = FIGURES[walker.kind]
    duty = .61 if fig.animal else .60
    pen = ImageDraw.Draw(ground, 'RGBA')
    for leg in fig.legs:
        age = ((time / walker.period + walker.phase + leg.phase - duty) % 1) * walker.period
        if age >= .46:
            continue
        release = time - age
        x, y, _, _ = footfall(walker, fig, leg, release - .0001)
        size = walker.size(release)
        u = age / .46
        opacity = math.sin(math.pi * u) * (1 - u)
        for k in range(4):
            px = (x - size * (.006 + .011 * k) * u) * SS
            py = (y - size * (.014 + .003 * k) * math.sin(2 * u)) * SS
            rx = size * SS * (.006 + .013 * u) * (1 - k * .13)
            ry = rx * (.25 + .22 * u)
            pen.ellipse((px-rx, py-ry, px+rx, py+ry), fill=(243, 210, 155, round(47 * opacity)))


class Shot:
    def __init__(self):
        self.plate = Image.open(HERE / 'art/wilderness.png').convert('RGB')
        assert self.plate.size == tuple(s * SS for s in SIZE)
        self.paint = load_paint()
        self.procession = procession()

    def frame(self, n):
        t = n / FPS
        ground = self.plate.copy()
        layers = []
        for pilgrim in self.procession:
            entry = place_pilgrim(pilgrim, t)
            if entry:
                distant_shadow(ground, entry)
                y, rgba, x, top, _ = entry
                layers.append((y, rgba, (x, top), rgba.getchannel('A')))
        for walker in FAMILY:
            x, y = walker.ground(t)
            if x < -walker.size(t):
                continue
            sprite = Sprite(walker, FIGURES[walker.kind], t)
            rgb, alpha = sprite.paint(self.paint[walker.kind])
            sprite.shadow(ground, alpha)
            trail_dust(ground, walker, t)
            layers.append((y, rgb, (sprite.left, sprite.top), alpha))
        for _, paint, corner, mask in sorted(layers, key=lambda item: item[0]):
            ground.paste(paint, corner, mask)
        return ground.resize(SIZE, Image.Resampling.LANCZOS)


def render():
    shot = Shot()
    with TemporaryDirectory(dir=HERE) as folder:
        encoded = Path(folder) / 'shot.mp4'
        command = ['ffmpeg', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                   '-s', '768x512', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264',
                   '-threads', '3', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
                   '-vf', 'scale=out_color_matrix=bt709', '-colorspace', 'bt709',
                   '-color_trc', 'bt709', '-color_primaries', 'bt709', '-movflags', '+faststart']
        with subprocess.Popen([*command, str(encoded)], stdin=subprocess.PIPE) as encoder:
            for n in range(FRAMES):
                encoder.stdin.write(shot.frame(n).tobytes())
            encoder.stdin.close()
            if encoder.wait():
                raise RuntimeError('Could not encode shot')
        encoded.replace(HERE / 'shot.mp4')


if __name__ == '__main__':
    render()
