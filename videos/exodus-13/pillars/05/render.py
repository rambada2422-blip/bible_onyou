"""Render the silent EX09 ending with Python 3.11+, Pillow, NumPy, SciPy and FFmpeg."""
import argparse
from functools import lru_cache
from math import ceil, pi, sin
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

from procession import CROWD, FAMILY, LIVESTOCK, FPS, FRAMES, H, W, family_paint, framing
from rig import FIGURES
from walk import POSES, thumbnail

HERE = Path(__file__).resolve().parent
SS = family_paint.SS
TAU = 2*pi


@lru_cache
def night_table(tone, distant):
    # Indigo in reflected shadows, warm highlights from the pass. Vary the
    # fabric grade by household, and thin its contrast at atmospheric distance.
    table = []
    for channel, (black, high, shift) in enumerate(zip(
            (12, 18, 37), (214, 172, 140), (tone, tone*.32, -tone*.66))):
        if distant:
            black += (26, 18, 12)[channel]
            high += (4, -4, -6)[channel]
        for value in range(256):
            u = value/255
            table.append(round(black+(high-black)*u**1.13+shift*(.25+.75*u)))
    return table


def light_sprite(rgb, alpha, tone, distant, height):
    paint = rgb.convert('RGB').point(night_table(tone, distant))
    # A thin firelit edge on the top and on the side facing the pass.
    reach = max(1, round(height*.009))
    inset = Image.new('L', alpha.size)
    inset.paste(alpha, (-reach, reach))
    edge = ImageChops.subtract(alpha, inset).point(lambda n: round(n*.60))
    paint.paste((255, 199, 122), (0, 0), edge)
    return paint


@lru_cache(maxsize=650)
def crowd_sprite(actor, phase, height, leftward, tone, distant):
    rgba, sole = thumbnail(actor, phase, height, leftward, 0, 0)
    alpha = rgba.getchannel('A')
    return light_sprite(rgba, alpha, tone, distant, height), alpha, sole


def shadow(ground, alpha, x, top, root_x, root_y, high):
    # Inverse project the actual silhouette away from the fire. The contact
    # point does not move when its shadow length changes with depth.
    shear = max(-.82, min(.40, (root_x/SS-550)/280))
    flat = .16
    foot = root_y-top
    offset = min(0, int(shear*foot)-2)
    width = ceil(alpha.width+abs(shear)*foot)+4
    height = max(2, ceil(flat*foot)+2)
    projected = alpha.transform((width, height), Image.Transform.AFFINE,
                                (1, -shear/flat, offset, 0, -1/flat, foot),
                                Image.Resampling.BILINEAR)
    if high > 28:
        projected = projected.filter(ImageFilter.GaussianBlur(max(.6, high*.011)))
    projected = projected.point(lambda n: round(n*.48))
    ground.paste((39, 30, 57), (x+offset, root_y), projected)


