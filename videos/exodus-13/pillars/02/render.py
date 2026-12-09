"""Render the six-second Etham shot. Python 3.10+, Pillow, NumPy, FFmpeg/libx264."""

import argparse
import math
import subprocess
from functools import cache
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from arrivals import draw_arrivals

ROOT = Path(__file__).resolve().parent
ART = ROOT / "art"
SIZE = (768, 512)
SS = 2
FPS = 24
FRAMES = 144
POLE_FOOT = (232, 456)
PEG = (744, 451)


def ease(a, b, x):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def haul(t):
    # The first haul takes up slack. After a short hold, the second seats
    # the corner. The ripple travels after the hands instead of leading them.
    return .57 * ease(.38, 2.46, t) + .43 * ease(2.88, 4.84, t)


class Pose:
    def __init__(self, t):
        self.t = t
        self.load = haul(t)
        self.spread = haul(t - .20)
        self.brace = .74 * ease(.05, 1.65, t) + .26 * ease(2.85, 4.35, t)
        self.stay = 17 * (1 - self.brace) + .65 * math.sin(t * 3.1)

    def fabric(self, x, y):
        u = np.clip((x - 232) / 258, 0, 1)
        pinned = np.exp(-((x - 232) / 98) ** 2)
        belly = np.sin(u * math.pi)
        slack = 1 - self.spread
        dx = self.stay * pinned - 84 * ease(0, 1, u) * slack
        fold = np.sin(u * 5 * math.pi + (y - 150) * .026)
        dy = slack * (88 * u + 64 * belly + 12 * belly * fold)
        # A free hem flutters more than the reinforced ridge or the tied tab.
        traveling = np.sin(9 * u - self.t * 4.6 + (y - 150) * .016)
        dy += belly * (1.4 + 4 * slack) * traveling
        dy += (1 - self.brace) * pinned * 3
        return x + dx, y + dy

    def holder(self, x, y):
        # The hand centers and the shaft follow the same pivot at the foot.
        above = np.clip((POLE_FOOT[1] - y) / (POLE_FOOT[1] - 95), 0, 1)
        grip = ease(163, 216, x)
        dx = above * self.stay * (.60 + .40 * grip)
        dy = (1 - grip) * above * (3.2 * (1 - self.brace) + .85 * math.sin(self.t * 2.9))
        return x + dx, y + dy

    def puller(self, x, y):
        above = 1 - ease(317, 491, y)
        hand = 1 - ease(610, 664, x)
        torso = 1 - ease(334, 488, y)
        dx = -(1 - self.load) * (32 * torso + 34 * hand * above)
        dy = (1 - self.load) * above * (4.5 - 17 * hand)
        breath = math.sin(self.t * 3.6)
        dx += .85 * breath * above
        dy += 1.05 * breath * torso
        return x + dx, y + dy

    def roof_point(self, x, y):
        return self.fabric(14 + x * .318, -1 + y * .30)

    def hand(self, x, y):
        return self.puller(326 + x * .27, 221.5 + y * .27)


@cache
def paint(name, crop):
    # Premultiplication avoids pale fringes when the illustrated cutouts flex.
    im = Image.open(ART / name).convert("RGBA")
    return im.crop(crop).convert("RGBa")


@cache
def grid(bounds, pitch):
    left, top, right, bottom = bounds
    xs = np.r_[np.arange(left, right, pitch), right] * SS
    ys = np.r_[np.arange(top, bottom, pitch), bottom] * SS
    xx, yy = np.meshgrid(xs / SS, ys / SS)
    boxes = [(int(l - xs[0]), int(t - ys[0]), int(r - xs[0]), int(b - ys[0]))
             for t, b in zip(ys, ys[1:]) for l, r in zip(xs, xs[1:])]
    return xx, yy, boxes


