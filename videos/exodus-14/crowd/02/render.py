"""Render the silent cut and its frame-accurate hoof cue sheet (Pillow, NumPy, FFmpeg)."""
import argparse
import csv
from importlib import import_module
import math
from pathlib import Path
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw

from blocking import DISTANT, FAMILY, FEET, FPS, FRAMES, HERD, OX, hoof_at
from plate import H, W, Plate

HERE = Path(__file__).resolve().parent
DEPARTURE = HERE.parents[2]/'exodus-12'/'departure'
sys.path.extend(map(str, (DEPARTURE, DEPARTURE/'03')))
paint = import_module('03.render')
SS = paint.SS
TAU = math.tau


class Animal(paint.Sprite):
    def __init__(self, walker, fig, frame):
        super().__init__(walker, fig, frame/FPS)
        self.hooves = [hoof_at(walker, fig, i, frame) for i in range(4)]
        self.stride = self.hooves[3].phase
        # The shared shadow projects each foot back onto its own support plane.
        unit = walker.size(self.t)*.058
        self.feet = [(h.x, h.y, h.clearance/unit, h.phase) for h in self.hooves]

    def paint(self, art):
        body, legs = art
        p, height = self.stride, self.fig.height
        # Load the front end just after each fore strike. The pelvis rocks
        # earlier, and the poll follows the shoulder a few frames later.
        shoulder = height*.026*math.cos(2*TAU*(p-.105))
        pelvis = height*.014*math.cos(2*TAU*(p+.11))
        nod = height*.029*math.cos(2*TAU*(p-.16))
        sway = height*.010*math.sin(TAU*(p-.08))
        for i, (part, leg, h) in enumerate(zip(legs, self.fig.legs, self.hooves)):
            bob = shoulder if i in (1, 3) else pelvis
            self.draw_leg(part, leg, (h.x,h.y,h.lift,h.phase), bob)
        l, t, r, b = body.box

        def inverse(x, y):
            across = (x-l)/(r-l)
            fore = np.clip((across-.22)/.45, 0, 1)
            poll = np.clip((across-.69)/.24, 0, 1)
            tail = np.clip((.15-across)/.13, 0, 1)*np.clip((y-t)/(b-t),0,1)**2
            dy = pelvis+(shoulder-pelvis)*fore+nod*poll
            dx = sway*fore + height*.031*math.sin(TAU*(p+.23))*tail
            return x-dx, y-dy

        pad = height*.07
        self.warp(body, (l-pad,t-pad,r+pad,b+pad), 12, 12, inverse)
        rgb = self.image.convert('RGB')
        if self.walker.tint:
            tone = (199,151,93) if self.walker.tint>0 else (105,98,108)
            rgb = Image.blend(rgb, Image.new('RGB', rgb.size, tone), abs(self.walker.tint))
        return rgb, self.image.getchannel('A')


def dirt(ground, actor, frame):
    """A dark split toe-print and a few sunlit grains at the actual plant."""
    fig = paint.FIGURES[actor.kind]
    d = ImageDraw.Draw(ground, 'RGBA')
    for leg in range(4):
        current = hoof_at(actor, fig, leg, frame)
        # Contact shade separates the sole from the soil. During the swing it
        # stays on the ground and fades as daylight opens beneath the foot.
        r = actor.size(frame/FPS)*.033*SS
        x, y = current.x*SS, current.ground_y*SS
        strength = round(95*(1-current.lift)**2)
        d.ellipse((x-r,y-.23*r,x+r,y+.26*r), fill=(77,51,51,strength))
        strikes = actor.strikes(leg)
        for strike in strikes:
            age = frame-strike
            if not 0 <= age < 54:
                continue
            # The earliest preroll beat only supplies cycle context.
            if strike == strikes[0]:
                continue
            h = hoof_at(actor, fig, leg, strike)
            scale = actor.size(strike/FPS)/fig.height
            x, y = h.x*SS, h.y*SS
            radius = 7.0*scale*SS
            opacity = round(79*(1-age/54))
            for offset in (-.24, .35):
                d.ellipse((x-radius*.62, y+(offset-.22)*radius,
                           x+radius*.52, y+(offset+.09)*radius), fill=(70,49,45,opacity))
            if age < 6:
                for side, speed in ((-1,1.1),(-1,.66),(1,.8)):
                    spread = radius*side*(.92+.20*age)*speed
                    rise = radius*(.12+.75*math.sin(math.pi*(age+.5)/6))*speed
                    xx, yy = x+spread, y-rise
                    grain = max(.75, radius*.17*(1-age/10))
                    d.ellipse((xx,yy,xx+grain*1.7,yy+grain), fill=(220,173,111,122-16*age))


