"""정면으로 편 원화 얼굴에서 머리카락·안경테·역광을 걷어 내고 표정 여섯 칸을 만든다.
칸 차례: 0 기본, 1 깜빡임, 2 놀람, 3 기쁨, 4 차분, 5 기도 (3열 x 2행)."""
import numpy as np, cv2, skia, sys, os
from faces import rectify, X0, X1, Z0, Z1
T = 1024; Q = T / 640
NAMES = ['base', 'blink', 'wonder', 'joy', 'calm', 'pray']
FACE = {
 'choeon': [(88, 270), (112, 200), (165, 130), (250, 80), (390, 80), (480, 130), (522, 200), (528, 300), (518, 420), (478, 495), (400, 548), (315, 560), (225, 520), (150, 455), (95, 360)],
 'hyu': [(118, 270), (150, 165), (210, 92), (430, 92), (495, 170), (512, 290), (502, 410), (450, 505), (370, 552), (290, 548), (225, 505), (180, 445), (135, 360)],
 'onwoo': [(140, 300), (150, 205), (230, 115), (300, 72), (420, 92), (478, 200), (488, 330), (466, 425), (390, 500), (310, 515), (240, 470), (190, 410), (160, 360)] }
SKIN = {'choeon': (247, 190, 150), 'hyu': (243, 182, 136), 'onwoo': (236, 171, 124)}
BLUSH = {'choeon': .42, 'hyu': .26, 'onwoo': .14}
NOSE = {'choeon': (.0225, .0150), 'hyu': (.0185, .0135), 'onwoo': (.0195, .0160)}
STY = {
 'choeon': dict(w=.0212, up=.0188, dn=.0046, tilt=.0036, iris=.0117, lash=1.0, lid=.0024, c=.0455, brow=.0054, browc=(70, 42, 34), mouth=(0, -.068, .044, .024)),
 'hyu': dict(w=.0190, up=.0158, dn=.0068, tilt=.0018, iris=.0110, lash=.45, lid=.0020, c=.0412, brow=.0058, browc=(58, 36, 30), mouth=(0, -.068, .037, .021)),
 'onwoo': dict(w=.0180, up=.0104, dn=.0050, tilt=.0050, iris=.0088, lash=.35, lid=.0021, c=.0370, brow=.0070, browc=(36, 32, 40), mouth=(0, -.0600, .039, .014)) }

def px(x, z): return ((x - X0) / (X1 - X0) * T, (Z1 - z) / (Z1 - Z0) * T)
K = T / (X1 - X0)
def fill(img, ok):
    img = img.astype(np.float32); out = np.where(ok[..., None], img, 0); have = ok.astype(np.float32); done = ok.copy()
    for s in (3, 6, 12, 24, 48, 96, 190):
        n = cv2.GaussianBlur(np.where(ok[..., None], img, 0), (0, 0), s); w = cv2.GaussianBlur(have, (0, 0), s); m = (~done) & (w > .06); out[m] = (n / np.maximum(w, 1e-4)[..., None])[m]; done |= m
    b = cv2.GaussianBlur(out, (0, 0), 7); f = cv2.GaussianBlur((~ok).astype(np.float32), (0, 0), 3)[..., None]
    return out * (1 - f) + b * f
def ell(cx, cz, rx, rz, soft=.25):
    x = np.linspace(X0, X1, T); z = np.linspace(Z1, Z0, T)[:, None]; k = np.sqrt(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2); return np.clip((1 + soft - k) / soft, 0, 1).astype(np.float32)

