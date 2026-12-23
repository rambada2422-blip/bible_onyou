"""몸과 옷 조각. 세 사람이 같은 함수를 쓰고 치수와 옷만 다르다. 원화 픽셀에서 잰 값(m)이다.
자세는 A자(팔을 42도 벌림). 뼈 자리는 SPEC의 joints에서 나온다."""
import numpy as np
from sdfkit import *
# 이름표. 묶음(몸통·팔·다리·머리·배낭)은 뼈 무게를 붙일 때 쓴다.
LAB = {n: i + 1 for i, n in enumerate(['skin_arm', 'skin_leg', 'neck', 'tee', 'tee_slv', 'coat', 'coat_slv', 'rib', 'rib_slv', 'pants', 'pants_leg', 'cuff', 'sock', 'boot', 'sole', 'lace', 'boot_trim', 'pack', 'pack2', 'strap', 'brass', 'watch', 'watch_face', 'compass', 'zip', 'hand', 'hood', 'cord', 'roll', 'button', 'boot_toe', 'coat_pocket', 'pants_pocket', 'tread'])}
GROUP = {'torso': ['neck', 'tee', 'coat', 'rib', 'pants', 'strap', 'compass', 'zip', 'hood', 'cord', 'button', 'coat_pocket', 'brass'], 'arm': ['skin_arm', 'tee_slv', 'coat_slv', 'rib_slv', 'watch', 'watch_face', 'hand'], 'leg': ['skin_leg', 'pants_leg', 'cuff', 'sock', 'boot', 'sole', 'lace', 'boot_trim', 'boot_toe', 'pants_pocket', 'tread'], 'pack': ['pack', 'pack2', 'roll']}
A = np.radians(42)
SPEC = {
 'choeon': dict(H=1.49, eye=1.320, sh=(.112, .008, 1.110), ua=.185, fa=.165, hand=.96, hip=(.068, .012, .690), knee=.405, ankle=.118, foot=1.10, toe_out=.14),
 'hyu': dict(H=1.565, eye=1.398, sh=(.128, .008, 1.170), ua=.200, fa=.180, hand=1.0, hip=(.072, .012, .725), knee=.415, ankle=.105, foot=1.0, splay=(.018, .032), toe_out=.14),
 'onwoo': dict(H=1.660, eye=1.508, sh=(.150, .008, 1.292), ua=.222, fa=.205, hand=1.10, hip=(.074, .012, .815), knee=.455, ankle=.105, foot=1.06, splay=(.014, .026), toe_out=.14)}

def joints(who):
    S = SPEC[who]; J = {}; sx, sy, sz = S['sh']; d = np.array([np.sin(A), 0, -np.cos(A)])
    e = np.array([0, 0, S['eye']]); hx, hy, hz = S['hip']; k1, k2 = S.get('splay', (.013, .021))
    J['hips'] = np.array([0, .012, hz + .045]); J['spine'] = np.array([0, .014, hz + .045 + (sz - hz) * .22]); J['chest'] = np.array([0, .016, hz + .045 + (sz - hz) * .50]); J['neck'] = np.array([0, .022, sz + .040]); J['head'] = e + [0, .022, -.105]; J['top'] = e + [0, .03, .15]
    for s, n in ((1, 'L'), (-1, 'R')):
        m = np.array([s, 1, 1]); p = np.array([sx, sy, sz]) * m; dd = d * m; J['clav' + n] = np.array([s * .030, .006, sz - .004]); J['arm' + n] = p; J['fore' + n] = p + dd * S['ua']; J['hand' + n] = J['fore' + n] + dd * S['fa']; J['fing' + n] = J['hand' + n] + dd * .050 * S['hand']; J['tip' + n] = J['hand' + n] + dd * .092 * S['hand']
        J['thigh' + n] = np.array([hx, hy, hz]) * m; J['shin' + n] = np.array([hx + k1, hy - .006, S['knee']]) * m; J['foot' + n] = np.array([hx + k2, .016, S['ankle']]) * m; f = S['foot']; o = S['toe_out']; J['toe' + n] = J['foot' + n] + np.array([s * np.sin(o) * .085 * f, -np.cos(o) * .085 * f, -S['ankle'] + .030]); J['toeend' + n] = J['toe' + n] + np.array([s * np.sin(o) * .06, -np.cos(o) * .06, 0])
    return J

class Shell:
    """몸통 단면. ang(도): 0 앞, 90 인물의 왼쪽."""
    def __init__(self, z, w, a, b, p=2.5): self.o = np.argsort(z); self.z, self.w, self.a, self.b = [np.array(q, float)[self.o] for q in (z, w, a, b)]; self.p = p
    def prim(self, grow=0.0, extra=None, lo=None, hi=None):
        z = self.z.copy(); f, l, h = loft(z, self.w + grow, self.a + grow, self.b + grow, 0, self.p, extra); l, h = l - grow, h + grow
        if lo is None and hi is None: return f, l, h
        lo_, hi_ = lo if lo is not None else z[0], hi if hi is not None else z[-1]
        g = lambda X, Y, Z: np.maximum(f(X, Y, Z), np.maximum(lo_ - Z, Z - hi_)); l[2], h[2] = lo_, hi_; return g, l, h
    def at(self, ang, z, lift=0.0):
        w, a, b = [float(smooth_interp(np.array(z, float), self.z, q)) for q in (self.w, self.a, self.b)]; t = np.radians(ang); s, c = np.sin(t), np.cos(t); e = 2 / self.p
        return np.array([w * np.sign(s) * abs(s) ** e, -(a if c > 0 else b) * np.sign(c) * abs(c) ** e, z])
    def frame(self, ang, z, lift=0.0):
        p = self.at(ang, z); u = self.at(ang + 1, z) - self.at(ang - 1, z); u /= np.linalg.norm(u); v_ = self.at(ang, z + .01) - self.at(ang, z - .01); v_ -= u * (v_ @ u); v_ /= np.linalg.norm(v_); n = np.cross(u, v_); return p + n * lift, np.stack([u, v_, n], 1).astype(np.float32)

