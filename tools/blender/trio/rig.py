"""뼈대와 동작. 자세는 전부 수식으로 만들고(발은 땅을 딛고, 손은 목표점에 닿는다) Blender 동작으로 굽는다.

축: x = 인물의 왼쪽, y = 뒤, z = 위. 각도는 도."""
import numpy as np
from body import joints, SPEC, LAB, GROUP
from sdfkit import ss
PAR = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'hairL': 'head', 'hairR': 'head', 'hairB': 'head', 'pack': 'chest'}
for n in 'LR': PAR.update({'clav' + n: 'chest', 'arm' + n: 'clav' + n, 'fore' + n: 'arm' + n, 'hand' + n: 'fore' + n, 'fing' + n: 'hand' + n, 'thigh' + n: 'hips', 'shin' + n: 'thigh' + n, 'foot' + n: 'shin' + n, 'toe' + n: 'foot' + n})
ORDER = list(PAR); X, Y_, Z = np.eye(3); FWD, UP = -Y_, Z
def R(ax, deg):
    ax = np.asarray(ax, float); ax = ax / np.linalg.norm(ax); a = np.radians(deg); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def euler(pitch=0, roll=0, yaw=0): return R(Z, yaw) @ R(X, pitch) @ R(Y_, roll)      # pitch+ 앞으로 숙임, yaw+ 인물의 왼쪽으로 돌기
unit = lambda a: np.asarray(a, float) / max(np.linalg.norm(a), 1e-9)
def frame(d, a): d = unit(d); a = unit(a - d * (a @ d)); return np.stack([d, a, np.cross(d, a)], 1)

def skeleton(who):
    J = joints(who); S = SPEC[who]; e = np.array([0, 0, S['eye']]); H = {}
    T = {'hips': J['spine'], 'spine': J['chest'], 'chest': J['neck'], 'neck': J['head'], 'head': J['top']}
    for b in ('hips', 'spine', 'chest', 'neck', 'head'): H[b] = (J[b], T[b])
    H['hairL'] = (e + [.108, .03, .0], e + [.128, .03, -.11]); H['hairR'] = (e + [-.108, .03, .0], e + [-.128, .03, -.11]); H['hairB'] = (e + [0, .135, .0], e + [0, .150, -.12]); H['pack'] = (J['chest'] + [0, .10, .06], J['chest'] + [0, .10, -.10])
    for n in 'LR':
        for a, b in (('clav', 'arm'), ('arm', 'fore'), ('fore', 'hand'), ('hand', 'fing'), ('fing', 'tip'), ('thigh', 'shin'), ('shin', 'foot'), ('foot', 'toe'), ('toe', 'toeend')): H[a + n] = (J[a + n], J[b + n])
    return H

