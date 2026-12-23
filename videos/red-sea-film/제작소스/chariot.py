# 말 두 마리와 병거, 두 사람. 옆/앞/뒤 스프라이트
import bpy,sys,math,random
from mathutils import Vector
S='/tmp/claude-0/s/617389588676/scratchpad/'
test=len(sys.argv)>1 and sys.argv[1]=='test'; only=sys.argv[2] if len(sys.argv)>2 else None
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='cycles')
sc=bpy.context.scene; D=bpy.data
def mat(n):
    m=D.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.8,.8,.8,1); b.inputs['Roughness'].default_value=.8; b.inputs['Specular IOR Level'].default_value=.2; return m
M={k:mat(k) for k in('skin','robe','head','prop')}
IDC={'skin':(1,0,0),'robe':(0,1,0),'head':(0,0,1),'prop':(1,1,0)}
bpy.ops.import_scene.gltf(filepath=S+'Horse.glb')
h0=[o for o in D.objects if o.type=='MESH'][0]
bpy.context.view_layer.update()
bb=[h0.matrix_world@Vector(c) for c in h0.bound_box]; print('horse bb',[tuple(round(x) for x in v) for v in(bb[0],bb[6])])
h0.data.materials.clear(); h0.data.materials.append(M['skin'])
if h0.data.attributes.get('Color') : pass
for p in h0.data.polygons:p.use_smooth=True
bpy.context.view_layer.objects.active=h0
w=h0.modifiers.new('w','WELD'); w.merge_threshold=.01
h0.modifiers.new('s','SUBSURF').render_levels=2
act=D.actions['horse_A_']
# 크기: 어깨 높이 약 1.45 m, 진행 방향을 -Y 로
root=D.objects.new('root',None); sc.collection.objects.link(root)
def horse(x,phase):
    o=h0.copy(); o.data=h0.data.copy(); sc.collection.objects.link(o)
    if o.data.shape_keys: 
        o.data.shape_keys.animation_data_clear()
    o['phase']=phase
    e=D.objects.new('hr',None); sc.collection.objects.link(e); e.scale=(.0098,)*3; e.location=(x,0,0)
    o.parent=e
    return o
hs=[horse(-.42,0.0),horse(.42,.12)]
D.objects.remove(h0)
kb=len(hs[0].data.shape_keys.key_blocks)-1; print('keys',kb,[k.name for k in hs[0].data.shape_keys.key_blocks][:4])
def gallop(t):
    for o in hs:
        ks=o.data.shape_keys.key_blocks; f=((t+o['phase'])%1)*kb; a=int(f)%kb; b=(a+1)%kb; u=f-int(f)
        for i in range(1,kb+1): ks[i].value=0
        ks[a+1].value=1-u; ks[b+1].value=u
gallop(0); bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
ev=hs[0].evaluated_get(dg); vs=[ev.matrix_world@v.co for v in ev.data.vertices]
mn=[min(v[i] for v in vs) for i in range(3)]; mx=[max(v[i] for v in vs) for i in range(3)]; print('min',mn,'max',mx)
# 머리는 z가 높은 쪽
hi=max(vs,key=lambda v:v.z); print('head',hi); hd=1 if hi.y>(mn[1]+mx[1])/2 else -1; print('heading',hd)
yb=mn[1] if hd>0 else mx[1]   # 꼬리쪽 끝
def add(o,m): o.data.materials.clear(); o.data.materials.append(M[m]); return o
def cyl(p,q,r,m,sub=10):
    p,q=Vector(p),Vector(q); d=q-p
    bpy.ops.mesh.primitive_cylinder_add(vertices=sub,radius=r,depth=d.length,location=(p+q)/2,rotation=d.to_track_quat('Z','Y').to_euler()); return add(bpy.context.object,m)
Y=lambda d:yb-hd*d   # 꼬리에서 뒤로 d m
wheels=[]
for x in(-.78,.78):
    e=D.objects.new('wh',None); sc.collection.objects.link(e); e.location=(x,Y(.75),.5); wheels.append(e)
    bpy.ops.mesh.primitive_torus_add(major_radius=.47,minor_radius=.028,major_segments=48,rotation=(0,math.radians(90),0)); t=add(bpy.context.object,'prop'); t.parent=e
    for i in range(6):
        a=i*math.pi/3; c=cyl((0,0,0),(0,math.cos(a)*.46,math.sin(a)*.46),.017,'prop',8); c.parent=e
    c=cyl((-.09,0,0),(.09,0,0),.06,'prop'); c.parent=e
