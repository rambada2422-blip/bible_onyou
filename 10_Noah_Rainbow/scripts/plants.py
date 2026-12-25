"""풀 · 꽃 · 물방울 · 바위 · 나무. 꽃은 꽃잎 한 장씩 곡면으로 만든다."""
from common import *
from atmos import *

rng0 = np.random.default_rng(7)


def rotm(ax, a):
    ax = np.asarray(ax, float); ax = ax / np.linalg.norm(ax); c, s = math.cos(a), math.sin(a); x, y, z = ax
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s], [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s], [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])


def blade(L, w, bend, az, nseg=9, twist=.3, fold=.35, base=(0, 0, 0), lean=.05, tipw=.04):
    """풀잎 하나: 가운데 맥이 접히고 끝으로 갈수록 가늘어지며 휘어진다."""
    t = np.linspace(0, 1, nseg + 1); a = lean + bend * t**1.5; ds = L / nseg
    r = np.r_[0, np.cumsum(np.sin((a[1:] + a[:-1]) / 2) * ds)]; z = np.r_[0, np.cumsum(np.cos((a[1:] + a[:-1]) / 2) * ds)]
    W = w * (.62 + .9 * t) * (1 - t**2.6) + w * tipw * (1 - t); W[-1] = w * .02; tw = twist * t; V = []
    for k, q in enumerate((-1, 0, 1)):
        sx = q * W / 2; dn = -(1 - abs(q)) * W * fold; ox = -np.cos(a) * dn; oz = np.sin(a) * dn
        lx, ly = sx * np.cos(tw), sx * np.sin(tw); V.append(np.stack([r + ox + ly * np.cos(a), lx, z + oz - ly * np.sin(a)], 1))
    V = np.stack(V, 1).reshape(-1, 3); c, s = math.cos(az), math.sin(az); V = np.c_[V[:, 0] * c - V[:, 1] * s, V[:, 0] * s + V[:, 1] * c, V[:, 2]] + base
    return V, grid_faces(3, nseg + 1), dict(t=np.repeat(t, 3), u=np.tile([-1., 0, 1], nseg + 1))


def petal(L, W, cup, curl, nl=9, nw=7, shape='daisy', ridge=.0, notch=0.0):
    """꽃잎 곡면 (밑동이 원점, +X 로 뻗음). cup: 좌우 오목, curl: 끝이 휘는 정도."""
    t = np.linspace(0, 1, nl); u = np.linspace(-1, 1, nw)
    if shape == 'daisy': w = np.sin(np.clip(t * .93 + .10, 0, 1) * np.pi)**.55 * (.55 + .5 * t)
    elif shape == 'lily': w = np.sin(np.clip(t * .97 + .02, 0, 1) * np.pi)**.8 * (1.05 - .25 * t)
    elif shape == 'cosmos': w = (.16 + .95 * sstep(t, 0, .62)) * (1 - .10 * sstep(t, .85, 1))
    else: w = np.sin(np.clip(t + .05, 0, 1) * np.pi)**.7
    a = curl[0] + (curl[1] - curl[0]) * t**1.4; x = np.r_[0, np.cumsum(np.cos((a[1:] + a[:-1]) / 2)) * L / (nl - 1)]; z = np.r_[0, np.cumsum(np.sin((a[1:] + a[:-1]) / 2)) * L / (nl - 1)]
    U, T = np.meshgrid(u, t); Wd = w[:, None] * W / 2; end = notch * L * (np.cos(U * np.pi * 2.0) * .35 - .35 + U**2 * .3) * sstep(T, .75, 1) * -1
    n = cup * Wd * U**2 + ridge * W * np.cos(U * np.pi * 2.5) * np.sin(T * np.pi); X = x[:, None] - np.sin(a)[:, None] * n - end; Z = z[:, None] + np.cos(a)[:, None] * n
    return np.stack([X, U * Wd, Z], -1).reshape(-1, 3), grid_faces(nw, nl), dict(t=T.ravel(), u=U.ravel())


def tag(p, **k): V, F, A = p; return V, F, {**A, **{q: np.full(len(V), v, np.float32) for q, v in k.items()}}


def place(p, M=None, T=(0, 0, 0), s=1.0):
    V = p[0] * s
    if M is not None: V = V @ np.asarray(M).T
    return V + np.asarray(T), p[1], p[2]


