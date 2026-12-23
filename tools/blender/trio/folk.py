"""홍해 구간의 백성·짐승·소품. 색은 정점에 굽는다(그림 파일 없음 → 가볍다).
  OUT=<결과> python folk.py [이름 ...]   결과: world.glb, world.blend, folk.png"""
import sys, os, time, numpy as np, cv2, bpy
from bl import *
from sdfkit import *
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree
from props import Mesh, unit
T0 = time.time(); OUT = os.environ['OUT']; nz = Noise(17); nz2 = Noise(44); SKIN = (214, 152, 108)
def adjm(n, T):
    i = np.concatenate([T[:, 0], T[:, 1], T[:, 2]]); j = np.concatenate([T[:, 1], T[:, 2], T[:, 0]]); A = coo_matrix((np.ones(len(i), np.float32), (i, j)), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(np.float32); return diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
def nrm(V, T):
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V); [np.add.at(N, T[:, k], f) for k in range(3)]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def ao_of(V, T, dist):
    """정점 그늘. 반구로 광선을 쏘아 가려진 정도를 잰다."""
    from mathutils.bvhtree import BVHTree
    o = mesh('ao', V, T); o.data.materials.append(material('w', color=(255, 255, 255))); o.data.attributes.new('ao', 'FLOAT_COLOR', 'POINT'); o.data.attributes.active_color = o.data.attributes['ao']; s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.world.light_settings.distance = dist; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); a = np.empty(len(V) * 4, np.float32); o.data.attributes['ao'].data.foreach_get('color', a); bpy.data.objects.remove(o); a = a.reshape(-1, 4)[:, 0]; M = adjm(len(V), T); return M @ (M @ a)
RES = {}
def emit(name, V, T, C, ao=.25, warm=(.46, .36, .42), power=.9):
    a = np.clip(ao_of(V, T, ao), 0, 1)[:, None] ** power; w = np.array(warm); RES[name] = (V, T, np.clip(C * (w + (1 - w) * a), 0, 255))
def field_mesh(F, tri, color, name, keep=None, extra=None, ao=.25):
    """거리장 → 줄이기 → 색 칠하기."""
    V, T, L = F.mesh(); N = nrm(V, T); C = color(V, N, L); M = adjm(len(V), T); C = M @ C; k = keep(V, L) if keep else None; v, t = decimate(V, T, tri, k); _, q = cKDTree(V).query(v); C = C[q]
    if extra is not None: ev, et, ec = extra; t = np.vstack([t, et + len(v)]); v = np.vstack([v, ev]); C = np.vstack([C, ec])
    emit(name, v, t, C, ao)

