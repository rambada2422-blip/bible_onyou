"""들판: 포기와 꽃을 심고 바람을 준다. 첫 3초의 접사 세트와 떨어지는 물방울."""
from common import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import plants as PL, trees as TR, terrain
from nx import group, S, G

HERO = np.array([.35, -7.30]); TAKEN = {}                # 들판 꽃송이가 차지한 자리 (정지 그림의 앞꽃도 이것을 피한다)


def scatter_group():
    if bpy.data.node_groups.get('심기와바람'): return bpy.data.node_groups['심기와바람']
    t, g, i, o = group('심기와바람', 'GeometryNodeTree', [('형상', 'NodeSocketGeometry'), ('모음', 'NodeSocketCollection'), ('바람', 'NodeSocketFloat', 1.0)], [('형상', 'NodeSocketGeometry')])
    def at(n, ty='FLOAT'): a = g.node('GeometryNodeInputNamedAttribute', data_type=ty); a.inputs['Name'].default_value = n; return S(g, a.outputs['Attribute'], ty != 'FLOAT')
    ci = g.node('GeometryNodeCollectionInfo'); g.link(i['모음'], ci.inputs['Collection']); ci.inputs['Separate Children'].default_value = True; ci.inputs['Reset Children'].default_value = True
    p = S(g, g.node('GeometryNodeInputPosition').outputs[0]); T = S(g, g.node('GeometryNodeInputSceneTime').outputs['Seconds'], False)
    # 들판을 훑고 지나가는 바람결 + 잎마다 다른 떨림
    q = g.vm('MULTIPLY', p, (.33, .33, 0)) - g.combine(T * .75, T * .22, 0); gust = g.smooth(g.noise(q, 1.0, 2, .5), .34, .70); fl = g.noise(g.vm('MULTIPLY', p, (3.1, 3.1, 0)) + g.combine(0, 0, T * 1.35), 1.0, 1, .5) - .5; f2 = g.noise(g.vm('MULTIPLY', p, (2.7, 2.7, 0)) + g.combine(9, 4, T * 1.1), 1.0, 1, .5) - .5
    a = (gust * .30 + fl * .22) * i['바람']; b = (gust * -.09 + f2 * .20) * i['바람']
    ip = g.node('GeometryNodeInstanceOnPoints'); g.link(i['형상'], ip.inputs['Points']); g.link(ci.outputs[0], ip.inputs['Instance']); ip.inputs['Pick Instance'].default_value = True; g.link(at('kind'), ip.inputs['Instance Index']); e = g.node('FunctionNodeEulerToRotation'); g.link(g.combine(at('tx'), at('ty'), at('rz')), e.inputs[0]); g.t.links.new(e.outputs[0], ip.inputs['Rotation']); g.link(at('sc'), ip.inputs['Scale'])
    ro = g.node('GeometryNodeRotateInstances'); g.link(ip.outputs[0], ro.inputs['Instances']); e2 = g.node('FunctionNodeEulerToRotation'); g.link(g.combine(b, a, 0), e2.inputs[0]); g.t.links.new(e2.outputs[0], ro.inputs['Rotation']); ro.inputs['Local Space'].default_value = False; g.link(p, ro.inputs['Pivot Point']); g.link(ro.outputs[0], o.inputs[0]); return t


def scatter(name, P, kinds, sc, c, src, wind, rng, tilt=.12, rz=None, heads=None):
    """heads = (꽃 모양들, 이미 차지한 자리): 꽃송이가 다른 꽃을 뚫지 않게 돌려 심고, 그래도 겹치면 뺀다."""
    n = len(P); A = dict(kind=np.asarray(kinds), sc=np.asarray(sc), rz=rng.uniform(0, 6.283, n) if rz is None else rz, tx=rng.normal(0, tilt, n), ty=rng.normal(0, tilt, n)); P = np.asarray(P, float)
    if heads: k = apart(P, A, *heads); P = P[k]; A = {q: v[k] for q, v in A.items()}
    ob = mesh(name, P, np.zeros((0, 4), np.int32), c, attrs=A)
    m = ob.modifiers.new('심기', 'NODES'); m.node_group = scatter_group(); ids = {s.name: s.identifier for s in m.node_group.interface.items_tree if s.item_type == 'SOCKET' and s.in_out == 'INPUT'}; m[ids['모음']] = src; m[ids['바람']] = wind; return ob


