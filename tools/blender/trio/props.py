"""손에 드는 물건과 얼굴 장식. (정점, 삼각형, 정점색 0..255)를 돌려준다."""
import numpy as np
unit = lambda a: np.asarray(a, float) / np.linalg.norm(a)
class Mesh:
    def __init__(s): s.V, s.T, s.C, s.n = [], [], [], 0
    def add(s, V, T, c): V = np.asarray(V, float); s.V.append(V); s.T.append(np.asarray(T) + s.n); s.C.append(np.broadcast_to(np.asarray(c, float), (len(V), 3)).copy()); s.n += len(V)
    def out(s): return np.concatenate(s.V), np.concatenate(s.T), np.concatenate(s.C)
    def lathe(s, a, d, prof, c, n=14, cap=True):
        """축을 따라 (거리, 반지름[, 색])을 돌린 모양."""
        d = unit(d); u = unit(np.cross(d, [0.3, .2, 1])); v = np.cross(d, u); an = np.linspace(0, 2 * np.pi, n, endpoint=False); ring = lambda t, r: np.asarray(a) + d * t + (np.cos(an)[:, None] * u + np.sin(an)[:, None] * v) * r
        for (t0, r0, *c0), (t1, r1, *c1) in zip(prof[:-1], prof[1:]): i = np.arange(n); j = (i + 1) % n; s.add(np.vstack([ring(t0, r0), ring(t1, r1)]), np.vstack([np.stack([i, j, j + n], 1), np.stack([i, j + n, i + n], 1)]), c1[0] if c1 else c)
        if cap:
            for (t, r, *cc), f in ((prof[0], -1), (prof[-1], 1)): i = np.arange(n); j = (i + 1) % n; s.add(np.vstack([ring(t, r), [np.asarray(a) + d * t]]), np.stack([i, j, np.full(n, n)], 1)[:, ::f if f == 1 else -1], cc[0] if cc else c)
    def box(s, c, ax, h, col):
        ax = np.asarray(ax, float); h = np.asarray(h, float); q = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float); faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        for i, f in enumerate(faces): V = np.asarray(c) + (q[list(f)] * h) @ ax; s.add(V, [(0, 1, 2), (0, 2, 3)], col[i] if np.ndim(col) == 2 else col)
    def tube(s, P, r, c, n=8, closed=False, flat=1.0, up=(0, -1, 0)):
        P = np.asarray(P, float); m = len(P); D = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0); an = np.linspace(0, 2 * np.pi, n, endpoint=False); V = []
        for p, d, q in zip(P, D, np.broadcast_to(r, (m,))): d = unit(d); b = unit(np.cross(d, up)); u = np.cross(b, d); V.append(p + (np.cos(an)[:, None] * b * flat + np.sin(an)[:, None] * u) * q)
        T = []
        for i in range(m if closed else m - 1):
            for k in range(n): a, b = i * n + k, i * n + (k + 1) % n; c_, d_ = (a + n) % (m * n), (b + n) % (m * n); T += [(a, d_, b), (a, c_, d_)]
        V = np.concatenate(V)
        if not closed:
            for e, f in ((0, 1), (m - 1, -1)): k0 = len(V); V = np.vstack([V, P[e]]); T += [((e * n + k, e * n + (k + 1) % n, k0) if f == 1 else (e * n + k, k0, e * n + (k + 1) % n)) for k in range(n)]
        s.add(V, T, c)

def accessory(who, hair):
    M = Mesh()
    if who == 'choeon':                                     # 왼쪽 관자놀이의 노란 핀 두 개
        for el, l in ((24, .036), (14.5, .031)):
            pts = [hair.on(az, el + d, .0335) for az, d in ((46, 4), (54, 2), (62, 0), (70, -2.5))]; n = unit(pts[1] - hair.c); M.tube(np.array(pts), .0062, (250, 202, 60), 8, flat=1, up=n); M.tube(np.array(pts) + n * .0045, .0022, (255, 232, 130), 6, up=n)
        return M.out()
    if who == 'hyu':                                        # 청록 둥근 안경
        teal, hi = (38, 108, 112), (86, 160, 160); y = lambda x: -.1035 + 2.6 * x * x; zc = .000
        for sg in (1, -1):
            a = np.linspace(0, 2 * np.pi, 26, endpoint=False); cx = .0425; P = np.stack([sg * cx + np.cos(a) * .0335, y(sg * cx + np.cos(a) * .0335) + 0 * a, zc - .001 + np.sin(a) * .0300], 1); M.tube(P, .0037, teal, 8, closed=True); M.tube(P + [0, -.0026, .0004], .0010, hi, 5, closed=True)
            M.tube([(sg * .0755, y(.0755), .006), (sg * .0840, -.082, .006), (sg * .0905, -.050, .004), (sg * .0930, -.010, .000), (sg * .0925, .014, -.004)], [.0036, .0034, .0030, .0028, .0026], teal, 7)
        t = np.linspace(-1, 1, 7); M.tube(np.stack([t * .0125, y(t * .0125) - .001, zc + .007 + .0035 * (1 - t * t)], 1), .0031, teal, 8); return M.out()
    return None