class Pose:
    def __init__(s, sk, who): s.sk, s.who, s.G, s.P, s.rel, s.root = sk, who, {}, {}, {}, np.zeros(3); s.ik = {}; s.H = SPEC[who]['H']; s.done = False
    def turn(s, b, pitch=0, roll=0, yaw=0): s.rel[b] = euler(pitch, roll, yaw); return s
    def body(s): 
        """몸통부터 푼다. 팔다리는 이 뒤에."""
        for b in ORDER:
            if b[:-1] in ('arm', 'fore', 'hand', 'fing', 'thigh', 'shin', 'foot', 'toe'): continue
            p = PAR[b]; G = s.G[p] if p else np.eye(3); s.P[b] = s.sk[b][0] + s.root if p is None else s.P[p] + G @ (s.sk[b][0] - s.sk[p][0]); s.G[b] = G @ s.rel.get(b, np.eye(3))
        return s
    def _two(s, a, b, c, tgt, pole, hinge0):
        """두 마디 역운동학: a(윗마디) b(아랫마디) c(끝)."""
        p = s.P[a]; A0, B0, C0 = s.sk[a][0], s.sk[b][0], s.sk[c][0]; l1, l2 = np.linalg.norm(B0 - A0), np.linalg.norm(C0 - B0); v = np.asarray(tgt, float) - p; D = np.clip(np.linalg.norm(v), abs(l1 - l2) + 1e-3, l1 + l2 - 5e-4); d = unit(v); q = pole - d * (pole @ d); q = unit(q)
        x = (l1 * l1 - l2 * l2 + D * D) / (2 * D); y = np.sqrt(max(l1 * l1 - x * x, 0)); k = p + d * x + q * y; e = p + d * D; h1 = np.cross(d, q) * hinge0[1]
        s.G[a] = frame(k - p, h1) @ frame(B0 - A0, hinge0[0]).T; s.G[b] = frame(e - k, h1) @ frame(C0 - B0, hinge0[0]).T; s.P[b], s.P[c] = k, e
    def leg(s, n, foot, pitch=0, yaw=None, toe=0, knee=0):
        """foot: 발목이 놓일 자리(쉬는 자리에서 얼마나, m: 옆, 앞, 위)."""
        sg = 1 if n == 'L' else -1; h = s.sk['hips'][0]; s.P['thigh' + n] = s.P['hips'] + s.G['hips'] @ (s.sk['thigh' + n][0] - h); d0 = s.sk['foot' + n][0] - s.sk['thigh' + n][0]; yaw = 0 if yaw is None else yaw; hip_yaw = np.degrees(np.arctan2(*(s.G['hips'] @ X)[1::-1]))
        tgt = s.sk['foot' + n][0] + np.array([foot[0] * sg, -foot[1], foot[2]]); pole = R(Z, sg * (8 + knee) + yaw * sg) @ FWD; s._two('thigh' + n, 'shin' + n, 'foot' + n, tgt, pole, (np.cross(-UP, FWD), 1))
        s.G['foot' + n] = R(Z, yaw * sg) @ R(X, pitch); s.P['toe' + n] = s.P['foot' + n] + s.G['foot' + n] @ (s.sk['toe' + n][0] - s.sk['foot' + n][0]); s.G['toe' + n] = s.G['foot' + n] @ R(X, toe); return s
    def _hand(s, n, wrist, grip):
        sg = 1 if n == 'L' else -1; d0 = unit(s.sk['hand' + n][0] - s.sk['fore' + n][0]); s.G['hand' + n] = s.G['fore' + n] @ R(d0, wrist[2] * sg) @ R(np.cross(d0, FWD), wrist[0]) @ R(FWD, wrist[1] * sg); s.P['fing' + n] = s.P['hand' + n] + s.G['hand' + n] @ (s.sk['fing' + n][0] - s.sk['hand' + n][0]); s.G['fing' + n] = s.G['hand' + n] @ R(Y_, sg * grip)
    def _root(s, n): c = 'clav' + n; s.P['arm' + n] = s.P[c] + s.G[c] @ (s.sk['arm' + n][0] - s.sk[c][0])
    def arm(s, n, swing=0, out=14, bend=12, twist=0, wrist=(0, 0, 0), grip=0):
        """팔을 각도로: swing 앞(+)뒤(-), out 옆으로 벌림, bend 팔꿈치."""
        sg = 1 if n == 'L' else -1; s._root(n); C = s.G['clav' + n]; d0 = unit(s.sk['fore' + n][0] - s.sk['arm' + n][0]); a0 = np.cross(d0, FWD); u = R(X, -swing) @ R(Y_, -sg * out) @ -UP; h = R(u, twist * sg) @ (R(X, -swing) @ R(Y_, -sg * out) @ np.cross(-UP, FWD))
        s.G['arm' + n] = C @ frame(u, h) @ frame(d0, a0).T; s.P['fore' + n] = s.P['arm' + n] + s.G['arm' + n] @ (s.sk['fore' + n][0] - s.sk['arm' + n][0]); s.G['fore' + n] = R(C @ h, bend) @ s.G['arm' + n]; s.P['hand' + n] = s.P['fore' + n] + s.G['fore' + n] @ (s.sk['hand' + n][0] - s.sk['fore' + n][0]); s._hand(n, wrist, grip); return s
    def reach(s, n, tgt, pole=(.5, .3, -1), wrist=(0, 0, 0), grip=0, local=True):
        """손목을 목표점으로. local이면 가슴 기준(가슴이 돌면 같이 돈다). 좌표는 (바깥, 뒤, 위) m."""
        sg = 1 if n == 'L' else -1; m = np.array([sg, 1, 1]); s._root(n); C = s.G['chest']; t = np.asarray(tgt, float) * m; p = np.asarray(pole, float) * m; t = s.P['chest'] + C @ (t - s.sk['chest'][0]) if local else t; p = C @ p if local else p
        d0 = s.sk['fore' + n][0] - s.sk['arm' + n][0]; s._two('arm' + n, 'fore' + n, 'hand' + n, t, unit(p), (np.cross(d0, FWD), -1)); s._hand(n, wrist, grip); return s
    def basis(s, rest):
        """Blender 뼈마다 지역 회전."""
        return {b: rest[b].T @ (s.G[PAR[b]].T if PAR[b] else np.eye(3)) @ s.G[b] @ rest[b] for b in ORDER}

