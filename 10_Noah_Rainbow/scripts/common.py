"""공용 도구: 경로, 메시 생성, 잡음 함수."""
import os, sys, math, glob
import numpy as np
import bpy
# pip 용 bpy 에서는 openvdb 모듈이 안쪽 폴더에 있다 (Blender 실행 파일에서는 필요 없음)
for _p in glob.glob(os.path.join(bpy.utils.resource_path('LOCAL'), 'python', 'lib', 'python3*', 'site-packages')):
    if _p not in sys.path: sys.path.append(_p)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'cache'); ASSETS = os.path.join(ROOT, 'assets')
RENDERS = os.path.join(ROOT, 'renders'); FINAL = os.path.join(ROOT, 'final')
for _d in (CACHE, RENDERS, FINAL): os.makedirs(_d, exist_ok=True)

FPS, F0, F1 = 24, 1, 288
rad = math.radians


def coll(name, parent=None):
    c = bpy.data.collections.get(name)
    if not c:
        c = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(c)
    return c


def mesh(name, V, F, collection=None, smooth=True, uv=None, attrs=None, mats=None, mat_idx=None, link=True):
    """numpy 배열로 메시를 만든다. F 는 (n,3)/(n,4) 배열이거나 리스트."""
    me = bpy.data.meshes.new(name)
    V = np.asarray(V, np.float32)
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel())
    if isinstance(F, np.ndarray): groups = [F]
    elif F and isinstance(F[0], np.ndarray): groups = F
    else: groups = None
    if groups is not None:
        loops = np.concatenate([g.ravel() for g in groups]).astype(np.int32)
        tot = np.concatenate([np.full(len(g), g.shape[1]) for g in groups]).astype(np.int32)
    else:
        loops = np.fromiter((i for f in F for i in f), np.int32); tot = np.fromiter((len(f) for f in F), np.int32)
    start = (np.cumsum(tot) - tot).astype(np.int32)
    me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', loops)
    me.polygons.add(len(tot)); me.polygons.foreach_set('loop_start', start)
    me.polygons.foreach_set('use_smooth', np.full(len(tot), smooth))
    if uv is not None:
        l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(uv, np.float32)[loops].ravel())
    for k, a in (attrs or {}).items():
        a = np.asarray(a, np.float32)
        if a.ndim == 1:
            me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', a)
        else:
            if a.shape[1] == 3: a = np.c_[a, np.ones(len(a), np.float32)]
            me.attributes.new(k, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', a.ravel())
    for m in (mats or []): me.materials.append(m)
    if mat_idx is not None: me.polygons.foreach_set('material_index', np.asarray(mat_idx, np.int32))
    me.update(calc_edges=True); me.validate()
    ob = bpy.data.objects.new(name, me)
    if link: (collection or bpy.context.scene.collection).objects.link(ob)
    return ob


def merge(parts):
    """[(V,F[,attr dict])] 를 하나로 합친다. F 는 사각형 배열."""
    Vs, Fs, At, n = [], [], {}, 0
    for p in parts:
        V, F = p[0], p[1]
        Vs.append(V); Fs.append(F + n); n += len(V)
        for k, a in (p[2] if len(p) > 2 else {}).items(): At.setdefault(k, []).append(np.asarray(a, np.float32))
    return np.concatenate(Vs), np.concatenate(Fs), {k: np.concatenate(a) for k, a in At.items()}


def grid_faces(nu, nv, close_u=False):
    """정점이 [v*nu+u] 순서인 격자의 사각형."""
    u = np.arange(nu if close_u else nu - 1); v = np.arange(nv - 1)
    U, Vv = np.meshgrid(u, v); U = U.ravel(); Vv = Vv.ravel(); U2 = (U + 1) % nu
    return np.stack([Vv * nu + U, Vv * nu + U2, (Vv + 1) * nu + U2, (Vv + 1) * nu + U], 1).astype(np.int32)


# ---------- 2차원 그래디언트 잡음 (값과 미분) ----------
def _hash(ix, iy, seed):
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 1442695040888963407 % (1 << 31)) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return (h ^ (h >> 16)) & 0xFFFFFFFF


def perlin(x, y, seed=0):
    ix, iy = np.floor(x), np.floor(y); fx, fy = x - ix, y - iy
    ix = ix.astype(np.int64); iy = iy.astype(np.int64)
    u = fx**3 * (fx * (fx * 6 - 15) + 10); v = fy**3 * (fy * (fy * 6 - 15) + 10)
    du = 30 * fx**2 * (fx * (fx - 2) + 1); dv = 30 * fy**2 * (fy * (fy - 2) + 1)
    def gr(a, b):
        t = _hash(a, b, seed) * (2 * np.pi / 4294967296.0); return np.cos(t), np.sin(t)
    ga, gb, gc, gd = gr(ix, iy), gr(ix + 1, iy), gr(ix, iy + 1), gr(ix + 1, iy + 1)
    va = ga[0] * fx + ga[1] * fy; vb = gb[0] * (fx - 1) + gb[1] * fy
    vc = gc[0] * fx + gc[1] * (fy - 1); vd = gd[0] * (fx - 1) + gd[1] * (fy - 1)
    n = va + u * (vb - va) + v * (vc - va) + u * v * (va - vb - vc + vd)
    dx = ga[0] + u * (gb[0] - ga[0]) + v * (gc[0] - ga[0]) + u * v * (ga[0] - gb[0] - gc[0] + gd[0]) + du * (v * (va - vb - vc + vd) + vb - va)
    dy = ga[1] + u * (gb[1] - ga[1]) + v * (gc[1] - ga[1]) + u * v * (ga[1] - gb[1] - gc[1] + gd[1]) + dv * (u * (va - vb - vc + vd) + vc - va)
    return n * 1.5, dx * 1.5, dy * 1.5


def fbm(x, y, oct=5, seed=0, gain=0.5, lac=2.03):
    s = np.zeros_like(x, dtype=np.float64); a = 1.0; c, sn = math.cos(.65), math.sin(.65)
    for i in range(oct):
        s += a * perlin(x, y, seed + i)[0]; a *= gain
        x, y = lac * (c * x - sn * y), lac * (sn * x + c * y)
    return s


def eroded(x, y, oct=9, seed=0, gain=0.5, k=1.0, ridge=0.0):
    """경사가 클수록 잔무늬를 줄여 침식된 산줄기처럼 보이게 하는 잡음."""
    s = np.zeros_like(x, dtype=np.float64); a = 1.0; ddx = np.zeros_like(s); ddy = np.zeros_like(s)
    c, sn = 0.8, 0.6
    for i in range(oct):
        n, dx, dy = perlin(x, y, seed + i)
        if ridge: 
            r = 1 - 2 * np.abs(n); sg = -2 * np.sign(n); n = n * (1 - ridge) + ridge * r; dx = dx * (1 - ridge) + ridge * sg * dx; dy = dy * (1 - ridge) + ridge * sg * dy
        ddx += dx; ddy += dy
        s += a * n / (1 + k * (ddx**2 + ddy**2)); a *= gain
        x, y = 2.0 * (c * x - sn * y), 2.0 * (sn * x + c * y)
    return s


def sstep(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