def stem(path, r0, r1, n=6):
    P = np.asarray(path, float); m = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; e1 = np.cross(T, [.3, 1, .1]); e1 /= np.linalg.norm(e1, axis=1)[:, None]; e2 = np.cross(T, e1)
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); r = np.linspace(r0, r1, m)[:, None, None]
    V = (P[:, None] + (e1[:, None] * np.cos(a)[None, :, None] + e2[:, None] * np.sin(a)[None, :, None]) * r).reshape(-1, 3); return V, grid_faces(n, m, True), dict(t=np.repeat(np.linspace(0, 1, m), n), u=np.zeros(n * m))


def ball(r, nu=10, nv=7, squash=1.0):
    th = np.linspace(.02, np.pi - .02, nv); ph = np.linspace(0, 2 * np.pi, nu, endpoint=False); P, T = np.meshgrid(ph, th)
    return np.stack([np.sin(T) * np.cos(P) * r, np.sin(T) * np.sin(P) * r, -np.cos(T) * r * squash], -1).reshape(-1, 3), grid_faces(nu, nv, True), dict(t=np.zeros(nu * nv), u=np.zeros(nu * nv))


def bent(h, lean, az, n=9):
    t = np.linspace(0, 1, n); x = lean * t**2; return np.stack([x * math.cos(az), x * math.sin(az), h * t * (1 - .12 * (lean / max(h, .01))**2)], 1)


def frame_of(path, tilt=0.0, az=0.0):
    d = path[-1] - path[-2]; d /= np.linalg.norm(d); z = np.array([0, 0, 1.0]); v = np.cross(z, d); s = np.linalg.norm(v); M = rotm(v, math.atan2(s, d[2])) if s > 1e-6 else np.eye(3)
    return M @ rotm((math.cos(az), math.sin(az), 0), tilt) if tilt else M


# part: 0 잎·줄기, 1 꽃잎, 2 꽃술
def daisy(rng, L=.024, n=13, h=.22, tilt=.5, hi=False, layers=2, fine=False):
    """노란 들국화 (36쪽 앞줄): 겹친 꽃잎과 해바라기 배열의 통꽃. fine: 난수를 똑같이 쓰면서 면만 촘촘하게 나눈다 (카메라 코앞을 지나는 들꽃용)."""
    az = rng.uniform(0, 6.28); path = bent(h, h * rng.uniform(.1, .35), az, 10 if hi else 6); parts = [tag(stem(path, .0016, .0011, 8 if hi or fine else 5), part=0, hue=0)]; M = frame_of(path, tilt, az + 1.57); top = path[-1]; dense = hi or fine
    nl, nw = (15, 11) if dense else (5, 3)
    for l in range(layers):
        for i in range(n):
            a = (i + .5 * l + rng.normal(0, .10)) / n * 2 * np.pi; c0 = .22 - .20 * l + rng.normal(0, .07); p = petal(L * rng.uniform(.88, 1.1), L * .37, .30 + rng.normal(0, .08), (c0, c0 - .55 + rng.normal(0, .15)), nl, nw, 'daisy', .035 if dense else 0)
            V, F, A = p; V = V + [L * .16, 0, .0010 * l]; R = rotm((0, 0, 1), a) @ rotm((1, 0, 0), rng.normal(0, .12)); parts.append(tag(place((V, F, A), M @ R, top), part=1, hue=rng.random()))
    N = 240 if dense else 26; k = np.arange(N); r = np.sqrt((k + .5) / N) * L * .30; a = k * 2.39996
    for i in range(N):
        q = r[i] / (L * .30); z = L * .13 * (1 - q**2) + .0008; b = ball(L * (.030 if dense else .085), 6 if dense else 4, 5 if dense else 3, 1.7); parts.append(tag(place(b, M @ rotm((-math.sin(a[i]), math.cos(a[i]), 0), q * .7), top + M @ [r[i] * math.cos(a[i]), r[i] * math.sin(a[i]), z]), part=2, hue=q))
    b = ball(L * .30, 10, 6, .55); parts.append(tag(place(b, M, top + M @ [0, 0, -L * .06]), part=0, hue=.5))
    if hi or rng.random() < .8:
        for s in (.3, .55): q = path[int(s * (len(path) - 1))]; parts.append(tag(blade(L * 2.2, L * .42, .9, rng.uniform(0, 6.28), 6, base=q, lean=.7), part=0, hue=.4))
    return merge(parts)