# ---- 동작. 각 함수는 (Pose, t 0..1)을 채운다. 반환: (이름, 초, 반복)
sin = lambda t, k=1, o=0: np.sin(2 * np.pi * (t * k + o))
def key(t, *ks):
    """(때, 값) 사이를 부드럽게 잇는다."""
    ts, vs = [k[0] for k in ks], np.array([k[1] for k in ks], float); i = int(np.clip(np.searchsorted(ts, t) - 1, 0, len(ts) - 2)); u = np.clip((t - ts[i]) / (ts[i + 1] - ts[i]), 0, 1); u = u * u * (3 - 2 * u); return vs[i] + (vs[i + 1] - vs[i]) * u
STYLE = {'choeon': dict(bounce=1.15, arm=1.1, sway=1.1), 'hyu': dict(bounce=.95, arm=.9, sway=.9), 'onwoo': dict(bounce=.9, arm=1.0, sway=1.0)}
def hair(p, a, b, s=0): p.turn('hairL', a, s); p.turn('hairR', a, s); p.turn('hairB', b, 0)

def idle(p, t):
    b = sin(t); w = sin(t, 1, .2); p.root = np.array([.008 * w, 0, -.012 + .003 * b]); p.turn('hips', 0, -1.0 * w, 2).turn('spine', 1, .8 * w).turn('chest', -1.5 + 1.6 * b, .8 * w).turn('neck', 1).turn('head', -2 - 1.2 * b, 1.6 * w, 4 * sin(t, 1, .55)); p.turn('clavL', 0, -1.2 * b).turn('clavR', 0, 1.2 * b); hair(p, 1.5 * w, 1.5 * b, 1.2 * w); p.body()
    for n, o in (('L', 0), ('R', .1)): p.leg(n, (.010, .012 if n == 'L' else -.012, 0), yaw=4); p.arm(n, 2 + 2.0 * sin(t, 1, o), 15 + 1.2 * b, 16 + 2 * b, wrist=(4, 0, 0), grip=18)
def gait(p, t, run):
    k = STYLE[p.who]; leg = p.sk['thighL'][0][2] / .69; stride = (.52 if run else .36) * leg
    for n in 'LR':
        pass
    lift, duty = (.24 * leg, .36) if run else (.085 * leg, .60); drop = -.030 if run else -.016
    p.root = np.array([(.006 if run else .010) * sin(t, 1, .25 + .05), -.03 if run else -.008, drop * leg + (.042 if run else .016) * leg * k['bounce'] * (-np.cos(4 * np.pi * (t - (.17 if run else .06))))])
    tw = np.cos(2 * np.pi * (t - .02)); lean = 13 if run else 3.5
    p.turn('hips', lean * .45, 3.0 * sin(t, 1, .02) * (1.2 if run else 1), -7 * tw * (1.3 if run else 1)).turn('spine', lean * .3, 0, 5 * tw).turn('chest', lean * .25, -1.5 * sin(t), 9 * tw * (1.4 if run else 1)).turn('neck', -lean * .4, 0, -3 * tw).turn('head', -lean * .55 + 2.0 * np.cos(4 * np.pi * t), 0, -4 * tw)
    b2 = np.cos(4 * np.pi * (t - .22)); hair(p, (10 if run else 3) + (9 if run else 3) * b2, (14 if run else 4) + (10 if run else 3) * b2, 3 * tw); p.turn('pack', (3.5 if run else 1.4) * b2, 1.5 * tw, 0); p.body()
    for n, o in (('L', 0), ('R', .5)):
        u = (t + o) % 1; s2 = stride * (1.18 if run else 1)
        if u < duty: q = u / duty; f = stride * (.5 - q) * (1.0) + (.02 if run else .0); z = 0; roll = key(q, (0, -16 if not run else -8), (.18, 0), (.55, 0), (1, 38 if run else 30)); z = (np.sin(np.radians(max(roll, 0))) * .098 + np.sin(np.radians(max(-roll, 0))) * .055) * p.H / 1.5; toe = -max(roll, 0) * .75
        else:
            q = (u - duty) / (1 - duty); e = q * q * (3 - 2 * q); f = stride * (-.5 + e) + (.05 * np.sin(np.pi * q) if run else 0) + (.02 if run else 0); r0 = 38 if run else 30; roll = key(q, (0, r0), (.30, 62 if run else 34), (.72, 4 if run else -8), (1, -8 if run else -16)); base = np.sin(np.radians(max(r0 if q < .5 else 0, 0))) * .098 * (1 - ss(0, .5, q)) + np.sin(np.radians(16 if not run else 8)) * .055 * ss(.6, 1, q); z = base * p.H / 1.5 + lift * np.sin(np.pi * q ** .85) ** 1.2; toe = -r0 * .75 * (1 - ss(0, .3, q))
        p.leg(n, (-.022 if run else -.014, f, z), roll, 3, toe); a = np.cos(2 * np.pi * (t + o + .5 - .03)) * k['arm']
        if run: p.arm(n, 6 + 44 * a, 15 + 5 * a, 86 + 14 * a, 6, (6, 0, 0), 62)
        else: p.arm(n, 3 + 23 * a, 13, 20 + 12 * max(a, 0), 0, (5, 0, 0), 26)
