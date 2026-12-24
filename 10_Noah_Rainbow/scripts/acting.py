"""연기: 서 있는 자세, 호흡, 체중 이동, 시선, 손잡기. 프레임마다 뼈 회전을 계산해 키로 굽는다."""
import json
from common import *
import humans
from mathutils import Matrix, Vector, Quaternion

PAIRS = {'noah': ('noah_w', 1), 'shem': ('shem_w', 1), 'ham': ('ham_w', 150), 'japheth': ('japheth_w', 204)}   # 손을 맞잡는 때
HOLD_T = 26
SHIFT = {'noah': (-.02, .08)}                       # 두 어깨의 가운데에서 맞잡은 손까지의 보정(m)
REACH = {('ham_w', 'R'): .100}                    # 늘어뜨린 손이 몸에서 떨어진 거리(m): 바람에 부푼 치마가 손에 걸리지 않게 한다
ELBOW = {}                    # 팔꿈치를 바깥으로 벌리는 정도 (기본 .30)
SEP = .0285                  # 맞잡은 두 손바닥 사이의 절반 거리(m)
GRIPS = json.load(open(os.path.join(ASSETS, '손잡기.json'))) if os.path.exists(os.path.join(ASSETS, '손잡기.json')) else {}      # grip.py 가 구한 손가락 각도: 상대의 손에 닿되 파고들지 않는다
GRIP = Vector((.42, -.90, -.10)).normalized()       # 맞잡은 손바닥의 방향: 남편 손바닥은 뒤(카메라)와 아내 쪽, 아내 손바닥은 그 반대
#        골짜기를 보다가 (방위, 높이) -> 하늘을 올려다봄, 시작 프레임, 잠깐 돌아보는 구간(시작, 끝, 방위, 높이)
GAZE = {
    'shem': ((20, -3), (52, 15), 158, (200, 232, 74, -6)), 'shem_w': ((16, -5), (52, 17), 170, (206, 226, -62, 8)),
    'ham': ((24, -4), (56, 14), 152, None), 'ham_w': ((14, -4), (58, 18), 164, (184, 204, -58, 6)),
    'noah': ((22, -2), (66, 20), 146, None), 'noah_w': ((13, -4), (60, 17), 172, (224, 262, -64, 12)),
    'japheth': ((12, -4), (62, 15), 160, (214, 236, 78, -8)), 'japheth_w': ((22, -5), (60, 18), 168, None),
}


def ground(x, y):
    import terrain; return float(terrain.height(np.array([x]), np.array([y]))[0])


class Poser:
    def __init__(s, arm):
        s.arm = arm; s.b = arm.data.bones; s.rest = {b.name: b.matrix_local.copy() for b in s.b}; s.par = {b.name: b.parent.name if b.parent else None for b in s.b}
        s.order = [b.name for b in s.b]; s.reset()

    def reset(s): s.P, s.B = {}, {}

    def base(s, n):
        p = s.par[n]
        return s.pose(p) @ s.rest[p].inverted() @ s.rest[n] if p else s.rest[n].copy()

    def pose(s, n):
        if n not in s.P: s.P[n] = s.base(n)
        return s.P[n]

    def rot(s, n, R):
        """뼈 n 을 머리 끝을 중심으로 전역 회전 R 만큼 돌린다 (부모부터 차례로 부를 것)."""
        M = s.base(n); h = M.to_translation(); Q = Matrix.Translation(h) @ R.to_4x4() @ Matrix.Translation(-h) @ M
        s.P[n] = Q; s.B[n] = (M.inverted() @ Q).to_quaternion()

    def aim(s, n, d):
        M = s.base(n); y = M.to_3x3().col[1].normalized(); s.rot(n, y.rotation_difference(Vector(d).normalized()).to_matrix())

    def head(s, n): return s.pose(n).to_translation()


def rx(a): return Matrix.Rotation(rad(a), 3, 'X')
def ry(a): return Matrix.Rotation(rad(a), 3, 'Y')
def rz(a): return Matrix.Rotation(rad(a), 3, 'Z')


def wob(f, seed, per):
    """느린 불규칙 흔들림 (-1~1)."""
    t = f / FPS; return .6 * math.sin(6.283 * t / per + seed * 1.7) + .4 * math.sin(6.283 * t / (per * .618) + seed * 3.1)


def placement(key):
    sp = humans.PEOPLE[key]; return Matrix.Translation((sp['x'], sp['y'], ground(sp['x'], sp['y']) - .012)) @ Matrix.Rotation(rad(180 + sp['rot']), 4, 'Z')


