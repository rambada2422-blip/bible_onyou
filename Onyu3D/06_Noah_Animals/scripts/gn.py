"""지오메트리 노드: 흩뿌리기(바람), 행렬(길을 따라 걷기), 털"""
import bpy
class G:
    def __init__(s,name):
        s.g=bpy.data.node_groups.new(name,'GeometryNodeTree'); s.g.is_modifier=True; s.g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); s.g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry'); s.i=s.a('NodeGroupInput'); s.o=s.a('NodeGroupOutput')
    def a(s,t,**k):
        n=s.g.nodes.new(t)
        for x,v in k.items(): setattr(n,x,v)
        return n
    def set(s,sock,v):
        if isinstance(v,bpy.types.NodeSocket): s.g.links.new(v,sock)
        elif v is not None: sock.default_value=v
    def attr(s,n,ty='FLOAT'):
        x=s.a('GeometryNodeInputNamedAttribute',data_type=ty); x.inputs['Name'].default_value=n; return next(o for o in x.outputs if o.enabled and o.name=='Attribute')
    def m(s,op,a,b=None,c=None):
        x=s.a('ShaderNodeMath',operation=op); [s.set(x.inputs[i],v) for i,v in enumerate((a,b,c)) if v is not None]; return x.outputs[0]
    def v(s,op,a,b=None,k=None):
        x=s.a('ShaderNodeVectorMath',operation=op); s.set(x.inputs[0],a)
        if b is not None: s.set(x.inputs[1],b)
        if k is not None: s.set(x.inputs['Scale'],k)
        return x.outputs['Value'] if op in('LENGTH','DOT_PRODUCT','DISTANCE') else x.outputs[0]
    def xyz(s,x=0.,y=0.,z=0.): n=s.a('ShaderNodeCombineXYZ'); [s.set(n.inputs[i],v) for i,v in enumerate((x,y,z))]; return n.outputs[0]
    def sep(s,v): n=s.a('ShaderNodeSeparateXYZ'); s.set(n.inputs[0],v); return n.outputs
    def noise(s,vec,sc,det=1.): n=s.a('ShaderNodeTexNoise'); s.set(n.inputs['Vector'],vec); n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=det; return n.outputs[0]
    def t(s): return s.a('GeometryNodeInputSceneTime').outputs['Seconds']
    def pos(s): return s.a('GeometryNodeInputPosition').outputs[0]
    def euler(s,v): n=s.a('FunctionNodeEulerToRotation'); s.set(n.inputs[0],v); return n.outputs[0]
    def coll(s,c): n=s.a('GeometryNodeCollectionInfo'); n.inputs['Collection'].default_value=c; n.inputs['Separate Children'].default_value=True; n.inputs['Reset Children'].default_value=True; return n.outputs[0]
    def iop(s,geo,inst,idx,rot,sc):
        n=s.a('GeometryNodeInstanceOnPoints'); s.set(n.inputs['Points'],geo); s.set(n.inputs['Instance'],inst); n.inputs['Pick Instance'].default_value=True; s.set(n.inputs['Instance Index'],idx); s.set(n.inputs['Rotation'],rot); s.set(n.inputs['Scale'],sc); return n.outputs[0]
    def out(s,geo): s.g.links.new(geo,s.o.inputs[0]); return s.g
def scatter(name,coll,wind=.12,speed=1.):
    """점마다 idx, rot, sc 속성. 바람: 들판을 훑고 지나가는 물결 + 잔떨림"""
    g=G('흩뿌리기_'+name); p=g.pos(); t=g.t(); w=g.v('ADD',g.v('MULTIPLY',p,(.13,.13,0)),g.xyz(g.m('MULTIPLY',t,-.42*speed),g.m('MULTIPLY',t,-.16*speed),0.)); gust=g.m('SUBTRACT',g.noise(w,1.,2.),.42); q=g.v('ADD',g.v('MULTIPLY',p,(1.7,1.7,0)),g.xyz(g.m('MULTIPLY',t,-1.3*speed),0.,g.m('MULTIPLY',t,.5))); fl=g.m('SUBTRACT',g.noise(q,1.,1.),.5)
    amp=g.m('ADD',g.m('MULTIPLY',gust,wind*2.2),g.m('MULTIPLY',fl,wind*.9)); yaw=g.attr('rot'); wr=g.a('FunctionNodeRotateRotation',rotation_space='GLOBAL'); g.set(wr.inputs[0],g.euler(g.xyz(0.,0.,yaw))); g.set(wr.inputs[1],g.euler(g.xyz(g.m('MULTIPLY',amp,-.35),amp,0.))); i=g.iop(g.i.outputs[0],g.coll(coll),g.attr('idx','INT'),wr.outputs[0],g.attr('sc')); return g.out(i)
