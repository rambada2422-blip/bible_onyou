"""적운을 실제 3D 볼륨(OpenVDB)으로 만들고, 지상 시점의 파노라마로 구워 하늘 돔에 쓴다.
실행: python clouds.py make | python clouds.py bake <가로px> <샘플>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from scipy import ndimage

VDB = os.path.join(CACHE, 'clouds'); os.makedirs(VDB, exist_ok=True)
N_VAR = 6     # 0~4 적운, 5 조각구름
LON, LAT0, LAT1 = 62.0, -1.0, 47.0      # 구운 파노라마의 범위(도)
DOME = os.path.join(ROOT, 'assets', 'cloud_dome.exr')


def noise3(shape, cell, seed, rng):
    """주기 격자를 확대한 부드러운 3차원 잡음."""
    g = [max(2, int(math.ceil(s / cell)) + 3) for s in shape]
    a = np.random.default_rng(seed).standard_normal(g).astype(np.float32)
    z = ndimage.zoom(a, [(s + 2 * cell) / q for s, q in zip(shape, g)], order=3, mode='nearest')
    return z[:shape[0], :shape[1], :shape[2]]


def make(k):
    """꽃양배추 모양: 큰 덩이 위에 작은 덩이가 자라고 바닥은 평평하다."""
    import openvdb as vdb
    rng = np.random.default_rng(100 + k); nx, ny, nz = 300, 132, 172
    X, Y, Z = np.meshgrid(np.linspace(-1.93, 1.93, nx), np.linspace(-1, 1, ny), np.linspace(-.12, 2.0, nz), indexing='ij', sparse=True)
    puffs = []
    if k == 5: return wisp(vdb, rng, X, Y, Z)
    nb = [9, 11, 8, 10, 12][k]
    for i in range(nb):
        x = rng.uniform(-1.25, 1.25); h = math.exp(-(x / [.70, 1.0, .55, .85, 1.2][k])**2)
        r = rng.uniform(.26, .40) * (.55 + .6 * h); puffs.append((x, rng.uniform(-.35, .35), r * .55 + rng.uniform(0, [1.05, .60, 1.25, .85, .35][k]) * h, r))
    for gen, (cnt, sc) in enumerate([(10, .52), (8, .50), (4, .52)]):
        new = []
        for (x, y, z, r) in puffs[-(nb, 90, 420)[gen]:]:
            for _ in range(cnt):
                d = rng.normal(size=3); d[2] = abs(d[2]) * .9 + .1 * d[2]; d /= np.linalg.norm(d); q = r * sc * rng.uniform(.6, 1.15)
                new.append((x + d[0] * r * .85, y + d[1] * r * .85, z + d[2] * r * .85, q))
        puffs += new
    f = np.full((nx, ny, nz), 9.0, np.float32)
    ax, ay, az = X.ravel(), Y.ravel(), Z.ravel()
    for (x, y, z, r) in puffs:   # 부드러운 합집합 (상자 안에서만 계산)
        m = r * 1.7; i = np.searchsorted(ax, [x - m, x + m]); j = np.searchsorted(ay, [y - m, y + m]); l = np.searchsorted(az, [z - m, z + m])
        s = (slice(*i), slice(*j), slice(*l)); 
        if min(i[1] - i[0], j[1] - j[0], l[1] - l[0]) < 1: continue
        d = np.sqrt((ax[s[0]][:, None, None] - x)**2 + (ay[s[1]][None, :, None] - y)**2 + (az[s[2]][None, None, :] - z)**2) - r
        a = f[s]; h = np.clip(.5 + .5 * (a - d) / .035, 0, 1); f[s] = a * (1 - h) + d * h - .035 * h * (1 - h)
    sh = f.shape
    for cell, amp, sd in ((30, .050, 1), (14, .038, 2), (7, .030, 3), (4, .020, 4)): f += amp * noise3(sh, cell, 1000 * k + sd, rng)
    f = np.maximum(f, (.035 - Z) * 1.2 + .03 * noise3(sh, 18, 1000 * k + 9, rng))
    den = np.clip(-f / .060, 0, 1)**.8 * np.clip((Z + .02) / .3, .35, 1)
    save(vdb, k, den, nx, ny, nz)


def wisp(vdb, rng, X, Y, Z):
    """바람에 찢긴 얇은 조각구름."""
    nx, ny, nz = X.size, Y.size, Z.size; sh = (nx, ny, nz)
    n = sum(a * noise3((nx, ny, nz), c, 900 + i, rng) for i, (c, a) in enumerate(((44, .50), (20, .34), (10, .22), (5, .14))))
    env = 1 - ((X / 1.75)**2 + (Y / .8)**2 + ((Z - .62 - .16 * np.sin(X * 2)) / .46)**2)
    den = np.clip((n * .55 + env * 1.05 - .42) * 1.5, 0, 1)**1.35
    save(vdb, 5, den, nx, ny, nz)


def save(vdb, k, den, nx, ny, nz):
    for ax_ in range(3):
        s = [slice(None)] * 3
        for e in (0, -1): s[ax_] = e; den[tuple(s)] = 0
    gr = vdb.FloatGrid(); gr.copyFromArray(den.astype(np.float32), tolerance=.002); gr.name = 'density'
    v = 3.86 / (nx - 1); gr.transform = vdb.createLinearTransform([[v, 0, 0, 0], [0, 2 / (ny - 1), 0, 0], [0, 0, 2.12 / (nz - 1), 0], [-1.93, -1, -.12, 1]])
    vdb.write(os.path.join(VDB, f'cumulus_{k}.vdb'), grids=[gr]); print('cloud', k, float(den.mean()))


# (변형, 방위각, 거리m, 바닥높이m, 크기m, 좌우뒤집기, 농도배율)
LAYOUT = [
    # 지평선 위로 솟은 큰 적운 띠 (36쪽: 가운데 왼편이 가장 높다)
    (2, -9.5, 5400, 560, 1420, 0, 1), (0, -4.0, 6000, 430, 1080, 0, 1), (2, 4.5, 6400, 470, 1020, 1, 1), (4, -17, 6600, 500, 1250, 0, .9), (2, -30, 4900, 520, 1250, 0, 1), (1, -23.5, 5900, 380, 1000, 1, .9),
    (3, 22.5, 6000, 430, 960, 0, 1), (4, 13, 9000, 470, 1150, 1, .8), (0, 34, 4900, 420, 1100, 1, 1), (1, 28, 7000, 480, 1150, 0, .9), (2, 49, 5000, 420, 1300, 0, 1), (1, -50, 4600, 430, 1250, 0, 1), (0, -41, 5200, 420, 1000, 1, .9),
    # 해 가까이에서 빛을 가리는 낮은 조각들
    (4, 10.0, 5600, 470, 420, 0, .6), (1, 17.0, 5800, 520, 400, 1, .55),
    # 위쪽 모서리의 조각구름
    (5, -37, 3000, 1080, 900, 1, .50), (5, 36, 3000, 1150, 950, 0, .50), (5, 27, 3600, 1950, 700, 1, .30), (5, -22, 3600, 2200, 640, 0, .22), (5, 46, 3000, 1800, 800, 0, .4), (5, -48, 3000, 1800, 800, 1, .4),
]


def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    m = bpy.data.materials.new('구름'); m.use_nodes = True; from nx import G, S
    m.node_tree.nodes.clear(); g = G(m.node_tree)
    at = g.node('ShaderNodeAttribute', attribute_name='density'); oi = g.node('ShaderNodeObjectInfo')
    P = g.n('ShaderNodeTexCoord', out='Object', vec=True); d = S(g, at.outputs['Fac'], False)
    w = g.noise(P, 9.0, 5, .62); dn = g.clamp(d * 1.5 - g.smooth(w, .30, .75) * (1.0 - d) * 1.1)
    vol = g.node('ShaderNodeVolumePrincipled'); g.link((.985, .985, .99), vol.inputs['Color']); vol.inputs['Anisotropy'].default_value = .45
    g.link(dn * S(g, oi.outputs['Alpha'], False) * .022, vol.inputs['Density']); o = g.node('ShaderNodeOutputMaterial'); g.link(vol.outputs[0], o.inputs['Volume'])
    m.cycles.volume_step_rate = 1.0
    vols = [bpy.data.volumes.new(f'적운{k}') for k in range(N_VAR)]
    for k, v in enumerate(vols): v.filepath = os.path.join(VDB, f'cumulus_{k}.vdb'); v.materials.append(m); v.render.space = 'WORLD'
    for i, (k, az, dist, base, size, flip, dens) in enumerate(LAYOUT):
        o = bpy.data.objects.new(f'구름_{i:02d}', vols[k]); sc.collection.objects.link(o)
        o.location = (math.sin(rad(az)) * dist, math.cos(rad(az)) * dist, base); o.rotation_euler[2] = rad(-az); o.color = (1, 1, 1, dens * 900 / size)
        o.scale = (size * (-1 if flip else 1), size, size * .92)
    from atmos import world
    import atmos; atmos.KEYS['rainbow'] = [(1, 0)]
    world(); sc.world.node_tree.nodes['Background'].inputs[1].driver_remove if False else None
    l = bpy.data.lights.new('해', 'SUN'); l.energy = 7.0; l.color = (1, .74, .46); l.angle = rad(1.5); so = bpy.data.objects.new('해', l); sc.collection.objects.link(so)
    so.rotation_euler = (rad(90 - 16), 0, rad(180 - 52))
    c = bpy.data.cameras.new('파노라마'); co = bpy.data.objects.new('파노라마', c); sc.collection.objects.link(co); sc.camera = co
    co.location = (0, -10, 3.6); co.rotation_euler = (rad(90), 0, 0); c.type = 'PANO'; c.clip_end = 40000
    c.panorama_type = 'EQUIRECTANGULAR' if hasattr(c, 'panorama_type') else None
    q = c if hasattr(c, 'latitude_min') else c.cycles
    q.latitude_min, q.latitude_max, q.longitude_min, q.longitude_max = rad(LAT0), rad(LAT1), rad(-LON), rad(LON)
    return sc


def bake(w, spp, out):
    sc = scene(); sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.volume_bounces = 6; cy.max_bounces = 8
    cy.volume_max_steps = 512; cy.volume_step_rate = 1.6; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02
    sc.render.film_transparent = True; sc.render.resolution_x = w; sc.render.resolution_y = int(w * (LAT1 - LAT0) / (2 * LON)); sc.render.resolution_percentage = 100
    im = sc.render.image_settings; im.file_format = 'OPEN_EXR'; im.color_mode = 'RGBA'; im.color_depth = '16'; im.exr_codec = 'DWAA'
    sc.render.filepath = out; bpy.ops.render.render(write_still=True)


def clean(path):
    """구운 하늘의 점 잡음을 지운다: 중앙값 + 경계를 지키는 평활. 잡음이 있는 곳에만 섞는다."""
    from scipy import ndimage as nd
    im = bpy.data.images.load(path); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = np.maximum(a.reshape(h, w, 4), 0); lum = lambda x: np.log(x[..., :3] @ np.array([.3, .6, .1], np.float32) + .02)
    rough = lambda x, cap: np.sqrt(nd.gaussian_filter(np.minimum(np.abs(x - nd.median_filter(x, 5)), cap)**2, 9)); noise = np.maximum(rough(lum(a), .5), rough(a[..., 3], 1.0) * 1.5)
    med = np.stack([nd.median_filter(a[..., k], 7) for k in range(4)], -1); g = nd.gaussian_filter(lum(med), 1.6); al = nd.gaussian_filter(med[..., 3], 1.6); out = np.zeros_like(a); W = np.zeros((h, w), np.float32)
    for dy in range(-6, 7):
        for dx in range(-6, 7): s = (dy, dx); q = np.exp(-(dx * dx + dy * dy) / 20.5 - (np.roll(g, s, (0, 1)) - g)**2 / .0512 - (np.roll(al, s, (0, 1)) - al)**2 / .02).astype(np.float32); out += np.roll(med, s, (0, 1)) * q[..., None]; W += q
    k = nd.gaussian_filter(np.clip((noise - .005) / .010, 0, 1), 4)[..., None]; f = a * (1 - k) + out / W[..., None] * k
    n = bpy.data.images.new('clean', w, h, alpha=True, float_buffer=True); n.alpha_mode = 'PREMUL'; n.pixels.foreach_set(f.astype(np.float32).ravel()); s = bpy.context.scene.render.image_settings; s.file_format = 'OPEN_EXR'; s.color_mode = 'RGBA'; s.color_depth = '16'; s.exr_codec = 'DWAA'; n.save_render(path); print('구름 점 잡음 정리', path)


if __name__ == '__main__':
    if sys.argv[1] == 'make': [make(int(k)) for k in (sys.argv[2:] or range(N_VAR))]
    elif sys.argv[1] == 'clean': clean(sys.argv[2] if len(sys.argv) > 2 else DOME)
    else: out = sys.argv[4] if len(sys.argv) > 4 else DOME; bake(int(sys.argv[2]), int(sys.argv[3]), out); clean(out)
