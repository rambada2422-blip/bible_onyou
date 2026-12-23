"""folk.py가 만든 조각들을 한 파일로 묶는다 → world.glb, world.blend.   OUT=<결과> python folk_export.py"""
import glob, os, numpy as np, bpy
from bl import *
OUT = os.environ['OUT']; R = {}; fresh()
for f in sorted(glob.glob(OUT + '/folk_*.npz')):
    z = np.load(f)
    for k in z.files: n, p = k.split('/'); R.setdefault(n, {})[p] = z[k]
from scipy.spatial import cKDTree
for n in [k for k in R if k in ('man_a', 'man_b', 'woman_a', 'woman_b', 'elder', 'boy', 'girl', 'donkey')]:   # 멀리 있는 무리용 가벼운 모양
    r = R[n]; v, t = decimate(r['V'], r['T'], 760); _, q = cKDTree(r['V']).query(v); R[n + '_lo'] = dict(V=v, T=t, C=r['C'][q])
for n in ('coral_a', 'coral_b', 'coral_d'):
    r = R[n]; v, t = decimate(r['V'], r['T'], 800); _, q = cKDTree(r['V']).query(v); R[n] = dict(V=v, T=t, C=r['C'][q])
def lin(c): c = np.clip(c, 0, 255) / 255; return np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
m = material('folk', color=(255, 255, 255), rough=.9) if 'rough' in material.__code__.co_varnames else material('folk', color=(255, 255, 255)); nt = m.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; b = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]; nt.links.new(a.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .9; x = 0
for n, r in sorted(R.items()):
    V, T, C = r['V'], r['T'], r['C']; o = mesh(n, V, T); at = o.data.attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[lin(C), np.ones(len(C))].astype(np.float32).ravel()); o.data.attributes.active_color = at; o.data.materials.append(m); o.data.polygons.foreach_set('use_smooth', np.ones(len(T), bool))
bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=OUT + '/world.glb', export_format='GLB', export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_yup=True)
for o in bpy.data.objects:                                   # 열어 볼 때 보기 좋게 늘어놓는다
    w = max(.4, o.dimensions.x); o.location.x = x + w / 2; x += w + .3
bpy.ops.wm.save_as_mainfile(filepath=OUT + '/world.blend', compress=True); print('GLB', os.path.getsize(OUT + '/world.glb') // 1024, 'KB', len(R), '조각', sum(len(r['T']) for r in R.values()))