# ---- 사람: 긴 겉옷, 머릿수건, 팔. 1이 키 1.0m라면 scale로 키운다
def person(name, H=1.62, robe=(196, 160, 116), vest=(140, 84, 58), scarf=(222, 204, 170), band=(96, 60, 44), beard=None, hairc=(58, 38, 30), kind='man', arms='down', skin=SKIN, tri=2600, stripe=None):
    k = H / 1.62; child = kind in ('boy', 'girl'); hs = (.86 if child else 1.0) * (1.62 / H) ** .55; F = Field((-.42 * k, -.36 * k, -.004), (.42 * k, .34 * k, H * 1.16), .0085 * k if not child else .0078); R1, V1, SC, SK, HR, BD, BT, FT = range(1, 9); hz = H - .185 * hs * k; sz = hz - (.150 * hs + .030) * k
    fl = lambda X, Y, Z: .012 * k * np.cos(np.arctan2(X, Y) * 9 + 2.5 * nz(X, Y, Z, 4)) * ss(sz * .75, 0, Z) + .008 * k * nz.fbm(X, Y, Z, 6)
    z = np.array([0, .25, .5, .72, .9, 1.0]) * sz; F.add(*loft(z, np.array([.205, .180, .160, .150, .165, .070]) * k, np.array([.165, .145, .130, .122, .112, .060]) * k, np.array([.175, .150, .130, .115, .105, .062]) * k, 0, 2.2, fl), R1)
    if vest is not None:                                    # 앞이 트인 겉옷
        g = F.like(); g.add(*loft(z[1:] * [.55, 1, 1, 1, 1.01], np.array([.205, .182, .170, .184, .085]) * k, np.array([.170, .150, .140, .128, .075]) * k, np.array([.178, .152, .134, .122, .076]) * k, 0, 2.2, fl), V1); g.cut(lambda X, Y, Z: np.maximum(np.abs(X) - (.052 + .035 * ss(.7 * sz, .1, Z)) * k, Y), (-.2, -.3, 0), (.2, 0, H)); m = g.D < F.D; F.L = np.where(m & (g.L > 0), g.L, F.L); F.D = np.minimum(F.D, g.D)
    F.add(*torus((0, 0, sz * .66), .148 * k, .016 * k, None, 1.2), BT) if vest is None else None
    for s in (1, -1): F.add(*ellipsoid((s * .068 * k, -.150 * k, .028), (.042 * k, .078 * k, .030)), FT)
    # 팔
    A = np.array([.150, .0, sz - .055 * k]) if False else None; p0 = lambda s: np.array([s * .135 * k, .004, sz - .040 * k]); hands = []
    P = {'down': [((.215, -.02, -.24), (.215, -.09, -.44))] * 2, 'staff': [((.205, -.06, -.23), (.235, -.24, -.20)), ((.215, -.02, -.24), (.215, -.09, -.44))], 'carry': [((.225, .02, .06), (.120, -.01, .34)), ((.215, -.02, -.24), (.205, -.10, -.43))], 'hold': [((.200, -.10, -.22), (.070, -.235, -.20))] * 2, 'wave': [((.215, -.03, -.24), (.215, -.09, -.44)), ((.245, -.02, .06), (.290, -.06, .32))], 'back': [((.215, -.06, -.20), (.085, -.17, -.05)), ((.215, -.02, -.24), (.210, -.10, -.43))]}[arms]
    for s, (e, w) in zip((1, -1), P):
        a = p0(s); e = a + (np.array(e) * [s, 1, 1] - np.array([s * .135, 0, 0])) * k * .92; w = a + (np.array(w) * [s, 1, 1] - np.array([s * .135, 0, 0])) * k * .92; F.add(*limb([a, e, w], [0, .4, .8, 1], np.array([.062, .060, .062, .066]) * k, extra=folds_(3 + s)), V1 if vest is not None else R1, .03 * k); d = unit(w - e); F.add(*cone(w, w + d * .035 * k, .026 * k, .026 * k), SK); F.add(*ellipsoid(w + d * .058 * k, np.array([.030, .026, .038]) * k), SK, .012); hands.append(w + d * .06 * k)
    # 머리
    h = hs * k; c = np.array([0, -.004 * k, hz]); at = lambda x, y, z_: c + np.array([x, y, z_]) * h
    F.add(*cone((0, .01, sz - .02), c - [0, 0, .05 * h], .050 * k, .046 * k), SK, .02); F.add(*ellipsoid(at(0, .012, .022), np.array([.104, .110, .112]) * h), SK); F.add(*ellipsoid(at(0, -.022, -.040), np.array([.084, .084, .078]) * h), SK, .04 * h); F.add(*ellipsoid(at(0, -.108, -.024), np.array([.0155, .020, .0165]) * h), SK, .014 * h)
    for s in (1, -1): F.add(*ellipsoid(at(s * .054, -.066, -.044), np.array([.034, .032, .028]) * h), SK, .02 * h)
    if beard is not None:
        F.add(*ellipsoid(at(0, -.058, -.100), np.array([.070, .054, .060]) * h), BD, .012 * h); F.add(*ellipsoid(at(0, -.086, -.140), np.array([.042, .034, .058]) * h), BD, .02 * h); F.cut(*ellipsoid(at(0, -.128, -.062), np.array([.034, .030, .014]) * h), .008 * h, SK)
        for s in (1, -1): F.add(*tube([at(0, -.112, -.050), at(s * .026, -.106, -.054), at(s * .046, -.090, -.070)], np.array([.010, .010, .005]) * h), BD, .006 * h)
    # 머릿수건
    front = lambda X, Y, Z: np.maximum(((X / (.086 * h)) ** 2 + ((Z - hz + .012 * h) / (.092 * h)) ** 2) ** .5 - 1, (Y - (-.030 * h)) / (.09 * h)) * .08 * h
    if scarf is not None:
        g = F.like(); fd = lambda X, Y, Z: .005 * h * np.cos(np.arctan2(X, Y) * 11 + 3 * nz(X, Y, Z, 5)) * ss(hz + .05 * h, hz - .12 * h, Z); zz = np.array([hz - (.30 if kind != 'boy' else .21) * h, hz - .17 * h, hz - .06 * h, hz + .05 * h, hz + .105 * h, hz + .142 * h]); f_, l_, h_ = loft(zz, np.array([.180, .148, .128, .122, .100, .030]) * h, np.array([.085, .100, .112, .118, .098, .030]) * h, np.array([.175, .150, .134, .130, .108, .030]) * h, 0, 2.1, fd); g.add(f_, l_, h_, SC); g.cut(*ellipsoid(at(0, -.10, -.012), np.array([.084, .090, .092]) * h), .012 * h); g.cut(lambda X, Y, Z: np.maximum(np.abs(X) - .060 * h * ss(hz + .02 * h, hz - .28 * h, Z) - .055 * h, np.maximum(Y + .02 * h, Z - hz + .03 * h)), at(-.2, -.2, -.32), at(.2, .02, 0), .012 * h); m = g.D < F.D; F.L = np.where(m & (g.L > 0), g.L, F.L); F.D = np.minimum(F.D, g.D)
        if band is not None: F.add(*torus(at(0, .004, .066), .122 * h, .0105 * h, rot(-.10, 0, 0), 1.2), BT, .004)
    else:
        f_, l_, h_ = ellipsoid(at(0, .016, .034), np.array([.114, .118, .116]) * h); F.add(lambda X, Y, Z: np.maximum(f_(X, Y, Z) - .008 * h * nz.fbm(X, Y, Z, 26), -((Y - c[1]) * .9 + (Z - hz - .058 * h) * 1.0 + .060 * h) * .7), l_ - .01, h_ + .01, HR, .004)
        if kind == 'girl': F.add(*limb([at(0, .10, .0), at(.02, .15, -.09), at(.03, .14, -.19)], [0, .5, 1], np.array([.045, .040, .020]) * h), HR, .02)
    rc, vc, sc = [np.array(q if q is not None else (200, 200, 200), float) for q in (robe, vest, scarf)]; pal = {0: rc, R1: rc, V1: vc, SC: sc, SK: np.array(skin, float), HR: np.array(hairc, float), BD: np.array(beard or (80, 60, 50), float), BT: np.array(band or (90, 60, 40), float), FT: np.array((122, 84, 56), float)}; st = np.array(stripe if stripe is not None else rc * .62, float)
    def color(V, N, L):
        C = np.stack([pal[int(i)] for i in range(9)])[L] if False else np.array([pal[i] for i in range(9)])[L]; cl = np.isin(L, [R1, V1, SC]); g = 1 + (.10 * nz.fbm(*V.T, 7) + .07 * nz2.fbm(*V.T, 30)) * np.where(cl, 1, .25); C = C * g[:, None]; zz = V[:, 2]
        for zt, w in ((.055, .010), (.085, .006), (.115, .010)): C[(L == R1) & (np.abs(zz - zt * k) < w * k)] = st
        vs = (L == V1) & (np.abs(np.sin(np.arctan2(V[:, 0], V[:, 1]) * 9)) > .93); C[vs] = C[vs] * .72 + np.array([240, 220, 180]) * .16; e = (L == SC) & (zz < hz - (.262 if kind != 'boy' else .18) * h); C[e] = C[e] * .7 + st * .3
        ck = (L == SK) & (V[:, 1] < -.03); d = np.minimum(((V - at(.056, -.085, -.036)) ** 2).sum(1), ((V - at(-.056, -.085, -.036)) ** 2).sum(1)); C += (np.array([226, 116, 92]) - C) * (np.exp(-d / (.026 * h) ** 2) * .5 * ck)[:, None]; lip = np.exp(-((V[:, 0] / (.024 * h)) ** 2 + ((zz - hz + .066 * h) / (.0075 * h)) ** 2)) * (L == SK) * (V[:, 1] < -.05 * h); C += (np.array([176, 78, 66]) - C) * (lip * .9)[:, None]; return C
    M = Mesh()
    for s in (1, -1):                                       # 눈과 눈썹
        e = at(s * .0385, -.0935, .006); lathe_eye(M, e, unit([s * .22, -1, .02]), .0150 * h * (1.15 if child else 1))
        M.tube([at(s * .018, -.106, .036), at(s * .040, -.103, .043), at(s * .062, -.088, .034)], np.array([.0034, .0046, .0022]) * h, np.array(beard or hairc) * .8 if beard is None or sum(beard) < 420 else (196, 188, 176), 5)
    if arms == 'staff': q = hands[0]; M.tube([[q[0], q[1], .01], [q[0] + .008, q[1] - .01, q[2]], [q[0], q[1], H * 1.10]], .0125, (120, 82, 50), 7)
    if arms == 'carry':
        q = np.array([.02, .0, H + .055 * h]); V_, T_, C_ = sphereish(q, (.165 * k, .130 * k, .088 * k), (188, 118, 84), 5); M.add(V_, T_, C_); M.tube([q + [-.17 * k, 0, .0], q + [0, 0, .092 * k], q + [.17 * k, 0, 0]], .010, (120, 74, 52), 6)
    if arms == 'hold': q = (hands[0] + hands[1]) / 2 + [0, -.03, .05]; V_, T_, C_ = sphereish(q, (.110 * k, .085 * k, .080 * k), (224, 208, 178), 8); M.add(V_, T_, C_)
    keep = lambda V, L: np.where(np.isin(L, [SK, BD]), .8, np.where(L == SC, .3, .1)); field_mesh(F, tri, color, name, keep, M.out())
