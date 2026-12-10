"""Render the six-second EX11-03 cel animation. Frame zero is program time 12 s."""

import argparse
import subprocess
import sys
from itertools import pairwise
from math import cos, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.dont_write_bytecode = True
from loads import Loads

HERE = Path(__file__).resolve().parent
VIDEOS = HERE.parents[2]
# Use the walk cycles and planted feet from the two preceding procession films.
sys.path.insert(0, str(VIDEOS / "exodus-13/pillars/05"))
from procession import Relative
from procession import family_paint as walk
from rig import FIGURES

FPS, FRAMES = walk.FPS, walk.FRAMES
SIZE = (768, 512)
ADULT = Relative("adult", (147, 493), (541, 450), 429, 372, 1.21, 0.18)
CHILD = Relative("child", (367, 477), (744, 438), 285, 243, 0.91, 0.57)
# Families already partway across the floor, following the bank into the distance.
TRAVELERS = (
    Relative("mother", (62, 325), (199, 307), 84, 72, 1.28, 0.6),
    Relative("elder", (108, 317), (231, 301), 76, 65, 1.34, 0.2),
    Relative("traveler", (242, 292), (342, 281), 62, 52, 1.17, 0.4),
    Relative("sheep", (277, 291), (379, 279), 29, 25, 1.03, 0.7),
    Relative("mother", (461, 263), (525, 252), 43, 38, 1.21, 0.1),
    Relative("elder", (485, 260), (544, 251), 42, 35, 1.28, 0.8),
    Relative("ox", (554, 245), (605, 237), 24, 21, 1.31, 0.3),
    Relative("traveler", (586, 239), (635, 232), 29, 25, 1.12, 0.1),
    Relative("mother", (641, 225), (676, 219), 21, 19, 1.12, 0.4),
    Relative("elder", (664, 222), (697, 217), 21, 18, 1.28, 0.67),
)


class Shot:
    def __init__(self):
        self.family = walk.load_paint()
        self.loads = Loads(HERE, VIDEOS / "exodus-12/departure", self.family)
        self.plate = (
            Image.open(HERE / "art/passage.jpg")
            .convert("RGB")
            .resize((1680, 1120), Image.Resampling.LANCZOS)
        )
        # Save the near split stone from the background as an occluding cel.
        ridge = [
            (555, 922),
            (575, 906),
            (585, 895),
            (605, 887),
            (619, 868),
            (652, 850),
            (689, 841),
            (728, 826),
            (762, 824),
            (797, 816),
            (807, 820),
            (813, 839),
            (835, 825),
            (859, 833),
            (881, 841),
            (906, 859),
            (923, 880),
            (947, 897),
            (955, 906),
            (921, 917),
            (857, 926),
            (780, 935),
            (676, 937),
            (594, 931),
        ]
        mask = Image.new("L", self.plate.size)
        ImageDraw.Draw(mask).polygon(
            [(round(x * 1680 / 1536), round(y * 1120 / 1024)) for x, y in ridge], fill=255
        )
        self.rock_box = mask.getbbox()
        self.rock = self.plate.crop(self.rock_box)
        self.rock_mask = mask.crop(self.rock_box).filter(ImageFilter.GaussianBlur(0.6))

    def water(self, t):
        # Move water texture within its bank, leaving the sandy footprint plane fixed.
        edges_x = np.linspace(0, self.plate.width, 31).astype(int)
        edges_y = np.linspace(0, 610, 21).astype(int)
        x, y = np.meshgrid(edges_x, edges_y)
        bank = 589 - 0.119 * x
        weight = np.clip((bank - y) / 74, 0, 1) * np.clip((1430 - x) / 260, 0, 1)
        weight *= np.clip(x / 30, 0, 1) * np.clip(y / 30, 0, 1)
        u = x + weight * (
            1.9 * np.sin(t * 1.6 + y * 0.037 + x * 0.014) + 0.7 * np.sin(y * 0.07 - t * 2.5)
        )
        v = y + weight * 1.8 * np.sin(x * 0.028 + y * 0.01 + t * 1.8)
        uv = np.stack((u, v), axis=-1)
        quads = np.concatenate((uv[:-1, :-1], uv[1:, :-1], uv[1:, 1:], uv[:-1, 1:]), axis=2)
        boxes = [(a, c, b, d) for c, d in pairwise(edges_y) for a, b in pairwise(edges_x)]
        water = self.plate.transform(
            (self.plate.width, 610),
            Image.Transform.MESH,
            list(zip(boxes, quads.reshape(-1, 8).tolist())),
            Image.Resampling.BILINEAR,
        )
        background = self.plate.crop((0, 48, 1680, 1072))
        background.paste(water, (0, -48))
        return background

    def carrier(self, spr):
        body, legs = self.family[spr.walker.kind]
        bob = spr.fig.height * 0.0105 * cos(tau * (2 * spr.phase - 0.18))
        for part, leg, foot in zip(legs, spr.fig.legs, spr.feet):
            spr.draw_leg(part, leg, foot, bob)
        if spr.walker is ADULT:
            # The sleeve socket and arm use the same vertical displacement.
            l, t, r, b = body.box
            hem = lambda y: np.clip((y - 131) / 67, 0, 1)
            spr.warp(
                body,
                (l - 4, t - 5, r + 5, b + 6),
                12,
                20,
                lambda x, y: (x - 1.8 * sin(tau * spr.phase) * hem(y), y - bob),
            )
            self.loads.adult(spr, bob)
        else:
            self.loads.child(spr, body, bob)
        return spr.image.convert("RGB"), spr.image.getchannel("A")

    def frame(self, n):
        t = n / FPS
        ground = self.water(t)
        layers = []
        for actor in sorted((*TRAVELERS, CHILD, ADULT), key=lambda a: a.ground(t)[1]):
            spr = walk.Sprite(actor, FIGURES[actor.kind], t)
            if actor in (ADULT, CHILD):
                rgb, alpha = self.carrier(spr)
            else:
                rgb, alpha = spr.paint(self.family[actor.kind])
                haze = min(0.48, 0.12 + 5 / actor.size(t))
                rgb = Image.blend(rgb, Image.new("RGB", rgb.size, (209, 170, 145)), haze)
            spr.shadow(ground, alpha)
            layers.append((rgb, (spr.left, spr.top), alpha))
        for rgb, xy, alpha in layers:
            ground.paste(rgb, xy, alpha)
        rx, ry = self.rock_box[:2]
        ground.paste(self.rock, (rx, ry - 48), self.rock_mask)
        pan = 2 * (4 + 10 * t)
        return ground.resize(SIZE, Image.Resampling.LANCZOS, box=(pan, 0, pan + 1536, 1024))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--still", type=int, choices=range(FRAMES), metavar="0..143")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    shot = Shot()
    if args.still is not None:
        shot.frame(args.still).save(args.output or HERE / f"frame-{args.still:03}.png")
        return
    target = args.output or HERE / "shot.mp4"
    with TemporaryDirectory(dir=target.parent) as temp:
        encoded = Path(temp) / "shot.mp4"
        cmd = [
            "ffmpeg",
            "-loglevel",
            "error",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            "768x512",
            "-r",
            str(FPS),
            "-i",
            "pipe:0",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-crf",
            "16",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(encoded),
        ]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
            try:
                for n in range(FRAMES):
                    encoder.stdin.write(shot.frame(n).tobytes())
            finally:
                encoder.stdin.close()
        if encoder.returncode:
            raise SystemExit(encoder.returncode)
        encoded.replace(target)


if __name__ == "__main__":
    main()
