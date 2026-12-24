"""정지 그림 세 장의 구도. 영상 카메라와 따로 잡은 카메라이며 .blend 안에 모두 들어 있다."""
from common import *

#            크기          프레임  위치                 바라보는 점          렌즈  초점  조리개
SHOTS = {
    '표지':     ((3840, 2160), 268, (.75, -7.90, 1.46), (1.10, 60, 4.9), 21.0, 7.9, 9.0),
    '배경화면': ((3840, 2160), 244, (-7.2, -7.60, 2.10), (6.0, 60, 2.0), 22.0, 9.0, 9.0),
    '포스터':   ((2160, 3840), 274, (.20, -8.15, 1.62), (1.9, 60, 9.6), 30.0, 8.2, 9.0),
}
# 정지 그림마다 앞가지를 액자처럼 다시 놓는다: 이름 -> (위치, 크기)
BRANCH = {
    '표지': {'앞가지_왼쪽': ((-.92, -6.5, 2.02), .66), '앞가지_오른쪽': ((2.55, -6.4, 2.06), .66)},
    '배경화면': {},
    '포스터': {'앞가지_왼쪽': ((-1.55, -6.4, 2.86), .85), '앞가지_오른쪽': ((2.25, -6.3, 3.10), .85)},
}
HIDE = {'배경화면': ('폭포', '폭포물보라')}          # 가족의 머리와 겹치는 배경은 뺀다
FILE = {'표지': '표지_대표_3840x2160.png', '배경화면': '배경화면_16x9_3840x2160.png', '포스터': '포스터_9x16_2160x3840.png'}


def cameras(c):
    from scene import aim
    for n, (sz, f, loc, tgt, lens, foc, stop) in SHOTS.items():
        d = bpy.data.cameras.new(n + '_카메라'); o = bpy.data.objects.new(n + '_카메라', d); c.objects.link(o); aim(o, loc, tgt); d.sensor_width = 36; d.sensor_fit = 'HORIZONTAL'; d.lens = lens; d.clip_start, d.clip_end = .02, 40000; d.dof.use_dof = True; d.dof.focus_distance = foc; d.dof.aperture_fstop = stop


def flowers(M):
    """포스터 맨 앞을 채우는 꽃 (영상에는 나오지 않는다)."""
    import plants as PL, meadow, terrain
    r = np.random.default_rng(404); c = coll('09_정지컷꽃_포스터'); c.hide_render = True; c.hide_viewport = False
    for nm, parts, m, n, x, y, sc in (('p백합', [PL.lily(r, h=r.uniform(.34, .46), hi=True) for _ in range(4)], 'lily', 9, (-1.25, -.55), (-6.1, -5.2), (1.1, 1.35)), ('p들국화', [PL.daisy(r, L=.028, n=13, h=r.uniform(.20, .34), tilt=r.uniform(.4, .9), hi=True) for _ in range(5)], 'daisy', 34, (-1.0, 1.5), (-6.2, -4.9), (1.0, 1.45)), ('p보라꽃', [PL.lupine(r, r.uniform(.32, .48), True) for _ in range(4)], 'lupine', 26, (-1.5, 1.8), (-6.0, -4.5), (.9, 1.25)), ('p분홍꽃', [PL.cosmos(r, L=.028, h=r.uniform(.28, .42)) for _ in range(5)], 'cosmos', 26, (.65, 1.75), (-6.2, -4.9), (1.0, 1.4)), ('p흰잔꽃', [PL.umbel(r, r.uniform(.2, .32)) for _ in range(4)], 'umbel', 24, (-1.3, 1.6), (-6.2, -4.7), (1.0, 1.3))):
        L = meadow.library(nm + '_원본', parts, [M[m]]); X = r.uniform(*x, n); Y = r.uniform(*y, n); meadow.scatter(nm, np.c_[X, Y, terrain.height(X, Y) - .008], r.integers(0, len(parts), n), r.uniform(*sc, n), c, L, .6, r, .10)


def apply(sc, n):
    """장면을 정지 그림 n 의 카메라·시각으로 맞춘다. (가로, 세로) 를 돌려준다."""
    sc.camera = bpy.data.objects[n + '_카메라']; c = bpy.data.collections.get('09_정지컷꽃_' + n)
    if c: c.hide_render = False
    for k, (loc, k_) in BRANCH[n].items(): o = bpy.data.objects[k]; o.location = loc; o.scale = (k_,) * 3
    for k in HIDE.get(n, ()): bpy.data.objects[k].hide_render = True
    sc.frame_set(SHOTS[n][1]); return SHOTS[n][0]
