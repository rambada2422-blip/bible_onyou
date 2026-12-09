"""Render the two silent 6-second shots for Exodus 15:20–21.

Usage: python render.py output.mp4
Inputs are two paintings of the same cast and a clean drum plate.
"""
import argparse
from bisect import bisect_right
from functools import lru_cache
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART = Path(__file__).resolve().parent
FPS, WIDTH, HEIGHT = 24, 768, 512
# Mask coordinates on a 640 x 480 copy of the original layout.
# The shoulder sleeve remains fixed; only the exposed forearm pivots.
HAND = [(232,396),(239,358),(247,326),(256,319),(285,304),(318,283),(338,269),
        (350,248),(356,234),(369,224),(374,216),(379,204),(382,205),(383,210),
        (382,219),(393,210),(407,198),(425,190),(429,191),(430,194),(426,198),
        (437,193),(442,192),(445,194),(444,199),(442,202),(447,202),(448,205),
        (446,209),(439,216),(434,220),(439,217),(442,218),(443,221),(439,226),
        (426,236),(412,247),(397,264),(383,280),(367,288),(351,294),(332,311),
        (311,329),(286,351),(266,370),(247,387)]
# Motion follows the produced drum sounds; values are relative to each shot.
CLOSE_HITS = [base+offset for base in (.14,2.14,4.14) for offset in (0,.82,1.22,1.65)]
GROUP_HITS = [.05+delay for delay in (0,.63,1.06,1.66,2.10,2.80,3.17,3.82,4.58)]

def smooth(value):
    z = np.clip(value, 0, 1)
    return z*z*(3-2*z)

def lift(t, hits):
    """Return hand lift; the contact lies precisely at each recorded strike."""
    i = bisect_right(hits,t)
    previous = hits[i-1] if i else -.3
    following = hits[i] if i < len(hits) else hits[-1]+1.8
    step = np.clip((t-previous)/(following-previous),0.,1.)
    if i == len(hits):
        return .28*float(smooth(step/.5))
    return float(smooth(step/.50)*(1-smooth((step-.63)/.37)))

def art(name):
    return Image.open(ART/(name+'.jpg')).convert('RGB').resize((960,720),Image.Resampling.LANCZOS)

@lru_cache(maxsize=1)
def arm_layers():
    original, plate = art('drum'), art('drum-plate')
    outline = Image.new('L',original.size,0)
    ImageDraw.Draw(outline).polygon([(round(x*1.5),round(y*1.5)) for x,y in HAND], fill=255)
    alpha=outline.filter(ImageFilter.GaussianBlur(.8))
    patch=outline.filter(ImageFilter.MaxFilter(19)).filter(ImageFilter.GaussianBlur(4.5))
    clean=Image.composite(plate,original,patch)
    arm=original.convert('RGBA')
    arm.putalpha(alpha)
    return clean,arm,alpha

def crop_view(image,left,top,span):
    # Fractional source window, in 640x480 coordinates, matches landscape game ratio.
    box=(left*1.5,top*1.5,(left+span)*1.5,(top+span*2/3)*1.5)
    return image.transform((WIDTH,HEIGHT), Image.Transform.EXTENT, box, Image.Resampling.BICUBIC)

def drum_frame(t):
    clean,arm,alpha=arm_layers()
    amount=lift(t,CLOSE_HITS)
    # Pillow rotates counter-clockwise visually. The hand withdraws to the left and
    # upward, exposing a separately painted drumhead, then lands back on the skin.
    anchor=(round(237*1.5),round(379*1.5))
    angle=10.7*amount
    raised=arm.rotate(angle,Image.Resampling.BICUBIC,center=anchor)
    shadow=raised.getchannel('A').filter(ImageFilter.GaussianBlur(2+2.7*amount))
    shadow=shadow.point(lambda a: round(a*(.10+.10*amount)))
    shade=Image.new('RGBA',clean.size,(49,30,21,0))
    shade.putalpha(shadow)
    base=clean.convert('RGBA')
    base.alpha_composite(shade,(round(3+amount*5),round(2+amount*6)))
    base.alpha_composite(raised)
    return crop_view(base,7+t*.8,11+t*1.55,625-t*1.8).convert('RGB')

