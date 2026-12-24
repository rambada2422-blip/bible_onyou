"""하늘 · 해 · 무지개 · 대기 원근. 모든 재질이 같은 '공기' 노드 그룹을 지난다."""
import os
from common import *
from nx import G, S, group


def dirv(az, el):
    a, e = rad(az), rad(el); return (math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))


CLOUD_K = 1.62             # 구름을 멀고 낮게: 36쪽처럼 지평선 위에 낮게 깔고 무지개 뒤는 파란 하늘로 비운다
GLOW = dirv(12.5, 4.0)       # 화면에 보이는 해의 자리 (36쪽 기준)
BOW = dirv(1.0, -10.5); BOW_R, BOW_W = 28.0, 3.1   # 무지개 축과 반지름(도)
KEYS = {                      # 시간에 따라 변하는 값: 이름 -> [(프레임, 값)]
    'sunbreak': [(1, .30), (118, .30), (172, 1.0), (288, 1.0)],
    'rainbow':  [(1, .0), (196, .0), (258, 1.0), (288, 1.0)],
    'shafts':   [(1, .0), (138, .0), (178, 1.0), (222, .72), (288, .55)],
}


def controls():
    t = bpy.data.node_groups.get('시간조절')
    if t: return t
    t, g, i, o = group('시간조절', outs=[(k, 'NodeSocketFloat') for k in KEYS])
    for k, ks in KEYS.items():
        n = g.node('ShaderNodeValue'); n.name = n.label = k
        for f, v in ks:
            n.outputs[0].default_value = v; n.outputs[0].keyframe_insert('default_value', frame=f)
        g.link(n.outputs[0], o.inputs[k])
    return t


def ctl(g, k):
    n = g.node('ShaderNodeGroup'); n.node_tree = controls(); return S(g, n.outputs[k], False)


def sec(g):
    """초 단위 시간."""
    n = g.node('ShaderNodeValue'); n.label = '초'; n.outputs[0].driver_add('default_value').driver.expression = 'frame/24.0'; return S(g, n.outputs[0], False)


def sky_group():
    """방향 -> 구름을 뺀 하늘색."""
    if bpy.data.node_groups.get('하늘색'): return bpy.data.node_groups['하늘색']
    t, g, i, o = group('하늘색', ins=[('방향', 'NodeSocketVector')], outs=[('색', 'NodeSocketColor')])
    d = i['방향']; z = g.max(d.xyz[2], 0.0); sb = ctl(g, 'sunbreak')
    ca = g.dot(d, GLOW); ang = g.m('ARCCOSINE', g.clamp(ca, -1, 1)) * (180 / math.pi)
    warm = g.exp(ang * ang * (-1 / (2 * 27.0**2)))
    hor = g.mixc(warm, (.56, .55, .66), (1.05, .66, .33))
    low = g.mixc(warm, (.30, .46, .74), (.72, .60, .50))
    c = g.mixc(g.smooth(z, 0.0, 0.13), hor, low)
    c = g.mixc(g.smooth(z, 0.07, 0.30), c, (.060, .250, .80))
    c = g.mixc(g.smooth(z, 0.22, 0.62), c, (.018, .105, .48))
    # 구름 틈에서 부챗살로 퍼지는 햇살 (아주 느리게 변한다)
    gx, gy, gz = GLOW; rx_ = g.dot(d, dirv(102.5, 0)); rz_ = d.xyz[2] - gz; th = g.m('ARCTAN2', rz_, rx_); T = sec(g)
    ry = g.noise(g.combine(g.m('COSINE', th) * 3.4, g.m('SINE', th) * 3.4, T * .05), 1.0, 3, .65); ry = g.smooth(ry, .44, .66) * g.exp(ang * (-1 / 10.0)) * g.smooth(ang, .8, 4.0) * ctl(g, 'shafts')
    c = c + g.vm('SCALE', (1.0, .70, .34), scale=ry * 1.25)
    # 해 둘레의 빛무리
    k = sb * 0.75 + 0.25
    c = c + g.vm('SCALE', (1.0, .60, .24), scale=g.exp(ang * (-1 / 9.0)) * 1.25 * k)
    c = c + g.vm('SCALE', (1.0, .80, .50), scale=g.exp(ang * ang * (-1 / 4.5)) * 4.6 * k)
    g.link(c, o.inputs[0]); return t


