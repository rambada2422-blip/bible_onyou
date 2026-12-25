"""가족 조립: 인체 + 옷(천 시뮬레이션을 구운 캐시) + 머리카락 + 연기.
시뮬레이션: python family.py sim noah [시작 끝]   (인물마다 따로 돌릴 수 있다)"""
import sys, os, struct, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Vector, Matrix
from scipy.spatial import cKDTree
import humans, garments as GM, acting

SIM = os.path.join(CACHE, 'sim'); OUT = os.path.join(ASSETS, 'cloth_sim'); [os.makedirs(d, exist_ok=True) for d in (SIM, OUT)]      # 원시 결과 / 다듬은 결과(납품)
PRE, A0, STEP = -64, 1, 2           # 옷 입히기 시작, 저장 시작, 저장 간격(프레임)
settle = lambda f: float(sstep(f, PRE + 14, PRE + 44))


def all_joints(): return {k: humans.joints(humans.body(sp)) for k, sp in humans.PEOPLE.items()}


def write_pc2(path, frames, start, step):
    a = np.asarray(frames, np.float32); 
    with open(path, 'wb') as f: f.write(struct.pack('<12siiffi', b'POINTCACHE2\0', 1, a.shape[1], start, step, a.shape[0])); f.write(a.tobytes())


def wind_curve(f):
    """바람 세기: 잔잔 -> 빛이 들 때 한 번 크게 분다."""
    t = f / FPS; g = .5 + .5 * math.sin(t * 1.35 + .4) * math.sin(t * .53 + 1.1); return (130 + 420 * g + 420 * math.exp(-((f - 196) / 34)**2) + 260 * math.exp(-((f - 104) / 20)**2)) * float(sstep(f, -22, 10))


def cloth_parts(key, V, J, body, arm, c, mats):
    sp = humans.PEOPLE[key]; Vt, F, info = GM.tunic(V, J, sp); parts = []
    tu = mesh(sp['ko'] + '_튜닉', Vt, F, c, mats=[mats['cloth_' + key]], uv=info['pat']); parts.append(('tunic', tu, info))
    if 'scarf' in sp: P, Fs, i = GM.headscarf(V, J, sp); parts.append(('scarf', mesh(sp['ko'] + '_머릿수건', P, Fs, c, mats=[mats['scarf_' + key]], uv=i['pat']), i))
    if 'mantle' in sp: P, Fs, i = GM.mantle(V, J, sp); parts.append(('mantle', mesh(sp['ko'] + '_겉옷', P, Fs, c, mats=[mats['mantle']], uv=i['pat']), i))
    return parts, info


HUSBAND = {'ham_w': ('ham', 154), 'japheth_w': ('japheth', 9999)}          # 손을 잡기 전 남편의 팔이 소매에 닿는 아내: 남편의 몸도 충돌에 넣는다 (뒤의 수: 두 팔이 가까워져 소매가 끼기 전에 빼는 프레임)


def husband(key, J, c, frames):
    """아내의 좌표로 옮긴 남편의 몸 (연기 자세)."""
    h = HUSBAND[key][0]; body, arm, _, _ = humans.make_body(h, c, []); acting.bake(arm, h, J, frames, lambda f: 1.0); arm.matrix_world = acting.placement(key).inverted() @ acting.placement(h); return body, arm


def simulate(key, f0=PRE, f1=F1, out=None):
    t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; c = coll('시뮬'); sc.frame_start, sc.frame_end = f0, f1; sc.render.fps = FPS
    J = all_joints(); body, arm, V, Jk = humans.make_body(key, c, []); from collections import defaultdict
    acting.bake(arm, key, J, range(f0, f1 + 4, 3), settle); mats = defaultdict(lambda: None); parts, info = cloth_parts(key, V, Jk, body, arm, c, mats)
    male = humans.PEOPLE[key]['g']; GM.collider(body, .006, 14 if male else 5)
    if key in HUSBAND:                                          # 옷을 입힌 뒤 남편이 옆에서 다가와 소매를 자연스럽게 민다
        hb, ha = husband(key, J, c, range(f0, f1 + 4, 3)); GM.collider(hb, .006, 5); p0 = ha.location.copy()
        for f in [*range(f0, 3), *range(140, 200)]: ha.location = p0 + Vector((1.1 * (1 - float(sstep(f, PRE + 40, -4)) + float(sstep(f, HUSBAND[key][1], HUSBAND[key][1] + 24))), 0, 0)); ha.keyframe_insert('location', frame=f)
    for n, ob, i in parts:
        co = np.array([v.co[:] for v in ob.data.vertices]); GM.skin_weights(ob, co, body, n == 'mantle')
        if n == 'tunic':
            ob.shape_key_add(name='Basis'); k = ob.shape_key_add(name='허리띠'); k.data.foreach_set('co', i['belt'].astype(np.float32).ravel())
            for f, v in ((f0, 0), (f0 + 13, 1)): k.value = v; k.keyframe_insert('value', frame=f)
        m = ob.modifiers.new('뼈대', 'ARMATURE'); m.object = arm
        if n == 'tunic':
            pin = i['waist'].astype(float); px = i['pat'][:, 0]
            for sd, w in humans.PEOPLE[key].get('sleeve_pin', {}).items(): pin = np.maximum(pin, w * (~i['trunk']) * ((px > 0) == (sd == 'L')))          # 팔과 몸 사이에 낀 소매가 튕겨 나가지 않게 약한 힘으로 팔을 따라가게 한다
            md = GM.cloth(ob, pin, quality=8, dist=.005)
        elif n == 'scarf': md = GM.cloth(ob, i['pin'], quality=8, mass=.16, bend=.08, tension=10, dist=.012); md.settings.effector_weights.wind = .75
        else: md = GM.cloth(ob, i['pin'], quality=7, mass=.80, bend=.30, tension=20, dist=.016); md.settings.effector_weights.wind = .30
        md.point_cache.frame_start, md.point_cache.frame_end = f0, f1
        if n == 'tunic' and len(parts) > 1: GM.collider(ob, .004, 30 if key == 'noah' else 8)
    # 세계 기준 바람을 인물 좌표로 바꾼다 (왼쪽에서 오른쪽·골짜기 쪽으로)
    R = acting.placement(key).to_3x3().inverted(); d = R @ Vector((1.0, -.12 if key == 'noah' else .30, .06)).normalized(); e = bpy.data.objects.new('바람', None); c.objects.link(e); e.location = -d * 3; e.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    bpy.context.view_layer.objects.active = e; e.select_set(True); bpy.ops.object.forcefield_toggle() if e.field is None or e.field.type == 'NONE' else None
    e.field.type = 'WIND'; e.field.flow = .15; e.field.noise = 1.6; e.field.seed = sum(map(ord, key)) % 100
    for f in range(f0, f1 + 1, 4): e.field.strength = wind_curve(f); e.field.keyframe_insert('strength', frame=f)
    rec = {n: [] for n, _, _ in parts}; print(key, '준비', round(time.time() - t, 1), [(n, len(o.data.vertices)) for n, o, _ in parts], flush=True)
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        if f % 40 == 0: print(key, f, round(time.time() - t, 1), flush=True)
        if f >= A0 and (f - A0) % STEP == 0 or f == f1 and f1 < A0:
            dg = bpy.context.evaluated_depsgraph_get()
            for n, o, _ in parts:
                me = o.evaluated_get(dg).data; a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a); rec[n].append(a.reshape(-1, 3))
    for n, r in rec.items(): write_pc2(os.path.join(SIM, f'{out or key}_{n}.pc2'), r, A0, STEP); print(key, n, np.shape(r), '최대속도', float(np.abs(np.diff(np.array(r), axis=0)).max()) if len(r) > 1 else '')
    print(key, '끝', round(time.time() - t, 1), flush=True)


