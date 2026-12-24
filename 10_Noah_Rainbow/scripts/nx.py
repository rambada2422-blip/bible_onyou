"""노드 트리를 수식처럼 쓰기 위한 작은 도우미 (셰이더·지오메트리 노드 공용)."""
import bpy


class S:
    """소켓 래퍼. 사칙연산을 Math / Vector Math 노드로 바꾼다."""
    def __init__(self, g, sock, vec=None):
        self.g, self.s = g, sock
        self.v = (sock.type in {'VECTOR', 'RGBA', 'ROTATION'}) if vec is None else vec

    def _bin(self, op, o, rev=False):
        a, b = (o, self) if rev else (self, o)
        va = isinstance(a, S) and a.v or isinstance(a, (tuple, list))
        vb = isinstance(b, S) and b.v or isinstance(b, (tuple, list))
        if va or vb:
            if op == 'MULTIPLY' and (va != vb):
                return self.g.vm('SCALE', a if va else b, scale=b if va else a)
            if op == 'DIVIDE' and va and not vb:
                return self.g.vm('SCALE', a, scale=(self.g.m('DIVIDE', 1.0, b)))
            return self.g.vm(op, a, b)
        return self.g.m(op, a, b)

    def __add__(s, o): return s._bin('ADD', o)
    def __radd__(s, o): return s._bin('ADD', o, True)
    def __sub__(s, o): return s._bin('SUBTRACT', o)
    def __rsub__(s, o): return s._bin('SUBTRACT', o, True)
    def __mul__(s, o): return s._bin('MULTIPLY', o)
    def __rmul__(s, o): return s._bin('MULTIPLY', o, True)
    def __truediv__(s, o): return s._bin('DIVIDE', o)
    def __rtruediv__(s, o): return s._bin('DIVIDE', o, True)
    def __pow__(s, o): return s.g.m('POWER', s, o)
    def __neg__(s): return s * -1.0

    @property
    def xyz(self):
        n = self.g.node('ShaderNodeSeparateXYZ'); self.g.link(self, n.inputs[0])
        return [S(self.g, o) for o in n.outputs]


class G:
    def __init__(self, tree):
        self.t = tree; self.i = 0

    def node(self, idname, **props):
        n = self.t.nodes.new(idname)
        n.location = ((self.i % 24) * 190, -(self.i // 24) * 260); self.i += 1
        for k, v in props.items(): setattr(n, k, v)
        return n

    def link(self, a, sock):
        if isinstance(a, S): self.t.links.new(a.s, sock)
        elif a is None: pass
        elif isinstance(a, bpy.types.NodeSocket): self.t.links.new(a, sock)
        else:
            if sock.type == 'RGBA' and hasattr(a, '__len__') and len(a) == 3: a = (*a, 1)
            if sock.type in {'VECTOR', 'RGBA'} and not hasattr(a, '__len__'):
                a = (a, a, a) if sock.type == 'VECTOR' else (a, a, a, 1)
            sock.default_value = a

    def n(self, idname, inputs=None, out=0, props=None, vec=None):
        """노드를 만들고 입력을 잇고 출력 하나(또는 전체)를 돌려준다."""
        nd = self.node(idname, **(props or {}))
        for k, v in (inputs or {}).items(): self.link(v, nd.inputs[k])
        if out is None: return nd
        return S(self, nd.outputs[out], vec)

    def m(self, op, a, b=None, c=None, clamp=False):
        nd = self.node('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is not None: self.link(v, nd.inputs[i])
        return S(self, nd.outputs[0], False)

    def vm(self, op, a, b=None, scale=None):
        nd = self.node('ShaderNodeVectorMath', operation=op)
        self.link(a, nd.inputs[0])
        if b is not None: self.link(b, nd.inputs[1])
        if scale is not None: self.link(scale, nd.inputs['Scale'])
        o = 1 if op in {'DOT_PRODUCT', 'LENGTH', 'DISTANCE'} else 0
        return S(self, nd.outputs[o], o == 0)

    def dot(s, a, b): return s.vm('DOT_PRODUCT', a, b)
    def length(s, a): return s.vm('LENGTH', a)
    def norm(s, a): return s.vm('NORMALIZE', a)
    def clamp(s, a, lo=0.0, hi=1.0): return s.m('MINIMUM', s.m('MAXIMUM', a, lo), hi)
    def exp(s, a): return s.m('EXPONENT', a)
    def max(s, a, b): return s.m('MAXIMUM', a, b)
    def min(s, a, b): return s.m('MINIMUM', a, b)
    def abs(s, a): return s.m('ABSOLUTE', a)

    def smooth(s, a, e0, e1, to0=0.0, to1=1.0):
        nd = s.node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        for k, v in zip((0, 1, 2, 3, 4), (a, e0, e1, to0, to1)): s.link(v, nd.inputs[k])
        return S(s, nd.outputs[0], False)

    def combine(s, x, y, z): return s.n('ShaderNodeCombineXYZ', {0: x, 1: y, 2: z}, vec=True)

    def mixc(s, f, a, b, mode='MIX'):
        nd = s.node('ShaderNodeMix', data_type='RGBA', blend_type=mode)
        s.link(f, nd.inputs[0]); s.link(a, nd.inputs[6]); s.link(b, nd.inputs[7])
        return S(s, nd.outputs[2], True)

    def ramp(s, f, stops, interp='LINEAR'):
        nd = s.node('ShaderNodeValToRGB'); s.link(f, nd.inputs[0])
        cr = nd.color_ramp; cr.interpolation = interp
        while len(cr.elements) < len(stops): cr.elements.new(0.5)
        for e, (p, c) in zip(cr.elements, stops):
            e.position = p; e.color = (*c, 1) if len(c) == 3 else c
        return S(s, nd.outputs[0], True)

    def noise(s, vec, scale=1.0, detail=2.0, rough=0.5, w=None, out=0, lac=2.0, dist=0.0, ntype='FBM'):
        nd = s.node('ShaderNodeTexNoise', noise_dimensions='4D' if w is not None else '3D', noise_type=ntype)
        s.link(vec, nd.inputs['Vector'])
        if w is not None: s.link(w, nd.inputs['W'])
        for k, v in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Lacunarity', lac), ('Distortion', dist)):
            s.link(v, nd.inputs[k])
        return S(s, nd.outputs[out], out == 1)


def group(name, kind='ShaderNodeTree', ins=(), outs=()):
    t = bpy.data.node_groups.new(name, kind)
    for n, ty, *d in ins:
        k = t.interface.new_socket(n, in_out='INPUT', socket_type=ty)
        if d: k.default_value = d[0]
    for n, ty in outs: t.interface.new_socket(n, in_out='OUTPUT', socket_type=ty)
    g = G(t); gi = g.node('NodeGroupInput'); go = g.node('NodeGroupOutput')
    return t, g, {s.name: S(g, s) for s in gi.outputs if s.name}, go