def folds_(seed):
    r = np.random.default_rng(seed).uniform(0, 6, 4); return lambda t, th: .006 * np.sin(t * 24 + r[0] + np.sin(th + r[1])) * ss(.15, .5, t) + .004 * np.cos(th * 5 + r[2]) * t
def lathe_eye(M, p, n, r):
    u = unit(np.cross(n, [0, 0, 1])); v = np.cross(u, n); v = v if v[2] > 0 else -v; a = np.linspace(0, 2 * np.pi, 11)[:-1]
    def disc(cx, cz, rx, rz, lift, c): V = [p + n * (lift + .002) + u * cx + v * cz] + [p + n * lift + u * (cx + np.cos(q) * rx) + v * (cz + np.sin(q) * rz) for q in a]; V = np.array(V); T = np.array([(0, 1 + i, 1 + (i + 1) % 10) for i in range(10)]); w = np.cross(V[2] - V[1], V[1] - V[0]); T = T if np.dot(np.cross(V[T[0, 1]] - V[0], V[T[0, 2]] - V[0]), n) > 0 else T[:, ::-1]; M.add(V, T, c)
    disc(0, 0, r * 1.0, r * 1.15, .0010, (252, 248, 240)); disc(0, -r * .02, r * .80, r * .98, .0028, (54, 32, 24)); disc(-r * .28 * np.sign(u[0]) * -1, r * .38, r * .28, r * .28, .0052, (255, 255, 255)); M.tube([p + n * .002 - u * r * 1.05 + v * r * .5, p + n * .004 + v * r * 1.22, p + n * .002 + u * r * 1.05 + v * r * .5], [r * .08, r * .20, r * .08], (44, 26, 22), 5)