def folds(seed, items):
    """items: (t자리, 세기 m, 폭, 비틀림, 각도 중심, 각도 폭)."""
    r = np.random.default_rng(seed); ph = r.uniform(0, 6.28, len(items))
    def f(t, th):
        o = 0
        for (t0, amp, sg, tw, c, cw), q in zip(items, ph): o = o + amp * np.exp(-((t - t0 - tw * np.sin(th - c) - .012 * np.sin(2 * th + q)) / sg) ** 2) * (cw + (1 - cw) * (.5 + .5 * np.cos(th - c)))
        return o
    return f
def add(F, prim, lab, k=0.0): F.add(prim[0], prim[1], prim[2], LAB[lab], k)

def make_hand(F, J, S, s):
    n_ = 'L' if s > 0 else 'R'; w = J['hand' + n_]; h = S['hand']; d = J['tip' + n_] - w; d /= np.linalg.norm(d); t = np.array([0, -1, 0.]); n = np.cross(t, d) * s; n /= np.linalg.norm(n)
    if n[0] * s > 0: n = -n            # 손바닥은 몸 쪽
    R = np.stack([d, t, n], 1).astype(np.float32); at = lambda a, b, c: w + d * a * h + t * b * h + n * c * h
    add(F, ellipsoid(at(.026, .000, .000), (.034 * h, .0225 * h, .0125 * h), R), 'hand', .006); add(F, cone(at(-.012, 0, 0), at(.012, 0, 0), .0165 * h, .0165 * h), 'hand', .010)
    for i, (b, l, r) in enumerate([(.0165, .92, .0072), (.0058, 1.0, .0075), (-.0052, .96, .0072), (-.0155, .80, .0064)]):
        a0 = .046 - .002 * abs(i - 1.2); p0 = at(a0, b, .001); p1 = p0 + (d * np.cos(.42) + n * np.sin(.42)) * .021 * l * h; p2 = p1 + (d * np.cos(1.05) + n * np.sin(1.05)) * .018 * l * h; p3 = p2 + (d * np.cos(1.55) + n * np.sin(1.55)) * .012 * l * h
        add(F, cone(p0, p1, r * h, r * h * .97), 'hand', .0035); add(F, cone(p1, p2, r * h * .97, r * h * .92), 'hand', .002); add(F, cone(p2, p3, r * h * .92, r * h * .82), 'hand', .002)
    q0, q1, q2 = at(.012, .014, .004), at(.030, .029, .010), at(.047, .031, .017); add(F, cone(q0, q1, .0105 * h, .0082 * h), 'hand', .006); add(F, cone(q1, q2, .0082 * h, .0066 * h), 'hand', .002)
    return R