def walk(p, t): gait(p, t, False)
def run(p, t): gait(p, t, True)
def jump(p, t):
    c = key(t, (0, 0), (.20, 1), (.32, 0), (.72, 0), (.84, .75), (1, 0)); a = np.clip((t - .28) / .48, 0, 1); h = 4 * a * (1 - a) * .42; air = ss(.28, .36, t) * (1 - ss(.70, .77, t)); p.root = np.array([0, .02 * c, -.135 * c + h]); p.turn('hips', 16 * c - 4 * air).turn('spine', 12 * c - 6 * air).turn('chest', 8 * c - 9 * air).turn('neck', -10 * c).turn('head', -16 * c - 6 * air); v = np.cos(np.pi * a) * air; hair(p, -26 * (1 - np.abs(v)) * 0 + 20 * -v, 24 * -v); p.turn('pack', 6 * -v); p.body(); up = key(t, (0, 0), (.20, -.45), (.38, 1), (.66, .9), (.84, .1), (1, 0))
    for n, o in (('L', 0), ('R', 1)): tk = air * np.sin(np.pi * a); p.leg(n, (.02 + .02 * tk, (.10 if o else -.04) * tk, h + (.15 if o else .06) * tk), key(t, (0, 0), (.24, 0), (.34, 44), (.55, 26 - 20 * o), (.72, 0), (1, 0)), 4, -20 * air * (1 - a)); p.arm(n, 4 + (up * 62 if up > 0 else up * 62), 15 + 78 * max(up, 0), 16 + 20 * (1 - abs(up)) * c + 10 * max(up, 0), 0, (0, 0, 0), 14)
def wonder(p, t):
    k = key(t, (0, 0), (.10, -.35), (.24, 1.12), (.36, 1), (.82, 1), (1, 0)); s = sin(t, 5) * .0; p.root = np.array([0, .035 * k, -.02 + .012 * k]); p.turn('hips', -3 * k).turn('spine', -5 * k).turn('chest', -7 * k + 1.5 * sin(t, 2)).turn('neck', 4 * k).turn('head', -11 * k, 5 * k * sin(t, 1, .1), 3 * sin(t, 1.5)).turn('clavL', 0, -8 * max(k, 0)).turn('clavR', 0, 8 * max(k, 0)); hair(p, 8 * key(t, (0, 0), (.18, -1), (.30, 1), (.45, 0), (1, 0)), 7 * k); p.body(); S = p.sk['chest'][0][2]; m = max(k, 0)
    for n in 'LR': p.leg(n, (.03 * k, (-.09 if n == 'R' else .03) * k, 0), 0, 6); p.arm(n, 4 + 26 * m, 15 + 30 * m, 16 + 84 * m, 18 * m, (-10 * m, 0, 0), 18 - 26 * m)