def read_pc2(path):
    b = open(path, 'rb').read(); _, _, n, st, sr, fr = struct.unpack('<12siiffi', b[:32]); return np.frombuffer(b[32:], np.float32).reshape(fr, n, 3), int(st), int(sr)


def push_out(A, W, bodies, gap):
    """옷 점이 몸(또는 안쪽 옷)보다 gap 만큼 바깥에 있도록 밀어낸다. 1차는 둘레와 앞뒤 시간까지 부드럽게, 2차는 남은 곳만."""
    from scipy.ndimage import gaussian_filter1d
    def need(A, g):
        D = np.zeros_like(A)
        for t, T in enumerate(bodies):
            for i, p in enumerate(A[t]):
                q, n, _, _ = T.find_nearest(p, .045)
                if q is not None:
                    d = (Vector(p) - q).dot(n)
                    if -.030 < d < g: D[t, i] = np.array(n) * (g - d)
        return D
    D = need(A, gap); m = np.linalg.norm(D, axis=2, keepdims=True)
    S_, wt = D.copy(), (m > 0).astype(float)
    for _ in range(5): S_ = np.stack([.5 * x + .5 * (W @ x) for x in S_]); wt = np.stack([.5 * x + .5 * (W @ x) for x in wt])
    S_ = gaussian_filter1d(S_ * 1.25, 1.6, axis=0, mode='nearest'); A = A + S_; E = need(A, gap * .5); L = np.linalg.norm(E, axis=2, keepdims=True); E = np.where(L > .014, 0, E)          # 14mm 넘게 밀라는 곳은 접힌 겨드랑이에서 안팎을 잘못 본 것이라 건드리지 않는다
    for _ in range(2): E = np.stack([np.where(np.abs(x) > 0, x, .6 * (W @ x)) for x in E])
    E = gaussian_filter1d(E, .8, axis=0, mode='nearest'); return A + E, float(m.max()), float(np.linalg.norm(E, axis=2).max())


ARMS = []                                                        # 저장된 프레임마다 팔꿈치와 손목의 자리
BONES = []                                                       # 저장된 프레임마다 허리띠가 붙은 등뼈의 움직임


def under_belt(A, i, bones):
    """허리띠 자리의 몸판을 띠 안쪽으로 눌러 띠가 언제나 천 위에 보이게 한다 (소매는 띠에서 멀어 건드리지 않는다)."""
    A = np.array(A); out = A.copy(); pt = i['pat'][:, 1]; near = (np.abs(pt - i['zw']) < .16) & i['trunk']
    for t, M in enumerate(bones):
        R, T = M[:3, :3], M[:3, 3]; q = (A[t] - T) @ R; d = q[:, :2] - i['ct'][:2]; r = np.hypot(*d.T); lim = i['rad_at'](np.arctan2(d[:, 1], d[:, 0])) + .013; dz = np.abs(q[:, 2] - i['zw']); cap = lim + 1.1 * np.maximum(dz - .036, 0); m = near & (dz < .11) & (r > cap) & (r < lim + .085)
        k = np.where(m, cap / np.maximum(r, 1e-6), 1.0); q[:, :2] = i['ct'][:2] + d * k[:, None]; out[t] = q @ R.T + T
    return out


def posed_bodies(key, body, arm, J, n, st, sr):
    """저장된 프레임마다 자세를 취한 몸의 BVH."""
    from mathutils.bvhtree import BVHTree
    BONES.clear(); ARMS.clear(); acting.bake(arm, key, J, range(-2, F1 + 5, 3), lambda f: 1.0); out = []; obs = [body] + ([husband(key, J, body.users_collection[0], range(-2, F1 + 5, 3))[0]] if key in HUSBAND else [])
    for t in range(n):
        bpy.context.scene.frame_set(st + t * sr); dg = bpy.context.evaluated_depsgraph_get(); P, F = [], []
        for o in obs[:1 if key in HUSBAND and st + t * sr > HUSBAND[key][1] + 4 else 2]:
            e = o.evaluated_get(dg); a = np.empty(len(e.data.vertices) * 3, np.float32); e.data.vertices.foreach_get('co', a); a = a.reshape(-1, 3); M = np.array(o.matrix_world); F += [tuple(v + len(P) for v in p.vertices) for p in o.data.polygons]; P += (a @ M[:3, :3].T + M[:3, 3]).tolist()
        out.append(BVHTree.FromPolygons(P, F)); BONES.append(np.array(arm.pose.bones['spine04'].matrix @ arm.data.bones['spine04'].matrix_local.inverted())); ARMS.append({s: [np.array(arm.pose.bones[f'{b}.{s}'].head) for b in ('lowerarm01', 'wrist')] for s in 'LR'})
    return out


