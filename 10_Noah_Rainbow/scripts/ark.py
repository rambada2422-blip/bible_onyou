"""방주: 디자인기준.md 를 따른다. 길이:너비:높이 = 300:50:30, 뱃머리 없는 긴 상자, 가로 판재 + 굵은 세로 버팀목, 얕은 지붕 아래 가는 틈, 긴 변 가운데 큰 문 하나."""
from common import *
from atmos import *

CUBIT = .45; L, Wd, H = 300 * CUBIT, 50 * CUBIT, 30 * CUBIT


def box(c, s, rx=0.0, seed=0.0):
    x, y, z = np.array(s) / 2; V = np.array([[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]])
    if rx: cs, sn = math.cos(rx), math.sin(rx); V = np.c_[V[:, 0], V[:, 1] * cs - V[:, 2] * sn, V[:, 1] * sn + V[:, 2] * cs]
    return V + np.array(c), np.array([[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]), dict(seed=np.full(8, seed, np.float32))


def build(c, pos, z, rot):
    r = np.random.default_rng(5); P = []; hb = H * .90; n = 17; ph = hb / n; dw, dh = 8.6, 8.4          # 문
    for sd in (-1, 1):                                         # 긴 벽: 서로 어긋난 긴 판재
        for i in range(n):
            x = -L / 2 + r.uniform(-6, 0)
            while x < L / 2:
                ln = r.uniform(9, 15); a, b = max(x, -L / 2), min(x + ln, L / 2); x += ln; zc = .5 + (i + .5) * ph
                segs = [(a, b)]
                if sd == -1 and zc < dh + .4: segs = [(q0, q1) for q0, q1 in ((a, min(b, -dw / 2)), (max(a, dw / 2), b)) if q1 - q0 > .1]
                for q0, q1 in segs: P.append(box(((q0 + q1) / 2, sd * (Wd / 2 + r.normal(0, .025)), zc), (q1 - q0 - .05, .34, ph - .045), 0, r.random()))
        for k in range(28):                                    # 세로 버팀목
            x = -L / 2 + (k + .0) * L / 27
            if sd == -1 and abs(x) < dw / 2 + .4: continue
            P.append(box((x, sd * (Wd / 2 + .34), H * .47), (.62, .52, H * .94), 0, r.random()))
        P.append(box((0, sd * (Wd / 2 + .26), .55), (L + .8, .5, .9), 0, .2)); P.append(box((0, sd * (Wd / 2 + .24), hb * .52), (L + .4, .34, .42), 0, .3) if sd == 1 else box((-L / 4 - dw / 4, sd * (Wd / 2 + .24), hb * .70), (L / 2 - dw / 2, .34, .42), 0, .3)); P.append(box((0, sd * (Wd / 2 + .24), hb + .45), (L + .4, .46, .46), 0, .4))
        for k in range(82): P.append(box((-L / 2 + (k + .5) * L / 82, sd * (Wd / 2 - .1), hb + 1.0), (.26, .26, .85), 0, r.random()))   # 지붕 아래 채광 틈의 짧은 기둥
    P.append(box((L / 4 + dw / 4, -(Wd / 2 + .24), hb * .70), (L / 2 - dw / 2, .34, .42), 0, .35))
    for sd in (-1, 1):                                         # 짧은 벽
        for i in range(n):
            for k in range(3): P.append(box((sd * L / 2, -Wd / 2 + (k + .5) * Wd / 3, .5 + (i + .5) * ph), (.34, Wd / 3 - .05, ph - .045), 0, r.random()))
        for k in range(5): P.append(box((sd * (L / 2 + .3), -Wd / 2 + (k + .5) * Wd / 5, H * .47), (.5, .6, H * .94), 0, r.random()))
    a = math.atan2(1.9, Wd / 2 + 1.1); w = (Wd / 2 + 1.1) / math.cos(a)                       # 얕은 지붕
    for sd in (-1, 1):
        for i in range(7):
            x = -L / 2 - 1
            while x < L / 2 + 1: ln = r.uniform(10, 16); b = min(x + ln, L / 2 + 1); d = (i + .5) * w / 7; P.append(box(((x + b) / 2, sd * (Wd / 2 + 1.1 - d * math.cos(a)), hb + 1.45 + d * math.sin(a) + .03 * (i % 2)), (b - x - .06, w / 7 + .12, .22), -sd * a, r.random())); x = b
    P.append(box((0, 0, hb + 1.45 + 1.95), (L + 2, .9, .4), 0, .5)); P.append(box((0, 0, .15), (L - .5, Wd - .5, .4), 0, .1)); P.append(box((0, 0, hb * .5), (L - 1.2, .4, hb), 0, .1))
    for s in (-1, 1): P.append(box((s * (dw / 2 + .35), -(Wd / 2 + .4), dh / 2 + .3), (.75, .7, dh + .7), 0, .6))                    # 문틀과 내려놓은 문짝
    P.append(box((0, -(Wd / 2 + .4), dh + .75), (dw + 1.5, .7, .8), 0, .6)); ra = math.atan2(1.0, 11)
    for i in range(7): P.append(box((-dw / 2 + (i + .5) * dw / 7, -(Wd / 2 + 5.6), .35), (dw / 7 - .06, 11.2, .30), ra, r.random()))
    V, F, A = merge(P); m, g = material('고페르나무'); s = S(g, g.node('ShaderNodeAttribute', attribute_name='seed').outputs['Fac'], False); Q = g.n('ShaderNodeTexCoord', out='Object', vec=True); gr = g.noise(Q * (.35, 3, 5) + g.combine(s * 40, 0, 0), 1.2, 6, .62)
    col = g.mixc(g.clamp(gr * .75 + s * .5 - .1), (.045, .020, .010), (.235, .118, .056)); finish(g, principled(g, col, .8, .22, bump(g, gr, .5, .12)), .50); o = mesh('방주', V, F, c, False, attrs=A, mats=[m]); o.location = (*pos, z); o.rotation_euler[2] = rot; return o
