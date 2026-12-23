"""세 친구 완성 제작기: 조각 → 채색 → 줄이기 → 굽기 → 뼈대 → 동작 → GLB·blend.
  OUT=<결과> /opt/prod/venv/bin/python make.py choeon [-photo]
"""
import sys, os, time, numpy as np, cv2, bpy, math
from mathutils import Matrix, Vector, Quaternion
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags
from bl import *
import body, head, facetex, hair, hair_styles, rig, props
from sdfkit import Noise, ss
who = sys.argv[1]; OUT = os.environ['OUT']; os.makedirs(OUT, exist_ok=True); T0 = time.time(); VOX = float(os.environ.get('VOX', .0025)); FPS = 24
def say(*a): print(f'[{time.time() - T0:5.1f}s]', *a, flush=True)
def adj(n, T):
    i = np.concatenate([T[:, 0], T[:, 1], T[:, 2]]); j = np.concatenate([T[:, 1], T[:, 2], T[:, 0]]); A = coo_matrix((np.ones(len(i), np.float32), (i, j)), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(np.float32); return A, diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
def normals(V, T):
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, T[:, k], f)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
LABN = {i: n for n, i in body.LAB.items()}
def base_color(L):
    P = np.zeros((40, 3), np.float32) + 200
    for n, i in body.LAB.items():
        k = max((q for q in body.PAL[who] if n.startswith(q)), key=len, default=None)
        if k: P[i] = body.PAL[who][k]
    return P[L]
def paint(V, T, L, N, info):
    """원화 같은 손그림 느낌: 천의 결, 닳은 모서리, 박음질, 접힌 그늘."""
    A, M = adj(len(V), T); C = base_color(L).copy(); nz = Noise(21); is_ = lambda *n: np.isin(L, [body.LAB[q] for q in n])
    cloth = is_('tee', 'tee_slv', 'coat', 'coat_slv', 'rib', 'rib_slv', 'pants', 'pants_leg', 'cuff', 'sock', 'pack', 'pack2', 'strap', 'hood', 'coat_pocket', 'pants_pocket', 'roll'); leather = is_('tread', 'boot', 'boot_trim', 'boot_toe', 'watch', 'sole'); skin = is_('skin_arm', 'skin_leg', 'hand', 'neck')
    S1 = V.copy()
    for _ in range(4): S1 = M @ S1
    S2 = S1.copy()
    for _ in range(14): S2 = M @ S2
    cav = np.clip(((V - S1) * N).sum(1) / .0011, -1, 1); big = np.clip(((V - S2) * N).sum(1) / .0040, -1, 1)
    n1, n2 = nz.fbm(*V.T, 9), nz.fbm(*V.T, 46); k = np.where(cloth, 1, np.where(leather, .8, .15)); g = 1 + k * (.085 * n1 + .055 * n2 + .20 * big + .13 * cav); C *= g[:, None]
    worn = np.clip(cav * 1.3 - .25 + .25 * n2, 0, 1) * np.where(is_('coat', 'coat_pocket', 'pants', 'pants_leg', 'pants_pocket', 'cuff', 'pack', 'pack2', 'boot', 'coat_slv'), .42, 0); C += (np.minimum(C * 1.35 + 34, 255) - C) * worn[:, None]
    # 박음질: 옷감 경계에서 7mm 안쪽의 점선
    fam = np.array([{'coat_slv': 'coat', 'pants_leg': 'pants', 'tee_slv': 'tee', 'rib_slv': 'rib'}.get(LABN.get(i, ''), LABN.get(i, '')) for i in range(40)]); u = {n: i for i, n in enumerate(sorted(set(fam)))}; f = np.array([u[a] for a in fam])[L]; E = (A @ np.eye(len(u), dtype=np.float32)[f] > 0).sum(1) > 1; hop = np.where(E, 0, 99); r = E.astype(np.float32)
    for h_ in range(1, 6): r = ((A @ r + r) > 0).astype(np.float32); hop = np.where((r > 0) & (hop == 99), h_, hop)
    dash = np.sin((V[:, 0] + V[:, 1] * .8) * 620) + np.sin(V[:, 2] * 640) > -.35; st = (hop == int(round(.0068 / VOX))) & dash & is_('coat', 'coat_pocket', 'pants', 'pants_leg', 'pants_pocket', 'cuff', 'pack', 'pack2', 'coat_slv', 'strap'); sc = np.where(is_('pants', 'pants_leg', 'pants_pocket', 'cuff')[:, None], C * 1.28 + 14, np.array(body.STITCH[who], np.float32)); st = np.clip(M @ st.astype(np.float32) * 1.7, 0, 1) * .36; C += (sc - C) * st[:, None]
    # 살결: 무릎·팔꿈치·손마디가 발그레하다
    J = info['J']; red = np.zeros(len(V))
    for n in 'LR':
        for p, s_, a in ((J['shin' + n] + [0, -.03, .0], .035, .55), (J['fore' + n] + [0, .02, 0], .030, .45), (J['fing' + n], .022, .5), (J['tip' + n], .030, .5)): red += a * np.exp(-((V - p) ** 2).sum(1) / s_ ** 2)
    C += (np.array([240, 138, 108]) - C) * (np.clip(red, 0, .6) * skin)[:, None]
    # 나침반과 시계
    q = info.get('compass')
    if q: d = (V - q['c']) @ q['R']; rr = np.hypot(d[:, 0], d[:, 1]) / q['r']; a = np.arctan2(d[:, 0], d[:, 1]); m = is_('compass'); star = rr < .20 + .44 * np.abs(np.cos(2 * a)) ** 7 * (np.abs(np.cos(a)) ** 2 > .02); ring = np.abs(rr - .66) < .045; C[m & star] = (168, 84, 34); C[m & ring] = (120, 86, 48)
    q = info.get('watch')
    if q: d = (V - q['c']) @ q['R']; rr = np.hypot(d[:, 0], d[:, 1]); m = is_('watch_face'); C[m & (rr < .0072)] = (150, 236, 214); C[m & (rr < .0036)] = (40, 120, 116)
    return np.clip(C, 0, 255)

