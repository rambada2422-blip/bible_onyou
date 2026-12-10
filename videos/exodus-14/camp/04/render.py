"""Animate the six seconds before the cloud moves between the two camps."""
import argparse
import subprocess
import tempfile
from pathlib import Path

import cv2
import numpy as np
from scipy.spatial import Delaunay

import poses

HERE = Path(__file__).resolve().parent
WIDTH, HEIGHT, FPS = 768, 512, 24
X, Y = np.meshgrid(np.arange(WIDTH, dtype=np.float32), np.arange(HEIGHT, dtype=np.float32))
GRID = np.dstack((X, Y))
cv2.setNumThreads(1)


def ease(value):
    value = np.clip(value, 0, 1)
    return value * value * (3 - 2 * value)


def beat(t, start, end):
    return ease((t - start) / (end - start))


def sample(img, coords):
    return cv2.remap(img, coords.astype(np.float32), None, cv2.INTER_LINEAR,
                     borderMode=cv2.BORDER_REPLICATE)


def painting(name, jar):
    full = cv2.imread(str(HERE / 'art' / (name + '.png')))
    if full is None:
        raise FileNotFoundError(name)
    image = cv2.resize(full, (WIDTH, HEIGHT), interpolation=cv2.INTER_AREA)
    # The child's hair and shoulder pass in front of the water jar from cut 03.
    h, w = jar.shape[:2]
    patch = image[248:248+h, 170:170+w]
    alpha = jar[:, :, 3:] / 255
    patch[:] = np.uint8(jar[:, :, :3]*alpha + patch*(1-alpha) + .5)
    return image


def pose_maps(segment):
    """Map a common mid-pose mesh back into each untouched painting."""
    fixed = poses.FIXED + [(x, y) for y in (0, HEIGHT - 1)
                           for x in (0, 128, 256, 384, 512, 640, WIDTH - 1)]
    fixed += [(x, y) for y in (100, 200, 300, 400) for x in (0, 540, WIDTH - 1)]
    landmarks = poses.FATHER + poses.MOTHER + poses.CHILD + poses.NEIGHBORS + poses.MOSES
    landmarks += [[point, point, point] for point in fixed]
    a, b = np.float32(landmarks).transpose(1, 0, 2)[segment:segment+2]
    mesh = Delaunay((a + b) * .5)
    triangle = mesh.find_simplex(GRID)
    affine = mesh.transform[triangle]
    weights = np.einsum('...ij,...j->...i', affine[:, :, :2], GRID - affine[:, :, 2])
    weights = np.dstack((weights, 1 - weights.sum(axis=2)))
    vertices = mesh.simplices[triangle]
    return [np.einsum('...i,...ij->...j', weights, points[vertices]).astype(np.float32)
            for points in (a, b)]


def correspondence(first, last, segment):
    """Follow features such as eyelids and cloth between the hand-placed landmarks."""
    a, b = pose_maps(segment)
    gray_a, gray_b = (cv2.cvtColor(sample(img, coords), cv2.COLOR_BGR2GRAY)
                      for img, coords in [(first, a), (last, b)])
    flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    flow.setFinestScale(0)
    forward = flow.calc(gray_a, gray_b, None)
    backward = flow.calc(gray_b, gray_a, None)
    return sample(a, GRID + .5 * backward) - GRID, sample(b, GRID + .5 * forward) - GRID


def region(outline, softness=2.5):
    mask = np.zeros((HEIGHT, WIDTH), np.float32)
    cv2.fillPoly(mask, [np.int32(outline)], 1)
    return cv2.GaussianBlur(mask, (0, 0), softness)


# Each contour contains both silhouettes of its actor. The overlapping edges follow
# the visible depth order, with the child in front of the parents' clothing.
ACTORS = [
    ('neighbors', .95, 2.5, [(0,95),(355,95),(365,264),(315,329),(201,295),(0,220)]),
    ('moses', .45, 1.85, [(360,0),(471,0),(478,72),(461,118),(416,120),
                          (402,260),(342,275),(328,218),(282,216),(280,170),(350,163)]),
    ('father', 1.28, 2.46, [(5,199),(43,132),(48,102),(114,96),(148,120),
                            (146,183),(128,207),(142,298),(158,378),(166,485),(0,485)]),
    ('mother', 2.08, 3.22, [(124,212),(142,159),(166,135),(199,135),(221,151),
                            (233,173),(231,202),(209,216),(229,267),(209,443),
                            (175,473),(162,308),(130,288)]),
    ('child', 2.88, 4.28, [(210,267),(214,239),(233,224),(269,221),(300,239),
                           (305,284),(296,304),(329,311),(338,367),(306,415),
                           (306,511),(206,511),(208,308)]),
]


def bell(x, y, rx, ry):
    return np.exp(-((X-x)/rx)**2 - ((Y-y)/ry)**2)