def bow_group():
    """방향 -> 무지개 (색, 알파, 안쪽 밝기). 각도만으로 정해지므로 튜브가 아니라 실제 무지개처럼 시점을 따라간다."""
    if bpy.data.node_groups.get('무지개'): return bpy.data.node_groups['무지개']
    t, g, i, o = group('무지개', ins=[('방향', 'NodeSocketVector')], outs=[('색', 'NodeSocketColor'), ('알파', 'NodeSocketFloat'), ('안쪽', 'NodeSocketFloat')])
    d = i['방향']; ang = g.m('ARCCOSINE', g.clamp(g.dot(d, BOW), -1, 1)) * (180 / math.pi)
    cols = [(0.00, (.30, .06, .62)), (.13, (.22, .10, .80)), (.28, (.05, .30, .98)), (.42, (.03, .74, .82)), (.53, (.12, .86, .28)),
            (.66, (.92, .93, .10)), (.79, (1.0, .52, .04)), (.92, (1.0, .15, .05)), (1.0, (.92, .05, .10))]
    x = (ang - (BOW_R - BOW_W / 2)) / BOW_W
    c = g.ramp(g.clamp(x), cols, 'EASE')
    a = g.smooth(x, -.34, .30) * (1.0 - g.smooth(x, .84, 1.22))
    # 둘째 무지개: 바깥, 색 순서가 반대, 훨씬 옅다
    x2 = ((BOW_R + 10.6) - ang) / (BOW_W * 1.55)
    c2 = g.ramp(g.clamp(x2), cols, 'EASE'); a2 = g.smooth(x2, -.3, .35) * (1.0 - g.smooth(x2, .75, 1.3)) * 0.13
    # 빗줄기의 짙고 옅음
    n = g.noise(d * (1.0, 1.0, .55), 5.5, 3, .55); nz = g.smooth(n, .30, .62, .66, 1.0)
    z = d.xyz[2]; fade = g.smooth(z, -.10, .10, .55, 1.0)
    am = ctl(g, 'rainbow')
    g.link(g.mixc(g.smooth(a - a2, -.02, .02), c2, c), o.inputs[0]); g.link(g.max(a, a2) * nz * fade * am, o.inputs[1])
    g.link((1.0 - g.smooth(ang, BOW_R - 11, BOW_R - BOW_W * .5)) * 0 + g.smooth(ang, BOW_R * .35, BOW_R - 1.4) * (1.0 - g.smooth(ang, BOW_R - 1.6, BOW_R + .2)) * am, o.inputs[2])
    return t


def put_bow(g, c, d, k=1.0):
    n = g.node('ShaderNodeGroup'); n.node_tree = bow_group(); g.link(d, n.inputs[0])
    col, a, ins = S(g, n.outputs[0]), S(g, n.outputs[1]), S(g, n.outputs[2])
    c = c + g.vm('SCALE', (.13, .12, .10), scale=ins * k)
    a = a * k
    return g.mixc(g.clamp(a * .60), c, col * 1.05) + col * (a * .28)


