"""지형: 언덕 · 골짜기 · 강 · 산맥. 높이 함수 하나로 전부 정의한다 (단위 m, +Y 가 화면 안쪽)."""
import os
import numpy as np
from common import *

CEN = (0.0, -10.0)          # 극좌표 격자의 중심 (마지막 카메라 근처)
WATER_Z = -57.0
ARK_POS = (405.0, 830.0); ARK_Z = -13.0; ARK_ROT = rad(13)
PUDDLE = (0.75, -3.55)
MOUNDS = [(-.80, -5.95, .46, .62, .55), (3.00, -5.95, .44, .70, .60), (-2.7, -5.6, .40, .95, .8)]   # 앞쪽 꽃 둔덕: x, y, 높이, 너비
FALLS = (264.0, 395.0)       # 폭포가 있는 절벽


def river_x(y):
    """강의 중심선: 오른쪽 앞에서 들어와 해가 있는 쪽으로 굽이친다."""
    return 108 + 0.17 * (y - 150) + 78 * np.sin(y / 104.0 - 0.55) * sstep(y, 90, 300) * (1 - 0.45 * sstep(y, 700, 1500)) - 20 * (1 - sstep(y, 40, 210))


def river_w(y):
    return 146 - 58 * sstep(y, 170, 420) + 0.030 * np.maximum(y - 420, 0)


def slope_(x, y):
    """가족이 선 언덕의 큰 모양과 잔 굴곡 (웅덩이는 빼고)."""
    d = np.maximum(y - 1.7, 0); r = np.maximum(x - 1.9, 0); l = np.maximum(-x - 9, 0); b = np.maximum(-y - 1.5, 0)
    z = -0.043 * d**2 / (1 + 0.038 * d) - 0.048 * r**2 / (1 + 0.060 * r) - 0.006 * l**2 / (1 + 0.05 * l) - 0.052 * b / (1 + 0.02 * b)
    near = np.exp(-((x + 1.4) / 7)**2 - ((y) / 3.0)**2)
    z += (0.16 * perlin(x / 5.2, y / 5.2, 3)[0] + 0.05 * perlin(x / 1.4, y / 1.4, 5)[0]) * (1 - 0.8 * near)
    z += 0.018 * perlin(x / .35, y / .35, 6)[0]
    for mx, my, h, sx, sy in MOUNDS: z += h * np.exp(-((x - mx) / sx)**2 - ((y - my) / sy)**2)
    return z


def puddle_d(x, y):
    """웅덩이 가운데에서 잰 거리 (1 = 물가). 물가가 들쭉날쭉하도록 잡음을 섞는다."""
    return np.hypot((x - PUDDLE[0]) / 1.42, (y - PUDDLE[1] + .10 * np.sin(x * 2.1)) / .50) + .22 * perlin(x / .55, y / .30, 9)[0] + .07 * perlin(x / .17, y / .11, 10)[0]


def puddle_z(): return float(slope_(np.array(PUDDLE[0]), np.array(PUDDLE[1])))


def hill(x, y):
    """언덕 + 웅덩이. 웅덩이 둘레는 수평으로 고르고 그 안을 얕게 판다."""
    z = slope_(x, y); d = puddle_d(x, y); z0 = puddle_z(); flat = 1 - sstep(d, 1.05, 2.3); z = z * (1 - flat) + (z0 + .012 * perlin(x / .4, y / .4, 8)[0]) * flat
    return z + .035 * np.exp(-((d - 1.35) / .28)**2) - .10 * (1 - sstep(d, .35, 1.25))


