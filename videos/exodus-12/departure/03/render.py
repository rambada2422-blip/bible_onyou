"""Render shot.mp4. Requires Python 3.11+, Pillow, NumPy and FFmpeg/libx264."""
import argparse
import math
import random
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

from rig import FIGURES
from scene import CLOSE, FPS, FRAMES, STONE, distant_procession, footfall

HERE = Path(__file__).resolve().parent
SS = 2
TAU = 2*math.pi


@dataclass
class Piece:
    pixels: Image.Image
    box: tuple


def piece(atlas, mask):
    box = mask.getbbox()
    tile = atlas.crop(box)
    tile.putalpha(mask.crop(box))
    return Piece(tile.convert('RGBa'), tuple(v/2 for v in box))


def load_paint():
    atlases = {name: Image.open(HERE/'art'/f'{name}.png').convert('RGBA')
               for name in ('family', 'travelers')}
    art = {}
    for kind, fig in FIGURES.items():
        atlas = atlases[fig.atlas]
        silhouette = Image.new('L', atlas.size)
        region = tuple(2*v for v in fig.box)
        silhouette.paste(atlas.crop(region).getchannel('A'), region)
        torso = silhouette.copy()
        legs = []
        for leg in fig.legs:
            cut = Image.new('L', atlas.size)
            ImageDraw.Draw(cut).polygon([(2*x, 2*y) for x, y in leg.mask], fill=255)
            cut = ImageChops.multiply(cut, silhouette)
            # Two source pixels of underpaint keep moving edges closed.
            legs.append(piece(atlas, ImageChops.multiply(cut.filter(ImageFilter.MaxFilter(5)),
                                                         silhouette)))
            torso = ImageChops.subtract(torso, cut)
        art[kind] = piece(atlas, torso), legs
    return art


def stone(ground, x, y, scale):
    """A low, split flint half in sand. The buried lip never moves."""
    d = ImageDraw.Draw(ground, 'RGBA')

    def poly(coords, color):
        d.polygon([(round((x+px*scale)*SS), round((y+py*scale)*SS))
                  for px, py in coords], fill=color)
    crest = [(-22, -1), (-18, -8), (-10, -11), (-3, -12),
             (1, -15), (11, -13), (19, -7), (22, -2), (18, 0)]
    poly([(-18, 0), (5, -3), (25, -2), (41, 1), (43, 2), (14, 4), (-10, 2)], (93, 69, 64, 76))
    poly(crest+[(7, 1), (-12, 1)], '#8a736c')
    poly([(-22, -1), (-17, -8), (-6, -11), (-2, -10), (-10, -4)], '#bf9d79')
    poly([(-8, -10), (1, -15), (11, -13), (9, -10), (0, -8), (-9, -6)], '#d5b489')
    poly([(-12, -3), (-3, -9), (9, -11), (17, -8), (11, -5), (4, -4)], '#98877c')
    poly([(-10, 0), (0, -5), (9, -6), (18, -8), (22, -2), (17, 0), (6, 1)], '#766a69')
    poly([(-5, -5), (1, -9), (10, -11), (6, -9), (1, -8)], '#ead0a2')
    poly([(-20, 0), (-10, -2), (-4, -1), (4, -2), (0, 0),
         (9, 1), (12, 0), (23, -1), (20, 1), (-7, 2)], '#c99c6d')
    rng = random.Random(319)
    for _ in range(60):
        px, py = rng.uniform(-20, 22), rng.uniform(-12, 1)
        if (px/20)**2+((py+5)/7)**2 < .68:
            poly([(px, py), (px+1.4, py-.35), (px+1.1, py+.35)],
                 rng.choice([(79, 66, 67, 60), (247, 215, 155, 72)]))


def ground_paint():
    bg = Image.open(HERE/'art/road.jpg').convert('RGB').resize((768 *
                                                                SS, 512*SS), Image.Resampling.LANCZOS)
    for x, y, size in [(473, 352, .38), (316, 470, .19), (*STONE, 1), (65, 488, .30), (706, 386, .23)]:
        stone(bg, x, y, size)
    return bg