def air_group():
    """표면 셰이더 -> 공기를 지난 셰이더. 거리 안개 + 골짜기 물안개 + 무지개."""
    if bpy.data.node_groups.get('공기'): return bpy.data.node_groups['공기']
    t, g, i, o = group('공기', ins=[('표면', 'NodeSocketShader'), ('안개', 'NodeSocketFloat', 1.0)], outs=[('표면', 'NodeSocketShader')])
    geo = g.node('ShaderNodeNewGeometry'); P = S(g, geo.outputs['Position']); I = S(g, geo.outputs['Incoming'])
    lp = g.node('ShaderNodeLightPath'); L = S(g, lp.outputs['Ray Length'])
    vis = g.max(S(g, lp.outputs['Is Camera Ray']), S(g, lp.outputs['Is Glossy Ray']))
    d = -I; O = P + I * L
    dist = L * (1 / 8800.0)
    # 높이에 따라 옅어지는 물안개의 해석적 적분
    H, z0, rho = 10.0, -57.0, 1 / 600.0
    zp, zo = P.xyz[2], O.xyz[2]
    mv = g.noise(P * (1 / 150.0, 1 / 230.0, 1 / 60.0) - g.combine(sec(g) * .030, 0, 0), 1.0, 3, .5)
    mv = g.smooth(mv, .36, .70, .25, 2.1)
    dz = zp - zo; dz = g.m('ADD', dz, g.m('COMPARE', dz, 0.0, .01) * .02)
    integ = (g.exp((zo - z0) * (-1 / H)) - g.exp((zp - z0) * (-1 / H))) * H / dz
    mist = g.max(L * rho * integ * mv, 0.0) * g.smooth(L, 60, 260)
    sb = ctl(g, 'sunbreak')
    f = 1.0 - g.exp(-(dist + g.min(mist, 1.5)) * i['안개'])
    dx, dy, dzv = d.xyz
    n = g.node('ShaderNodeGroup'); n.node_tree = sky_group()
    g.link(d, n.inputs[0])
    fc = g.vm('MINIMUM', S(g, n.outputs[0]), (1.45, .98, .55)); ang = g.dot(d, GLOW)
    fc = g.mixc(g.smooth(L, 400, 5200) * .55, fc * 1.0, (.36, .47, .70))
    fc = put_bow(g, fc, d, g.smooth(L, 350, 2600) * .9)
    em = g.n('ShaderNodeEmission', {0: fc, 1: 1.0})
    mx = g.n('ShaderNodeMixShader', {0: g.clamp(f, 0, .965) * vis, 1: i['표면'], 2: em})
    g.link(mx, o.inputs[0]); return t


def finish(g, shader, fog=1.0, disp=None):
    """재질 마무리: 공기 그룹을 거쳐 출력."""
    n = g.node('ShaderNodeGroup'); n.node_tree = air_group(); g.link(shader, n.inputs[0]); n.inputs[1].default_value = fog
    out = g.node('ShaderNodeOutputMaterial'); g.link(n.outputs[0], out.inputs[0])
    if disp is not None: g.link(disp, out.inputs[2])


