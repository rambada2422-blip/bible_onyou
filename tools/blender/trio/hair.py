"""머리카락: 두피에서 자라 흐르는 도톰한 가닥들. 가닥마다 길잡이 곡선, 폭, 두께를 갖는다."""
import numpy as np
from sdfkit import ss, smooth_interp
from scipy.interpolate import CubicSpline

class Hair:
    LOD, SIDES = 1.0, 6      # 게임용은 마디와 단면을 줄인다
    def __init__(self, center, radii, seed=1):
        self.c, self.r = np.asarray(center, float), np.asarray(radii, float); self.rng = np.random.default_rng(seed); self.V, self.F, self.UV, self.T, self.N = [], [], [], [], []; self.count = 0
    def on(self, az, el, lift=0.0):
        """az 0=앞, +90=인물의 왼쪽, 180=뒤. el 90=정수리. 두피 위 lift(m)만큼 뜬 점."""
        a, e = np.radians(az), np.radians(el); d = np.array([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)]); return self.c + d * self.r + d * lift
    def out(self, p):
        n = (p - self.c) / self.r ** 2; return n / np.linalg.norm(n)
    def lock(self, pts, width, thick=None, segs=9, taper=(.55, 1, .9, .06), twist=0.0, shade=1.0, sides=6, normal=None):
        """pts를 지나는 가닥. 단면은 바깥이 둥근 렌즈꼴."""
        sides = min(sides, self.SIDES); segs = max(5, int(round(segs * self.LOD))); P = np.array(pts, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t /= t[-1]; cs = CubicSpline(t, P); u = np.linspace(0, 1, segs) ** .92; C = cs(u); D = cs(u, 1); D /= np.linalg.norm(D, axis=1)[:, None]
        w = np.interp(u, np.linspace(0, 1, len(taper)), taper) * width; th = (thick or width * .34) * np.interp(u, np.linspace(0, 1, len(taper)), taper) ** .8; base = self.count; ring = []
        for i in range(segs):
            n = self.out(C[i]) if normal is None else np.asarray(normal[i] if np.ndim(normal) == 2 else normal, float); n = n - D[i] * (n @ D[i]); n /= max(np.linalg.norm(n), 1e-6); b = np.cross(D[i], n)
            if twist: a = twist * u[i]; n, b = n * np.cos(a) + b * np.sin(a), b * np.cos(a) - n * np.sin(a)
            for k in range(sides):
                a = 2 * np.pi * k / sides; ca, sa = np.cos(a), np.sin(a); h = th[i] * (sa if sa > 0 else sa * .45)
                self.V.append(C[i] + b * ca * w[i] / 2 + n * h); self.UV.append(((k if k <= sides // 2 else sides - k) / (sides // 2), u[i])); self.T.append(u[i]); self.N.append(shade)
        for i in range(segs - 1):
            for k in range(sides):
                a, b_ = base + i * sides + k, base + i * sides + (k + 1) % sides; self.F += [(a, b_ + sides, b_), (a, a + sides, b_ + sides)]
        self.count += segs * sides
    def cap(self, inside, lift=.006, na=48, ne=20, shade=.72):
        """두피를 덮는 바탕. inside(az, el)이 참인 곳만."""
        base = self.count; idx = {}
        for j in range(ne + 1):
            for i in range(na):
                az, el = i * 360 / na - 180, 90 - j * 150 / ne; idx[i, j] = self.count; self.V.append(self.on(az, el, lift)); self.UV.append((i % 2 * 1.0, .15 + .5 * j / ne)); self.T.append(.12); self.N.append(shade); self.count += 1
        for j in range(ne):
            for i in range(na):
                az, el = (i + .5) * 360 / na - 180, 90 - (j + .5) * 150 / ne
                if not inside(az, el): continue
                a, b, c, d = idx[i, j], idx[(i + 1) % na, j], idx[(i + 1) % na, j + 1], idx[i, j + 1]; self.F += [(a, d, c), (a, c, b)]
    def arrays(self): return np.array(self.V, np.float32), np.array(self.F, np.int32), np.array(self.UV, np.float32), np.array(self.T, np.float32), np.array(self.N, np.float32)

def strand_texture(colors, size=256, seed=2):
    """가로 = 가닥 폭, 세로 = 뿌리(0)에서 끝(1). colors: 뿌리, 가운데, 결의 밝은 줄, 끝."""
    rng = np.random.default_rng(seed); u = np.linspace(0, 1, size); vv = np.linspace(0, 1, size)[:, None]; root, mid, hi, tip = [np.array(c, float) for c in colors]
    base = root * (1 - ss(0, .30, vv))[..., None] + mid * (ss(0, .30, vv) * (1 - ss(.62, 1, vv)))[..., None] + tip * ss(.62, 1, vv)[..., None]; line = np.zeros((size, size))
    for i in range(46): x, w, a = rng.uniform(0, 1), rng.uniform(.004, .022), rng.uniform(-.55, .7); bend = .03 * np.sin(vv * rng.uniform(1, 4) + rng.uniform(0, 6)); line += a * np.exp(-((u + bend - x) / w) ** 2)
    edge = (np.abs(u - .0) < 0) * 0 + ss(.0, .22, u); sheen = np.exp(-((vv - .34) / .10) ** 2) * .55 + np.exp(-((vv - .74) / .10) ** 2) * .28
    im = base * (1 + .16 * line[..., None]) * (.70 + .30 * edge)[None, :, None] + (hi - base) * (np.clip(.45 + line * .6, 0, 1) * sheen)[..., None] * .8
    return np.clip(im, 0, 255).astype(np.uint8)