class Shot:
    def __init__(self):
        self.plate = Plate()
        self.art = paint.load_paint()
        # Neutral, darker horn on the lowest part of the painted sheep feet.
        # At phone width the lamb's soles are only a few pixels across.
        for part in self.art['sheep'][1]:
            pixels = np.asarray(part.pixels).copy()
            bottom = np.arange(pixels.shape[0]) - pixels.shape[0] + 25
            amount = np.clip(bottom/15, 0, 1)[:, None, None]
            pixels[:, :, :3] = np.rint(pixels[:, :, :3]*(1-.49*amount))
            part.pixels = Image.frombytes('RGBa', part.pixels.size, pixels.tobytes())

    def frame(self, n):
        t = n/FPS
        ground = self.plate.frame(n).resize((W*SS,H*SS), Image.Resampling.BICUBIC)
        actors = sorted((*DISTANT,*FAMILY,*HERD), key=lambda a:a.ground(t)[1])
        for actor in HERD:
            dirt(ground, actor, n)
        layers = []
        for actor in actors:
            fig = paint.FIGURES[actor.kind]
            sprite = Animal(actor, fig, n) if fig.animal else paint.Sprite(actor, fig, t)
            rgb, alpha = sprite.paint(self.art[actor.kind])
            sprite.shadow(ground, alpha)
            layers.append((rgb, (sprite.left,sprite.top), alpha))
        for rgb, corner, alpha in layers:
            ground.paste(rgb, corner, alpha)
        return ground.resize((W,H), Image.Resampling.LANCZOS)


def write_cues(path):
    rows = []
    for actor in HERD:
        fig = paint.FIGURES[actor.kind]
        for index, leg in enumerate(FEET):
            for n in actor.strikes(index):
                if 0 <= n < FRAMES:
                    h = hoof_at(actor, fig, index, n)
                    rows.append((n, actor.name, leg, h.x, h.y))
    with path.open('w', encoding='utf-8', newline='') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(('cut_frame','master_frame','cut_seconds','master_seconds','animal','hoof','x_768','y_512'))
        for n, animal, leg, x, y in sorted(rows):
            writer.writerow((n,n+6*FPS,f'{n/FPS:.6f}',f'{6+n/FPS:.6f}',animal,leg,f'{x:.1f}',f'{y:.1f}'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--still', type=int, choices=range(FRAMES), metavar='0..143')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    shot = Shot()
    if args.still is not None:
        shot.frame(args.still).save(args.output or HERE/f'frame-{args.still:03d}.png')
        return
    target = args.output or HERE/'shot.mp4'
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        mp4 = Path(tmp)/'shot.mp4'
        cmd = ['ffmpeg','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','768x512',
               '-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','slow','-crf','16',
               '-pix_fmt','yuv420p','-movflags','+faststart',str(mp4)]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
            try:
                for n in range(FRAMES):
                    encoder.stdin.write(shot.frame(n).tobytes())
            finally:
                encoder.stdin.close()
        if encoder.returncode:
            raise SystemExit(encoder.returncode)
        cues = Path(tmp)/'footfalls.csv'
        write_cues(cues)
        mp4.replace(target)
        cues.replace(target.with_name('footfalls.csv'))


if __name__ == '__main__':
    main()