cyl((-.85,Y(.75),.5),(.85,Y(.75),.5),.03,'prop')
cyl((0,Y(.6),.55),(0,(mn[1]+mx[1])/2+hd*.55,1.25),.03,'prop')          # 끌채
cyl((-.6,(mn[1]+mx[1])/2+hd*.5,1.42),(.6,(mn[1]+mx[1])/2+hd*.5,1.42),.03,'prop')  # 멍에
# 병거 몸체: 앞이 둥근 난간
seg=28; vv=[];ff=[]
for r,(z,k) in enumerate(((.55,1),(.75,1.0),(1.05,1.0),(1.22,1.02))):
    for i in range(seg+1):
        a=math.pi*i/seg; vv.append((math.cos(a)*.52*k,Y(.72)+hd*math.sin(a)*.55*k,z-(.30*(z-.55)/.67 if (i<4 or i>seg-4) else 0)))
for r in range(3):
    for i in range(seg): ff.append((r*(seg+1)+i,r*(seg+1)+i+1,(r+1)*(seg+1)+i+1,(r+1)*(seg+1)+i))
me=D.meshes.new('car'); me.from_pydata(vv,[],ff); car=D.objects.new('car',me); sc.collection.objects.link(car); add(car,'prop'); car.modifiers.new('t','SOLIDIFY').thickness=.03
bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.52,depth=.05,location=(0,Y(.72),.56)); add(bpy.context.object,'prop')
# 두 사람
bpy.ops.import_scene.gltf(filepath=S+'Xbot.glb')
for o in list(D.objects):
    if o.name.startswith('Icosphere'): D.objects.remove(o)
arm=[o for o in D.objects if o.type=='ARMATURE'][0]
body=[D.objects['Beta_Surface'],D.objects['Beta_Joints']]
for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
arm.animation_data.action=D.actions['idle']; arm.animation_data.action_slot=D.actions['idle'].slots[0]
sc.frame_set(5); bpy.context.view_layer.update()
pb=arm.pose.bones
def B(n): return pb['mixamorig:'+n]
def bw(n): return arm.matrix_world@B(n).head
def aim(b,vec,ch):
    e=D.objects.new('e',None); sc.collection.objects.link(e); e.location=bw(b)+Vector(vec)*3
    l=((arm.matrix_world@B(b).matrix).to_3x3().normalized().inverted()@(bw(ch)-bw(b))).normalized(); i=max(range(3),key=lambda k:abs(l[k]))
    c=B(b).constraints.new('DAMPED_TRACK'); c.target=e; c.track_axis=('TRACK_' if l[i]>0 else 'TRACK_NEGATIVE_')+'XYZ'[i]; bpy.context.view_layer.update()
def person(pose):
    for b in pb:
        for c in list(b.constraints): b.constraints.remove(c)
    bpy.context.view_layer.update()
    s=1 if bw('LeftArm').x>bw('RightArm').x else -1
    if pose=='drive':
        for sd,k in(('Left',s),('Right',-s)): aim(sd+'Arm',(k*.15,-.75,-.55),sd+'ForeArm'); aim(sd+'ForeArm',(-k*.15,-1,.05),sd+'Hand')
    else:
        aim('RightArm',(-s*.5,-.1,.55),'RightForeArm'); aim('RightForeArm',(-s*.1,.15,1),'RightHand')
        aim('LeftArm',(s*.3,-.7,-.4),'LeftForeArm'); aim('LeftForeArm',(0,-1,.2),'LeftHand')
    bpy.context.view_layer.update(); hd3=bw('Head').copy(); hh=bw('RightHand').copy(); hip=bw('Hips').copy(); lh=bw('LeftHand').copy()
    dg=bpy.context.evaluated_depsgraph_get(); parts=[]
    for o in body:
        m=D.meshes.new_from_object(o.evaluated_get(dg)); q=D.objects.new('p',m); q.matrix_world=o.matrix_world.copy(); sc.collection.objects.link(q); add(q,'skin'); parts.append(q)
    # 짧은 치마, 머리 덮개
    bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=.225,radius2=.165,depth=.44,location=(hip.x,hip.y,hip.z-.14)); parts.append(add(bpy.context.object,'robe'))
    bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=.165,radius2=.215,depth=.50,location=(hip.x,hip.y,hip.z+.24)); q=bpy.context.object; q.scale=(1,.80,1); parts.append(add(q,'robe'))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.215,location=(hip.x,hip.y,hip.z+.47)); q=bpy.context.object; q.scale=(1,.78,.42); parts.append(add(q,'robe'))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.125,location=(hd3.x,hd3.y,hd3.z+.10)); q=bpy.context.object; q.scale=(1,1.12,1.05); parts.append(add(q,'head'))
    bpy.ops.mesh.primitive_cone_add(vertices=20,radius1=.135,radius2=.115,depth=.20,location=(hd3.x,hd3.y+.05,hd3.z+.0)); parts.append(add(bpy.context.object,'head'))
    if pose!='drive':
        parts.append(cyl((hh.x,hh.y+.9,hh.z-.25),(hh.x,hh.y-1.0,hh.z+.32),.014,'prop',8))
        bpy.ops.mesh.primitive_cylinder_add(vertices=28,radius=.33,depth=.03,location=(lh.x+.03,lh.y-.03,lh.z+.05),rotation=(math.radians(80),0,math.radians(25))); q=bpy.context.object; q.scale=(.8,1,1.25); parts.append(add(q,'robe'))
    e=D.objects.new('pp',None); sc.collection.objects.link(e)
    for q in parts:
        mw=q.matrix_world.copy(); q.parent=e; q.matrix_world=mw
    return e
