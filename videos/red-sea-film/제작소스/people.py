# 걷는/선 사람 스프라이트: RGB = (역광, 옆빛, 하늘빛) 반응, 두 번째 패스 = 재질 ID
import bpy,sys,math,random,os
from mathutils import Vector,Matrix
S='/tmp/claude-0/s/617389588676/scratchpad/'
var=sys.argv[1]; test=len(sys.argv)>2 and sys.argv[2]=='test'
random.seed(var)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module='cycles')
bpy.ops.import_scene.gltf(filepath=S+'Xbot.glb')
sc=bpy.context.scene; sc.render.fps=24
D=bpy.data
arm=[o for o in D.objects if o.type=='ARMATURE'][0]
for o in list(D.objects):
    if o.name.startswith('Icosphere'): D.objects.remove(o)
surf=D.objects['Beta_Surface']; joints=D.objects['Beta_Joints']
drum=var=='drum'
if drum: var='raise2'
onlyf=len(sys.argv)>2 and sys.argv[2]=='front'
stand=var in('stand','raise','raise2','moses')
act=D.actions['idle' if stand else 'walk']
arm.animation_data_create()
for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
arm.animation_data.action=act
try:
    arm.animation_data.action_slot=act.slots[0]
except Exception as e: print(e)
# 반복 재생
CYC=60.0 if stand else 23.2
for layer in act.layers:
    for st in layer.strips:
        for cb in st.channelbags:
            for fc in cb.fcurves:
                m=fc.modifiers.new('CYCLES')
pb=arm.pose.bones
def bn(n):
    for b in pb:
        if b.name.split(':')[-1]==n or b.name.endswith(n): return b
print([b.name for b in pb][:12])
def mat(name,col):
    m=D.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=.95
    b.inputs['Specular IOR Level'].default_value=.1
    return m
M={k:mat(k,(.8,.8,.8)) for k in('skin','robe','head','prop')}
IDC={'skin':(1,0,0),'robe':(0,1,0),'head':(0,0,1),'prop':(1,1,0)}
for o in(surf,joints):
    o.data.materials.clear(); o.data.materials.append(M['skin'])
    o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons))
    m=o.modifiers.new('dec','DECIMATE'); m.ratio=.16
    bpy.context.view_layer.objects.active=o
    bpy.ops.object.modifier_move_to_index(modifier='dec',index=0); bpy.ops.object.modifier_apply(modifier='dec')
sc.frame_set(1); bpy.context.view_layer.update()
def bone_world(n,tail=False):
    b=bn(n); return arm.matrix_world@(b.tail if tail else b.head)
