"""Render EX10-01 from the fixed shore plate and the EX08 painted cast."""
import argparse
import math
import random
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.interpolate import PchipInterpolator

HERE = Path(__file__).resolve().parent
DEPARTURE = HERE.parents[2] / 'exodus-12' / 'departure'
sys.path.extend(str(DEPARTURE / number) for number in ('03','04'))
from render import FIGURES, Sprite, load_paint
from walk import thumbnail, SIZES, POSES
from family import Carrier, ORIGIN, ROOT, ease

SIZE, SS = (768,512), 2
FPS, FRAMES = 24, 144


@dataclass(frozen=True)
class Walker:
    kind: str
    x: float
    y: float
    height: float
    speed: float
    slope: float
    period: float
    phase: float
    stop: float = 10.
    tint: float = 0.

    def ground(self,t):
        # Ease the remaining momentum into the planted foot over the final step.
        brake = .48
        u = max(0., min(brake, t-self.stop+brake))
        travel = min(t,self.stop-brake) + u - .5*u*u/brake
        return self.x+self.speed*travel, self.y+self.speed*self.slope*travel

    def size(self,t):
        return self.height*(1+.15*(self.ground(t)[1]-self.y)/(self.y-203))

    def pose_time(self,t):
        # End in double support instead of cycling the feet under a still body.
        return min(t,self.stop)


ADULT = Walker('adult',283,449,200,83,.025,1.19,.18,2.23)
CHILD = Walker('child',430,434,125,69,-.012,.89,.36,2.42)
ESCORT = [
    Walker('mother',97,348,89,38,.075,1.16,.74),
    Walker('ox',112,371,75,37,.068,1.34,.22),
    Walker('sheep',35,374,46,33,.071,.98,.67),
    Walker('sheep',-23,359,39,32,.08,.93,.15,tint=-.08),
    Walker('elder',-65,356,89,37,.068,1.23,.56),
    Walker('sheep',-105,382,47,37,.08,1.04,.86,tint=.09),
    Walker('traveler',-159,370,96,39,.07,1.22,.34),
]

# Follow the dry strip below the hills, disappear around the left edge, then
# re-enter in front of the split rock. Distances are measured in body lengths.
ROAD = np.array([
    (398,209,1.0),(369,210.0,2.2),(340,215,4.3),(315,220,6.5),
    (272,230,9),(236,244,13),(194,252,18),(137,262,24),
    (84,271,27),(23,278,33),(-41,284,42),(-85,291,55),
    (-71,312,60),(-10,326,66),(65,335,71),(150,343,77),(238,350,82),
    (370,365,91),(470,384,102)
])
DIST = np.r_[0,np.cumsum(np.hypot(np.diff(ROAD[:,0]),np.diff(ROAD[:,1])*1.5)
                           / ((ROAD[1:,2]+ROAD[:-1,2])/2))]
PATH = PchipInterpolator(DIST,ROAD,axis=0)
TANGENT = PATH.derivative()


def travelers():
    rng = random.Random(140104)
    people = []
    for lane,front in ((-.44,13.9),(.12,13.0),(.58,12.1)):
        end = np.interp(front,np.arange(len(DIST)),DIST)
        r = -.8-rng.random()
        while r<end:
            kind = rng.choice((0,1,2,3,4,5,6,7,8,8,9,10,11,12,13))
            people.append((r,lane+rng.uniform(-.26,.26),kind,rng.uniform(.41,.49),
                           rng.uniform(.74,1.09),rng.random(),rng.uniform(.88,1.04),
                           rng.choice((-12,-4,0,6,11))))
            r += rng.uniform(.79,1.44)+(.58 if rng.random()<.18 else 0.)
    return people


def distant(person,t):
    start,lane,actor,speed,pace,phase,stature,tone = person
    distance = start+t*speed
    if distance<0:
        return None
    x,y,height = PATH(distance)
    dx,dy,_ = TANGENT(distance)
    # Keep the two files at different depths while following the hairpin.
    length = max(.001,math.hypot(dx,4*dy))
    x -= lane*height*4*dy/length
    y += lane*height*.21*dx/length
    if x < -height:
        return None
    h = height*SIZES[actor]*stature
    haze = round(np.interp(h,[1,8,25,65],[51,35,19,9]))
    rgba,sole = thumbnail(actor,int((phase+t*pace)*POSES)%POSES,max(2,round(h*SS)),
                          bool(dx<0),haze,tone)
    return y,rgba,(round(x*SS-rgba.width/2),round(y*SS)-sole),h