def shoe(F, J, S, s, kind):
    n_ = 'L' if s > 0 else 'R'; f = S['foot']; o = S['toe_out'] * s; an = J['foot' + n_]; c, sn = np.cos(o), np.sin(o); ox, oy = an[0], an[1]
    # 신발 안 좌표: q 앞(+), p 바깥
    def P(p, q, z): return (ox + (p * c * s + q * sn) * f, oy + (p * sn * s * -1 * -1 - q * c) * f, z * f)
    R = rot(0, 0, o)
    def outline(X, Y, r0, r1, q0, q1):
        x, y = X - ox, Y - oy; q = (x * sn - y * c) / f; p = (x * c + y * sn) / f; t = np.clip((q - q0) / (q1 - q0), 0, 1); return (np.sqrt((p - .004 * s * np.sin(t * 3.1)) ** 2 + (q - q0 - t * (q1 - q0)) ** 2) - (r0 + (r1 - r0) * t)) * f, q, p
    lo, hi = np.array([ox - .13, oy - .22, 0]), np.array([ox + .13, oy + .10, .06])
    tall = {'boot': .034, 'run': .034, 'canvas': .026}[kind]; r0, r1, q0, q1 = {'boot': (.041, .052, -.022, .098), 'run': (.042, .050, -.026, .104), 'canvas': (.036, .044, -.024, .104)}[kind]
    # 몸체
    top = LAB['boot']
    if kind == 'boot':
        add(F, ellipsoid(P(0, .040, .052), (.046 * f, .098 * f, .050 * f), R), 'boot'); add(F, ellipsoid(P(0, .098, .052), (.049 * f, .050 * f, .043 * f), R), 'boot', .012); add(F, ellipsoid(P(0, -.012, .060), (.042 * f, .044 * f, .058 * f), R), 'boot', .012)
        add(F, cone(P(0, -.004, .080), P(0, -.010, .176), .048 * f, .053 * f), 'boot', .016); add(F, torus(P(0, -.010, .182), .045 * f, .0120 * f), 'boot_trim', .003); add(F, ellipsoid(P(0, .036, .158), (.027 * f, .012 * f, .050 * f), rot(.30, 0, 0) @ R), 'boot_trim', .004)
        F.push(lambda X, Y, Z: .0030 * (outline(X, Y, 0, 0, .105, .106)[0] < .034 * f) * (Z < .075 * f), lo, [hi[0], hi[1], .09])
        eyelets = [(.080, .086), (.068, .104), (.053, .122), (.046, .140), (.044, .158)]
    elif kind == 'run':
        add(F, ellipsoid(P(0, .044, .050), (.043 * f, .100 * f, .044 * f), R), 'boot'); add(F, ellipsoid(P(0, .100, .046), (.047 * f, .052 * f, .036 * f), R), 'boot', .014); add(F, ellipsoid(P(0, -.016, .062), (.041 * f, .044 * f, .052 * f), R), 'boot', .012); add(F, torus(P(0, -.008, .104), .036 * f, .0125 * f, rot(.14, 0, 0)), 'boot_trim', .008); add(F, ellipsoid(P(0, .034, .106), (.026 * f, .012 * f, .034 * f), rot(.55, 0, 0) @ R), 'boot_trim', .004)
        F.paint(lambda X, Y, Z: (lambda q, z: (z > .036) & (z < .092) & (((np.abs(q - .020 - (z - .06) * .5) < .0075)) | (np.abs(q + .004 - (z - .06) * .5) < .0075) | (q < -.040)))(((X - ox) * sn - (Y - oy) * c) / f, Z / f), [ox - .07, oy - .12, .03], [ox + .07, oy + .09, .1], LAB['boot_trim'], only=[LAB['boot']])
        eyelets = [(.090, .080), (.076, .088), (.062, .096), (.049, .104), (.040, .113)]
    else:
        add(F, ellipsoid(P(0, .046, .046), (.038 * f, .096 * f, .040 * f), R), 'boot'); add(F, ellipsoid(P(0, .108, .038), (.041 * f, .042 * f, .030 * f), R), 'boot_toe', .010); add(F, ellipsoid(P(0, -.012, .060), (.037 * f, .042 * f, .056 * f), R), 'boot', .012); add(F, cone(P(0, -.006, .080), P(0, -.012, .150), .040 * f, .041 * f), 'boot', .014)
        eyelets = [(.080, .076), (.068, .088), (.054, .101), (.043, .115), (.037, .130), (.034, .145)]
    # 끈: 지그재그
    w = {'boot': .020, 'run': .017, 'canvas': .017}[kind]
    for i, (q, z) in enumerate(eyelets):
        pts = [P(-w, q - .004, z - .003), P(-w * .4, q + .0025, z + .003), P(w * .4, q + .0025, z + .003), P(w, q - .004, z - .003)]; add(F, tube(pts, .0034 * f), 'lace')
        if i + 1 < len(eyelets): q2, z2 = eyelets[i + 1]; add(F, tube([P(-w, q - .004, z - .002), P(0, (q + q2) / 2 + .0040, (z + z2) / 2 + .003), P(w, q2 - .004, z2 - .003)], .0030 * f), 'lace'); add(F, tube([P(w, q - .004, z - .002), P(0, (q + q2) / 2 + .0040, (z + z2) / 2 + .003), P(-w, q2 - .004, z2 - .003)], .0030 * f), 'lace')
    q, z = eyelets[-1]
    for k in (1, -1): add(F, tube([P(0, q + .004, z + .002), P(k * .016, q + .012, z + .006), P(k * .027, q + .010, z - .004), P(k * .014, q + .010, z - .008), P(0, q + .006, z)], .0030 * f), 'lace')
    # 밑창
    def sole(X, Y, Z):
        d2, q, p = outline(X, Y, r0 + .004, r1 + .004, q0, q1); z = Z / f; tz = tall + {'boot': .004, 'run': .010 * ss(-.0, -.06, q) + .004 * ss(.09, .14, q), 'canvas': 0}[kind]
        if kind == 'boot': d2 = d2 + .0035 * (np.sin(q * 190 + 1) > .1) * (z < .024)
        if kind == 'run': d2 = d2 + .0025 * np.cos(z * 260) - .003 * ss(.0, .03, tz - z)
        return np.maximum(d2, np.maximum(-Z, (z - tz) * f))
    F.add(sole, lo, hi, LAB['sole'], 0.0)
    if kind == 'run': F.paint(lambda X, Y, Z: (Z < .015 * f) | ((Z < .026 * f) & (np.sin((X + Y * 1.3) * 150) > .55)), lo, hi, LAB['tread'], only=[LAB['sole']]); F.cut(lambda X, Y, Z: np.maximum(np.abs(((X - ox) * sn - (Y - oy) * c) / f * 1 % .030 - .015) - .0040, Z - .008), lo, [hi[0], hi[1], .012])
    if kind == 'canvas': F.paint(lambda X, Y, Z: np.abs(Z - .021 * f) < .0022, lo, hi, LAB['boot'], only=[LAB['sole']])
    if kind == 'boot': F.cut(lambda X, Y, Z: np.maximum(np.abs(((X - ox) * sn - (Y - oy) * c) / f * 1 % .034 - .017) - .0045, Z - .007), lo, [hi[0], hi[1], .012])

def straps(F, sh, J, S, half, top_y, z_top, z_low, x0=.062, drop=.0):
    out = {}
    for s in (1, -1):
        zc = J['chest'][2]; pts = [[s * x0 * .92, top_y + .006, z_top - .035], [s * x0, top_y - .030, z_top + .004]]; nm = [[0, .5, .8], [0, .15, 1]]
        for ang, z, l in [(150, z_top + .010, .0), (100 - 24, z_top + .012, .0)]: pass
        p, R = sh.frame(s * 40, z_top - .050, .006); pts += [[s * (x0 + .006), -.022, z_top + .016], list(p)]; nm += [[0, -.45, .9], list(R[:, 2])]
        for ang, z in [(s * 38, z_top - .100), (s * 40, z_top - .160), (s * 58, z_low + .055), (s * 88, z_low + .015), (s * 128, z_low)]: p, R = sh.frame(ang, z, .006); pts.append(list(p)); nm.append(list(R[:, 2]))
        P = np.array(pts); N = np.array(nm); N /= np.linalg.norm(N, axis=1)[:, None]
        from scipy.interpolate import CubicSpline
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; u = np.linspace(0, t[-1], 34); P2, N2 = CubicSpline(t, P)(u), np.stack([np.interp(u, t, N[:, q]) for q in range(3)], 1); T2 = np.gradient(P2, axis=0); T2 /= np.linalg.norm(T2, axis=1)[:, None]; N2 -= T2 * (N2 * T2).sum(1)[:, None]; N2 /= np.linalg.norm(N2, axis=1)[:, None]
        wd = half * np.interp(u / t[-1], [0, .5, .62, 1], [1, 1, .62, .55]); add(F, tube(P2, wd, flat=(N2, .30)), 'strap'); out[s] = (P2, N2)
    return out