def joy(p, t):
    k = min(ss(0, .12, t), 1 - ss(.86, 1, t)); h = abs(np.sin(2 * np.pi * t * 1.5)) * k; c = (1 - h) * k; p.root = np.array([0, 0, .13 * h - .055 * c]); s = sin(t, 1.5) * k; p.turn('hips', 4 * c, 0, 8 * s).turn('spine', -3 * k, 3 * s).turn('chest', -8 * k, 5 * s, 5 * s).turn('neck', -2 * k).turn('head', -9 * k, -8 * s).turn('clavL', 0, -14 * k).turn('clavR', 0, 14 * k); v = np.cos(2 * np.pi * t * 1.5) * np.sign(np.sin(2 * np.pi * t * 1.5) + 1e-6) * k; hair(p, -20 * v, -22 * v, 5 * s); p.turn('pack', -5 * v); p.body()
    for n, o in (('L', 1), ('R', -1)): p.leg(n, (.02 * k, .02 * o * h, .13 * h + .05 * h * (o * s > 0)), 26 * h, 6, -12 * h); p.arm(n, 8 + 10 * k, 15 + (138 + 8 * o * s) * k, 14 + 14 * k + 10 * c, -30 * k, (0, 0, 0), 16 + 44 * k)
def pray(p, t):
    k = min(ss(0, .22, t), 1 - ss(.84, 1, t)); b = sin(t, 2) * k; p.root = np.array([0, 0, -.010 + .002 * b]); p.turn('hips', 2 * k).turn('spine', 5 * k).turn('chest', 4 * k + .9 * b).turn('neck', 10 * k).turn('head', 16 * k); hair(p, -8 * k, -4 * k); p.body(); C = p.sk['chest'][0]; q = p.H / 1.5
    for n in 'LR': p.leg(n, (-.004 * k, 0, 0), 0, 2)
    for n in 'LR':
        a0 = ('L' == n); T0 = np.array([.160, .03, C[2] - .235 * q]); T1 = np.array([.021 * q, -.200 * q, C[2] + .035 * q]); T = T0 + (T1 - T0) * k + np.array([0, -.10 * np.sin(np.pi * k), 0]); p.reach(n, T, (.9, .25 - .2 * k, -.8), (0, 0, 0), 18 * (1 - k)); palms(p, n, k)
def palms(p, n, k, tip=(0, -.45, 1.0), inward=(-1, 0, 0)):
    """두 손바닥을 마주 대고 손끝을 위로."""
    sg = 1 if n == 'L' else -1; d0 = unit(p.sk['fing' + n][0] - p.sk['hand' + n][0]); t0 = np.array([0, -1, 0.]); n0 = np.cross(t0, d0); n0 = unit(n0); n0 = -n0 if n0[0] * sg > 0 else n0; d1 = unit(tip); n1 = np.array([inward[0] * sg, inward[1], inward[2]], float); F0, F1 = frame(d0, n0), frame(d1, n1); W = F1 @ F0.T; A = p.G['hand' + n]; M = W @ A.T; ang = np.arccos(np.clip((np.trace(M) - 1) / 2, -1, 1))
    if ang > 1e-4: ax = np.array([M[2, 1] - M[1, 2], M[0, 2] - M[2, 0], M[1, 0] - M[0, 1]]); A = R(ax, np.degrees(ang) * k) @ A
    g = p.G['hand' + n].T @ p.G['fing' + n]; p.G['hand' + n] = A; p.P['fing' + n] = p.P['hand' + n] + A @ (p.sk['fing' + n][0] - p.sk['hand' + n][0]); p.G['fing' + n] = A @ g @ R(Y_, sg * -14 * k)
