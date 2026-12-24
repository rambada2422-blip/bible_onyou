"""옷: 옷본(2차원) -> 앞뒤 판을 꿰맨 튜닉 -> 허리띠로 조이고 천 시뮬레이션. 머릿수건·겉옷도 천 시뮬레이션."""
from common import *
from scipy.spatial import Delaunay, cKDTree
from matplotlib.path import Path as MPath


def resample(P, h):
    """꺾은선을 h 간격으로 다시 찍는다 (끝점 포함)."""
    P = np.asarray(P, float); seg = np.linalg.norm(np.diff(P, axis=0), axis=1); s = np.r_[0, np.cumsum(seg)]
    n = max(2, int(round(s[-1] / h)) + 1); t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, P[:, k]) for k in range(P.shape[1])], 1)


def smooth_line(P, it=2):
    for _ in range(it):
        P = np.asarray(P, float); Q = .75 * P[:-1] + .25 * P[1:]; R = .25 * P[:-1] + .75 * P[1:]
        P = np.r_[P[:1], np.stack([Q, R], 1).reshape(-1, P.shape[1]), P[-1:]]
    return P


def fill(poly, h, seed=0):
    """다각형 안을 육각 격자로 채운다."""
    lo, hi = poly.min(0), poly.max(0); ys = np.arange(lo[1], hi[1], h * .866); pts = []
    for i, y in enumerate(ys): xs = np.arange(lo[0] + (i % 2) * h / 2, hi[0], h); pts.append(np.c_[xs, np.full(len(xs), y)])
    pts = np.concatenate(pts); pts = pts[MPath(poly).contains_points(pts)]
    d, _ = cKDTree(resample(np.r_[poly, poly[:1]], h * .4)).query(pts); return pts[d > h * .55]


LAYERS = .115 * (1 - np.cos(np.arange(1, 9) * np.pi / 18))      # 솔기에서 둥글게 부푸는 면을 고르게 나누는 거리


def crossing(P):
    """옷본 테두리가 스스로 엇갈리면 멈춘다 (엇갈리면 겨드랑이에서 천이 꼬인다)."""
    A, B = P, np.roll(P, -1, 0); n = len(P); cr = lambda o, a, b: (a[..., 0] - o[..., 0]) * (b[..., 1] - o[..., 1]) - (a[..., 1] - o[..., 1]) * (b[..., 0] - o[..., 0])
    a, b, c, d = A[:, None], B[:, None], A[None], B[None]; X = (cr(a, b, c) * cr(a, b, d) < -1e-14) & (cr(c, d, a) * cr(c, d, b) < -1e-14)
    if X.any(): i, j = np.argwhere(X)[0]; raise ValueError(f'옷본이 엇갈림: {P[i].round(3)} / {P[j].round(3)}')