def clean(who):
    art, d = rectify(who, T); S = STY[who]; a = art.astype(np.float32); skin = np.array(SKIN[who], np.float32)
    poly = np.zeros((T, T), np.uint8); cv2.fillPoly(poly, [np.int32(np.array(FACE[who]) * Q)], 1)
    lum = a @ [.3, .59, .11]; ref = cv2.GaussianBlur(np.where(poly > 0, lum, 0), (0, 0), 40) / np.maximum(cv2.GaussianBlur(poly.astype(np.float32), (0, 0), 40), .01)
    bad = (lum < 150) | (a[..., 0] < 196) | (a[..., 0] - a[..., 2] < 30) | (lum > 236)
    bad |= (a[..., 0] < 215) & (np.linspace(Z1, Z0, T)[:, None] > .012)   # 이마 위 가는 머리카락
    bad = cv2.dilate(bad.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))) > 0
    eyes = ell(S['c'], .004, .034, .026, .05) + ell(-S['c'], .004, .034, .026, .05) > .5
    nose = ell(0, -.0325, *NOSE[who], .45); mouth = ell(*S['mouth'], .22)
    zz = np.linspace(Z1, Z0, T)[:, None]; bad |= np.broadcast_to(zz > .010, bad.shape)
    big = ell(S['mouth'][0], S['mouth'][1], S['mouth'][2] * 1.16, S['mouth'][3] * 1.30, .05) > .5
    ok = (poly > 0) & ~bad & ~eyes & ~big
    # 가장자리는 고른 살색으로 이어진다
    x = np.linspace(X0, X1, T); z = np.linspace(Z1, Z0, T)[:, None]; r = np.sqrt((x / .096) ** 2 + ((z + .012) / .116) ** 2); far = r > 1.0
    base = np.where(far[..., None], skin, a); s = fill(base, ok | far)
    # 원화의 한쪽 그늘은 누르고, 살색의 큰 흐름은 고르게 (빛은 게임이 준다)
    low = cv2.GaussianBlur(s, (0, 0), 60); blush = (ell(.060, -.036, .030, .022, 1.0) + ell(-.060, -.036, .030, .022, 1.0))[..., None]
    s = s + (skin - low) * .72; s = s * (1 - blush * BLUSH[who]) + np.array([248, 134, 112], np.float32) * blush * BLUSH[who]
    na = a; gain = cv2.GaussianBlur(s, (0, 0), 14) / np.maximum(cv2.GaussianBlur(na, (0, 0), 14), 1); nose3 = nose[..., None]
    s = s * (1 - nose3) + na * np.clip(gain, .9, 1.12) * nose3                 # 코는 원화 그대로 (좌우 평균)
    s = cv2.GaussianBlur(s, (0, 0), 1.0) if who != 'x' else s
    # 볼터치: 원화 색을 살리되 좌우를 고르게
    mir = s[:, ::-1]; side = np.clip(np.abs(np.linspace(-1, 1, T)) * 5 - .9, 0, 1)[None, :, None].astype(np.float32); s = s * (1 - side * .5) + mir * side * .5
    return s, a, mouth, d

def canvas(arr):
    rgba = np.dstack([np.clip(arr, 0, 255).astype(np.uint8), np.full(arr.shape[:2], 255, np.uint8)]).copy(); return skia.Surface(rgba, colorType=skia.kRGBA_8888_ColorType), rgba
def paint(color, a=1.0, w=None, blur=0, cap=True):
    p = skia.Paint(AntiAlias=True, Color=skia.Color(*[int(c) for c in color], int(255 * a)))
    if w is not None: p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(w * K); p.setStrokeCap(skia.Paint.kRound_Cap if cap else skia.Paint.kButt_Cap); p.setStrokeJoin(skia.Paint.kRound_Join)
    if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur * K))
    return p
def path(pts, close=False):
    """점들을 지나는 매끈한 곡선."""
    P = [np.array(px(*p)) for p in pts]; q = skia.Path(); q.moveTo(*P[0]); n = len(P)
    for i in range(n - 1 + (1 if close else 0)):
        p0, p1, p2, p3 = P[(i - 1) % n] if close or i else P[0], P[i % n], P[(i + 1) % n], P[(i + 2) % n] if close or i + 2 < n else P[-1]
        a, b = p1 + (p2 - p0) / 6, p2 - (p3 - p1) / 6; q.cubicTo(*a, *b, *p2)
    if close: q.close()
    return q
def brush(c, pts, w0, w1, w2, color, a=1.0, blur=0):
    """가늘게 시작해 굵어졌다 다시 가늘어지는 붓선."""
    from scipy.interpolate import CubicSpline
    P = np.array(pts, float); t = np.linspace(0, 1, len(P)); cs = CubicSpline(t, P); u = np.linspace(0, 1, 40); C = cs(u); N = cs(u, 1); N = np.stack([-N[:, 1], N[:, 0]], 1); N /= np.linalg.norm(N, axis=1)[:, None]
    w = np.interp(u, [0, .5, 1], [w0, w1, w2])[:, None] / 2; c.drawPath(path(np.vstack([C + N * w, (C - N * w)[::-1]]), True), paint(color, a, blur=blur))