def lily(rng, L=.062, h=.34, hi=False, face=None):
    """흰 백합 (36쪽 왼쪽 아래): 여섯 장이 뒤로 말리고 수술이 길다."""
    az = rng.uniform(0, 6.28) if face is None else face; path = bent(h, h * .32, az, 10); parts = [tag(stem(path, .0026, .0018, 7), part=0, hue=0)]; M = frame_of(path, .75, az + 1.57); top = path[-1]; nl, nw = (19, 11) if hi else (9, 5)
    for l in range(2):
        for i in range(3):
            a = (i + .5 * l) / 3 * 2 * np.pi + rng.normal(0, .05); p = petal(L * (1 - .04 * l), L * (.40 if l else .33), .42, (1.12, -.62 + rng.normal(0, .12)), nl, nw, 'lily', .02); parts.append(tag(place((p[0] + [L * .03, 0, 0], *p[1:]), M @ rotm((0, 0, 1), a), top), part=1, hue=.5 * l))
    for i in range(6):
        a = i / 6 * 2 * np.pi + .3; t = np.linspace(0, 1, 7); pth = np.stack([np.cos(a) * L * (.03 + .20 * t**1.6), np.sin(a) * L * (.03 + .20 * t**1.6), L * .62 * t], 1) @ M.T + top; parts.append(tag(stem(pth, .0005, .0004, 5), part=2, hue=.2)); b = ball(.0013, 6, 5, 3.0); parts.append(tag(place(b, M @ rotm((0, 0, 1), a) @ rotm((0, 1, 0), 1.2), pth[-1]), part=2, hue=1))
    pth = np.stack([np.zeros(6), np.zeros(6), np.linspace(0, L * .74, 6)], 1) @ M.T + top; parts.append(tag(stem(pth, .0009, .0007, 6), part=0, hue=.9)); parts.append(tag(place(ball(.0017, 7, 5, .7), M, pth[-1]), part=0, hue=.9))
    for i in range(7): q = path[int(rng.uniform(.05, .75) * 9)]; parts.append(tag(blade(L * rng.uniform(1.3, 2.0), L * .20, 1.0, rng.uniform(0, 6.28), 7, base=q, lean=.55), part=0, hue=.3))
    if rng.random() < .7:                                    # 꽃봉오리
        p2 = bent(h * .8, h * .3, az + 2.2, 7); parts.append(tag(stem(p2, .002, .0014, 6), part=0, hue=0)); Mb = frame_of(p2, .3, 0); parts.append(tag(place(ball(L * .115, 8, 9, 3.2), Mb, p2[-1] + Mb @ np.array([0, 0, L * .115 * 3.2 * .90])), part=1, hue=.9))
    return merge(parts)


def lupine(rng, h=.36, hi=False):
    """보랏빛 꽃대: 나선으로 돌아 올라가는 작은 꽃송이."""
    az = rng.uniform(0, 6.28); path = bent(h, h * rng.uniform(.02, .16), az, 14); parts = [tag(stem(path, .0024, .0010, 5), part=0, hue=0)]; N = 90 if hi else 46
    for i in range(N):
        s = .36 + .64 * (i / N); q = np.array([np.interp(s, np.linspace(0, 1, 14), path[:, k]) for k in range(3)]); a = i * 2.39996; g = (1 - (i / N)**2.2 * .82); r = .0085 * g + .0015
        p = petal(.0125 * g + .002, .0095 * g + .001, 1.0, (.55, 1.25), 5 if hi else 3, 5 if hi else 3, 'x'); R = rotm((0, 0, 1), a); parts.append(tag(place(p, R, q + R @ [r * .35, 0, 0]), part=1, hue=i / N)); p = petal(.0105 * g + .001, .0075 * g, .8, (-.25, .35), 3, 3, 'x'); parts.append(tag(place(p, R, q + R @ [r * .3, 0, -.001]), part=1, hue=min(1, i / N + .25)))
    for i in range(4):
        q = path[int(rng.uniform(.1, .4) * 13)]; a0 = rng.uniform(0, 6.28)
        for j in range(6): parts.append(tag(blade(.034, .0075, .5, a0 + (j - 2.5) * .5, 4, base=q + np.array([math.cos(a0), math.sin(a0), .3]) * .012, lean=1.0), part=0, hue=.4))
    return merge(parts)