def points(name,P,attrs,c):
    me=bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co',P.astype('f').ravel())
    for k,v in attrs.items():
        ty={'i':'INT','f':'FLOAT'}[v.dtype.kind]; a=me.attributes.new(k,ty,'POINT'); a.data.foreach_set('value',v.astype('i' if ty=='INT' else 'f'))
    o=bpy.data.objects.new(name,me); c.objects.link(o); return o
def march(name,coll,curve_pts,K,fps_len):
    """행렬: 점 속성 base(종 시작 번호), s0, lat, stride, v, sc, ph. 길 곡선을 샘플해 걸음 위상에 맞는 자세 메시를 고른다"""
    g=G(name); t=g.t(); oi=g.a('GeometryNodeObjectInfo'); oi.inputs['Object'].default_value=curve_pts; s=g.m('ADD',g.attr('s0'),g.m('MULTIPLY',g.attr('v'),t))
    def samp(q):
        n=g.a('GeometryNodeSampleCurve',mode='LENGTH',use_all_curves=False); g.set(n.inputs['Curves'],oi.outputs['Geometry']); g.set(n.inputs['Length'],q); return next(o for o in n.outputs if o.name=='Position'),next(o for o in n.outputs if o.name=='Tangent')
    p,_=samp(s); f,_=samp(g.m('ADD',s,g.attr('half'))); b,_=samp(g.m('SUBTRACT',s,g.attr('half'))); d=g.v('NORMALIZE',g.v('SUBTRACT',f,b)); x,y,z=g.sep(d); yaw=g.m('ARCTAN2',y,x); pit=g.m('MULTIPLY',g.m('ARCSINE',z),-1.); lat=g.v('SCALE',g.v('NORMALIZE',g.xyz(g.m('MULTIPLY',y,-1.),x,0.)),k=g.attr('lat')); sp=g.a('GeometryNodeSetPosition'); g.set(sp.inputs['Geometry'],g.i.outputs[0]); g.set(sp.inputs['Position'],g.v('ADD',g.v('SCALE',g.v('ADD',f,b),k=.5),lat))
    ph=g.m('FRACT',g.m('ADD',g.m('DIVIDE',g.m('MULTIPLY',g.attr('v'),t),g.attr('stride')),g.attr('ph'))); idx=g.m('ADD',g.attr('base'),g.m('FLOOR',g.m('MULTIPLY',ph,float(K)))); n=g.iop(sp.outputs[0],g.coll(coll),g.m('ROUND',idx),g.euler(g.xyz(0.,pit,yaw)),g.attr('sc')); return g.out(n)
def flock(name,coll):
    """새 떼: 점 속성 vx vy vz(속도), base, K, T0, ph, sc, bank, on(나타나는 때, 초)"""
    g=G(name); t=g.t(); vel=g.xyz(g.attr('vx'),g.attr('vy'),g.attr('vz')); p=g.pos(); wob=g.xyz(0.,0.,g.m('MULTIPLY',g.m('SINE',g.m('ADD',g.m('MULTIPLY',t,1.3),g.m('MULTIPLY',g.attr('ph'),21.))),.22)); sp=g.a('GeometryNodeSetPosition'); g.set(sp.inputs['Geometry'],g.i.outputs[0]); g.set(sp.inputs['Position'],g.v('ADD',g.v('ADD',p,g.v('SCALE',vel,k=t)),wob)); yaw=g.m('ARCTAN2',g.attr('vy'),g.attr('vx')); ph=g.m('FRACT',g.m('ADD',g.m('DIVIDE',t,g.attr('T0')),g.attr('ph'))); idx=g.m('ADD',g.attr('base'),g.m('FLOOR',g.m('MULTIPLY',ph,g.attr('K')))); n=g.iop(sp.outputs[0],g.coll(coll),g.m('ROUND',idx),g.euler(g.xyz(g.attr('bank'),-.03,yaw)),g.m('MULTIPLY',g.attr('sc'),g.m('GREATER_THAN',t,g.attr('on')))); return g.out(n)
