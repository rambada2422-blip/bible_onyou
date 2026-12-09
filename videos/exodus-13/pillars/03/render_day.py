"""Render EX09-03 at 24 fps, using the EX08 family's painted walking rigs."""
import math
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
DEPARTURE = HERE.parents[2] / 'exodus-12/departure/03'
sys.path.insert(0, str(DEPARTURE))
from render import FIGURES, SS, Sprite, load_paint
from scene import FPS, FRAMES

SIZE = (768, 512)
PILLAR_BASE = (553, 230)
COMPARISON_TIME = 3.0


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


class Cloud:
    def __init__(self):
        # Local image space in final-frame pixels. The painted vapor touches
        # ground at (48, 201); keep that point fixed while the billows turn.
        self.width = 106
        self.height = 202
        self.pixel_size = (self.width * SS, self.height * SS)
        with Image.open(HERE / 'art/cloud.png') as source:
            self.paint = source.convert('RGBa').resize(self.pixel_size, Image.Resampling.LANCZOS)

    def draw(self, frame, t):
        mesh = []
        w, h = self.pixel_size

        def source_point(x, y):
            u, v = x / w, y / h
            free = max(0, 1 - v) ** .65
            # Upper lobes breathe sideways and rise at different rates; the
            # anchored foot and the horizon stay registered to the night shot.
            drift = 2.4 * math.sin(t * .83 + 5.1 * v) + 1.5 * math.sin(t * .51 - 12 * v)
            swell = 3.2 * (u - .5) * math.sin(t * .74 + 11 * v)
            rise = 1.8 * math.sin(t * .96 - 8 * v + 2.2 * u)
            return x + SS * free * (drift + swell), y + SS * free * rise

        for top in range(0, h, 12):
            bottom = min(top + 12, h)
            for left in range(0, w, 24):
                right = min(left + 24, w)
                quad = []
                for x, y in ((left, top), (left, bottom), (right, bottom), (right, top)):
                    quad.extend(source_point(x, y))
                mesh.append(((left, top, right, bottom), quad))
        cloud = self.paint.transform((w, h), Image.Transform.MESH, mesh,
                                     Image.Resampling.BICUBIC).convert('RGBA')
        bx, by = PILLAR_BASE
        frame.paste(cloud, ((bx - 48) * SS, (by - 201) * SS), cloud)


def landscape():
    with Image.open(HERE / 'art/wilderness.jpg') as image:
        ground = image.convert('RGB').resize((SIZE[0] * SS, SIZE[1] * SS),
                                             Image.Resampling.LANCZOS)
    # Cool reflected light in the cloud shadow ties the mist to the far sand.
    shadow = Image.new('L', ground.size)
    bx, by = PILLAR_BASE
    polygon = [(bx-9, by), (bx+2, by-2), (bx+54, by-1), (bx+62, by+1),
               (bx+26, by+3), (bx+4, by+2)]
    ImageDraw.Draw(shadow).polygon([(x*SS, y*SS) for x, y in polygon], fill=80)
    shadow = shadow.filter(ImageFilter.GaussianBlur(1.6 * SS))
    ground.paste((122, 131, 145), (0, 0, *ground.size), shadow)
    return ground


class Shot:
    def __init__(self):
        self.ground = landscape()
        self.cloud = Cloud()
        self.art = load_paint()

    def frame(self, n):
        t = n / FPS
        frame = self.ground.copy()
        self.cloud.draw(frame, t)
        layers = []
        for actor in sorted(WALKERS, key=lambda walker: walker.ground(t)[1]):
            sprite = Sprite(actor, FIGURES[actor.kind], t)
            if sprite.left + sprite.image.width <= 0:
                continue
            rgb, mask = sprite.paint(self.art[actor.kind])
            sprite.shadow(frame, mask)
            layers.append((rgb, (sprite.left, sprite.top), mask))
        for rgb, xy, mask in layers:
            frame.paste(rgb, xy, mask)
        return frame.resize(SIZE, Image.Resampling.LANCZOS)


def render():
    shot = Shot()
    with tempfile.TemporaryDirectory(dir=HERE) as directory:
        movie = Path(directory) / 'shot.mp4'
        args = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo',
                '-pixel_format', 'rgb24', '-video_size', '768x512', '-framerate', str(FPS),
                '-i', '-', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
                '-preset', 'slow', '-crf', '16', '-movflags', '+faststart', str(movie)]
        with subprocess.Popen(args, stdin=subprocess.PIPE) as encoder:
            try:
                for n in range(FRAMES):
                    encoder.stdin.write(shot.frame(n).tobytes())
            finally:
                encoder.stdin.close()
        if encoder.returncode:
            raise subprocess.CalledProcessError(encoder.returncode, args)
        movie.replace(HERE / 'shot.mp4')


if __name__ == '__main__':
    render()
