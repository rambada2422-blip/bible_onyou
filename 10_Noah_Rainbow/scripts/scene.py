"""장면 조립: python scene.py build [출력.blend]  -> 편집 가능한 .blend 저장"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from atmos import *
from scipy.interpolate import PchipInterpolator
import terrain, landmat, plants, trees, meadow, ark, clouds, stills

SUN_AZ, SUN_EL = 48.0, 20.0


def aim(o, loc, tgt, roll=0.0):
    from mathutils import Vector
    o.location = loc; q = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y'); e = q.to_euler(); o.rotation_euler = e; return e


# 프레임: 위치, 바라보는 점, 렌즈(mm), 초점거리(m), 조리개
def path():
    hx, hy = meadow.HERO; g0 = float(terrain.height(hx, hy)); G = lambda x, y: float(terrain.height(x, y))
    return [
        (1,   (hx - .030, hy - .143, g0 + .124), (hx - .025, hy + .000, g0 + .1410), 36.5, .118, 5.6),       # 풀잎 끝 물방울 접사
        (34,  (hx - .027, hy - .138, g0 + .124), (hx - .025, hy + .000, g0 + .1390), 36.5, .113, 5.6),
        (50,  (hx - .022, hy - .143, g0 + .125), (hx - .025, hy + .000, g0 + .1385), 37, .117, 5.6),       # 52: 물방울이 떨어진다
        (62,  (hx - .004, hy - .205, g0 + .146), (hx - .022, hy + .060, g0 + .1880), 43, .215, 5.0),       # 초점이 꽃으로 넘어간다
        (72,  (hx + .004, hy - .300, g0 + .200), (hx - .060, hy + .500, g0 + .270), 44, .330, 4.8),
        (84,  (hx - .02, hy - .42, g0 + .36), (hx - .32, hy + 3.0, g0 + .60), 41, 1.6, 5.0),
        (106, (.40, -8.05, g0 + .92), (-1.30, 0, 1.02), 35, 7.6, 5.6),
        (140, (.55, -8.30, g0 + 1.50), (-1.10, 1, 1.24), 31, 8.2, 7.0),
        (180, (.62, -8.35, g0 + 1.78), (-.30, 12, 1.10), 30, 8.4, 9.0),
        (216, (.70, -8.50, g0 + 1.88), (.75, 30, .60), 28.5, 8.8, 11.0),
        (252, (.85, -8.80, g0 + 1.98), (1.45, 60, -.95), 26.0, 9.3, 13.0),
        (288, (.95, -9.15, g0 + 2.05), (1.35, 60, -1.75), 24.6, 9.7, 13.0)]


def camera():
    c = bpy.data.cameras.new('카메라'); o = bpy.data.objects.new('카메라', c); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o; c.clip_start, c.clip_end = .008, 40000; c.dof.use_dof = True; c.sensor_width = 36
    K = path(); F = np.array([k[0] for k in K], float); arr = np.array([[*k[1], *k[2], k[3], math.log(k[4]), k[5]] for k in K]); sp = PchipInterpolator(F, arr); A = sp(np.arange(F0, F1 + 1))
    # 가속이 튀지 않도록 시간축으로 부드럽게 한 뒤 사람이 든 듯한 아주 작은 흔들림을 더한다
    from scipy.ndimage import gaussian_filter1d
    A = gaussian_filter1d(A, 5.0, axis=0, mode='nearest'); prev = None
    for i, f in enumerate(range(F0, F1 + 1)):
        loc, tgt = A[i, :3].copy(), A[i, 3:6].copy(); d = np.linalg.norm(tgt - loc); w = .0011 * min(d, 8) / (1 + .25 * d); tgt += w * np.array([math.sin(f * .061) + .5 * math.sin(f * .143 + 1), 0, .8 * math.sin(f * .079 + 2)]) * 2.2
        e = aim(o, loc, tgt)
        if prev is not None: e.make_compatible(prev); o.rotation_euler = e
        prev = e.copy(); c.lens = A[i, 6]; c.dof.focus_distance = math.exp(A[i, 7]); c.dof.aperture_fstop = A[i, 8]; o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f); c.keyframe_insert('lens', frame=f); c.dof.keyframe_insert('focus_distance', frame=f); c.dof.keyframe_insert('aperture_fstop', frame=f)
    c.dof.aperture_blades = 0; return o


def lights(c):
    def sun(n, az, el, e, col, ang): l = bpy.data.lights.new(n, 'SUN'); l.energy = e; l.color = col; l.angle = rad(ang); o = bpy.data.objects.new(n, l); c.objects.link(o); o.rotation_euler = (rad(90 - el), 0, rad(180 - az)); return l
    k = sun('해_주광', SUN_AZ, SUN_EL, 4.6, (1, .76, .48), 1.6)
    for f, v in ((1, 5.0), (92, 5.0), (132, 4.6), (176, 8.4), (288, 8.2)): k.energy = v; k.keyframe_insert('energy', frame=f)
    f = sun('하늘_보조광', 205, 32, 1.9, (1, .84, .66), 60); f.cycles.use_multiple_importance_sampling = True
    r = sun('해_뒷빛', 14, 13, 1.5, (1, .70, .38), 6)
    for fr, v in ((1, 1.2), (132, .5), (176, 1.7), (288, 1.7)): r.energy = v; r.keyframe_insert('energy', frame=fr)
    # 구름 그림자: 그림자 광선에만 보이는 막. 6~9초에 틈이 벌어지며 골짜기로 빛이 번진다
    h = 900.0; m = bpy.data.materials.new('구름그림자'); m.use_nodes = True; m.node_tree.nodes.clear(); g = G(m.node_tree); P = g.n('ShaderNodeNewGeometry', out='Position', vec=True); t = sec(g)
    sx, sy = math.sin(rad(SUN_AZ)) / math.tan(rad(SUN_EL)), math.cos(rad(SUN_AZ)) / math.tan(rad(SUN_EL)); x, y, _ = P.xyz; gx, gy = x - sx * (h + 40), y - sy * (h + 40); q = g.combine(gx - t * 7.0, gy, 0); n = g.noise(q, 1 / 300.0, 4, .55)
    op = g.node('ShaderNodeValue'); op.label = '틈'
    for fr, v in ((1, -.13), (134, -.13), (206, .16), (288, .20)): op.outputs[0].default_value = v; op.outputs[0].keyframe_insert('default_value', frame=fr)
    lit = g.smooth(n + S(g, op.outputs[0], False), .47, .60, .14, 1.0); home = 1.0 - g.smooth(g.length(g.combine(gx, gy, 0)), 30, 85); lit = g.max(lit, home)
    out = g.node('ShaderNodeOutputMaterial'); g.link(g.n('ShaderNodeBsdfTransparent', {0: g.combine(lit, lit * .99 + .01, lit * .96 + .04)}), out.inputs[0]); o = mesh('구름그림자막', [(-9000, -9000, h), (14000, -9000, h), (14000, 14000, h), (-9000, 14000, h)], np.array([[0, 1, 2, 3]]), c, mats=[m])
    for a in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter'): setattr(o, 'visible_' + a, False)
    o.display_type = 'WIRE'


def shafts(c):
    """구름 틈에서 골짜기로 내려오는 빛줄기: 가장자리가 부드러운 원뿔 다발."""
    m, g = material('빛줄기'); geo = g.node('ShaderNodeNewGeometry'); N, I, P = (S(g, geo.outputs[k]) for k in ('Normal', 'Incoming', 'Position')); t = attr(g, 't'); sd = attr(g, 'seed'); T = sec(g)
    fac = g.m('POWER', g.abs(g.dot(N, I)), 2.4); ln = g.smooth(t, .02, .20) * (1.0 - g.smooth(t, .50, 1.0)); fl = g.smooth(g.noise(g.combine(sd * 9.0, T * .16, 0), 1.0, 2, .5), .30, .66, .25, 1.0); dn = g.smooth(g.noise(P * (1 / 160.0), 1.0, 3, .5), .25, .7, .55, 1.0)
    a = fac * ln * fl * dn * ctl(g, 'shafts') * .060; em = g.n('ShaderNodeEmission', {0: (1.0, .74, .40), 1: a}); ad = g.n('ShaderNodeAddShader', {0: em, 1: g.n('ShaderNodeBsdfTransparent')}); lp = g.node('ShaderNodeLightPath'); mx = g.n('ShaderNodeMixShader', {0: S(g, lp.outputs['Is Camera Ray'], False), 1: g.n('ShaderNodeBsdfTransparent'), 2: ad}); out = g.node('ShaderNodeOutputMaterial'); g.link(mx, out.inputs[0])
    r = np.random.default_rng(12); src = np.array(GLOW) * 4300 + [0, -10, 130]; parts = []
    for i in range(13):
        az = rad(-13 + 47 * (i + r.uniform(.1, .9)) / 13); d = r.uniform(620, 1700); e = np.array([math.sin(az) * d, math.cos(az) * d, -60.0]); ax = e - src; L_ = np.linalg.norm(ax); ax /= L_; u = np.cross(ax, [0, 0, 1]); u /= np.linalg.norm(u); v = np.cross(ax, u); n = 28; ts = np.linspace(0, 1, 14); th = np.linspace(0, 6.283, n, endpoint=False); r1 = d * r.uniform(.022, .070); r0 = 26
        V = (src + ax[None] * (ts * L_)[:, None])[:, None] + (u[None, None] * np.cos(th)[None, :, None] + v[None, None] * np.sin(th)[None, :, None]) * (r0 + (r1 - r0) * ts)[:, None, None]; parts.append((V.reshape(-1, 3), grid_faces(n, 14, True), dict(t=np.repeat(ts, n), seed=np.full(14 * n, r.random()))))
    V, F, A = merge(parts); o = mesh('빛줄기', V, F, c, mats=[m], attrs=A)
    for a in ('shadow', 'diffuse', 'glossy', 'transmission'): setattr(o, 'visible_' + a, False)


def attr(g, k): return S(g, g.node('ShaderNodeAttribute', attribute_name=k).outputs['Fac'], False)


def branches(c, M):
    """36쪽 위 모서리의 가지. 카메라가 물러날 때 화면 가장자리로 들어온다."""
    r = np.random.default_rng(5); lf = trees.tree_mat('가지잎', (.018, .055, .008), (.120, .190, .030), .5)
    A = trees.framing_branch(r, c, lf, M['umbel'], '앞가지_왼쪽', (-2.30, -6.5, 2.78), (1.0, .05, .34), 1.60, .040, 620)
    B = trees.framing_branch(r, c, lf, M['umbel'], '앞가지_오른쪽', (4.20, -6.4, 2.74), (-1.0, .05, .34), 1.35, .032, 420, 80)
    for o, p in ((A, (-2.30, -6.5, 2.78)), (B, (4.20, -6.4, 2.74))):          # 바람에 천천히 끄덕인다 (가지 밑동 기준)
        p = np.array(p); o.data.transform(__import__('mathutils').Matrix.Translation(-p)); o.location = p
        for ch in o.children: ch.data.transform(__import__('mathutils').Matrix.Translation(-p))
        for f in range(120, F1 + 6, 4): t = f / 24; o.rotation_euler = (.012 * math.sin(t * 1.9 + p[0]), .020 * math.sin(t * 1.35 + p[0] * 2) + .008 * math.sin(t * 3.7), .012 * math.sin(t * 1.1)); o.keyframe_insert('rotation_euler', frame=f)


def waterfall(c):
    """36쪽 오른쪽 절벽의 폭포 두 줄기: 고원의 개울이 절벽 끝에서 여러 겹의 물 띠로 떨어져 강물에 닿고, 닿은 자리에 물안개와 물결이 인다."""
    import landmat; from scipy.ndimage import gaussian_filter1d
    r = np.random.default_rng(3); fx, fy = terrain.FALLS; parts, foot, brook = [], [], []; wz = terrain.WATER_Z
    for y0, w in ((fy - 26, 9.0), (fy + 14, 6.0)):
        xs = np.linspace(fx - 45, fx + 60, 421); z = terrain.height(xs, np.full(421, y0)); k = int(np.argmax(z > z.max() - 3.0)); top = xs[k] + 1.5; zt = float(np.interp(top, xs, z)) + .5
        gx, gy = np.linspace(top - 34, top + 8, 169), np.linspace(y0 - 1.7 * w, y0 + 1.7 * w, 61); gh = np.maximum.accumulate(terrain.height(*np.meshgrid(gx, gy)), axis=1); face = lambda Y, Z: np.array([np.interp(z_, gh[int(np.clip(round((y_ - gy[0]) / (gy[1] - gy[0])), 0, 60))], gx) for y_, z_ in zip(Y.ravel(), Z.ravel())]).reshape(Y.shape); foot.append((float(np.interp(wz + .5, gh[30], gx)) + .5, y0, w))          # face: 그 높이에서 절벽 면의 x
        for s in range(8):
            n, m = 9, 44; u = np.linspace(-1, 1, n); t = np.linspace(0, 1, m); off = r.uniform(-.35, .35) * w; wd = w * r.uniform(.25, .60); T, U = np.meshgrid(t, u, indexing='ij'); fall = np.clip((T - .08) / .92, 0, 1); X = top + 4 * np.clip(1 - T / .08, 0, 1) - 8.5 * np.sqrt(fall) - s * .35; Y = y0 + off + U * wd * (.55 + .5 * fall); Z = zt - (zt - wz) * fall**1.5 + .06 * s * (1 - fall); X = np.where(fall > 0, np.minimum(X, face(Y, Z) - .9 - s * .3), X); X = gaussian_filter1d(np.minimum.accumulate(X, axis=0), 1.6, axis=0, mode='nearest')                    # 절벽보다 늘 앞에서 떨어진다
            parts.append((np.stack([X, Y, Z], -1).reshape(-1, 3), grid_faces(n, m), dict(t=T.ravel(), u=U.ravel(), seed=np.full(n * m, r.random()))))
        n, m = 7, 60; t = np.linspace(0, 1, m); u = np.linspace(-1, 1, n); T, U = np.meshgrid(t, u, indexing='ij'); X = top - 1 + T * 150; Y = y0 + 16 * np.sin(T * 4.2 + y0) * T + U * w * (.62 + .5 * T); Z = np.maximum.accumulate(terrain.height(X[:, 3], Y[:, 3]))[:, None] + .35 + 0 * U; brook.append((np.stack([X, Y, Z], -1).reshape(-1, 3), grid_faces(n, m), {}))
    V, F, _ = merge(brook); mesh('폭포개울', V, F, c, mats=[landmat.water('개울물', 3.0)])
    V, F, A = merge(parts); m, g = material('폭포'); t, u, sd = attr(g, 't'), attr(g, 'u'), attr(g, 'seed'); T = sec(g); n = g.noise(g.combine(u * 3.0 + sd * 20, t * 5.0 - T * .85, sd * 9), 1.0, 4, .6); a = g.smooth(n, .36, .62) * (1.0 - g.smooth(g.abs(u), .55, 1.0)) * (1.0 - g.smooth(t, .92, 1.0) * .5)
    nd = principled(g, (.86, .90, .95), .5, .3); em = g.n('ShaderNodeEmission', {0: (1.0, .93, .84), 1: .42}); sh = g.n('ShaderNodeAddShader', {0: nd, 1: em}); finish(g, g.n('ShaderNodeMixShader', {0: a, 1: g.n('ShaderNodeBsdfTransparent'), 2: sh}), .5); mesh('폭포', V, F, c, mats=[m], attrs=A)
    m, g = material('폭포물보라'); geo = g.node('ShaderNodeNewGeometry'); P = S(g, geo.outputs['Position']); fc = g.m('POWER', g.abs(g.dot(S(g, geo.outputs['Normal']), S(g, geo.outputs['Incoming']))), 2.2); a = fc * g.smooth(g.noise(P * (1 / 6.0) - g.combine(0, 0, T * .5), 1.0, 5, .62), .30, .72) * .20; g.link(g.n('ShaderNodeMixShader', {0: a, 1: g.n('ShaderNodeBsdfTransparent'), 2: g.n('ShaderNodeEmission', {0: (1.0, .88, .70), 1: .88})}), g.node('ShaderNodeOutputMaterial').inputs[0]); B = []
    for x0, y0, w in foot:
        for i in range(34):                                                                      # 물안개: 떨어진 자리에서 강 쪽으로 낮게 퍼진다
            h = r.normal(); s = r.uniform(2.2, 4.6) / (1 + .30 * abs(h)); b = plants.ball(s, 20, 14, .75); B.append((b[0] + [x0 - 3 - abs(r.normal()) * 6, y0 + h * w * 1.15, wz + s * r.uniform(.05, .85)], b[1], {}))
    V, F, _ = merge(B); o = mesh('폭포물보라', V, F, c, mats=[m]); o.visible_shadow = False; o.visible_diffuse = False


def birds(c):
    """멀리 골짜기 위를 도는 흰 새 몇 마리 (31·35쪽의 새)."""
    m, g = material('새'); finish(g, principled(g, (.80, .78, .72), .6)); r = np.random.default_rng(8); lib = coll('새', c)
    for k in range(9):
        ob = None; x = np.linspace(-1, 1, 17); ch = .20 * (1 - np.abs(x)**2.2) + .03; V = np.r_[np.c_[x, ch * .5 - .10 * np.abs(x), np.zeros(17)], np.c_[x, -ch * .5 - .10 * np.abs(x), np.zeros(17)]]; F = grid_faces(17, 2); b = PLb = plants.ball(.10, 8, 7, 1.0); B = b[0] * [.62, 2.6, .62] + [0, -.05, 0]; V2, F2, _ = merge([(V, F), (B, b[1])]); ob = mesh(f'새_{k}', V2, F2, lib, mats=[m]); ob.shape_key_add(name='Basis')
        for nm, a in (('위', .55), ('아래', -.42)):
            s = ob.shape_key_add(name=nm); W = V2.copy(); q = np.abs(W[:34, 0]); W[:34, 2] = a * q**1.25 * (1 - .35 * q); W[:34, 0] *= 1 - .16 * q * abs(a) * 2; s.data.foreach_set('co', W.astype(np.float32).ravel())
        cx, cy, cz, R0, w, ph = -34 + r.normal(0, 14), 240 + r.normal(0, 25), 4 + r.uniform(-9, 16), r.uniform(26, 55), r.uniform(.16, .24), r.uniform(-.5, .9); fr = r.uniform(2.1, 2.9); ob.scale = (1.15,) * 3; u, d = ob.data.shape_keys.key_blocks[1:3]
        for f in range(F0, F1 + 1, 2):
            t = f / 24; a = ph + w * t; ob.location = (cx + R0 * 1.8 * math.cos(a), cy + R0 * math.sin(a), cz + 3.0 * math.sin(t * .8 + k)); ob.rotation_euler = (0, -.30, a); q = math.sin(6.283 * fr * t + k) * (.35 + .65 * float(sstep(math.sin(t * 1.3 + k * 2), -.3, .3))); u.value, d.value = max(q, 0), max(-q, 0); ob.keyframe_insert('location', frame=f); ob.keyframe_insert('rotation_euler', frame=f); u.keyframe_insert('value', frame=f); d.keyframe_insert('value', frame=f)


def comp(sc):
    """후반: 빛 번짐 · 색 보정 · 비네트. (전부 .blend 안에서 조절 가능)"""
    sc.use_nodes = True; t = sc.node_tree; t.nodes.clear(); g = G(t); rl = g.node('CompositorNodeRLayers'); gl = g.node('CompositorNodeGlare'); 
    def setp(n, k, v):
        if k in n.inputs: n.inputs[k].default_value = v
    try: gl.glare_type = 'BLOOM'
    except TypeError: gl.glare_type = 'FOG_GLOW'
    gl.quality = 'MEDIUM'
    for k, v in (('Threshold', .85), ('Strength', .20), ('Size', .62), ('Saturation', 1.0), ('Smoothness', .5)): setp(gl, k, v)
    t.links.new(rl.outputs['Image'], gl.inputs['Image']); cb = g.node('CompositorNodeColorBalance'); cb.correction_method = 'LIFT_GAMMA_GAIN'; cb.lift = (1.012, 1.0, 1.022); cb.gamma = (1.02, 1.0, .985); cb.gain = (1.035, 1.005, .965); t.links.new(gl.outputs[0], cb.inputs[1] if len(cb.inputs) > 1 else cb.inputs[0])
    hs = g.node('CompositorNodeHueSat'); setp(hs, 'Saturation', 1.10); t.links.new(cb.outputs[0], hs.inputs['Image']); out = g.node('CompositorNodeComposite'); t.links.new(hs.outputs[0], out.inputs[0])


def settings(sc, w=1920, h=1080, spp=24):
    sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; cy.denoising_prefilter = 'ACCURATE'
    cy.max_bounces = 7; cy.diffuse_bounces = 2; cy.glossy_bounces = 3; cy.transmission_bounces = 7; cy.transparent_max_bounces = 48; cy.sample_clamp_indirect = 4.0; cy.sample_clamp_direct = 0; cy.caustics_reflective = False; cy.caustics_refractive = False; cy.blur_glossy = .5
    cy.use_light_tree = True; r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.fps = FPS; sc.frame_start, sc.frame_end = F0, F1; r.use_motion_blur = False; r.use_persistent_data = True; r.film_transparent = False; r.hair_type = 'STRIP' if hasattr(r, 'hair_type') else None
    v = sc.view_settings; v.view_transform = 'Standard'; v.look = 'None'; v.exposure = -.18; v.gamma = 1.0
    sc.cycles_curves.shape = 'RIBBONS'; im = r.image_settings; im.file_format = 'PNG'; im.color_depth = '8'; im.compression = 25


def build(res=1.0, dens=1.5, fam=True, land=True):
    t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; settings(sc); log = lambda s: print(f'[{time.time() - t:6.1f}s] {s}', flush=True)
    dome = clouds.DOME if os.path.exists(clouds.DOME) else os.environ.get('DOME_TEST'); w = world(cloud_layer(dome) if dome else None); M = plants.mats(); log('하늘·재질')
    lc = coll('01_지형'); terrain.build(landmat.near_land(), landmat.far_land(), lc, res); wz = terrain.WATER_Z; mesh('강', [(-3500, 20, wz), (3500, 20, wz), (3500, 12000, wz), (-3500, 12000, wz)], np.array([[0, 1, 2, 3]]), lc, mats=[landmat.water()]); log('지형')
    ark.build(coll('02_방주'), terrain.ARK_POS, terrain.ARK_Z - .2, terrain.ARK_ROT); fc = coll('03_들판'); meadow.field(fc, M); meadow.macro(coll('04_접사세트'), M); log('들판·접사'); waterfall(lc); n = meadow.valley(coll('05_골짜기나무')); log(f'나무 {n}그루')
    if fam: import family; family.assemble(coll('06_노아가족'), dens); log('가족')
    branches(coll('08_앞가지'), M); ec = coll('07_빛과공기'); lights(ec); shafts(ec); birds(ec); stills.cameras(ec); stills.flowers(M); camera(); comp(sc); log('빛·카메라'); return sc


if __name__ == '__main__' and sys.argv[1:2] == ['build']:
    build(); out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(CACHE, 'scene.blend'); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out), compress=True); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out), compress=True); print('저장', out, os.path.getsize(out) // 1000000, 'MB')