def apart(P, A, parts, taken, gap=.016):
    """꽃송이의 점들을 칸에 적어 두고, 새 꽃이 닿으면 줄기를 돌려 피한다. taken: 칸 -> 점 목록 (여러 꽃 종류가 함께 쓴다)."""
    r = np.random.default_rng(len(P)); H = []; keep = np.ones(len(P), bool); cell = lambda q: tuple(np.floor(q / .04).astype(int)); turned = 0
    for p in parts: v = p[0][p[2]['part'] >= 1]; H.append(v[r.permutation(len(v))[:46]])
    near_ = [(a, b, c_) for a in (-1, 0, 1) for b in (-1, 0, 1) for c_ in (-1, 0, 1)]
    for i in range(len(P)):
        for tr in range(16):
            rz = A['rz'][i] if tr == 0 else r.uniform(0, 6.283); cx, sx_, cy, sy, cz, sz = (f(a) for a in (A['tx'][i], A['ty'][i], rz) for f in (math.cos, math.sin)); R = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx_], [0, sx_, cx]]); q = H[int(A['kind'][i])] @ R.T * A['sc'][i] + P[i]
            near = {(a + d[0], b + d[1], c_ + d[2]) for a, b, c_ in {cell(w) for w in q} for d in near_}; old = [w for k in near for w in taken.get(k, ())]
            if not old or np.linalg.norm(q[:, None] - np.array(old)[None], axis=2).min() > gap: A['rz'][i] = rz; turned += tr > 0; [taken.setdefault(cell(w), []).append(w) for w in q]; break
        else: keep[i] = False
    print(f'  꽃 겹침 검사: {len(P)}포기 가운데 돌린 것 {turned}, 뺀 것 {int((~keep).sum())}', flush=True); return keep


def library(name, parts, mats):
    """원본 모음 (장면에는 보이지 않음)."""
    c = bpy.data.collections.new(name); 
    for i, p in enumerate(parts): mesh(f'{name}_{i:02d}', p[0], p[1], c, mats=mats, attrs=p[2], mat_idx=p[3] if len(p) > 3 else None)
    return c


def close_up(ob, x, y, fine, mat):
    """심은 꽃 가운데 (x, y) 에 가장 가까운 한 송이만 같은 모양의 촘촘한 꽃으로 바꾼다. 심는 자리와 방향, 다른 꽃은 그대로다."""
    src = next(q for q in ob.modifiers['심기'].items() if isinstance(q[1], bpy.types.Collection))[1]; at = ob.data.attributes['kind'].data; i = min(range(len(ob.data.vertices)), key=lambda k: math.dist(ob.data.vertices[k].co[:2], (x, y))); p = fine[int(at[i].value)]; n = len(src.objects)
    mesh(f'{src.name}_{n:02d}', p[0], p[1], src, mats=[mat], attrs=p[2]); at[i].value = n


def bead(r, flat=.62, nu=14, nv=9): V, F, _ = PL.ball(r, nu, nv, flat); return V, F


def wet(rng, p, n, r=(.0007, .0020)):
    """풀 포기에 이슬을 맺힌다 (재질 1번)."""
    V, F, A = p; f = F[rng.integers(0, len(F), n)]; q = V[f]; ce = q.mean(1); N = np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1]); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; N[N[:, 2] < 0] *= -1; Vs, Fs = [V], [F]; off = len(V)
    for i in range(n): s = rng.uniform(*r); v, fa = bead(s, .8, 10, 7); Vs.append(v + ce[i] + N[i] * s * .55); Fs.append(fa + off); off += len(v)
    V2 = np.concatenate(Vs); F2 = np.concatenate(Fs); pad = len(V2) - len(V); return V2, F2, {k: np.r_[a, np.zeros(pad)] for k, a in A.items()}, np.r_[np.zeros(len(F)), np.ones(len(F2) - len(F))]