# This low-frequency motion grid is in artist coordinates. Localized influences
# follow each dancer instead of moving the sand and sea with them.
DANCERS = [
    # body center x, feet y, shoulder y, width, phase, drum center x, y, response delay
    (79,438,152,47,.08,100,192,.23), (148,319,82,34,.65,157,38,.13),
    (229,358,128,41,.40,265,145,.23), (354,461,107,62,.87,409,101,0),
    (492,369,124,42,.33,531,148,.13), (587,325,143,35,.71,609,159,.23)]
COLS, ROWS = 48, 32
ox=np.linspace(0,WIDTH,COLS+1);oy=np.linspace(0,HEIGHT,ROWS+1)
xx,yy=np.meshgrid(ox/WIDTH,oy/HEIGHT)

def influence(x,y,cx,cy,rx,ry):
    return np.exp(-((x-cx)/rx)**4-((y-cy)/ry)**4)

@lru_cache(maxsize=1)
def group_painting():
    return art('women')

def group_frame(t):
    # Follow the musicians from raised instruments towards their forward footfalls.
    u=t/6
    span=629-8*u; x=6+xx*span; y=3+45*smooth(u)+yy*(span*2/3)
    dx=np.zeros_like(x);dy=np.zeros_like(y)
    for cx,foot,shoulder,width,phase,drumx,drumy,delay in DANCERS:
        step=2*np.pi*(t*.81+phase)
        height=foot-shoulder
        body=influence(x,y,cx,(foot+shoulder)*.5,width,height*.52)
        head=influence(x,y,cx,shoulder-27,width*.70,42)
        skirt=influence(x,y,cx,foot-height*.24,width+6,height*.20)
        feet=influence(x,y,cx,foot-18,width*.91,32)
        hands=influence(x,y,drumx-9,drumy+3,width*.61,24)
        # Heels take turns lifting, weight passes to the planted foot, and the
        # fabric follows several frames later. The women's downbeats are offset.
        side=np.tanh((x-cx)/(width*.18))
        dx+=(body+.55*head)*2.7*np.sin(step)+skirt*2.2*np.sin(step-.58)
        dy+=(body*.64+head)*2.7*(.3+np.sin(step)**2)
        dx+=feet*side*3.9*np.sin(step)
        dy+=feet*5.1*np.maximum(0,side*np.sin(step))**2
        tap=lift(t-delay,GROUP_HITS)
        dx+=hands*3.2*tap;dy+=hands*5.8*tap
    sx,sy=(x+dx)*1.5,(y+dy)*1.5
    mesh=[]
    for j in range(ROWS):
        for i in range(COLS):
            box=(round(ox[i]),round(oy[j]),round(ox[i+1]),round(oy[j+1]))
            quad=(sx[j,i],sy[j,i],sx[j+1,i],sy[j+1,i],sx[j+1,i+1],sy[j+1,i+1],
                  sx[j,i+1],sy[j,i+1])
            mesh.append((box,quad))
    return group_painting().transform((WIDTH,HEIGHT),Image.Transform.MESH,mesh,Image.Resampling.BICUBIC)

def render(out):
    cmd=['ffmpeg','-nostdin','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',
         f'{WIDTH}x{HEIGHT}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-crf','19',
         '-preset','fast','-pix_fmt','yuv420p','-g',str(2*FPS),'-movflags','+faststart',str(out)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as encoder:
        for i in range(FPS*12):
            image = drum_frame(i/FPS) if i<FPS*6 else group_frame((i-FPS*6)/FPS)
            encoder.stdin.write(image.tobytes())
        encoder.stdin.close()
        if encoder.wait(): raise RuntimeError('video encoder failed')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('output',type=Path)
    render(p.parse_args().output)
