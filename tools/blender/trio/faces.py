"""승인 원화(Onyou-Trio-1213.webp)의 얼굴을 좌표로 읽어 정면으로 편다.

원화는 고개를 기울이고 살짝 돌린 그림이다. 이목구비 좌표를 재서 좌우를 고르게 한 정면 좌표를 만들고,
얇은 판 보간(TPS)으로 원화의 살결·코·입 색을 그 자리에 옮긴다. 눈은 같은 색과 모양으로 다시 그려
깜빡임·놀람을 만들 수 있게 한다.
"""
import numpy as np, cv2, os
from scipy.interpolate import RBFInterpolator
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
ART = os.path.join(ROOT, 'docs/시안/BO-TRIO-1219/Onyou-Trio-1213.webp')
# 얼굴 그림 한 칸이 덮는 넓이 (m). 원점은 두 눈 사이, z는 위쪽.
X0, X1, Z0, Z1 = -.12, .12, -.142, .098
# 확대해서 잰 좌표: (배율, 왼쪽 위, m/확대px, 점들). L = 보는 사람의 왼쪽(인물의 오른쪽)
MARKS = {
 'choeon': dict(k=5, o=(195, 105), mm=.330, p=dict(
    eoL=(583, 640), eiL=(718, 625), etL=(660, 568), ebL=(655, 641), eiR=(853, 590), eoR=(987, 545), etR=(905, 503), ebR=(912, 592),
    boL=(570, 540), bpL=(625, 482), biL=(686, 492), biR=(805, 462), bpR=(870, 430), boR=(962, 465),
    nt=(815, 660), nwL=(755, 695), nwR=(868, 685), nb=(812, 712), mL=(737, 790), mR=(943, 742), ut=(848, 748), lb=(866, 845), ch=(860, 955), jL=(640, 885), jR=(1040, 850), cL=(552, 660), cR=(1085, 580))),
 'hyu': dict(k=6, o=(610, 35), mm=.2807, p=dict(
    eoL=(498, 700), eiL=(648, 690), etL=(588, 643), ebL=(585, 727), eiR=(800, 640), eoR=(925, 625), etR=(860, 580), ebR=(862, 668),
    boL=(470, 610), bpL=(545, 545), biL=(608, 548), biR=(765, 505), bpR=(822, 485), boR=(905, 515),
    nt=(770, 745), nwL=(700, 785), nwR=(818, 765), nb=(765, 802), mL=(688, 908), mR=(882, 860), ut=(790, 850), lb=(802, 940), ch=(795, 1078), jL=(540, 975), jR=(965, 985), cL=(440, 740), cR=(1005, 690))),
 'onwoo': dict(k=7, o=(1085, 0), mm=.2429, p=dict(
    eoL=(492, 718), eiL=(642, 682), etL=(590, 645), ebL=(578, 713), eiR=(788, 628), eoR=(925, 570), etR=(860, 548), ebR=(852, 623),
    boL=(455, 632), bpL=(530, 570), biL=(603, 575), biR=(708, 535), bpR=(830, 468), boR=(932, 487),
    nt=(760, 745), nwL=(685, 795), nwR=(822, 780), nb=(755, 812), mL=(675, 903), mR=(915, 820), ut=(790, 868), lb=(797, 912), ch=(800, 1078), jL=(560, 985), jR=(1010, 935), cL=(455, 740), cR=(1062, 650))),
}
PAIRS = [('eoL', 'eoR'), ('eiL', 'eiR'), ('etL', 'etR'), ('ebL', 'ebR'), ('boL', 'boR'), ('bpL', 'bpR'), ('biL', 'biR'), ('nwL', 'nwR'), ('mL', 'mR'), ('jL', 'jR'), ('cL', 'cR')]

def landmarks(who, level=1.0):
    """원화 좌표(px)와 좌우를 고르게 편 정면 좌표(m)."""
    M = MARKS[who]; src = {n: np.array(p, float) / M['k'] + M['o'] for n, p in M['p'].items()}
    eL, eR = [(src['eo' + s] + src['ei' + s]) / 2 for s in 'LR']; mid = (eL + eR) / 2; a = np.arctan2(*(eR - eL)[::-1]); c, s = np.cos(-a), np.sin(-a); mm = M['mm'] * M['k'] / 1000
    loc = {n: np.array([(c * (p - mid)[0] - s * (p - mid)[1]) * mm, -(s * (p - mid)[0] + c * (p - mid)[1]) * mm]) for n, p in src.items()}
    dst = dict(loc)
    for l, r in PAIRS:
        w = (loc[r][0] - loc[l][0]) / 2; z = (loc[r][1] + loc[l][1]) / 2; dst[l], dst[r] = np.array([-w, z]), np.array([w, z])
    for n in ('nt', 'nb', 'ut', 'lb', 'ch'): dst[n] = np.array([0, loc[n][1]])
    return src, dst

def rectify(who, size=1024):
    art = cv2.imread(ART, cv2.IMREAD_COLOR)[..., ::-1]
    src, dst = landmarks(who); names = list(src); D = np.array([dst[n] for n in names]); S = np.array([src[n] for n in names])
    g = 129; xs, zs = np.linspace(X0, X1, g), np.linspace(Z1, Z0, g); G = np.stack(np.meshgrid(xs, zs), -1).reshape(-1, 2)
    f = RBFInterpolator(D, S, kernel='thin_plate_spline', smoothing=1e-9); m = f(G).reshape(g, g, 2).astype(np.float32); m = cv2.resize(m, (size, size), interpolation=cv2.INTER_CUBIC)
    return cv2.remap(art, m[..., 0], m[..., 1], cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE), dst

if __name__ == '__main__':
    out = os.environ.get('OUT', '/tmp'); row = []
    for w in MARKS:
        im, d = rectify(w, 640); row.append(im); print(w, {k: (round(float(a[0]), 4), round(float(a[1]), 4)) for k, a in d.items() if k[-1] != 'L'})
    cv2.imwrite(out + '/rect.png', np.hstack(row)[..., ::-1])