def cast_shadow(ground,rgba,corner,foot,height):
    alpha = rgba.getchannel('A')
    sole = foot*SS-corner[1]
    shear,flat = .52,.118
    w,d = alpha.width+math.ceil(sole*shear), max(1,math.ceil(sole*flat))
    # Shadow extends down/right from the same soles as the painted figure.
    shadow = alpha.transform((w,d),Image.Transform.AFFINE,
                             (1,-shear/flat,0,0,-1/flat,sole),Image.Resampling.BILINEAR)
    shadow = shadow.filter(ImageFilter.GaussianBlur(float(max(.5,height*.012))))
    shadow = shadow.point(lambda p: round(.32*p))
    ground.paste((116,80,76),(corner[0],round(foot*SS)),shadow)


def child_gaze(rgba, sprite, time):
    # The child tips the chin toward the water, glances down as the bowl lands,
    # then lifts the head again. Only the neck and the head follow this arc.
    angle = (-9*ease(1.4,2.15,time) + 16*ease(2.65,3.72,time)
             - 18*ease(4.3,5.25,time))
    if not angle:
        return rgba
    scale = sprite.scale
    cx,cy = sprite.ox+565*scale,sprite.oy+85*scale
    xs = np.unique(np.linspace(0,rgba.width,13).round().astype(int))
    ys = np.unique(np.linspace(0,rgba.height,35).round().astype(int))
    x,y = np.meshgrid(xs,ys)
    # Fade the turn below the jaw and keep the child's bundle in both arms.
    blend = np.clip((cy+5*scale-y)/(19*scale),0,1)
    a = np.deg2rad(angle*blend)
    dx,dy = x-cx,y-cy
    points = np.stack([cx+np.cos(a)*dx+np.sin(a)*dy,cy-np.sin(a)*dx+np.cos(a)*dy],axis=-1)
    quads = np.concatenate((points[:-1,:-1],points[1:,:-1],points[1:,1:],points[:-1,1:]),axis=2)
    boxes = [(l,t,r,b) for t,b in zip(ys,ys[1:]) for l,r in zip(xs,xs[1:])]
    return rgba.convert('RGBa').transform(rgba.size,Image.Transform.MESH,
                                         list(zip(boxes,quads.reshape(-1,8).tolist())),
                                         Image.Resampling.BILINEAR).convert('RGBA')


class Shore:
    def __init__(self):
        self.image = Image.open(HERE/'art/shore.png').convert('RGB')
        if self.image.size!=(1536,1024):
            raise ValueError('Expected the 1536 × 1024 shore plate')
        # Land and the horizon stay pinned. Drift the painted wave crests gently
        # inside a feathered mask bounded by the incoming wash.
        xs = np.linspace(290,768,33)
        ys = np.linspace(203,419,29)
        x,y = np.meshgrid(xs,ys)
        edge = np.interp(x,[290,308,335,370,416,468,528,590,659,720,768],
                          [225,238,259,279,303,324,340,357,382,401,416])
        self.x,self.y = x,y
        self.water = (np.clip((edge-y)/5,0,1)*np.clip((y-205)/18,0,1)
                      * np.clip((768-x)/12,0,1))
        xx,yy = np.rint(xs*SS).astype(int), np.rint(ys*SS).astype(int)
        self.boxes = [(a-xx[0],c-yy[0],b-xx[0],d-yy[0]) for c,d in zip(yy,yy[1:])
                      for a,b in zip(xx,xx[1:])]
        self.box = (xx[0],yy[0],xx[-1],yy[-1])

    def frame(self,t):
        x,y = self.x,self.y
        phase = y*.16 + x*.027 - t*2.25
        u = (x + self.water*(1.25*np.sin(phase)+.39*np.sin(phase*1.47)))*SS
        v = (y + self.water*.55*np.cos(phase))*SS
        uv = np.stack([u,v],axis=-1)
        quads = np.concatenate((uv[:-1,:-1],uv[1:,:-1],uv[1:,1:],uv[:-1,1:]),axis=2)
        box = self.box
        water = self.image.transform((box[2]-box[0],box[3]-box[1]),Image.Transform.MESH,
                                     list(zip(self.boxes,quads.reshape(-1,8).tolist())),
                                     Image.Resampling.BILINEAR)
        plate = self.image.copy()
        plate.paste(water,box)
        return plate