CUFF = {'noah_w': .85}                                            # 소맷부리가 납작하게 접혀 뾰족해 보이는 인물: 둥글게 펴는 세기


def round_cuffs(A, ob, rim, amt, reach=.17):
    """소맷부리를 팔을 두른 둥근 고리에 가깝게 편다. 고리의 이동량을 소매 위쪽으로 갈수록 옅게 나눠 준다."""
    from scipy.ndimage import gaussian_filter1d
    R0 = np.array([v.co[:] for v in ob.data.vertices]); seen, loops = set(), []
    for s in rim:
        if s in seen: continue
        L = [s]; seen.add(s)
        while True:
            nx = [k for k in rim[L[-1]] if k not in seen]
            if not nx: break
            L.append(nx[0]); seen.add(nx[0])
        loops.append(L)
    out = A.copy(); mid = np.abs(R0[:, 0]).max() * .5
    for L in loops:
        if np.abs(R0[L, 0]).min() < mid: continue
        Dk = np.zeros((len(A), len(L), 3)); d = np.linalg.norm(R0[:, None] - R0[L][None], axis=2); near = np.where((d.min(1) < reach) & (R0[:, 0] * R0[L[0], 0] > 0))[0]; w = np.exp(-(d[near] / .035)**2 + (d[near].min(1, keepdims=True) / .035)**2); w /= w.sum(1, keepdims=True); fall = 1 - sstep(d[near].min(1), .0, reach)
        for t, p in enumerate(A):
            q = p[L]; C = q.mean(0); _, _, vt = np.linalg.svd(q - C, full_matrices=False); z = (q - C) @ vt[0] + 1j * ((q - C) @ vt[1]); st = np.abs(np.roll(z, -1) - z); per = st.sum(); ph = np.r_[0, np.cumsum(st)[:-1]] / per * 2 * np.pi; r = per / (2 * np.pi) * .70          # 시뮬레이션한 소매 폭이 넓어 30% 좁힌다
            T = max((np.exp(1j * s_ * ph) for s_ in (1, -1)), key=lambda e: abs((z * e.conj()).sum())); T = T * np.exp(1j * np.angle((z * T.conj()).sum())) * r; T -= T.mean(); E, H = ARMS[t]['L' if R0[L[0], 0] > 0 else 'R']; ax = (H - E) / np.linalg.norm(H - E); C = C + .55 * (E + ax * ((C - E) @ ax) - C)
            nn = np.cross(vt[0], vt[1]); nn = nn * (1 if nn @ ax > 0 else -1) * .4 + ax * .6; nn /= np.linalg.norm(nn); b0 = vt[0] - nn * (vt[0] @ nn); b0 /= np.linalg.norm(b0); b1 = vt[1] - nn * (vt[1] @ nn) - b0 * (vt[1] @ b0); b1 /= np.linalg.norm(b1); Dk[t] = (C + np.outer(T.real, b0) + np.outer(T.imag, b1) - q) * amt
        Dk = gaussian_filter1d(Dk, 2.0, axis=0, mode='nearest'); out[:, near] += np.einsum('nk,tkc->tnc', w, Dk) * fall[None, :, None]; print('  소맷부리 폄: 평균 %.0fmm 최대 %.0fmm, 둘레 %.0fcm' % (np.linalg.norm(Dk, axis=2).mean() * 1e3, np.linalg.norm(Dk, axis=2).max() * 1e3, per * 100))
    return out