def material(name, sss=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear()
    m.cycles.emission_sampling = 'NONE'
    return m, G(m.node_tree)


def principled(g, color, rough=.7, spec=.35, normal=None, **kw):
    nd = g.node('ShaderNodeBsdfPrincipled')
    g.link(color, nd.inputs['Base Color']); g.link(rough, nd.inputs['Roughness']); g.link(spec, nd.inputs['Specular IOR Level'])
    if normal is not None: g.link(normal, nd.inputs['Normal'])
    for k, v in kw.items(): g.link(v, nd.inputs[k.replace('_', ' ')])
    return S(g, nd.outputs[0], False)


def bump(g, h, strength=.4, dist=.02, normal=None):
    return g.n('ShaderNodeBump', {'Height': h, 'Strength': strength, 'Distance': dist, **({'Normal': normal} if normal else {})}, vec=True)


def world(cloud_tex=None, drift=1.4):
    w = bpy.data.worlds.new('하늘'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes.clear()
    g = G(w.node_tree); d = g.norm(g.n('ShaderNodeTexCoord', out='Generated', vec=True))
    n = g.node('ShaderNodeGroup'); n.node_tree = sky_group(); g.link(d, n.inputs[0]); c = S(g, n.outputs[0])
    if cloud_tex:
        c = cloud_tex(g, c, d)
    c = put_bow(g, c, d, 1.0)
    lp = g.node('ShaderNodeLightPath'); cam = g.max(S(g, lp.outputs['Is Camera Ray']), g.max(S(g, lp.outputs['Is Glossy Ray']), S(g, lp.outputs['Is Transmission Ray'])))
    bg = g.n('ShaderNodeBackground', {0: c, 1: g.m('MULTIPLY_ADD', cam, -.30, 1.12)})
    out = g.node('ShaderNodeOutputWorld'); g.link(bg, out.inputs[0])
    w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 512
    return w


def cloud_layer(path):
    """3D 볼륨 구름을 구운 파노라마를 하늘 돔에 얹는다. 천천히 흐르고 가장자리가 조금씩 변한다."""
    import clouds
    def f(g, c, d):
        x, y, z = d.xyz; t = sec(g); wv = g.noise(d * 7.0 + g.combine(0, 0, t * .012), 1.0, 4, .6, out=1) - (.5, .5, .5); wx, wy, wz = wv.xyz; w2 = g.noise(d * 60.0 + g.combine(t * .03, 0, t * .02), 1.0, 4, .62, out=1) - (.5, .5, .5); ax, ay, _ = w2.xyz
        lon = 12.5 + (g.m('ARCTAN2', x, y) * (180 / math.pi) - 12.5) * CLOUD_K - t * .075 + wx * (.55 + t * .035) + ax * .34; el = g.m('ARCSINE', g.clamp(z, -1, 1)) * (180 / math.pi); lat = el * CLOUD_K + wy * (.45 + t * .02) + ay * .30
        uv = g.combine((lon + clouds.LON) / (2 * clouds.LON), (lat - clouds.LAT0) / (clouds.LAT1 - clouds.LAT0), 0)
        im = bpy.data.images.load(path, check_existing=True); im.alpha_mode = 'CHANNEL_PACKED'; im.colorspace_settings.name = 'Linear Rec.709'
        n = g.node('ShaderNodeTexImage', image=im, extension='MIRROR', interpolation='Cubic'); g.link(uv, n.inputs[0]); col, a = S(g, n.outputs['Color']), S(g, n.outputs['Alpha'], False)
        n2_ = g.node('ShaderNodeTexImage', image=im, extension='REPEAT', interpolation='Cubic'); g.link(g.combine((lon * .93 + clouds.LON) / (2 * clouds.LON) + .56, (lat * .96 - clouds.LAT0) / (clouds.LAT1 - clouds.LAT0), 0), n2_.inputs[0]); far = g.smooth(g.abs(lon) + wy * 3.0, clouds.LON - 13.0, clouds.LON - 2.0); col, a = g.mixc(far, col, S(g, n2_.outputs['Color'])), a * (1.0 - far) + S(g, n2_.outputs['Alpha'], False) * far; a = g.clamp(a); gap = 1.0 - g.smooth(el + wx * 6.0, 12.5, 19.0) * .86; high = 1.0 - g.smooth(el + wx * 5.0, 20.0, 27.0); a = a * gap * high * (1.0 - (1.0 - g.smooth(g.m('ARCCOSINE', g.clamp(g.dot(d, GLOW), -1, 1)) * (180 / math.pi) + wy * 2.0, 1.6, 6.0)) * .80); col = g.vm('SCALE', col, scale=gap * high)
        sb = ctl(g, 'sunbreak'); ang = g.m('ARCCOSINE', g.clamp(g.dot(d, GLOW), -1, 1)) * (180 / math.pi); near = g.exp(ang * (-1 / 21.0))
        tint = g.mixc(near, (1.30, 1.04, .78), (1.85, 1.12, .50)); lit = g.vm('MULTIPLY', col, tint) * (sb * .42 + .62); edge = a * (1.0 - a) * 4.0
        hz = g.smooth(z, .0, .16); base = g.vm('MULTIPLY', c, (1, 1, 1)); lit = g.mixc((1.0 - hz) * .34, lit, base * a)          # 지평선 쪽 구름은 공기에 잠긴다
        return c * (1.0 - a) + lit + g.vm('SCALE', (1.6, .95, .45), scale=edge * near * (sb * .8 + .15) * .55)
    return f
