"""A continuous, wind-bent flame field. All coordinates are in final-frame pixels."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BASE = (553, 230)
# An advected, periodic noise tile keeps all octaves coherent from frame to frame.
TABLE = np.random.default_rng(1321).random((256, 256), dtype=np.float32)


def noise(x, y):
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    u, v = x - ix, y - iy
    u, v = u*u*(3-2*u), v*v*(3-2*v)
    low = TABLE[iy % 256, ix % 256]*(1-u) + TABLE[iy % 256, (ix+1) % 256]*u
    high = TABLE[(iy+1) % 256, ix % 256]*(1-u) + TABLE[(iy+1) % 256, (ix+1) % 256]*u
    return low*(1-v) + high*v


def flicker(t):
    return 1 + .034*np.sin(3.4*t) + .020*np.sin(6.3*t+.6) + .009*np.sin(10.1*t)


def pillar(t):
    """Return the local RGBA paint and its origin, including the scattered light."""
    width, height = 230, 224
    x0, y0 = BASE[0]-width//2, BASE[1]-height+7
    yy, xx = np.mgrid[:height, :width]
    x, up = xx-width//2, BASE[1]-y0-yy
    z = np.maximum(up/164., 0)
    # Broad eddies displace narrower filaments. Their transit speeds differ slightly.
    broad = noise(x/31+7, up/37-t*.63)
    small = noise(x/11, up/18-t*1.61)
    grain = noise(x/4.3+9, up/7.7-t*3.15)
    sweep = (3 + 15*z)*np.sin(3.8*z-1+.34*t) + 16*z*z
    radius = 12 + 6*np.sin(z*2.9)**2 + 3*np.exp(-up.clip(0)/10.)
    hot = np.zeros_like(z)
    for bend, freq, speed, reach, weight in [
        (0, 10, 1.5, .96, 1), (-.65, 7, 1.8, .83, .80),
        (.72, 9, 1.4, .92, .87), (.20, 15, 1.75, .76, .64),
    ]:
        thread = sweep + radius*(bend + .53*np.sin(freq*z-t*speed+3*bend))
        thread += (broad-.5)*(9+17*z) + (small-.5)*(4+7*z)
        tip = reach + .07*np.sin(t*1.8+bend*5) + .12*(broad-.5)
        taper = np.clip((tip-z)*5, 0, 1)
        thickness = (4.8 + 5.7*(1-z).clip(0) + (broad-.5)*7)*taper + .25
        body = np.exp(-((x-thread)/thickness)**2) * taper
        hot += body*weight*(.60+.60*small+.15*grain)
    # The last tongues dissolve into a shallow, elliptical bed of hot dust.
    lip = 2.8*np.exp(-(x/15.)**2) + 1.7*(small-.5)
    hot *= np.clip((lip+up)/3, 0, 1)
    hot += .42*np.exp(-(x/16)**2 - ((up+.1)/1.9)**2)
    filament = np.sin(up*.34 - t*5.8 + 5*small + 3*broad + x*.15)
    hot *= .94 + .13*filament + .10*(grain-.5)
    # The glowing centre merges continuously into translucent vermilion fringes.
    heat = np.clip(hot*(.62+.58*small+.48*grain)/2.29, 0, 1)
    palette = [(123,49,34), (214,77,32), (251,130,40), (255,195,82),
               (255,230,153), (255,246,201)]
    points = [0, .10, .27, .51, .78, 1]
    color = np.stack([np.interp(heat, points, chan) for chan in zip(*palette)], axis=-1)
    alpha = np.clip(1-np.exp(-hot*3.8), 0, 1)
    flame = Image.fromarray(np.uint8(np.dstack((color, alpha*255))))
    halo = Image.new('RGBA', flame.size, (255, 140, 53))
    halo.putalpha(flame.getchannel('A').filter(ImageFilter.GaussianBlur(10)).point(lambda a: a*.7))
    halo.alpha_composite(flame)
    # Individual embers detach and cool over a fixed lifetime.
    sparks = Image.new('RGBA', flame.size)
    pen = ImageDraw.Draw(sparks)
    for i in range(24):
        life = (t*(.18+.015*(i%7)) + i*.61803) % 1
        h = 14+life*(95+i%6*14)
        pos = width/2 + (i%9-4)*(2.8+life*2) + .10*h + np.sin(h*.06+t+i)*4
        row = BASE[1]-y0-h
        strength = np.sin(np.pi*life)**1.4
        pen.line((pos,row,pos+.3,row-1.7), fill=(255,194,110,round(strength*200)), width=1)
    halo.alpha_composite(sparks)
    return halo, (x0, y0)