def held(who, P):
    """P: 원화 자세로 푼 Pose. 세상 좌표로 만든 뒤 손뼈에 붙인다."""
    out = []; hand = lambda n: (P.P['hand' + n], P.G['hand' + n])
    if who == 'choeon':
        w, G = hand('R'); d = unit(P.P['fingR'] - w); g = w + d * .062; ax = unit([.52, -.10, .85]); nrm = unit(np.cross(ax, d)); g = g + unit(np.cross(nrm, ax)) * 0; M = Mesh(); br, dk, gd = (120, 84, 46), (62, 42, 32), (196, 144, 66); a = g - ax * .150
        M.lathe(a, ax, [(0, .0300), (.004, .0350, gd), (.016, .0355, gd), (.020, .0315, br), (.082, .0300, br), (.086, .0325, gd), (.094, .0325, gd), (.097, .0265, dk), (.160, .0250, dk), (.164, .0275, gd), (.171, .0275, gd), (.174, .0205, br), (.232, .0195, br), (.236, .0225, gd), (.246, .0225, gd), (.250, .0175, dk), (.262, .0195, dk)], br, 18); M.lathe(a - ax * .0004, ax, [(0, .0285), (.0002, .0285)], (70, 120, 150), 18); v, t, c = M.out(); out.append(('telescope', 'handR', v, t, c))
    elif who == 'hyu':
        w, G = hand('L'); d = unit(P.P['fingL'] - w); u = unit([.92, -.10, .10]); f = unit([0, -.62, .78]); f = unit(f - u * (f @ u)); n = np.cross(u, f); n = n if n[1] < 0 else -n; c = w + d * .060 + f * .035 - n * .004 * 0; mus, dark, page = (216, 152, 44), (150, 98, 30), (250, 240, 216); M = Mesh()
        for sg in (1, -1):
            uu = unit(u * sg + (-n) * .34); nn = unit(n * 1 + u * sg * .34); cc = c + uu * .058; M.box(cc + nn * .010, np.stack([uu, f, nn]), (.058, .078, .0022), mus); M.box(cc + nn * .001, np.stack([uu, f, nn]), (.053, .073, .0070), page)
        M.tube([c - f * .078 + n * .013, c + f * .078 + n * .013], .0065, dark, 8); v, t, q = M.out(); out.append(('note', 'handL', v, t, q))
        w, G = hand('R'); d = unit(P.P['fingR'] - w); g = w + d * .070; ax = unit([-.30, .28, .90]); M = Mesh(); M.lathe(g - ax * .055, ax, [(0, .0008), (.012, .0046, (236, 200, 150)), (.013, .0050, (32, 104, 112)), (.092, .0050, (32, 104, 112)), (.093, .0054, (226, 180, 70)), (.102, .0054, (226, 180, 70)), (.103, .0048, (226, 120, 90)), (.112, .0042, (226, 120, 90))], (50, 40, 40), 8); v, t, q = M.out(); out.append(('pencil', 'handR', v, t, q))
    else:
        w, G = hand('R'); d = unit(P.P['fingR'] - w); f = unit([.18, -.10, .97]); n = unit([.10, -1, -.06]); n = unit(n - f * (n @ f)); u = np.cross(f, n); c = w + d * .030 + f * .060 + np.array([-.02, .032, .0]); lea, page, gold = (134, 74, 42), (240, 222, 178), (214, 164, 82); M = Mesh(); ax = np.stack([u, f, n])
        for sg in (1, -1): M.box(c + n * .0185 * sg, ax, (.078, .105, .0036), lea)
        M.box(c, ax, (.074, .100, .0160), page); M.box(c - u * .076, ax, (.0040, .105, .0215), lea)
        for k in (-.07, .07): M.box(c + n * .0225 + f * k, ax, (.062, .0016, .0008), gold)
        for k in (-.056, .056): M.box(c + n * .0225 + u * k, ax, (.0014, .086, .0008), gold)
        a = np.linspace(0, 2 * np.pi, 25)[:-1]; r = .012 + .022 * np.abs(np.cos(2 * a)) ** 3; V = np.vstack([c + n * .0232 + (np.cos(a) * r)[:, None] * u + (np.sin(a) * r)[:, None] * f, [c + n * .0232]]); M.add(V, [(i, (i + 1) % 24, 24) for i in range(24)], gold); M.add(V, [((i + 1) % 24, i, 24) for i in range(24)], gold)
        M.box(c - f * .150 + u * .01, ax, (.011, .048, .0012), (200, 40, 44)); v, t, q = M.out(); out.append(('book', 'handR', v, t, q))
    return out
