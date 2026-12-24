"""연기: 서 있는 자세, 호흡, 체중 이동, 시선, 손잡기. 프레임마다 뼈 회전을 계산해 키로 굽는다."""
from common import *
import humans
from mathutils import Matrix, Vector, Quaternion

PAIRS = {'noah': ('noah_w', 1), 'shem': ('shem_w', 196), 'ham': ('ham_w', 178), 'japheth': ('japheth_w', 210)}   # 손을 맞잡는 때
HOLD_T = 26
LOWER = {'noah_w': .068}       # 키 차이가 큰 부부: 아내는 이만큼 낮은 곳에서 손을 옆으로 내밀어 잡는다 (m)
#        골짜기를 보다가 (방위, 높이) -> 하늘을 올려다봄, 시작 프레임, 잠깐 돌아보는 구간(시작, 끝, 방위, 높이)
GAZE = {
    'shem': ((20, -3), (47, 15), 158, (200, 232, 74, -6)), 'shem_w': ((16, -5), (44, 17), 170, (206, 226, -62, 8)),
    'ham': ((24, -4), (46, 14), 152, None), 'ham_w': ((14, -4), (43, 18), 164, (184, 204, -58, 6)),
    'noah': ((18, -2), (45, 19), 146, None), 'noah_w': ((26, -4), (42, 17), 172, (224, 262, -64, 12)),
    'japheth': ((12, -4), (40, 14), 160, (214, 236, 78, -8)), 'japheth_w': ((22, -5), (44, 18), 168, None),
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
    """두 사람 사이, 두 어깨의 가운데 아래."""
    pa, pb = placement(a), placement(b); sa = pa @ Vector(J[a]['upperarm01.R'][0]); sb = pb @ Vector(J[b]['upperarm01.L'][0]); m = (sa + sb) / 2
    drop = min(humans.PEOPLE[a]['h'], humans.PEOPLE[b]['h']); gz = (pa.translation.z + pb.translation.z) / 2
    p = Vector((m.x, m.y + .05, gz + drop * .455))
    def short(k, S, sd, sg):                                  # 팔이 모자라는 길이 (m)
        q = p + Vector((sg * .020, sg * .018, .086)); L = lambda n, o: (Vector(J[k][n + sd][0]) - Vector(J[k][o + sd][0])).length; return (q - S).length - (L('wrist.', 'lowerarm01.') + L('lowerarm01.', 'upperarm01.')) * .992
    lift = 0
    while max(short(a, sa, 'R', -1), short(b, sb, 'L', 1)) > 0 and lift < (.145 if b in LOWER else .20): p.z += .005; lift += .005
    return p


def arm_solve(ps, J, sd, wrist, pole):
    """두 마디 팔: 어깨와 손목 자리로 팔꿈치를 구한다."""
    S = ps.head('upperarm01.' + sd); a = (Vector(J['lowerarm01.' + sd][0]) - Vector(J['upperarm01.' + sd][0])).length; b = (Vector(J['wrist.' + sd][0]) - Vector(J['lowerarm01.' + sd][0])).length
    d = wrist - S; L = min(d.length, (a + b) * .996); u = d.normalized(); x = (a * a - b * b + L * L) / (2 * L); h = math.sqrt(max(a * a - x * x, 1e-8)); p = (pole - u * pole.dot(u)).normalized()
    E = S + u * x + p * h; ps.aim('upperarm01.' + sd, E - S); ps.pose('upperarm02.' + sd); ps.aim('lowerarm01.' + sd, S + u * L - E); ps.pose('lowerarm02.' + sd)


def fingers(ps, J, sd, curl, spread=1.0):
    k = np.array(J['finger2-1.' + sd][0]) - np.array(J['finger5-1.' + sd][0])
    for q, m in (('2', .8), ('3', 1.0), ('4', 1.1), ('5', 1.15)):
        for j, w in (('1', 1.0), ('2', 1.15), ('3', .8)):
            n = f'finger{q}-{j}.{sd}'; M = ps.base(n) @ ps.rest[n].inverted(); ax = (M.to_3x3() @ Vector(k)).normalized(); ps.rot(n, Matrix.Rotation(rad(-curl * m * w * (1 if sd == 'L' else -1)) * (-1 if sd == 'R' else 1), 3, ax))
    for j, w in (('1', .3), ('2', .7), ('3', .6)):
        n = f'finger1-{j}.{sd}'; M = ps.base(n) @ ps.rest[n].inverted(); ax = (M.to_3x3() @ Vector(k)).normalized(); ps.rot(n, Matrix.Rotation(rad(-curl * w), 3, ax))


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
        rest = S + Vector((sg * (.115 + .01 * wob(f, sd0 + sg, 6.1)), -.075 + .014 * wob(f, sd0 + 7 * sg, 5.7), -full * .965)); tgt = rest; curl = 17; gp = 0
        for a, (b, t) in PAIRS.items():
            if (key == a and sd == 'R') or (key == b and sd == 'L'):
                gp = sstep(f, t, t + HOLD_T) if t > 1 else 1.0; hp = hold_point(a, b, J) + Vector((wob(f, 3, 6.0) * .006, wob(f, 8, 5.0) * .008, wob(f, 5, 4.4) * .005))
                dz = LOWER.get(key, 0); side = dz * .45; off = Vector((-.020 if key == a else .020 + side, -.018 if key == a else .018 - side * .4, .086 - dz)); arc = math.sin(math.pi * gp) * .05
                tgt = rest.lerp(inv @ (hp + off + Vector((0, arc, arc * .6))), gp); curl = 17 + 30 * gp
        A = Vector(Jk['wrist.' + sd][0]); tgt = A.lerp(tgt, k); 
        arm_solve(ps, Jk, sd, tgt, Vector((sg * .35, .9, -.1)))
        M = ps.base('wrist.' + sd); y = M.to_3x3().col[1].normalized(); reach = min(1, LOWER.get(key, 0) / .068) * gp; want = Vector((sg * (-.05 + .60 * reach), -.10, -1 + .30 * reach)).normalized(); ps.rot('wrist.' + sd, Quaternion().slerp(y.rotation_difference(want), .85 * k).to_matrix()); fingers(ps, Jk, sd, curl * k)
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
