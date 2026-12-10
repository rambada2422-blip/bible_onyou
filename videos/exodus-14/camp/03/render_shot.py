"""Render the 12–18 s reaction shot. Frame zero is the cut from the chariots."""
import argparse
from dataclasses import dataclass
import math
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageDraw

from faces import turn

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / 'exodus-12/departure/03'))
from render import FIGURES, SS, Piece, Sprite, load_paint
from scene import FPS, FRAMES, ease

SIZE = (768, 512)
ART = HERE / 'art'


def ramp(t, a, b):
    return ease((t-a)/(b-a))


@dataclass(frozen=True)
class Actor:
    kind: str
    x: float          # centre of stance at the final plant
    y: float
    height: float
    speed: float
    period: float
    stop: float
    look_back: float  # first turn to the chariot; negative means already turned
    look_ahead: float # first turn towards Moses
    tint: float = 0

    @property
    def phase(self):
        # The final gait frame is double support for both sandalled feet.
        return .55 - self.stop/self.period

    def ground(self, t):
        # Brake through the last stride. Plant positions sample this same path.
        remaining = max(0, self.stop-t)
        brake = .38
        distance = self.speed * (remaining**2/(2*brake) if remaining < brake else remaining-brake/2)
        return self.x-distance, self.y+distance*.044

    def size(self, t):
        return self.height

    def gaze(self, t):
        back = ramp(t, self.look_back, self.look_back+.46)
        ahead = ramp(t, self.look_ahead, self.look_ahead+.62)
        return 1 - 2*back + 2*ahead

    def alarm(self, t):
        catch = ramp(t, self.stop-.37, self.stop+.13)
        settle = ramp(t, self.look_ahead+.12, self.look_ahead+.91)
        return catch*(1-.69*settle)


PEOPLE = (
    Actor('adult',    133, 492, 351, 54, 1.03,  19/24, -.8,  3.05),
    Actor('mother',   302, 449, 262, 38, 1.13,  48/24, 1.00, 3.83),
    Actor('child',    386, 441, 167, 36,  .86,  58/24, 1.39, 4.07),
    Actor('elder',    471, 352, 184, 25, 1.19,  85/24, 2.47, 4.67),
    Actor('traveler', 552, 336, 164, 21, 1.10,  95/24, 2.90, 4.98),
)
LIVESTOCK = (
    Actor('ox',    213, 288, 33, 5, 1.47, 4.8, 0, 0),
    Actor('sheep', 232, 279, 19, 4, 1.10, 4.6, 0, 0),
)


@dataclass(frozen=True)
class Neck:
    # Collar, replacement head width and height in the EX08 rig coordinates.
    x: int
    y: int
    width: int
    height: int
    cut: tuple


NECKS = {
    'adult': Neck(217, 48, 40, 45, ((178, 0), (250, 0), (249, 51), (223, 49), (213, 44), (207, 41), (195, 39), (186, 44))),
    'mother': Neck(130, 105, 64, 75, ((69, 12), (171, 12), (168, 107), (141, 105), (132, 100), (121, 100), (107, 105), (90, 103), (74, 96))),
    'child': Neck(564, 85, 47, 53, ((534, 28), (597, 28), (591, 81), (575, 85), (564, 81), (556, 77), (538, 79))),
    'elder': Neck(399, 96, 75, 78, ((350, 13), (441, 13), (441, 100), (429, 101), (415, 96), (401, 92), (385, 91), (369, 96), (353, 91))),
    'traveler': Neck(651, 112, 48, 57, ((628, 53), (683, 53), (681, 110), (661, 109), (649, 106), (637, 111), (627, 114))),
}