def zof(x, y): return terrain.height(np.asarray(x), np.asarray(y))


ROCKS = [(-5.9, -1.7, .95, .55), (-5.0, -2.3, .42, .6), (-.75, -2.7, .36, .42), (3.6, -1.1, .82, .55), (4.8, -.4, .70, .6), (5.7, .3, .55, .55), (3.5, -4.3, .55, .5), (1.75, -5.35, .46, .5), (2.75, -5.2, .30, .55), (-9.5, .5, 1.3, .6), (8.6, 1.4, 1.1, .6), (-2.2, -5.9, .26, .5), (5.6, -6.8, .60, .5)]          # 바위: x, y, 크기, 납작함


def off_rocks(x, y):
    """바위 자리에 떨어진 꽃을 바위 둘레로 옮긴다."""
    x, y = np.array(x, float), np.array(y, float)
    for cx, cy, s, _ in ROCKS:
        d = np.hypot(x - cx, y - cy); m = d < s * 1.05; k = s * (1.10 + .25 * np.modf(np.abs(x) * 997)[0]) / np.maximum(d, 1e-6); x, y = np.where(m, cx + (x - cx) * k, x), np.where(m, cy + (y - cy) * k, y)
    return x, y


def field(c, M):
    r = np.random.default_rng(21); near = lambda x, y, x0, y0, s: np.exp(-((x - x0)**2 + (y - y0)**2) / (2 * s * s)); wetp = lambda x, y: terrain.puddle_d(x, y) * .98
    fam = lambda x, y: np.exp(-(np.maximum(np.abs(x + 1.5) - 2.9, 0) / .5)**2 - ((y - .05) / .55)**2)
    # 풀: 카메라 가까이는 촘촘하고 가족 발치는 짧게
    lib = library('풀포기', [PL.clump(r, int(r.integers(26, 40)), (.07, .17 + .02 * i), .0040, .055, 5) for i in range(8)], [M['grass']]); n = 118000; x = r.uniform(-22, 22, n); y = r.uniform(-14.8, 22, n); d = np.hypot(x - .3, y + 9.5); keep = r.random(n) < np.clip(1.15 - d / 17, .30, 1) * (wetp(x, y) > 1.12); x, y, d = x[keep], y[keep], d[keep]
    macro = np.hypot(x - HERO[0], y - HERO[1] + .15) < .42; x, y, d = x[~macro], y[~macro], d[~macro]; sc = r.uniform(.75, 1.35, len(x)) * (1 + .35 * sstep(d, 8, 20)) * (1 - .30 * fam(x, y)); sc *= 1 - .35 * np.exp(-(np.maximum(wetp(x, y) - 1.1, 0) / .4)**2)
    sc *= 1 + .75 * np.exp(-(np.maximum(np.abs(x + 1.5) - 2.6, 0) / .4)**2 - ((y + .50) / .24)**2)      # 카메라 쪽 발치만 풀을 키워 발목을 가린다 (36쪽)
    scatter('들풀', np.c_[x, y, zof(x, y)], r.integers(0, 8, len(x)), sc, c, lib, 1.0, r)
    # 꽃: 36쪽처럼 왼쪽 앞은 백합·보라꽃·노란꽃, 오른쪽 앞은 분홍·노란꽃, 전체에 흰 잔꽃
    taken = TAKEN; taken.clear()
    def put(name, parts, mat, n, dens, sc0, wind=.8):
        L_ = library(name + '_원본', parts, [mat]); xx = r.uniform(-14, 14, n * 40); yy = r.uniform(-13.2, 12, n * 40); w = dens(xx, yy) * (wetp(xx, yy) > 1.25) * (np.hypot(xx - HERO[0], yy - HERO[1] + .15) > .40) * (1 - .85 * fam(xx, yy)); i = r.choice(len(xx), n, False, w / w.sum()); fx, fy = off_rocks(xx[i], yy[i]); return scatter(name, np.c_[fx, fy, zof(fx, fy) - .008], r.integers(0, len(parts), n), r.uniform(*sc0, n), c, L_, wind, r, .10, heads=(parts, taken))
    L = lambda x, y, k=1.3: near(x, y, -.85, -5.95, k * .48); R = lambda x, y, k=1.2: near(x, y, 3.05, -5.95, k * .52); clus = lambda x, y, s: sstep(perlin(x / 1.6 + s, y / 1.6, s)[0], .05, .55)
    put('백합', [PL.lily(r, h=r.uniform(.30, .44)) for _ in range(5)], M['lily'], 40, lambda x, y: L(x, y, .95) + .10 * near(x, y, -4.2, -3.1, .6) + .006 * clus(x, y, 3), (1.45, 2.05))
    put('보라꽃', [PL.lupine(r, r.uniform(.28, .46)) for _ in range(6)], M['lupine'], 520, lambda x, y: 1.1 * L(x, y, 1.6) + .35 * R(x, y, 1.7) + .16 * clus(x, y, 7), (.95, 1.55))
    daisies = lambda q, fine=False: [PL.daisy(q, L=q.uniform(.022, .032), n=int(q.integers(10, 14)), h=q.uniform(.16, .30), tilt=q.uniform(.2, .8), fine=fine) for _ in range(7)]; q = np.random.default_rng(); q.bit_generator.state = r.bit_generator.state
    yellow = put('노란꽃', daisies(r), M['daisy'], 760, lambda x, y: .9 * near(x, y, -.45, -5.7, .50) + .5 * near(x, y, -3.0, -4.6, .9) + .5 * R(x, y, 1.3) + .28 * clus(x, y, 12), (1.15, 1.95))
    close_up(yellow, .525, -6.756, daisies(q, True), M['daisy'])                        # 3.3~3.9초에 카메라 바로 앞을 지나는 꽃
    put('분홍꽃', [PL.cosmos(r, L=r.uniform(.022, .030), h=r.uniform(.24, .40)) for _ in range(6)], M['cosmos'], 420, lambda x, y: 1.5 * R(x, y, 1.2) + .07 * clus(x, y, 17), (1.15, 1.75))
    put('흰잔꽃', [PL.umbel(r, r.uniform(.18, .30)) for _ in range(5)], M['umbel'], 620, lambda x, y: .4 * L(x, y, 2.2) + .4 * R(x, y, 2.2) + .40 * clus(x, y, 23), (.8, 1.3))
    # 바위 (36쪽: 왼쪽 가족 옆, 가운데, 오른쪽 언덕 끝과 앞)
    for k, (x, y, s, fl) in enumerate(ROCKS):
        V, F, _ = PL.rock(np.random.default_rng(40 + k), s, fl, 72); o = mesh(f'바위_{k:02d}', V, F, c, mats=[M['rock']]); o.location = (x, y, float(zof([x], [y])[0]) + s * fl * .18); o.rotation_euler = (0, 0, k * 1.3)
    # 웅덩이
    import landmat; from scipy.ndimage import label; px, py = terrain.PUDDLE; zz = terrain.puddle_z() - .030; gx, gy = np.linspace(px - 3, px + 3, 241), np.linspace(py - 1.4, py + 1.4, 141); X, Y = np.meshgrid(gx, gy); wetc = zof(X, Y) < zz + .006; lab, _ = label(wetc); wetc = lab == lab[70, 120]                 # 땅보다 낮은 곳에만 물을 채운다
    F = grid_faces(241, 141); F = F[wetc.ravel()[F].any(1)]; use = np.unique(F); mp = np.full(X.size, -1); mp[use] = np.arange(len(use)); mesh('웅덩이', np.c_[X.ravel(), Y.ravel(), np.full(X.size, zz)][use], mp[F], c, mats=[landmat.water('웅덩이물', .05, (.045, .035, .022), .02, .10, .42)])


