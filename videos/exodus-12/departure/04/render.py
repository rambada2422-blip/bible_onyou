"""Render EX08-04. Run python3 render.py in any directory (see the handoff)."""

import random
import subprocess
from dataclasses import dataclass
from functools import lru_cache
from math import pi, sin
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.interpolate import PchipInterpolator

from walk import ART, POSES, SIZES, thumbnail

ROOT = Path(__file__).resolve().parent
WIDTH, HEIGHT, FPS, SECONDS = 768, 512, 24, 6
SS = 2
FRAME = (WIDTH * SS, HEIGHT * SS)
# Each knot gives the ground contact (x, y) and apparent adult height in pixels.
# Knots run in travel order. All three trails share the pass beyond the bend.
BEND = [
    (461, 250, 27),
    (498, 235, 21),
    (527, 222, 16),
    (513, 214, 13.5),
    (476, 205, 11.7),
    (452, 198, 9.7),
    (459, 193.6, 8.4),
    (489, 188.1, 8.1),
    (530, 182.4, 7.0),
    (571, 177.0, 5.9),
    (608, 171.1, 4.7),
    (639, 163.7, 3.2),
    (653, 157.1, 2.2),
    (660, 152.2, 1.35),
    (662, 150.1, 0.85),
    (655, 148.4, 0.42),
]
MAIN = [
    (-437, 695, 225),
    (-229, 568, 173),
    (-93, 490, 136),
    (12, 433, 111),
    (118, 376, 86),
    (224, 326, 62),
    (327, 289, 45),
    (406, 264, 33),
] + BEND
SIDE = [
    (-168, 261, 25),
    (-65, 260, 25),
    (30, 260, 26),
    (119, 261, 27),
    (211, 263.5, 28),
    (296, 264, 29),
    (367, 260.7, 29.5),
    (419, 256, 29),
] + BEND
RIDGE = [
    (464, 177, 5.4),
    (489, 178, 5.2),
    (515, 179.3, 5.1),
    (546, 179.6, 5),
    (571, 177.0, 5.9),
] + BEND[10:]


class Trail:
    def __init__(self, knots, breadth):
        points = np.array(knots, dtype=float)
        distance = np.hypot(*np.diff(points[:, :2], axis=0).T)
        times = np.r_[0, np.cumsum(distance / ((points[:-1, 2] + points[1:, 2]) / 2))]
        curve = PchipInterpolator(times, points, axis=0)
        # Tabulate at a much finer pitch than a single walking step.
        ticks = np.linspace(0, times[-1], round(times[-1] * 64) + 1)
        values = curve(ticks)
        tangent = curve.derivative()(ticks)
        squash = np.clip(0.115 + 0.0017 * values[:, 2], 0.12, 0.38)
        tx, ty = tangent[:, 0], tangent[:, 1] / squash
        length = np.maximum(0.00001, np.hypot(tx, ty))
        width = breadth * values[:, 2]
        self.samples = np.column_stack(
            (values, -ty / length * width, tx / length * width * squash, tx)
        )
        self.pitch = (len(ticks) - 1) / times[-1]
        self.end = times[-1]
        self.knots = times

    def sample(self, step, lane):
        index = min(max(step * self.pitch, 0), len(self.samples) - 1.00001)
        i = int(index)
        x, y, h, dx, dy, tx = self.samples[i] + (index - i) * (
            self.samples[i + 1] - self.samples[i]
        )
        return x + lane * dx, y + lane * dy, h, tx


TRAILS = [Trail(MAIN, 1.37), Trail(SIDE, 0.85), Trail(RIDGE, 0.70)]


@dataclass(frozen=True)
class Traveler:
    trail: int
    lane: float
    start: float
    speed: float
    actor: int
    stature: float
    cycle: float
    phase: float
    tone: int
    label: str = ""


