"""입체 조각 도구. 거리장(SDF)을 격자에 쌓아 하나로 이어진 표면을 뽑는다.

좌표는 Blender와 같다: x = 인물의 왼쪽(+), y = 뒤(+)·앞(-), z = 위(+). 단위 m.
부분마다 이름표(label)를 남겨 색·뼈 무게를 나중에 정확히 붙인다.
"""
import numpy as np

def v(*a): return np.array(a, dtype=np.float32)
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t
def interp(z, zs, vs): return np.interp(z, zs, vs).astype(np.float32)
def smooth_interp(z, zs, vs):
    from scipy.interpolate import PchipInterpolator
    f = PchipInterpolator(zs, vs, extrapolate=True)
    return f(np.clip(z, zs[0], zs[-1])).astype(np.float32)
def rot(ax, ay, az):
    cx, sx, cy, sy, cz, sz = np.cos(ax), np.sin(ax), np.cos(ay), np.sin(ay), np.cos(az), np.sin(az)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])).astype(np.float32)

class Noise:
    """부드러운 3차원 잡음 (격자 보간)."""
    def __init__(self, seed=1, n=32):
        self.n = n; self.g = np.random.default_rng(seed).uniform(-1, 1, (n, n, n)).astype(np.float32)
    def __call__(self, X, Y, Z, f):
        n = self.n; out = 0
        p = [np.asarray(a, np.float32) * f + 57.3 for a in (X, Y, Z)]
        i = [np.floor(a).astype(np.int32) for a in p]; t = [a - b for a, b in zip(p, i)]; t = [a * a * (3 - 2 * a) for a in t]
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    w = (t[0] if dx else 1 - t[0]) * (t[1] if dy else 1 - t[1]) * (t[2] if dz else 1 - t[2])
                    out = out + w * self.g[(i[0] + dx) % n, (i[1] + dy) % n, (i[2] + dz) % n]
        return out
    def fbm(self, X, Y, Z, f): return self(X, Y, Z, f) * .6 + self(X, Y, Z, f * 2.1) * .28 + self(X, Y, Z, f * 4.3) * .12

class Field:
    def __init__(self, lo, hi, vox):
        self.lo, self.vox = np.array(lo, np.float32), float(vox)
        self.n = np.ceil((np.array(hi) - np.array(lo)) / vox).astype(int) + 1
        self.ax = [self.lo[i] + np.arange(self.n[i], dtype=np.float32) * vox for i in range(3)]
        self.D = np.full(self.n, 1.0, np.float32); self.L = np.zeros(self.n, np.uint8)
    def like(self):
        """같은 격자의 빈 거리장."""
        import copy; g = copy.copy(self); g.D = np.full(self.n, 1.0, np.float32); g.L = np.zeros(self.n, np.uint8); return g
    def _sub(self, lo, hi, pad):
        s = []
        for i in range(3):
            a = int(np.floor((lo[i] - pad - self.lo[i]) / self.vox)); b = int(np.ceil((hi[i] + pad - self.lo[i]) / self.vox)) + 1
            s.append(slice(max(0, a), min(self.n[i], max(b, 1))))
        X, Y, Z = np.meshgrid(self.ax[0][s[0]], self.ax[1][s[1]], self.ax[2][s[2]], indexing='ij', sparse=True)
        return tuple(s), X, Y, Z
    def add(self, sdf, lo, hi, label, k=0.0, pad=0.02):
        s, X, Y, Z = self._sub(lo, hi, pad + k)
        d = sdf(X, Y, Z).astype(np.float32); D = self.D[s]; L = self.L[s]
        if k > 0:
            h = np.clip(k - np.abs(D - d), 0, None) / k; out = np.minimum(D, d) - h * h * k * .25
        else: out = np.minimum(D, d)
        if label: L[:] = np.where(d < D, label, L)
        self.D[s] = out
    def cut(self, sdf, lo, hi, k=0.0, label=None, pad=0.02):
        """sdf 안쪽을 파낸다. label을 주면 파인 면에 그 이름표."""
        s, X, Y, Z = self._sub(lo, hi, pad + k)
        d = -sdf(X, Y, Z).astype(np.float32); D = self.D[s]
        if k > 0:
            h = np.clip(k - np.abs(D - d), 0, None) / k; out = np.maximum(D, d) + h * h * k * .25
        else: out = np.maximum(D, d)
        if label: self.L[s] = np.where((d > D) & (d > -2 * self.vox), label, self.L[s])
        self.D[s] = out
    def push(self, amount, lo, hi, pad=0.0):
        """표면을 amount(X,Y,Z)만큼 부풀린다(+) / 누른다(-)."""
        s, X, Y, Z = self._sub(lo, hi, pad); self.D[s] -= amount(X, Y, Z).astype(np.float32)
    def paint(self, inside, lo, hi, label, only=None):
        s, X, Y, Z = self._sub(lo, hi, 0); m = inside(X, Y, Z); L = self.L[s]
        if only is not None: m = m & np.isin(L, only)
        L[np.broadcast_to(m, L.shape)] = label
    def mesh(self):
        from skimage.measure import marching_cubes
        V, F, N, _ = marching_cubes(self.D, 0.0, spacing=(self.vox,) * 3)
        i = np.clip(np.round(V / self.vox).astype(int), 0, self.n - 1); lab = self.L[i[:, 0], i[:, 1], i[:, 2]]
        # 이름표는 표면 바로 안쪽에서 읽는 편이 정확하다
        j = np.clip(np.round((V - N * -self.vox * 0.6) / self.vox).astype(int), 0, self.n - 1)
        F = F.copy(); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
        if float((a * np.cross(b, c)).sum()) < 0: F = F[:, ::-1].copy()      # 면은 늘 바깥을 본다
        return V + self.lo, F, lab