def painted_layer(name, crop, origin, scale, warp, bounds, pitch):
    """Inverse-map a regular screen mesh into the painted reference pose."""
    xx, yy, boxes = grid(bounds, pitch)
    x, y = xx.copy(), yy.copy()
    for _ in range(16):
        fx, fy = warp(x, y)
        x += xx - fx
        y += yy - fy
    uv = np.stack(((x - origin[0]) / scale[0] - crop[0],
                   (y - origin[1]) / scale[1] - crop[1]), axis=-1)
    corners = np.concatenate((uv[:-1, :-1], uv[1:, :-1],
                              uv[1:, 1:], uv[:-1, 1:]), axis=2)
    mesh = list(zip(boxes, corners.reshape(-1, 8).tolist()))
    l, t, r, b = bounds
    im = paint(name, crop).transform(((r-l)*SS, (b-t)*SS), Image.Transform.MESH,
                                     mesh, Image.Resampling.BICUBIC).convert("RGBA")
    return im, (l * SS, t * SS)


def pixels(point):
    return tuple(round(float(v) * SS) for v in point)


def stroke(draw, points, fill, width):
    draw.line([pixels(p) for p in points], fill=fill, width=max(1, round(width*SS)),
              joint="curve")


def timber(draw, top, bottom, width):
    """Sunlit peeled wood, a dark edge, and irregular grain along the shaft."""
    x, y = top
    bx, by = bottom
    for offset, size, color in [(0, 1, "#503829"), (-.09, .72, "#936847"),
                                (-.24, .28, "#d5ac78"), (.24, .11, "#6d4832")]:
        pts = []
        for u in np.linspace(0, 1, 31):
            grain = (.26 * math.sin(16 * u) + .19 * math.sin(39 * u)) * width / 6
            pts.append((x + (bx-x)*u + width*offset + grain, y + (by-y)*u))
        stroke(draw, pts, color, width*size)


def cord(draw, start, end, sag, width, twist=False):
    ax, ay = start
    bx, by = end
    length = math.hypot(bx-ax, by-ay) + 2 * abs(sag)
    u = np.linspace(0, 1, max(8, math.ceil(length / 1.3)))
    x = ax + (bx - ax) * u
    y = ay + (by - ay) * u + 4 * sag * u * (1 - u)
    stroke(draw, zip(x, y), "#553e2c", width)
    nx, ny = np.gradient(y), -np.gradient(x)
    norm = np.maximum(.01, np.hypot(nx, ny))
    nx, ny = nx / norm, ny / norm
    stroke(draw, zip(x + .13*width*nx, y + .13*width*ny), "#c49560", width*.52)
    if twist:
        lengths = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
        for i in np.searchsorted(lengths, np.arange(3, lengths[-1]-2, 5.1)):
            j = min(i + 1, len(x) - 1)
            stroke(draw, [(x[i] - .21*width*nx[i], y[i] - .21*width*ny[i]),
                          (x[j] + .25*width*nx[j], y[j] + .25*width*ny[j])],
                   "#e7c596", .81)


def stake(draw, knot, size):
    x, y = knot
    timber(draw, (x + 2.3*size, y - 6.2*size), (x - 6*size, y + 18*size), 6.2*size)
    for offset in (-1.6, .3, 2):
        stroke(draw, [(x-2.8*size, y+offset*size), (x+2.8*size, y+(offset+1)*size)],
               "#d6ba8a", size)


@cache
def ground():
    return Image.open(ART / "clearing.jpg").convert("RGB")


def ground_shadows(frame, pose, holder, puller):
    shadow = Image.new("L", frame.size)
    pen = ImageDraw.Draw(shadow)
    tip_x, _ = pose.roof_point(1490, 681)
    # Project the near and far eaves onto the ground. The opening widens
    # across the clearing as the right-hand end is hauled out.
    pen.polygon([pixels(p) for p in [(62, 355), (190, 329),
                 (tip_x-40, 355), (tip_x+72, 427), (277, 450), (97, 437)]], fill=80)
    shadow = shadow.filter(ImageFilter.GaussianBlur(4.2 * SS))
    frame.paste((78, 66, 76), (0, 0, *frame.size), shadow)

    for (im, (sx, sy)), base in [(holder, 454), (puller, 491)]:
        alpha = im.getchannel("A")
        foot = base * SS - sy
        flat, skew = .125, .43
        w = math.ceil(alpha.width + skew * foot)
        h = math.ceil(alpha.height * flat)
        cast = alpha.transform((w, h), Image.Transform.AFFINE,
                               (1, -skew/flat, 0, 0, -1/flat, foot),
                               Image.Resampling.BILINEAR)
        cast = cast.filter(ImageFilter.GaussianBlur(1.8*SS)).point(lambda v: round(v*.35))
        frame.paste((78, 65, 72), (sx, base*SS, sx+w, base*SS+h), cast)