class Shot:
    def __init__(self):
        self.shore = Shore()
        self.paint = load_paint()
        self.carrier = Carrier(DEPARTURE/'03/art/family.png')
        self.crowd = travelers()
        # The returning far lane passes behind the rocky outcrop.
        self.rock = self.shore.image.crop((190,512,509,649))
        self.rock_mask = Image.new('L',self.rock.size)
        outline = [(193,635),(230,612),(273,558),(267,547),(283,536),(319,531),
                   (365,518),(411,512),(439,516),(435,529),(421,538),(439,544),
                   (458,572),(482,618),(499,629),(506,642),(473,649),(280,649)]
        ImageDraw.Draw(self.rock_mask).polygon([(x-190,y-512) for x,y in outline],fill=255)
        self.rock_mask = self.rock_mask.filter(ImageFilter.GaussianBlur(1))

    def frame(self,n):
        t = n/FPS
        ground = self.shore.frame(t)
        layers = [item for person in self.crowd if (item:=distant(person,t)) is not None]
        for actor in [*ESCORT,CHILD,ADULT]:
            tick = actor.pose_time(t)
            x,y = actor.ground(tick)
            h = actor.size(tick)
            if x < -h:
                continue
            if actor is ADULT:
                scale = h/500*SS
                raw = self.carrier.paint(actor,t,tick)
                rgba = raw.resize(tuple(round(s*scale) for s in raw.size),Image.Resampling.LANCZOS)
                pos = np.array([x*SS,y*SS])+(ORIGIN-ROOT)*scale
                corner = tuple(np.rint(pos).astype(int))
            else:
                sprite = Sprite(actor,FIGURES[actor.kind],tick)
                rgb,alpha = sprite.paint(self.paint[actor.kind])
                rgba = rgb.convert('RGBA')
                rgba.putalpha(alpha)
                if actor is CHILD:
                    rgba = child_gaze(rgba,sprite,t)
                corner = (sprite.left,sprite.top)
            layers.append((y,rgba,corner,h))
        for y,rgba,corner,h in layers:
            cast_shadow(ground,rgba,corner,y,h)
        layers.append((322,self.rock,(190,512),0))
        for y,rgba,corner,h in sorted(layers,key=lambda item:item[0]):
            ground.paste(rgba,corner,self.rock_mask if rgba is self.rock else rgba.getchannel('A'))
        return ground.resize(SIZE,Image.Resampling.LANCZOS)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--still',type=int,choices=range(FRAMES),metavar='0..143')
    parser.add_argument('--output',type=Path)
    args = parser.parse_args()
    shot = Shot()
    if args.still is not None:
        shot.frame(args.still).save(args.output or HERE/f'frame-{args.still:03}.png')
        return
    target = args.output or HERE/'shot.mp4'
    with TemporaryDirectory(dir=target.parent) as tmp:
        path = Path(tmp)/'shot.mp4'
        command = ['ffmpeg','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s','768x512',
                   '-r',str(FPS),'-i','-','-an','-c:v','libx264','-threads','3','-preset','slow',
                   '-crf','16','-pix_fmt','yuv420p','-vf','scale=out_color_matrix=bt709',
                   '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
                   '-movflags','+faststart',str(path)]
        with subprocess.Popen(command,stdin=subprocess.PIPE) as encoder:
            try:
                for n in range(FRAMES):
                    encoder.stdin.write(shot.frame(n).tobytes())
            finally:
                encoder.stdin.close()
            if encoder.wait():
                raise RuntimeError('FFmpeg encoding failed')
        path.replace(target)


if __name__=='__main__':
    main()