def eye(c, S, side, mode, look=(0, 0)):
    """side=+1 인물의 왼눈. mode: open / wide / shut / happy."""
    cx, w, up, dn, tl = S['c'], S['w'], S['up'], S['dn'], S['tilt']
    if mode == 'wide': up, dn = up * 1.16, dn * 1.2
    P = lambda x, z: (side * (cx + x), z)
    inner, outer = (-w, -dn * .55), (w, tl * .75)
    U = [inner, (-w * .80, up * .50), (-w * .30, up * .96), (w * .25, up * .98), (w * .72, up * .60 + tl * .3), outer]
    L = [inner, (-w * .55, -dn * .98), (w * .05, -dn), (w * .58, -dn * .62), outer]
    lashc = (44, 24, 20) if S['lash'] < .9 else (52, 26, 20); warm = (176, 92, 62)
    if mode in ('shut', 'happy'):
        k = up * .62 if mode == 'happy' else -dn * .55; base = dn * .15 if mode == 'happy' else dn * .35
        A = [(-w * .98, base * (.2 if mode == 'happy' else 1) - .001), (-w * .5, base + k * .72), (0, base + k), (w * .5, base + k * .78), (w * 1.0, base * .3 + tl * .4)]
        brush(c, [P(x, z + .0012) for x, z in A], .004, .009, .004, warm, .35, .0020)
        brush(c, [P(*p) for p in A], .0010, S['lid'] * 1.7, .0014, lashc)
        for i in range(4 if S['lash'] > .5 else 2):
            t = .62 + .13 * i; x = np.interp(t, [0, .25, .5, .75, 1], [p[0] for p in A]); z = np.interp(t, [0, .25, .5, .75, 1], [p[1] for p in A]); l = .0050 * S['lash'] + .0016
            brush(c, [P(x, z), P(x + l * .5, z - l * .15 * (1 if mode == 'shut' else -1.5)), P(x + l, z - l * .55 * (1 if mode == 'shut' else -1.4))], .0014, .0010, .0003, lashc)
        return
    shape = path([P(*p) for p in U] + [P(*p) for p in L[::-1][1:-1]], True)
    # 눈두덩의 그늘
    brush(c, [P(x, z + .0045) for x, z in U], .004, .010, .005, warm, .30, .0028)
    brush(c, [P(x, z - .0030) for x, z in L], .003, .006, .003, (214, 120, 92), .32, .0022)
    c.save(); c.clipPath(shape, skia.ClipOp.kIntersect, True)
    c.drawPaint(paint((250, 244, 238)))
    ix, iz = look[0] * side + (-.0008), (up - dn) * .36 + look[1]; r = S['iris'] * (.96 if mode == 'wide' else 1); X, Y = px(*P(ix, iz)); R = r * K
    c.drawCircle(X, Y, R, skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeRadial((X, Y + R * .50), R * 1.25, [skia.Color(186, 108, 48), skia.Color(128, 66, 28), skia.Color(62, 28, 16)], [0, .48, 1])))
    c.drawCircle(X, Y, R, paint((38, 16, 10), .95, .0017)); c.drawCircle(X, Y, R * .47, paint((20, 9, 7)))
    c.drawOval(skia.Rect.MakeXYWH(X - R * .55, Y + R * .38, R * 1.1, R * .42), paint((222, 146, 72), .34, blur=.0009))
    # 윗눈꺼풀이 눈알에 드리운 그늘
    brush(c, [P(x, z - .0022) for x, z in U], .002, .0070, .003, (72, 38, 34), .50, .0016)
    c.drawCircle(X - R * .30, Y - R * .38, R * .27, paint((255, 255, 255))); c.drawCircle(X + R * .36, Y + R * .30, R * .13, paint((255, 238, 214), .85))
    c.restore()
    brush(c, [P(*p) for p in L], .0006, .0011, .0014, (122, 62, 44), .75)
    brush(c, [P(*p) for p in U], .0010, S['lid'] * 2.0, .0020, lashc)
    # 쌍꺼풀 선
    brush(c, [P(x * .96 + w * .02, z + .0052 + .0010 * (1 - abs(x) / w)) for x, z in U[1:]], .0003, .0012, .0008, (138, 72, 52), .75)
    for i, (x, z, l) in enumerate([(w * .30, up * .93, .7), (w * .55, up * .80, .85), (w * .76, up * .58, 1), (w * .92, up * .34, 1.05), (w * 1.0, tl * .55, 1)] if S['lash'] > .5 else [(w * .85, up * .42, .8), (w * .98, tl * .6, 1)]):
        l *= .0066 * max(S['lash'], .6); brush(c, [P(x, z), P(x + l * .55, z + l * .28), P(x + l * .95, z + l * .78)], .0019, .0012, .0003, lashc)
    if S['lash'] > .5:
        for t in (.45, .62, .78): x = -w + 2 * w * t; z = np.interp(t, [0, .25, .54, .81, 1], [p[1] for p in L]); brush(c, [P(x, z), P(x + .0008, z - .0014), P(x + .0016, z - .0028)], .0009, .0006, .0002, lashc, .7)