class Valley:
    def __init__(self):
        self.plate = Image.open(HERE/'valley.jpg').convert('RGB')
        assert self.plate.size == (W*SS, H*SS)
        self.art = family_paint.load_paint()
        # Two witnesses on the shoulder of the road, cut from this painting.
        # They enter the depth sort with the travelers, so passing feet can be
        # seen first in front of a stone and then behind it.
        outline = [(386,390), (388,387), (392,383), (397,382), (400,381),
                   (403,380), (406,382), (413,381), (416,384), (417,388),
                   (413,389), (405,390), (400,389), (392,391)]
        mask = Image.new('L', self.plate.size)
        ImageDraw.Draw(mask).polygon([(x*SS, y*SS) for x,y in outline], fill=255)
        box = mask.getbbox()
        cut = self.plate.crop(box).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        alpha = mask.crop(box).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        self.rocks = []
        for x, y, width in ((377, 350, 36), (536, 268, 19)):
            size = (width*SS, round(width*SS*cut.height/cut.width))
            self.rocks.append((round(y*SS), cut.resize(size, Image.Resampling.LANCZOS),
                               alpha.resize(size, Image.Resampling.LANCZOS),
                               round((x-width/2)*SS), y*SS-size[1]))
        # The inside file runs behind the painted cliff until it clears its foot.
        edge = [(0,102), (16,117), (31,145), (42,177), (57,194), (77,200),
                (87,219), (92,249), (105,243), (114,247), (124,269), (133,283),
                (145,286), (154,294), (175,299), (175,307), (0,314)]
        cover = Image.new('L', self.plate.size)
        ImageDraw.Draw(cover).polygon([(x*SS,y*SS) for x,y in edge], fill=255)
        box = cover.getbbox()
        self.cliff = (302*SS, self.plate.crop(box), cover.crop(box), *box[:2])
        self.twilight = [round(255*(v/255)**power)
                         for power in (1.095, 1.075, 1.015) for v in range(256)]
        self.flame_box = tuple(n*SS for n in (501, 0, 599, 215))
        self.flame = self.plate.crop(self.flame_box)

    def fire(self, img, t):
        # Advect the brushstrokes up the pillar. Deformation dies out at its
        # base and at the outside of the mesh, so the surrounding pass is fixed.
        w, h = self.flame.size
        xs = list(range(0, w, 8)) + [w]
        ys = list(range(0, h, 10)) + [h]
        def flow(x, y):
            rise = 1-y/h
            envelope = sin(pi*x/w)**3 * min(1., rise*11) * min(1., y/28)
            dx = (4.6*sin(13*rise-2.65*t)+2.8*sin(29*rise-3.55*t+.5))*envelope
            dy = (3.8*sin(21*rise-2.45*t)+2*sin(32*rise-2.95*t))*envelope
            return x+dx, y+dy

        points = {(x,y): flow(x,y) for x in xs for y in ys}
        mesh = []
        for a,b in zip(xs,xs[1:]):
            for c,d in zip(ys,ys[1:]):
                mesh.append(((a,c,b,d), (*points[a,c], *points[a,d], *points[b,d], *points[b,c])))
        fire = self.flame.transform((w,h), Image.Transform.MESH, mesh, Image.Resampling.BILINEAR)
        img.paste(fire, self.flame_box[:2])

    def frame(self, n):
        t = n/FPS
        ground = self.plate.copy()
        self.fire(ground, t)
        layers = [self.cliff, *self.rocks]
        for actor in CROWD:
            place = actor.place(t)
            if place is None:
                continue
            x, y, h, leftward = place
            if x < -h or x > W+h or y-h > H:
                continue
            height = max(2, round(h*SS))
            phase = int((actor.phase+t*actor.cycle)*POSES) % POSES
            if h < 18:
                phase = phase//3*3
            paint, alpha, sole = crowd_sprite(actor.actor, phase, height, leftward,
                                              actor.tone, h < 20)
            cx, cy = round(x*SS), round(y*SS)
            px, py = cx-paint.width//2, cy-sole
            layers.append((cy, paint, alpha, px, py))
            if h > 7:
                shadow(ground, alpha, px, py, cx, cy, height)
        for actor in (*FAMILY, *LIVESTOCK):
            sprite = family_paint.Sprite(actor, FIGURES[actor.kind], t)
            rgb, alpha = sprite.paint(self.art[actor.kind])
            x, y = actor.ground(t)
            cx, cy = round(x*SS), round(y*SS)
            high = actor.size(t)*SS
            paint = light_sprite(rgb, alpha, 0, False, high)
            shadow(ground, alpha, sprite.left, sprite.top, cx, cy, high)
            for fx, fy, lift, _ in sprite.feet:
                pen = ImageDraw.Draw(ground, 'RGBA')
                radius = max(1.5, .021*high)
                sx, sy = fx*SS, fy*SS
                pen.ellipse((sx-radius, sy-.23*radius, sx+radius, sy+.23*radius),
                            fill=(34, 26, 45, round(80*(1-lift)**3)))
            layers.append((cy, paint, alpha, sprite.left, sprite.top))
        for _, paint, alpha, x, y in sorted(layers, key=lambda row: row[0]):
            ground.paste(paint, (x,y), alpha)
        window = tuple(v*SS for v in framing(t))
        return ground.resize((W, H), Image.Resampling.LANCZOS, box=window).point(self.twilight)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=HERE/'shot.mp4')
    parser.add_argument('--still', type=int, choices=range(FRAMES), metavar='0..143')
    args = parser.parse_args()
    shot = Valley()
    if args.still is not None:
        if args.output.suffix.lower() not in {'.jpg', '.png'}:
            parser.error('use --output frame.png with --still')
        shot.frame(args.still).save(args.output)
        return
    with TemporaryDirectory(dir=args.output.resolve().parent) as tmp:
        encoded = Path(tmp)/'shot.mp4'
        cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
               '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264',
               '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
               str(encoded)]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
            try:
                for n in range(FRAMES):
                    encoder.stdin.write(shot.frame(n).tobytes())
            finally:
                encoder.stdin.close()
        if encoder.returncode:
            raise SystemExit(encoder.returncode)
        encoded.replace(args.output)


if __name__ == '__main__':
    main()