def pocket(F, sh, ang, z, w, h, lab, flap=True, thick=.0065, btn=True, tilt=0.0):
    p, R = sh.frame(ang, z, thick * .35); Q = R @ rot(0, 0, tilt); add(F, box(p, (w, h, thick), .004, Q), lab, .0015)
    if flap:
        q = p + Q[:, 1] * h * .74 + Q[:, 2] * thick * .55; add(F, box(q, (w * 1.07, h * .34, thick * .9), .0035, Q), lab)
        if btn: add(F, ellipsoid(q - Q[:, 1] * h * .14 + Q[:, 2] * thick * .9, (.0052, .0052, .0030), Q), 'button')

def watch(F, J, S, wrist_r):
    d = J['handL'] - J['foreL']; d /= np.linalg.norm(d); w = J['handL'] - d * .016; t = np.array([0, -1, 0.]); n = np.cross(d, t); n /= np.linalg.norm(n); n = n if n[0] > 0 else -n; n = (n * .85 + t * .5); n /= np.linalg.norm(n); e = np.cross(n, d); R = np.stack([e, np.cross(d, e), d], 1).astype(np.float32)
    add(F, torus(w, wrist_r, .0052, R, squash=2.0), 'watch'); Rf = np.stack([e, d, n], 1).astype(np.float32); f = lambda r, h, l: (lambda X, Y, Z: np.maximum(np.sqrt(sum((np.asarray(Rf[0, i] * (X - l[0]) + Rf[1, i] * (Y - l[1]) + Rf[2, i] * (Z - l[2]))) ** 2 for i in (0, 1))) - r, np.abs(Rf[0, 2] * (X - l[0]) + Rf[1, 2] * (Y - l[1]) + Rf[2, 2] * (Z - l[2])) - h))
    c = w + n * (wrist_r + .004); F.add(f(.0165, .0055, c), c - .03, c + .03, LAB['brass']); c2 = c + n * .0035; F.add(f(.0125, .0035, c2), c2 - .03, c2 + .03, LAB['watch_face']); return dict(c=c2, R=Rf)
def compass(F, P, N, i, r=.020):
    c = P[i] + N[i] * .010; n = N[i]; t = P[i + 1] - P[i - 1]; t -= n * (t @ n); t /= np.linalg.norm(t); e = np.cross(t, n); R = np.stack([e, -t, n], 1).astype(np.float32); c = c + t * r * .9
    cyl = lambda r, h, l: (lambda X, Y, Z: np.maximum(np.sqrt(sum((R[0, k] * (X - l[0]) + R[1, k] * (Y - l[1]) + R[2, k] * (Z - l[2])) ** 2 for k in (0, 1))) - r, np.abs(R[0, 2] * (X - l[0]) + R[1, 2] * (Y - l[1]) + R[2, 2] * (Z - l[2])) - h))
    F.add(cyl(r, .0060, c), c - .035, c + .035, LAB['brass']); F.cut(cyl(r * .80, .004, c + n * .0075), c - .035, c + .035); F.paint(lambda X, Y, Z: cyl(r * .80, .006, c + n * .003)(X, Y, Z) < 0, c - .035, c + .035, LAB['compass']); add(F, torus(c - t * r * 1.12, .0062, .0020, np.stack([e, -t, n], 1).astype(np.float32)), 'brass')
    for q in (P[i - 2] + N[i - 2] * .0035,): add(F, box(q, (.0165, .0115, .0035), .002, R), 'brass'); F.cut(*box(q + n * .002, (.0115, .0070, .006), .001, R)) if False else None
    return dict(c=c, R=R, r=r)

def folds_leg(seed, full): return folds(seed, [(.10, .0045, .035, .05, 0, .3), (.18, .0040, .030, -.05, 2.0, .3), (.47, .0060 * full, .026, .05, 3.1, .2), (.53, .0062 * full, .024, -.05, 3.1, .2), (.59, .0050 * full, .024, .04, 2.6, .2), (.78, .0045 * full, .030, .05, .5, .3), (.86, .0065 * full, .024, -.03, 0, .5), (.92, .0070 * full, .020, .03, 1.5, .6)])
def folds_arm(seed, k=1.0): return folds(seed, [(.12, .0035 * k, .040, .06, 1.6, .3), (.40, .0050 * k, .030, .05, 3.1, .25), (.48, .0062 * k, .026, -.05, 3.1, .25), (.56, .0055 * k, .028, .05, 3.1, .25), (.74, .0040 * k, .030, .05, 0, .4), (.86, .0060 * k, .024, -.03, 1.0, .6), (.93, .0060 * k, .020, .02, 2.0, .6)])

