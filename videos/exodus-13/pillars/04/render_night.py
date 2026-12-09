"""Render the silent EX09-04 night cut with Pillow, NumPy and FFmpeg."""
import argparse
import math
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageFilter

from fire import BASE, flicker, pillar
from terrain import HERE, SIZE, Terrain

# The same painted pieces and planted-foot animation as EX09-03.
sys.path.insert(0, str(HERE.parents[2] / "exodus-12/departure/03"))
from render import FIGURES, SS, Sprite, load_paint
from scene import FPS, FRAMES

COMPARISON_TIME = 3.0

# The blocking is pinned to EX09-03 bd8861b so this branch renders on its own.
@dataclass(frozen=True)
class Walker:
    kind: str
    x: float          # sole position at the comparison time
    y: float
    height: float
    speed: float      # horizontal pixels per second at the comparison time
    period: float     # ground plants of the same foot, in seconds
    phase: float
    tint: float = 0.0

    def ground(self, t):
        elapsed = t - COMPARISON_TIME
        # Perspective slows the projected walk toward the bend. footfall()
        # also samples outside the cut to find the previous and next plants.
        dx = self.speed * elapsed / (1 + .047 * elapsed)
        return self.x + dx, self.y - .365 * dx

    def size(self, t):
        return self.height * (self.ground(t)[1] - 205) / (self.y - 205)


# The road ahead of the family stays empty all the way to the pillar.
WALKERS = (
    Walker('mother', 425, 357, 99, 25.5, 1.17, .71),
    Walker('adult', 315, 393, 122, 32.5, 1.27, .08),
    Walker('child', 370, 387, 78, 31.2, .91, .36),
    Walker('ox', 225, 452, 85, 31, 1.32, .16),
    Walker('sheep', 112, 473, 47, 20, 1.04, .65),
    Walker('sheep', 47, 496, 42, 31, .97, .25, -.05),
    Walker('elder', 39, 448, 133, 33, 1.28, .83),
    Walker('traveler', -78, 498, 152, 40, 1.19, .39),
    Walker('sheep', -86, 523, 53, 40, 1.05, .83, .05),
)


def firelight(im, height, strength):
    rgba = np.asarray(im).astype('f')
    rgb, alpha = rgba[:,:,:3], rgba[:,:,3]/255
    # Light coming from upper right is intercepted by folds and silhouette edges.
    offset = max(1,round(height*.018))
    inset = np.pad(alpha, ((offset,0),(0,offset)))
    rim = np.maximum(0, alpha-inset[:-offset,offset:]) * strength
    side = np.linspace(0,1,im.width)[None,:,None]
    key = (.11+.72*side**1.6)*strength
    ambient = rgb*[.29,.34,.48]+[7,8,13]
    lit = ambient + key*(rgb*[.57,.36,.12]+[10,5,2])
    lit += rim[:,:,None]*[101,64,26]
    rgba[:,:,:3] = np.clip(lit,0,255)
    return Image.fromarray(rgba.astype('uint8'))


def projected_shadow(shadows, alpha, sprite, x, y, height):
    """Project the silhouette onto the sloping plane through the two planted feet."""
    dx = (x-BASE[0]) / 400 * .66
    dy = .13 + max(0, y-BASE[1]) / 920
    contacts = []
    for fx, fy, lift, _ in sprite.feet:
        clearance = height * (.058 if sprite.fig.animal else .042) * lift
        contacts.append((fx*SS-sprite.left, fy*SS+clearance-sprite.top))
    contacts.sort()
    foot_x, foot_y = np.array(contacts).T
    left = math.floor(min(0, dx*alpha.height)) - 2
    right = math.ceil(alpha.width + max(0, dx*alpha.height)) + 2
    top = math.floor(min(foot_y)) - 2
    bottom = math.ceil(max(foot_y) + dy*alpha.height) + 2
    edges = np.unique(np.r_[left, foot_x.astype(int), right])
    mesh = []
    for a, b in zip(edges, edges[1:]):
        quad = []
        for u, v in ((a,top), (a,bottom), (b,bottom), (b,top)):
            floor = np.interp(u, foot_x, foot_y)
            above = (v-floor)/dy
            quad.extend((u-dx*above, floor-above))
        mesh.append(((a-left, 0, b-left, bottom-top), quad))
    flat = alpha.transform((right-left, bottom-top), Image.Transform.MESH, mesh,
                           Image.Resampling.BILINEAR)
    flat = flat.filter(ImageFilter.GaussianBlur(max(.55, height*.008)))
    flat = flat.point(lambda a: round(a*.54))
    ox, oy = sprite.left+left, sprite.top+top
    box = (ox, oy, ox+flat.width, oy+flat.height)
    shadows.paste(ImageChops.lighter(shadows.crop(box), flat), (ox,oy))


class Shot:
    def __init__(self):
        self.terrain = Terrain()
        self.art = load_paint()

    def frame(self, n):
        t = n / FPS
        strength = flicker(t)
        ground = self.terrain.at(strength)
        flame, origin = pillar(t)
        ground.paste(flame, origin, flame)
        working_size = (SIZE[0] * SS, SIZE[1] * SS)
        ground = ground.resize(working_size, Image.Resampling.LANCZOS)
        shadows = Image.new("L", working_size)
        layers = []
        for actor in sorted(WALKERS, key=lambda a: a.ground(t)[1]):
            sprite = Sprite(actor, FIGURES[actor.kind], t)
            if sprite.left + sprite.image.width <= 0:
                continue
            rgb, alpha = sprite.paint(self.art[actor.kind])
            x, y = actor.ground(t)
            h = actor.size(t) * SS
            projected_shadow(shadows, alpha, sprite, x, y, h)
            rgb.putalpha(alpha)
            layers.append((firelight(rgb, h, strength), (sprite.left, sprite.top)))
        ground.paste((23, 22, 39), (0, 0, *working_size), shadows)
        for layer, pos in layers:
            ground.paste(layer, pos, layer)
        return ground.resize(SIZE, Image.Resampling.LANCZOS)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--frame", type=int, choices=range(FRAMES), metavar="0..143")
    parser.add_argument("--output", type=Path)
    opts = parser.parse_args()
    shot = Shot()
    if opts.frame is not None:
        shot.frame(opts.frame).save(opts.output or HERE / f"frame-{opts.frame:03}.png")
        return

    target = opts.output or HERE / "shot.mp4"
    with tempfile.TemporaryDirectory(dir=target.parent) as temp:
        movie = Path(temp) / "shot.mp4"
        args = [
            "ffmpeg", "-loglevel", "error", "-f", "rawvideo", "-pixel_format", "rgb24",
            "-video_size", "768x512", "-framerate", str(FPS), "-i", "pipe:0", "-an",
            "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-pix_fmt", "yuv420p",
            "-movflags", "+faststart", str(movie),
        ]
        with subprocess.Popen(args, stdin=subprocess.PIPE) as encoder:
            try:
                for n in range(FRAMES):
                    encoder.stdin.write(shot.frame(n).tobytes())
            finally:
                encoder.stdin.close()
        if encoder.returncode:
            raise subprocess.CalledProcessError(encoder.returncode, args)
        movie.replace(target)


if __name__ == "__main__":
    main()