def polish(key):
    """시뮬 결과 다듬기: 격자 크기의 빨래판 주름과 떨림만 지우고 큰 주름은 남긴다 (Taubin 평활 + 시간 평활)."""
    from scipy.sparse import coo_matrix, diags; from scipy.ndimage import gaussian_filter1d, maximum_filter1d
    bpy.ops.wm.read_factory_settings(use_empty=True); from collections import defaultdict
    c = coll('t'); bpy.context.scene.render.fps = FPS; JJ = all_joints(); body, arm, V, J = humans.make_body(key, c, []); parts, _ = cloth_parts(key, V, J, None, None, c, defaultdict(lambda: None)); bodies = inner = None; from mathutils.bvhtree import BVHTree
    for n, ob, i in parts:
        f = os.path.join(SIM, f'{key}_{n}.pc2')
        if not os.path.exists(f): print('없음', f); continue
        a, st, sr = read_pc2(f); me = ob.data; assert a.shape[1] == len(me.vertices), (key, n, a.shape, len(me.vertices))
        e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); N = a.shape[1]; W = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (N, N)).tocsr(); W = diags(1 / np.maximum(np.asarray(W.sum(1)).ravel(), 1)) @ W
        keep = np.zeros(N) if 'waist' not in i else i['waist'].astype(float); keep = (1 - .8 * keep)[:, None]; out = []
        a = a.astype(float); base = gaussian_filter1d(a, .85, axis=0, mode='nearest'); slow = gaussian_filter1d(a, 4.0, axis=0, mode='nearest')
        ac = np.zeros(a.shape[:2]); ac[1:-1] = np.linalg.norm(np.diff(base, 2, axis=0), axis=2) * 1e3; w = maximum_filter1d(np.clip((ac - 14) / 16, 0, 1), 9, axis=0)     # 급가속(mm)하는 곳만 더 느리게
        for _ in range(12): w = np.maximum(w, .92 * (W @ w.T).T)
        w = gaussian_filter1d((W @ (W @ w.T)).T, 3.0, axis=0, mode='nearest')[..., None]
        rim = defaultdict(set); cnt = defaultdict(int); [cnt.__setitem__(k, cnt[k] + 1) for p in me.polygons for k in p.edge_keys]; [(rim[k[0]].add(k[1]), rim[k[1]].add(k[0])) for k, v in cnt.items() if v == 1]
        ri = np.array([k for k, v in rim.items() if len(v) == 2]); rn = np.array([sorted(rim[k]) for k in ri])
        for p in base * (1 - w) + slow * w:
            if n != 'tunic':                                                      # 수건·겉옷 모서리의 뾰족한 끝을 둥글린다
                for _ in range(10): p[ri] += .45 * (p[rn].mean(1) - p[ri])
            for _ in range(4): p = p + .55 * keep * (W @ p - p); p = p - .572 * keep * (W @ p - p)
            out.append(p)
        if bodies is None: bodies = posed_bodies(key, body, arm, JJ, len(a), st, sr)
        if n == 'tunic' and key in CUFF: out = round_cuffs(np.array(out), ob, dict(rim), CUFF[key])
        out, d0, d1 = push_out(np.array(out), W, bodies, .003)
        if n == 'tunic': out = under_belt(out, i, BONES)
        if n == 'tunic': inner = [BVHTree.FromPolygons(x.tolist(), [tuple(p.vertices) for p in me.polygons]) for x in out] if len(parts) > 1 else None
        elif n == 'mantle': out, e0, e1 = push_out(out, W, inner, .005); print('  겉옷-튜닉 밀어냄 %.1f -> %.1fmm' % (e0 * 1e3, e1 * 1e3))
        print('  몸 밖으로 밀어냄 %.1f -> %.1fmm' % (d0 * 1e3, d1 * 1e3))
        if n == 'tunic': tu, tuW, tuf = out, W, os.path.join(OUT, f'{key}_{n}.pc2')
        if n == 'mantle':                                                          # 겉옷을 뚫고 나온 튜닉 점을 겉옷 안으로 당긴다
            mf = [tuple(p.vertices) for p in me.polygons]; cor = np.array([v.co[:] for v in me.vertices]); rim = np.zeros(N, bool); cnt = defaultdict(int); [cnt.__setitem__(k, cnt[k] + 1) for p in me.polygons for k in p.edge_keys]; [rim.__setitem__(list(k), True) for k, q in cnt.items() if q == 1]
            for _ in range(3):
                D = np.zeros_like(tu)
                for t in range(len(tu)):
                    T = BVHTree.FromPolygons(out[t].tolist(), mf)
                    for i2, p in enumerate(tu[t]):
                        q, nn, fi, _ = T.find_nearest(p, .05)
                        if q is None or all(rim[v] for v in mf[fi]): continue
                        b = bodies[t].find_nearest(q, .30)[0]
                        if b is None: continue
                        if (q - b).dot(nn) < 0: nn = -nn
                        h = (Vector(p) - q).dot(nn)
                        if h > -.006: D[t, i2] = np.array(nn) * (-.007 - h)
                m0 = np.linalg.norm(D, axis=2).max(); D = np.stack([np.where(np.abs(x) > 0, x, .7 * (tuW @ x)) for x in D]); tu = tu + gaussian_filter1d(D, 3.0, axis=0, mode='nearest'); print('  튜닉 당김 최대 %.1fmm' % (m0 * 1e3), flush=True)
            write_pc2(tuf, tu, st, sr)
        write_pc2(os.path.join(OUT, f'{key}_{n}.pc2'), out, st, sr); q = np.array(out); print(key, n, '다듬음', a.shape, '이동 평균 %.1fmm 최대 %.1fmm' % (np.linalg.norm(q - a, axis=2).mean() * 1e3, np.linalg.norm(q - a, axis=2).max() * 1e3), flush=True)


# ------------------ 재질 ------------------
WEAVE = {'shem': (.72, 1.25), 'shem_w': (1.15, .70), 'ham': (.62, 1.05), 'ham_w': (.95, 1.15), 'noah': (.80, 1.35), 'noah_w': (1.05, .85), 'japheth': (.70, 1.40), 'japheth_w': (1.25, .65)}      # 인물마다 다른 올의 촘촘함과 굵기 차이