def macro(c, M):
    """0~3초: 노란 들국화와 풀잎에 맺힌 물방울. 물방울이 잎을 타고 내려와 끝에서 커지다 떨어지면 잎이 되튄다."""
    r = np.random.default_rng(77); hx, hy = HERO; gz = float(zof([hx], [hy])[0])
    def dew(ob, n, rr, up=.25, sel=None):
        """물체 표면에 물방울을 붙인다."""
        me = ob.data; me.calc_loop_triangles(); co = np.array([v.co[:] for v in me.vertices]); tri = np.array([t.vertices for t in me.loop_triangles]); pt = np.empty(len(co), np.float32); me.attributes['part'].data.foreach_get('value', pt); q = co[tri]; N = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); ar = np.linalg.norm(N, axis=1); N /= np.maximum(ar, 1e-12)[:, None]; w = ar * (pt[tri[:, 0]] == (1 if sel == 'petal' else 0)) if sel else ar
        N[N[:, 2] < 0] *= -1; w = w * (N[:, 2] > up); taken = []; parts_ = []
        for i in r.choice(len(w), n * 6, p=w / w.sum()):
            b = r.dirichlet((1, 1, 1)); p = (q[i] * b[:, None]).sum(0); s = r.uniform(*rr) * (r.random()**.8 * .8 + .35)
            if any(np.linalg.norm(p - t[0]) < (s + t[1]) * 1.02 for t in taken): continue
            taken.append((p, s)); V, F = bead(s, .66, 24, 15); e = Vector(N[i]); Rm = np.array(Vector((0, 0, 1)).rotation_difference(e).to_matrix()); parts_.append((V @ Rm.T + p + N[i] * s * .40, F, {}))
            if len(taken) >= n: break
        V, F, _ = merge(parts_); d = mesh('이슬_' + ob.name, V, F, c, mats=[M['drop']]); d.parent = ob; return d
    fl = PL.daisy(np.random.default_rng(5), L=.026, n=14, h=.185, tilt=.62, hi=True, layers=2); fo = mesh('주인공꽃', fl[0], fl[1], c, mats=[M['daisy']], attrs=fl[2]); top = fl[0][fl[2]['part'] == 1].mean(0); fo.location = (hx - top[0], hy - top[1], gz); sway(fo, .018, 3.7, 1); dew(fo, 80, (.0011, .0033), .10, 'petal')
    macro_light(c, (hx, hy, gz)); f2 = PL.daisy(np.random.default_rng(9), L=.022, n=12, h=.135, tilt=.5, hi=True); g2 = mesh('곁꽃', f2[0], f2[1], c, mats=[M['daisy']], attrs=f2[2]); g2.location = (hx + .075, hy + .13, gz); sway(g2, .02, 4.3, 2); dew(g2, 26, (.0007, .0018), .15, 'petal')
    for k, (dx, dy, h) in enumerate([(-.17, .24, .30), (-.24, .40, .36), (.20, .36, .33), (.02, .52, .38)]): p = PL.lupine(np.random.default_rng(60 + k), h, True); o = mesh(f'곁보라꽃{k}', p[0], p[1], c, mats=[M['lupine']], attrs=p[2]); o.location = (hx + dx, hy + dy, gz); sway(o, .02, 4 + k * .3, k)
    p = PL.lily(np.random.default_rng(70), h=.30, hi=True, face=-1.9); o = mesh('곁백합', p[0], p[1], c, mats=[M['lily']], attrs=p[2]); o.location = (hx + .30, hy + .62, gz); sway(o, .015, 4.6, 5)
    # 둘레 풀잎 (가까워서 하나하나 고운 곡면)
    parts = []
    for i in range(420):
        a = r.uniform(0, 6.283); d = .05 + .37 * math.sqrt(r.random()); x, y = d * math.cos(a), d * math.sin(a) + .13
        if y < .02 and abs(x) < .17: continue
        z = float(zof([hx + x], [hy + y])[0]) - gz; parts.append(PL.tag(PL.blade(r.uniform(.07, .20) * (1 if y > .1 else .6), r.uniform(.0030, .0062), r.uniform(.3, 1.5), r.uniform(0, 6.283), 14, r.normal(0, .5), base=(x, y, z - .004), lean=r.uniform(.02, .35)), part=0, hue=r.random()))
    V, F, A = merge(parts); go = mesh('접사풀', V, F, c, mats=[M['grass']], attrs=A); go.location = (hx, hy, gz); dg = dew(go, 330, (.0006, .0020), .10); [ripple(o) for o in (go, dg)]
    # 주인공 풀잎: 화면을 가로질러 늘어진 잎
    B = PL.blade(.215, .0074, 1.62, math.pi * .97, 44, .25, .42, base=(0, 0, 0), lean=.16, tipw=.10); dt = np.clip((np.repeat(np.linspace(0, 1, 45), 3) - .70) / .30, 0, 1); B[0][:, 2] -= .0135 * dt**2.1; B[0][:, 2] += .0135; base = np.array([hx + .098, hy - .040, gz - .002]); bo = mesh('주인공풀잎', B[0], B[1], c, mats=[M['grass']], attrs={**B[2], 'part': np.zeros(len(B[0])), 'hue': np.full(len(B[0]), .35)}); bo.location = base; mid = B[0][1::3]; ups = np.cross(B[0][2::3] - B[0][0::3], np.gradient(mid, axis=0)); ups /= np.linalg.norm(ups, axis=1)[:, None]; ups[ups[:, 2] < 0] *= -1
    FALL = 47; ang = lambda f: (.012 * math.sin(f / 24 * 1.9) + .040 * sstep(f, 6, FALL) if f <= FALL else .012 * math.sin(f / 24 * 1.9) + .040 * math.exp(-(f - FALL) / 10.0) * math.cos((f - FALL) * .72)); ax = np.array([0, -1.0, 0])
    fixed = []
    for t in (.17, .30, .41, .50, .585, .66, .73): k = t * 44; i = int(k); s = r.uniform(.0016, .0029); V, F = bead(s, .80, 26, 17); fixed.append((V @ np.array(Vector((0, 0, 1)).rotation_difference(Vector(ups[i])).to_matrix()).T + mid[i] + ups[i] * s * .42, F))
    V, F, _ = merge(fixed); fb = mesh('잎위물방울', V, F, c, mats=[M['drop']]); fb.location = base
    V, F = bead(1.0, 1.0, 34, 24); V[:, 2] += np.where(V[:, 2] > 0, V[:, 2]**3 * .55, 0); td = mesh('떨어지는물방울', V, F, c, mats=[M['drop']]); V, F = bead(1.0, .74, 26, 17); sl = mesh('흐르는물방울', V, F, c, mats=[M['drop']])
    tip = mid[-1] * .35 + mid[-2] * .65; from mathutils import Matrix
    for f in range(1, 121):
        R = np.array(Matrix.Rotation(ang(f), 3, Vector(ax))); q = Matrix(R).to_euler()
        for o in (bo, fb): o.rotation_euler = q; o.keyframe_insert('rotation_euler', frame=f)
        grow = .0029 + .0010 * sstep(f, 26, 48); s = grow if f <= 38 else .0029 + .0010 * (sstep(38, 26, 48) + (1 - sstep(38, 26, 48)) * sstep(f, 38, 43))  # 39: 흘러온 물방울을 삼키며 불어난다
        wob = .11 * math.exp(-(f - 39) / 4.0) * math.sin((f - 39) * 1.35) * (1 - sstep(f, 47, 51)) if f > 39 else 0.0  # 삼킨 뒤의 출렁임
        if f <= FALL: st = 1 + .20 * sstep(f, 37, FALL) + wob; loc = base + R @ tip + np.array([0, 0, -s * st * (1.22 + .24 * sstep(f, 35, FALL))])
        else: t = (f - FALL) / 24; R0 = np.array(Matrix.Rotation(ang(FALL), 3, Vector(ax))); loc = base + R0 @ tip + np.array([0, 0, -s * 1.75 - 4.9 * .10 * t * t]); st = 1 + .13 * math.exp(-t * 9) * math.cos(t * 62)          # 떨어지는 모습이 눈에 보이도록 고속 촬영처럼 늦춘다
        td.location = loc; td.scale = (s / math.sqrt(st), s / math.sqrt(st), s * st); td.keyframe_insert('location', frame=f); td.keyframe_insert('scale', frame=f)
        u = .60 + .40 * sstep(min(f, 39), 8, 44)**1.5; k = min(43.0, u * 44); i = int(k); w = k - i; pm = mid[i] * (1 - w) + mid[i + 1] * w; e = ups[i] * (1 - w) + ups[min(44, i + 1)] * w; ss = .00175 * {39: .86, 40: .48, 41: .16}.get(f, float(f < 39)) + 1e-6; sl.location = base + R @ (pm + e * ss * .4); sl.scale = (ss * 1.25, ss, ss); sl.rotation_euler = Vector((0, 0, 1)).rotation_difference(Vector(R @ e)).to_euler(); [sl.keyframe_insert(kp, frame=f) for kp in ('location', 'scale', 'rotation_euler')]
    # 접사 둘레의 젖은 풀 포기
    lib = library('젖은풀', [wet(r, PL.clump(r, 24, (.07, .19), .0044, .045, 9), 26) for _ in range(5)], [M['grass'], M['drop']]); n = 260; a = r.uniform(0, 6.283, n); d = r.uniform(.42, 1.5, n); x = hx + d * np.cos(a); y = hy + .15 + d * np.sin(a); k = ~((np.abs(x - hx) < .28) & (y < hy + .1) & (y > hy - 1.6)); x, y = x[k], y[k]; scatter('젖은풀_심기', np.c_[x, y, zof(x, y)], r.integers(0, 5, len(x)), r.uniform(.8, 1.25, len(x)), c, lib, .7, r)