# ---- 기본 모양: (함수, 최소, 최대)를 돌려준다
def ellipsoid(c, r, R=None):
    c, r = v(*c), v(*r); m = float(r.max())
    def f(X, Y, Z):
        x, y, z = X - c[0], Y - c[1], Z - c[2]
        if R is not None: x, y, z = [R[0, i] * x + R[1, i] * y + R[2, i] * z for i in range(3)]
        k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    return f, c - m, c + m
def cone(a, b, ra, rb):
    """두 끝 반지름이 다른 둥근 막대."""
    a, b = v(*a), v(*b); ab = b - a; L2 = float(ab @ ab); m = max(ra, rb)
    def f(X, Y, Z):
        t = np.clip(((X - a[0]) * ab[0] + (Y - a[1]) * ab[1] + (Z - a[2]) * ab[2]) / L2, 0, 1)
        return np.sqrt((X - a[0] - t * ab[0]) ** 2 + (Y - a[1] - t * ab[1]) ** 2 + (Z - a[2] - t * ab[2]) ** 2) - (ra + (rb - ra) * t)
    return f, np.minimum(a, b) - m, np.maximum(a, b) + m
def box(c, h, r=0.004, R=None):
    c, h = v(*c), v(*h); m = float(np.linalg.norm(h))
    def f(X, Y, Z):
        x, y, z = X - c[0], Y - c[1], Z - c[2]
        if R is not None: x, y, z = [R[0, i] * x + R[1, i] * y + R[2, i] * z for i in range(3)]
        q = [np.abs(a) - (hh - r) for a, hh in zip((x, y, z), h)]
        return np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
    return f, c - m, c + m
def torus(c, R0, r, R=None, squash=1.0):
    c = v(*c); m = R0 + r
    def f(X, Y, Z):
        x, y, z = X - c[0], Y - c[1], Z - c[2]
        if R is not None: x, y, z = [R[0, i] * x + R[1, i] * y + R[2, i] * z for i in range(3)]
        q = np.sqrt(x * x + y * y) - R0; return np.sqrt(q * q + (z / squash) ** 2) - r
    return f, c - m, c + m
def tube(pts, rad, flat=None):
    """점들을 잇는 관. rad: 점마다 반지름. flat=(법선, 비율)이면 그 방향으로 납작하다."""
    P = np.array(pts, np.float32); r = np.broadcast_to(np.array(rad, np.float32), (len(P),)); m = float(r.max())
    def f(X, Y, Z):
        best = None
        for i in range(len(P) - 1):
            a, ab = P[i], P[i + 1] - P[i]; L2 = max(float(ab @ ab), 1e-9)
            t = np.clip(((X - a[0]) * ab[0] + (Y - a[1]) * ab[1] + (Z - a[2]) * ab[2]) / L2, 0, 1)
            dx, dy, dz = X - a[0] - t * ab[0], Y - a[1] - t * ab[1], Z - a[2] - t * ab[2]; rr = r[i] + (r[i + 1] - r[i]) * t
            if flat is None: d = np.sqrt(dx * dx + dy * dy + dz * dz) - rr
            else:
                if np.ndim(flat[0]) == 2:
                    n0, n1 = [np.asarray(q, np.float32) for q in (flat[0][i], flat[0][i + 1])]; n = [n0[q] + (n1[q] - n0[q]) * t for q in range(3)]; m_ = np.sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2); n = [q / m_ for q in n]
                else: n = v(*flat[0]); n = n / np.linalg.norm(n)
                h = dx * n[0] + dy * n[1] + dz * n[2]; s2 = np.maximum(dx * dx + dy * dy + dz * dz - h * h, 0)
                q0, q1 = np.sqrt(s2) - rr, np.abs(h) - rr * flat[1]; e = .002
                d = np.sqrt(np.maximum(q0 + e, 0) ** 2 + np.maximum(q1 + e, 0) ** 2) + np.minimum(np.maximum(q0, q1) + e, 0) - e
            best = d if best is None else np.minimum(best, d)
        return best
    return f, P.min(0) - m, P.max(0) + m