def height(x, y, parts=False):
    x = np.asarray(x, np.float64); y = np.asarray(y, np.float64)
    hz = hill(np.clip(x, -140, 140), np.clip(y, -60, 170))
    # 골짜기 바닥
    vz = -54.4 + 2.6 * fbm(x / 95, y / 95, 4, 11) + 0.5 * perlin(x / 14, y / 14, 15)[0]
    rx = river_x(y); w = river_w(y); dr = np.abs(x - rx + 7 * perlin(y / 40, x / 90, 21)[0])
    bank = sstep(dr, w * 0.42, w * 0.66)
    vz = vz * bank + (WATER_Z - 2.2) * (1 - bank) + 1.4 * np.exp(-((dr - w * .72) / 9)**2)
    # 양쪽 산기슭과 먼 산맥
    side = np.where(x < rx, (rx - x), (x - rx))
    lft = (x < rx)
    m1 = sstep(side, np.where(lft, 120, 115), np.where(lft, 560, 430)) * sstep(y, 60, 330)
    e1 = eroded(x / 560 + 3.1, y / 560 - 1.7, 9, 31, 0.46, 1.1)
    amp1 = np.where(lft, 118, 138)
    mz = m1 * (amp1 * (0.62 + 1.05 * e1) + 9 * fbm(x / 60, y / 60, 5, 71))
    far = sstep(y, 1150, 3100); e2 = eroded(x / 1500 + 7.7, y / 1300 + 2.3, 10, 47, 0.48, 0.8)
    axis = 1 - 0.62 * np.exp(-((x - 0.215 * y) / (0.16 * y + 60))**2)
    fz = far * axis * (290 + 420 * e2) * (0.75 + 0.35 * sstep(y, 3000, 7000))
    e3 = eroded(x / 2600 + 1.2, y / 2600 + 9.1, 10, 83, 0.49, 0.7)
    fz += sstep(y, 5200, 8200) * (330 + 560 * e3) * (0.55 + 0.45 * axis)
    big = np.maximum(vz, vz + np.maximum(mz, 0)) + np.maximum(fz, 0)
    # 오른쪽 절벽: 층을 이루는 바위
    # 폭포 절벽: 골짜기를 향해 끊어진 바위 벽 (36쪽 오른쪽)
    fx = FALLS[0] + 26 * perlin(y / 70, x / 200, 61)[0] + 5 * perlin(y / 12, x / 60, 62)[0]; wall = sstep(x, fx, fx + 13) * (1 - sstep(np.abs(y - FALLS[1]), 48, 100)) * (1 - sstep(x, fx + 90, fx + 260)); big = np.maximum(big, big * (1 - wall) + wall * (-17 + 6 * fbm(x / 60, y / 60, 4, 63)))
    bay = (1 - sstep(np.abs(y - FALLS[1] + 4), 34, 62)) * (1 - sstep(x, fx - 1, fx + 3)) * (x > rx) * (y > 200); big = big * (1 - bay) + (WATER_Z - 2.4) * bay                                    # 폭포가 강물로 바로 떨어지는 만
    cl = np.maximum(m1 * (~lft) * sstep(np.hypot(x - 330, y - 420), 330, 120) * .40, wall * .9)
    st = 17.0; q = big / st + (0.45 + .75 * (1 - wall)) * fbm(x / 70, y / 70, 3, 91); fr = q - np.floor(q)
    big = big * (1 - cl * .8) + cl * .8 * (np.floor(q) + sstep(fr, 0.56, 0.92)) * st
    # 방주가 놓인 완만한 대지
    ax, ay = x - ARK_POS[0], y - ARK_POS[1]; c, s = np.cos(-ARK_ROT), np.sin(-ARK_ROT)
    u, v = c * ax - s * ay, s * ax + c * ay
    pad = (1 - sstep(np.hypot(u / 88, v / 30), 0.72, 3.4))**1.5
    big = big * (1 - pad) + pad * (ARK_Z + 0.8 * perlin(x / 17, y / 17, 14)[0])
    # 언덕과 골짜기 잇기
    r = np.hypot(x * np.where(x > 0, 1.0, .55), np.where(y < 0, y * .6, y)); t = sstep(r, 14, 112)
    z = hz * (1 - t) + big * t
    z = z - 9.0 * t * (1 - t) * 2
    if parts: return z, dict(t=t, bank=bank, m1=m1, far=far, cliff=cl, pad=pad)
    return z


def normal_z(x, y, e):
    return 1 / np.sqrt(1 + ((height(x + e, y) - height(x - e, y)) / (2 * e))**2 + ((height(x, y + e) - height(x, y - e)) / (2 * e))**2)


def _cached(tag, fn):
    """지형 계산은 오래 걸리므로 높이 함수의 내용이 바뀔 때만 다시 한다."""
    import hashlib, inspect
    src = ''.join(inspect.getsource(f) for f in (slope_, puddle_d, hill, height, river_x, river_w, fn)) + repr((ARK_POS, ARK_Z, ARK_ROT, PUDDLE, WATER_Z, MOUNDS, FALLS))
    f = os.path.join(CACHE, f'terrain_{tag}_{hashlib.md5(src.encode()).hexdigest()[:10]}.npz')
    if os.path.exists(f): return dict(np.load(f))
    d = fn(); np.savez(f, **d); return d


def _near(res):
    n = int(620 * res); xs = np.linspace(-23, 23, n); ys = np.linspace(-15.5, 23, int(n * 38.5 / 46))
    X, Y = np.meshgrid(xs, ys)
    return dict(V=np.stack([X, Y, height(X, Y)], -1).reshape(-1, 3).astype(np.float32), n=np.array([len(xs), len(ys)]))


def _far(res):
    na, nr = int(1700 * res), int(1150 * res)
    a = np.linspace(rad(-62), rad(62), na); r = np.geomspace(12, 12500, nr)
    A, R = np.meshgrid(a, r); X = CEN[0] + np.sin(A) * R; Y = CEN[1] + np.cos(A) * R
    Z, p = height(X, Y, True)
    # 경사: 격자 위 유한차분 (높이 함수를 다시 부르지 않는다)
    zr = np.gradient(Z, axis=0) / np.gradient(R, axis=0); za = np.gradient(Z, axis=1) / (R * (a[1] - a[0]))
    nz = 1 / np.sqrt(1 + zr**2 + za**2)
    Z2 = Z - 0.35 * ((np.abs(X) < 22.6) & (Y < 22.6))
    f = lambda q: np.asarray(q, np.float32).ravel()
    return dict(V=np.stack([X, Y, Z2], -1).reshape(-1, 3).astype(np.float32), n=np.array([na, nr]), slope=f(nz), bank=f(p['bank']),
                mount=f(np.maximum(p['m1'], p['far'])), cliff=f(p['cliff']), wild=f(p['t']))


def build(mat_near, mat_far, c, res=1.0):
    d = _cached(f'near{res}', lambda: _near(res)); near = mesh('언덕_가까운땅', d['V'], grid_faces(*d['n']), c, mats=[mat_near])
    d = _cached(f'far{res}', lambda: _far(res))
    far = mesh('골짜기와_산맥', d['V'], grid_faces(*d['n']), c, mats=[mat_far], attrs={k: d[k] for k in ('slope', 'bank', 'mount', 'cliff', 'wild')})
    return near, far
