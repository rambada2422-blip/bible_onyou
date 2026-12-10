"""Turn the painted profiles through a registered frontal drawing."""
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from scipy.spatial import Delaunay

ATLAS = Path(__file__).with_name('art') / 'faces.png'
ROWS = {'adult': (0, 254), 'mother': (254, 511),
        'child': (511, 762), 'elder': (762, 1024)}
SIZE = 144

# Fractional coordinates inside each trimmed portrait. Alignment of the nose,
# lips and brows matters more than the outline during the quick turn.
PROFILE = [(0.48, .035), (.18, .23), (.19, .34), (.24, .37), (.28, .38),
           (.045, .52), (.09, .60), (.12, .67), (.20, .74),
           (.24, .89), (.52, .95), (.82, .78), (.80, .30), (.53, .52)]
FRONTAL = [(.50, .035), (.27, .24), (.30, .34), (.35, .37), (.40, .38),
           (.51, .52), (.43, .62), (.51, .69), (.59, .71),
           (.52, .89), (.58, .95), (.86, .78), (.86, .30), (.71, .39)]


@lru_cache(maxsize=None)
def portraits(kind):
    row = 'mother' if kind == 'traveler' else kind
    top, bottom = ROWS[row]
    poses = []
    with Image.open(ATLAS) as atlas:
        for col in range(3):
            cell = atlas.crop((512*col, top, 512*(col+1), bottom))
            box = cell.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox()
            cell = cell.crop(box)
            if kind == 'traveler':
                # Her headcloth continues into the sand-coloured veil under the bundle.
                pixels = np.array(cell)
                r, g, b = [pixels[:, :, i].astype(float) for i in range(3)]
                fabric = np.clip((r-g-28)/34, 0, 1) * np.clip((r/(g+1)-1.4)*3, 0, 1)
                fabric *= np.clip((.82 - np.indices(r.shape)[0]/len(r))*3.5, 0, 1)
                for i, lift in enumerate((19, 38, 35)):
                    pixels[:, :, i] = np.clip(pixels[:, :, i]+lift*fabric, 0, 255)
                cell = Image.fromarray(pixels)
            poses.append(cell.convert('RGBa').resize((SIZE, SIZE), Image.Resampling.LANCZOS))
    return poses


def landmarks(points, mirrored):
    border = [(0, 0), (.5, 0), (1, 0), (0, .5), (1, .5),
              (0, 1), (.5, 1), (1, 1)]
    face = [(1-x if mirrored else x, y) for x, y in points]
    return np.array(border + face) * (SIZE-1)


@lru_cache(maxsize=192)
def turn(kind, step):
    """-12 looks inland; 0 faces camera; 12 looks towards Moses."""
    images = portraits(kind)
    if step in (-12, 0, 12):
        return images[1 + step//12].convert('RGBA')
    fraction = abs(step)/12
    right = step > 0
    front = landmarks(FRONTAL, right)
    side = landmarks(PROFILE, right)
    target = front + (side-front)*fraction
    triangles = Delaunay(target)
    yy, xx = np.mgrid[:SIZE, :SIZE]
    grid = np.stack((xx, yy), axis=-1)
    indices = triangles.find_simplex(grid)
    transform = triangles.transform[indices]
    weights = np.einsum('...ij,...j->...i', transform[:, :, :2], grid-transform[:, :, 2])
    weights = np.dstack((weights, 1-weights.sum(axis=2)))
    corners = triangles.simplices[indices]

    def sample(paint, points):
        coords = np.einsum('...i,...ij->...j', weights, points[corners])
        pixels = np.asarray(paint, dtype=float)
        return np.stack([map_coordinates(pixels[:, :, c], (coords[:, :, 1], coords[:, :, 0]),
                                         order=1, mode='nearest') for c in range(4)], axis=2)

    a = sample(images[1], front)
    b = sample(images[2 if right else 0], side)
    pixels = np.clip(a*(1-fraction) + b*fraction, 0, 255).astype('uint8')
    return Image.frombytes('RGBa', (SIZE, SIZE), pixels.tobytes()).convert('RGBA')