def sphereish(c, r, col, seed, sub=2, amp=.10):
    import bmesh
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1); V = np.array([v.co[:] for v in b.verts]); T = np.array([[v.index for v in f.verts] for f in b.faces]); b.free(); n = Noise(seed); V = V * (1 + amp * n(*V.T, 1.7))[:, None]; C = np.array(col, float) * (1 + .16 * n(*V.T, 4) + .10 * V[:, 2])[:, None]; return V * np.array(r) + np.array(c), T, C

def people():
    person('man_a', 1.68, (206, 176, 132), (134, 72, 50), (232, 220, 192), (92, 52, 40), (70, 46, 34), kind='man', arms='staff', stripe=(120, 60, 46))
    person('man_b', 1.62, (186, 142, 96), (58, 82, 104), (214, 186, 142), (60, 48, 54), (120, 104, 92), kind='man', arms='down', stripe=(60, 74, 98))
    person('woman_a', 1.56, (212, 188, 150), (156, 90, 78), (196, 130, 96), None, None, kind='woman', arms='carry', stripe=(150, 74, 60))
    person('woman_b', 1.54, (168, 150, 128), None, (92, 118, 128), None, None, kind='woman', arms='hold', stripe=(70, 98, 110))
    person('elder', 1.52, (222, 208, 184), (124, 108, 84), (238, 230, 212), (120, 92, 66), (226, 220, 208), kind='man', arms='staff', stripe=(132, 108, 78))
    person('boy', 1.10, (210, 160, 98), None, None, (120, 62, 46), None, (52, 34, 28), 'boy', 'wave', (222, 162, 118), 2400, (140, 70, 52))
    person('girl', 1.06, (196, 112, 88), None, None, (226, 190, 120), None, (64, 40, 32), 'girl', 'down', (226, 168, 124), 2400, (230, 196, 128))
def sheep():
    """양: 몸통, 머리, 다리 하나(네 번 쓴다)."""
    W, FC = 1, 2; F = Field((-.30, -.40, .10), (.30, .40, .78), .0085); rng = np.random.default_rng(4); f_, l_, h_ = ellipsoid((0, .02, .43), (.195, .285, .190)); F.add(f_, l_, h_, W)
    for i in range(120): a, b = rng.uniform(0, 6.283), rng.uniform(-.75, 1); r_ = np.sqrt(1 - b * b); p = np.array([np.cos(a) * r_ * .185, .02 + np.sin(a) * r_ * .275, .43 + b * .180]); F.add(*ellipsoid(p, (np.full(3, rng.uniform(.045, .066)))), W, .018)
    F.add(*ellipsoid((0, .31, .47), (.045, .055, .060)), W, .02)
    wool = lambda V, N, L: np.array([246, 236, 214.]) * (1 + .10 * nz.fbm(*V.T, 9) + .05 * N[:, 2])[:, None]; field_mesh(F, 2400, wool, 'sheep_body', ao=.10)
    F = Field((-.20, -.42, -.18), (.20, .16, .26), .0062); F.add(*ellipsoid((0, -.10, -.010), (.080, .115, .092)), FC); F.add(*ellipsoid((0, -.185, -.040), (.056, .070, .052)), FC, .05)      # 원점은 목
    for s in (1, -1): F.add(*ellipsoid((s * .118, -.045, .020), (.062, .022, .030), rot(0, s * .35, s * .25)), FC, .02)
    for i in range(30): a, b = rng.uniform(0, 6.283), rng.uniform(0, 1); r_ = np.sqrt(1 - b * b); F.add(*ellipsoid((np.cos(a) * r_ * .080, -.055 + np.sin(a) * r_ * .080, .055 + b * .050), np.full(3, rng.uniform(.030, .042))), W, .012)
    F.add(*ellipsoid((0, .03, -.03), (.10, .10, .10)), W, .03)
    M = Mesh()
    for s in (1, -1): lathe_eye(M, np.array([s * .0620, -.165, .018]), unit([s * .80, -1, .12]), .0235)
    M.tube([(-.016, -.2535, -.030), (0, -.2585, -.038), (.016, -.2535, -.030)], [.006, .008, .006], (52, 34, 32), 6); M.tube([(-.020, -.244, -.066), (0, -.250, -.072), (.020, -.244, -.066)], [.0025, .003, .0025], (60, 40, 36), 5)
    col = lambda V, N, L: np.where((L == W)[:, None], np.array([248, 239, 218.]), np.array([112, 82, 66.]) * (1 + .25 * ss(-.12, -.25, V[:, 1]))[:, None]) * (1 + .08 * nz.fbm(*V.T, 12))[:, None]; field_mesh(F, 1500, col, 'sheep_head', lambda V, L: np.where(L == FC, .6, .2), M.out(), ao=.08)
    M = Mesh(); M.lathe((0, 0, 0), (0, 0, -1), [(0, .040, (236, 224, 200)), (.06, .038, (226, 212, 188)), (.10, .024, (104, 76, 62)), (.22, .021, (96, 70, 58)), (.232, .027, (58, 42, 38)), (.268, .029, (48, 36, 34))], (90, 66, 54), 9); V, T, C = M.out(); emit('sheep_leg', V, T, C, .05)