def build(who, vox=.0026):
    S, J = SPEC[who], joints(who); x = J['tipL'][0] + .03; F = Field((-x, -.20, -.004), (x, .275 if who == 'choeon' else .315, J['neck'][2] + .085), vox); info = {'J': J}
    z0, zs = S['hip'][2], S['sh'][2]; Y = lambda t: z0 + (zs - z0) * t                      # 0 엉덩관절, 1 어깨
    nz = Noise(5); cloth = lambda amp, f=9: (lambda X, Y_, Z: amp * nz.fbm(X, Y_, Z, f))
    if who == 'choeon':
        tee = Shell([Y(1.155), Y(1.08), Y(.97), Y(.80), Y(.60), Y(.38), Y(.18), Y(0)], [.047, .074, .098, .106, .104, .102, .108, .116], [.044, .050, .062, .072, .074, .076, .080, .084], [.048, .058, .070, .074, .069, .070, .078, .086])
        coat = Shell([Y(1.12), Y(1.06), Y(.97), Y(.80), Y(.60), Y(.38), Y(.18), Y(.04), Y(-.06)], [.058, .100, .125, .131, .126, .126, .140, .156, .164], [.052, .070, .084, .092, .092, .095, .105, .115, .120], [.058, .074, .086, .088, .084, .087, .100, .114, .120])
        # 다리와 반바지
        for s, n in ((1, 'L'), (-1, 'R')):
            h, k, a = J['thigh' + n], J['shin' + n], J['foot' + n]
            hem = h + (k - h) * .80; add(F, limb([h + [0, 0, .05], h, hem], [0, .2, .5, .8, 1], [.056, .064, .067, .068, .068], [.066, .074, .080, .083, .085], extra=folds(3 + s, [(.35, .005, .05, .08, 0, .3), (.55, .005, .05, -.08, 1.8, .3), (.75, .004, .04, .06, 3, .4)]), round_ends=False), 'pants_leg', .012)
            F.cut(*cone(hem - [0, 0, .05], hem + (h - hem) * .12, .062, .056), k=.004)
            c0, c1 = hem - (h - hem) * .02, hem + (h - hem) * .17; ring = limb([c1, c0], [0, 1], [.0725, .0740], [.0890, .0910], round_ends=False); F.add(lambda X, Y_, Z, r=ring[0], c=c0: np.maximum(r(X, Y_, Z), -(np.sqrt((X - c[0]) ** 2 + (Y_ - c[1]) ** 2) - .064)), ring[1], ring[2], LAB['cuff'])
            add(F, limb([h - [0, 0, .06], k, a], [0, .10, .36, .50, .70, .92, 1], [.056, .057, .0435, .0435, .049, .036, .034], [.058, .058, .045, .042, .045, .034, .033]), 'skin_leg')
            add(F, box(h + np.array([s * .074, .004, -.105]), (.007, .040, .046), .005, rot(0, s * .06, s * -.10)), 'pants_pocket', .002); add(F, box(h + np.array([s * .078, .004, -.075]), (.006, .043, .017), .004, rot(0, s * .06, s * -.10)), 'pants_pocket')
            add(F, limb([k + (a - k) * .42, a + (k - a) * .22], [0, .14, .30, .48, .66, .84, 1], [.0500, .0555, .0490, .0535, .0475, .0510, .0450], extra=lambda t, th: .0011 * np.cos(th * 22)), 'sock'); shoe(F, J, S, s, 'boot')
        add(F, ellipsoid((0, .008, z0 + .016), (.116, .080, .074)), 'pants', .03)
        # 두 바짓가랑이를 가른다. 붙어 있으면 걸을 때 안쪽이 뜯겨 보인다
        F.cut(lambda X, Y_, Z: np.maximum(np.abs(X) - (.0035 + .010 * ss(z0 - .07, z0 - .30, Z)), Z - (z0 - .070)), (-.03, -.16, .12), (.03, .16, z0 - .06), k=.010)
        add(F, tee.prim(extra=cloth(.004)), 'tee')
        # 조끼: 속이 빈 껍데기에 앞을 연다
        fold = lambda X, Y_, Z: .0042 * nz.fbm(X, Y_, Z * .7, 10) + .0030 * np.exp(-((Z - Y(.42) - .03 * np.sin(X * 30)) / .012) ** 2) + .0026 * np.exp(-((Z - Y(.30) + .03 * np.sin(X * 24 + 1)) / .012) ** 2)
        g = F.like(); g.add(*coat.prim(extra=fold), LAB['coat'])
        g.cut(*coat.prim(-.012, hi=Y(.08)), k=.003); wz = lambda Z: np.interp(Z, [Y(-.06), Y(.05), Y(.35), Y(.8), Y(1.02), Y(1.12)], [.034, .027, .026, .034, .046, .056]); g.cut(lambda X, Y_, Z: np.maximum(np.abs(X) - wz(Z), Y_), (-.07, -.16, Y(-.08)), (.07, .0, Y(1.2)), k=.004)
        for s in (1, -1): g.cut(*ellipsoid(J['arm' + ('L' if s > 0 else 'R')] + [s * .020, 0, -.012], (.030, .060, .072), rot(0, s * -.3, 0)), k=.006)
        g.paint(lambda X, Y_, Z: (np.abs(X) - wz(Z) < .0070) & (Y_ < 0), (-.09, -.16, Y(-.08)), (.09, 0, Y(1.0)), LAB['zip'])
        merge(F, g); info['coat'] = coat; info['open'] = wz
        # 깃
        col = []; nn = []; wd = []
        for a_ in np.linspace(-1, 1, 31):
            t = np.radians(a_ * 138); q = abs(a_); col.append([np.sin(t) * (.070 + .010 * q), .010 + np.cos(t) * .060 - .016 * ss(.6, 1, q), zs + .066 - .046 * q ** 2.2]); nn.append([np.sin(t), np.cos(t), .45 + .75 * q]); wd.append(.0275 * (1 - .30 * ss(.80, 1, q)))
        add(F, tube(col, wd, flat=(np.array(nn), .22)), 'coat')
        for s, n in ((1, 'L'), (-1, 'R')):
            a, e, w = J['arm' + n], J['fore' + n], J['hand' + n]; e2 = a + (e - a) * .66
            add(F, limb([a - (e - a) * .14, a, e2], [0, .2, .55, .85, 1], [.046, .052, .053, .055, .055], extra=folds(8 + s, [(.4, .004, .07, .10, 3, .3), (.65, .004, .06, -.10, 1, .3)])), 'tee_slv', .010); d = (e - a) / np.linalg.norm(e - a); F.cut(*cone(e2 + d * .05, e2 - d * .010, .046, .043)); c1 = limb([e2 - d * .026, e2 + d * .002], [0, 1], [.0575, .0590], round_ends=False); F.add(lambda X, Y_, Z, r=c1[0], sk=cone(e2 - d * .06, e2 + d * .06, .046, .046)[0]: np.maximum(r(X, Y_, Z), -sk(X, Y_, Z)), c1[1], c1[2], LAB['tee_slv']); add(F, limb([a + (e - a) * .3, e, w], [0, .2, .42, .55, .82, 1], [.033, .032, .0290, .0300, .0240, .0205], [.033, .032, .0290, .0300, .0220, .0180]), 'skin_arm'); make_hand(F, J, S, s)
        for ang, z, w, h in [(33, Y(.66), .026, .025), (-33, Y(.66), .026, .025), (42, Y(.17), .036, .038), (-42, Y(.17), .036, .038)]: pocket(F, coat, ang, z, w, h, 'coat_pocket')
        packs(F, S, J, coat, (0, .150, Y(.50)), (.098, .058, .140), 'soft'); st = straps(F, coat, J, S, .0165, .098, Y(1.02), Y(.30)); info['compass'] = compass(F, *st[1], 16, .0205); info['watch'] = watch(F, J, S, .0225)
        add(F, box(st[-1][0][15] + st[-1][1][15] * .0035, (.0185, .0125, .0040), .002, st_frame(st[-1], 15)), 'brass')
    else:
        hy = who == 'hyu'; fd = lambda t0, a: a * np.exp(-((t0) / .012) ** 2)
        if hy:
            tee = Shell([Y(1.13), Y(1.07), Y(.97), Y(.8), Y(.6), Y(.4), Y(.2), Y(.02)], [.050, .082, .108, .114, .112, .112, .116, .120], [.046, .054, .068, .078, .080, .082, .086, .090], [.050, .062, .074, .078, .074, .076, .082, .088])
            coat = Shell([Y(1.12), Y(1.06), Y(.97), Y(.8), Y(.6), Y(.38), Y(.18), Y(.04), Y(-.10)], [.066, .110, .140, .149, .148, .150, .156, .162, .166], [.056, .076, .092, .102, .106, .110, .114, .118, .120], [.062, .080, .094, .098, .096, .098, .104, .110, .114]); low = Y(-.10); wz = lambda Z: np.interp(Z, [Y(-.1), Y(.1), Y(.5), Y(.8), Y(1.0), Y(1.12)], [.040, .038, .042, .044, .048, .056])
        else:
            tee = Shell([Y(1.12), Y(1.06), Y(.97), Y(.8), Y(.6), Y(.4), Y(.2), Y(.04), Y(-.08)], [.050, .080, .116, .126, .124, .122, .124, .126, .126], [.046, .054, .070, .086, .090, .092, .096, .102, .104], [.050, .062, .076, .084, .082, .080, .080, .078, .074])
            coat = Shell([Y(1.11), Y(1.06), Y(.97), Y(.8), Y(.6), Y(.38), Y(.20), Y(.10), Y(.02)], [.070, .124, .162, .174, .176, .178, .176, .166, .160], [.058, .080, .098, .112, .118, .122, .122, .116, .112], [.064, .086, .100, .108, .108, .112, .116, .114, .112]); low = Y(.02); wz = lambda Z: np.interp(Z, [Y(0), Y(.2), Y(.5), Y(.8), Y(1.0), Y(1.12)], [.044, .044, .048, .046, .046, .054])
        for s, n in ((1, 'L'), (-1, 'R')):
            h, k, a = J['thigh' + n], J['shin' + n], J['foot' + n]; up = h + [0, 0, .06]
            if hy:
                e_ = a + (k - a) * .13; add(F, limb([up, h, k, e_], [0, .12, .35, .52, .72, .88, 1], [.060, .070, .080, .080, .080, .081, .056], [.070, .084, .094, .094, .092, .088, .060], extra=folds_leg(31 + s, 1.35)), 'pants_leg', .014); add(F, limb([e_ + (k - a) * .02, a + (k - a) * .015], [0, .5, 1], [.052, .053, .050], [.055, .056, .052], extra=lambda t, th: .0016 * np.cos(th * 24), round_ends=False), 'cuff', .004); add(F, limb([k + (a - k) * .8, a], [0, 1], [.036, .036]), 'sock')
                c = h + (k - h) * .52 + [s * .074, .004, 0]; add(F, box(c, (.013, .050, .062), .010, rot(0, s * .05, s * -.08)), 'pants_pocket', .003); add(F, box(c + [s * .005, 0, .040], (.012, .053, .020), .006, rot(0, s * .05, s * -.08)), 'pants_pocket'); add(F, ellipsoid(c + [s * .019, -.022, .034], (.004, .006, .006)), 'button'); shoe(F, J, S, s, 'run')
            else:
                e_ = a + (k - a) * .20; add(F, limb([up, h, k, e_], [0, .12, .35, .55, .78, 1], [.062, .072, .078, .076, .076, .076], [.070, .080, .088, .088, .088, .088], extra=folds_leg(41 + s, 1.0)), 'pants_leg', .014); F.cut(*box(e_ - [0, 0, .062], (.13, .16, .060), .001)); F.cut(*cone(e_ - [0, 0, .05], e_ + (k - e_) * .08, .064, .058), k=.004); r_ = limb([e_ + (k - e_) * .20, e_ - (k - e_) * .02], [0, 1], [.0800, .0825], [.0915, .0935], round_ends=False); F.add(lambda X, Y_, Z, r=r_[0], c=e_: np.maximum(r(X, Y_, Z), -(np.sqrt(((X - c[0]) / .066) ** 2 + ((Y_ - c[1]) / .076) ** 2) - 1) * .066), r_[1], r_[2], LAB['cuff']); add(F, limb([k + (a - k) * .50, a + (k - a) * .34], [0, .5, 1], [.044, .038, .036]), 'skin_leg'); add(F, limb([a + (k - a) * .34, a + (k - a) * .10], [0, .5, 1], [.0415, .0405, .0350], extra=lambda t, th: .0010 * np.cos(th * 20)), 'sock'); shoe(F, J, S, s, 'canvas')
        add(F, ellipsoid((0, .008, z0 + .020), (.124, .090, .082)), 'pants', .03)
        # 두 바짓가랑이를 가른다. 붙어 있으면 걸을 때 안쪽이 뜯겨 보인다
        F.cut(lambda X, Y_, Z: np.maximum(np.abs(X) - (.0035 + .010 * ss(z0 - .07, z0 - .30, Z)), Z - (z0 - .070)), (-.03, -.16, .12), (.03, .16, z0 - .06), k=.010)
        add(F, tee.prim(extra=cloth(.005, 8)), 'tee')
        fold = lambda X, Y_, Z: .0052 * nz.fbm(X, Y_, Z * .7, 9) + fd(Z - Y(.44) - .03 * np.sin(X * 26), .0036) + fd(Z - Y(.28) + .03 * np.sin(X * 22 + 1), .0032) + (0 if hy else fd(Z - Y(.20) - .012 * np.sin(X * 40), .0040))
        g = F.like(); g.add(*coat.prim(extra=fold), LAB['coat'])
        if not hy: g.paint(lambda X, Y_, Z: Z < Y(.10), coat.prim()[1], [.3, .3, Y(.10)], LAB['rib']); g.push(lambda X, Y_, Z: .0016 * np.cos(np.arctan2(X, Y_) * 60) * (Z < Y(.10)), coat.prim()[1], [.3, .3, Y(.10)])
        g.cut(*coat.prim(-.014, hi=Y(.10) if hy else Y(.16)), k=.003); g.cut(lambda X, Y_, Z: np.maximum(np.abs(X) - wz(Z), Y_), (-.07, -.17, low - .02), (.07, .0, Y(1.2)), k=.004)
        g.paint(lambda X, Y_, Z: (np.abs(X) - wz(Z) < .0076) & (Y_ < 0), (-.09, -.17, low - .02), (.09, 0, Y(1.02)), LAB['zip']); merge(F, g); info['coat'] = coat; info['open'] = wz
        for s, n in ((1, 'L'), (-1, 'R')):
            a, e, w = J['arm' + n], J['fore' + n], J['hand' + n]; cu = .46 if n == 'L' else .60; e2 = e + (w - e) * cu; q = 1.0 if hy else 1.10
            add(F, limb([a - (e - a) * .10, a, e, e2], [0, .10, .30, .55, .72, .90, 1], np.array([.050, .060, .061, .060, .062, .060, .044]) * q, extra=folds_arm(18 + s, 1.25)), 'coat_slv', .016); d = (w - e) / np.linalg.norm(w - e)
            add(F, limb([e2 - d * .006, e2 + d * (.026 if hy else .034)], [0, .5, 1], np.array([.0445, .0450, .0425]) * q, extra=lambda t, th: .0016 * np.cos(th * 26), round_ends=False), 'rib_slv', .004); F.cut(*cone(e2 + d * .002, e2 + d * .08, .034 * q, .036 * q)); add(F, limb([e, w], [0, .4, .75, 1], np.array([.032, .032, .026, .0222]) * q, np.array([.032, .032, .024, .0195]) * q), 'skin_arm'); make_hand(F, J, S, s)
        if hy:
            for ang, z, w, h in [(36, Y(.72), .028, .030), (44, Y(.16), .042, .048), (-44, Y(.16), .042, .048)]: pocket(F, coat, ang, z, w, h, 'coat_pocket', thick=.0080)
            # 후드: 목 둘레를 감싸고 등 뒤로 늘어진다
            col = []; nn = []; wd = []
            for a_ in np.linspace(-1, 1, 31): t = np.radians(a_ * 146); q = abs(a_); col.append([np.sin(t) * (.092 + .004 * q), .012 + np.cos(t) * .082 - .010 * q, zs + .070 - .056 * q ** 2.0]); nn.append([np.sin(t), np.cos(t), .9]); wd.append(.040 * (1 - .45 * ss(.70, 1, q)))
            add(F, tube(col, wd, flat=(np.array(nn), .52)), 'hood', .012); f_, l_, h_ = ellipsoid((0, .098, zs + .012), (.104, .050, .078), rot(.25, 0, 0)); F.add(lambda X, Y_, Z: f_(X, Y_, Z) - .006 * nz.fbm(X, Y_, Z, 12), l_, h_, LAB['hood'], .022)
            for s in (1, -1): p0 = np.array([s * .052, -.088, zs + .012]); add(F, tube([p0, p0 + [s * .004, -.022, -.035], p0 + [s * .006, -.024, -.090], p0 + [s * .004, -.024, -.140]], .0052), 'cord'); add(F, ellipsoid(p0 + [s * .004, -.024, -.146], (.0085, .0075, .013)), 'cord', .003)
            packs(F, S, J, coat, (0, .172, Y(.58)), (.112, .066, .165), 'soft'); st = straps(F, coat, J, S, .0205, .108, Y(1.03), Y(.34), x0=.078); info['compass'] = compass(F, *st[1], 16, .0235)
        else:
            for ang, z, w, h in [(40, Y(.36), .044, .040), (-40, Y(.36), .044, .040)]: pocket(F, coat, ang, z, w, h, 'coat_pocket', thick=.0080)
            d = unit3(J['foreL'] - J['armL']); o_ = np.cross([0, -1, 0], d); o_ = o_ if o_[0] > 0 else -o_; R_ = np.stack([np.cross(-d, o_), -d, o_], 1).astype(np.float32); c = J['armL'] + d * .115 + o_ * .066; add(F, box(c, (.030, .036, .006), .004, R_), 'coat_pocket', .002); add(F, box(c - d * .022 + o_ * .005, (.032, .013, .006), .004, R_), 'coat_pocket')
            col = []; nn = []; wd = []
            for a_ in np.linspace(-1, 1, 31): t = np.radians(a_ * 140); q = abs(a_); col.append([np.sin(t) * (.080 + .010 * q), .010 + np.cos(t) * .068 - .016 * ss(.6, 1, q), zs + .062 - .040 * q ** 2.2]); nn.append([np.sin(t), np.cos(t), .45 + .6 * q]); wd.append(.0270 * (1 - .25 * ss(.80, 1, q)))
            add(F, tube(col, wd, flat=(np.array(nn), .26)), 'rib')
            packs(F, S, J, coat, (0, .178, Y(.58)), (.118, .066, .170), 'soft'); add(F, limb([(-.125, .180, Y(1.02)), (.125, .180, Y(1.02))], [0, .08, .5, .92, 1], [.040, .044, .045, .044, .040], up=(0, 0, 1), round_ends=False), 'roll', .004)
            for x_ in (-.07, .07): add(F, torus((x_, .180, Y(1.02)), .046, .0060, rot(0, np.pi / 2, 0), squash=1.8), 'strap')
            st = straps(F, coat, J, S, .0215, .112, Y(1.03), Y(.40), x0=.088); info['compass'] = compass(F, *st[1], 16, .0240)
        info['watch'] = watch(F, J, S, .0245 if hy else .0270); add(F, box(st[-1][0][15] + st[-1][1][15] * .0035, (.0225, .0150, .0045), .002, st_frame(st[-1], 15)), 'brass')
    return F, info
