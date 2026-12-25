"""머리카락·수염·땋은 머리: 두피에서 자라 머리 표면을 타고 흘러내리는 곡선 (Blender Hair Curves)."""
from common import *
from mathutils.bvhtree import BVHTree
from mathutils import Vector


def curves(name, P, r0, r1, mat, c, attrs=None):
    """P: (가닥, 점, 3)."""
    n, m, _ = P.shape; h = bpy.data.hair_curves.new(name); h.add_curves([m] * n)
    h.attributes['position'].data.foreach_set('vector', P.astype(np.float32).ravel())
    t = np.tile(np.linspace(0, 1, m), n); ra = np.repeat(np.random.default_rng(1).uniform(.75, 1.2, n), m)
    a = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', ((r0 + (r1 - r0) * t**1.6) * ra * .72).astype(np.float32))
    a = h.attributes.new('t', 'FLOAT', 'POINT'); a.data.foreach_set('value', t.astype(np.float32))
    a = h.attributes.new('rnd', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.repeat(np.random.default_rng(2).random(n), m).astype(np.float32))
    h.materials.append(mat); o = bpy.data.objects.new(name, h); c.objects.link(o); return o


class Head:
    def __init__(s, V, J, body_ob):
        B = V[:13380]; s.V, s.J = V, J; s.hd = np.array(J['head'][0]); s.top = B[:, 2].max()
        me = body_ob.data; me.calc_loop_triangles(); vs = [v.co.copy() for v in me.vertices]; s.bvh = BVHTree.FromPolygons(vs, [tuple(t.vertices) for t in me.loop_triangles])
        H = B[B[:, 2] > s.hd[2] + .03]; s.cy = (H[:, 1].min() + H[:, 1].max()) / 2; s.k = (s.top - s.hd[2]) / .19
        s.eye = np.array(J['eye.L'][0]); s.tri = np.array([t.vertices for t in me.loop_triangles if me.polygons[t.polygon_index].material_index < 2]); s.co = np.array([v[:] for v in vs])

    def sample(s, test, n, rng):
        """test(중심점들)->확률. 표면에서 고르게 뿌리를 뽑는다."""
        a, b, c = (s.co[s.tri[:, i]] for i in range(3)); N = np.cross(b - a, c - a); ar = np.linalg.norm(N, axis=1) / 2; ce = (a + b + c) / 3
        w = ar * np.clip(test(ce), 0, 1); i = rng.choice(len(w), n, p=w / w.sum()); u, v = rng.random(n), rng.random(n); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]
        return a[i] + (b[i] - a[i]) * u[:, None] + (c[i] - a[i]) * v[:, None], N[i] / np.linalg.norm(N[i], axis=1)[:, None]

    def scalp(s, P, recede=0.0):
        """머리카락이 나는 곳: 이마선 위, 귀 뒤, 목덜미까지."""
        z = (P[:, 2] - s.eye[2]) / s.k; y = (P[:, 1] - s.cy) / s.k; ax = np.abs(P[:, 0]) / s.k
        line = np.interp(y, [-.12, -.085, -.055, -.02, .02, .06, .12], [.075 + recede, .066 + recede, .048 + recede, .010 + recede * .3, -.030, -.062, -.072])
        return sstep(z - line, -.004, .008) * (1 - .0 * ax)

    def grow(s, R, N, length, m, rng, stiff=.35, out=.012, comb=None, curl=(0, 0, 0), clump=(0, .0), drop=1.0, layer=.012, face=False, over=0.0):
        """중력으로 처지되 머리와 목·어깨 표면 밖으로 밀려나는 가닥."""
        n = len(R); L = np.broadcast_to(length, n); st = L / (m - 1); P = np.zeros((n, m, 3)); P[:, 0] = R; d = N.copy(); lay = rng.uniform(.25, 1, n) * layer
        if comb is not None: d = d * stiff + comb(R, N) * (1 - stiff); d /= np.linalg.norm(d, axis=1)[:, None]
        for i in range(1, m):
            d[:, 2] -= drop * (.16 + .34 * min(1, i / 5)) * (.06 + .94 * sstep((P[:, i - 1, 1] - s.cy) / s.k, .0, .06) if face else 1.0); d[:, 1] += .25 * (1 - sstep((P[:, i - 1, 1] - s.cy) / s.k, .0, .06)) if face else 0; d /= np.linalg.norm(d, axis=1)[:, None]; q = P[:, i - 1] + d * st[:, None]
            rest = np.zeros(n, bool)
            for j in range(n):
                lo, no, _, ds = s.bvh.find_nearest(Vector(q[j]))
                if lo is None: continue
                v = q[j] - np.array(lo); sg = v @ np.array(no); need = lay[j] + out * min(1, i / 4) + (over * float(sstep(-q[j, 2], -(s.hd[2] + .035), -(s.hd[2] - .06))) if over else 0)
                if sg < need: q[j] += np.array(no) * (need - sg); rest[j] = over > 0 and q[j, 2] < s.hd[2] + .035 and no[2] > .25
            if face:                                    # 얼굴 앞으로 넘어온 가닥은 옆·뒤로 넘긴다
                zz = (q[:, 2] - s.eye[2]) / s.k; lim = s.cy + s.k * np.interp(zz, [-.2, -.02, .02, .05, .085, .12], [.092, .078, .056, .006, -.052, -.100]); f = q[:, 1] < lim
                q[f, 0] += np.sign(R[f, 0] + 1e-4) * np.minimum(lim[f] - q[f, 1], .02) * .5; q[f, 1] += (lim[f] - q[f, 1]) * .8
            d = q - P[:, i - 1]
            if rest.any():                              # 어깨에 닿은 가닥은 옆으로 뻗치지 않고 어깨 뒤로 넘어간다
                e = d[rest]; ln = np.linalg.norm(e, axis=1); sx = np.sign(R[rest, 0] + 1e-5); e[:, 0] = sx * np.minimum(sx * e[:, 0], -.10 * ln); e[:, 1] = np.maximum(e[:, 1], .55 * ln); e[:, 2] = np.minimum(e[:, 2], -.25 * ln); d[rest] = e
            d /= np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]; P[:, i] = P[:, i - 1] + d * st[:, None]
        t = np.linspace(0, 1, m)
        if clump[0]:                                    # 가닥을 다발로 모은다
            g = rng.choice(n, clump[0], replace=False); from_ = R[g]; from scipy.spatial import cKDTree
            _, k = cKDTree(from_).query(R); P += (P[g[k]] - P) * (clump[1] * sstep(t, .05, .9))[None, :, None]; ph = rng.uniform(0, 6.28, clump[0])[k] + rng.normal(0, .35, n); am = rng.uniform(.6, 1.35, clump[0])[k]
        else: ph = rng.uniform(0, 6.28, n); am = rng.uniform(.6, 1.35, n)
        a, tu, start = curl
        if a:                                           # 곱슬: 진행 방향에 수직인 나선
            T = np.gradient(P, axis=1); T /= np.maximum(np.linalg.norm(T, axis=2), 1e-6)[..., None]; e1 = np.cross(T, [0.31, .95, .05]); e1 /= np.maximum(np.linalg.norm(e1, axis=2), 1e-6)[..., None]; e2 = np.cross(T, e1)
            w = 6.283 * tu * t[None] * (L / L.mean())[:, None] + ph[:, None]; A = (a * am)[:, None] * sstep(t, start, start + .35)[None]
            P = P + (e1 * np.cos(w)[..., None] + e2 * np.sin(w)[..., None]) * A[..., None]
        return P