def cosmos(rng, L=.026, h=.30, hi=False):
    """분홍 코스모스 모양 들꽃 (36쪽 오른쪽 아래)."""
    az = rng.uniform(0, 6.28); path = bent(h, h * .2, az, 9); parts = [tag(stem(path, .0013, .0009, 5), part=0, hue=0)]; M = frame_of(path, rng.uniform(.3, .9), az + 1.57); top = path[-1]
    for i in range(8):
        a = (i + rng.normal(0, .08)) / 8 * 6.283; p = petal(L, L * .74, .18, (.30 + .06 * (i % 2), -.12), 10 if hi else 5, 9 if hi else 5, 'cosmos', .02, .10); parts.append(tag(place((p[0] + [L * .05, 0, 0], *p[1:]), M @ rotm((0, 0, 1), a), top + M @ [0, 0, .0006 * (i % 2)]), part=1, hue=.3 + .4 * rng.random()))
    for i in range(30 if hi else 12): r = L * .17 * math.sqrt((i + .5) / (30 if hi else 12)); a = i * 2.4; parts.append(tag(place(ball(L * .045, 5, 4, 1.6), M, top + M @ [r * math.cos(a), r * math.sin(a), L * .05]), part=2, hue=.5))
    for i in range(6): parts.append(tag(blade(.05, .0016, .9, rng.uniform(0, 6.28), 4, base=path[int(rng.uniform(.15, .8) * 8)], lean=.6), part=0, hue=.5))
    return merge(parts)


def umbel(rng, h=.26):
    """흰 잔꽃이 우산처럼 모인 들꽃."""
    az = rng.uniform(0, 6.28); path = bent(h, h * .18, az, 7); parts = [tag(stem(path, .0014, .0010, 5), part=0, hue=0)]; top = path[-1]
    for i in range(15):
        r = .021 * math.sqrt((i + .5) / 15); a = i * 2.4; e = top + [r * math.cos(a), r * math.sin(a), .020 - 12 * r * r]; parts.append(tag(stem(np.linspace(top, e, 3), .0005, .0004, 3), part=0, hue=.3))
        for j in range(6): b = rng.uniform(0, 6.28); parts.append(tag(place(petal(.0058, .0050, .2, (.25, .0), 3, 3, 'x'), rotm((0, 0, 1), b), e + rng.normal(0, .0022, 3)), part=1, hue=rng.random()))
    return merge(parts)


def clump(rng, n=34, L=(.10, .24), w=.0042, spread=.045, seg=6):
    """풀 포기."""
    parts = []
    for i in range(n):
        a = rng.uniform(0, 6.28); r = spread * math.sqrt(rng.random()); parts.append(tag(blade(rng.uniform(*L), w * rng.uniform(.6, 1.25), rng.uniform(.25, 1.5), a + rng.normal(0, .7), seg, rng.normal(0, .6), base=(r * math.cos(a), r * math.sin(a), -.012), lean=rng.uniform(.02, .32)), part=0, hue=rng.random()))
    if rng.random() < .5:
        for i in range(3):                                   # 이삭
            a = rng.uniform(0, 6.28); p = bent(L[1] * rng.uniform(1.0, 1.35), .05, a, 7); parts.append(tag(stem(p, .0008, .0005, 3), part=0, hue=.95))
            for j in range(12): q = p[-1] - (p[-1] - p[-2]) * (j / 12) * 1.8; parts.append(tag(place(ball(.0016, 4, 4, 2.4), rotm((math.cos(j * 2.4), math.sin(j * 2.4), 0), .6), q), part=0, hue=.98))
    return merge(parts)


def rock(rng, r=.4, flat=.62, n=64):
    """모서리가 깎이고 층이 진 바위."""
    th = np.linspace(0, np.pi, n); ph = np.linspace(0, 2 * np.pi, n * 2, endpoint=False); P, T = np.meshgrid(ph, th); D = np.stack([np.sin(T) * np.cos(P), np.sin(T) * np.sin(P), -np.cos(T)], -1).reshape(-1, 3); s = np.full(len(D), 1.0)
    for i in range(22): v = rng.normal(size=3); v /= np.linalg.norm(v); d = D @ v; k = rng.uniform(.70, .96); s = np.minimum(s, np.where(d > .05, k / np.maximum(d, .05), 9))
    def n3(q, f, sd): return perlin(q[:, 0] * f + q[:, 2] * f * .7 + sd, q[:, 1] * f - q[:, 2] * f * .6 + sd * 2, sd)[0]
    s = s * (1 + .10 * n3(D, 2.2, 3) + .05 * n3(D, 5.5, 5) + .022 * n3(D, 13, 7)); V = D * s[:, None] * r * [1.25, .95, flat]; V += D * (.012 * r * np.sin(V[:, 2:3] / r * 26 + 3 * n3(D, 2, 9)[:, None])); return V, grid_faces(n * 2, n, True), {}


# ---------------- 재질 ----------------
def attr(g, k): return S(g, g.node('ShaderNodeAttribute', attribute_name=k).outputs['Fac'], False)