neck=bone_world('Neck'); head=bone_world('Head'); top=bone_world('HeadTop_End'); hips=bone_world('Hips')
lsh=bone_world('LeftArm'); rsh=bone_world('RightArm')
print('neck',neck,'head',head,'top',top,'hips',hips,lsh,rsh)
toe=bone_world('LeftToeBase')-bone_world('LeftFoot'); fwd=Vector((0,-1,0)) if toe.y<0 else Vector((0,1,0)); print('fwd',fwd)
fy=fwd.y
def tube(name,rows,seg,mt,cx=0,cy=0,open_front=False):
    vs=[];fs=[]
    for (z,rx,ry,ox,oy) in rows:
        for i in range(seg):
            a=2*math.pi*i/seg
            w=1+.05*math.sin(a*7+z*3)+.03*math.sin(a*11+z*5)
            vs.append((cx+ox+math.sin(a)*rx*w,cy+oy+math.cos(a)*ry*w,z))
    n=len(rows)
    for r in range(n-1):
        for i in range(seg):
            j=(i+1)%seg
            if open_front and r>3 and i in(seg//2,): continue
            fs.append((r*seg+i,r*seg+j,(r+1)*seg+j,(r+1)*seg+i))
    me=D.meshes.new(name); me.from_pydata(vs,[],fs); me.update()
    for p in me.polygons: p.use_smooth=True
    o=D.objects.new(name,me); sc.collection.objects.link(o); me.materials.append(M[mt]); return o
nz=neck.z; ny=neck.y; hz=(head.z+top.z)/2
raise_=var.startswith('raise')
def par(o,bone):
    b=bn(bone); bpy.context.view_layer.update(); mw=o.matrix_world.copy()
    o.parent=arm; o.parent_type='BONE'; o.parent_bone=b.name; bpy.context.view_layer.update(); o.matrix_world=mw
# 겉옷(팔까지 덮음) 또는 팔을 뺀 튜닉
rows=[]; N=34
bot=.10 if var in('woman','jar','stand','raise') else .22
if True:
    prof=[(nz+.02,.07,.075),(nz-.02,.13,.12),(nz-.07,.185,.15),(nz-.14,.20,.165),(nz-.30,.205,.175),(hips.z,.215,.175),(.5,.27,.23) if stand else (.5,.29,.34),(bot,.33,.29) if stand else (bot,.36,.44)]
else:
    prof=[(nz+.02,.07,.075),(nz-.02,.15,.125),(nz-.06,.235,.16),(nz-.14,.285,.185),(nz-.32,.325,.215),(hips.z,.335,.225),(.5,.34,.26),(bot,.37,.31)]
for k in range(N):
    z=prof[0][0]+(bot-prof[0][0])*(k/(N-1))**1.15
    for a,b in zip(prof,prof[1:]):
        if a[0]>=z>=b[0]-1e-6:
            t=(a[0]-z)/(a[0]-b[0]); rows.append((z,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,0,0)); break
robe=tube('robe',rows,56,'robe',neck.x,ny)
def rig(o,bone,pinrows,seg,mass=.25,wind=1):
    vg=o.vertex_groups.new(name=bn(bone).name); vg.add(range(len(o.data.vertices)),1,'REPLACE')
    pin=o.vertex_groups.new(name='pin'); pin.add(range(pinrows*seg),1,'REPLACE')
    if pinrows*seg<len(o.data.vertices): pin.add(range(pinrows*seg,(pinrows+2)*seg),.35,'REPLACE')
    a=o.modifiers.new('a','ARMATURE'); a.object=arm
    o.parent=arm; o.matrix_parent_inverse=arm.matrix_world.inverted()
    # 결속 자세가 쉬는 자세 기준이므로, 현재 자세의 뼈 변환을 되돌려 둔다
    b=bn(bone); Mx=arm.matrix_world@b.matrix@b.bone.matrix_local.inverted()@arm.matrix_world.inverted()
    o.data.transform(Mx.inverted())
    c=o.modifiers.new('c','CLOTH'); cs=c.settings
    cs.quality=8; cs.mass=mass; cs.tension_stiffness=12; cs.compression_stiffness=8; cs.shear_stiffness=4; cs.bending_stiffness=.4
    cs.air_damping=1.2; cs.vertex_group_mass='pin'; cs.pin_stiffness=1
    c.collision_settings.distance_min=.012; c.collision_settings.collision_quality=3
    c.point_cache.frame_start=1; c.point_cache.frame_end=END
    ss=o.modifiers.new('s','SUBSURF'); ss.levels=ss.render_levels=1
    so=o.modifiers.new('t','SOLIDIFY'); so.thickness=.012
END=int(CYC*3)+2 if not stand else 80
if not stand: robe.modifiers.new('s','SUBSURF').levels=1
if stand: rig(robe,'Spine2',5,56)
# 머릿수건
hr=[]
hh=top.z+.03
for k in range(16):
    t=k/15; z=hh-(hh-(nz-.10))*t**1.1
    r=.125*math.sqrt(max(0,1-max(0,(z-hz)/(hh-hz+1e-4))**2)) if z>hz else .125+.10*((hz-z)/(hz-(nz-.10)))**1.5
    hr.append((z,max(.012,r),max(.012,r*1.12),0,-fy*(.02+.06*max(0,t-.4))))
hc=(head+top)/2
seg=36
me=tube('hood',hr,seg,'head',head.x,(head.y+top.y)/2)
# 얼굴 쪽 열기
import bmesh
bm=bmesh.new(); bm.from_mesh(me.data); bm.verts.ensure_lookup_table()
cxy=(head.x,(head.y+top.y)/2)
dl=[f for f in bm.faces if (f.calc_center_median().z<hh-.10 and (f.calc_center_median().y-cxy[1])*fy>.055)]
bmesh.ops.delete(bm,geom=dl,context='FACES_ONLY'); bm.to_mesh(me.data); bm.free()
if stand: rig(me,'Head',8,seg,.2)
else: par(me,'Head'); me.modifiers.new('s','SUBSURF').levels=1
# 몸 충돌
for o in((surf,) if stand else ()):
    o.modifiers.new('col','COLLISION'); o.collision.thickness_outer=.012; o.collision.cloth_friction=(8 if stand else .4)
if raise_ or var in('moses','staff'):
    # 소매
    pass
def cyl(name,p,q,r,mt,parent=None,sub=12):
    p,q=Vector(p),Vector(q); d=q-p
    bpy.ops.mesh.primitive_cylinder_add(vertices=sub,radius=r,depth=d.length,location=(p+q)/2,rotation=d.to_track_quat('Z','Y').to_euler())
    o=bpy.context.object; o.name=name; o.data.materials.append(M[mt]); 
    if parent: par(o,parent)
    return o
def blob(name,loc,sc3,mt,parent=None):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,radius=1,location=loc); o=bpy.context.object; o.scale=sc3; o.name=name
    t=D.textures.new(name,'CLOUDS'); t.noise_scale=.5; m=o.modifiers.new('d','DISPLACE'); m.texture=t; m.strength=.18
    for p in o.data.polygons:p.use_smooth=True
    o.data.materials.append(M[mt])
    if parent: par(o,parent)
    return o
