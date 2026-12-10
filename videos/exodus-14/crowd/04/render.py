"""Render the six-second EX11 junction with the painted EX08 walk rigs."""
import argparse
from importlib import import_module
from math import pi
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageDraw
from blocking import DISTANT, FAMILY, FPS, FRAMES, H, HERD, W, WALL, camera

HERE = Path(__file__).resolve().parent
DEPARTURE = HERE.parents[2] / 'exodus-12' / 'departure'
sys.path.extend(map(str, (DEPARTURE, DEPARTURE / '03')))
paint = import_module('03.render')
SS = paint.SS


def striped_cloth(body, kind):
    """Wrap an indigo band with two pale woven edges over the existing load.
    Coordinates are in the EX08 half-resolution family atlas. Retain its folds.
    """
    if kind == 'adult':
        border = [(136, 78), (154, 86), (172, 72), (183, 58),
                  (175, 85), (156, 101), (131, 92)]
        welts = [[(134, 80), (154, 89), (170, 77), (180, 64)],
                 [(132, 89), (155, 97), (173, 82), (177, 74)]]
    else:
        border = [(578, 87), (584, 84), (595, 114), (590, 117)]
        welts = [[(579, 88), (591, 116)], [(583, 85), (594, 113)]]
    pixels = body.pixels.convert('RGBA')
    x0, y0 = body.box[:2]

    def points(vertices):
        return [(round((x-x0)*2), round((y-y0)*2)) for x, y in vertices]

    band = Image.new('L', pixels.size)
    pen = ImageDraw.Draw(band)
    pen.polygon(points(border), fill=239)
    weave = pixels.convert('L').convert('RGB')
    table = [min(255, round(lo + val*gain)) for lo, gain in
             ((12, .20), (32, .29), (54, .34)) for val in range(256)]
    dyed = weave.point(table)
    thread = ImageDraw.Draw(dyed)
    for welt in welts:
        thread.line(points(welt), fill=(227, 198, 139), width=3)
    cloth = Image.composite(dyed, pixels.convert('RGB'), band)
    cloth.putalpha(pixels.getchannel('A'))
    return paint.Piece(cloth.convert('RGBa'), body.box)


def overdye(body, kind, dye):
    """Vary repeated garments by household while keeping the painted light."""
    rgba = body.pixels.convert('RGBA')
    rgb = np.asarray(rgba, dtype=float)[:, :, :3]
    red, green, blue = rgb.transpose(2, 0, 1)
    y = body.box[1] + np.arange(rgb.shape[0])[:, None]/2
    if kind == 'mother':  # just the blue skirt
        fabric = np.clip((blue-red+18)/22, 0, 1) * np.clip((y-250)/25, 0, 1)
    else:  # warm stripes in the elder's mantle, below his head
        fabric = np.clip((red-green-22)/24, 0, 1) * np.clip((y-105)/18, 0, 1)
    luminance = .30*red + .59*green + .11*blue
    weight = (.89*fabric)[:, :, None]
    dyed = rgb*(1-weight) + luminance[:, :, None]*np.array(dye)*weight
    cloth = Image.fromarray(dyed.clip(0,255).astype('uint8'))
    cloth.putalpha(rgba.getchannel('A'))
    return paint.Piece(cloth.convert('RGBa'), body.box)


# Each main stone has a distinctive shape or neighbour. X is the midline
# used for the head-of-file crossing, in the unpanned painting.
STONES = ((225, 472, .89), (378, 353, .68), (537, 284, .60))


def floor(plate):
    for x, y, scale in STONES:
        paint.stone(plate, x, y, scale)
    paint.stone(plate, 397, 354, .35)
    paint.stone(plate, 522, 284, .17)