def cast():
    rng = random.Random(123738)
    result = []
    family = TRAILS[0].knots[3] - 0.18

    def traveler(trail, lane, start, speed, actor, label=""):
        cadence = rng.uniform(0.72, 0.91) * (1.28 if actor in (1, 10, 13) else 1)
        return Traveler(
            trail,
            lane,
            start,
            speed,
            actor,
            rng.uniform(0.93, 1.05),
            cadence,
            rng.random(),
            rng.choice((-9, -3, 2, 7)),
            label,
        )

    # Choreograph the unmistakable family around the stone, with a clear sightline.
    for lane, offset, who, name in [
        (0.53, 0, 0, "family"),
        (0.78, -0.36, 1, "child"),
        (0.68, -0.97, 2, "mother"),
    ]:
        result.append(traveler(0, lane, family + offset, 0.48, who, name))
    result.append(traveler(1, 0.63, TRAILS[1].knots[4] - 0.25, 0.55, 12, "junction"))
    result.append(traveler(0, 0.57, TRAILS[0].knots[10] + 0.6, 0.60, 11, "bend"))
    result.append(traveler(2, 0.1, TRAILS[2].knots[2] + 0.6, 0.60, 12, "ridge"))

    people = [2, 3, 4, 5, 6, 7, 11, 12, 13, 0, 1]
    for trail_id, lanes in enumerate(
        ([-0.89, -0.48, -0.10, 0.32, 0.81], [-0.87, -0.24, 0.47], [0, 0.69])
    ):
        trail = TRAILS[trail_id]
        for lane_index, center in enumerate(lanes):
            s = rng.uniform(0.01, 0.75)
            while s < trail.end:
                lane = center + rng.uniform(-0.17, 0.17)
                # Give each near household room before the next arrives.
                near_family = (
                    trail_id == 0 and lane > -0.28 and family - 2.0 < s < family + 1.4
                )
                # Side-road arrivals gradually take their places across the merged file.
                if not near_family:
                    actor = rng.choice(people)
                    # Reserve the ochre bundle and blue veil for the nearby family.
                    if trail_id == 0 and s < 12 and actor in (0, 2):
                        actor = 4 if actor == 0 else 7
                    if lane_index == 0 and rng.random() < 0.38:
                        actor = rng.choice((8, 8, 9, 10))
                    result.append(
                        traveler(trail_id, lane, s, rng.uniform(0.45, 0.62), actor)
                    )
                s += rng.uniform(0.57, 1.25) * (1.29 if trail_id == 2 else 1)
                if rng.random() < 0.13:
                    s += rng.uniform(0.35, 0.90)
    result.append(traveler(0, 0.63, TRAILS[0].knots[15] + 0.4, 0.65, 12, "pass"))
    # A second household and its flock keep entering below the camera.
    for start, lane, actor in [
        (1.12, 0.90, 8),
        (0.67, 0.71, 10),
        (-0.04, 0.86, 3),
        (-0.49, 0.69, 8),
    ]:
        result.append(traveler(0, lane, start, 0.48, actor))
    return result


CAST = cast()


def placement(person, t):
    trail = TRAILS[person.trail]
    step = person.start + person.speed * t
    lane = person.lane + 0.026 * sin(step * 1.7 + person.phase * 2 * pi)
    if person.trail == 1:
        # At the joining point, this file occupies the inside of the main road.
        merge = min(
            1, max(0, (step - trail.knots[6]) / (trail.knots[9] - trail.knots[6]))
        )
        lane = lane * (1 - 0.40 * merge) - 0.27 * merge
    x, y, h, tx = trail.sample(step, lane)
    return x, y, h * SIZES[person.actor] * person.stature, tx, step


@lru_cache
def terrain():
    return (
        Image.open(ART / "road.png")
        .convert("RGB")
        .resize(FRAME, Image.Resampling.LANCZOS)
    )


# Keep the edge of the actual painted rock in front of the feet behind it.
CAIRN = [
    (159, 419),
    (163, 407),
    (168, 399),
    (170, 391),
    (180, 388),
    (178, 385),
    (179, 381),
    (182, 377),
    (191, 374),
    (202, 372),
    (210, 375),
    (214, 382),
    (212, 388),
    (217, 391),
    (220, 397),
    (222, 410),
    (225, 418),
    (215, 422),
    (177, 423),
]
# Behind this shoulder the distant feeder is hidden, then emerges on the right.
HILL = [
    (447, 151),
    (473, 154),
    (484, 162),
    (496, 165),
    (502, 169),
    (508, 169),
    (511, 172),
    (519, 174),
    (523, 177),
    (527, 178.7),
    (531, 181.5),
    (522, 184),
    (448, 190),
]


@lru_cache
def terrain_patch(points):
    mask = Image.new("L", FRAME)
    ImageDraw.Draw(mask).polygon(
        [(round(x * SS), round(y * SS)) for x, y in points], fill=255
    )
    box = mask.getbbox()
    return (
        terrain().crop(box),
        mask.crop(box).filter(ImageFilter.GaussianBlur(0.45)),
        box[:2],
    )