if var=='bundle': blob('b',(neck.x+.02,ny-fy*.27,nz-.16),(.25,.19,.22),'prop','Spine2')
if var=='jar':
    blob('b',(head.x,(head.y+top.y)/2,top.z+.17),(.17,.17,.15),'prop','Head')
if var=='staff':
    h=bone_world('RightHand'); cyl('st',(h.x-.08,h.y+fy*.10,.0),(h.x-.08,h.y+fy*.14,1.95),.018,'prop','Spine')
if raise_ or var=='moses':
    act2=None
    # 팔 자세 바꾸기 (동작 위에 덮어씀): 구속으로 목표점을 향하게
    def axis(b,bone):
        ch=bone_world(bone.replace('ForeArm','Hand') if 'Fore' in bone else bone.replace('Arm','ForeArm'))
        l=(arm.matrix_world@b.matrix).to_3x3().normalized().inverted()@(ch.__sub__(bone_world(bone)))
        l.normalize(); i=max(range(3),key=lambda k:abs(l[k])); print('axis',bone,l)
        return ('TRACK_' if l[i]>0 else 'TRACK_NEGATIVE_')+'XYZ'[i]
    def aim(bone,vec):
        b=bn(bone); e=D.objects.new('e'+bone,None); sc.collection.objects.link(e)
        e.location=bone_world(bone)+Vector(vec)*3
        c=b.constraints.new('DAMPED_TRACK'); c.target=e; c.track_axis=axis(b,bone)
        bpy.context.view_layer.update(); print('aim',bone,vec,'->',(bone_world(bone,True)-bone_world(bone)).normalized(), (bone_world(bone.replace('ForeArm','Hand') if 'Fore' in bone else bone.replace('Arm','ForeArm'))-bone_world(bone)).normalized())
    if var=='raise':
        for s,x in(('Left',1),('Right',-1)):
            aim(s+'Arm',(x*.55*(1 if lsh.x>rsh.x else -1),fy*.18,.9)); aim(s+'ForeArm',(x*.25*(1 if lsh.x>rsh.x else -1),fy*.2,1))
    if var=='raise2':
        aim('RightArm',(-.35*(1 if lsh.x>rsh.x else -1),fy*.3,1)); aim('RightForeArm',(.05,fy*.2,1))
        aim('LeftArm',(.4*(1 if lsh.x>rsh.x else -1),fy*.1,-.9)); 
    if var=='moses':
        sx=1 if lsh.x>rsh.x else -1
        aim('LeftArm',(.35*sx,fy*1,.35)); aim('LeftForeArm',(.2*sx,fy*1,.4))
        aim('RightArm',(-.55*sx,fy*.35,-.45)); aim('RightForeArm',(-.35*sx,fy*.7,.35))
        bpy.context.view_layer.update(); h=bone_world('RightHand')
        cyl('st',(h.x,h.y,0),(h.x,h.y,2.05),.02,'prop')
