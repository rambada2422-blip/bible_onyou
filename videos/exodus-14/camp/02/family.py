"""Turn the two painted heads through four matched shoulder-level poses."""

import math
from functools import cache
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.interpolate import LinearNDInterpolator

ART = Path(__file__).with_name("art")
CELL = (605, 596)
SIZE = (416, 410)
# Corresponding points along each head, jaw, braid, shoulder and blanket.
# Coordinates are in the cropped cells of the original turnaround sheet.
FATHER = [
    [(309,116),(390,47),(463,79),(473,102),(495,150),(473,190),(460,212),(377,211),(306,194)],
    [(320,114),(386,52),(445,73),(458,98),(465,143),(454,191),(442,212),(375,214),(322,189)],
    [(305,109),(375,48),(435,76),(451,102),(457,145),(456,187),(459,211),(350,211),(294,193)],
    [(274,108),(345,45),(411,69),(434,96),(450,141),(461,182),(463,211),(320,212),(269,191)],
]
GIRL = [
    [(58,255),(128,185),(192,202),(207,241),(220,297),(211,322),(178,335),(121,352),(60,315),(98,460)],
    [(48,252),(123,181),(184,199),(201,242),(210,294),(201,319),(176,336),(117,351),(57,315),(92,463)],
    [(49,249),(122,179),(177,195),(193,232),(202,280),(187,317),(165,337),(112,349),(52,313),(108,462)],
    [(57,246),(127,175),(178,198),(193,238),(201,281),(201,321),(176,343),(110,343),(59,312),(164,462)],
]
# Extra profile points move the visible nose out of and into the silhouette.
PROFILES = [
    [(308,150),(317,172),(58,284),(61,304)],
    [(319,148),(322,172),(51,281),(53,304)],
    [(298,146),(292,172),(51,277),(46,300)],
    [(261,148),(270,171),(45,270),(50,300)],
]
ANCHORS = [(0,0),(302,0),(604,0),(0,180),(604,180),(0,400),(604,400),
           (0,595),(200,595),(400,595),(604,595),(239,360),(331,316),
           (502,250),(500,420),(384,490),(232,528),(52,482)]
SCALE = np.array(SIZE) / CELL
Y, X = np.mgrid[:SIZE[1], :SIZE[0]]
PIXELS = np.stack((X, Y), axis=-1)


def ease(start, end, value):
    u = np.clip((value-start) / (end-start), 0, 1)
    return u*u*(3-2*u)


@cache
def poses():
    sheet = Image.open(ART / "family.png").convert("RGBA")
    result = []
    for left, top in [(0,0),(607,0),(0,645),(607,645)]:
        cell = sheet.crop((left, top, left + CELL[0], top + CELL[1]))
        result.append(np.array(cell.convert("RGBa").resize(SIZE, Image.Resampling.LANCZOS)))
    return result


def turn(index, amount):
    a, b = poses()[index:index + 2]
    if amount <= 0 or amount >= 1:
        pixels = a if amount <= 0 else b
    else:
        p, q = [np.array(ANCHORS + FATHER[i] + GIRL[i] + PROFILES[i]) * SCALE
                for i in (index, index + 1)]
        # Inverse-map both drawings to the same interpolated silhouette before
        # mixing their paint. Interpolating opacity alone makes two noses.
        middle = p + amount * (q - p)
        delta = LinearNDInterpolator(middle, q - p, fill_value=0)(PIXELS)
        def sample(frame, offset):
            coord = np.clip(PIXELS + offset, (0, 0), (SIZE[0]-1, SIZE[1]-1))
            ix, iy = coord.astype(int).transpose(2, 0, 1)
            fx, fy = (coord % 1).transpose(2, 0, 1)[:, :, :, None]
            jx, jy = np.minimum(ix+1, SIZE[0]-1), np.minimum(iy+1, SIZE[1]-1)
            return ((1-fy) * ((1-fx)*frame[iy, ix] + fx*frame[iy, jx]) +
                    fy * ((1-fx)*frame[jy, ix] + fx*frame[jy, jx]))
        pixels = ((1-amount)*sample(a, -amount*delta) +
                  amount*sample(b, (1-amount)*delta)).astype("uint8")
    return Image.frombytes("RGBa", SIZE, pixels.tobytes()).convert("RGBA")


def put_family(scene, t):
    # One final step toward the shore. Its horizontal drift and bob settle
    # before the father's head moves. The girl follows on the last two poses.
    step = ease(0, .70, t)
    x = 385 + 20 * step
    y = 131 - 6 * math.sin(math.pi*step) + 2*step
    knots = (.85, 1.25, 1.66, 2.13)
    index = min(2, max(0, int(np.searchsorted(knots, t, side="right")) - 1))
    pair = turn(index, ease(knots[index], knots[index+1], t))
    y += .9 * math.sin((t-.7)*2.6) * ease(.7, 1.3, t)
    scene.paste(pair, (round(x), round(y)), pair)