def materials():
    from atmos import material, principled, bump, finish; from nx import S
    M = {}
    def fabric(name, col, sheen=.25, weave=1.0, stripe=None, trans=.18, slub=1.0):
        m, g = material(name); uv = g.n('ShaderNodeUVMap', props=dict(uv_map='UVMap'), vec=True); u, v, _ = uv.xyz; P = uv
        n = g.noise(uv, 5.0, 4, .6); n2 = g.noise(uv * (1, .12, 1), 55, 3, .6); n3 = g.noise(uv * (.12, 1, 1), 55, 3, .6)
        c = g.mixc(g.smooth(n, .30, .70), [x * .87 for x in col], [min(1, x * 1.12) for x in col]); at = lambda k: S(g, g.node('ShaderNodeAttribute', attribute_name=k).outputs['Fac'], False)
        th = g.noise(uv * (1, .025, 1), 230 * weave, 2, .5) + g.noise(uv * (.025, 1, 1), 230 * weave, 2, .5) - 1.0; c = g.vm('SCALE', c, scale=.80 + (n2 + n3) * .16 + th * .48 * slub)      # 굵기가 고르지 않은 날실과 씨실
        fd = at('fold'); pl = g.noise(uv * (1, .085, 1) + g.noise(uv, 3.0, 1, .5) * .06, 15, 2, .45); pl = g.abs(pl - .5) * 3.2 * fd; c = g.vm('SCALE', c, scale=1.0 - g.smooth(pl, .40, .0) * fd * .30)       # 허리띠에 모인 세로 주름
        ed = at('edge'); hm = g.smooth(ed, .026, .021); st = g.smooth(g.abs(ed - .0235), .0045, .0010) * g.smooth(g.m('SINE', (u + v) * 560), -.3, .3); c = g.vm('SCALE', c, scale=1.0 - hm * .13 - st * .30)            # 접어 박은 단과 바늘땀
        if stripe: c = g.mixc(g.smooth(g.m('SINE', v * stripe[0]), .90, .98) * .38, c, stripe[1])
        fu, fv = g.m('SINE', u * 5200 * weave), g.m('SINE', v * 5200 * weave); h = fu * .3 + fv * .3 + (n2 + n3) * 1.6 + g.noise(uv, 160, 2, .6) * .8
        cr = g.abs(g.noise(uv * (1.7, 1, 1) + g.noise(uv, 6, 2, .5) * .35, 13, 3, .55) - .5) * 2.0; cr2 = g.abs(g.noise(uv * (1, 1.6, 1), 31, 3, .6) - .5) * 2.0       # 입어서 생긴 잔주름
        b = bump(g, h + th * 3.0 * slub, .45, .0016, bump(g, hm * .8 - st * .6, .5, .003, bump(g, cr * .7 + cr2 * .35, .50, .010, bump(g, pl, .75, .016)))); c = g.vm('SCALE', c, scale=.90 + g.smooth(cr, .0, .30) * .11)
        nd = g.node('ShaderNodeBsdfPrincipled'); g.link(c, nd.inputs['Base Color']); nd.inputs['Roughness'].default_value = .93; nd.inputs['Specular IOR Level'].default_value = .10; nd.inputs['Sheen Weight'].default_value = sheen * .45; nd.inputs['Sheen Roughness'].default_value = .55; g.link(c * 1.3, nd.inputs['Sheen Tint']); g.link(b, nd.inputs['Normal'])
        tr = g.n('ShaderNodeBsdfTranslucent', {0: g.vm('SCALE', c, scale=1.15)}); finish(g, g.n('ShaderNodeMixShader', {0: trans, 1: nd.outputs[0], 2: tr})); return m
    for k, sp in humans.PEOPLE.items():
        M['cloth_' + k] = fabric(sp['ko'] + '_옷감', sp['cloth'], weave=WEAVE[k][0], slub=WEAVE[k][1])
        if 'scarf' in sp: M['scarf_' + k] = fabric(sp['ko'] + '_수건감', sp['scarf'], .35, 1.4, trans=.32)
        m, g = material(sp['ko'] + '_피부'); P = g.n('ShaderNodeTexCoord', out='Object', vec=True); n = g.noise(P, 16, 4, .6); n2 = g.noise(P, 240, 3, .6)
        s = sp['skin']; c = g.mixc(g.smooth(n, .35, .65), [x * y for x, y in zip(s, (.90, .86, .84))], [x * y for x, y in zip(s, (1.10, 1.02, .98))]); c = g.mixc(S(g, g.node('ShaderNodeAttribute', attribute_name='scalp').outputs['Fac'], False) * .88, c, (.44, .41, .36) if k == 'noah' else (.022, .015, .011))      # 머리숱 사이로 비치는 두피
        b = bump(g, n2 + (g.noise(P * (1, 1, 5), 60, 3, .6) * 2.0 if sp['age'] > .6 else 0), .35 if sp['age'] > .6 else .15, .0012)
        nd = g.node('ShaderNodeBsdfPrincipled'); g.link(c, nd.inputs['Base Color']); nd.inputs['Roughness'].default_value = .52; nd.inputs['Specular IOR Level'].default_value = .4; nd.inputs['Subsurface Weight'].default_value = .22; nd.inputs['Subsurface Radius'].default_value = (.012, .005, .003); nd.inputs['Subsurface Scale'].default_value = 1.0; g.link(b, nd.inputs['Normal'])
        finish(g, S(g, nd.outputs[0], False)); M['skin_' + k] = m
    M['mantle'] = fabric('노아_겉옷감', humans.PEOPLE['noah']['mantle'], .3, .7, (38.0, (.075, .115, .20)), .06)
    m, g = material('눈'); d = S(g, g.node('ShaderNodeAttribute', attribute_name='iris').outputs['Fac'], False)
    c = g.mixc(g.smooth(d, .0050, .0058), (.055, .022, .010), (.62, .58, .54)); c = g.mixc(g.smooth(d, .0020, .0026), (.002, .002, .002), c); finish(g, principled(g, c, .08, .7)); M['eye'] = m
    m, g = material('속눈썹'); finish(g, principled(g, (.012, .009, .007), .6, .3)); M['lash'] = m
    m, g = material('가죽띠'); at = lambda k: S(g, g.node('ShaderNodeAttribute', attribute_name=k).outputs['Fac'], False); u, v = at('u'), at('v'); n = g.noise(g.combine(u * 40, v * 1.2, 0), 1.0, 5, .65)
    ed = g.smooth(g.abs(g.abs(v) - .74), .09, .0); st = ed * g.smooth(g.m('SINE', u * 6.283 * 150), -.2, .4); c = g.mixc(g.smooth(n, .3, .7), (.075, .030, .013), (.215, .100, .045)); c = g.mixc(st * .55, c, (.42, .27, .14)); finish(g, principled(g, c, .5, .4, bump(g, n * .8 - ed * .9 + st * .8, .7, .0025))); M['belt'] = m
    return M


def cloth_marks(ob, n, info):
    """옷감 재질이 읽는 값: edge = 단까지의 거리(m), fold = 허리띠 아래 주름의 세기."""
    me = ob.data; V = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); E = np.zeros(len(me.edges) * 2, np.int64); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); key_ = E.min(1) * len(V) + E.max(1); lv = np.zeros(len(me.loops), np.int64); me.loops.foreach_get('edge_index', lv); cnt = np.bincount(lv, minlength=len(E)); rim = np.unique(E[cnt == 1])
    d = cKDTree(V[rim]).query(V)[0]; z = info['pat'][:, 1]; fold = sstep(info['zw'] - z, .0, .05) * info['trunk'] if n == 'tunic' else np.full(len(V), .35 if n == 'scarf' else 0.0)
    for k, v in (('edge', d), ('fold', fold)): a = me.attributes.new(k, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(v, np.float32))