if True:
    bpy.context.view_layer.update()
    for sd in('Left','Right'):
        a=bone_world(sd+'Arm'); b=bone_world(sd+'ForeArm'); c=bone_world(sd+'Hand')
        for p,q,r1,r2,bo in((a-(b-a)*.12,b+(b-a)*.08,.09,.082,sd+'Arm'),(b-(c-b)*.10,b+(c-b)*.80,.08,.115,sd+'ForeArm')):
            d=q-p
            bpy.ops.mesh.primitive_cone_add(vertices=20,radius1=r1,radius2=r2,depth=d.length,end_fill_type='NOTHING',location=(p+q)/2,rotation=d.to_track_quat('Z','Y').to_euler())
            o=bpy.context.object; o.data.materials.append(M['robe']); o.modifiers.new('t','SOLIDIFY').thickness=.01
            for pp in o.data.polygons:pp.use_smooth=True
            par(o,bo)
if var in('bundle','staff','moses','woman'):
    # 등에 걸친 겉옷
    segc=30; vs=[];fs=[]; zb=.55 if var!='moses' else .32; R=26
    for r in range(R):
        t=r/(R-1); z=(nz-.01)-(nz-.01-zb)*t
        k=min(1,t*7); rx=.13+.115*k+.05*t; ry=.13+.05*k+.10*t
        for i in range(segc):
            an=math.radians(-112+224*i/(segc-1)); w=1+.05*math.sin(an*9)
            vs.append((neck.x+math.sin(an)*rx*w,ny-fy*math.cos(an)*ry*w,z))
    for r in range(R-1):
        for i in range(segc-1): fs.append((r*segc+i,r*segc+i+1,(r+1)*segc+i+1,(r+1)*segc+i))
    mc=D.meshes.new('cape'); mc.from_pydata(vs,[],fs); cp=D.objects.new('cape',mc); sc.collection.objects.link(cp); mc.materials.append(M['head'])
    for pp in mc.polygons:pp.use_smooth=True
    if stand: rig(cp,'Spine2',5,segc,.2)
    else: cp.modifiers.new('t','SOLIDIFY').thickness=.012; cp.modifiers.new('s','SUBSURF').levels=1
if drum:
    bpy.context.view_layer.update(); h=bone_world('RightHand'); h2=h+Vector((0,fy*.05,.13))
    bpy.ops.mesh.primitive_cylinder_add(vertices=36,radius=.17,depth=.06,location=h2,rotation=(math.radians(78),0,math.radians(15))); bpy.context.object.data.materials.append(M['prop'])