def pickup(p, t):
    k = key(t, (0, 0), (.30, 1), (.46, 1), (.72, 0), (1, 0)); u = key(t, (0, 0), (.46, 0), (.72, 1), (.88, 1), (1, 0)); q = p.H / 1.5; p.root = np.array([.02 * k, .09 * k, -.285 * k * q]); p.turn('hips', 30 * k, 0, 8 * k).turn('spine', 20 * k).turn('chest', 14 * k - 4 * u, 0, 10 * k).turn('neck', -8 * k + 3 * u).turn('head', -12 * k + 10 * u, 4 * u); hair(p, -14 * k, -10 * k); p.body(); C = p.sk['chest'][0]
    p.leg('L', (.02 * k, .17 * k, 0), 0, 4, 0, 6); p.leg('R', (.02 * k, -.15 * k, np.sin(np.radians(36 * k)) * .098 * q), 36 * k, 4, -30 * k, 4)
    p.arm('L', 4 + 30 * k + 40 * u, 15 + 4 * k, 16 + 30 * k + 40 * u, 0, (0, 0, 0), 24)
    g = np.array([.06, -.30 * q, .10]); h = p.P['chest'] + p.G['chest'] @ (np.array([-.05, -.215 * q, C[2] + .02 * q]) - C); r = np.array([-.165 * q, .02, C[2] - .235 * q]); r = p.P['chest'] + p.G['chest'] @ (r - C); g = np.array([-.05, -.27 * q, .115]); tg = r + (g - r) * k; tg = tg + (h - tg) * u; tg = tg + np.array([0, -.10, 0]) * (np.sin(np.pi * np.clip(k, 0, 1)) * (1 - u)) * .6; p.reach('R', tg * [-1, 1, 1], (.8, .5, -.4), (0, 0, 0), 10 + 45 * max(u, ss(.32, .44, t) * (1 - ss(.9, 1, t))), local=False)
def wave(p, t):
    k = min(ss(0, .18, t), 1 - ss(.84, 1, t)); w = sin(t, 3) * k; p.root = np.array([-.01 * k, 0, -.008]); p.turn('hips', 0, 2 * k).turn('spine', -1 * k, -2 * k).turn('chest', -3 * k, -3 * k, -4 * k).turn('neck').turn('head', -5 * k, 6 * k + 2 * w, 3 * k).turn('clavL', 0, -10 * k); hair(p, 3 * w, 3 * k, 3 * w); p.body()
    for n in 'LR': p.leg(n, (.01, 0, 0), 0, 4)
    p.arm('L', 4 + 14 * k, 15 + 98 * k + 6 * w, 16 + 44 * k + 22 * w, -86 * k, (0, 10 * w, 0), 18 - 22 * k); p.arm('R', 2, 16, 18 + 6 * k, 0, (4, 0, 0), 24)
def push(p, t):
    b = sin(t, 2); p.root = np.array([0, -.06, -.055 + .006 * b]); p.turn('hips', 14).turn('spine', 9).turn('chest', 6 + 1.5 * b).turn('neck', -8).turn('head', -10); hair(p, 2 * b, 2 * b); p.body(); C = p.sk['chest'][0]; q = p.H / 1.5
    p.leg('L', (.02, .17, 0), 0, 4); p.leg('R', (.02, -.22, .03 * q), 18, 6, -14)
    for n in 'LR': p.reach(n, (.085, (-.31 + .012 * b) * q, C[2] + .035 * q), (.8, .2, -.7), (0, 0, 0), 4); palms(p, n, .85, (0, -.25, 1), (0, -1, 0))
def lookup(p, t):
    """바닷물 벽을 올려다보며 두리번거린다."""
    k = min(ss(0, .16, t), 1 - ss(.86, 1, t)); y = key(t, (0, 0), (.25, 1), (.45, 1), (.65, -1), (.85, -1), (1, 0)); p.root = np.array([.012 * y, 0, -.01]); p.turn('hips', 0, 0, 6 * y).turn('spine', -3 * k, 0, 6 * y).turn('chest', -6 * k + sin(t, 2), 0, 9 * y).turn('neck', -6 * k, 0, 9 * y).turn('head', -17 * k, 0, 15 * y); hair(p, 5 * k, 7 * k); p.body()
    for n in 'LR': p.leg(n, (.01, 0, 0), 0, 4); p.arm(n, 4 + 4 * k, 15 + 5 * k, 16 + 14 * k, 0, (0, 0, 0), 14)
