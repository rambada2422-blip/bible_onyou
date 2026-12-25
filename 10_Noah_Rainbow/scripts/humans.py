"""MPFB2(MakeHuman, CC0) 기본 인체로 노아 가족 여덟 명을 만든다. 얼굴·나이·체격은 docs/디자인기준.md 의 표를 따른다."""
import json, gzip, functools
from common import *
from mathutils import Vector, Matrix, Quaternion

MH = os.path.join(ASSETS, 'mpfb2_cc0')

# 왼쪽부터 36쪽 그림의 순서. x,y: 서는 자리(m), rot: 몸의 방향(도, 0=골짜기 쪽, +는 왼쪽)
PEOPLE = {
    'shem':     dict(ko='셈', g=1, age=.36, mus=.80, wt=.62, h=1.80, x=-3.56, y=0.13, rot=-24, skin=(.27, .138, .078), cloth=(.135, .152, .046), sleeve=0.8),
    'shem_w':   dict(ko='셈의 아내', g=0, age=.30, mus=.45, wt=.42, h=1.71, x=-3.02, y=-0.04, rot=-20, skin=(.40, .225, .135), cloth=(.020, .115, .125), scarf=(.62, .44, .245), sleeve=0.97, tg={'head/head-scale-vert-incr': .5, 'head/head-rectangular': .3}),
    'ham':      dict(ko='함', g=1, age=.34, mus=.92, wt=.60, h=1.74, x=-2.38, y=0.18, rot=-22, skin=(.235, .115, .062), cloth=(.230, .056, .034), sleeve=0.76, tg={'head/head-square': .5}),
    'ham_w':    dict(ko='함의 아내', g=0, age=.29, mus=.45, wt=.52, h=1.64, x=-1.87, y=0.0, rot=-24, skin=(.36, .190, .108), cloth=(.430, .250, .062), sleeve=0.95, sleeve_pin=dict(L=.4), tg={'head/head-round': .7}),
    'noah':     dict(ko='노아', g=1, age=.84, mus=.70, wt=.66, h=1.83, x=-1.18, y=-0.1, rot=-20, skin=(.33, .160, .092), cloth=(.640, .520, .345), mantle=(.036, .066, .128), sleeve=0.84,
                     tg={'nose/nose-hump-incr': .55, 'nose/nose-scale-depth-incr': .35, 'eyebrows/eyebrows-angle-down': .2}),
    'noah_w':   dict(ko='노아의 아내', g=0, age=.74, mus=.42, wt=.60, h=1.59, x=-0.60, y=-0.10, rot=-14, skin=(.37, .200, .122), cloth=(.320, .078, .046), scarf=(.560, .320, .080), sleeve=0.98, sleeve_pin=dict(L=.5, R=.4), tg={'head/head-round': .3}),
    'japheth':  dict(ko='야벳', g=1, age=.32, mus=.62, wt=.40, h=1.86, x=0.0, y=0.16, rot=-18, skin=(.28, .145, .082), cloth=(.130, .165, .220), sleeve=0.8, tg={'head/head-oval': .4}),
    'japheth_w': dict(ko='야벳의 아내', g=0, age=.29, mus=.42, wt=.42, h=1.60, x=0.53, y=-0.02, rot=-10, skin=(.42, .238, .148), cloth=(.150, .040, .072), scarf=(.420, .300, .420), sleeve=0.97, tg={'head/head-oval': .7}),
}
RACE = dict(caucasian=.58, african=.16, asian=.26)


@functools.lru_cache(None)
def base():
    V, F, grp, cur = [], [], {}, None; uvs, fuv = [], []
    for l in open(os.path.join(MH, 'base.obj')):
        if l.startswith('v '): V.append([float(t) for t in l.split()[1:4]])
        elif l.startswith('vt '): uvs.append([float(t) for t in l.split()[1:3]])
        elif l.startswith('g '): cur = l.split()[1]
        elif l.startswith('f '):
            q = [t.split('/') for t in l.split()[1:]]; F.append([int(t[0]) - 1 for t in q]); fuv.append([int(t[1]) - 1 for t in q])
            grp.setdefault(cur, []).append(len(F) - 1)
    return np.array(V), F, grp, np.array(uvs), fuv


@functools.lru_cache(None)
def target(path):
    f = os.path.join(MH, 'targets', path + '.target.gz'); D = np.zeros((19158, 3))
    for l in gzip.open(f, 'rt'):
        p = l.split()
        if len(p) == 4 and not l.startswith('#'): D[int(p[0])] = [float(t) for t in p[1:]]
    return D


def add(V, path, w):
    if abs(w) < 1e-4: return
    if not os.path.exists(os.path.join(MH, 'targets', path + '.target.gz')): print('타깃 없음', path); return
    V += w * target(path)