def donkey():
    B, P = 1, 2; F = Field((-.32, -.95, -.004), (.32, .66, 1.45), .013); g = (150, 128, 112)
    F.add(*ellipsoid((0, 0, .82), (.170, .40, .185)), B)
    for s in (1, -1):
        for y, q in ((-.27, 0), (.28, 1)): F.add(*limb([(s * .095, y, .78), (s * .09, y - .01 + .03 * q, .42), (s * .09, y, .04)], [0, .3, .55, .9, 1], [.085, .062, .042, .034, .042]), B, .05)
    F.add(*limb([(0, -.30, .92), (0, -.48, 1.12), (0, -.58, 1.24)], [0, .5, 1], [.120, .095, .085]), B, .06); F.add(*limb([(0, -.56, 1.26), (0, -.70, 1.12), (0, -.80, 1.01)], [0, .5, 1], [.090, .070, .052]), B, .04)
    for s in (1, -1): F.add(*limb([(s * .045, -.53, 1.30), (s * .075, -.50, 1.42)], [0, .5, 1], [.030, .032, .010], [.018, .018, .008]), B, .012)
    F.add(*tube([(0, .39, .90), (0, .46, .78), (0, .45, .55)], [.022, .018, .034]), B, .01); F.add(*box((0, .02, 1.02), (.20, .22, .035), .03), P)
    for s in (1, -1): f_, l_, h_ = box((s * .235, .02, .86), (.085, .20, .150), .06); F.add(lambda X, Y, Z: f_(X, Y, Z) - .012 * nz.fbm(X, Y, Z, 7), l_ - .02, h_ + .02, P, .01)
    M = Mesh(); [lathe_eye(M, np.array([s * .072, -.655, 1.215]), unit([s, -.5, .1]), .022) for s in (1, -1)]; M.tube([(0, -.30, 1.10), (0, -.46, 1.25), (0, -.56, 1.36)], [.022, .030, .020], (72, 56, 50), 6)
    def col(V, N, L): C = np.where((L == P)[:, None], np.array([176, 92, 62.]), np.array(g, float)); C = np.where(((L == B) & (V[:, 1] < -.76))[:, None], np.array([226, 212, 194.]), C); st = (L == P) & (np.abs(np.sin(V[:, 1] * 26)) > .86); C[st] = (228, 186, 116); C[(L == B) & (V[:, 2] < .05)] = (70, 56, 50); return C * (1 + .12 * nz.fbm(*V.T, 6))[:, None]
    field_mesh(F, 2600, col, 'donkey', None, M.out())
def rocks():
    for i, (r, seed) in enumerate([((.95, .72, .58), 3), ((.62, .80, .95), 8), ((1.20, .85, .42), 13), ((.55, .50, .40), 21)]):
        n = Noise(seed); F = Field((-1.6, -1.3, -.42), (1.6, 1.3, 1.35), .036); rng = np.random.default_rng(seed); parts = [((0, 0, 0), r)] + [((rng.uniform(-.5, .5) * r[0], rng.uniform(-.5, .5) * r[1], rng.uniform(-.2, .3) * r[2]), np.array(r) * rng.uniform(.5, .72)) for _ in range(4)]
        for c, q in parts: f_, l_, h_ = box(c, np.array(q) * .82, .20 * min(q), rot(*rng.uniform(-.35, .35, 3))); F.add(lambda X, Y, Z, f_=f_: f_(X, Y, Z) - .075 * n.fbm(X, Y, Z, 2.2) - .020 * np.sin(Z * 22 + 4 * n(X, Y, Z, 1.3)), l_ - .12, h_ + .12, 1, .16)
        col = lambda V, N, L: (np.array([172, 122, 86.]) + (np.array([238, 200, 148]) - np.array([172, 122, 86.])) * ss(-.1, .75, N[:, 2])[:, None]) * (1 + .13 * n.fbm(*V.T, 3) + .09 * np.sin(V[:, 2] * 22 + 4 * n(*V.T, 1.3)))[:, None]; field_mesh(F, 700, col, 'rock_' + 'abcd'[i], ao=.5)
def tent():
    """검은 염소털 장막: 처진 천막과 기둥."""
    nx, ny = 22, 15; xs, ys = np.linspace(-1, 1, nx), np.linspace(-1, 1, ny); V = []; C = []
    for y in ys:
        for x in xs: pk = np.exp(-((x + .55) / .20) ** 2) + np.exp(-((x) / .20) ** 2) * 1.12 + np.exp(-((x - .55) / .20) ** 2); z = 1.62 - 1.12 * abs(y) ** 1.35 + .30 * pk * np.exp(-(y / .30) ** 2) - .16 * (1 - pk) * (1 - y * y) * .6; z = z * (1 - .10 * abs(x) ** 4); V.append((x * 1.75, y * 1.30, z)); b = int((x + 1) * 7.5) % 3; C.append([(92, 64, 54), (112, 78, 62), (168, 120, 84)][b])
    V, C = np.array(V), np.array(C, float); T = []
    for j in range(ny - 1):
        for i in range(nx - 1): a = j * nx + i; T += [(a, a + 1, a + nx + 1), (a, a + nx + 1, a + nx)]
    T = np.array(T); N = nrm(V, T); V2 = V - N * .02; T = np.vstack([T, T[:, ::-1] + len(V)]); V = np.vstack([V, V2]); C = np.vstack([C * (1 + .12 * nz.fbm(*V[:len(C)].T, 3))[:, None], C * .55 + np.array([120, 66, 30]) * .45]); M = Mesh(); M.add(V, T, C)
    for x in (-.96, 0, .96): M.tube([(x, 0, -.02), (x, 0, 1.95 if x == 0 else 1.90)], .030, (134, 96, 64), 7)
    for x in (-1.6, -.55, .55, 1.6):
        for s in (1, -1): M.tube([(x, s * 1.28, .52), (x * 1.08, s * 1.85, 0)], .009, (190, 160, 116), 4); M.tube([(x * .98, s * 1.27, -.01), (x, s * 1.27, .54)], .020, (134, 96, 64), 5)
    g = np.linspace(-1.7, 1.7, 13); W = np.array([(x, 1.26 + .03 * np.sin(x * 9), z) for z in (0, .27, .52) for x in g]); Tb = [q for j in range(2) for i in range(12) for q in ((j * 13 + i, j * 13 + i + 1, j * 13 + i + 14), (j * 13 + i, j * 13 + i + 14, j * 13 + i + 13))]; Tb = np.array(Tb); M.add(W, Tb, (178, 128, 86)); M.add(W + [0, -.012, 0], Tb[:, ::-1], (150, 100, 66)); V_, T_, C_ = sphereish((.95, .72, .20), (.34, .24, .22), (196, 110, 78), 3); M.add(V_, T_, C_); V_, T_, C_ = sphereish((.30, .80, .17), (.26, .22, .19), (88, 110, 124), 6); M.add(V_, T_, C_); M.lathe((-.85, .55, 0), (0, 0, 1), [(0, .10), (.12, .17), (.30, .15), (.38, .08), (.44, .10)], (184, 108, 72), 12); V, T, C = M.out(); emit('tent', V, T, C, .8)