def macro_light(c, h):
    """접사 전용 조명: 낮은 아침 해의 역광 + 하늘의 부드러운 앞빛. 카메라가 떠오르면 사그라든다."""
    from scene import aim
    for n, loc, size, e, col in (('접사_역광', (.62, .72, .62), .12, 8.0, (1, .74, .42)), ('접사_앞빛', (-.55, -.75, .60), .55, 1.5, (.86, .92, 1.0)), ('접사_풀빛', (-.75, .85, .55), .30, 6.0, (1, .82, .50))):
        l = bpy.data.lights.new(n, 'AREA'); l.shape = 'DISK'; l.size = size; l.color = col; o = bpy.data.objects.new(n, l); c.objects.link(o); aim(o, np.array(h) + loc, np.array(h) + (0, .03, .16)); o.visible_camera = False
        for f, v in ((1, e), (62, e), (100, 0)): l.energy = v; l.keyframe_insert('energy', frame=f)
        for f, v in ((1, False), (101, True)): o.hide_render = v; o.keyframe_insert('hide_render', frame=f)


def ripple(o):
    """접사 풀잎의 하늘거림: 높이의 제곱에 비례해 휜다. 잎과 이슬에 같은 식을 걸어 함께 움직인다."""
    t = bpy.data.node_groups.get('풀결')
    if not t:
        t, g, i, u = group('풀결', 'GeometryNodeTree', [('형상', 'NodeSocketGeometry')], [('형상', 'NodeSocketGeometry')]); p = S(g, g.node('GeometryNodeInputPosition').outputs[0]); T = S(g, g.node('GeometryNodeInputSceneTime').outputs['Seconds'], False); x, y, z = p.xyz
        q = g.combine(x * 5.0, y * 5.0, T * .55); nx_ = g.noise(q, 1.0, 1, .5) - .5; ny_ = g.noise(q + (7, 3, 0), 1.0, 1, .5) - .5; h = g.max(z, 0.0); k = h * h * 2.6; sp = g.node('GeometryNodeSetPosition'); g.link(i['형상'], sp.inputs['Geometry']); g.link(g.combine(nx_ * k, ny_ * k * .7, 0), sp.inputs['Offset']); g.link(sp.outputs[0], u.inputs[0])
    o.modifiers.new('풀결', 'NODES').node_group = t