def body(sp):
    """나이·성별·근육·체중을 섞어 정점을 만들고 키를 맞춘다. 반환: m 단위, z 위쪽, -Y 를 바라봄."""
    V = base()[0].copy(); g = {'male': sp['g'], 'female': 1 - sp['g']}
    a = sp['age']; ages = {'young': 1 - (a - .25) / .75 if a > .25 else 1, 'old': max(0, (a - .25) / .75)}
    mu, wt = sp['mus'], sp['wt']
    mw = {'averagemuscle': 1 - abs(mu - .5) * 2, 'maxmuscle' if mu > .5 else 'minmuscle': abs(mu - .5) * 2}
    ww = {'averageweight': 1 - abs(wt - .5) * 2, 'maxweight' if wt > .5 else 'minweight': abs(wt - .5) * 2}
    for gn, gv in g.items():
        for an, av in ages.items():
            if gv * av < 1e-3: continue
            for r, rv in RACE.items(): add(V, f'macrodetails/{r}-{gn}-{an}', gv * av * rv)
            for m, mv in mw.items():
                for w, wv in ww.items(): add(V, f'macrodetails/universal-{gn}-{an}-{m}-{w}', gv * av * mv * wv)
                    
            add(V, f'macrodetails/proportions/{gn}-{an}-averagemuscle-averageweight-idealproportions', gv * av * .55)
    for k, w in sp.get('tg', {}).items(): add(V, k, w)
    for k, w in (('expression/caucasian/mouth-corner-puller', .45), ('expression/caucasian/mouth-elevation', .12), ('expression/caucasian/eyebrows-left-inner-up', .25), ('expression/caucasian/eyebrows-right-inner-up', .25)): add(V, k, w)
    V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1) * .1
    b = V[:13380]; s = sp['h'] / (b[:, 2].max() - b[:, 2].min()); V *= s; V[:, 2] -= V[:13380, 2].min(); return V


def joints(V):
    rig = json.load(open(os.path.join(MH, 'rig.default.json'))); rig = rig.get('bones', rig); _, F, grp, _, _ = base()
    def pos(d):
        st = d['strategy']
        if st == 'CUBE': return V[sorted({i for f in grp[d['cube_name']] for i in F[f]})].mean(0)
        if st == 'VERTEX': return V[d['vertex_index']]
        return V[d.get('vertex_indices') or d.get('vertices')].mean(0)
    return {k: (pos(b['head']), pos(b['tail']), b['parent'], b['roll']) for k, b in rig.items()}


SKIP = ('toe', 'levator', 'oculi', 'orbicularis', 'oris', 'risorius', 'temporalis', 'tongue', 'special', 'breast', 'metacarpal')


def armature(name, J, c):
    a = bpy.data.armatures.new(name + '_뼈대'); o = bpy.data.objects.new(name + '_뼈대', a); c.objects.link(o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT')
    for k, (h, t, p, r) in J.items():
        b = a.edit_bones.new(k); b.head = h; b.tail = t; b.roll = r
        if (Vector(t) - Vector(h)).length < 1e-4: b.tail = Vector(h) + Vector((0, 0, .01))
    for k, (h, t, p, r) in J.items():
        if p: a.edit_bones[k].parent = a.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); a.display_type = 'STICK'; return o


@functools.lru_cache(None)
def weights():
    return json.load(open(os.path.join(MH, 'weights.default.json')))['weights']


def make_body(key, c, mats):
    """몸 메시(피부 + 눈 + 속눈썹)와 뼈대를 만든다."""
    sp = PEOPLE[key]; V = body(sp); J = joints(V); arm = armature(sp['ko'], J, c)
    _, F, grp, uv, fuv = base(); parts = [('body', 0), ('helper-l-eye', 1), ('helper-r-eye', 1), ('helper-l-eyelashes-1', 2), ('helper-r-eyelashes-1', 2)]
    fi = [(f, m) for g_, m in parts for f in grp[g_]]; used = sorted({i for f, _ in fi for i in F[f]}); mp = {v: i for i, v in enumerate(used)}
    ob = mesh(sp['ko'] + '_몸', V[used], [[mp[i] for i in F[f]] for f, _ in fi], c, mats=mats, mat_idx=[m for _, m in fi])
    l = ob.data.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.array([uv[i] for f, _ in fi for i in fuv[f]], np.float32).ravel())
    for b, ws in weights().items():
        if b not in J: continue
        vg = ob.vertex_groups.new(name=b)
        for i, w in ws:
            if i in mp and w > 1e-3: vg.add([mp[i]], w, 'REPLACE')
    # 눈동자용 거리 (눈 중심축에서 떨어진 정도)
    d = np.ones(len(used), np.float32)
    for sd in 'LR':
        e = V[[i for f in grp[f'helper-{sd.lower()}-eye'] for i in F[f]]].mean(0)
        for i in range(len(used)):
            if used[i] >= 13380 and (V[used[i]][0] > 0) == (sd == 'L'): q = V[used[i]] - e; d[i] = np.hypot(q[0], q[2]) if q[1] < 0 else .02
    ob.data.attributes.new('iris', 'FLOAT', 'POINT').data.foreach_set('value', d)
    md = ob.modifiers.new('뼈대', 'ARMATURE'); md.object = arm; ob.parent = arm
    return ob, arm, V, J