def outward(V, T):
    return T if float((V[T[:, 0]] * np.cross(V[T[:, 1]], V[T[:, 2]])).sum()) > 0 else T[:, ::-1].copy()
def bake(lo, hi, kind, size, margin=10):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 4 if kind != 'AO' else 24; s.cycles.use_denoising = False; im = bpy.data.images.new('bake_' + kind, size, size, float_buffer=False); im.colorspace_settings.name = 'sRGB' if kind == 'EMIT' else 'Non-Color'; m = bpy.data.materials.new('bake'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; lo.data.materials.clear(); lo.data.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo; bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=.006, max_ray_distance=.016, margin=margin, normal_space='TANGENT'); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); return (np.clip(a.reshape(size, size, 4)[::-1, :, :3], 0, 1) * 255).astype(np.uint8)
def vertex_ao(o, n, dist=.12):
    o.data.attributes.new('ao', 'FLOAT_COLOR', 'POINT'); o.data.attributes.active_color = o.data.attributes['ao']; s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 9; s.world.light_settings.distance = dist; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); a = np.empty(n * 4, np.float32); o.data.attributes['ao'].data.foreach_get('color', a); return a.reshape(-1, 4)[:, 0]

fresh(); studio(); S = body.SPEC[who]; eye = S['eye']
# ---- 1. 몸 조각과 채색
F, info = body.build(who, VOX); V, T, L = F.mesh(); L = body.tidy(V, T, L); say('몸 조각', len(V)); N = normals(V, T)
hi = mesh('hi', V, T, col=np.ones((len(V), 3))); hi.data.materials.append(material('white', color=(255, 255, 255))); ao = vertex_ao(hi, len(V)); say('그늘 계산')
say('그늘', {n: round(float(ao[L == i].mean()), 2) for n, i in body.LAB.items() if (L == i).any() and n in ('hand', 'skin_arm', 'coat', 'tee', 'boot')}); keepf = ao[T].max(1) > .004; T = T[keepf]; used = np.unique(T); mp = np.full(len(V), -1); mp[used] = np.arange(len(used)); V, L, N, ao, T = V[used], L[used], N[used], ao[used], mp[T]
_, M_ = adj(len(V), T)
for _ in range(3): ao = M_ @ ao
C = paint(V, T, L, N, info); a = np.clip(ao, 0, 1)[:, None] ** .8; warm = np.array([.50, .40, .42]) + (1 - np.array([.50, .40, .42])) * a; C = np.clip(C * warm * 1.04, 0, 255); bpy.data.objects.remove(hi)
hi = mesh('hi', V, T, col=lin(C)); m = bpy.data.materials.new('emit'); m.use_nodes = True; nt = m.node_tree; e = nt.nodes.new('ShaderNodeEmission'); vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; nt.links.new(vc.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0].inputs[0]); hi.data.materials.append(m); say('채색')
kp = np.zeros(len(V)); inv = lambda *n: np.isin(L, [body.LAB[q] for q in n]); kp[inv('hand')] = .85; kp[inv('watch_face', 'compass', 'brass', 'button')] = .5; kp[inv('lace')] = .25
lv, lt = decimate(V, T, int(os.environ.get('TRI', 13000)), kp); say('줄이기', len(lv), len(lt)); tree = cKDTree(V); _, near = tree.query(lv)
lo = mesh('body', lv, lt); bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); bpy.context.view_layer.objects.active = lo; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0045, area_weight=.2); bpy.ops.object.mode_set(mode='OBJECT'); say('펼치기')
TEX = 1024; col = bake(lo, hi, 'EMIT', TEX); say('색 굽기'); nor = bake(lo, hi, 'NORMAL', TEX); say('주름 굽기'); bpy.data.objects.remove(hi)
weave = np.random.default_rng(3).normal(0, 1, (TEX, TEX)).astype(np.float32); weave = cv2.GaussianBlur(weave, (0, 0), .8); weave /= weave.std(); col = np.clip(col * (1 + .022 * weave[..., None]), 0, 255).astype(np.uint8)
lo.data.materials.clear(); lo.data.materials.append(material(who + '_body', image(who + '_body', col), image(who + '_body_n', nor, False), rough=.82, strength=1.0, spec=.2))
Wb = rig.weights(who, V, L, T)[near]
# ---- 2. 머리
f = head.head_field(who, .0018, (0, .020, -.21)); hv, ht, hl = f.mesh(); hn = normals(hv, ht); front = np.exp(-((hv[:, 0] / .07) ** 2 + ((hv[:, 2] + .035) / .06) ** 2)) * (hv[:, 1] < -.03); hkeep = np.clip(front * .55 + .5 * (hl == head.EARL), 0, 1); fv, ft = decimate(hv, ht, 3400, hkeep); _, q = cKDTree(hv).query(fv); uv = np.stack([(fv[:, 0] - facetex.X0) / (facetex.X1 - facetex.X0), (fv[:, 2] - facetex.Z0) / (facetex.Z1 - facetex.Z0)], 1); uv = np.clip(uv, .006, .994); uv[fv[:, 1] > .030] = [.03, .95]; uv = uv * [1 / 3, 1 / 2] + [0, .5]
at = f'{OUT}/atlas_{who}.png'; cv2.imwrite(at, facetex.atlas(who, 512)[..., ::-1]); atl = cv2.imread(at)[..., ::-1]; shade = np.ones((len(fv), 3)); under = ss(-.070, -.125, fv[:, 2]) * ss(-.075, -.02, fv[:, 1]); shade -= under[:, None] * np.array([.22, .34, .38]); up = ss(.055, .085, fv[:, 2]) * .25; shade -= up[:, None] * np.array([.6, 1, 1]) * .8
ho = mesh('head', fv + [0, 0, eye], ft, uv, col=shade); ho.data.normals_split_custom_set_from_vertices(hn[q].tolist()); ho.data.materials.append(material(who + '_face', image(who + '_face', atl), vcol=True, rough=.66, spec=.22)); say('머리', len(ft))
# ---- 3. 머리카락과 장식
hair.Hair.LOD = float(os.environ.get('HAIRLOD', .85)); hair.Hair.SIDES = 4; h = hair_styles.STYLES[who](); gv, gt, gu, gT, gN = h.arrays(); tone = gN * (.58 + .42 * np.clip(gT * 3, 0, 1)); inner = ss(.020, -.09, gv[:, 2]) * ss(.03, -.05, -gv[:, 1]) * 0
gu = gu * [1, -1] + [0, 1]; go = mesh('hair', gv + [0, 0, eye], gt, gu, tone[:, None].repeat(3, 1)); go.data.materials.append(material(who + '_hair', image(who + '_hair', hair.strand_texture(hair_styles.TONES[who])[::1]), vcol=True, rough=.52, spec=.4)); say('머리카락', len(gt))
HW = np.zeros((len(gv), len(rig.ORDER)), np.float32); ix = {b: i for i, b in enumerate(rig.ORDER)}; w = .95 * ss(.02, -.12, gv[:, 2]) if who == 'choeon' else .45 * ss(.45, 1, gT); s_ = ss(-.05, .05, gv[:, 0]); b_ = ss(.03, .11, gv[:, 1]); HW[:, ix['hairB']] = w * b_; HW[:, ix['hairL']] = w * (1 - b_) * s_; HW[:, ix['hairR']] = w * (1 - b_) * (1 - s_); HW[:, ix['head']] = 1 - w
FW = np.zeros((len(fv), len(rig.ORDER)), np.float32); k = ss(-.080, -.150, fv[:, 2]) * ss(-.060, -.01, fv[:, 1]); k2 = ss(-.155, -.20, fv[:, 2]); FW[:, ix['head']] = 1 - k; FW[:, ix['neck']] = k * (1 - k2); FW[:, ix['chest']] = k * k2
parts = [(lo, Wb), (ho, FW), (go, HW)]
acc = props.accessory(who, h)
if acc: av, at_, ac = acc; ao_ = mesh('acc', av + [0, 0, eye], at_, col=lin(ac)); ao_.data.materials.append(material(who + '_acc', vcol=True, rough=.35, spec=.5)); w = np.zeros((len(av), len(rig.ORDER)), np.float32); w[:, ix['head']] = 1; parts.append((ao_, w))
# ---- 4. 뼈대
sk = rig.skeleton(who); ad = bpy.data.armatures.new('rig'); arm = bpy.data.objects.new(who, ad); bpy.context.scene.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
root = ad.edit_bones.new('root'); root.head, root.tail = (0, 0, 0), (0, 0, .1)
for b in rig.ORDER: eb = ad.edit_bones.new(b); eb.head, eb.tail = Vector(sk[b][0]), Vector(sk[b][1]); eb.parent = ad.edit_bones[rig.PAR[b]] if rig.PAR[b] else root
bpy.ops.object.mode_set(mode='OBJECT'); rest = {b: np.array(ad.bones[b].matrix_local.to_3x3()) for b in rig.ORDER}
def bind(o, W):
    for i, b in enumerate(rig.ORDER):
        g = np.nonzero(W[:, i] > 0)[0]
        if not len(g): continue
        vg = o.vertex_groups.new(name=b); qs = np.round(W[g, i] * 64).astype(int)
        for q_ in np.unique(qs):
            if q_: vg.add(g[qs == q_].tolist(), q_ / 64, 'REPLACE')
    md = o.modifiers.new('rig', 'ARMATURE'); md.object = arm; o.parent = arm