def plants():
    rng = np.random.default_rng(6); M = Mesh()                                       # 갈대
    for i in range(17):
        a, r = rng.uniform(0, 6.28), rng.uniform(0, .30); b = np.array([np.cos(a) * r, np.sin(a) * r, 0]); h = rng.uniform(.9, 1.75); l = np.array([np.cos(a), np.sin(a), 0]) * rng.uniform(.05, .30); P = np.array([b, b + l * .25 + [0, 0, h * .5], b + l + [0, 0, h]]); M.tube(P, [.013, .010, .006], (150, 158, 84), 5, up=(.3, -1, .1))
        if i % 2: M.tube([P[2] - [0, 0, .02], P[2] + l * .2 + [0, 0, .10], P[2] + l * .6 + [0, 0, .24]], [.012, .030, .006], (206, 172, 120), 6, up=(.3, -1, .1))
        else:
            for k in range(2): q = b + l * .2 + [0, 0, h * (.3 + .3 * k)]; d = unit([rng.uniform(-1, 1), rng.uniform(-1, 1), .9]) * .42; n = unit(np.cross(d, [0, 0, 1])) * .017; W = np.array([q - n, q + n, q + d * .6 + n * .8, q + d * .6 - n * .8, q + d - [0, 0, .10]]); t = np.array([(0, 1, 2), (0, 2, 3), (3, 2, 4)]); M.add(np.vstack([W, W]), np.vstack([t, t[:, ::-1] + 5]), (134, 156, 78))
    V, T, C = M.out(); C = C * (.55 + .55 * np.clip(V[:, 2:] / 1.2, 0, 1)); emit('reed', V, T, C, .10)
    M = Mesh(); P = np.array([(0, 0, -.05), (.10, .03, 1.1), (.28, .06, 2.2), (.52, .08, 3.2)]); from scipy.interpolate import CubicSpline; u = np.linspace(0, 3, 17); Q = CubicSpline([0, 1, 2, 3], P)(u); M.tube(Q, .125 - .045 * u / 3 + .014 * (np.arange(17) % 2), (156, 116, 80), 9, up=(0, -1, .05)); top = Q[-1]      # 대추야자
    for i in range(13):
        a = i * 2.4; e = rng.uniform(.25, .95) if i < 9 else rng.uniform(1.0, 1.3); d = np.array([np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.sin(e)]); L = rng.uniform(1.45, 1.85); t = np.linspace(0, 1, 9); R_ = top + d * L * t[:, None] + np.array([0, 0, -1.25]) * (t ** 2.2)[:, None]; sd = unit(np.cross(d, [0, 0, 1])); up_ = np.cross(sd, d); w = .34 * np.sin(np.pi * np.clip(t * .92 + .10, 0, 1)) ** .7; lft, rgt = R_ + sd * w[:, None] - up_ * w[:, None] * .45, R_ - sd * w[:, None] - up_ * w[:, None] * .45; g = np.array([112, 142, 66]) * rng.uniform(.85, 1.15)
        for A in (lft, rgt):
            for k in range(8): m0, m1 = R_[k], R_[k + 1]; o0 = A[k] + (R_[k + 1] - R_[k]) * .9; W = np.array([m0, m0 + (m1 - m0) * .72, o0]); M.add(np.vstack([W, W]), np.array([(0, 1, 2), (3, 5, 4)]), g * (1 + .25 * (k / 8)))
    for i in range(16): a = rng.uniform(0, 6.28); V_, T_, C_ = sphereish(top + [np.cos(a) * .15, np.sin(a) * .15, -.18 - rng.uniform(0, .16)], (.042, .042, .056), (168, 92, 44), i, 1); M.add(V_, T_, C_)
    V, T, C = M.out(); emit('palm', V, T, C, .35)
