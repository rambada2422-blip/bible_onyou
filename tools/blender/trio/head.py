"""머리 조각: 두개골, 볼, 코, 귀, 목. 원점은 두 눈 사이. 얼굴 그림(facetex)과 같은 좌표를 쓴다."""
import numpy as np
from sdfkit import *
SKINL, EARL, NECKL = 1, 2, 3
HEAD = {
 # jaw: 턱 폭, chin: 턱 끝, cheek: 볼 부풀기
 'choeon': dict(skull=((0, .040, .044), (.0960, .1080, .1000)), face=((0, -.008, -.030), (.0850, .0860, .0830)), cheek=(.044, -.052, -.038, .034), chin=(0, -.066, -.1000, .0180), nose=(-.0200, -.0945, .0082, .0062), ear=(.0935, .018, -.024, .034, .021), neck=.034, lip=(-.068, .028)),
 'hyu': dict(skull=((0, .040, .048), (.0920, .1070, .1010)), face=((0, -.006, -.036), (.0800, .0840, .0820)), cheek=(.041, -.050, -.044, .034), chin=(0, -.066, -.1000, .0190), nose=(-.0235, -.0955, .0086, .0062), ear=(.0850, .018, -.028, .035, .021), neck=.036, lip=(-.068, .024)),
 'onwoo': dict(skull=((0, .038, .044), (.0850, .1010, .0960)), face=((0, -.006, -.030), (.0735, .0800, .0740)), cheek=(.037, -.048, -.036, .030), chin=(0, -.0640, -.0880, .0190), nose=(-.0240, -.0950, .0084, .0060), ear=(.0785, .018, -.026, .034, .020), neck=.040, lip=(-.060, .025)) }

def head_field(who, vox=.0016, neck_to=(0, .034, -.21)):
    H = HEAD[who]; F = Field((-.125, -.125, neck_to[2] - .01), (.125, .165, .16), vox)
    pack(F, ellipsoid(*H['skull']), SKINL)
    pack(F, ellipsoid(*H['face']), SKINL, .045)
    cx, cy, cz, cr = H['cheek']
    for s in (1, -1): pack(F, ellipsoid((s * cx, cy, cz), (cr, cr * .92, cr * .86)), SKINL, .030)
    x, y, z, r = H['chin']; pack(F, ellipsoid((x, y, z), (r * 1.25, r, r * .95)), SKINL, .034)
    # 눈자리는 살짝 들어가고 눈알만큼 도톰하다
    for s in (1, -1):
        F.push(lambda X, Y, Z, s=s: -.0040 * np.exp(-((X - s * .040) / .026) ** 2 - ((Z - .002) / .017) ** 2) * (Y < -.02) + .0022 * np.exp(-((X - s * .042) / .017) ** 2 - ((Z - .004) / .012) ** 2) * (Y < -.02), (-.12, -.125, -.05), (.12, 0, .05))
    F.push(lambda X, Y, Z: .0022 * np.exp(-((np.abs(X) - .040) / .024) ** 2 - ((Z - .036) / .010) ** 2) * (Y < -.02), (-.12, -.125, 0), (.12, 0, .07))
    # 코
    nz, ny, nr, wr = H['nose']
    pack(F, cone((0, -.082, .004), (0, ny - .004, nz - .003), .0050, nr), SKINL, .020)
    for s in (1, -1): pack(F, ellipsoid((s * .0112, ny + .007, nz - .0095), (wr, wr * 1.1, wr * .85)), SKINL, .010)
    # 입술과 입가
    lz, lw = H['lip']
    F.push(lambda X, Y, Z: .0034 * np.exp(-(X / (lw * .72)) ** 2 - ((Z - lz) / .017) ** 2) * (Y < -.03) - .0020 * np.exp(-((np.abs(X) - lw * 1.18) / .008) ** 2 - ((Z - lz - .002) / .010) ** 2) * (Y < -.03) - .0022 * np.exp(-(X / .013) ** 2 - ((Z - lz + .024) / .006) ** 2) * (Y < -.03), (-.1, -.125, -.12), (.1, 0, -.02))
    # 귀
    ex, ey, ez, eh, ew = H['ear']
    for s in (1, -1):
        R = rot(.10, s * -.22, s * .98); e = ellipsoid((s * (ex + .010), ey, ez), (.0085, ew, eh), R); pack(F, e, EARL, .010)
        F.cut(*ellipsoid((s * (ex + .0165), ey - .0105, ez + .002), (.0085, ew * .62, eh * .66), R), k=.005)
        pack(F, ellipsoid((s * (ex + .003), ey - .013, ez - .007), (.0046, .0050, .0080)), EARL, .006)
    # 목
    pack(F, cone((0, .026, -.070), neck_to, H['neck'], H['neck'] * 1.08), NECKL, .022)
    F.push(lambda X, Y, Z: -.0025 * np.exp(-((Z + .118) / .012) ** 2) * (Y < .02), (-.08, -.1, -.16), (.08, .05, -.09))
    return F
def scalp(who):
    """머리카락을 심는 바탕 타원체 (중심, 반지름)."""
    c, r = HEAD[who]['skull']; return np.array(c), np.array(r)