for o, W in parts: bind(o, W)
bpy.ops.object.select_all(action='DESELECT')
for o, _ in parts: o.select_set(True)
bpy.context.view_layer.objects.active = lo; bpy.ops.object.join(); lo.name = who + '_mesh'; say('뼈대 붙이기')
# ---- 5. 손에 드는 물건: 원화 자세의 손에 맞춰 만들고 쉬는 자세로 되돌린다
P0 = rig.Pose(sk, who); rig.pose(P0, 0); prop_objs = []
for name, bone, pv, pt, pc in props.held(who, P0): rv = sk[bone][0] + (pv - P0.P[bone]) @ P0.G[bone]; po = mesh('prop_' + name, rv, pt, col=lin(pc)); po.data.materials.append(bpy.data.materials.get(who + '_prop') or material(who + '_prop', vcol=True, rough=.5, spec=.4)); w = np.zeros((len(rv), len(rig.ORDER)), np.float32); w[:, ix[bone]] = 1; bind(po, w); prop_objs.append(po)
# ---- 6. 동작
bpy.context.scene.render.fps = FPS
for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
ad_ = arm.animation_data_create(); Rh = rest['hips']; acts = {}
for name, (fn, sec) in rig.CLIPS.items():
    n = max(8, int(round(sec * FPS))); act = bpy.data.actions.new(name); act.use_fake_user = True; ad_.action = act; prev = {}
    for i in range(n + 1):
        p = rig.Pose(sk, who); fn(p, i / n if name not in ('idle', 'walk', 'run', 'push', 'pose') else (i % n) / n); B = p.basis(rest)
        for b in rig.ORDER:
            q = Matrix(B[b].tolist()).to_quaternion(); q = -q if b in prev and prev[b].dot(q) < 0 else q; prev[b] = q; pb = arm.pose.bones[b]; pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=i)
        arm.pose.bones['hips'].location = Vector(Rh.T @ p.root); arm.pose.bones['hips'].keyframe_insert('location', frame=i)
    acts[name] = (act, n)
