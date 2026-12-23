"""Blender(bpy) 공통: mesh 만들기, 재질, 조명, 촬영."""
import bpy, numpy as np, math, os
from mathutils import Vector
def fresh():
    bpy.ops.preferences.addon_enable(module='cycles'); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='cycles')
def lin(c):
    c = np.asarray(c, float) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def mesh(name, V, F, uv=None, col=None, smooth=True, coll=None):
    me = bpy.data.meshes.new(name); V = np.asarray(V, np.float32); F = np.asarray(F, np.int32); n = F.shape[1]
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel())
    me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, n, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(F), n, np.int32)); me.update(calc_edges=True)
    if uv is not None:
        l = me.uv_layers.new(name='UVMap'); u = np.asarray(uv, np.float32); l.data.foreach_set('uv', (u[F.ravel()] if len(u) == len(V) else u).ravel())
    if col is not None:
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c = np.ones((len(V), 4), np.float32); c[:, :3] = col; a.data.foreach_set('color', c.ravel())
    me.polygons.foreach_set('use_smooth', np.full(len(F), smooth)); me.validate(); o = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(o); return o
def image(name, arr, srgb=True):
    h, w = arr.shape[:2]; im = bpy.data.images.new(name, w, h, alpha=arr.shape[2] == 4); im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    a = np.ones((h, w, 4), np.float32); a[..., :arr.shape[2]] = arr.astype(np.float32) / 255; im.pixels.foreach_set(a[::-1].ravel()); im.update(); im.pack(); return im
def material(name, img=None, normal=None, vcol=False, rough=.72, color=None, alpha=False, double=False, strength=1.0, spec=.25):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec
    m.use_backface_culling = not double; out = None
    if color is not None: b.inputs['Base Color'].default_value = (*lin(color), 1)
    if img is not None:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; out = t.outputs['Color']
        if alpha: nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    if vcol:
        v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Col'
        if out is None: out = v.outputs['Color']
        else:
            x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; nt.links.new(out, x.inputs[6]); nt.links.new(v.outputs['Color'], x.inputs[7]); out = x.outputs[2]
    if out is not None: nt.links.new(out, b.inputs['Base Color'])
    if normal is not None:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = normal; n = nt.nodes.new('ShaderNodeNormalMap'); n.inputs['Strength'].default_value = strength; nt.links.new(t.outputs['Color'], n.inputs['Color']); nt.links.new(n.outputs['Normal'], b.inputs['Normal'])
    return m
def studio(bg=(251, 238, 226), rim=3.2, key=2.4, fill=.75):
    s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*lin(bg), 1); w.node_tree.nodes['Background'].inputs[1].default_value = fill
    def area(name, loc, to, size, power, color):
        l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.size = size; l.color = lin(color); o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o); return o
    area('key', (1.6, -2.6, 2.6), (0, 0, .9), 1.6, 40 * key, (255, 246, 232)); area('rim', (-1.9, 1.9, 2.0), (0, 0, 1), .9, 60 * rim, (255, 186, 96)); return s
def shoot(path, cam, to, size=(600, 900), lens=60, samples=20, ortho=None, film=True):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.max_bounces = 4; s.view_settings.view_transform = 'Standard'; s.render.film_transparent = False
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); s.collection.objects.link(o); o.location = cam; o.rotation_euler = (Vector(to) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    s.camera = o; s.render.resolution_x, s.render.resolution_y = size; s.render.filepath = path; s.render.threads_mode = 'AUTO'; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(o)
def decimate(V, F, target, keep=None):
    """면 수를 줄인다. keep(정점 무게 0..1)이 클수록 촘촘히 남긴다."""
    o = mesh('tmp', V, F); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / len(F))
    if keep is not None:
        g = o.vertex_groups.new(name='k')
        q = np.round(np.clip(keep, 0, 1) * 10).astype(int)
        for k in range(1, 11): idx = np.nonzero(q == k)[0]; g.add(idx.tolist(), k / 10, 'REPLACE') if len(idx) else None
        m.vertex_group = 'k'; m.invert_vertex_group = True; m.vertex_group_factor = .5
    bpy.context.view_layer.objects.active = o; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh(); nv = len(e.vertices); v = np.empty(nv * 3, np.float32); e.vertices.foreach_get('co', v); e.calc_loop_triangles(); f = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', f)
    bpy.data.objects.remove(o); return v.reshape(-1, 3), f.reshape(-1, 3)
