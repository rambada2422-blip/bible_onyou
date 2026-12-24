"""뭉게구름: 3차원 부피(복셀)를 만들고, 지상 시점의 파노라마로 직접 광선 계산해 하늘 돔에 쓴다.
큰 덩이 위에 작은 덩이가 네 세대에 걸쳐 돋는 꽃양배추 모양. 해 쪽·하늘 쪽 광학 두께를 복셀마다 구해 볕과 그늘을 넣는다.
실행: python clouds.py bake <가로px> [출력.exr]      (4코어 CPU 에서 몇 분, numba 필요)"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from scipy.ndimage import distance_transform_edt

LON0, LON1, LAT0, LAT1 = -64.0, 74.0, -1.0, 52.0      # 파노라마의 범위(도)
DOME = os.path.join(ROOT, 'assets', 'cloud_dome.exr')
SUN = (13.0, 4.0)                                      # 화면에 보이는 해의 방위·높이

# 방위, 가로 반폭(도), 꼭대기 높이(도), 바닥 높이(도), 거리, 봉우리[(자리 -1~1, 높이 0~1, 폭)], 짙기, 씨
LAYOUT = [
    dict(az=-34, hw=17, top=19.5, base=1.2, d=1.0, tw=[(-.42, 1.0, .30), (.05, .72, .22), (.45, .46, .26), (-.85, .62, .25)], k=1, s=11),
    dict(az=-13.5, hw=10, top=9.6, base=1.6, d=1.5, tw=[(-.35, .9, .30), (.30, 1.0, .26), (.8, .5, .25)], k=1, s=12),
    dict(az=-1.5, hw=11.5, top=12.6, base=1.8, d=1.2, tw=[(-.26, 1.0, .25), (.14, .86, .24), (-.66, .66, .26), (.56, .52, .30)], k=1, s=23),
    dict(az=8.5, hw=6.5, top=5.4, base=2.4, d=1.9, tw=[(-.4, 1.0, .35), (.35, .7, .35)], k=.8, s=14),
    dict(az=22.5, hw=8.5, top=10.6, base=2.2, d=1.35, tw=[(-.10, 1.0, .24), (.42, .78, .24), (-.62, .42, .25)], k=1, s=35),
    dict(az=39, hw=11, top=13.2, base=1.8, d=1.1, tw=[(.10, 1.0, .24), (-.38, .70, .24), (.62, .66, .26)], k=1, s=16),
    dict(az=60, hw=13, top=16.5, base=1.4, d=1.0, tw=[(-.25, 1.0, .28), (.35, .8, .3)], k=1, s=17),
    dict(az=-58, hw=11, top=13.0, base=1.4, d=1.2, tw=[(.2, 1.0, .3), (-.4, .7, .3)], k=1, s=18),
    # 오른쪽 위의 조각 뭉게구름 (36쪽 오른쪽 위)
    dict(az=33, hw=5.2, top=24.2, base=20.6, d=.8, tw=[(-.3, 1.0, .3), (.4, .7, .3)], k=.16, s=41), dict(az=41.5, hw=4.2, top=20.4, base=17.6, d=.8, tw=[(.1, 1.0, .4), (-.6, .6, .3)], k=.14, s=42), dict(az=27.0, hw=2.2, top=20.2, base=18.9, d=.8, tw=[(0, 1.0, .5)], k=.12, s=43), dict(az=-47, hw=5.0, top=26.0, base=22.6, d=.8, tw=[(.3, 1.0, .3), (-.4, .7, .3)], k=.14, s=44),
    # 멀리 지평선에 깔린 낮은 구름 띠
    dict(az=-24, hw=10, top=5.6, base=1.6, d=2.4, tw=[(-.4, .8, .35), (.3, 1.0, .35)], k=.8, s=19), dict(az=31, hw=8, top=6.0, base=2.0, d=2.4, tw=[(0, 1.0, .4), (.6, .7, .3)], k=.8, s=20), dict(az=48, hw=8, top=6.6, base=1.8, d=2.4, tw=[(0, 1.0, .4), (-.6, .7, .3)], k=.8, s=21),
]
# 높이 뜬 얇은 조각구름: 방위, 높이, 가로·세로 반폭(도), 기울기, 짙기, 씨
WISPS = [(35, 26, 13, 4.2, 12, .50, 1), (-48, 27, 13, 4.0, -8, .42, 3), (24, 33, 11, 2.8, 14, .34, 4), (-20, 34, 13, 3.0, -6, .28, 5), (6, 40, 15, 3.0, 5, .24, 6), (60, 33, 12, 4, 8, .4, 7), (-38, 42, 14, 3.2, -10, .26, 8)]


def balls(L):
    """큰 덩이 -> 작은 덩이 네 세대. 높이 1, 가로 반폭 W 로 맞춘 좌표. 반환 (n,4) x,y,z,r"""
    r = np.random.default_rng(L['s'] * 77); W = L['hw'] / (L['top'] - L['base']); env = lambda x: max(h * math.exp(-((x / W - c) / w)**2) for c, h, w in L['tw']); B0 = []
    for x in np.arange(-.88 * W, .88 * W, .17):
        e = max(env(x), .24) * (1 - .72 * (abs(x) / W)**4); z = .10
        while True:
            q = r.uniform(.12, .19) * (.72 + .45 * e); B0.append((x + r.normal(0, .05), r.uniform(-.24, .24), min(z, max(e - q, .06)), q)); z += q * r.uniform(.9, 1.3)
            if z > e - q * .8: break
    gen = [np.array(B0)]
    for n, sc in ((14, .50), (10, .47), (7, .46)):
        P = gen[-1]; d = r.normal(size=(len(P), n, 3)); d[..., 2] = d[..., 2] * .75 + .42; d /= np.linalg.norm(d, axis=2)[..., None]; q = P[:, None, 3] * sc * r.uniform(.62, 1.22, (len(P), n)); c = P[:, None, :3] + d * (P[:, None, 3] * r.uniform(.78, .98, (len(P), n)))[..., None]; C = np.c_[c.reshape(-1, 3), q.ravel()]
        A = np.concatenate(gen[:1]); deep = np.zeros(len(C), bool)
        for a in A: deep |= np.linalg.norm(C[:, :3] - a[:3], axis=1) < a[3] * .74                    # 속에 파묻힌 덩이는 버린다
        gen.append(C[~deep & (C[:, 2] > .02) & (C[:, 1] < .42)])
    return np.concatenate(gen), W


import numba as nb
fast = nb.njit(parallel=True, fastmath=True, cache=False)
one = nb.njit(fastmath=True, inline='always')


@one
def h3(i, j, k):
    n = (i * 73856093) ^ (j * 19349663) ^ (k * 83492791); n = (n << 13) ^ n; n = (n * (n * n * 15731 + 789221) + 1376312589) & 0x7fffffff; return n / 1073741824.0 - 1.0


@one
def noise(x, y, z):
    i, j, k = int(math.floor(x)), int(math.floor(y)), int(math.floor(z)); u, v, w = x - i, y - j, z - k; u, v, w = u * u * (3 - 2 * u), v * v * (3 - 2 * v), w * w * (3 - 2 * w)
    a = h3(i, j, k) * (1 - u) + h3(i + 1, j, k) * u; b = h3(i, j + 1, k) * (1 - u) + h3(i + 1, j + 1, k) * u; c = h3(i, j, k + 1) * (1 - u) + h3(i + 1, j, k + 1) * u; d = h3(i, j + 1, k + 1) * (1 - u) + h3(i + 1, j + 1, k + 1) * u
    return (a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w


@fast
def field(B, W, nx, ny, nz, h, seed):
    """부드러운 합집합 거리장 + 작은 볼록 잡음. 음수가 구름 속."""
    f = np.full((nx, ny, nz), 9.0, np.float32); x0, y0, z0 = -W - .12, -.62, -.08
    for i in nb.prange(nx):
        x = x0 + i * h
        for b in range(len(B)):
            bx, by, bz, r = B[b]; m = r * 1.32 + h
            if abs(x - bx) > m: continue
            j0, j1 = max(0, int((by - m - y0) / h)), min(ny, int((by + m - y0) / h) + 2); k0, k1 = max(0, int((bz - m - z0) / h)), min(nz, int((bz + m - z0) / h) + 2); s = r * .16
            for j in range(j0, j1):
                y = y0 + j * h; q = (x - bx)**2 + (y - by)**2
                for k in range(k0, k1):
                    d = math.sqrt(q + (z0 + k * h - bz)**2) - r; a = f[i, j, k]; t = min(1.0, max(0.0, .5 + .5 * (a - d) / s)); f[i, j, k] = a * (1 - t) + d * t - s * t * (1 - t)
        for j in range(ny):
            y = y0 + j * h
            for k in range(nz):
                if f[i, j, k] > .09: continue
                z = z0 + k * h; p, q, w = x + seed * 7.3, y + 3.1, z
                n = (abs(noise(p * 19, q * 19, w * 19)) - .30) * .030 + (abs(noise(p * 41, q * 41, w * 41)) - .30) * .017 + (abs(noise(p * 83, q * 83, w * 83)) - .3) * .008
                big = noise(p * 3.1, q * 3.1, w * 3.1) * .5 + .5; v = f[i, j, k] - n * 1.0; fl = (.075 + .05 * noise(p * 6, q * 6, 0.5) - z) * .8                    # 바닥은 평평하게
                f[i, j, k] = max(v, fl) + max(0.0, big - .60) * .05
    return f


@fast
def density(f, W, h, seed):
    nx, ny, nz = f.shape; d = np.zeros((nx, ny, nz), np.float32)
    for i in nb.prange(1, nx - 1):
        for j in range(1, ny - 1):
            for k in range(1, nz - 1):
                s = f[i, j, k]
                if s >= .02: continue
                x, y, z = i * h + seed * 5.7, j * h, k * h; soft = noise(x * 5, y * 5, z * 5) * .5 + .5; w = .010 + .045 * max(0.0, soft - .52) + .05 * max(0.0, .22 - z)
                t = min(1.0, max(0.0, (.004 - s) / w)); e = noise(x * 60, y * 60, z * 60) * .5 + .5; d[i, j, k] = t * t * (3 - 2 * t) * (1 - .55 * (1 - t) * e)
    return d


@one
def tri(a, x, y, z):
    i, j, k = int(x), int(y), int(z)
    if i < 0 or j < 0 or k < 0 or i >= a.shape[0] - 1 or j >= a.shape[1] - 1 or k >= a.shape[2] - 1: return 0.0
    u, v, w = x - i, y - j, z - k
    return ((a[i, j, k] * (1 - u) + a[i + 1, j, k] * u) * (1 - v) + (a[i, j + 1, k] * (1 - u) + a[i + 1, j + 1, k] * u) * v) * (1 - w) + ((a[i, j, k + 1] * (1 - u) + a[i + 1, j, k + 1] * u) * (1 - v) + (a[i, j + 1, k + 1] * (1 - u) + a[i + 1, j + 1, k + 1] * u) * v) * w


@fast
def shade(d, dx, dy, dz, h, st, reach):
    """각 칸에서 빛 쪽으로 본 광학 두께 (절반 해상도)."""
    nx, ny, nz = d.shape[0] // 2, d.shape[1] // 2, d.shape[2] // 2; o = np.zeros((nx, ny, nz), np.float32); n = int(reach / (h * st))
    for i in nb.prange(nx):
        for j in range(ny):
            for k in range(nz):
                x, y, z = i * 2.0, j * 2.0, k * 2.0; s = 0.0
                for q in range(n):
                    g = st * (q + .5); X, Y, Z = x + dx * g, y + dy * g, z + dz * g
                    if X < 0 or Y < 0 or Z < 0 or X >= d.shape[0] - 1 or Y >= d.shape[1] - 1 or Z >= d.shape[2] - 1: break
                    s += tri(d, X, Y, Z)
                o[i, j, k] = s * st * h
    return o


@one
def hg(c, g): return (1 - g * g) / (1 + g * g - 2 * g * c)**1.5 * .25


@fast
def march(img, rays, d, sd, tk, tu, tb, h, W, org, R, scale, sig, ck, cb, near):
    """앞에서 뒤로 광선을 따라가며 색과 가림을 쌓는다. img: (H,W,4) 이미 쌓인 앞쪽 구름 위에 이어 쌓는다."""
    H, Wd = img.shape[:2]; x0, y0, z0 = -W - .12, -.62, -.08; nx, ny, nz = d.shape; hx, hy, hz = x0 + (nx - 1) * h, y0 + (ny - 1) * h, z0 + (nz - 1) * h
    for r in nb.prange(H):
        for c in range(Wd):
            if img[r, c, 3] > .996: continue
            q = rays[r, c]; vx, vy, vz = R[0, 0] * q[0] + R[0, 1] * q[1], R[1, 0] * q[0] + R[1, 1] * q[1], q[2]; t0, t1 = 0.0, 1e9
            for o, v, lo, hi in ((org[0], vx, x0, hx), (org[1], vy, y0, hy), (org[2], vz, z0, hz)):
                if abs(v) < 1e-9: v = 1e-9
                a, b = (lo - o) / v, (hi - o) / v
                if a > b: a, b = b, a
                t0, t1 = max(t0, a), min(t1, b)
            if t0 >= t1: continue
            t = t0 + h * (h3(r, c, 7) * .5 + .5); T = 1.0 - img[r, c, 3]; A0 = img[r, c, 0]; A1 = img[r, c, 1]; A2 = img[r, c, 2]; pk = ck[r, c]; pb = cb[r, c]; nr = near[r, c]
            while t < t1 and T > .004:
                X, Y, Z = (org[0] + vx * t - x0) / h, (org[1] + vy * t - y0) / h, (org[2] + vz * t - z0) / h; s = tri(sd, X / 2, Y / 2, Z / 2)
                if s > 2.0: t += h * (s - 1.0); continue                         # 빈 곳은 건너뛴다
                de = tri(d, X, Y, Z); st = h * .75
                if de > .003:
                    a, b, g = tri(tk, X / 2, Y / 2, Z / 2) * sig, tri(tu, X / 2, Y / 2, Z / 2) * sig, tri(tb, X / 2, Y / 2, Z / 2) * sig; z = Z * h + z0
                    k = 0.0; e = 1.0; w = 1.0
                    for m in range(4): k += w * math.exp(-a * e) * hg(pk, .55 * e); w *= .62; e *= .30           # 여러 번 튕긴 빛을 네 겹으로 흉내 낸다
                    bk = 0.0; e = 1.0; w = 1.0
                    for m in range(4): bk += w * math.exp(-g * e) * hg(pb, .80 * e); w *= .55; e *= .30
                    up = math.exp(-b * .10) * .55 + math.exp(-b * .8) * .45; lo = math.exp(-max(0.0, z) * 3.2)
                    k *= 4.1; bk *= .95 * nr
                    L0 = k * 1.00 + bk * 1.30 + up * .150 + lo * .085; L1 = k * .815 + bk * .74 + up * .150 + lo * .058; L2 = k * .570 + bk * .30 + up * .255 + lo * .066
                    al = 1 - math.exp(-de * sig * st); A0 += T * al * L0; A1 += T * al * L1; A2 += T * al * L2; T *= 1 - al
                t += st
            img[r, c, 0], img[r, c, 1], img[r, c, 2], img[r, c, 3] = A0, A1, A2, 1.0 - T


@fast
def wisps(img, lon, lat, P):
    """높이 뜬 얇은 구름: 바람결을 따라 늘어난 결을 거리 순서상 맨 뒤에 깐다."""
    for r in nb.prange(img.shape[0]):
        for c in range(img.shape[1]):
            T = 1.0 - img[r, c, 3]
            if T < .004: continue
            for m in range(len(P)):
                a, e, w, h, tilt, k, s = P[m]; x, y = lon[c] - a, lat[r] - e; u, v = x * math.cos(tilt) + y * math.sin(tilt), -x * math.sin(tilt) + y * math.cos(tilt); q = (u / w)**2 + (v / h)**2
                if q > 1.8: continue
                g = s * 31.7; wx = noise(u * .22 + g, v * .35, 1.5) * 1.6; wy = noise(u * .22, v * .35 + g, 4.5) * 1.2; f = 0.0; am = .5; fr = .30
                for o in range(6): f += am * noise((u + wx) * fr * .42 + g, (v + wy) * fr * 1.5, 2.5 + s); am *= .60; fr *= 2.05
                x = min(1.0, max(0.0, (f * 1.7 + .42 - q * .50) / 1.15)); al = x * x * (3 - 2 * x) * k; lit = .62 + .38 * min(1.0, max(0.0, .55 + f * .9 + v / h * .25)); T2 = T * al
                img[r, c, 0] += T2 * lit * .98; img[r, c, 1] += T2 * lit * .875; img[r, c, 2] += T2 * lit * .80; T *= 1 - al
            img[r, c, 3] = 1.0 - T


def dirs(az, el): a, e = np.radians(az), np.radians(el); return np.stack(np.broadcast_arrays(np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e)), -1)


def render(w, vox=260):
    h_ = int(round(w * (LAT1 - LAT0) / (LON1 - LON0))); lon = LON0 + (np.arange(w) + .5) / w * (LON1 - LON0); lat = LAT0 + (np.arange(h_) + .5) / h_ * (LAT1 - LAT0); rays = dirs(lon[None, :], lat[:, None]).astype(np.float64); img = np.zeros((h_, w, 4)); t0 = time.time()
    KEY = dirs(92.0, 30.0); BK = dirs(*SUN)                                    # 볕: 오른쪽 위에서 비스듬히 (36쪽 구름의 밝은 면), 역광: 보이는 해
    ck, cb = rays @ KEY, rays @ BK; near = np.exp(-np.degrees(np.arccos(np.clip(cb, -1, 1))) / 15.0) + .06
    for L in sorted(LAYOUT, key=lambda q: q['d']):
        B, W = balls(L); h = 1.0 / vox; nx, ny, nz = int((2 * W + .24) / h), int(1.24 / h), int(1.22 / h); f = field(B, W, nx, ny, nz, h, L['s']); d = density(f, W, h, L['s'])
        full = d > .003; e = full[:nx // 2 * 2, :ny // 2 * 2, :nz // 2 * 2].reshape(nx // 2, 2, ny // 2, 2, nz // 2, 2).any((1, 3, 5)); skip = (distance_transform_edt(~e) * 2 - 1).astype(np.float32); del f
        a = rad(L['az']); R = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]); loc = lambda v: (R[0] @ v[:2], R[1] @ v[:2], v[2]); tk, tu, tb = (shade(d, *loc(v), h, 2.0, rc) for v, rc in ((KEY, .9), (np.array([0, 0, 1.0]), .7), (BK, .9)))
        S_ = math.tan(rad(L['top'])) - math.tan(rad(L['base'])); org = np.array([0, -1 / S_, -math.tan(rad(L['base'])) / S_])
        c0, c1 = (int(np.clip((L['az'] + s * (L['hw'] * 1.12 + 1.5) - LON0) / (LON1 - LON0), 0, 1) * w) for s in (-1, 1)); r1 = int(min(1, (L['top'] * 1.2 + 1.5 - LAT0) / (LAT1 - LAT0)) * h_); s = (slice(0, r1), slice(c0, c1)); im = img[s].copy()
        march(im, rays[s], d, skip, tk, tu, tb, h, W, org, R, 1.0, 46.0 * L['k'], ck[s], cb[s], near[s]); img[s] = im; print(f"구름 방위 {L['az']}: 덩이 {len(B)}, 복셀 {nx}x{ny}x{nz}, {time.time() - t0:.0f}초", flush=True)
    wisps(img, lon, lat, np.array([(a, e, w_, h2, rad(t), k, s) for a, e, w_, h2, t, k, s in WISPS], float)); print(f'조각구름 {time.time() - t0:.0f}초', flush=True); return img


def save(img, path):
    h, w = img.shape[:2]; n = bpy.data.images.new('dome', w, h, alpha=True, float_buffer=True); n.alpha_mode = 'PREMUL'; n.pixels.foreach_set(img.astype(np.float32).ravel()); s = bpy.context.scene.render.image_settings; s.file_format = 'OPEN_EXR'; s.color_mode = 'RGBA'; s.color_depth = '16'; s.exr_codec = 'DWAA'; n.save_render(path); print('저장', path, w, 'x', h)


if __name__ == '__main__':
    w = int(sys.argv[2]) if len(sys.argv) > 2 else 6400; img = render(w, 260 if w > 3000 else 150); save(img, sys.argv[3] if len(sys.argv) > 3 else DOME)