def hairmat(name, root, tip, rough=.38, rnd=.25):
    from atmos import material, finish; from nx import S
    m, g = material(name); at = lambda k: S(g, g.node('ShaderNodeAttribute', attribute_name=k).outputs['Fac'], False)
    c = g.mixc(g.smooth(at('t'), .0, .9), root, tip); c = g.vm('SCALE', c, scale=1.0 - rnd + at('rnd') * 2 * rnd)
    d = g.node('ShaderNodeBsdfPrincipled'); g.link(c, d.inputs['Base Color']); d.inputs['Roughness'].default_value = rough; d.inputs['Specular IOR Level'].default_value = .55
    tr = g.n('ShaderNodeBsdfTranslucent', {0: c}); mx = g.n('ShaderNodeMixShader', {0: .28, 1: d.outputs[0], 2: tr}); finish(g, mx); return m


back = lambda k=.55: (lambda R, N: np.c_[N[:, 0] * .5, np.full(len(R), k), np.full(len(R), .25)])


def head_hair(key, hd, c, mats, dens=1.0):
    """인물별 머리·수염. 반환: 머리뼈에 붙일 곡선 물체들."""
    rng = np.random.default_rng(sum(map(ord, key))); k = hd.k; out = []; n = lambda q: int(q * dens); ez = hd.eye[2]
    def chin(R, lo=-.13, hi=-.028, w=1.0):               # 수염이 나는 턱과 뺨
        z = (R[:, 2] - ez) / k; y = (R[:, 1] - hd.cy) / k; x = np.abs(R[:, 0]) / k
        hz = np.interp(y, [-.12, -.07, -.03, .0], [-.052, -.050, -.020, .02]); lip = np.exp(-((x / .024)**2 + ((z + .067) / .010)**2))
        return sstep(hz - z, -.004, .008) * sstep(z, -.150, -.125) * sstep(y, .012, -.012) * (1 - lip > .5)
    temple = lambda q: 1 - sstep(-(q[:, 1] - hd.cy) / k, -.030, -.012) * sstep(-(q[:, 2] - ez) / k, -.062, -.046)          # 귀와 관자놀이를 드러낸다 (36쪽)
    if key == 'noah':
        R, N = hd.sample(lambda q: hd.scalp(q, .016) * temple(q), n(9000), rng); side = sstep(-(R[:, 1] - hd.cy) / k, .00, .06); P = hd.grow(R, N, rng.uniform(.32, .43, len(R)) * k * (1 - .52 * side), 26, rng, .18, .013, back(1.0), (.0150, 3.6, .10), (n(170), .84), .85, .021, True, .060)
        out.append(curves('노아_머리', P, .00042, .00016, mats['silver'], c))
        # 턱선을 따라 귀 앞까지 이어지고 턱 아래로 늘어지는 짧고 풍성한 수염 (36, 37쪽)
        fall = lambda R, N: np.c_[N[:, 0] * .45, N[:, 1] * .55 + .10, np.full(len(R), -.95)]
        R, N = hd.sample(chin, n(5600), rng); P = hd.grow(R, N, rng.uniform(.060, .098, len(R)) * k * np.interp((R[:, 1] - hd.cy) / k, [-.075, -.045, -.015, .01], [1, .74, .46, .30]) * (1 - .55 * sstep((R[:, 2] - ez) / k, -.074, -.062) * sstep(-(R[:, 1] - hd.cy) / k, .045, .060)), 14, rng, .34, .006, fall, (.0065, 2.0, .1), (n(190), .82), .80, .014)
        nose = hd.V[:13380][np.abs(hd.V[:13380, 2] - ez) < .06 * k, 1].min(); P = P[~((P[:, :, 2] > ez - .078 * k) & (P[:, :, 1] < nose + .012 * k)).any(1)]          # 코앞에 뜨는 콧수염 가닥은 뺀다
        out.append(curves('노아_수염', P, .00040, .00016, mats['white'], c))
    elif key in ('shem', 'ham', 'japheth'):
        ln, curl, cl, cnt, lay = dict(shem=((.050, .085), (.0105, 1.7, .05), (230, .80), 7000, .020), ham=((.030, .050), (.0075, 1.4, .05), (300, .75), 7000, .012), japheth=((.038, .066), (.0095, 1.6, .05), (260, .80), 7000, .015))[key]
        ear = lambda q: 1 - (1 - temple(q)) * sstep((q[:, 2] - ez) / k, .036, .020); R, N = hd.sample(lambda q: hd.scalp(q) * ear(q), n(cnt), rng); P = hd.grow(R, N, rng.uniform(*ln, len(R)) * k, 14, rng, .38, .006, back(.45), curl, (n(cl[0]), cl[1]), .55, lay, False)
        out.append(curves(key + '_머리', P, .00042, .00020, mats['black'], c))
        bl, bn = dict(shem=((.045, .075), 3600), ham=((.018, .030), 3000), japheth=((.016, .028), 2600))[key]
        R, N = hd.sample(chin, n(bn), rng); P = hd.grow(R, N, rng.uniform(*bl, len(R)) * k, 9, rng, .8, .006, None, (.004, 1.6, .1), (n(260), .5), .6, .010)
        out.append(curves(key + '_수염', P, .00040, .00018, mats['black'], c))
    elif key == 'ham_w':
        # 뒤로 빗어 넘긴 머리 + 등으로 내려오는 세 갈래 땋은 머리
        nape = np.array([0, hd.cy + .100 * k, ez - .055 * k])
        R, N = hd.sample(hd.scalp, n(5200), rng); m = 16; t = np.linspace(0, 1, m); P = np.zeros((len(R), m, 3)); tgt = nape + rng.normal(0, .011, (len(R), 3))
        for i in range(m):
            q = R * (1 - t[i]) + tgt * t[i]
            for j in range(len(R)):
                lo, no, _, _ = hd.bvh.find_nearest(Vector(q[j])); v = q[j] - np.array(lo); nd = .0035 + .010 * math.sin(math.pi * min(1, t[i] * 1.1)) * rng.uniform(.3, 1)
                if v @ np.array(no) < nd or i < m - 3: q[j] = np.array(lo) + np.array(no) * max(nd, min(v @ np.array(no), .02))
            P[:, i] = q
        out.append(curves('함의아내_머리', P, .00042, .00034, mats['black'], c)); out.append(braid('함의아내_땋은머리', hd, nape, rng, c, mats, dens))
    if key in ('shem_w', 'noah_w', 'japheth_w'):           # 수건 아래로 살짝 보이는 앞머리
        def front(R): z = (R[:, 2] - ez) / k; y = (R[:, 1] - hd.cy) / k; return hd.scalp(R) * sstep(y, -.045, -.065) * sstep(z, .125, .10)
        side = lambda R, N: np.c_[np.sign(R[:, 0]) * .8, np.full(len(R), .5), np.full(len(R), -.1)]
        R, N = hd.sample(front, n(1500), rng); P = hd.grow(R, N, rng.uniform(.030, .052, len(R)) * k, 12, rng, .12, .001, side, (.001, 1.2, .2), (n(90), .5), .35, .003)
        out.append(curves(key + '_앞머리', P, .00040, .00022, mats[dict(shem_w='black', noah_w='silver', japheth_w='brown')[key]], c))
    # 눈썹
    def brow(R):
        z = (R[:, 2] - ez) / k; x = np.abs(R[:, 0]) / k; y = (R[:, 1] - hd.cy) / k; mid = .0215 + .006 * np.sin(np.clip((x - .012) / .042, 0, 1) * 2.4)
        return (np.abs(z - mid) < (.0043 if key == 'noah' else .0030 if key.endswith('_w') else .0040)) * (x > .012) * (x < .053) * (y < -.03)
    R, N = hd.sample(brow, n(950 if key == 'noah' else 420 if key.endswith('_w') else 640), rng); sd = lambda R, N: np.c_[np.sign(R[:, 0]) * 1.0, np.full(len(R), .1), np.full(len(R), .15)]
    P = hd.grow(R, N, rng.uniform(.006, .010, len(R)) * (1.9 if key == 'noah' else 1), 5, rng, .10 if key == 'noah' else .04, .0006, sd, drop=.10, layer=.0016 if key == 'noah' else .0006)
    out.append(curves(key + '_눈썹', P, .00030 if key == 'noah' else .00024, .00011, mats['brow' if key == 'noah' else 'silver' if key == 'noah_w' else 'black'], c)); return out