# 바람
e=D.objects.new('wind',None); sc.collection.objects.link(e)
e.location=(-3,-fy*2,1.0)
bpy.context.view_layer.objects.active=e; e.select_set(True); bpy.ops.object.forcefield_toggle()
e.field.type='WIND'; e.field.strength=22 if not stand else 60; e.field.noise=1.2 if stand else 0.0; e.rotation_euler=(math.radians(90),0,math.radians(-60 if fy<0 else -120))
sc.frame_start=1; sc.frame_end=END
bpy.context.view_layer.update()
for f in range(1,(END if stand else 1)+1): sc.frame_set(f)
def drape(f):
    if stand: return
    import numpy as np
    ph=2*math.pi*((f-base)/CYC)
    nk=bone_world('Neck'); hp=bone_world('Hips'); s2=bone_world('Spine2')
    legs=[[bone_world(q+n) for n in('UpLeg','Leg','Foot','ToeBase')] for q in('Left','Right')]
    def legat(z):
        out=[]
        for L in legs:
            if z>=L[0].z: out.append((L[0].x,L[0].y)); continue
            for p,q in zip(L[:2],L[1:3]):
                if p.z>=z>=q.z: t=(p.z-z)/(p.z-q.z); out.append((p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t)); break
            else: out.append((L[2].x,L[2].y))
        return out
    zs=[r[0] for r in rows]; V=[]; prev=None; hipz=hp.z-.08
    for k,(z,rx,ry,_,_) in enumerate(rows):
        if z>=hipz:
            t=(nk.z-z)/(nk.z-hipz); cx=nk.x+(hp.x-nk.x)*max(0,t); cy=nk.y+(hp.y-nk.y)*max(0,t)
            ext=[cx-rx,cx+rx,cy-ry,cy+ry]
        else:
            L=legat(z); m=.115; g=(hipz-z)
            ext=[min(q[0] for q in L)-m-.05*g-.03,max(q[0] for q in L)+m+.05*g+.03,min(q[1] for q in L)-m-.03,max(q[1] for q in L)+m+.03]
            sl=(zs[k-1]-z)
            # 무릎에서 아래로는 곧게 늘어짐
            ext=[min(ext[0],prev[0]+.05*sl),max(ext[1],prev[1]-.05*sl),min(ext[2],prev[2]+.12*sl),max(ext[3],prev[3]-.12*sl)]
        prev=ext
        cx,cy=(ext[0]+ext[1])/2,(ext[2]+ext[3])/2; ax,ay=(ext[1]-ext[0])/2,(ext[3]-ext[2])/2
        amp=.02+.075*max(0,min(1,(nk.z-.25-z)/1.0))
        lag=.35*max(0,(hipz-z))
        for i in range(56):
            an=2*math.pi*i/56
            w=1+amp*(math.sin(an*6+1.3+.5*math.sin(ph-lag*3))+.7*math.sin(an*11+z*2+ph)*.6+.5*math.sin(an*17+2.1))
            hem=(.02*math.sin(an*3+ph*1+.4)+.012*math.sin(an*9)) if k>=len(rows)-3 else 0
            V+= [cx+math.sin(an)*ax*w, cy+math.cos(an)*ay*w, z+hem]
    robe.data.vertices.foreach_set('co',V); robe.data.update()
    if 'cape' in D.objects:
        cp=D.objects['cape']; V=[]; R=26; sg=30; zb=.5 if var!='staff' else .36
        for r in range(R):
            t=r/(R-1); z=(nk.z-.01)-(nk.z-.01-zb)*t; kk=min(1,t*7)
            y0=nk.y+(hp.y-nk.y)*min(1,t*2)
            L=legat(z); back=max((-fy*(q[1]-y0)) for q in L)+.14 if z<hipz else 0
            rx=.135+.125*kk+.05*t; ry=max(.135+.055*kk+.05*t, back*.92)
            bil=(t**1.6)*(.16+.05*math.sin(ph+1-t*2.5))
            for i in range(sg):
                an=math.radians(-112+224*i/(sg-1)); w=1+(.03+.07*t)*(math.sin(an*7+ph*1+t*2)+.6*math.sin(an*13+1))
                V+=[nk.x+(hp.x-nk.x)*t+math.sin(an)*rx*w+.03*t*math.sin(ph+t*3), y0-fy*(math.cos(an)*ry*w+bil*max(0,math.cos(an*.8))), z+bil*.25]
        cp.data.vertices.foreach_set('co',V); cp.data.update()