def hold_point(a, b, J):
    """맞잡은 두 손바닥의 가운데. 남편이 팔을 편하게 늘어뜨린 높이에서, 두 어깨의 가운데 아래."""
    pa, pb = placement(a), placement(b); sa = pa @ Vector(J[a]['upperarm01.R'][0]); sb = pb @ Vector(J[b]['upperarm01.L'][0]); L = lambda k, sd, n, o: (Vector(J[k][n + sd][0]) - Vector(J[k][o + sd][0])).length
    arm = lambda k, sd: L(k, sd, 'wrist.', 'lowerarm01.') + L(k, sd, 'lowerarm01.', 'upperarm01.'); m = (sa + sb) / 2 + Vector((*SHIFT.get(a, (0, 0)), 0)); ha, hb = palm(J, a, 'R')[3], palm(J, b, 'L')[3]
    p = Vector((m.x, m.y - .015, sa.z - arm(a, 'R') * .955 - ha * .8))
    while (p + Vector((0, 0, ha * .85)) - sa).length > arm(a, 'R') * .985 or (p + Vector((0, 0, hb * .85)) - sb).length > arm(b, 'L') * .985: p.z += .004
    return p


def palm(J, k, sd):
    """쉬는 자세의 손: 손끝 방향 y, 손바닥 방향 n, 옆 방향, 손목에서 손바닥 가운데까지의 길이."""
    v = lambda n: Vector(J[k][n + '.' + sd][0]); w = v('wrist'); kn = (v('finger2-1') + v('finger3-1') + v('finger4-1') + v('finger5-1')) / 4; y = (kn - w).normalized(); c = v('finger2-1') - v('finger5-1'); n = y.cross(c).normalized(); n = -n if n.z > 0 else n; return y, n, y.cross(n), (kn - w).length * .86


def hand_to(ps, J, k, sd, y1, n1, w):
    """손끝이 y1, 손바닥이 n1 을 향하도록 돌린다. 비틀림의 절반은 아래팔이 나눠 갖는다."""
    y0, n0, z0, _ = palm(J, k, sd); y1 = Vector(y1).normalized(); n1 = Vector(n1); n1 = (n1 - y1 * n1.dot(y1)).normalized(); z1 = y1.cross(n1); A = Matrix((y0, n0, z0)).transposed(); B = Matrix((y1, n1, z1)).transposed(); W = 'wrist.' + sd; R = B @ A.transposed() @ ps.rest[W].to_3x3()
    q = lambda m: (R @ m.to_3x3().inverted()).to_quaternion(); f = 'lowerarm02.' + sd; ax = ps.base(f).to_3x3().col[1].normalized(); Q = q(ps.base(W)); t = 2 * math.atan2(Vector((Q.x, Q.y, Q.z)).dot(ax), Q.w); t = (t + math.pi) % (2 * math.pi) - math.pi
    ps.P.pop(W, None); ps.rot(f, Matrix.Rotation(t * .55 * w, 3, ax)); ps.rot(W, Quaternion().slerp(q(ps.base(W)), w).to_matrix())


def arm_solve(ps, J, sd, wrist, pole):
    """두 마디 팔: 어깨와 손목 자리로 팔꿈치를 구한다."""
    S = ps.head('upperarm01.' + sd); a = (Vector(J['lowerarm01.' + sd][0]) - Vector(J['upperarm01.' + sd][0])).length; b = (Vector(J['wrist.' + sd][0]) - Vector(J['lowerarm01.' + sd][0])).length
    d = wrist - S; L = min(d.length, (a + b) * .996); u = d.normalized(); x = (a * a - b * b + L * L) / (2 * L); h = math.sqrt(max(a * a - x * x, 1e-8)); p = (pole - u * pole.dot(u)).normalized()
    E = S + u * x + p * h; ps.aim('upperarm01.' + sd, E - S); ps.pose('upperarm02.' + sd); ps.aim('lowerarm01.' + sd, S + u * L - E); ps.pose('lowerarm02.' + sd)