def shot(t):
    pose = Pose(t)
    frame = ground().copy()
    draw_arrivals(frame, t, SS)
    holder = painted_layer("workers.png", (0, 0, 750, 1024), (91.5, 198), (.255, .255),
                           pose.holder, (86, 193, 263, 461), 8)
    puller = painted_layer("workers.png", (775, 0, 1536, 1024), (326, 221.5), (.27, .27),
                           pose.puller, (495, 234, 748, 501), 6)
    cloth = painted_layer("canopy.png", (0, 181, 1536, 792), (14, -1), (.318, .30),
                          pose.fabric, (12, 50, 505, 338), 6)
    ground_shadows(frame, pose, holder, puller)
    d = ImageDraw.Draw(frame)
    ridge = pose.roof_point(687, 312)
    left = pose.roof_point(230, 730)
    far_left = pose.roof_point(45, 690)
    tab = pose.roof_point(1492, 680)
    lead, lower = pose.hand(935, 250), pose.hand(1053, 372)

    # Far stays and the rear support are under the weave. Only the front mast
    # passes through both of the holder's fists.
    timber(d, pose.roof_point(300, 320), (112, 355), 4.2)
    cord(d, far_left, (2, 322), 2.1, 1.8)
    cord(d, left, (22, 404), 2.3, 2.8)
    stake(d, (22, 404), .86)
    timber(d, ridge, POLE_FOOT, 6.8)
    for offset in range(0, 10, 2):
        stroke(d, [(ridge[0]-3.2, ridge[1]+3+offset),
                   (ridge[0]+3.1, ridge[1]+4.4+offset)], "#bd9865", 1.2)
    frame.paste(cloth[0], cloth[1], cloth[0])
    # Rope lies behind the fingers and stays threaded to the planted peg.
    cord(d, tab, lead, 28 * (1 - haul(t + .27)) + .55, 4.6, True)
    cord(d, lead, lower, 2.5 * (1 - pose.load), 4.3, True)
    cord(d, lower, PEG, 18 * (1 - pose.load) + 1.5, 3.8, True)
    for im, xy in (holder, puller):
        frame.paste(im, xy, im)
    stake(d, PEG, 1.15)
    # Short working tail lies in a loose loop beside the hitch.
    cord(d, (PEG[0], PEG[1]+3), (739, 470), 1.2, 2.7)
    loop = [(739, 470), (732, 473), (728, 476), (734, 478),
            (745, 478), (749, 475.8), (744, 474), (735, 476), (724, 479)]
    stroke(d, loop, "#79583d", 2.7)
    stroke(d, loop, "#ceab76", 1.15)
    return frame.resize(SIZE, Image.Resampling.LANCZOS)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--still", type=int, choices=range(FRAMES), metavar="0..143")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.still is not None:
        shot(args.still / FPS).save(args.output or f"frame-{args.still:03}.png")
        return
    target = args.output or ROOT / "shot.mp4"
    with TemporaryDirectory(dir=target.parent) as directory:
        temp = Path(directory) / "shot.mp4"
        cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo",
               "-pix_fmt", "rgb24", "-s", "768x512", "-r", str(FPS), "-i", "-", "-an",
               "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-threads", "3",
               "-vf", "scale=out_color_matrix=bt709", "-colorspace", "bt709",
               "-color_trc", "bt709", "-color_primaries", "bt709", "-pix_fmt", "yuv420p",
               "-movflags", "+faststart", str(temp)]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
            try:
                for n in range(FRAMES):
                    encoder.stdin.write(shot(n / FPS).tobytes())
            finally:
                encoder.stdin.close()
        if encoder.returncode:
            raise SystemExit(encoder.returncode)
        temp.replace(target)


if __name__ == "__main__":
    main()