def camp():
    M = Mesh()                                                                        # 모닥불 자리
    for i in range(9): a = i * 6.283 / 9; V_, T_, C_ = sphereish((np.cos(a) * .36, np.sin(a) * .36, .05), (.11, .09, .085), (150, 128, 112), i, 1); M.add(V_, T_, C_)
    for i in range(5): a = i * 1.257 + .3; M.tube([(np.cos(a) * .27, np.sin(a) * .27, .03), (np.cos(a + 3) * .05, np.sin(a + 3) * .05, .26)], .034, (92, 62, 46), 6)
    V, T, C = M.out(); emit('fire', V, T, C, .3)
    M = Mesh(); V_, T_, C_ = sphereish((0, 0, .19), (.30, .24, .21), (190, 112, 82), 2); M.add(V_, T_, C_); V_, T_, C_ = sphereish((.42, .10, .14), (.20, .20, .16), (222, 198, 150), 4); M.add(V_, T_, C_); M.tube([(-.30, 0, .19), (0, 0, .41), (.30, 0, .19)], .015, (110, 72, 50), 6); M.tube([(0, -.25, .19), (0, 0, .41), (0, .25, .19)], .015, (110, 72, 50), 6, up=(1, 0, .1)); M.lathe((-.42, .18, 0), (0, 0, 1), [(0, .08), (.10, .14), (.25, .12), (.32, .065), (.37, .085)], (178, 102, 66), 12); V, T, C = M.out(); emit('bundle', V, T, C, .3)
