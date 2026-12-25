"""정지 그림 세 장의 구도. 영상 카메라와 따로 잡은 카메라이며 .blend 안에 모두 들어 있다."""
from common import *

#            크기          프레임  위치                 바라보는 점          렌즈  초점  조리개
SHOTS = {
    '표지':     ((3840, 2160), 268, (.75, -7.90, 1.46), (1.10, 60, 4.9), 21.0, 7.9, 9.0),
    '배경화면': ((3840, 2160), 244, (-7.2, -7.60, 2.36), (6.0, 60, .7), 22.0, 9.0, 9.0),
    '포스터':   ((2160, 3840), 274, (-1.50, -6.55, 1.66), (.30, 60, 8.0), 31.0, 6.7, 9.0),
}
# 정지 그림마다 앞가지를 액자처럼 다시 놓는다: 이름 -> (위치, 크기)
BRANCH = {
    '표지': {'앞가지_왼쪽': ((-.92, -6.5, 2.02), .66), '앞가지_오른쪽': ((2.55, -6.4, 2.06), .66)},
    '배경화면': {},
    '포스터': {'앞가지_왼쪽': ((-3.20, -4.8, 2.90), .85), '앞가지_오른쪽': ((.62, -4.7, 3.14), .85)},
}
HIDE = {'배경화면': ('폭포', '폭포물보라', '폭포개울'), '포스터': ('폭포', '폭포물보라', '폭포개울')}          # 가족의 머리와 겹치거나 화면 끝에 조각만 걸리는 배경은 뺀다
SHIFT = {'배경화면': {'노아의 아내_뼈대': (0, -.045, 0)}, '표지': {'바위_03': (0, 0, 4.8)}}          # (옆, 뒤, 회전) 노아에게 가려지는 아내를 조금 물러 세우고, 구멍이 눈처럼 보이는 바위를 돌려 놓는다
FILE = {'표지': '표지_대표_3840x2160.png', '배경화면': '배경화면_16x9_3840x2160.png', '포스터': '포스터_9x16_2160x3840.png'}


def cameras(c):
    from scene import aim
    for n, (sz, f, loc, tgt, lens, foc, stop) in SHOTS.items():
        d = bpy.data.cameras.new(n + '_카메라'); o = bpy.data.objects.new(n + '_카메라', d); c.objects.link(o); aim(o, loc, tgt); d.sensor_width = 36; d.sensor_fit = 'HORIZONTAL'; d.lens = lens; d.clip_start, d.clip_end = .02, 40000; d.dof.use_dof = True; d.dof.focus_distance = foc; d.dof.aperture_fstop = stop


def flowers(M):
    """정지 그림 세 장의 맨 앞을 채우는 꽃 (영상에는 나오지 않는다)."""
    import plants as PL, meadow, terrain
    #        꽃       포스터: 수, x 범위, y 범위          배경화면                                표지 (36쪽처럼 왼쪽 앞 백합, 오른쪽 앞 분홍꽃)
    plan = {'lily':   ((9,  (-2.95, -2.05), (-4.5, -3.7)),  (12, (-8.1, -7.1), (-2.3, -1.2)),    (11, (-2.75, -1.75), (-3.95, -3.2))),
            'daisy':  ((34, (-2.75, -.25), (-4.6, -3.3)),   (90, (-10.6, -2.4), (-2.4, -.2)),    (40, (-2.9, 4.2), (-3.95, -3.0))),
            'lupine': ((26, (-3.25, .05), (-4.4, -2.9)),    (80, (-11.0, -8.0), (-2.2, .4)),     (34, (-3.0, -1.2), (-3.9, -2.4))),
            'cosmos': ((26, (-1.10, .00), (-4.6, -3.3)),    (70, (-10.2, -6.6), (-2.4, -.4)),    (40, (2.5, 4.3), (-4.0, -2.9))),
            'umbel':  ((24, (-3.05, -.15), (-4.6, -3.1)),   (60, (-10.6, -2.4), (-2.4, -.2)),    (34, (-2.9, 4.2), (-3.95, -2.8)))}
    size = dict(lily=(1.1, 1.35), daisy=(1.0, 1.45), lupine=(.9, 1.25), cosmos=(1.0, 1.4), umbel=(1.0, 1.3))
    for q, shot in enumerate(('포스터', '배경화면', '표지')):
        r = np.random.default_rng(404 + q); c = coll('09_정지컷꽃_' + shot); c.hide_render = True; c.hide_viewport = False
        make = dict(lily=lambda: PL.lily(r, h=r.uniform(.34, .46), hi=True), daisy=lambda: PL.daisy(r, L=.028, n=13, h=r.uniform(.20, .34), tilt=r.uniform(.4, .9), hi=True), lupine=lambda: PL.lupine(r, r.uniform(.32, .48), True), cosmos=lambda: PL.cosmos(r, L=.028, h=r.uniform(.28, .42)), umbel=lambda: PL.umbel(r, r.uniform(.2, .32)))
        taken = {k: list(v) for k, v in meadow.TAKEN.items()}
        for k, both in plan.items():
            n, x, y = both[q]; nm = f'{shot}_{k}'; pt = [make[k]() for _ in range(5)]; L = meadow.library(nm + '_원본', pt, [M[k]]); X, Y = r.uniform(*x, n), r.uniform(*y, n); dry = np.hypot((X - terrain.PUDDLE[0]) / 2.0, (Y - terrain.PUDDLE[1]) / .95) > 1; dry &= (q != 1) | ~((X > -7.05) & (X < -4.7) & (Y < -.7)); X, Y = meadow.off_rocks(X[dry], Y[dry]); n = len(X); meadow.scatter(nm, np.c_[X, Y, terrain.height(X, Y) - .008], r.integers(0, 5, n), r.uniform(*size[k], n) * (1, 1.45, 1.1)[q], c, L, .6, r, .10, heads=(pt, taken))


def apply(sc, n):
    """장면을 정지 그림 n 의 카메라·시각으로 맞춘다. (가로, 세로) 를 돌려준다."""
    sc.camera = bpy.data.objects[n + '_카메라']; c = bpy.data.collections.get('09_정지컷꽃_' + n)
    if c: c.hide_render = False
    for k, (loc, k_) in BRANCH[n].items(): o = bpy.data.objects[k]; o.location = loc; o.scale = (k_,) * 3
    for k in HIDE.get(n, ()): bpy.data.objects[k].hide_render = True
    for k, (dx, dy, rz) in SHIFT.get(n, {}).items(): o = bpy.data.objects[k]; o.delta_location = (dx, dy, 0); o.delta_rotation_euler = (0, 0, rz)
    sc.frame_set(SHOTS[n][1]); return SHOTS[n][0]