def assemble(c, hair_dens=1.0, keys=None):
    """렌더용 가족을 만든다 (구운 캐시 사용). use_limit_surface 를 끄는 까닭: 켜면 옷 한 벌에 0.6~0.9GB 를 쓰고 겉보기는 같다."""
    import hair; M = materials(); H = hair.MATS(); J = all_joints(); objs = {}
    for key in keys or humans.PEOPLE:
        sp = humans.PEOPLE[key]; ck = coll(sp['ko'], c); body, arm, V, Jk = humans.make_body(key, ck, [M['skin_' + key], M['eye'], M['lash']]); arm.matrix_world = acting.placement(key)
        acting.bake(arm, key, J, range(-2, F1 + 5, 3), lambda f: 1.0); su = body.modifiers.new('매끈', 'SUBSURF'); su.levels = 0; su.render_levels = 1; su.use_limit_surface = False
        # 옷에 가려지는 몸통은 렌더에서 빼서 천을 뚫고 나오지 않게 한다
        parts, info = cloth_parts(key, V, Jk, body, arm, ck, M)
        for n, ob, i in parts:
            cloth_marks(ob, n, i)
            ob.parent = arm; f = os.path.join(OUT, f'{key}_{n}.pc2'); m = ob.modifiers.new('천캐시', 'MESH_CACHE'); m.cache_format = 'PC2'; m.filepath = f; m.time_mode = 'FRAME'; m.play_mode = 'SCENE'; m.frame_scale = 1 / STEP; m.frame_start = A0 / STEP;      # Blender 는 PC2 의 저장 간격을 무시한다: 칸 = 프레임*배율 - 시작
            m.forward_axis = 'POS_Y'; m.up_axis = 'POS_Z'; m.interpolation = 'LINEAR'
            if n != 'tunic': so = ob.modifiers.new('두께', 'SOLIDIFY'); so.thickness = .0035 if n == 'mantle' else .0018; so.offset = 0
            su = ob.modifiers.new('매끈', 'SUBSURF'); su.levels = 0; su.render_levels = 1; su.use_limit_surface = False
        b = GM.belt(info, sp['ko'] + '_허리띠', ck, M['belt'], arm); b.parent = arm; hide_under(body, V, Jk, info, sp)
        inner = bpy.data.objects.new(sp['ko'] + '_속몸', body.data); ck.objects.link(inner); inner.parent = arm; q = inner.modifiers.new('뼈대', 'ARMATURE'); q.object = arm; q = inner.modifiers.new('몸통만', 'MASK'); q.vertex_group = '몸통'; q = inner.modifiers.new('안으로', 'DISPLACE'); q.strength = -.016; q.mid_level = 0; inner.visible_camera = False
        hd = hair.Head(V, Jk, body); sa = body.data.attributes.new('scalp', 'FLOAT', 'POINT'); sc_ = np.zeros(len(body.data.vertices)); co = hd.co; sc_[co[:, 2] > hd.hd[2] + .03] = hd.scalp(co[co[:, 2] > hd.hd[2] + .03], .016 if key == 'noah' else 0); sa.data.foreach_set('value', sc_.astype(np.float32)); hs = hair.head_hair(key, hd, ck, H, hair_dens); mb = Matrix(arm.data.bones['head'].matrix_local)
        for o in hs:
            if '땋은' in o.name or o.name.startswith('노아_머리'): hang(o, arm, ck, *((.048, 1.0) if '땋은' in o.name else (.022, .50))); continue
            o.parent = arm; o.parent_type = 'BONE'; o.parent_bone = 'head'; o.matrix_parent_inverse = (mb @ Matrix.Translation((0, arm.data.bones['head'].length, 0))).inverted(); hair_wind(o)
        gesture(key, [o for o in ck.objects if o.type in {'MESH', 'CURVES'}], J); objs[key] = arm
    return objs


# 몸짓: 몸, 옷, 머리카락, 허리띠를 모두 같은 변형장으로 옮긴다. 함께 움직이므로 새로 뚫리지 않는다. 옷에만 거는 옷자락 물결은 '다리닿음'이 다리 밖으로 밀어낸다.
#          부부 위상, 배우자 쪽으로 기대기(m), 시작 프레임, 어깨 돌리기(도), 키 보정
GESTURE = {'shem': (0.0, .032, 226, -6, 0), 'shem_w': (0.0, -.040, 232, -5, 0), 'ham': (.55, .030, 212, -7, 0), 'ham_w': (.55, -.040, 220, -8, 0),
           'noah': (1.1, .018, 206, -7, .078), 'noah_w': (1.1, -.048, 214, -4, 0), 'japheth': (1.65, .030, 238, -7, -.022), 'japheth_w': (1.65, -.045, 244, -6, 0)}


def gesture_group():
    if bpy.data.node_groups.get('몸짓'): return bpy.data.node_groups['몸짓']
    from nx import group, S
    t, g, i, o = group('몸짓', 'GeometryNodeTree', [('형상', 'NodeSocketGeometry'), ('중심', 'NodeSocketVector'), ('손', 'NodeSocketVector')] + [(k, 'NodeSocketFloat', 0.0) for k in ('위상', '기대기', '시작', '돌리기', '키', '자락', '수건')], [('형상', 'NodeSocketGeometry')])
    ob = g.node('GeometryNodeSelfObject'); oi = g.node('GeometryNodeObjectInfo'); g.t.links.new(ob.outputs[0], oi.inputs['Object']); inv = g.node('FunctionNodeInvertMatrix'); g.t.links.new(oi.outputs['Transform'], inv.inputs[0])
    tp = g.node('FunctionNodeTransformPoint'); g.t.links.new(g.node('GeometryNodeInputPosition').outputs[0], tp.inputs['Vector']); g.t.links.new(oi.outputs['Transform'], tp.inputs['Transform']); W = S(g, tp.outputs[0], True); T = S(g, g.node('GeometryNodeInputSceneTime').outputs['Seconds'], False)
    q = W - i['중심']; x, y, z = q.xyz; ph = i['위상']; sn = lambda per, k: g.m('SINE', T * (6.283 / per) + ph + k)
    s1 = sn(6.4, -2.2) * .72 + sn(3.7, .9) * .28; s2 = sn(5.2, .4); u = g.smooth(T * 24.0, i['시작'], i['시작'] + 46.0)
    # 체중 이동: 골반은 실리는 다리 쪽으로, 어깨는 조금 되돌아온다. 맞잡은 손 높이에서는 부부의 값이 같다
    dx = s1 * .034 * (g.smooth(z, .04, .92) - g.smooth(z, 1.0, 1.5) * .42) + i['기대기'] * u * (1.0 + s2 * .12) * g.smooth(z, .88, 1.60); dy = s2 * .010 * g.smooth(z, .30, 1.45)
    th = (i['돌리기'] * u + s2 * 1.6) * (math.pi / 180) * g.smooth(z, .98, 1.38); co, si = g.m('COSINE', th), g.m('SINE', th); rx_, ry_ = x * co - y * si - x, x * si + y * co - y
    # 키: 맞잡은 손 둘레만 남기고 고르게 키운다
    gd = 1.0 - g.exp(g.m('POWER', g.length(W - i['손']) * (1 / .25), 2.0) * -1.0); D = g.combine(dx + rx_, dy + ry_, 0) + g.vm('SCALE', q, scale=i['키'] * gd)
    # 옷자락과 머릿수건 끝에 바람 물결이 지나간다
    gu = g.smooth(g.noise(g.combine(T * .62 - W.xyz[0] * .22, 0, 3.0), 1.0, 1, .5), .36, .66, .25, 1.0); n = g.noise(g.vm('MULTIPLY', W, (2.6, 2.6, 1.3)) - g.combine(T * 1.9, 0, T * .5), 1.0, 2, .5, out=1) - (.5, .5, .5)
    hem = g.smooth(z, .92, .30) * i['자락'] + g.smooth(z, 1.36, 1.02) * i['수건']; wv = g.vm('MULTIPLY', n, (.17, .10, .03)) + (.020, -.006, 0)
    # 물결의 안쪽 성분은 크게 줄인다: 옷자락은 바람에 부풀 뿐 다리 속으로 들어가지 않는다
    rd = g.norm(g.combine(x, y, 0)); wv = wv - g.vm('SCALE', rd, scale=g.min(g.dot(wv, rd), 0.0) * (i['자락'] * .85)); D = D + g.vm('SCALE', wv, scale=hem * gu)
    bk = g.node('FunctionNodeTransformPoint'); g.link(W + D, bk.inputs['Vector']); g.t.links.new(inv.outputs[0], bk.inputs['Transform']); sp = g.node('GeometryNodeSetPosition'); g.link(i['형상'], sp.inputs[0]); g.link(S(g, bk.outputs[0], True), sp.inputs['Position']); g.link(sp.outputs[0], o.inputs[0]); return t