def braid(name, hd, nape, rng, c, mats, dens):
    """세 갈래 땋기 공식: x=sin(s), y=sin(2s)."""
    L, m = .50, 90; t = np.linspace(0, 1, m); s = t * 6.283 * 6.0; sp = []
    body = hd.V[:13380]; bk = body[np.abs(body[:, 0]) < .05]; zz = nape[2] - t * L; yb = np.array([bk[np.abs(bk[:, 2] - z) < .02][:, 1].max(initial=-1) for z in zz]); yb = np.maximum(yb, np.minimum.accumulate(yb[::-1])[::-1]) + .036
    yy = np.minimum(nape[1] + t * .03 + .012, 9); yy = np.maximum(yy, yb); yy = np.convolve(np.r_[[yy[0]] * 4, yy, [yy[-1]] * 4], np.ones(9) / 9, 'valid'); w = .0175 * (1 - .45 * t)
    for q in range(3):
        p = s + q * 2.0944; cx = np.sin(p) * w * 1.15; cy = np.sin(2 * p) * w * .55; ctr = np.stack([cx, yy + cy, zz], 1); k = int(230 * dens); a = rng.uniform(0, 6.28, k); r = np.sqrt(rng.random(k)); 
        T = np.gradient(ctr, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; e1 = np.cross(T, [0, 1, 0]); e1 /= np.linalg.norm(e1, axis=1)[:, None]; e2 = np.cross(T, e1)
        rr = w * .62; sp.append(ctr[None] + (e1[None] * (np.cos(a) * r)[:, None, None] + e2[None] * (np.sin(a) * r)[:, None, None]) * rr[None, :, None])
    P = np.concatenate(sp); P[..., 2] += rng.normal(0, .012, len(P))[:, None] * t[None]; return curves(name, P, .00050, .00034, mats['black'], c)


MATS = lambda: dict(silver=hairmat('은빛머리', (.34, .31, .27), (.90, .86, .78), .34, .36), white=hairmat('흰수염', (.36, .32, .27), (.88, .84, .76), .4, .26), brow=hairmat('회색눈썹', (.15, .130, .108), (.40, .365, .320), .45, .30),
                    black=hairmat('검은머리', (.012, .009, .008), (.040, .024, .016), .36, .35), brown=hairmat('갈색머리', (.030, .016, .009), (.105, .052, .025), .36, .3))