def pose(p, t):
    """승인 원화의 자세."""
    b = sin(t) * .6; C = p.sk['chest'][0]; q = p.H / 1.5
    if p.who == 'choeon':
        p.root = np.array([.055, 0, -.045 + .002 * b]); p.turn('hips', -2, 7, -10).turn('spine', -2, 5, -4).turn('chest', -5 + b, 4, -2).turn('neck', 0, -4, 4).turn('head', -9 - .5 * b, -10, 12).turn('clavR', 0, 8); hair(p, 4, 6, 6); p.body(); p.leg('L', (.070, .03, 0), 0, 14); p.leg('R', (.150, .02, 0), 0, 20, 0, 6)
        p.reach('R', (.215, -.150, C[2] + .150), (.9, .3, -.9), (0, 0, 0), 70); palms(p, 'R', .7, (.15, -.35, .9), (-.5, .75, .1)); p.reach('L', (.095, -.170, C[2] - .030), (1, .25, -.55), (0, 0, 0), 72); palms(p, 'L', .8, (-.55, -.45, .7), (-.45, .8, 0))
    elif p.who == 'hyu':
        p.root = np.array([.015, 0, -.030 + .002 * b]); p.turn('hips', -1, 2, 10).turn('spine', -1, -2, 4).turn('chest', -4 + b, -2, 4).turn('neck', 0, 2, -2).turn('head', -10 - .5 * b, 6, 2); hair(p, 2, 2, 0); p.body(); p.leg('L', (.075, .05, 0), 0, 14); p.leg('R', (.070, -.03, 0), 0, 18)
        p.reach('L', (.030, -.260 * q, C[2] - .020 * q), (.8, .15, -.9), (0, 0, 0), 40); palms(p, 'L', .85, (-.75, -.55, .20), (0, -.25, 1)); p.reach('R', (.075, -.250 * q, C[2] + .115 * q), (1, .1, -.7), (0, 0, 0), 64); palms(p, 'R', .8, (.45, -.5, .55), (-.55, 0, -.75))
    else:
        p.root = np.array([.020, 0, -.030 + .002 * b]); p.turn('hips', 0, 3, 8).turn('spine', 0, -2, 3).turn('chest', -4 + b, -2, 3).turn('neck', 0, 2, -3).turn('head', -5 - .5 * b, 5, -4); hair(p, 2, 2, 0); p.body(); p.leg('L', (.085, .04, 0), 0, 16); p.leg('R', (.065, -.02, 0), 0, 14)
        p.reach('R', (.045, -.190, C[2] - .075), (1, .25, -.5), (0, 0, 0), 40); palms(p, 'R', .8, (.80, -.35, .15), (-.1, .95, .2)); p.reach('L', (.168, -.070, C[2] - .295), (1, .5, .1), (0, 0, 0), 30); palms(p, 'L', .8, (-.10, -.25, -1), (-1, .1, .1))
CLIPS = {'idle': (idle, 3.2), 'walk': (walk, .84), 'run': (run, .56), 'jump': (jump, 1.0), 'wonder': (wonder, 1.9), 'joy': (joy, 2.0), 'pray': (pray, 4.0), 'pickup': (pickup, 1.7), 'wave': (wave, 2.2), 'push': (push, 1.6), 'lookup': (lookup, 4.0), 'pose': (pose, 3.2)}