def touch_group():
    """옷자락이 다리에 닿으면 살갗 밖으로 밀려난다 (무릎 아래에서만). 밀어내는 양은 이웃 점과 고르게 나누어 한 점만 튀지 않게 한다."""
    if bpy.data.node_groups.get('다리닿음'): return bpy.data.node_groups['다리닿음']
    from nx import group, S
    t, g, i, o = group('다리닿음', 'GeometryNodeTree', [('형상', 'NodeSocketGeometry'), ('몸', 'NodeSocketObject')], [('형상', 'NodeSocketGeometry')])
    gi = next(n for n in t.nodes if n.bl_idname == 'NodeGroupInput'); oi = g.node('GeometryNodeObjectInfo', transform_space='RELATIVE'); t.links.new(gi.outputs['몸'], oi.inputs['Object']); p = S(g, g.node('GeometryNodeInputPosition').outputs[0], True); q = []
    for f in ('GeometryNodeInputPosition', 'GeometryNodeInputNormal'):
        sn = g.node('GeometryNodeSampleNearestSurface', data_type='FLOAT_VECTOR'); t.links.new(oi.outputs['Geometry'], sn.inputs['Mesh']); t.links.new(g.node(f).outputs[0], sn.inputs['Value']); q.append(S(g, sn.outputs['Value'], True))
    d = p - q[0]; n = g.norm(q[1]); push = g.max(.010 - g.dot(d, n), 0.0) * g.smooth(g.length(d), .060, .025) * g.smooth(p.xyz[2], .52, .42)
    sp = g.node('GeometryNodeSetPosition'); g.link(i['형상'], sp.inputs[0]); bl = g.node('GeometryNodeBlurAttribute', data_type='FLOAT_VECTOR'); g.link(g.vm('SCALE', n, scale=push), [k for k in bl.inputs if k.name == 'Value' and k.enabled][0]); bl.inputs['Iterations'].default_value = 5; g.link(S(g, [k for k in bl.outputs if k.enabled][0], True) * 1.3, sp.inputs['Offset']); g.link(sp.outputs[0], o.inputs[0]); return t


def gesture(key, objs, J):
    """인물 key 의 모든 물체에 몸짓을 건다."""
    sp = humans.PEOPLE[key]; ng = gesture_group(); ids = {s.name: s.identifier for s in ng.interface.items_tree if s.item_type == 'SOCKET' and s.in_out == 'INPUT'}; ph, lean, t0, tw, k = GESTURE[key]; hub = next((a for a, (b, _) in acting.PAIRS.items() if key in (a, b))); hp = acting.hold_point(hub, acting.PAIRS[hub][0], J)
    for o in objs:
        m = o.modifiers.new('몸짓', 'NODES'); m.node_group = ng; m[ids['중심']] = (sp['x'], sp['y'], acting.ground(sp['x'], sp['y'])); m[ids['손']] = hp[:]
        for n, v in (('위상', ph), ('기대기', lean), ('시작', float(t0)), ('돌리기', float(tw)), ('키', k), ('자락', 1.0 if o.name.endswith(('_tunic', '_mantle', '튜닉', '겉옷')) else 0.0), ('수건', 1.0 if o.name.endswith(('_scarf', '수건')) else 0.0)): m[ids[n]] = v
        if m[ids['자락']] and key in ('shem', 'ham', 'japheth'): w = o.modifiers.new('다리닿음', 'NODES'); w.node_group = touch_group(); w[[s.identifier for s in w.node_group.interface.items_tree if s.item_type == 'SOCKET' and s.name == '몸'][0]] = next(b for b in objs if b.name.endswith('_몸'))