def sway(o, a, per, seed):
    """줄기 밑동을 축으로 한 느린 흔들림."""
    for f in range(1, 170, 4): t = f / 24; o.rotation_euler = (a * math.sin(6.283 * t / per + seed), a * .8 * math.sin(6.283 * t / (per * .77) + seed * 2.1), 0); o.keyframe_insert('rotation_euler', frame=f)


def valley(c):
    """골짜기 나무와 숲."""
    r = np.random.default_rng(31); m1 = TR.tree_mat('참나무잎', (.035, .095, .014), (.170, .270, .045), .5); m2 = TR.tree_mat('감람나무잎', (.080, .125, .050), (.260, .310, .140), .5); m3 = TR.tree_mat('덤불잎', (.050, .115, .018), (.220, .300, .055), .5)
    lib = bpy.data.collections.new('나무_원본'); 
    for i in range(6): p = TR.tree(r, r.uniform(6, 8.5), 3600, .40, r.uniform(-.2, .2)); mesh(f'나무_{i}', p[0], p[1], lib, mats=[m1 if i < 4 else m2], attrs=p[2])
    for i in range(3): p = TR.bush(r); mesh(f'덤불_{i}', p[0], p[1], lib, mats=[m3], attrs=p[2])
    n = 84000; az = r.uniform(rad(-46), rad(46), n); d = np.exp(r.uniform(math.log(95), math.log(2300), n)); x = np.sin(az) * d; y = np.cos(az) * d - 10; z, p = terrain.height(x, y, True); rx = np.abs(x - terrain.river_x(y)); rw = terrain.river_w(y)
    cl = sstep(perlin(x / 85, y / 85, 5)[0] + .5 * perlin(x / 28, y / 28, 6)[0], .12, .55); riv = np.exp(-((rx - rw * .86) / (12 + d * .02))**2) * sstep(rx, rw * .68, rw * .76)
    dens = (.42 * cl + .55 * riv + .30 * p['m1'] * cl) * (p['bank'] > .98) * (1 - np.clip(p['pad'] * 3, 0, 1)) * (z > terrain.WATER_Z + .6) * (1 - p['cliff']); view = np.exp(-((np.degrees(np.arctan2(x, y + 10)) - 25) / 5)**2) * (d > 520) * (d < 905); dens *= 1 - .92 * view
    k = r.random(n) < dens * .66; k[k] = terrain.normal_z(x[k], y[k], 2.5) > .82; P = np.c_[x, y, z - .15][k]; dd = d[k]; kind = np.where(r.random(len(P)) < .74, r.integers(0, 6, len(P)), r.integers(6, 9, len(P))); sc = r.uniform(.65, 1.35, len(P)) * np.where(kind >= 6, r.uniform(1.0, 2.4, len(P)), 1) * (1.30 + .10 * sstep(dd, 500, 2000)); scatter('골짜기나무', P, kind, sc, c, lib, .06, r, .05); return len(P)