def fur(name,density,obj,seed=0,rad=.00022,seg=3,comb=.85,curl=.0):
    """털: 기준 자세 표면에 고정된 점 → 변형된 표면 위치·결 방향을 읽어 가닥을 세운다(떨림 없음)"""
    g=G(name); oi=g.a('GeometryNodeObjectInfo'); oi.inputs['Object'].default_value=obj; geo=oi.outputs['Geometry']; pos=g.pos(); st=g.a('GeometryNodeStoreNamedAttribute',data_type='FLOAT_VECTOR',domain='POINT'); g.set(st.inputs['Geometry'],geo); st.inputs['Name'].default_value='dpos'; g.set(next(i for i in st.inputs if i.name=='Value' and i.enabled),pos); D=st.outputs[0]
    sp=g.a('GeometryNodeSetPosition'); g.set(sp.inputs['Geometry'],D); g.set(sp.inputs['Position'],g.attr('rest','FLOAT_VECTOR')); R=sp.outputs[0]
    di=g.a('GeometryNodeDistributePointsOnFaces',distribute_method='RANDOM'); g.set(di.inputs['Mesh'],R); g.set(next(i for i in di.inputs if i.name=='Density' and i.enabled),g.m('MULTIPLY',g.m('GREATER_THAN',g.attr('fur'),.0008),float(density))); di.inputs['Seed'].default_value=seed; pts=di.outputs['Points']; rp=g.pos()
    def sn(vec_at,name,ty='FLOAT_VECTOR'):
        n=g.a('GeometryNodeSampleNearestSurface',data_type=ty); g.set(n.inputs['Mesh'],R); g.set(next(i for i in n.inputs if i.name=='Value' and i.enabled),g.attr(name,ty)); g.set(n.inputs['Sample Position'],vec_at); return next(o for o in n.outputs if o.enabled and o.name=='Value')
    rn=di.outputs['Normal']; fl=g.attr('flow','FLOAT_VECTOR'); e=.004; p0=sn(rp,'dpos'); p1=sn(g.v('ADD',rp,g.v('SCALE',fl,k=e)),'dpos'); side=g.v('NORMALIZE',g.v('CROSS_PRODUCT',rn,fl)); p2=sn(g.v('ADD',rp,g.v('SCALE',side,k=e)),'dpos'); t1=g.v('NORMALIZE',g.v('SUBTRACT',p1,p0)); t2=g.v('NORMALIZE',g.v('SUBTRACT',p2,p0)); nn=g.v('NORMALIZE',g.v('CROSS_PRODUCT',t1,t2))
    rv=g.a('FunctionNodeRandomValue',data_type='FLOAT_VECTOR'); rv.inputs[0].default_value=(-1,-1,-1); rv.inputs[1].default_value=(1,1,1); rf=g.a('FunctionNodeRandomValue',data_type='FLOAT'); fi=[i for i in rf.inputs if i.enabled]; fi[0].default_value=.62; fi[1].default_value=1.25; rfo=next(o for o in rf.outputs if o.enabled); clump=g.v('SUBTRACT',g.xyz(g.noise(rp,95.,2.),g.noise(g.v('ADD',rp,(3.,1.,2.)),95.,2.),0.),(.5,.5,0.))
    d=g.v('ADD',g.v('ADD',g.v('SCALE',t1,k=comb),g.v('SCALE',nn,k=.62)),g.v('ADD',g.v('SCALE',rv.outputs[0],k=.16),g.v('ADD',g.v('SCALE',t2,k=g.m('MULTIPLY',g.sep(clump)[0],1.1)),g.v('SCALE',nn,k=g.m('MULTIPLY',g.sep(clump)[1],.7))))); L=g.m('MULTIPLY',g.attr('fur'),rfo); tip=g.v('SCALE',g.v('NORMALIZE',d),k=L)
    cap=g.a('GeometryNodeStoreNamedAttribute',data_type='FLOAT_VECTOR',domain='POINT'); s2=g.a('GeometryNodeStoreNamedAttribute',data_type='FLOAT_VECTOR',domain='POINT'); g.set(s2.inputs['Geometry'],pts); s2.inputs['Name'].default_value='tipv'; g.set(next(i for i in s2.inputs if i.name=='Value' and i.enabled),tip); s3=g.a('GeometryNodeStoreNamedAttribute',data_type='FLOAT_VECTOR',domain='POINT'); g.set(s3.inputs['Geometry'],s2.outputs[0]); s3.inputs['Name'].default_value='nrmv'; g.set(next(i for i in s3.inputs if i.name=='Value' and i.enabled),g.v('SCALE',nn,k=L)); mv=g.a('GeometryNodeSetPosition'); g.set(mv.inputs['Geometry'],s3.outputs[0]); g.set(mv.inputs['Position'],p0)
    ln=g.a('GeometryNodeCurvePrimitiveLine'); ln.inputs['Start'].default_value=(0,0,0); ln.inputs['End'].default_value=(0,0,1); rs=g.a('GeometryNodeResampleCurve'); g.set(rs.inputs['Curve'],ln.outputs[0]); next(i for i in rs.inputs if i.name=='Count').default_value=seg+1
    io=g.a('GeometryNodeInstanceOnPoints'); g.set(io.inputs['Points'],mv.outputs[0]); g.set(io.inputs['Instance'],rs.outputs[0]); rl=g.a('GeometryNodeRealizeInstances'); g.set(rl.inputs[0],io.outputs[0]); f=g.a('GeometryNodeSplineParameter').outputs['Factor']; base=g.v('SUBTRACT',g.pos(),g.xyz(0.,0.,f)); tv=g.attr('tipv','FLOAT_VECTOR'); nv=g.attr('nrmv','FLOAT_VECTOR'); bend=g.v('SCALE',g.v('SUBTRACT',nv,tv),k=g.m('MULTIPLY',g.m('MULTIPLY',f,g.m('SUBTRACT',1.,f)),1.1)); so=g.a('GeometryNodeSetPosition'); g.set(so.inputs['Geometry'],rl.outputs[0]); g.set(so.inputs['Position'],g.v('ADD',g.v('ADD',base,g.v('SCALE',tv,k=f)),bend))
    sr=g.a('GeometryNodeSetCurveRadius'); g.set(sr.inputs[0],so.outputs[0]); g.set(sr.inputs['Radius'],g.m('MULTIPLY',g.m('SUBTRACT',1.02,g.m('POWER',f,1.6)),rad)); mt=g.a('GeometryNodeSetMaterial'); g.set(mt.inputs[0],sr.outputs[0]); mt.inputs['Material'].default_value=bpy.data.materials.get('Fur'); return g.out(mt.outputs[0])