# 카메라와 빛
sc.render.engine='CYCLES'; sc.cycles.samples=24 if not test else 12; sc.cycles.use_denoising=True; sc.cycles.max_bounces=2
sc.render.film_transparent=True; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='Raw' if 'Raw' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
cam=D.objects.new('cam',D.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=2.6
RX,RY=(192,288) if not stand else (256,384)
sc.render.resolution_x=RX; sc.render.resolution_y=RY
cam.data.ortho_scale=2.6; cam.data.sensor_fit='VERTICAL'
w=D.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0,0,.55,1)
def sun(name,col,en):
    l=D.objects.new(name,D.lights.new(name,'SUN')); sc.collection.objects.link(l); l.data.color=col; l.data.energy=en; l.data.angle=.12; return l
Lb=sun('back',(1,0,0),3.2); Ls=sun('side',(0,1,0),3.2)
views={'f05':(0,5),'b05':(180,5),'f35':(20,38),'b35':(200,38)}
if stand: views={'b05':(180,4),'b25':(195,22)}
if stand and (onlyf or drum): views={'f05':(8,4),'f20':(-10,18)}
if test: views={k:views[k] for k in list(views)[:2]}
NF=12
idm=[]
for k,c in IDC.items():
    m=D.materials.new('id'+k); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); em=nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(*c,1); ou=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0],ou.inputs[0]); idm.append((M[k],m))
objs=[o for o in D.objects if o.type=='MESH']
base=END-int(CYC) if not stand else END-13
frames=[base+CYC*i/NF for i in range(NF)] if not stand else [base+i for i in range(0,12)]
if test: frames=frames[:3:2]
for vn,(az,el) in views.items():
    a=math.radians(az); e_=math.radians(el)
    # az 0 = 정면
    d=Vector((math.sin(a)*math.cos(e_),fy*math.cos(a)*math.cos(e_),math.sin(e_)))
    c=Vector((neck.x,ny,1.12 if stand else 1.0)); cam.location=c+d*8; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    bpy.context.view_layer.update()
    right=cam.matrix_world.to_3x3()@Vector((1,0,0))
    bd=(-d); bd.z=0; bd.normalize()
    Lb.rotation_euler=((bd*1+Vector((0,0,.45))+right*.25).normalized()).to_track_quat('Z','Y').to_euler()
    Ls.rotation_euler=((-bd*.55-right*.8+Vector((0,0,.45))).normalized()).to_track_quat('Z','Y').to_euler()
    for i,f in enumerate(frames):
        (sc.frame_set(int(f),subframe=f-int(f)) if not stand else sc.frame_set(int(round(f)))); bpy.context.view_layer.update(); drape(f)
        sc.render.filepath=f'{S}spr/{'drum' if drum else var}_{vn}_{i:02d}_L.png'; bpy.ops.render.render(write_still=True)
        # ID
        for o in objs:
            for s in o.material_slots:
                for x,y in idm:
                    if s.material==x: s.material=y
        Lb.hide_render=Ls.hide_render=True; sm=sc.cycles.samples; sc.cycles.samples=8; sc.cycles.use_denoising=False
        sc.render.filepath=f'{S}spr/{'drum' if drum else var}_{vn}_{i:02d}_I.png'; bpy.ops.render.render(write_still=True)
        for o in objs:
            for s in o.material_slots:
                for x,y in idm:
                    if s.material==y: s.material=x
        Lb.hide_render=Ls.hide_render=False; sc.cycles.samples=sm; sc.cycles.use_denoising=True
print('DONE',var)