def fingers(ps, J, sd, curl, thumb=.45, grip=0.0, own=None):
    """손가락: 벌어진 쉬는 자세를 모으고, 새끼손가락 쪽으로 갈수록 더 굽힌다. grip 1 = own 에 적힌 각도로 상대의 손을 감싸 쥔다."""
    v = lambda n: Vector(J[n + '.' + sd][0]); y0, n0, _, _ = palm({0: J}, 0, sd); G = lambda n: (ps.base(n) @ ps.rest[n].inverted()).to_3x3(); side = y0.cross(n0).normalized()                 # side 를 축으로 돌리면 손끝이 손바닥 쪽으로 굽는다
    mid = v('finger3-2') - v('finger3-1'); mid = (mid - n0 * mid.dot(n0)).normalized(); own = own or {}
    for q, m, e in (('2', .72, .85), ('3', .92, 0), ('4', 1.06, .85), ('5', 1.20, .9)):
        d = v(f'finger{q}-2') - v(f'finger{q}-1'); d = (d - n0 * d.dot(n0)).normalized(); s = math.atan2(d.cross(mid).dot(n0), d.dot(mid)) * e; o = own.get(q, (40, 50))
        for j, w, h in (('1', 1.0, o[0]), ('2', 1.25, o[1]), ('3', .75, o[1] * .6)):
            n = f'finger{q}-{j}.{sd}'; g = G(n); R = Matrix.Rotation(rad(curl * m * w * (1 - grip) + h * grip), 3, g @ side); ps.rot(n, R @ Matrix.Rotation(s, 3, g @ n0) if j == '1' else R)
    o = own.get('1', (.5, .3))
    for j, w in (('1', 1.0), ('2', .35), ('3', .5)):
        n = f'finger1-{j}.{sd}'; g = G(n); d = (v('finger1-3') - v('finger1-2')).normalized(); goal = (mid * (1 - .45 * grip) + n0 * (.10 + o[1] * grip)).normalized(); ax = d.cross(goal); t = d.angle(goal) * (thumb * (1 - grip) + o[0] * grip) * w; ps.rot(n, Matrix.Rotation(t, 3, (g @ ax).normalized()))