class Water:
    """Ripple only the inside of the left wall. Its foot stays on the sand."""
    def __init__(self, plate):
        self.tile = plate.crop((0, 0, 680*SS, 250*SS))
        self.x = np.arange(0, 681, 17)*SS
        self.y = np.r_[np.arange(0, 250, 10), 250]*SS
        x, y = np.meshgrid(self.x/SS, self.y/SS)
        toe = np.interp(x, (0, 95, 240, 400, 570, 680), (244, 223, 196, 174, 150, 133))
        ridge = np.interp(x, (0, 150, 300, 440, 550, 680), (0, 0, 33, 85, 114, 133))
        depth = np.clip((toe-y)/np.maximum(1, toe-ridge), 0, 1)
        self.weight = np.sin(pi*depth)**1.15 * np.minimum(1, x/18) * (1-x/680)
        self.phase = y*.064 - x*.025
        self.rects = [(a,c,b,d) for c,d in zip(self.y,self.y[1:])
                      for a,b in zip(self.x,self.x[1:])]
        self.xx, self.yy = x*SS, y*SS

    def draw(self, plate, t):
        phase = self.phase
        dx = (1.9*np.sin(phase-2.3*t) + .9*np.sin(phase*1.8-3.1*t))*self.weight*SS
        dy = 1.8*np.cos(.72*phase-1.8*t)*self.weight*SS
        uv = np.stack((self.xx+dx, self.yy+dy), axis=-1)
        quads = np.concatenate((uv[:-1,:-1], uv[1:,:-1], uv[1:,1:], uv[:-1,1:]), axis=2)
        mesh = list(zip(self.rects, quads.reshape(-1,8).tolist()))
        water = self.tile.transform(self.tile.size, Image.Transform.MESH, mesh, Image.Resampling.BILINEAR)
        plate.paste(water, (0,0))


class Crossing:
    def __init__(self):
        with Image.open(HERE/'seabed.jpg') as img:
            self.plate = img.convert('RGB').resize((W*SS, H*SS), Image.Resampling.LANCZOS)
        floor(self.plate)
        self.water = Water(self.plate)
        self.art = paint.load_paint()
        self.marked = {k: (striped_cloth(self.art[k][0], k), self.art[k][1])
                       for k in ('adult', 'child')}

        self.households = {}
        for route, kind, dye in ((2, 'elder', (.72, .94, 1.08)),
                                 (1, 'elder', (.84, .98, .69)),
                                 (2, 'mother', (1.19, .87, .60)),
                                 (1, 'mother', (.86, 1.00, .71))):
            body, legs = self.art[kind]
            self.households[route, kind] = (overdye(body, kind, dye), legs)

    def frame(self, n):
        t = n/FPS
        ground = self.plate.copy()
        self.water.draw(ground, t)
        layers = []
        for walker in (*DISTANT, *WALL, *HERD, *FAMILY):
            x, y = walker.ground(t)
            height = walker.size(t)
            if x + height < 0 or y-height > H:
                continue
            actor = paint.Sprite(walker, paint.FIGURES[walker.kind], t)
            art = self.households.get((walker.route, walker.kind), self.art[walker.kind])
            if walker.marked:
                art = self.marked[walker.kind]
            rgb, alpha = actor.paint(art)
            actor.shadow(ground, alpha)
            layers.append((y, rgb, alpha, (actor.left, actor.top)))
        for _, rgb, alpha, xy in sorted(layers, key=lambda layer: layer[0]):
            ground.paste(rgb, xy, alpha)
        return ground.resize((W,H), Image.Resampling.LANCZOS, box=tuple(v*SS for v in camera(t)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=HERE/'shot.mp4')
    parser.add_argument('--still', type=int, choices=range(FRAMES), metavar='0..143')
    args = parser.parse_args()
    shot = Crossing()
    if args.still is not None:
        if args.output.suffix.lower() not in ('.png', '.jpg'):
            parser.error('--still requires an image --output')
        shot.frame(args.still).save(args.output)
        return
    with TemporaryDirectory(dir=args.output.resolve().parent) as tmp:
        encoded = Path(tmp)/'shot.mp4'
        cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo',
               '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
               '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16',
               '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(encoded)]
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