unit3 = lambda a: np.asarray(a, float) / np.linalg.norm(a)
def st_frame(st, i): P, N = st; n = N[i]; t = P[i + 1] - P[i - 1]; t -= n * (t @ n); t /= np.linalg.norm(t); return np.stack([np.cross(t, n), -t, n], 1).astype(np.float32)
def merge(F, g): m = g.D < F.D; F.L = np.where(m & (g.L > 0), g.L, F.L); F.D = np.minimum(F.D, g.D)

def packs(F, S, J, sh, c, h, kind):
    c = np.array(c, float); hx, hy, hz = h; nz = Noise(9); r = .034
    f, lo, hi = box(c, h, r); F.add(lambda X, Y, Z: f(X, Y, Z) - .0050 * nz.fbm(X, Y, Z, 11) - .008 * np.exp(-((Z - c[2] + hz * .3) / (hz * .5)) ** 2), lo - .02, hi + .02, LAB['pack'], .004)
    f2, lo, hi = box(c + [0, .010, hz * .70], (hx * 1.04, hy * 1.08, hz * .36), .030, rot(-.10, 0, 0)); F.add(lambda X, Y, Z: f2(X, Y, Z) - .003 * nz.fbm(X, Y, Z, 13), lo - .01, hi + .01, LAB['pack2'], .002)
    add(F, box(c + [0, hy + .010, -hz * .38], (hx * .66, .024, hz * .40), .014), 'pack', .003); add(F, box(c + [0, hy + .030, -hz * .12], (hx * .69, .009, hz * .13), .006), 'pack2', .002)
    for s in (1, -1):
        add(F, box(c + [s * (hx + .010), .002, -hz * .42], (.022, hy * .72, hz * .40), .013), 'pack', .003); add(F, box(c + [s * (hx + .018), .002, -hz * .14], (.017, hy * .76, hz * .11), .008), 'pack2', .002)
        add(F, box(c + [s * hx * .46, hy + .013, hz * .22], (.0085, .0050, hz * .42), .003), 'strap'); add(F, box(c + [s * hx * .46, hy + .036, -hz * .08], (.0125, .0045, .0125), .003), 'brass')