# ---- 뼈 무게
def weights(who, V, L, T=None):
    """정점마다 (뼈 → 무게). L은 body.LAB 이름표."""
    sk = skeleton(who); S = SPEC[who]; n = len(V); W = {b: np.zeros(n, np.float32) for b in ORDER}; inv = {i: k for k, i in LAB.items()}; grp = np.array([{'torso': 0, 'arm': 1, 'leg': 2, 'pack': 3}[next((g for g, m in GROUP.items() if inv.get(int(i), 'tee') in m), 'torso')] for i in range(max(LAB.values()) + 1)])[L]
    x, y, z = V.T; side = np.where(x >= 0, 1, -1); u_ = unit(sk['handL'][0] - sk['armL'][0]); far = ((np.abs(V[:, 0]) - sk['armL'][0][0]) * u_[0] + (z - sk['armL'][0][2]) * u_[2]) > np.linalg.norm(sk['foreL'][0] - sk['armL'][0]); grp = np.where((grp == 0) & far & (np.abs(x) > .2), 1, grp); grp = np.where((grp == 0) & (L == LAB['button']) & (z < sk['thighL'][0][2] - .05), 2, grp); P = {b: sk[b][0] for b in sk}
    sl = (np.abs(x) - P['armL'][0]) * u_[0] + (z - P['armL'][2]) * u_[2]; grp = np.where((grp == 0) & np.isin(L, [LAB['coat_pocket'], LAB['button'], LAB['zip']]) & (sl > 0) & (np.abs(x) > P['armL'][0] + u_[0] * sl - .01), 1, grp)  # 소매에 달린 주머니
    def torso(m, soft=1.0):
        h, s, c, k = P['hips'][2], P['spine'][2], P['chest'][2], P['neck'][2]; a = ss(h - .01, s + .05, z); b = ss(s + .01, c + .05, z); d = ss(k - .02, k + .05, z) * (np.abs(x) < .07); W['hips'][m] += (1 - a)[m]; W['spine'][m] += (a * (1 - b))[m]; W['chest'][m] += (a * b * (1 - d))[m]; W['neck'][m] += (a * b * d)[m]
    m0 = grp == 0; torso(m0)
    # 조끼 자락은 허벅지를 조금 따라간다
    hz = P['thighL'][2]; f = .55 * ss(hz + .06, hz - .06, z) * m0
    for sg, q in ((1, 'L'), (-1, 'R')): w = f * ss(-.05, .07, x * sg); W['thigh' + q] += w; W['hips'] -= w
    W['hips'] = np.clip(W['hips'], 0, 1)
    for sg, q in ((1, 'L'), (-1, 'R')):
        A, E, H, K = P['arm' + q], P['fore' + q], P['hand' + q], P['fing' + q]; d = unit(H - A); s = (V - A) @ d; e = np.linalg.norm(E - A); w_ = np.linalg.norm(H - A); m = (grp == 1) & (side == sg); a = ss(-.045, .055, s); b = ss(e - .035, e + .035, s); c = ss(w_ - .022, w_ + .012, s); g = ss(w_ + .038 * S['hand'], w_ + .058 * S['hand'], s) * (np.abs(y - H[1] + .000) < .0235 * S['hand'] * 1.05)
        th = (V - H) @ FWD > .0215 * S['hand']; g = g * ~th
        W['clav' + q][m] += (.55 * (1 - a))[m]; W['chest'][m] += (.45 * (1 - a))[m]; W['arm' + q][m] += (a * (1 - b))[m]; W['fore' + q][m] += (a * b * (1 - c))[m]; W['hand' + q][m] += (a * b * c * (1 - g))[m]; W['fing' + q][m] += (a * b * c * g)[m]
        # 어깨 둘레의 몸통 옷은 팔을 조금 따라간다
        w = .45 * ss(-.05, .02, s) * ss(.075, .035, np.linalg.norm(V - A, axis=1)) * m0 * (side == sg)
        for b_ in ('hips', 'spine', 'chest', 'neck'): W[b_] *= 1 - w
        W['arm' + q] += w * .6; W['clav' + q] += w * .4
        T0, K0, F0, O0 = P['thigh' + q], P['shin' + q], P['foot' + q], P['toe' + q]; wd = .002 + .020 * ss(T0[2] - .095, T0[2] - .03, z); soft = ss(-1, 1, x * sg / wd) * np.isin(L, [LAB['pants_leg'], LAB['pants']]) + (side == sg) * ~np.isin(L, [LAB['pants_leg'], LAB['pants']]); m = (grp == 2) & (soft > 0); a = ss(T0[2] + .055, T0[2] - .055, z); b = ss(K0[2] + .045, K0[2] - .045, z); c = ss(F0[2] + .045, F0[2] - .010, z); o = S['toe_out'] * sg; fw = (V - F0) @ np.array([np.sin(o), -np.cos(o), 0]); t = ss(.070, .105, fw / S['foot']) * ss(F0[2], F0[2] - .03, z); W['hips'][m] += (soft * (1 - a))[m]; W['thigh' + q][m] += (soft * a * (1 - b))[m]; W['shin' + q][m] += (soft * a * b * (1 - c))[m]; W['foot' + q][m] += (soft * a * b * c * (1 - t))[m]; W['toe' + q][m] += (soft * a * b * c * t)[m]
    W['pack'][grp == 3] = 1
    M = np.stack([W[b] for b in ORDER], 1); M /= np.maximum(M.sum(1, keepdims=True), 1e-6)
    if T is not None:
        from scipy.sparse import coo_matrix, diags
        i = np.concatenate([T[:, 0], T[:, 1], T[:, 2]]); j = np.concatenate([T[:, 1], T[:, 2], T[:, 0]]); A = coo_matrix((np.ones(len(i), np.float32), (i, j)), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(np.float32); A = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
        for _ in range(3): M = .5 * M + .5 * (A @ M)
    o = np.argsort(-M, 1); M[np.arange(n)[:, None], o[:, 4:]] = 0; M[M < .02] = 0; return M / np.maximum(M.sum(1, keepdims=True), 1e-6)