class Sprite:
    def __init__(self, walker, fig, t):
        self.walker, self.fig, self.t = walker, fig, t
        x, y = walker.ground(t)
        self.scale = walker.size(t)*SS/fig.height
        root_x, root_y = fig.root
        self.ox = x*SS-root_x*self.scale
        self.oy = y*SS-root_y*self.scale
        x0, y0, x1, y1 = fig.box
        s = self.scale
        self.left = math.floor(self.ox + (x0-fig.height*.24)*s)-2
        self.top = math.floor(self.oy + (y0-fig.height*.08)*s)-2
        w = math.ceil(self.ox+(x1+fig.height*.24)*s)-self.left+3
        h = math.ceil(self.oy+(y1+fig.height*.10)*s)-self.top+3
        self.image = Image.new('RGBA', (w, h))
        self.ox -= self.left
        self.oy -= self.top
        self.phase = t/walker.period + walker.phase
        self.feet = [footfall(walker, fig, leg, t) for leg in fig.legs]

    def warp(self, part, bounds, cols, rows, inverse):
        """Pillow inverse-maps a small rectangular mesh into the source paint."""
        s = self.scale
        l, t, r, b = bounds
        left, top = math.floor(self.ox+l*s), math.floor(self.oy+t*s)
        w = math.ceil(self.ox+r*s)-left
        h = math.ceil(self.oy+b*s)-top
        if w <= 0 or h <= 0:
            return
        xs = np.unique(np.linspace(0, w, min(w, cols)+1).round().astype(int))
        ys = np.unique(np.linspace(0, h, min(h, rows)+1).round().astype(int))
        xx, yy = np.meshgrid((xs+left-self.ox)/s, (ys+top-self.oy)/s)
        u, v = inverse(xx, yy)
        uv = np.stack(((u-part.box[0])*2, (v-part.box[1])*2), axis=-1)
        quads = np.concatenate((uv[:-1, :-1], uv[1:, :-1], uv[1:, 1:], uv[:-1, 1:]), axis=2)
        rectangles = [(a, c, b, d) for c, d in zip(ys, ys[1:]) for a, b in zip(xs, xs[1:])]
        mesh = list(zip(rectangles, quads.reshape(-1, 8).tolist()))
        layer = part.pixels.transform((w, h), Image.Transform.MESH, mesh, Image.Resampling.BILINEAR)
        self.image.alpha_composite(layer.convert('RGBA'), (left, top))

    def draw_leg(self, part, leg, foot, bob):
        x, y, lift, q = foot
        fig = self.fig
        scale = self.scale/SS
        gx, gy = self.walker.ground(self.t)
        target_x = fig.root[0]+(x-gx)/scale
        target_y = fig.root[1]+(y-gy)/scale
        joints = np.array(leg.joints, dtype=float)
        delta_x = target_x-joints[-1, 0]
        delta_y = target_y-joints[-1, 1]
        if fig.animal:
            # Shoulder and hip turn with the stepping limb; the hock folds back.
            socket = .13*delta_x
            knee = .52*delta_x+leg.bend*lift
            root_dy = bob-2
        else:
            # The tunic hides the thighs. The visible knee travels under its hem.
            hip = fig.root[0]+(-3 if leg.far else 3)
            socket = hip+.51*(target_x-hip)-joints[0, 0]
            knee = .52*socket+.48*delta_x+leg.bend*lift
            root_dy = bob-fig.height*.021
        dx = np.array([socket, knee, delta_x, delta_x])
        dy = np.array([root_dy, bob*.6+delta_y*.30-2*lift, delta_y, delta_y])
        moved_y = joints[:, 1]+dy
        # Distinct held ankle and sole rows preserve the fully drawn hoof/sandal.
        l, t, r, b = part.box

        def inverse(xx, yy):
            shift_x = np.interp(yy, moved_y, dx)
            shift_y = np.interp(yy, moved_y, dy)
            u = xx-shift_x
            v = yy-shift_y
            # Roll off the toes at release, then lower the heel for the plant.
            foot_weight = np.clip((yy-moved_y[2]+2)/max(3, moved_y[3]-moved_y[2]), 0, 1)
            tilt = (.17*lift if fig.animal else .30*lift)
            if not fig.animal and leg.far:
                tilt -= .24
            v = v-tilt*(u-joints[-1, 0])*foot_weight
            return u, v
        self.warp(part, (l+dx.min()-2, t+dy.min()-4, r+dx.max()+2, b+dy.max()+5), 2, 24, inverse)

    def paint(self, art):
        body, legs = art
        f = self.fig
        p = self.phase
        # Loaded stance follows each heel strike; the load follows a little later.
        if f.animal:
            bob = f.height*(.007*math.cos(TAU*(2*p-.18))+.003*math.sin(TAU*p))
        else:
            bob = f.height*.0105*math.cos(TAU*(2*p-.18))
        for part, leg, foot in zip(legs, f.legs, self.feet):
            self.draw_leg(part, leg, foot, bob)
        l, t, r, b = body.box

        def inverse(xx, yy):
            nx = (xx-l)/(r-l)
            ny = np.clip((yy-t)/(b-t), 0, 1)
            wave = math.sin(TAU*p)
            if f.animal:
                nod = np.clip((nx-.62)/.33, 0, 1)*(1-ny*.45)
                tail = np.clip((.15-nx)/.14, 0, 1)*ny**2
                dx = f.height*(.009*wave*nod+.035*math.sin(TAU*(p+.21))*tail)
                fore = np.clip((nx-.35)/.45, 0, 1)
                weight = f.height*.006*math.cos(TAU*(2*p+.27))
                dy = bob+weight*fore+f.height*.017*math.sin(TAU*(p+.10))*nod
            else:
                hem = ny**4
                cloth = np.clip((.52-nx)*3, 0, 1)*(1-ny)
                dx = f.height*(.009*math.sin(TAU*(p+.16))*(1-ny) +
                               .011*wave*hem+.005*math.cos(TAU*p)*cloth)
                dy = bob+f.height*.012*math.cos(TAU*(2*p-.42))*cloth
                if self.walker.kind in ('adult', 'elder'):
                    arm = np.clip((nx-.69)/.22, 0, 1)*np.clip((ny-.29)/.38, 0, 1)
                    dx = dx+f.height*.037*wave*arm
            return xx-dx, yy-dy
        pad = f.height*.045
        self.warp(body, (l-pad, t-pad, r+pad, b+pad), 7, 10, inverse)
        rgba = self.image
        # Soft atmospheric fill shares the sky colour, increasing toward the horizon.
        height = self.walker.size(self.t)
        air = min(.31, .045+2.0/max(height, 6))
        alpha = rgba.getchannel('A')
        rgb = rgba.convert('RGB')
        if self.walker.tint:
            warmer = self.walker.tint > 0
            tone = Image.new('RGB', rgba.size, (169, 107, 64) if warmer else (98, 99, 116))
            rgb = Image.blend(rgb, tone, abs(self.walker.tint))
        rgb = Image.blend(rgb, Image.new('RGB', rgba.size, (196, 164, 140)), air)
        return rgb, alpha

    def shadow(self, ground, alpha):
        # Flatten the actual changing silhouette onto the ground at its own feet.
        w, h = alpha.size
        shear, flat = .60, .16
        shadow_width = math.ceil(w+shear*h)
        # The road recedes. Build the shadow on the support plane through the
        # feet, otherwise a planted uphill sandal casts a detached shadow.
        contact = []
        for foot in self.feet:
            x, y, lift, q = foot
            clearance = self.walker.size(self.t)*(.058 if self.fig.animal else .042)*lift
            contact.append((x*SS-self.left, (y+clearance)*SS-self.top))
        contact.sort()
        stride_x = np.array([c[0] for c in contact])
        stride_y = np.array([c[1] for c in contact])
        low = math.floor((1-flat)*min(stride_y))-1
        high = math.ceil((1-flat)*max(stride_y)+h*flat)+1
        # Projecting away from the sun shifts x. At each contact, x is unchanged.
        mesh = []
        edges = np.unique(np.r_[0, np.clip(stride_x.astype(int), 0, shadow_width), shadow_width])
        for left, right in zip(edges, edges[1:]):
            quad = []
            for x, y in ((left, low), (left, high), (right, high), (right, low)):
                floor_y = np.interp(x, stride_x, stride_y)
                source_y = (y-(1-flat)*floor_y)/flat
                quad.extend((x-shear*(floor_y-source_y), source_y))
            mesh.append(((left, 0, right, high-low), quad))
        projected = alpha.transform((shadow_width, high-low), Image.Transform.MESH, mesh,
                                    Image.Resampling.BILINEAR)
        projected = projected.filter(ImageFilter.GaussianBlur(max(.55, self.scale*1.45)))
        projected = projected.point(lambda a: int(a*.36))
        top = self.top+low
        ground.paste((83, 72, 85), (self.left, top, self.left +
                     shadow_width, top+high-low), projected)
        if self.walker in CLOSE:
            pen = ImageDraw.Draw(ground, 'RGBA')
            radius = max(1.2, self.walker.size(self.t)*.026)*SS
            for x, y, lift, _ in self.feet:
                x, y = x*SS, y*SS
                strength = round(55*(1-lift)**3)
                pen.ellipse((x-radius, y-.23*radius, x+radius, y+.25*radius),
                            fill=(72, 57, 62, strength))