say('동작', len(acts)); ad_.action = None
for name, (act, n) in acts.items(): tr = ad_.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act); st.name = name; tr.mute = True
def show(name, frame):
    act = acts[name][0]; ad_.action = act; ad_.action_slot = act.slots[0]; bpy.context.scene.frame_set(frame)
def expr(name):
    i = facetex.NAMES.index(name); d = lo.data.uv_layers[0].data
    mi = [k for k, m in enumerate(lo.data.materials) if m and m.name.endswith('_face')][0]; u = np.empty(len(d) * 2, np.float32); d.foreach_get('uv', u); u = u.reshape(-1, 2); pm = np.empty(len(lo.data.polygons), np.int32); lo.data.polygons.foreach_get('material_index', pm); ls = np.empty(len(pm), np.int32); lo.data.polygons.foreach_get('loop_start', ls); m = np.zeros(len(u), bool)
    for k in range(3): m[ls[pm == mi] + k] = True
    base = u[m] % [1 / 3, 1 / 2]; u[m] = base + [i % 3 / 3, .5 - (i // 3) * .5]; d.foreach_set('uv', u.ravel()); lo.data.update()
# ---- 7. 내보내기
ad_.action = None
for pb in arm.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
bpy.ops.object.select_all(action='DESELECT')
for o in [arm, lo] + prop_objs: o.select_set(True)
glb = f'{OUT}/{who}.glb'; bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True, export_image_format='WEBP' if os.environ.get('WEBP') else 'JPEG', export_jpeg_quality=88, export_yup=True, export_skins=True, export_influence_nb=4, export_vertex_color='MATERIAL', export_extras=False, export_def_bones=False)
say('GLB', round(os.path.getsize(glb) / 1e6, 2), 'MB'); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{who}.blend', compress=True); say('blend', round(os.path.getsize(f'{OUT}/{who}.blend') / 1e6, 2), 'MB'); tri = sum(len(o.data.loop_triangles) or len(o.data.polygons) for o in [lo] + prop_objs); say('삼각형', tri)
# ---- 8. 사진
if '-photo' in sys.argv or '-clips' in sys.argv:
    for o in prop_objs: o.hide_render = True
    H = S['H']
    def tile(pathn, a, size, sm=12, dist=6, w=1.10, cz=.5): a = np.radians(a); shoot(pathn, (np.sin(a) * dist, -np.cos(a) * dist, .80 + .12 * H), (0, 0, H * cz), size, 50, sm, ortho=H * w)
    if '-photo' in sys.argv:
        show('idle', 0)
        for n, a in (('front', 0), ('45', 42), ('side', 90), ('back', 180)): tile(f'{OUT}/{who}_{n}.png', a, (640, 960), 24)
        for o in prop_objs: o.hide_render = False
        show('pose', 0); tile(f'{OUT}/{who}_pose.png', 0, (640, 960), 32); a = np.radians(4); shoot(f'{OUT}/{who}_face_close.png', (.35, -5, eye + .1), (0.02, 0, eye - .02), (800, 800), 50, 24, ortho=.52); say('사진')
        for o in prop_objs: o.hide_render = True
    if '-clips' in sys.argv:
        rows = []; EX = dict(jump='joy', wonder='wonder', joy='joy', pray='pray', lookup='wonder')
        for name, a in (('walk', 60), ('run', 60), ('jump', 35), ('wonder', 25), ('joy', 15), ('pray', 35), ('pickup', 50), ('wave', 15), ('push', 60), ('lookup', 25)):
            n = acts[name][1]; r = []; expr(EX.get(name, 'base'))
            for i in range(7): show(name, int(round(n * (i / 7 if name in ('walk', 'run', 'push') else i / 6)))); tile(f'{OUT}/_c_{who}.png', a, (230, 300), 5, w=1.32, cz=.56); r.append(cv2.imread(f'{OUT}/_c_{who}.png'))
            rows.append(np.hstack(r))
        cv2.imwrite(f'{OUT}/{who}_clips1.png', np.vstack(rows[:5])); cv2.imwrite(f'{OUT}/{who}_clips2.png', np.vstack(rows[5:])); say('동작 사진')