class Body:
    def __init__(self, kind, original):
        self.kind = kind
        self.neck = neck = NECKS[kind]
        paint, self.legs = original
        l, t, r, b = paint.box
        pad = 32 if kind == 'adult' else 9
        self.left, self.top = math.floor(l-pad), math.floor(min(t, neck.y-neck.height)-12)
        self.right, self.bottom = math.ceil(r+pad), math.ceil(b+3)
        size = (2*(self.right-self.left), 2*(self.bottom-self.top))
        self.torso = Image.new('RGBA', size)
        self.torso.alpha_composite(paint.pixels.convert('RGBA'), self.local(l, t))
        pen = ImageDraw.Draw(self.torso)
        pen.polygon([self.local(x, y) for x, y in neck.cut], fill=(0, 0, 0, 0))
        if kind == 'adult':
            # The unladen arm is behind the tunic. Let it catch the family's
            # attention while the other hand keeps its grip on the bowl sling.
            region = [(228, 95), (235, 94), (264, 104), (267, 165),
                      (245, 165), (245, 142), (232, 121), (228, 111)]
            polygon = [self.local(x, y) for x, y in region]
            mask = Image.new('L', size)
            ImageDraw.Draw(mask).polygon(polygon, fill=255)
            self.arm = Image.new('RGBA', size)
            self.arm.paste(self.torso, mask=mask)
            pen.polygon(polygon, fill=(0, 0, 0, 0))

    def local(self, x, y):
        return round(2*(x-self.left)), round(2*(y-self.top))

    def paint(self, actor, t):
        fear, gaze = actor.alarm(t), actor.gaze(t)
        torso = self.torso.copy()
        if self.kind == 'adult':
            # A sharp lift, then a slower reach as he turns to Moses.
            reach = ramp(t, actor.look_ahead-.11, actor.look_ahead+.43)
            angle = 29*fear + 34*reach + 4*math.sin(6*t)*(1-ramp(t, .2, .8))
            arm = self.arm.rotate(angle, Image.Resampling.BICUBIC, center=self.local(232, 96))
            arm.alpha_composite(torso)
            torso = arm

        neck = self.neck
        step = round(12*gaze)
        head = turn(self.kind, step)
        # A frontal view is narrower than a full profile including the scarf.
        width = neck.width*(.85 + .15*abs(gaze))
        head = head.resize((round(2*width), 2*neck.height), Image.Resampling.LANCZOS)
        nod = 6.5*fear - 3*ramp(t, actor.look_ahead, actor.look_ahead+.7)
        head = head.rotate(nod*gaze, Image.Resampling.BICUBIC, expand=True)
        pivot = self.local(neck.x+neck.width*.045*gaze, neck.y+1)
        torso.alpha_composite(head, (pivot[0]-head.width//2, pivot[1]-head.height))

        # Transfer weight back from the waist. Cloth and collar rise on an
        # intake of breath, long after the actor's feet have come to rest.
        h = FIGURES[self.kind].height
        waist = self.local(0, self.bottom-.39*h)[1]
        left = -2*h*.041*fear
        rise = -2*h*(.013*fear + .0028*math.sin(3.3*t + actor.stop))
        # The mother catches her jar higher against her ribs. The boy follows
        # a beat later, drawing the folded clothes in under his chin.
        held = {'mother': (179, 173, 41, 61), 'child': (603, 102, 31, 28)}.get(self.kind)

        def source(x, y):
            weight = max(0, 1-y/waist)
            dx, dy = left*weight, rise*weight
            if held:
                cx, cy, rx, ry = held
                u = ((x/2+self.left)-cx)/rx
                v = ((y/2+self.top)-cy)/ry
                gather = math.exp(-.65*(u*u+v*v))*fear
                dx -= 2*h*.025*gather
                dy -= 2*h*.051*gather
            return x-dx, y-dy

        rows = np.linspace(0, torso.height, 20).round().astype(int)
        cols = np.linspace(0, torso.width, 12 if held else 2).round().astype(int)
        mesh = []
        for y0, y1 in zip(rows, rows[1:]):
            for x0, x1 in zip(cols, cols[1:]):
                quad = (*source(x0, y0), *source(x0, y1), *source(x1, y1), *source(x1, y0))
                mesh.append(((x0, y0, x1, y1), quad))
        torso = torso.convert('RGBa').transform(torso.size, Image.Transform.MESH, mesh,
                                                 Image.Resampling.BILINEAR)
        return Piece(torso, (self.left, self.top, self.right, self.bottom)), self.legs


class Shot:
    def __init__(self):
        with Image.open(ART / 'shore.jpg') as plate:
            self.plate = plate.convert('RGB').resize((SIZE[0]*SS, SIZE[1]*SS), Image.Resampling.LANCZOS)
        self.art = load_paint()
        self.bodies = {a.kind: Body(a.kind, self.art[a.kind]) for a in PEOPLE}

    def frame(self, n):
        t = n/FPS
        frame = self.plate.copy()
        # Small wave motion only inside the water, clear of the land and Moses.
        box = (760, 392, 1256, 442)
        sea = self.plate.crop(box)
        rows = []
        for y in range(0, 50, 5):
            for x in range(0, sea.width, 16):
                x1 = min(sea.width, x+16)
                def sample(u, v):
                    weight = math.sin(math.pi*u/sea.width)*math.sin(math.pi*v/50)
                    return u + weight*2*math.sin(t*1.8+v*.36), v + weight*.8*math.cos(t*2+u*.05)
                rows.append(((x, y, x1, y+5), (*sample(x,y), *sample(x,y+5),
                                                *sample(x1,y+5), *sample(x1,y))))
        frame.paste(sea.transform(sea.size, Image.Transform.MESH, rows, Image.Resampling.BILINEAR), box)

        layers = []
        for actor in sorted((*PEOPLE, *LIVESTOCK), key=lambda a: a.y):
            gait = min(t, actor.stop)
            sprite = Sprite(actor, FIGURES[actor.kind], gait)
            if actor.kind in self.bodies:
                # Widen the base of support. Each correction is constant for
                # the whole stride, so a planted sole remains fixed in the sand.
                sprite.feet = [(x + actor.height*(-.049 if leg.far else .049), y, lift, q)
                               for leg, (x,y,lift,q) in zip(sprite.fig.legs, sprite.feet)]
                paint = self.bodies[actor.kind].paint(actor, t)
            else:
                paint = self.art[actor.kind]
            rgb, alpha = sprite.paint(paint)
            sprite.shadow(frame, alpha)
            layers.append((rgb, (sprite.left, sprite.top), alpha))
        for rgb, xy, alpha in layers:
            frame.paste(rgb, xy, alpha)
        return frame.resize(SIZE, Image.Resampling.LANCZOS)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--frame', type=int, choices=range(FRAMES), metavar='0..143')
    parser.add_argument('output', type=Path, nargs='?')
    args = parser.parse_args()
    if args.frame is not None and (args.output is None or args.output.suffix.lower() != '.png'):
        parser.error('--frame requires an output PNG path')
    output = args.output or HERE/'shot.mp4'
    shot = Shot()
    if args.frame is not None:
        shot.frame(args.frame).save(output)
        return
    with TemporaryDirectory(dir=output.parent) as tmp:
        encoded = Path(tmp)/'shot.mp4'
        command = ['ffmpeg', '-v', 'error', '-f', 'rawvideo', '-pixel_format', 'rgb24',
                   '-video_size', '768x512', '-framerate', str(FPS), '-i', 'pipe:0', '-an',
                   '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p',
                   '-vf', 'scale=out_color_matrix=bt709', '-colorspace', 'bt709',
                   '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart',
                   str(encoded)]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as enc:
            for n in range(FRAMES):
                enc.stdin.write(shot.frame(n).tobytes())
            enc.stdin.close()
            if enc.wait():
                raise RuntimeError('FFmpeg encoding failed')
        encoded.replace(output)


if __name__ == '__main__':
    main()