class Shot:
    def __init__(self):
        self.art = load_paint()
        self.plate = ground_paint()
        self.actors = CLOSE+distant_procession()

    def frame(self, n):
        t = n/FPS
        img = self.plate.copy()
        layers = []
        for actor in sorted(self.actors, key=lambda a: a.ground(t)[1]):
            spr = Sprite(actor, FIGURES[actor.kind], t)
            rgb, alpha = spr.paint(self.art[actor.kind])
            spr.shadow(img, alpha)
            layers.append((rgb, (spr.left, spr.top), alpha))
        for rgb, xy, alpha in layers:
            img.paste(rgb, xy, alpha)
        return img.resize((768, 512), Image.Resampling.LANCZOS)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--still', type=int, choices=range(FRAMES), metavar='0..143')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    shot = Shot()
    if args.still is not None:
        shot.frame(args.still).save(args.output or f'frame-{args.still:03}.png')
        return
    target = args.output or HERE/'shot.mp4'
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
           '-s', '768x512', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'slow',
           '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
    # Preserve the last good cut if a re-render is interrupted.
    with tempfile.TemporaryDirectory(dir=target.parent) as directory:
        temporary = Path(directory)/'shot.mp4'
        with subprocess.Popen([*cmd, str(temporary)], stdin=subprocess.PIPE) as encoder:
            try:
                for n in range(FRAMES):
                    encoder.stdin.write(shot.frame(n).tobytes())
            finally:
                encoder.stdin.close()
        if encoder.returncode:
            raise SystemExit(encoder.returncode)
        temporary.replace(target)


if __name__ == '__main__':
    main()