def dust(name,coll):
    """흙먼지: 점 속성 t0(발 닿는 시각) vx vy vz life r. 퍼지며 느려지고 옅어진다"""
    g=G(name); age=g.m('SUBTRACT',g.t(),g.attr('t0')); a=g.m('DIVIDE',age,g.attr('life')); on=g.m('MULTIPLY',g.m('GREATER_THAN',a,0.),g.m('LESS_THAN',a,1.)); e=g.m('SUBTRACT',1.,g.m('EXPONENT',g.m('MULTIPLY',age,-2.6))); d=g.v('SCALE',g.xyz(g.attr('vx'),g.attr('vy'),g.attr('vz')),k=e); st=g.a('GeometryNodeStoreNamedAttribute',data_type='FLOAT',domain='POINT'); g.set(st.inputs['Geometry'],g.i.outputs[0]); st.inputs['Name'].default_value='age'; g.set(next(i for i in st.inputs if i.name=='Value' and i.enabled),a)
    dl=g.a('GeometryNodeDeleteGeometry',domain='POINT'); g.set(dl.inputs['Geometry'],st.outputs[0]); g.set(dl.inputs['Selection'],g.m('LESS_THAN',on,.5)); sp=g.a('GeometryNodeSetPosition'); g.set(sp.inputs['Geometry'],dl.outputs[0]); g.set(sp.inputs['Position'],g.v('ADD',g.pos(),d)); sc=g.m('MULTIPLY',g.attr('r'),g.m('ADD',.30,g.m('MULTIPLY',.9,g.m('POWER',g.m('MAXIMUM',a,0.),.5)))); return g.out(g.iop(sp.outputs[0],g.coll(coll),g.attr('idx','INT'),g.euler(g.xyz(g.attr('vx'),g.attr('vy'),g.m('MULTIPLY',g.attr('vx'),9.))),sc))
def motes(name,coll):
    """햇빛 속 꽃가루: 느리게 떠다닌다"""
    g=G(name); t=g.t(); p=g.pos(); q=g.v('ADD',g.v('SCALE',p,k=.7),g.xyz(0.,0.,g.m('MULTIPLY',t,.16))); dx=g.m('SUBTRACT',g.noise(q,1.,1.),.5); dy=g.m('SUBTRACT',g.noise(g.v('ADD',q,(7.,3.,1.)),1.,1.),.5); dz=g.m('SUBTRACT',g.noise(g.v('ADD',q,(1.,9.,4.)),1.,1.),.5); sp=g.a('GeometryNodeSetPosition'); g.set(sp.inputs['Geometry'],g.i.outputs[0]); g.set(sp.inputs['Position'],g.v('ADD',g.v('ADD',p,g.v('SCALE',g.xyz(dx,dy,dz),k=.9)),g.xyz(g.m('MULTIPLY',t,.10),g.m('MULTIPLY',t,.05),0.))); return g.out(g.iop(sp.outputs[0],g.coll(coll),g.attr('idx','INT'),g.euler(g.xyz(0.,0.,0.)),g.attr('sc')))