def hide_under(body, V, J, info, sp):
    """튜닉 안쪽의 몸(어깨 아래 ~ 종아리, 긴 옷은 발목 위)을 지우는 마스크."""
    co = np.array([v.co[:] for v in body.data.vertices]); S, W = np.array(J['upperarm01.L'][0]), np.array(J['wrist.L'][0]); a = (W - S); L = np.linalg.norm(a); t = ((np.abs(co[:, 0:1]) * [1, 0, 0] + co * [0, 1, 1] - S) @ (a / L)) / L
    arm_ = (np.abs(co[:, 0]) > S[0]) & (t > 0); cut = np.where(arm_, t < sp['sleeve'] * (.70 if sp['g'] else .45), (co[:, 2] < info['zn'] - .055) & (co[:, 2] > (.30 if sp['g'] and 'mantle' not in sp else .15)))
    tv = body.vertex_groups.new(name='몸통'); tv.add([int(i) for i in np.where((co[:, 2] < info['zn'] - .02) & (co[:, 2] > .55) & (np.abs(co[:, 0]) < S[0] + .02))[0]], 1, 'REPLACE'); vg = body.vertex_groups.new(name='가려진몸'); vg.add([int(i) for i in np.where(cut)[0]], 1, 'REPLACE'); m = body.modifiers.new('가려진몸', 'MASK'); m.vertex_group = '가려진몸'; m.invert_vertex_group = True


def hang(o, arm, c, away=.048, follow=1.0):
    """땋은 머리: 위쪽은 머리뼈를, 아래쪽은 등뼈를 (follow 만큼) 따라가 고개를 들어도 등에 자연스럽게 늘어진다."""
    from nx import group, S
    E = []
    for b in ('head', 'spine01'):
        e = bpy.data.objects.new(o.name + '_' + b, None); c.objects.link(e); B = arm.data.bones[b]; e.parent = arm; e.parent_type = 'BONE'; e.parent_bone = b; e.matrix_parent_inverse = (Matrix(B.matrix_local) @ Matrix.Translation((0, B.length, 0))).inverted(); e.empty_display_size = .02; E.append(e)
    t, g, i, out = group('땋은머리늘어짐', 'GeometryNodeTree', [('형상', 'NodeSocketGeometry'), ('머리', 'NodeSocketObject'), ('등', 'NodeSocketObject')], [('형상', 'NodeSocketGeometry')])
    p = g.node('GeometryNodeInputPosition').outputs[0]; at = g.node('GeometryNodeInputNamedAttribute', data_type='FLOAT'); at.inputs['Name'].default_value = 't'; w = g.smooth(S(g, at.outputs['Attribute'], False), .04, .46); q = []
    gi = next(n for n in t.nodes if n.bl_idname == 'NodeGroupInput')
    for n in ('머리', '등'):
        oi = g.node('GeometryNodeObjectInfo', transform_space='RELATIVE'); t.links.new(gi.outputs[n], oi.inputs['Object']); tp = g.node('FunctionNodeTransformPoint'); t.links.new(p, tp.inputs['Vector']); t.links.new(oi.outputs['Transform'], tp.inputs['Transform']); q.append(S(g, tp.outputs[0], True))
    sp = g.node('GeometryNodeSetPosition'); g.link(i['형상'], sp.inputs[0]); off = g.smooth(S(g, at.outputs['Attribute'], False), .30, .70) * away; g.link(q[0] + g.vm('SCALE', q[1] - q[0], scale=w * follow) + g.combine(0, off, 0), sp.inputs['Position']); g.link(sp.outputs[0], out.inputs[0])
    o.parent = arm; m = o.modifiers.new('늘어짐', 'NODES'); m.node_group = t; ids = {s_.name: s_.identifier for s_ in t.interface.items_tree if s_.item_type == 'SOCKET' and s_.in_out == 'INPUT'}; m[ids['머리']] = E[0]; m[ids['등']] = E[1]; hair_wind(o)


def hair_wind_group():
    if bpy.data.node_groups.get('머리카락바람'): return bpy.data.node_groups['머리카락바람']
    from nx import group, S
    t, g, i, o = group('머리카락바람', 'GeometryNodeTree', [('형상', 'NodeSocketGeometry'), ('세기', 'NodeSocketFloat', 1.0)], [('형상', 'NodeSocketGeometry')])
    p = S(g, g.node('GeometryNodeInputPosition').outputs[0]); tm = S(g, g.node('GeometryNodeInputSceneTime').outputs['Seconds'], False); at = g.node('GeometryNodeInputNamedAttribute', data_type='FLOAT'); at.inputs['Name'].default_value = 't'; k = S(g, at.outputs['Attribute'], False)
    ob = g.node('GeometryNodeSelfObject'); oi = g.node('GeometryNodeObjectInfo'); g.t.links.new(ob.outputs[0], oi.inputs['Object']); inv = g.node('FunctionNodeInvertMatrix'); g.t.links.new(oi.outputs['Transform'], inv.inputs[0])
    n = g.noise(p * 7.0 + g.combine(tm * -1.1, 0, tm * .2), 1.0, 2, .5, out=1) - (.5, .5, .5); gust = g.noise(g.combine(tm * .55, 0, 0), 1.0, 1, .5); w = g.vm('SCALE', (1.0, .28, .10), scale=g.smooth(gust, .36, .66, .10, 1.0) * .032)
    dw = w + n * .030; tr = g.node('FunctionNodeTransformDirection'); g.link(dw, tr.inputs['Direction']); g.t.links.new(inv.outputs[0], tr.inputs['Transform']); amp = (k ** 1.7) * i['세기']
    sp = g.node('GeometryNodeSetPosition'); g.link(i['형상'], sp.inputs[0]); g.link(S(g, tr.outputs[0], True) * amp, sp.inputs['Offset']); g.link(sp.outputs[0], o.inputs[0]); return t


def hair_wind(o):
    nm = o.name; k = 1.0 if nm.startswith('노아_머리') else .30 if '수염' in nm and '노아' in nm else .10 if '땋은' in nm else .16 if 'shem_머리' in nm or 'ham_머리' in nm or 'japheth_머리' in nm else 0
    if not k: return
    m = o.modifiers.new('바람', 'NODES'); m.node_group = hair_wind_group(); id_ = [s.identifier for s in m.node_group.interface.items_tree if s.item_type == 'SOCKET' and s.name == '세기'][0]; m[id_] = k


if __name__ == '__main__' and len(sys.argv) > 2 and sys.argv[1] == 'sim':
    a = [int(q) for q in sys.argv[3:5]]; simulate(sys.argv[2], *(a or (PRE, F1)))
if __name__ == '__main__' and sys.argv[1:2] == ['polish']:
    for k in sys.argv[2:]: polish(k)