def brows(c, S, d, lift=0.0, tilt=0.0):
    pts = [d['biR'], (d['biR'] * .5 + d['bpR'] * .5) + [0, .0015], d['bpR'], (d['bpR'] + d['boR']) / 2 + [0, .0030], d['boR']]
    for s in (1, -1):
        A = [(s * p[0], p[1] - .0015 + lift + tilt * (p[0] - .04)) for p in pts]; b = S['brow']
        brush(c, A, b * .75, b * 1.35, b * .25, S['browc'], .28, .0014); brush(c, A, b * .55, b, b * .15, S['browc'], .82)
        for i in range(9):
            t = i / 9; j = min(3, int(t * 4)); q = np.array(A[j]) * (1 - (t * 4 - j)) + np.array(A[j + 1]) * (t * 4 - j); e = np.array(A[j + 1]) - np.array(A[j]); e = e / np.linalg.norm(e); brush(c, [tuple(q + [0, -b * .15]), tuple(q + e * .004 + [0, b * .18]), tuple(q + e * .0085 + [0, b * .22])], .0004, .0012, .0003, S['browc'], .5)

def mouth_calm(c, S, big=1.0):
    x, z, rx, rz = S['mouth']; w = rx * .58 * big; z = z + .003
    brush(c, [(-w, z + .0042), (-w * .5, z - .0012), (0, z - .0030), (w * .5, z - .0012), (w, z + .0042)], .0010, .0021, .0010, (150, 62, 48), .95)
    brush(c, [(-w * .55, z - .0052), (0, z - .0088), (w * .55, z - .0052)], .001, .0062, .001, (222, 112, 96), .50, .0013)
    for s in (1, -1): brush(c, [(s * w * .97, z + .0050), (s * (w + .0010), z + .0042), (s * (w + .0016), z + .0028)], .0003, .0014, .0003, (176, 84, 60), .5, .0004)
def mouth_o(c, S):
    x, z, rx, rz = S['mouth']; w, h = rx * .33, rz * .62; O = [(0, z + h), (w * .8, z + h * .55), (w, z - h * .1), (w * .62, z - h * .85), (0, z - h * 1.08), (-w * .62, z - h * .85), (-w, z - h * .1), (-w * .8, z + h * .55)]
    q = path(O, True); c.drawPath(q, paint((222, 112, 94), .85, .0044, blur=.0007)); c.drawPath(q, paint((86, 24, 22)))
    c.save(); c.clipPath(q, skia.ClipOp.kIntersect, True); c.drawOval(skia.Rect.MakeXYWH(*(np.array(px(-w * .8, z - h * .25))), w * 1.6 * K, h * 1.2 * K), paint((214, 96, 90), 1, blur=.0008)); c.drawRect(skia.Rect.MakeXYWH(*px(-w, z + h * 1.1), 2 * w * K, h * .42 * K), paint((250, 242, 232), .95, blur=.0005)); c.restore()

def build(who):
    s, a, mouth, d = clean(who); S = STY[who]; tiles = []
    own = a.copy()
    # 활짝 웃는 입: 온우는 원화가 다문 미소라, 같은 원화 속 휴의 입을 옮겨 온다
    if who == 'onwoo':
        b = rectify('hyu', T)[0].astype(np.float32); m = STY['hyu']['mouth']; dz = int((m[1] - S['mouth'][1]) * K) + 6; joyart = np.roll(b, dz, 0); jm = ell(0, S['mouth'][1] - .001, m[2], m[3], .24); gain = (s[int(px(0, -.085)[1]), T // 2] / np.maximum(joyart[int(px(0, -.085)[1]) + 6, T // 2], 1)); joyart = joyart * np.clip(gain, .85, 1.1)
    else: joyart, jm = a, mouth
    for n in NAMES:
        im = s.copy()
        if n in ('base', 'blink'): im = im * (1 - mouth[..., None]) + own * mouth[..., None]
        if n == 'joy': im = im * (1 - jm[..., None]) + joyart * jm[..., None]
        sf, arr = canvas(im)
        with sf as c:
            brows(c, S, d, dict(wonder=.0062, joy=.0030).get(n, 0), dict(wonder=.02, pray=-.08).get(n, 0))
            for side in (1, -1): eye(c, S, side, dict(base='open', blink='shut', wonder='wide', joy='happy', calm='open', pray='shut')[n], (0, 0))
            if n in ('calm', 'pray') : mouth_calm(c, S)
            if n == 'wonder': mouth_o(c, S)
        tiles.append(sf.toarray(colorType=skia.kRGBA_8888_ColorType)[..., :3])
    return tiles
def atlas(who, tile=512):
    t = [cv2.resize(x, (tile, tile), interpolation=cv2.INTER_AREA) for x in build(who)]; return np.vstack([np.hstack(t[:3]), np.hstack(t[3:])])
if __name__ == '__main__':
    out = os.environ.get('OUT', '/tmp')
    for w in sys.argv[1:] or MARKS: cv2.imwrite(f'{out}/face_{w}.png', atlas(w, 560)[..., ::-1])
