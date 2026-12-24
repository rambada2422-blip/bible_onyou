"""나무: 가지를 뻗는 골격 + 휘어진 잎. 먼 숲, 골짜기 나무, 화면 앞 가지."""
from common import *
from plants import *


def skeleton(rng, H=6.0, levels=4, lean=.1, spread=.75, trunk=.30):
    segs = []; tips = []
    def grow(p, d, L, r, lv):
        n = 5; pts = [p]
        for i in range(n):
            d = d + rng.normal(0, .13 + .04 * lv, 3) + np.array([0, 0, .06 if lv else .10]); d /= np.linalg.norm(d); p = p + d * L / n; pts.append(p)
            if lv >= levels - 1: tips.append((p, d))
        pts = np.array(pts); segs.append((pts, r, r * .55, lv))
        if lv < levels:
            for k in range(rng.integers(3, 5) if lv else 5):
                s = rng.uniform(.35, 1.0); q = pts[min(n, int(s * n) + 1)]; a = rng.uniform(0, 6.28); e = np.array([math.cos(a), math.sin(a), rng.uniform(-.05, .75)]); nd = d * (1 - spread) + e * spread; grow(q, nd / np.linalg.norm(nd), L * rng.uniform(.52, .72), r * .5, lv + 1)
    grow(np.zeros(3), np.array([lean, 0, 1.0]), H * .40, trunk, 0); return segs, tips


def leaves(rng, tips, n, size, jit):
    k = rng.integers(0, len(tips), n); P = np.array([tips[i][0] for i in k]) + rng.normal(0, jit, (n, 3)); a = rng.uniform(0, 6.28, n); el = rng.normal(-.15, .5, n); s = size * rng.uniform(.6, 1.25, n); X = np.stack([np.cos(a) * np.cos(el), np.sin(a) * np.cos(el), np.sin(el)], 1); up = rng.normal(0, .5, (n, 3)) + [0, 0, 1]; Y = np.cross(up, X); Y /= np.linalg.norm(Y, axis=1)[:, None]; Z = np.cross(X, Y)
    T = np.array([(0, 0, 0), (.5, .27, .06), (1, 0, -.10), (.5, -.27, .06)]); V = P[:, None] + (X[:, None] * T[None, :, :1] + Y[:, None] * T[None, :, 1:2] + Z[:, None] * T[None, :, 2:]) * s[:, None, None]
    return V.reshape(-1, 3), np.arange(n * 4).reshape(-1, 4), dict(t=np.tile([.2, .6, 1, .6], n), u=np.tile([0, .6, 0, -.6], n), part=np.zeros(n * 4), hue=np.repeat(rng.random(n), 4))


def tree(rng, H=7.0, nl=5200, leaf=.30, lean=.1):
    segs, tips = skeleton(rng, H, 4 if nl > 3000 else 3, lean); parts = [tag(stem(p, a, b, 6 if lv < 2 else 4), part=3, hue=lv / 5) for p, a, b, lv in segs if lv < 4]; parts.append(leaves(rng, tips, nl, leaf, H * .045)); return merge(parts)


def bush(rng, n=1500, R=.9):
    d = rng.normal(size=(60, 3)); d[:, 2] = abs(d[:, 2]); d /= np.linalg.norm(d, axis=1)[:, None]; return leaves(rng, [(q * R * rng.uniform(.4, 1) * [1, 1, .75], q) for q in d], n, .20, .16)


def tree_mat(name, a, b, trans=.42):
    m, g = material(name); t, u, pt, hue = (attr(g, k) for k in ('t', 'u', 'part', 'hue')); rn = S(g, g.node('ShaderNodeObjectInfo').outputs['Random'], False); P = g.n('ShaderNodeNewGeometry', out='Position', vec=True)
    c = g.mixc(g.clamp(hue * .7 + (rn - .3) * .6), a, b); n = g.noise(P, 9, 5, .65); bk = g.mixc(n, (.055, .036, .024), (.26, .175, .110)); w = g.smooth(pt, 1.5, 2.5); c = g.mixc(w, c, bk); nd = principled(g, c, .55, .35, bump(g, n * w, .8, .03))
    tr = g.n('ShaderNodeBsdfTranslucent', {0: g.vm('MULTIPLY', c, (1.4, 1.35, .7))}); finish(g, g.n('ShaderNodeMixShader', {0: trans * (1.0 - w), 1: nd, 2: tr})); return m


