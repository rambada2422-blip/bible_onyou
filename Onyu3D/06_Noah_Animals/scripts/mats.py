"""재질: rest(기준 자세 좌표)로 무늬·주름을 고정해 움직여도 미끄러지지 않는다."""
import bpy
HAZE=(.47,.60,.80)
def _mat(name):
    m=bpy.data.materials.get(name)
    if m: bpy.data.materials.remove(m)
    m=bpy.data.materials.new(name)
    if not m.node_tree: m.use_nodes=True
    return m
class N:
    def __init__(s,m): s.m=m; s.t=m.node_tree; s.n=s.t.nodes; s.b=next(x for x in s.n if x.type=='BSDF_PRINCIPLED'); s.o=next(x for x in s.n if x.type=='OUTPUT_MATERIAL')
    def add(s,ty,**k):
        x=s.n.new(ty)
        for a,v in k.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b); return b
    def attr(s,nm,out='Color'): x=s.add('ShaderNodeAttribute'); x.attribute_name=nm; return x.outputs[out]
    def math(s,op,a,b=None,c=None,clamp=False):
        x=s.add('ShaderNodeMath',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if isinstance(v,(int,float)): x.inputs[i].default_value=v
            else: s.l(v,x.inputs[i])
        return x.outputs[0]
    def ss(s,v,a,b,x0=0.,x1=1.):
        x=s.add('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP'); s.l(v,x.inputs[0]); x.inputs[1].default_value=a; x.inputs[2].default_value=b; x.inputs[3].default_value=x0; x.inputs[4].default_value=x1; return x.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.add('ShaderNodeMix',data_type='RGBA',blend_type=mode,clamp_factor=True)
        for i,v in ((0,f),(6,a),(7,b)):
            if isinstance(v,(int,float)): x.inputs[i].default_value=v
            elif isinstance(v,tuple): x.inputs[i].default_value=(*v,1)
            else: s.l(v,x.inputs[i])
        return x.outputs[2]
    def noise(s,vec,scale,detail=3,rough=.55,dist=0.,out=0):
        x=s.add('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; x.inputs['Distortion'].default_value=dist
        if vec is not None: s.l(vec,x.inputs['Vector'])
        return x.outputs[out]
    def voro(s,vec,scale,feature='F1',rnd=1.,out=0):
        x=s.add('ShaderNodeTexVoronoi',feature=feature); x.inputs['Scale'].default_value=scale; x.inputs['Randomness'].default_value=rnd; s.l(vec,x.inputs['Vector']); return x.outputs[out]
    def vmap(s,vec,scale=(1,1,1),loc=(0,0,0),rot=(0,0,0)):
        x=s.add('ShaderNodeMapping'); x.inputs['Scale'].default_value=scale; x.inputs['Location'].default_value=loc; x.inputs['Rotation'].default_value=rot; s.l(vec,x.inputs['Vector']); return x.outputs[0]
    def vadd(s,a,b,k):
        c=s.add('ShaderNodeVectorMath',operation='SUBTRACT'); s.l(b,c.inputs[0]); c.inputs[1].default_value=(.5,.5,.5); d=s.add('ShaderNodeVectorMath',operation='SCALE'); s.l(c.outputs[0],d.inputs[0]); d.inputs['Scale'].default_value=k
        e=s.add('ShaderNodeVectorMath',operation='ADD'); s.l(a,e.inputs[0]); s.l(d.outputs[0],e.inputs[1]); return e.outputs[0]
    def bump(s,h,dist,strength=1.,prev=None):
        x=s.add('ShaderNodeBump'); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist; s.l(h,x.inputs['Height'])
        if prev is not None: s.l(prev,x.inputs['Normal'])
        return x.outputs[0]
    def set(s,**k):
        for a,v in k.items():
            i=s.b.inputs[a.replace('_',' ')]
            if isinstance(v,(int,float,tuple)): i.default_value=v
            else: s.l(v,i)
    def hsv(s,col,h=.5,sa=1.,v=1.):
        x=s.add('ShaderNodeHueSaturation')
        for i,q in ((0,h),(1,sa),(2,v)):
            if isinstance(q,(int,float)): x.inputs[i].default_value=q
            else: s.l(q,x.inputs[i])
        s.l(col,x.inputs[4]) if x.inputs[4].type=='RGBA' else s.l(col,x.inputs['Color']); return x.outputs[0]

def cloud_shadow(g,shader):
    """천천히 흐르는 구름 그림자. 주인공이 걷는 앞마당과 방주 문 쪽은 늘 해가 든다."""
    from world import SUN; n=g.nodes; L=g.links.new
    def M(op,a,b=None,c=None):
        q=n.new('ShaderNodeMath'); q.operation=op
        for k,v in enumerate((a,b,c)):
            if v is None: continue
            if hasattr(v,'links') or hasattr(v,'is_linked'): L(v,q.inputs[k])
            else: q.inputs[k].default_value=v
        return q.outputs[0]
    p=n.new('ShaderNodeSeparateXYZ'); L(n.new('ShaderNodeNewGeometry').outputs['Position'],p.inputs[0]); x=M('MULTIPLY_ADD',p.outputs[2],-SUN[0]/SUN[2],p.outputs[0]); y=M('MULTIPLY_ADD',p.outputs[2],-SUN[1]/SUN[2],p.outputs[1]); c=n.new('ShaderNodeCombineXYZ'); L(x,c.inputs[0]); L(y,c.inputs[1]); tm=n.new('ShaderNodeValue'); d=tm.outputs[0].driver_add('default_value'); d.driver.expression='frame/24*9'; L(M('MULTIPLY',tm.outputs[0],-1.),c.inputs[2]) if 0 else None
    a=n.new('ShaderNodeVectorMath'); a.operation='ADD'; L(c.outputs[0],a.inputs[0]); c2=n.new('ShaderNodeCombineXYZ'); L(M('MULTIPLY',tm.outputs[0],-1.),c2.inputs[0]); L(M('MULTIPLY',tm.outputs[0],-.45),c2.inputs[1]); L(c2.outputs[0],a.inputs[1]); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=.0052; t.inputs['Detail'].default_value=3; L(a.outputs[0],t.inputs['Vector'])
    f=n.new('ShaderNodeMapRange'); f.interpolation_type='SMOOTHSTEP'; L(t.outputs[0],f.inputs[0]); f.inputs[1].default_value=.47; f.inputs[2].default_value=.60; r=M('SQRT',M('ADD',M('POWER',p.outputs[0],2.),M('POWER',M('MULTIPLY',M('ADD',p.outputs[1],48.),.9),2.))); k=n.new('ShaderNodeMapRange'); k.interpolation_type='SMOOTHSTEP'; L(r,k.inputs[0]); k.inputs[1].default_value=66; k.inputs[2].default_value=125
    lp=n.new('ShaderNodeLightPath'); v=M('MULTIPLY',M('MULTIPLY',M('MULTIPLY',f.outputs[0],k.outputs[0]),.62),lp.outputs['Is Camera Ray']); bl=n.new('ShaderNodeBsdfDiffuse'); bl.inputs[0].default_value=(.004,.007,.014,1); mx=n.new('ShaderNodeMixShader'); L(v,mx.inputs[0]); L(shader,mx.inputs[1]); L(bl.outputs[0],mx.inputs[2]); return mx.outputs[0]
def suncol(g,em):
    """해 쪽 공기는 금빛, 반대쪽은 푸른빛"""
    from world import SUN; n=g.nodes; L=g.links.new; v=n.new('ShaderNodeVectorMath'); v.operation='DOT_PRODUCT'; L(n.new('ShaderNodeNewGeometry').outputs['Incoming'],v.inputs[0]); v.inputs[1].default_value=[-q for q in SUN]; r=n.new('ShaderNodeMapRange'); r.interpolation_type='SMOOTHSTEP'; L(v.outputs['Value'],r.inputs[0]); r.inputs[1].default_value=.15; r.inputs[2].default_value=.95; m=n.new('ShaderNodeMix'); m.data_type='RGBA'; L(r.outputs[0],m.inputs[0]); m.inputs[6].default_value=(*HAZE,1); m.inputs[7].default_value=(1.05,.80,.50,1); L(m.outputs[2],em.inputs[0])
def haze_group():
    g=bpy.data.node_groups.get('AerialHaze')
    if g: return g
    g=bpy.data.node_groups.new('AerialHaze','ShaderNodeTree'); g.interface.new_socket('Shader',in_out='INPUT',socket_type='NodeSocketShader'); g.interface.new_socket('Shader',in_out='OUTPUT',socket_type='NodeSocketShader')
    n=g.nodes; i=n.new('NodeGroupInput'); o=n.new('NodeGroupOutput'); c=n.new('ShaderNodeCameraData'); lp=n.new('ShaderNodeLightPath')
    m=n.new('ShaderNodeMath'); m.operation='MULTIPLY'; m.inputs[1].default_value=-1/2700.; m.name='density'; e=n.new('ShaderNodeMath'); e.operation='EXPONENT'; s=n.new('ShaderNodeMath'); s.operation='SUBTRACT'; s.inputs[0].default_value=1
    k=n.new('ShaderNodeMath'); k.operation='MULTIPLY'; k2=n.new('ShaderNodeMath'); k2.operation='MULTIPLY'; k2.inputs[1].default_value=.92; em=n.new('ShaderNodeEmission'); em.name='hazecol'; em.inputs[0].default_value=(*HAZE,1); em.inputs[1].default_value=1.; mx=n.new('ShaderNodeMixShader')
    L=g.links.new; sh=cloud_shadow(g,i.outputs[0]); suncol(g,em); L(c.outputs['View Distance'],m.inputs[0]); L(m.outputs[0],e.inputs[0]); L(e.outputs[0],s.inputs[1]); L(s.outputs[0],k2.inputs[0]); L(k2.outputs[0],k.inputs[0]); L(lp.outputs['Is Camera Ray'],k.inputs[1]); L(k.outputs[0],mx.inputs[0]); L(sh,mx.inputs[1]); L(em.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0]); return g
def finish(q,shader=None,haze=True):
    s=shader or q.b.outputs[0]
    if haze: g=q.add('ShaderNodeGroup'); g.node_tree=haze_group(); q.l(s,g.inputs[0]); s=g.outputs[0]
    q.l(s,q.o.inputs['Surface']); q.m.use_backface_culling=False; return q.m
def objrand(q): return q.add('ShaderNodeObjectInfo').outputs['Random']

def skin(kind):
    kind={'goatb':'goat'}.get(kind,kind)
    q=N(_mat(f'{kind}_skin')); col=q.attr('Col'); rest=q.attr('rest','Vector'); aux=q.attr('aux','Fac')
    if kind=='elephant':
        # 큰 주름(가로로 늘어진 접힘) + 잔 그물 주름. 코(aux=1)에서는 고리 주름만 남긴다
        w=q.vadd(rest,q.noise(rest,1.7,3,out=1),.5); a=q.voro(q.vmap(w,(1,1,2.6)),5.5,'DISTANCE_TO_EDGE'); b=q.voro(q.vmap(q.vadd(rest,q.noise(rest,9,2,out=1),.10),(1,1,1.7)),24,'DISTANCE_TO_EDGE'); ha=q.ss(a,0,.10); hb=q.ss(b,0,.30); nz=q.noise(rest,42,4); sag=q.noise(q.vmap(w,(.6,.6,4.)),3.2,4)
        nt=q.math('SUBTRACT',1.,q.math('MULTIPLY',aux,.8)); h=q.math('ADD',q.math('MULTIPLY',q.math('MULTIPLY',ha,.26),nt),q.math('ADD',q.math('MULTIPLY',hb,.16),q.math('ADD',q.math('MULTIPLY',nz,.16),q.math('MULTIPLY',sag,.55))))
        ca=q.math('MULTIPLY',q.math('MULTIPLY',q.math('SUBTRACT',1.,ha),.18),nt); c=q.mix(ca,col,(.10,.068,.05)); c=q.mix(q.math('MULTIPLY',q.math('SUBTRACT',1.,hb),.14),c,(.10,.07,.05)); c=q.mix(q.ss(q.noise(rest,1.3,5),.48,.70,0,.42),c,(.40,.27,.165)); c=q.mix(q.ss(sag,.55,.35,0,.30),c,(.12,.085,.065))
        q.set(Base_Color=c,Roughness=.80,Specular_IOR_Level=.28,Normal=q.bump(h,.020,.75))
    elif kind=='giraffe':
        w=q.vadd(rest,q.noise(rest,5.,2,out=1),.10); sc=q.vmap(w,(1.,1.,.78)); d=q.voro(sc,5.6,'DISTANCE_TO_EDGE',.85); cc=q.voro(sc,5.6,'F1',.85,1); e=q.math('ADD',d,q.math('MULTIPLY',q.math('SUBTRACT',q.noise(rest,26,3),.5),.10))
        p=q.math('MULTIPLY',q.ss(e,.065,.115),q.ss(aux,.12,.75)); sep=q.add('ShaderNodeSeparateColor'); q.l(cc,sep.inputs[0]); pc=q.mix(sep.outputs[0],(.235,.085,.028),(.37,.150,.050)); pc=q.mix(q.ss(d,.10,.34,0,.45),pc,(.15,.050,.018))
        fine=q.noise(q.vmap(rest,(1,1,.25)),130,2); c=q.mix(p,col,pc); c=q.hsv(c,v=q.ss(fine,.2,.8,.82,1.14)); q.set(Base_Color=c,Roughness=.72,Specular_IOR_Level=.28,Normal=q.bump(fine,.002,.5),Sheen_Weight=.25,Sheen_Roughness=.5)
    elif kind=='zebra':
        n=q.noise(rest,9.,3); f=q.math('ADD',aux,q.math('MULTIPLY',q.math('SUBTRACT',n,.5),.16)); s=q.math('SINE',q.math('MULTIPLY',f,6.28318)); st=q.ss(s,-.12,.16); fine=q.noise(q.vmap(rest,(.35,1,1)),160,2); blk=q.attr('blk','Fac'); k=q.math('MULTIPLY',st,blk); c=q.mix(k,col,(.018,.013,.011)); c=q.hsv(c,v=q.ss(fine,.2,.8,.85,1.12)); q.set(Base_Color=c,Roughness=.68,Specular_IOR_Level=.3,Normal=q.bump(fine,.0015,.5),Sheen_Weight=.2,Sheen_Roughness=.45)
    elif kind in ('sheep',):
        w=q.vadd(rest,q.noise(rest,14,2,out=1),.05); v=q.voro(w,34,'F1'); curl=q.math('SINE',q.math('MULTIPLY',v,20.)); h=q.math('ADD',q.math('MULTIPLY',q.math('SUBTRACT',1.,v),.8),q.math('MULTIPLY',curl,.25)); wool=q.math('MULTIPLY',aux,1.); c=q.mix(q.math('MULTIPLY',q.ss(v,.25,.75),q.math('MULTIPLY',wool,.55)),col,(.36,.22,.105)); fine=q.noise(rest,120,2); c=q.hsv(c,v=q.ss(fine,.2,.8,.88,1.1))
        bs=q.add('ShaderNodeBump'); bs.inputs['Distance'].default_value=.016; q.l(h,bs.inputs['Height']); q.l(q.math('MULTIPLY',wool,.85),bs.inputs['Strength']); q.set(Base_Color=c,Roughness=.9,Specular_IOR_Level=.12,Normal=bs.outputs[0],Sheen_Weight=.5,Sheen_Roughness=.6)
    else:
        fine=q.noise(q.vmap(rest,(.35,1,.6)),{'rabbit':700}.get(kind,170),3); c=q.hsv(col,v=q.ss(fine,.2,.8,.78,1.18)); q.set(Base_Color=c,Roughness=.78,Specular_IOR_Level=.22,Normal=q.bump(fine,{'rabbit':.0006}.get(kind,.002),.6),Sheen_Weight=.35,Sheen_Roughness=.5)
    v=q.ss(objrand(q),0,1,.86,1.12); src=q.b.inputs['Base Color'].links[0].from_socket; q.set(Base_Color=q.hsv(src,v=v)); return finish(q)
def plain(name,rough,spec=.3,sheen=0.,trans=0.,coat=0.,bump=None):
    q=N(_mat(name)); col=q.attr('Col'); q.set(Base_Color=col,Roughness=rough,Specular_IOR_Level=spec,Sheen_Weight=sheen,Coat_Weight=coat,Coat_Roughness=.02)
    if bump: r=q.attr('rest','Vector'); q.set(Normal=q.bump(q.noise(r,bump,3),.3/bump,.6))
    sh=None
    if trans: t=q.add('ShaderNodeBsdfTranslucent'); q.l(q.hsv(col,.485,1.5,1.25),t.inputs[0]); m=q.add('ShaderNodeMixShader'); m.inputs[0].default_value=trans; q.l(q.b.outputs[0],m.inputs[1]); q.l(t.outputs[0],m.inputs[2]); sh=m.outputs[0]
    return finish(q,sh)
_c={}
def animal_mats(kind):
    """재질 칸 0 가죽 1 눈 2 뿔·상아·발굽 3 갈기 4 귀"""
    if 'eye' not in _c: _c['eye']=plain('eye',.08,.6,coat=1.); _c['horn']=plain('horn',.42,.45,bump=40); _c['hair']=plain('hair_mesh',.6,.35,sheen=.2)
    if kind not in _c: _c[kind]=skin(kind); _c[kind+'e']=plain(kind+'_ear',.8,.2,sheen=.2,trans=.12 if kind=='elephant' else .38,bump=12 if kind=='elephant' else None)
    return [_c[kind],_c['eye'],_c['horn'],_c['hair'],_c[kind+'e']]