def plant_mat(name, leaf=((.052, .130, .013), (.275, .400, .052)), pet=((.8, .4, .02), (.95, .62, .05)), core=((.25, .08, .01), (.75, .36, .03)), trans=.5, base=None, wet=.42):
    """잎·꽃잎·꽃술을 한 재질로. 얇은 잎은 빛이 비친다."""
    m, g = material(name); t, u, pt, hue = (attr(g, k) for k in ('t', 'u', 'part', 'hue')); oi = g.node('ShaderNodeObjectInfo'); rn = S(g, oi.outputs['Random'], False); P = g.n('ShaderNodeNewGeometry', out='Position', vec=True)
    dry = g.smooth(g.noise(P, .55, 3, .6), .50, .74); lf = g.mixc(g.clamp(t * .75 + hue * .30 + (rn - .5) * .35), leaf[0], leaf[1]); lf = g.mixc(g.clamp(dry * .5 + g.smooth(hue, .86, .95) * .7), lf, (.33, .27, .075)); lf = g.vm('SCALE', lf, scale=1.12 - g.exp(u * u * -16.0) * .22)
    pc = g.mixc(g.clamp(t * .8 + hue * .3), pet[0], pet[1]); pc = g.vm('SCALE', pc, scale=.94 + .06 * g.m('COSINE', u * 22.0))
    if base: pc = g.mixc(g.smooth(t, .05, .42), base, pc)
    c = g.mixc(g.smooth(pt, .4, .6), lf, pc); c = g.mixc(g.smooth(pt, 1.4, 1.6), c, g.mixc(hue, core[0], core[1]))
    nd = g.node('ShaderNodeBsdfPrincipled'); g.link(c, nd.inputs['Base Color']); nd.inputs['Roughness'].default_value = wet; nd.inputs['Specular IOR Level'].default_value = .45
    tr = g.n('ShaderNodeBsdfTranslucent', {0: g.vm('MULTIPLY', c, (1.35, 1.25, .75))}); finish(g, g.n('ShaderNodeMixShader', {0: trans * (1.0 - g.smooth(pt, 1.4, 1.6)), 1: nd.outputs[0], 2: tr})); return m


def rock_mat():
    m, g = material('바위'); P = g.n('ShaderNodeNewGeometry', out='Position', vec=True); N = g.n('ShaderNodeNewGeometry', out='Normal', vec=True); n = g.noise(P, 3.2, 8, .65); n2 = g.noise(P, 26, 6, .7); st = g.noise(P * (1, 1, 7), 3.0, 5, .6)
    c = g.ramp(n * .6 + st * .4, [(.32, (.085, .070, .060)), (.50, (.265, .205, .150)), (.68, (.46, .36, .25))]); c = g.mixc(g.smooth(n2, .56, .70) * .55, c, (.50, .46, .36))
    ms = g.smooth(N.xyz[2] + (n - .5) * 1.2 + (n2 - .5) * .4, .62, .98); c = g.mixc(ms * .85, c, g.mixc(n2, (.045, .075, .012), (.170, .200, .035)))
    finish(g, principled(g, c, .84, .3, bump(g, n * 1.5 + st * .8 + n2 * .5, .9, .06))); return m


def drop_mat():
    m, g = material('물방울'); gl = g.node('ShaderNodeBsdfPrincipled'); gl.inputs['Transmission Weight'].default_value = 1; gl.inputs['IOR'].default_value = 1.333; gl.inputs['Roughness'].default_value = 0; gl.inputs['Base Color'].default_value = (1, 1, 1, 1)
    lp = g.node('ShaderNodeLightPath'); tr = g.n('ShaderNodeBsdfTransparent', {0: (1, .99, .97)}); mx = g.n('ShaderNodeMixShader', {0: g.max(S(g, lp.outputs['Is Shadow Ray'], False), S(g, lp.outputs['Is Diffuse Ray'], False)), 1: gl.outputs[0], 2: tr}); out = g.node('ShaderNodeOutputMaterial'); g.link(mx, out.inputs[0]); return m


def mats():
    return dict(grass=plant_mat('풀', trans=.45), daisy=plant_mat('노란꽃', pet=((.90, .33, .008), (.95, .60, .035)), base=(.85, .22, .005)), lily=plant_mat('백합', pet=((.80, .80, .62), (.92, .90, .84)), core=((.55, .62, .25), (.55, .17, .02)), base=(.55, .66, .22)),
                lupine=plant_mat('보라꽃', pet=((.24, .07, .52), (.36, .17, .66))), cosmos=plant_mat('분홍꽃', pet=((.78, .13, .28), (.88, .34, .48)), core=((.70, .36, .03), (.90, .55, .06)), base=(.60, .05, .17)), umbel=plant_mat('흰잔꽃', pet=((.78, .78, .70), (.90, .89, .84)), trans=.3), rock=rock_mat(), drop=drop_mat())