def sealife():
    rng = np.random.default_rng(12)
    for name, cols in (('coral_a', ((238, 120, 96), (250, 176, 140))), ('coral_b', ((214, 98, 142), (246, 168, 196)))):        # 가지 산호
        M = Mesh()
        def branch(p, d, l, r, n):
            q = p + d * l; M.tube([p, (p + q) / 2 + rng.normal(0, .010, 3), q], [r, r * .86, r * .76], np.array(cols[0]) + (np.array(cols[1]) - np.array(cols[0])) * (1 - n / 4), 6, up=(.2, -1, .3))
            if n: [branch(q, unit(d + rng.normal(0, .52, 3) + [0, 0, .25]), l * .76, r * .74, n - 1) for _ in range(2 if n > 1 else 3)]
        for i in range(4): a = i * 1.57 + .4; branch(np.array([np.cos(a) * .04, np.sin(a) * .04, 0]), unit([np.cos(a) * .45, np.sin(a) * .45, 1]), .155, .034, 3)
        V, T, C = M.out(); emit(name, V, T, C, .10)
    F = Field((-.36, -.36, -.06), (.36, .36, .36), .0125); F.add(*ellipsoid((0, 0, .06), (.27, .25, .21)), 1); n = Noise(3); F.push(lambda X, Y, Z: .014 * np.sin(n(X, Y, Z, 7) * 22), (-.36, -.36, -.06), (.36, .36, .36)); field_mesh(F, 1100, lambda V, N, L: np.array([236, 178, 88.]) * (1 + .22 * np.sin(n(*V.T, 7) * 22))[:, None], 'coral_c', ao=.08)
    M = Mesh()                                                                        # 부채 산호
    def fan(p, a, l, r, n):
        q = p + np.array([np.sin(a), .02 * rng.normal(), np.cos(a)]) * l; M.tube([p, q], [r, r * .8], np.array([150, 92, 190]) + (np.array([216, 160, 236]) - np.array([150, 92, 190])) * (1 - n / 5), 5)
        if n: fan(q, a + rng.uniform(.18, .48), l * .84, r * .78, n - 1); fan(q, a - rng.uniform(.18, .48), l * .84, r * .78, n - 1)
    fan(np.array([0, 0, 0.]), .0, .16, .022, 5); V, T, C = M.out(); emit('coral_d', V, T, C, .06)
    M = Mesh(); R_ = 13                                                               # 부채 조개
    a = np.linspace(-1.15, 1.15, R_)
    for f in (1, -1): V = np.array([(0, 0, .012 * f)] + [(np.sin(q) * r, np.cos(q) * r - .0, (.055 * (1 - (r / .13 - .55) ** 2 * 1.6)) * f * (1 if f > 0 else .15) + (.006 if i % 2 else 0)) for r in (.055, .100, .130) for i, q in enumerate(a)]); T = [(0, 1 + i, 2 + i) for i in range(R_ - 1)] + [t for j in range(2) for i in range(R_ - 1) for t in ((1 + j * R_ + i, 1 + (j + 1) * R_ + i, 2 + (j + 1) * R_ + i), (1 + j * R_ + i, 2 + (j + 1) * R_ + i, 2 + j * R_ + i))]; T = np.array(T); T = T[:, ::-1] if f > 0 else T; C = np.array([(250, 214, 190)] + [((250, 150, 128) if i % 2 else (255, 226, 206)) for r in range(3) for i in range(R_)], float); M.add(V, T, C)
    V, T, C = M.out(); emit('shell', V, T, C, .03)
    F = Field((-.17, -.17, -.02), (.17, .17, .06), .005); [F.add(*limb([(0, 0, .012), (np.sin(q) * .13, np.cos(q) * .13, .006)], [0, .5, 1], [.046, .032, .014], [.030, .024, .012], up=(0, 0, 1)), 1, .03) for q in np.arange(5) * 2 * np.pi / 5]; field_mesh(F, 420, lambda V, N, L: np.array([240, 122, 72.]) * (1 + .20 * np.sin(np.hypot(V[:, 0], V[:, 1]) * 260))[:, None], 'star', ao=.04)
    # 물고기, 바다거북, 고래상어 (물벽 속)
    M = Mesh(); V_, T_, C_ = sphereish((0, 0, 0), (.055, .20, .095), (250, 206, 96), 5, 2, .0); C_ = np.where((np.abs(np.sin(V_[:, 1:2] * 24)) > .82), np.array([70, 130, 190.]), C_); M.add(V_, T_, C_); q = np.array([(0, .17, 0), (0, .31, .11), (0, .27, 0), (0, .31, -.11)]); t = np.array([(0, 1, 2), (0, 2, 3)]); M.add(np.vstack([q, q]), np.vstack([t, t[:, ::-1] + 4]), (250, 190, 80)); q = np.array([(0, -.06, .08), (0, .10, .07), (0, .06, .15)]); M.add(np.vstack([q, q]), np.array([(0, 1, 2), (3, 5, 4)]), (240, 170, 70)); [lathe_eye(M, np.array([s * .046, -.115, .022]), unit([s, -.35, 0]), .017) for s in (1, -1)]; V, T, C = M.out(); emit('fish', V, T, C, .02)
    F = Field((-.62, -.62, -.16), (.62, .62, .24), .015); F.add(*ellipsoid((0, .04, .03), (.30, .36, .135)), 1); F.cut(lambda X, Y, Z: -Z - .045, (-.6, -.6, -.2), (.6, .6, -.02)); F.add(*ellipsoid((0, .03, -.03), (.27, .33, .06)), 2, .02); F.add(*ellipsoid((0, -.44, .02), (.075, .115, .072)), 2, .05)
    for s in (1, -1): F.add(*limb([(s * .20, -.20, -.01), (s * .42, -.24, -.02), (s * .56, -.02, -.04)], [0, .5, 1], [.080, .085, .030], [.026, .022, .012], up=(0, 0, 1)), 2, .03); F.add(*limb([(s * .17, .30, -.01), (s * .28, .46, -.03)], [0, 1], [.060, .040], [.022, .014], up=(0, 0, 1)), 2, .03)
    M = Mesh(); [lathe_eye(M, np.array([s * .064, -.495, .040]), unit([s, -.5, .2]), .017) for s in (1, -1)]
    def tc(V, N, L): x, y = V[:, 0] * 9, V[:, 1] * 9; h = np.minimum(np.abs(np.sin(x + y * .58)), np.minimum(np.abs(np.sin(x - y * .58)), np.abs(np.sin(y * 1.16)))); return np.where((L == 1)[:, None], np.array([96, 124, 84.]) * (1 - .35 * (h < .16))[:, None] + np.array([50, 44, 10.]) * (h > .5)[:, None], np.array([150, 176, 128.]) * (1 + .3 * nz.fbm(*V.T, 16))[:, None])
    field_mesh(F, 1500, tc, 'turtle', None, M.out(), ao=.1)
    F = Field((-1.3, -2.7, -.75), (1.3, 3.1, 1.25), .05); F.add(*limb([(0, -2.3, 0), (0, -.9, .02), (0, .8, .0), (0, 2.3, .06)], [0, .10, .30, .55, .80, 1], [.42, .60, .62, .50, .26, .10], [.24, .44, .50, .44, .26, .13], up=(0, 0, 1)), 1)
    for s in (1, -1): F.add(*limb([(s * .5, -.9, -.18), (s * 1.18, -.35, -.40)], [0, .5, 1], [.27, .20, .07], [.055, .05, .035], up=(0, 0, 1)), 1, .08)
    F.add(*limb([(0, .45, .40), (0, .78, .88)], [0, 1], [.05, .035], [.24, .10], up=(0, -1, 0)), 1, .06); F.add(*limb([(0, 2.25, .06), (0, 2.85, .92)], [0, .5, 1], [.05, .045, .03], [.20, .17, .06], up=(0, -1, 0)), 1, .06); F.add(*limb([(0, 2.25, .04), (0, 2.65, -.48)], [0, 1], [.045, .03], [.16, .05], up=(0, -1, 0)), 1, .06)
    def wc(V, N, L): u, v = V[:, 1] * 6, np.arctan2(V[:, 0], V[:, 2]) * 5; sp = (np.sin(u * 2) * np.sin(v * 1.6) > .62); C = np.where((V[:, 2] < -.12)[:, None], np.array([232, 238, 236.]), np.array([70, 104, 130.])); C[sp & (V[:, 2] > -.08)] = (214, 232, 236); return C
    field_mesh(F, 1800, wc, 'whale', None, None, ao=.8)
ALL = dict(people=people, sheep=sheep, donkey=donkey, rocks=rocks, tent=tent, plants=plants, camp=camp, sealife=sealife)
if __name__ == '__main__':
    part = [a for a in sys.argv[1:] if a in ALL] or list(ALL); fresh(); studio()
    for p in part: ALL[p](); print(f'[{time.time() - T0:5.1f}s]', p, flush=True)
    np.savez_compressed(f'{OUT}/folk_{"_".join(part) if len(part) < 4 else "all"}.npz', **{f'{n}/{k}': v for n, r in RES.items() for k, v in zip('VTC', r)}); print({n: len(r[1]) for n, r in RES.items()})