class Shot:
    def __init__(self):
        jars = cv2.imread(str(HERE / 'art' / 'water-jar.png'), cv2.IMREAD_UNCHANGED)
        self.keys = [painting(name, jar) for name, jar in
                     zip(('troubled', 'turning', 'listening'), np.hsplit(jars, 3))]
        self.maps = [correspondence(self.keys[i], self.keys[i+1], i) for i in range(2)]
        # Use one clean drawing for the open fingers for the whole gesture.
        # The wrist and sleeve lower together toward the listeners.
        self.arm = region([(280,173),(331,164),(355,151),(375,138),(389,164),
                           (378,210),(364,262),(342,272),(330,222),(278,218)], 3)
        self.actors = [(start, end, region(outline)) for _, start, end, outline in ACTORS]
        self.father = bell(90, 160, 50, 75)
        self.mother = bell(189, 182, 36, 54)
        self.neighbor_hand = bell(245, 172, 16, 27)
        self.cloth = bell(280, 353, 40, 39)
        self.open_hand = bell(314, 198, 57, 67)
        self.jaw = bell(396, 80, 11, 10)
        self.nod = bell(402, 71, 37, 61)
        # Water begins beyond the right contour of Moses's mantle and ends at the surf.
        shore_y = np.interp(X, [518, 533, 560, 600, 650, 700, 767],
                             [281, 300, 315, 337, 366, 393, 426])
        self.water = ease((X - 535) / 13) * ease((Y - 134) / 12) * ease((shore_y - Y) / 7)

    def motion(self, t):
        """Secondary movement in screen pixels. The planted staff and sandals stay fixed."""
        dx = np.zeros_like(X)
        dy = np.zeros_like(Y)
        unrest = 1 - beat(t, .55, 2.7)
        dx += self.father * unrest * (2.5*np.sin(4.1*t) - 1)
        dy += self.mother * (1 - beat(t, 1.5, 3.15)) * 2.0*np.sin(3.4*t + .8)
        dy += self.neighbor_hand * (1 - beat(t, 1.7, 2.9)) * 3.1*np.sin(5.4*t)
        dy += self.cloth * (1 - beat(t, 2.5, 4.3)) * (1.8*np.sin(3.7*t) + 1)
        dy += self.open_hand * (15*(1-beat(t, .43, 1.95)) + 3.2*np.sin(np.pi*beat(t, 0, 1.1)) -
                                2.1*np.sin(np.pi*beat(t, 1.7, 3.2)))
        dx -= self.open_hand * 6*(1-beat(t, .43, 1.95))
        phrase = beat(t, .02, .35) * (1 - beat(t, 3.75, 4.7))
        dy += self.jaw * phrase * (1.25*np.sin(11*t) + .45*np.sin(17*t))
        dy += self.nod * (2.8*np.sin(np.pi*beat(t, .12, 1.65)) -
                          1.8*np.sin(np.pi*beat(t, 2.6, 4.55)))
        depth = np.clip((Y - 133) / 190, 0, 1)
        wave = Y * .16 + X * .022 - 2.5*t
        dy += self.water * depth * (2.1*np.sin(wave) + .8*np.sin(Y*.09 + X*.034 - 1.8*t))
        dx += self.water * depth * (2.7*np.cos(wave) + 1.3*np.sin(X*.048 - 1.7*t))
        return np.dstack((dx, dy))

    def frame(self, t):
        phase = np.ones_like(X)
        for start, end, mask in self.actors:
            phase += mask * (beat(t, start, end) - phase)
        phase += self.arm * (1-phase)
        # Ease out of the close framing as the last family member lifts his eyes.
        zoom = 1 + .055 * (1 - beat(t, .1, 4.85))
        focus = np.float32([310, 199])
        screen = focus + (GRID - focus) / zoom
        pos = screen + sample(self.motion(t), screen)
        p = np.clip(sample(phase, pos), 0, 1)
        result = sample(self.keys[-1], pos)
        # The sky, shore and planted staff sample a single plate throughout.
        # Only solve the mesh in the area currently turning between two drawings.
        for i, (lo, hi) in enumerate([(0., .62), (.62, 1.)]):
            active = (p >= lo) & (p < hi)
            bounds = cv2.boundingRect(np.uint8(active))
            x, y, w, h = bounds
            if not w:
                continue
            crop = np.s_[y:y+h, x:x+w]
            local = pos[crop]
            part = np.clip((p[crop] - lo) / (hi - lo), 0, 1)[:, :, None]
            a, b = self.maps[i]
            mid = local.copy()
            for _ in range(4):
                mid = local - (sample(a, mid)*(1-part) + sample(b, mid)*part)
            travel = sample(b-a, mid)
            early = sample(self.keys[i], local - part*travel)
            late = sample(self.keys[i+1], local + (1-part)*travel)
            mix = ease(np.clip((part-.16)/.68, 0, 1))
            pixels = np.uint8(early*(1-mix) + late*mix + .5)
            np.copyto(result[crop], pixels, where=active[crop][:, :, None])
        return result


def render(path):
    shot = Shot()
    path = path.resolve()
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as temp:
        movie = Path(temp) / 'shot.mp4'
        cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'rawvideo',
               '-pix_fmt', 'bgr24', '-s', f'{WIDTH}x{HEIGHT}', '-r', str(FPS),
               '-i', '-', '-an', '-c:v', 'libx264', '-profile:v', 'main',
               '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium',
               '-movflags', '+faststart', str(movie)]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
            for n in range(6*FPS):
                encoder.stdin.write(shot.frame(n/FPS).tobytes())
            encoder.stdin.close()
            if encoder.wait():
                raise RuntimeError('FFmpeg failed to encode the cut.')
        movie.replace(path)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', nargs='?', type=Path, default=HERE / 'shot.mp4')
    render(parser.parse_args().output)