def pose_at(ps, key, f, J, settle=1.0):
    """프레임 f 의 자세. settle 0 = 옷을 입히는 벌린 자세, 1 = 연기 자세."""
    sp = humans.PEOPLE[key]; sd0 = (sum(map(ord, key)) % 17) * .9; Jk = J[key]; ps.reset(); inv = placement(key).inverted(); i3 = inv.to_3x3(); k = settle
    old = 1.0 if key in ('noah', 'noah_w') else 0.0; br = math.sin(6.283 * f / FPS / (3.5 + .5 * (sd0 % 1)) + sd0)
    sway = wob(f, sd0, 6.3) * 1.0 * k; nod = wob(f, sd0 + 5, 7.7) * .6 * k; g0, g1, t0, glance = GAZE[key]
    up = sstep(f, t0, t0 + 44); lift = up * (1 + .06 * wob(f, sd0 + 2, 5.1))
    ps.rot('spine05', ry(sway * .9)); ps.rot('spine04', ry(-sway * .5) @ rx(-1.2 * k * (1 + up) + .25 * br))
    ps.rot('spine03', rx((3.5 * old) * k - 1.2 * up + .3 * br)); ps.rot('spine02', rx(4.0 * old * k - 1.5 * up - .45 * br) @ rz(wob(f, sd0 + 9, 8.3) * 1.2 * k)); ps.rot('spine01', rx(3.0 * old * k - 1.8 * up - .5 * br))
    # 시선: 세계 좌표의 방위·높이 -> 몸 기준 회전으로 바꿔 목 네 마디에 나눈다
    az = g0[0] + (g1[0] - g0[0]) * lift + wob(f, sd0 + 3, 6.7) * 2.2; el = g0[1] + (g1[1] - g0[1]) * lift + wob(f, sd0 + 4, 5.3) * 1.0
    if glance: w = sstep(f, glance[0], glance[0] + 16) * (1 - sstep(f, glance[1] - 4, glance[1] + 16)); az += (glance[2] - az) * w * .8; el += (glance[3] - el) * w * .8
    yaw = -(az + sp['rot']); yaw = max(-66, min(66, yaw)) * k; el = el * k
    # 고개를 드는 회전은 돌아간 얼굴의 좌우축을 기준으로 한다
    acc = 0.0
    for n, w in (('neck01', .16), ('neck02', .18), ('neck03', .22), ('head', .44)):
        acc += w; ax = Vector((math.cos(rad(yaw * acc)), math.sin(rad(yaw * acc)), 0)); tilt = (wob(f, sd0 + 6, 7.1) * 1.5 + (4 if key.endswith('_w') else 0)) * w * k
        fw = Vector((math.sin(rad(yaw * acc)), -math.cos(rad(yaw * acc)), 0)); ps.rot(n, Matrix.Rotation(rad(-el * w), 3, ax) @ Matrix.Rotation(rad(tilt), 3, fw) @ rz(yaw * w))
    # 팔
    for sd in 'LR':
        sg = 1 if sd == 'L' else -1; ps.rot('clavicle.' + sd, ry(sg * (-.7 * br + 2.0 * k))); ps.pose('shoulder01.' + sd); S = ps.head('upperarm01.' + sd)
        full = (Vector(Jk['wrist.' + sd][0]) - Vector(Jk['lowerarm01.' + sd][0])).length + (Vector(Jk['lowerarm01.' + sd][0]) - Vector(Jk['upperarm01.' + sd][0])).length
        rest = S + Vector((sg * (REACH.get((key, sd), .062) + .008 * wob(f, sd0 + sg, 6.1)), -.055 + .014 * wob(f, sd0 + 7 * sg, 5.7), -full * .972)); tgt = rest; gp = 0
        for a, (b, t) in PAIRS.items():
            if (key == a and sd == 'R') or (key == b and sd == 'L'):
                gp = sstep(f, t, t + HOLD_T) if t > 1 else 1.0; hp = hold_point(a, b, J) + Vector((wob(f, 3, 6.0) * .006, wob(f, 8, 5.0) * .010, wob(f, 5, 4.4) * .005)); me = 1 if key == a else -1
                y1 = Vector((me * .50, .06, -.86)).normalized(); n1 = GRIP * me; n1 = (n1 - y1 * n1.dot(y1)).normalized(); ph = palm(J, key, sd)[3]; arc = math.sin(math.pi * gp) * .06; tgt = rest.lerp(inv @ (hp - n1 * SEP - y1 * ph + Vector((0, arc, arc * .5))), gp)
        A = Vector(Jk['wrist.' + sd][0]); tgt = A.lerp(tgt, k)
        arm_solve(ps, Jk, sd, tgt, Vector((sg * ELBOW.get((key, sd), .30), .9, -.1)))
        ry_, rn_ = Vector((-sg * .06, -.16, -1)).normalized(), Vector((-sg * .92, .30, 0)); y_, n_ = ry_, rn_
        if gp > 0: y_ = ry_.lerp(i3 @ y1, gp).normalized(); n_ = rn_.lerp(i3 @ n1, gp)
        hand_to(ps, J, key, sd, y_, n_, k); grip = sstep(gp, .55, 1.0); fingers(ps, Jk, sd, 17 * k, .45 * k, grip, GRIPS.get(key))
    # 다리: 한쪽 무릎을 살짝 풀고 발은 땅에 붙인다
    for sd in 'LR':
        sg = 1 if sd == 'L' else -1
        ps.rot('upperleg01.' + sd, ry(sg * 5.5 * k)); ps.pose('upperleg02.' + sd); ps.pose('lowerleg01.' + sd); ps.pose('lowerleg02.' + sd); ps.rot('foot.' + sd, ry(-sg * 5.5 * k) @ rz(sg * 4 * k))
    return ps.B


def bake(arm, key, J, frames, settle):
    """frames 마다 자세를 계산해 회전 키를 넣는다."""
    ps = Poser(arm); data = {}
    for f in frames:
        for n, q in pose_at(ps, key, f, J, settle(f)).items(): data.setdefault(n, []).append((f, q.copy()))
    act = bpy.data.actions.new(key + '_연기'); arm.animation_data_create()
    for n, ks in data.items():
        arm.pose.bones[n].rotation_mode = 'QUATERNION'; prev = None; arr = []
        for f, q in ks:
            if prev and prev.dot(q) < 0: q = -q
            prev = q; arr.append((f, *q))
        arr = np.array(arr)
        for i in range(4):
            fc = act.fcurves.new(f'pose.bones["{n}"].rotation_quaternion', index=i, action_group=n); fc.keyframe_points.add(len(arr)); fc.keyframe_points.foreach_set('co', arr[:, [0, i + 1]].ravel())
            fc.keyframe_points.foreach_set('interpolation', [1] * len(arr)); fc.update()
    arm.animation_data.action = act
    if hasattr(arm.animation_data, 'action_slot') and act.slots: arm.animation_data.action_slot = act.slots[0]
    hb = arm.pose.bones['head']; hb.scale = (1.06, 1.06, 1.06)