def framing_branch(rng, c, mat, matf, name, base, d0, L=2.3, r=.045, nleaf=300, flowers=0):
    """36쪽 위 모서리의 가지: 잎이 달린 실제 가지 (꽃도 몇 송이)."""
    segs, tips = [], []
    def grow(p, d, L, r, lv, d0=None):
        pts = [p]; n = 9; goal = d; d = d if d0 is None else d0 * .75 + d * .25          # 어미 가지의 방향에서 출발해 부드럽게 갈라진다
        for i in range(n):
            if d0 is not None and i < 4: d = d * .62 + goal * .38
            d = d + rng.normal(0, .15, 3) * [1, .6, 1] + np.array([0, 0, -.035]); d /= np.linalg.norm(d); p = p + d * L / n; pts.append(p); tips.append((p, d.copy(), lv)) if lv else None
        segs.append((np.array(pts), r, r * (.16 if lv else .03), lv)); D = [np.subtract(b, a) / np.linalg.norm(np.subtract(b, a)) for a, b in zip(pts, pts[1:])]
        if lv < 3:
            for k in range(6 if lv == 0 else 4): i = rng.integers(2, n + 1); e = d * .6 + rng.normal(0, .55, 3) * [1, .6, 1]; i = min(i, n - 1); grow(pts[i], e / np.linalg.norm(e), L * rng.uniform(.28, .46), min(r * .42, r * (1 - .84 * i / n) * .9), lv + 1, D[i - 1])
    grow(np.array(base, float), np.array(d0, float) / np.linalg.norm(d0), L, r, 0); parts = [tag(stem(p, a, b, 10 if lv == 0 else 6), part=3, hue=0) for p, a, b, lv in segs]
    for i in rng.integers(0, len(tips), nleaf):
        p, d, lv = tips[i]; a = rng.uniform(0, 6.28); e = d * .5 + rng.normal(0, .6, 3) + [0, 0, -.15]; e /= np.linalg.norm(e); Ln = rng.uniform(.055, .105); q = petal(Ln, Ln * .46, .25, (.15, -.45), 9, 5, 'lily'); y = np.cross([0, 0, 1], e); y /= np.linalg.norm(y); z = np.cross(e, y); M = np.stack([e, y, z], 1) @ rotm((1, 0, 0), rng.normal(0, .5)); parts.append(tag(place(q, M, p + d * .004), part=0, hue=rng.random()))
    r2 = np.random.default_rng(len(name)); main = segs[0][0]                                          # 어미 가지의 끝에도 잎을 달아 뾰족하게 마무리한다
    for k in range(9):
        i = max(len(main) - 1 - k // 3, 1); d = main[i] - main[i - 1]; d /= np.linalg.norm(d); e = d * (1.6 if k == 0 else .8) + r2.normal(0, .5, 3) * (k > 0) + [0, 0, -.12]; e /= np.linalg.norm(e); Ln = r2.uniform(.060, .100); q = petal(Ln, Ln * .46, .25, (.15, -.45), 9, 5, 'lily'); y = np.cross([0, 0, 1], e); y /= np.linalg.norm(y); parts.append(tag(place(q, np.stack([e, y, np.cross(e, y)], 1) @ rotm((1, 0, 0), r2.normal(0, .5)), main[i] - d * r2.uniform(0, .03)), part=0, hue=r2.random()))
    o = mesh(name, *merge(parts)[:2], c, mats=[mat], attrs=merge(parts)[2])
    if flowers:
        F = []
        for i in rng.integers(0, len(tips), flowers):
            p, d, lv = tips[i]; M = rotm(rng.normal(size=3), rng.uniform(0, 1.2)) @ rotm((1, 0, 0), rng.choice([-1.2, 1.2]))
            for k in range(5): F.append(tag(place(petal(.017, .015, .35, (.5, .05), 6, 5, 'cosmos'), M @ rotm((0, 0, 1), k * 1.2566), p), part=1, hue=.5))
            for k in range(9): F.append(tag(place(ball(.0009, 4, 4, 1), M, p + M @ np.array([.004 * math.cos(k * .7), .004 * math.sin(k * .7), .008])), part=2, hue=.8))
        V, Fc, A = merge(F); f = mesh(name + '_꽃', V, Fc, c, mats=[matf], attrs=A); f.parent = o
    return o