@lru_cache(maxsize=2500)
def shadow(actor, phase, height, leftward):
    im, foot = thumbnail(actor, phase, height, leftward, 0, 0)
    alpha = im.getchannel("A")
    # A low side light projects the same moving outline across the sand.
    stretch, tilt = 0.65, 0.16
    target = (im.width + round(foot * stretch) + 2, max(2, round(foot * tilt) + 2))
    flat = alpha.transform(
        target,
        Image.Transform.AFFINE,
        (1, -stretch / tilt, 0, 0, -1 / tilt, foot),
        Image.Resampling.BILINEAR,
    )
    return flat.filter(ImageFilter.GaussianBlur(max(0.55, height * 0.008))).point(
        lambda a: round(a * 0.31)
    )


def frame(t):
    ground = terrain().copy()
    contacts = Image.new("L", FRAME)
    brush = ImageDraw.Draw(contacts)
    actors = []
    for person in CAST:
        x, y, h, tx, step = placement(person, t)
        if (
            step >= TRAILS[person.trail].end
            or x < -h
            or x > WIDTH + h
            or y - h > HEIGHT
        ):
            continue
        # The feeder continues out from behind the rock throughout the take.
        if person.trail == 2 and x < 512:
            continue
        height = max(1, round(h * SS))
        phase = int((person.phase + t * person.cycle) * POSES) % POSES
        if h < 15:
            phase = phase // 6 * 6
        elif h < 32:
            phase = phase // 3 * 3
        haze = 0 if h > 44 else (9 if h > 18 else (15 if h > 7 else 23))
        tone = person.tone if h > 18 else 0
        leftward = tx < 0
        im, foot = thumbnail(person.actor, phase, height, leftward, haze, tone)
        px, py = round(x * SS - im.width / 2), round(y * SS)
        actors.append((y, person.trail, im, px, py - foot))
        if person.trail == 2 and x < 532:
            continue
        if h > 30:
            # Ambient contact under both sandals remains readable in side light.
            cx = round(x * SS)
            radius = round(height * 0.115)
            brush.ellipse(
                (
                    cx - radius,
                    py - round(height * 0.030),
                    cx + radius,
                    py + max(1, round(height * 0.012)),
                ),
                fill=43,
            )
        if height > 35:
            mask = shadow(person.actor, phase, height, leftward)
            contacts.paste(mask, (px, py), mask.point(lambda a: 255 if a else 0))
        else:
            dx = round(height * 0.41)
            brush.ellipse(
                (
                    round(x * SS) - 1,
                    py,
                    round(x * SS) + dx,
                    py + max(1, round(height * 0.10)),
                ),
                fill=57,
            )
    ground.paste((64, 52, 67), (0, 0, *FRAME), contacts)
    # The ridge only occludes its own tributary. The main switchback passes in front.
    ridge_mask = terrain_patch(tuple(HILL))
    rock_restored = False
    rock, rock_mask, corner = terrain_patch(tuple(CAIRN))
    for y, trail, im, x, top in sorted(actors, key=lambda row: row[0]):
        if y > 419 and not rock_restored:
            ground.paste(rock, corner, rock_mask)
            rock_restored = True
        alpha = im.getchannel("A")
        if trail == 2 and x < 531 * SS and top < 183 * SS:
            _, occluder, (ox, oy) = ridge_mask
            alpha.paste(0, (ox - x, oy - top), occluder)
        ground.paste(im, (x, top), alpha)
    if not rock_restored:
        ground.paste(rock, corner, rock_mask)
    return ground.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)


def render():
    output = ROOT / "shot.mp4"
    with TemporaryDirectory(prefix=".render-", dir=ROOT) as folder:
        temp = Path(folder) / "shot.mp4"
        command = [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            f"{WIDTH}x{HEIGHT}",
            "-r",
            str(FPS),
            "-i",
            "-",
            "-an",
            "-c:v",
            "libx264",
            "-threads",
            "3",
            "-preset",
            "slow",
            "-crf",
            "17",
            "-pix_fmt",
            "yuv420p",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-colorspace",
            "bt709",
            "-vf",
            "scale=out_color_matrix=bt709",
            "-movflags",
            "+faststart",
            str(temp),
        ]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
            for index in range(SECONDS * FPS):
                encoder.stdin.write(frame(index / FPS).tobytes())
            encoder.stdin.close()
            if encoder.wait() != 0:
                raise RuntimeError("FFmpeg encode failed")
        temp.replace(output)


if __name__ == "__main__":
    render()