import mathutils
for pose,x,dy in(('drive',-.17,.62),('spear',.2,.85)):
    e=person(pose); e.rotation_euler=(0,0,math.pi if hd>0 else 0); e.location=(x,Y(dy),.58)
for o in body: o.hide_render=True
# 고삐
for x in(-.42,.42): cyl((-.12+x*.1,Y(.15),1.62),(x,(mn[1]+mx[1])/2+hd*.95,1.62),.008,'prop',6)
# 렌더
sc.render.engine='CYCLES'; sc.cycles.samples=10 if test else 20; sc.cycles.use_denoising=True; sc.cycles.max_bounces=2; sc.render.film_transparent=True
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.view_settings.view_transform='Raw'
cam=D.objects.new('cam',D.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'
w=D.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0,0,.55,1)
def sun(n,c):
    l=D.objects.new(n,D.lights.new(n,'SUN')); sc.collection.objects.link(l); l.data.color=c; l.data.energy=3.2; l.data.angle=.1; return l
Lb=sun('b',(1,0,0)); Ls=sun('s',(0,1,0))
ln=mx[1]-mn[1]; cy=(mn[1]+mx[1])/2-hd*.75
V={'side':(90,3,5.8,(960,512)),'q':(28,7,3.9,(512,448)),'front':(8,14,3.1,(320,352)),'back':(188,26,3.6,(320,384))}
objs=[o for o in D.objects if o.type=='MESH']; idm=[]
for k,c in IDC.items():
    m=D.materials.new('id'+k); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); em=nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(*c,1); ou=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0],ou.inputs[0]); idm.append((M[k],m))
def swap(i,j):
    for o in objs:
        for s in o.material_slots:
            for t in idm:
                if s.material==t[i]: s.material=t[j]
NF=12
for vn,(az,el,osc,(rx,ry)) in V.items():
    if only and vn!=only: continue
    sc.render.resolution_x,sc.render.resolution_y=rx,ry; cam.data.sensor_fit='HORIZONTAL'; cam.data.ortho_scale=osc
    a,e_=math.radians(az),math.radians(el); d=Vector((math.sin(a)*math.cos(e_),hd*math.cos(a)*math.cos(e_),math.sin(e_)))
    cam.location=Vector((0,cy,1.30 if vn=='side' else 1.25))+d*12; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); bpy.context.view_layer.update()
    r=cam.matrix_world.to_3x3()@Vector((1,0,0)); bd=-d; bd.z=0; bd.normalize()
    Lb.rotation_euler=(bd+Vector((0,0,.4))+r*.2).to_track_quat('Z','Y').to_euler(); Ls.rotation_euler=(-bd*.55-r*.8+Vector((0,0,.45))).to_track_quat('Z','Y').to_euler()
    for i in range(0,NF,6 if test else 1):
        gallop(i/NF); 
        for e in wheels: e.rotation_euler=(-hd*2*math.pi*i/NF/6*2,0,0)
        sc.render.filepath=f'{S}spr/chariot_{vn}_{i:02d}_L.png'; bpy.ops.render.render(write_still=True)
        swap(0,1); Lb.hide_render=Ls.hide_render=True; sm=sc.cycles.samples; sc.cycles.samples=8; sc.cycles.use_denoising=False
        sc.render.filepath=f'{S}spr/chariot_{vn}_{i:02d}_I.png'; bpy.ops.render.render(write_still=True)
        swap(1,0); Lb.hide_render=Ls.hide_render=False; sc.cycles.samples=sm; sc.cycles.use_denoising=True
print('DONE chariot')