def seam_fill(poly, lines, h):
    """솔기(lines)와 나란한 층 + 안쪽 육각 격자. 솔기 옆 격자가 어긋나 생기는 물결을 막는다."""
    path = MPath(poly); fine = np.concatenate([resample(l, .003) for l in lines]); tr = cKDTree(fine); edge = cKDTree(resample(np.r_[poly, poly[:1]], h * .3)); keep = []
    es = resample(np.r_[poly, poly[:1]], h * .3); es = cKDTree(es[tr.query(es)[0] > h * .5])            # 솔기가 아닌 테두리(목·소매 끝·밑단)
    nrm = []
    for l in lines:
        t = np.gradient(l, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; n = np.stack([-t[:, 1], t[:, 0]], 1); nrm.append(n if path.contains_points(l + n * .004).mean() >= .5 else -n)
    for d in LAYERS:
        lay = []
        for a in (0, 12, -12, 24, -24, 36, -36, 48, -48, 60, -60, 75, -75, 90, -90):                # 0도: 솔기와 나란히, 나머지: 오목한 모서리를 부채꼴로 채운다
            c_, s_ = math.cos(rad(a)), math.sin(rad(a))
            for l, n in zip(lines, nrm):
                q = l + np.stack([n[:, 0] * c_ - n[:, 1] * s_, n[:, 0] * s_ + n[:, 1] * c_], 1) * d; q = q[path.contains_points(q)]
                if not len(q): continue
                q = q[tr.query(q)[0] > d * .965]; q = q[es.query(q)[0] > h * .45] if len(q) else q; g = h * (.55 if a == 0 else .80)
                for p in q:
                    if (not lay or np.min(np.hypot(*(np.array(lay) - p).T)) > g) and (not keep or np.min(np.hypot(*(np.array(keep) - p).T)) > max(.0014, d * .14)): lay.append(p)
        keep += lay
    K = np.array(keep); H = fill(poly, h); H = H[tr.query(H)[0] > LAYERS[-1] + h * .62]; return np.r_[K, H]


def triangulate(P, poly):
    T = Delaunay(P).simplices; c = P[T].mean(1); T = T[MPath(poly).contains_points(c)]
    a, b, d = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; ar = (b[:, 0] - a[:, 0]) * (d[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (d[:, 0] - a[:, 0])
    T = T[np.abs(ar) > 1e-7]; ar = ar[np.abs(ar) > 1e-7]; T[ar < 0] = T[ar < 0][:, ::-1]; return T


def torso_profile(B, zs, xmax=.15):
    """높이별 몸통의 앞뒤(y) 와 옆(x) 범위."""
    t = B[np.abs(B[:, 0]) < xmax]; f = []
    for z in zs:
        q = t[np.abs(t[:, 2] - z) < .03]; f.append((q[:, 1].min(), q[:, 1].max(), np.abs(q[:, 0]).max()) if len(q) else (np.nan,) * 3)
    f = np.array(f)
    for k in range(3): m = np.isnan(f[:, k]); f[m, k] = np.interp(zs[m], zs[~m], f[~m, k])
    return f


def tunic(V, J, sp, h=.022):
    """반환: 정점, 면, 정보(허리 핀, 목 핀, 옷본 좌표)."""
    B = V[:13380]; H = sp['h'] / 1.75; S, E, Wr = (np.array(J[k][0]) for k in ('upperarm01.L', 'lowerarm01.L', 'wrist.L'))
    s2, w2 = S[[0, 2]], Wr[[0, 2]]; a = (w2 - s2); L = np.linalg.norm(a); a /= L; n = np.array([-a[1], a[0]])
    zn = J['neck01'][0][2]; zw = J['spine04'][0][2] + (.055 if sp['g'] else .085) * H; hem = .055 * H if sp['g'] == 0 or 'mantle' in sp else .13 * H
    male = sp['g']; c = s2 + a * L * sp['sleeve']; ru, rl = .062 * H, (.118 if sp['g'] else .135) * H
    if 'mantle' in sp: rl = .155
    nk = .078 * H
    top = [(nk, zn + .050 * H), tuple(s2 + n * (ru + .010) - a * .035), tuple(s2 + n * (ru + .004) + a * .05), tuple(c + n * ru * .96)]
    hw = torso_profile(B, np.array([zw - .12 * H]))[0, 2]; chest = s2[0] + .045
    ap = s2 + a * .16 - n * (rl * .92); side = [tuple(c - n * rl), tuple(ap), (ap[0] + .004, ap[1] - .050), (max(hw, chest - .03) + .070, min(zw, ap[1] - .10)), (.30 * H + .02, zw - .30 * H), ((.43 if male else .47) * H, hem)]
    top = resample(top, h); side = resample(smooth_line(side), h); m = np.array([-1, 1])
    neck = lambda dz: resample(smooth_line([top[0], (nk * .72, top[0][1] - dz * .75), (0, top[0][1] - dz)]), h)[1:-1]
    cuff = resample([top[-1], side[0]], h)[1:-1]; hemr = resample([side[-1], (0, hem - .012)], h)[1:]
    half = lambda dz: np.r_[neck(dz)[::-1], top, cuff, side, hemr]
    def outline(dz): r = np.r_[[(0, top[0][1] - dz)], half(dz)]; return np.r_[r, (r[1:-1] * m)[::-1]]
    P_f, P_b = outline(.085 * H), outline(.018 * H)
    crossing(P_f); seam = np.r_[top, side]; seam = np.r_[seam, seam * m]
    st = cKDTree(np.r_[resample(top, .006), resample(top, .006) * m, resample(side, .006), resample(side, .006) * m])
    zs = np.linspace(hem - .02, zn + .08, 80); pr = torso_profile(B, zs); pr[:, 0] = np.minimum(pr[:, 0], pr[:, 0]); 
    zb = J['upperleg01.L'][0][2]
    def lift(P, back):
        x, z = np.abs(P[:, 0]), P[:, 1]; d, _ = st.query(P); u = np.clip(d / .115, 0, 1); rnd = np.sqrt(1 - (1 - u)**2)
        t = ((np.c_[x, z] - s2) @ a) / L; arm_y = np.interp(t, [0, np.linalg.norm((E - S)[[0, 2]]) / L, 1], [S[1], E[1], Wr[1]])
        zz = np.maximum(z, zb); yf, yb = np.interp(zz, zs, pr[:, 0]) - .026, np.interp(zz, zs, pr[:, 1]) + .026
        fl = np.clip((zw - z) / (zw - hem), 0, 1); yf = yf - .055 * fl; yb = yb + .055 * fl; mid = (yf + yb) / 2 * .5 + .01
        w = sstep(t, .04, .30) * (((np.c_[x, z] - s2) @ n) > -.20) * (z > zw + .1)
        body_y = mid + (np.where(back, yb, yf) - mid) * rnd; arm = arm_y + (1 if back else -1) * .088 * H * rnd
        return body_y * (1 - w) + arm * w
    Vs, Fs, pat = [], [], []; off = 0; seams = {}
    for back, O in ((False, P_f), (True, P_b)):
        P = np.r_[O, seam_fill(O, [top, side, top * m, side * m], h)]; T = triangulate(P, O); y = lift(P, back)
        idx = np.zeros(len(P), int); 
        ds, js = cKDTree(seam).query(P)
        for i in range(len(P)):
            k = js[i] if ds[i] < 1e-6 else None
            if k is not None and k in seams: idx[i] = seams[k]
            else:
                idx[i] = off; off += 1; Vs.append((P[i, 0], y[i], P[i, 1])); pat.append((P[i, 0], P[i, 1]))
                if k is not None: seams[k] = idx[i]
        T = idx[T]; Fs.append(T[:, ::-1] if back else T)
    Vt = np.array(Vs); F = np.concatenate(Fs); z = Vt[:, 2]
    # 허리: 몸 둘레에 맞춰 조인 자리
    bw = B[np.abs(B[:, 2] - zw) < .035]; bw = bw[np.abs(bw[:, 0]) < .23]; ct = (bw.min(0) + bw.max(0)) / 2; th = np.arctan2(bw[:, 1] - ct[1], bw[:, 0] - ct[0]); rr = np.hypot(bw[:, 0] - ct[0], bw[:, 1] - ct[1])
    bins = np.linspace(-np.pi, np.pi, 33); R = np.array([rr[(th >= bins[i]) & (th < bins[i + 1])].max(initial=0) for i in range(32)]); R[R == 0] = np.median(R[R > 0]); R = np.convolve(np.r_[R[-2:], R, R[:2]], [.15, .2, .3, .2, .15], 'valid')
    rad_at = lambda t: np.interp(t, (bins[:-1] + bins[1:]) / 2, R, period=2 * np.pi)
    bs = side[int(np.argmin(np.hypot(*(side - ap).T))) + 2:]; bs = bs[np.argsort(bs[:, 1])]           # 겨드랑이 아래의 몸판 옆선
    waist = (np.abs(z - zw) < h * .95) & (np.abs(Vt[:, 0]) <= np.interp(z, bs[:, 1], bs[:, 0]) + .006);   # 허리띠는 몸판만 조인다 (늘어진 소매는 제외)
    tw = np.arctan2(Vt[:, 1] - ct[1], Vt[:, 0] - ct[0]); Vb = Vt.copy()
    r = rad_at(tw) + .012; Vb[waist, 0] = ct[0] + np.cos(tw[waist]) * r[waist]; Vb[waist, 1] = ct[1] + np.sin(tw[waist]) * r[waist]; Vb[waist, 2] = zw + (z[waist] - zw) * .55
    trunk = np.abs(Vt[:, 0]) <= np.interp(z, bs[:, 1], bs[:, 0]) + .006; return Vt, F, dict(waist=waist, trunk=trunk, belt=Vb, zw=zw, ct=ct, rad_at=rad_at, pat=np.array(pat), H=H, zn=zn)


def belt(info, name, c, mat, arm):
    """납작한 가죽 허리띠: 몸 둘레를 따라가는 띠."""
    nu, H = 160, .027; th = np.linspace(-np.pi, np.pi, nu, endpoint=False); r = info['rad_at'](th) + .019
    prof = [(-.002, -1), (.004, -.92), (.007, -.5), (.0078, 0), (.007, .5), (.004, .92), (-.002, 1)]
    V = np.concatenate([np.stack([info['ct'][0] + np.cos(th) * (r + o), info['ct'][1] + np.sin(th) * (r + o), np.full(nu, info['zw'] + z * H) + .004 * np.sin(th * 2 + 1)], 1) for o, z in prof])
    ob = mesh(name, V, grid_faces(nu, len(prof), True), c, mats=[mat], attrs=dict(u=np.tile(th / 6.283, len(prof)), v=np.repeat([p[1] for p in prof], nu)))
    vg = ob.vertex_groups.new(name='spine04'); vg.add(list(range(len(V))), 1, 'REPLACE'); m = ob.modifiers.new('뼈대', 'ARMATURE'); m.object = arm; return ob


def headscarf(V, J, sp, h=.021):
    """머리를 덮고 어깨 뒤로 늘어지는 수건. 얼굴 둘레만 살짝 고정한다."""
    B = V[:13380]; hd = np.array(J['head'][0]); hb = B[B[:, 2] > hd[2] + .035]; top = hb[:, 2].max(); cy = (hb[:, 1].min() + hb[:, 1].max()) / 2; c = np.array([0, cy, top - .115])
    rx = np.abs(hb[:, 0]).max() + .022; ry = (hb[:, 1].max() - hb[:, 1].min()) / 2 + .024; rz = top - c[2] + .020
    # u: 앞이마에서 뒤로 넘어가는 길이, v: 좌우. 머리 위에서는 타원체에 붙고 아래에서는 원통처럼 내려온다
    Lb, Ls = .95 * sp['h'] / 1.7, .50 * sp['h'] / 1.7; nu, nv = int(Lb / h), int(2 * Ls / h) | 1; U = np.linspace(0, Lb, nu); Vv = np.linspace(-Ls, Ls, nv); P = []
    for v in Vv:
        for u in U:
            a = rad(-52) + u / .125                      # 이마(-) -> 정수리 -> 뒤통수(+)
            a_max = rad(88); drop = max(0, (a - a_max) * .125); a = min(a, a_max); b = v / .125; bm = rad(84); dv = max(0, abs(b) - bm) * .125; b = max(-bm, min(bm, b))
            x = math.sin(b) * rx * (1 + .12 * dv / .3); q = math.cos(b); y = math.sin(a) * ry * (.45 + .55 * q); z = math.cos(a) * rz * q
            fl = 1 + (drop + dv) * .55
            P.append((c[0] + x * fl, c[1] + y * fl + .02 * drop, c[2] + z - drop - dv * (1 - .0 * abs(a))))
    P = np.array(P); F = grid_faces(nu, nv); u = np.tile(U, nv); v = np.repeat(Vv, nu)
    # 모서리를 둥글게 재단한다 (뾰족하게 늘어지지 않도록)
    def corner(uu, vv): a = np.abs(vv); R2 = .20; q2 = (uu < R2) & (a > Ls - R2) & (np.hypot(uu - R2, a - Ls + R2) > R2); return q2 | ((uu > .22) & (((np.maximum(uu, .22) - .22) / (Lb - .22))**2.3 + (a / Ls)**2.3 > 1))      # 뒤쪽은 타원으로: 어깨 옆 모서리가 길게 처지지 않는다
    F = np.asarray(F); F = F[~corner(u, v)[F].any(1)]; use = np.unique(F); mp = np.full(len(P), -1); mp[use] = np.arange(len(use)); P, F, u, v = P[use], mp[F], u[use], v[use]
    pin = np.where(np.abs(v) < .20, np.clip(1 - u / .05, 0, 1), 0) * .9; pin = np.maximum(pin, sstep(-np.abs(v), -.17, -.11) * sstep(-u, -.36, -.28))
    return P, F, dict(pin=pin, pat=np.c_[u, v])


def mantle(V, J, sp, h=.021):
    """노아의 푸른 겉옷: 주름 잡은 긴 천을 목 뒤에서 왼쪽 어깨에 걸쳐 앞은 가슴, 뒤는 종아리까지 늘어뜨린다 (오른쪽 어깨와 허리띠는 드러난다)."""
    B = V[:13380]; S = np.array(J['upperarm01.L'][0]); zn = J['neck01'][0][2]; tr = cKDTree(B[:, [0, 2]]); tp = cKDTree(B[:, :2])
    def side_y(x, z, s): q = tr.query_ball_point([x, z], .045); return (B[q, 1].max() if s > 0 else B[q, 1].min()) if q else np.nan
    def top_z(x, y): q = tp.query_ball_point([x, y], .030); q = [i for i in q if B[i, 2] < zn + .06]; return B[q, 2].max()
    K = np.array([(-.085, side_y(-.085, zn - .01, 1) + .030, zn + .010), (-.030, side_y(-.030, zn + .03, 1) + .032, zn + .046), (.035, side_y(.035, zn + .03, 1) + .030, zn + .056), (.090, S[1] + .030, top_z(.09, S[1] + .02) + .034), (.140, S[1] + .008, top_z(.14, S[1]) + .030), (S[0] + .085, S[1] + .005, top_z(S[0] + .085, S[1]) + .030)])
    NP = 7; T = resample(smooth_line(K, 3), .0055); nu = NP * 9 + 1; w = np.linspace(0, 1, nu); T = np.stack([np.interp(w, np.linspace(0, 1, len(T)), T[:, k]) for k in range(3)], 1)
    ph = 2 * np.pi * NP * (w + .035 * np.sin(w * 9.0)); Lf = .44 * sstep(w, .46, .72) + .04; Lb = 1.02 + .16 * sstep(w, .1, .6) - .10 * sstep(w, .75, 1); d = np.arange(-int(.74 / h), int(1.18 / h) + 1) * h; P = np.zeros((len(d), nu, 3))
    for sg in (1, -1):
        for i in range(nu):
            run = None; js = [j for j in range(len(d)) if d[j] * sg >= 0]; js = js if sg > 0 else js[::-1]
            for j in js:
                e = abs(d[j]); t = min(1, e / .17) * np.pi / 2; x = T[i, 0] + ((w[i] - .40) * .26 + .02) * sstep(e, .05, .95) * (1 if sg > 0 else .35); z = T[i, 2] - .108 * (1 - np.cos(t)) - max(0, e - .17); y0 = T[i, 1] + sg * .108 * np.sin(t)
                yb = side_y(x, z, sg); run = y0 if run is None else run; yb = run if np.isnan(yb) else yb + sg * .050; run = max(run, yb, y0) if sg > 0 else min(run, yb, y0); am = .0065 + .0200 * sstep(e, .04, .6); o = am * np.sin(ph[i] + .5 * np.sin(e * 5)); P[j, i] = (x, run + sg * o * np.sin(t), z + o * np.cos(t))
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[len(d) // 2], axis=0), axis=1))]; dd = np.repeat(d, nu); ww = np.tile(w, len(d)); ok = (dd <= np.tile(Lb, len(d))) & (-dd <= np.tile(Lf, len(d))); F = np.asarray(grid_faces(nu, len(d))); F = F[ok[F].all(1)]; use = np.unique(F); mp = np.full(len(dd), -1); mp[use] = np.arange(len(use))
    pin = np.maximum(np.clip(1.6 - np.abs(dd) / .085, 0, 1), sstep(-dd, .30, .40));                    # 어깨에 고정하고, 앞자락 끝은 허리띠에 끼운다
    pin = np.maximum(pin, .30 * (np.abs(ww - .06) < .06) * np.clip(1.4 - dd / .30, 0, 1) * (dd > 0)); return P.reshape(-1, 3)[use], mp[F], dict(pin=pin[use], pat=np.c_[np.tile(arc, len(d)), dd][use])


def skin_weights(ob, V, body, trunk=False):
    """핀 정점이 몸을 따라가도록 가장 가까운 몸 정점의 가중치를 복사한다."""
    co = np.empty(len(body.data.vertices) * 3, np.float32); body.data.vertices.foreach_get('co', co); _, j = cKDTree(co.reshape(-1, 3)).query(V)
    vgs = {g.index: g.name for g in body.vertex_groups}; mine = {}
    for i, k in enumerate(j):
        for g in body.data.vertices[k].groups:
            nm = vgs.get(g.group)
            if nm is None: continue
            if trunk and not nm.startswith(('spine', 'clavicle', 'shoulder', 'upperarm')): nm = 'spine01'           # 겉옷은 고개를 돌려도 어깨에 그대로 걸려 있다
            if nm not in mine: mine[nm] = ob.vertex_groups.new(name=nm)
            mine[nm].add([i], g.weight, 'ADD')


def cloth(ob, pin, quality=7, mass=.26, tension=14, bend=.12, air=1.2, damp=6, selfcol=False, dist=.006):
    vg = ob.vertex_groups.new(name='핀'); 
    for i, w in enumerate(pin):
        if w > 1e-3: vg.add([i], float(w), 'REPLACE')
    m = ob.modifiers.new('천', 'CLOTH'); s, k = m.settings, m.collision_settings
    s.quality = quality; s.mass = mass; s.tension_stiffness = s.compression_stiffness = tension; s.shear_stiffness = tension * .35; s.bending_stiffness = bend
    s.tension_damping = s.compression_damping = damp; s.shear_damping = damp * .6; s.bending_damping = .5; s.air_damping = air; s.vertex_group_mass = '핀'; s.pin_stiffness = 1.0
    k.collision_quality = 3; k.distance_min = dist; k.use_self_collision = selfcol; k.self_distance_min = .004; k.self_friction = 4
    return m


def collider(ob, outer=.008, friction=12):
    m = ob.modifiers.new('충돌', 'COLLISION'); ob.collision.thickness_outer = outer; ob.collision.thickness_inner = .03; ob.collision.cloth_friction = friction; ob.collision.damping = .4