def tidy(V, T, L, it=5):
    """이름표 경계를 매끈하게: 이웃 다수결을 몇 번 섞어 다시 고른다."""
    from scipy.sparse import coo_matrix, diags
    n = len(V); i = np.concatenate([T[:, 0], T[:, 1], T[:, 2]]); j = np.concatenate([T[:, 1], T[:, 2], T[:, 0]]); A = coo_matrix((np.ones(len(i), np.float32), (i, j)), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(np.float32); A = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    u, k = np.unique(L, return_inverse=True); H = np.zeros((n, len(u)), np.float32); H[np.arange(n), k] = 1
    for _ in range(it): H = .5 * H + .5 * (A @ H)
    return u[H.argmax(1)]
SK = {'skin': (246, 190, 150), 'neck': (246, 190, 150), 'hand': (246, 190, 150)}
PAL = {'choeon': dict(SK, tee=(238, 184, 62), coat=(190, 62, 48), pants=(74, 84, 106), cuff=(120, 130, 146), sock=(240, 228, 206), boot=(220, 160, 50), boot_trim=(104, 88, 56), sole=(88, 78, 70), lace=(116, 68, 40), pack=(110, 116, 58), pack2=(96, 102, 50), strap=(98, 102, 50), brass=(206, 160, 76), watch=(108, 66, 40), watch_face=(56, 176, 158), compass=(246, 228, 184), button=(222, 184, 104), zip=(206, 172, 92)),
 'hyu': dict({k: (242, 186, 144) for k in SK}, tee=(240, 230, 210), coat=(32, 104, 106), rib=(26, 88, 92), hood=(34, 108, 110), pants=(164, 116, 66), cuff=(150, 104, 58), sock=(96, 76, 66), boot=(222, 206, 182), boot_trim=(132, 112, 94), sole=(226, 214, 194), tread=(96, 74, 58), lace=(246, 236, 218), pack=(214, 152, 44), pack2=(200, 138, 38), strap=(198, 138, 40), brass=(196, 146, 70), watch=(104, 64, 40), watch_face=(56, 176, 158), compass=(246, 228, 184), button=(212, 168, 88), zip=(204, 164, 84), cord=(248, 240, 224)),
 'onwoo': dict({k: (234, 172, 126) for k in SK}, tee=(238, 228, 208), coat=(46, 60, 106), rib=(36, 46, 82), pants=(172, 134, 88), cuff=(198, 164, 118), sock=(236, 226, 206), boot=(44, 56, 98), boot_toe=(240, 230, 208), boot_trim=(40, 50, 88), sole=(238, 228, 208), lace=(246, 238, 222), pack=(132, 78, 46), pack2=(118, 68, 40), roll=(124, 72, 42), strap=(126, 74, 44), brass=(210, 162, 74), watch=(104, 64, 40), watch_face=(56, 176, 158), compass=(246, 228, 184), button=(214, 170, 86), zip=(212, 172, 84))}
STITCH = {'choeon': (240, 176, 120), 'hyu': (226, 190, 130), 'onwoo': (220, 180, 124)}