def loft(zs, half_w, front, back, cx=0.0, power=2.4, extra=None):
    """수평 단면을 쌓은 몸통. front/back: 가운데(y=0)에서 앞·뒤로 나간 거리."""
    zs = np.array(zs, float); o = np.argsort(zs); zs = zs[o]; W, A, B = [np.array(a, float)[o] for a in (half_w, front, back)]
    C = np.broadcast_to(np.array(cx, float), zs.shape)[o] if np.ndim(cx) else np.full(zs.shape, float(cx))
    def f(X, Y, Z):
        z = Z; w, a, b, c = [smooth_interp(z, zs, q) for q in (W, A, B, C)]
        yy = np.where(Y < 0, Y / a, Y / b); xx = (X - c) / w
        k = (np.abs(xx) ** power + np.abs(yy) ** power) ** (1 / power)
        ang = np.sqrt(np.maximum(xx * xx + yy * yy, 1e-9)); scale = np.sqrt((xx * w) ** 2 + np.where(Y < 0, yy * a, yy * b) ** 2) / ang
        d = (k - 1) * scale * .92
        if extra is not None: d = d - extra(X, Y, Z)
        return np.maximum(d, np.maximum(zs[0] - Z, Z - zs[-1]))
    lo = v(-(W.max()) + C.min() - .02, -A.max() - .02, zs[0]); hi = v(W.max() + C.max() + .02, B.max() + .02, zs[-1]); return f, lo, hi
def limb(pts, ts, ra, rb=None, up=(0, -1, 0), extra=None, round_ends=True):
    """뼈 사슬(점 목록)을 따라가는 팔다리. ts(0..1)마다 두 방향 반지름. extra(t, 각도)는 주름."""
    P = np.array(pts, np.float32); seg = np.linalg.norm(np.diff(P, axis=0), axis=1); acc = np.concatenate([[0], np.cumsum(seg)]); tot = acc[-1]
    ra = np.array(ra, float); rb = ra if rb is None else np.array(rb, float); m = float(max(ra.max(), rb.max())) + .012; ts = np.array(ts, float)
    def f(X, Y, Z):
        best = None
        for i in range(len(P) - 1):
            a, ab = P[i], P[i + 1] - P[i]; L = seg[i]; d_ = ab / L; e1 = np.cross(d_, v(*up)); e1 /= np.linalg.norm(e1); e2 = np.cross(e1, d_)
            q = [X - a[0], Y - a[1], Z - a[2]]; s = q[0] * d_[0] + q[1] * d_[1] + q[2] * d_[2]; sc = np.clip(s, 0, L)
            h1 = q[0] * e1[0] + q[1] * e1[1] + q[2] * e1[2]; h2 = q[0] * e2[0] + q[1] * e2[1] + q[2] * e2[2]
            t = (acc[i] + sc) / tot; r1, r2 = smooth_interp(t, ts, ra), smooth_interp(t, ts, rb)
            k = np.sqrt((h1 / r1) ** 2 + (h2 / r2) ** 2); rr = np.where(k > 1e-4, np.sqrt(h1 * h1 + h2 * h2) / np.maximum(k, 1e-4), r1)
            d = (k - 1) * rr * .95
            if extra is not None: d = d - extra(t, np.arctan2(h1, h2))
            over = s - sc; d = np.where(over != 0, np.sqrt(np.maximum(d, 0) ** 2 + over ** 2) + np.minimum(d, 0) * (np.abs(over) < 1e-6) if not round_ends else np.sqrt(np.maximum(d + r1 * .5, 0) ** 2 + over ** 2) - r1 * .5, d)
            best = d if best is None else np.minimum(best, d)
        return best
    return f, P.min(0) - m, P.max(0) + m
def pack(field, prim, label, k=0.0): field.add(prim[0], prim[1], prim[2], label, k)
