"""Original animated miniature for the optional Exodus 16 observation.
python3.11 tools/art/morning_dew.py -- OUTDIR 1 240 1
Requires bpy 4.3 with OpenImageDenoise and numpy 1.x.
All geometry, surface colors and movement are generated here. No external footage.
"""
import bpy, sys, os, math, random
from mathutils import Vector
from math import sin, cos, radians, pi, sqrt, exp
args=sys.argv[sys.argv.index('--')+1:]
out, first, last, stride = args[0], int(args[1]), int(args[2]), int(args[3])
preview='--proof' in args
random.seed(1614)
rnd=random.random
unif=random.uniform
TAU=pi*2
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=6 if preview else 10
scene.render.threads_mode="FIXED"
scene.render.threads=2
scene.cycles.use_denoising=True
scene.cycles.denoiser="OPENIMAGEDENOISE"
scene.cycles.max_bounces=3
scene.cycles.diffuse_bounces=1
scene.cycles.glossy_bounces=2
scene.cycles.transparent_max_bounces=3
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.07
scene.render.use_persistent_data=True
scene.render.fps=24
scene.frame_start=1;scene.frame_end=240
scene.render.resolution_x,scene.render.resolution_y=(768,432) if preview else (960,540)
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.compression=12
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=.2
world=bpy.data.worlds.new('아침빛')
scene.world=world
world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.66,.80,1,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.72

def lin(color):
    return tuple((int(color[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)

def material(name,col,rough=.76,noise=0,bump=.0,emission=0):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nt=mat.node_tree
    bs=nt.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value=lin(col)
    bs.inputs['Roughness'].default_value=rough
    if emission:
        bs.inputs['Emission Color'].default_value=lin(col)
        bs.inputs['Emission Strength'].default_value=emission
    if noise:
        coord=nt.nodes.new('ShaderNodeTexCoord')
        tex=nt.nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value=noise
        tex.inputs['Detail'].default_value=3.5
        nt.links.new(coord.outputs['Object'],tex.inputs['Vector'])
        ramp=nt.nodes.new('ShaderNodeValToRGB')
        for n,f in enumerate([.55,1.42]):
            elem=ramp.color_ramp.elements[n]
            elem.position=[.22,.79][n]
            elem.color=tuple(min(1,c*f) for c in lin(col)[:3])+(1,)
        nt.links.new(tex.outputs['Fac'],ramp.inputs[0])
        nt.links.new(ramp.outputs[0],bs.inputs['Base Color'])
        bm=nt.nodes.new('ShaderNodeBump')
        bm.inputs['Strength'].default_value=.32
        bm.inputs['Distance'].default_value=bump
        nt.links.new(tex.outputs['Fac'],bm.inputs['Height'])
        nt.links.new(bm.outputs[0],bs.inputs['Normal'])
    return mat

def mesh(name,verts,faces,materials,indices=None,smooth=False):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    ob=bpy.data.objects.new(name,data)
    scene.collection.objects.link(ob)
    for m in materials:data.materials.append(m)
    for i,p in enumerate(data.polygons):
        if indices:p.material_index=indices[i]
        p.use_smooth=smooth
    return ob

def thread(name,coords,width,mat):
    d=bpy.data.curves.new(name,'CURVE');d.dimensions='3D';d.bevel_depth=width;d.bevel_resolution=2
    curve=d.splines.new('POLY');curve.points.add(len(coords)-1)
    for p,v in zip(curve.points,coords):p.co=(*v,1)
    ob=bpy.data.objects.new(name,d);scene.collection.objects.link(ob);d.materials.append(mat)
    return ob

def key(ob,attr,frame,value):
    setattr(ob,attr,value)
    ob.keyframe_insert(data_path=attr,frame=frame)

def target(ob,look):
    ob.rotation_euler=(Vector(look)-ob.location).to_track_quat('-Z','Y').to_euler()

def light(name,kind,loc,color,power,size):
    d=bpy.data.lights.new(name,kind)
    d.color=lin(color)[:3];d.energy=power
    if kind=='AREA':d.shape='DISK';d.size=size
    if kind=='SUN':d.angle=radians(size)
    ob=bpy.data.objects.new(name,d);scene.collection.objects.link(ob)
    ob.location=loc;target(ob,(0,0,0))
    return ob

sun=light('동쪽 햇살','SUN',(4,7,3.4),'ffdcab',3.2,5.0)
key(sun.data,'energy',1,1.7);key(sun.data,'energy',176,4.2)
light('하늘 반사광','AREA',(-3.2,-2.8,5.4),'ffe6cc',154,5)
light('그릇 테두리 빛','AREA',(1.25,1.15,2.0),'ffda8a',52,1.7)
# Distant seamless sky with a painted atmospheric gradient.
sky=material('여명','ffce9f')
nt=sky.node_tree
em=nt.nodes.new('ShaderNodeEmission')
coords=nt.nodes.new('ShaderNodeTexCoord')
xyz=nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(coords.outputs['Generated'],xyz.inputs[0])
ramp=nt.nodes.new('ShaderNodeValToRGB')
cr=ramp.color_ramp
cr.elements.remove(cr.elements[1])
cr.elements[0].color=lin('ffae78')
for value,color in [(.11,'ffe8b8'),(.20,'ffc3a3'),(.38,'bbaec7'),(.64,'7d9ab9'),(1,'5271a4')]:
    cr.elements.new(value).color=lin(color)
nt.links.new(xyz.outputs[2],ramp.inputs[0]);nt.links.new(ramp.outputs[0],em.inputs[0])
em.inputs[1].default_value=1.65
nt.links.new(em.outputs[0],nt.nodes['Material Output'].inputs[0])
mesh('하늘',[(-80,53,-4),(80,53,-4),(80,53,42),(-80,53,42)],[(0,1,2,3)],[sky])
glow=material('해','fff2bf',emission=6.5)
bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,radius=1.06,location=(10.2,43,5.85))
orb=bpy.context.object;orb.data.materials.append(glow)
key(orb,'location',1,(10.2,43,5.25));key(orb,'location',106,(10.2,43,6.01))

sand=material('모래','d69c69',noise=14,bump=.009)
def height(x,y):
    return (.012*sin(x*8+y*2)+.006*sin(y*15+x*4)+.003*cos(23*x-11*y)+
        .035*cos(x*2.7-1.2*y)+.016*sin(4.8*y)+.07*sin(x+y*.85)*min(1,abs(y)*.3))
verts=[];faces=[]
nx=188;ny=142
for j in range(ny+1):
    y=-4+8*j/ny+max(0,(j/ny-.68))**2*310
    for i in range(nx+1):
        x=(i/nx-.5)*(13+max(0,y)*1.62)
        verts.append((x,y,height(x,y)))
        if i*j>0:
            k=j*(nx+1)+i;faces.append((k-nx-2,k-nx-1,k,k-1))
mesh('사구',verts,faces,[sand],smooth=True)
for j,(depth,base,alt,cols) in enumerate([
        (36,2.45,3.95,['e8a98a','f2b89e','dfa18c','e9a58d']),
        (23,1.28,2.1,['c1806c','de9675','b37270','ad7272']),
        (14,.44,1.28,['a97365','c78361','985e53','cf976b'])]):
    mats=[material('능선',c,emission=.40) for c in cols]
    verts=[];faces=[];ids=[]
    for i in range(80):
        x=(i-40)*depth/34
        h=base+alt*(.2+.85*abs(sin(x*.35+j*.73)))*unif(.56,1.24)
        if .07*depth<x<.32*depth:h*=.54
        verts.extend([(x,depth,h),(x+unif(-.52,.52),depth-1.1,h*unif(.4,.72)),(x+unif(-.62,.62),depth-2,-.12)])
        if i:
            k=i*3
            faces.extend([(k-3,k-2,k),(k,k-2,k+1),(k-2,k-1,k+1),(k-1,k+2,k+1)])
            ids.extend([random.randrange(4) for _ in range(4)])
    ridge=mesh('사막 산등성이',verts,faces,mats,ids)
    ridge.visible_shadow=False
wood=material('나무','62392b',noise=7,bump=.004)
rope=material('삼베 끈','dbb57a')
linen=[material('천막',c,noise=24,bump=.0018) for c in ['bd7951','c78760','965338','794338','e2ba84','6e4d43','b9926c']]
shade=material('장막 입구','36242b')
def tent(x,y,r,index):
    z=height(x,y)
    def pt(a,b,c):return (x+r*a,y+r*b,z+r*c)
    for side in [-1,1]:
        vs=[];fs=[];idx=[]
        for j in range(17):
            t=j/16
            for k in range(9):
                u=k/8
                vs.append(pt((1.20*u)*side,2*t-.93,1.36*(1-u)+.22*u-.24*sin(u*pi)-.18*sin(t*pi)+.012*cos(t*23)))
                if j*k:
                    n=j*9+k
                    fs.append((n-10,n-9,n,n-1))
                    idx.append(4 if j in (2,4,13) else index if j%4 else 6)
        mesh('천막의 줄무늬',vs,fs,linen,idx,smooth=True)
        mesh('천막 문간',[pt(.005,-.93,1.36),pt(side*.36,-.93,0),pt(1.2*side,-.93,-.05),pt(1.2*side,-.93,.22)],[(0,1,2,3)],[linen[index]])
        thread('말뚝 줄',[pt(0,-.93,1.36),pt(1.73*side,-1.04,.06)],.008*r,rope)
        thread('말뚝',[pt(1.73*side,-1.04,-.06),pt(1.73*side,-1.04,.14)],.026*r,wood)
    mesh('그늘',[pt(0,-.9,1.36),pt(-.53,-.9,-.08),pt(.53,-.9,-.08)],[(0,1,2)],[shade])
    thread('장막 기둥',[pt(0,-.96,-.07),pt(0,-.96,1.45)],.026*r,wood)
for t in [(-4.5,5.5,.87,3),(-2.63,6.2,.88,1),(-1.24,8.2,.55,2),(-.22,7.8,.42,5),
          (1.16,8.6,.63,1),(2.5,6.8,.61,3),(4.18,5.7,.84,2),(5.8,6.4,.57,6)]:
    tent(*t)
# Thrown earthenware bowl. A continuous wall returns along the inside of the bowl.
clay=[material('산화철',c,rough=.55,noise=34,bump=.0012) for c in ['a94f36','b95e38','d38249','6d382e','deb480','387676','8c4433']]
bx,by=1.02,.36
bz=height(bx,by)-.047
profile=[(0,.02),(.178,.02),(.21,.037),(.21,.062),(.20,.075),(.25,.12),(.34,.19),(.41,.31),(.429,.36),(.44,.395),(.446,.425),(.45,.446),(.452,.46),(.455,.49),(.466,.50),(.46,.52),(.444,.527),(.425,.523),(.412,.50),(.41,.461),(.4,.414),(.388,.36),(.34,.25),(.25,.172),(.13,.13),(0,.13)]
vs=[];fs=[];ids=[]
for j,(r,z) in enumerate(profile):
    for i in range(96):
        a=TAU*i/96
        vs.append((bx+r*cos(a),by+r*sin(a),bz+z+.003*sin(3*a)*r))
        if j:
            m=(i+1)%96
            fs.append(((j-1)*96+i,(j-1)*96+m,j*96+m,j*96+i))
            ids.append({1:3,2:6,3:6,4:3,5:1,6:1,7:2,8:0,9:4,10:5,11:4,12:5,13:0,14:6,15:4,16:4,17:4,18:3,19:6}.get(j,1))
mesh('작은 토기',vs,fs,clay,ids,smooth=True)
for i in range(30):
    a=i*TAU/30
    points=[(bx+r*cos(a+t),by+r*sin(a+t),bz+z) for (t,r,z) in [(-.09,.430,.356),(0,.416,.316),(.09,.430,.356)]]
    thread('토기 물결무늬',points,.006,clay[4])
# Small geological scatter shared in one mesh instead of hundreds of rigid bodies.
def stones(name,items,mats,smoothed):
    vv=[];ff=[];idx=[]
    for x,y,z,rx,ry,rz,mat in items:
        k=len(vv);n=8
        vv.append((x,y,z+rz))
        a=unif(-1,1)
        for l in range(2):
            for i in range(n):
                t=TAU*i/n+a
                w=unif(.8,1.18)
                vv.append((x+rx*cos(t)*w,y+ry*sin(t)*w,z+rz*(.5-l)+rz*unif(-.18,.18)))
        vv.append((x,y,z-rz))
        for i in range(n):
            j=k+i+1;v=k+(i+1)%n+1
            ff.extend([(k,j,v),(j,j+n,v+n,v),(v+n,j+n,k+2*n+1)]);idx.extend([mat]*3)
    return mesh(name,vv,ff,mats,idx,smooth=smoothed)
pebbles=[material('자갈',c) for c in ['995538','df9f71','c6845d','9f7156','7d4944']]
items=[]
for i in range(830):
    x=unif(-4,4);y=unif(-2,4);r=.008+rnd()**6*.057
    if x*x+y*y<.65:r*=.35
    items.append((x,y,height(x,y),r,r*unif(.58,1.2),r*.77,random.randrange(len(pebbles))))
stones('모래와 자갈',items,pebbles,False)
# Seed-sized white flakes under a moving dew veil. Their position never changes.
grain=[material('작은 알갱이',c,rough=.5,emission=.13) for c in ['fff4d8','f9e6b9','fffaf1','efd7ab']]
items=[];drops=[]
for i in range(610):
    x=unif(-2.2,2.2);y=unif(-1.35,2.4)
    chance=.25+.55*(.5+.5*sin(x*5.1+y*3)*cos(y*6.2))+.24*exp(-1.4*(x*x+y*y))
    if rnd()>chance or ((x-bx)**2+(y-by)**2)<.16:continue
    r=unif(.011,.027)
    z=height(x,y)+r*.28+.004
    items.append((x,y,z,r,r*unif(.60,.97),r*unif(.4,.72),random.randrange(4)))
    if rnd()<.8:drops.append((x,y,z+r*.78,r*1.36))
stones('이슬이 걷힌 자리',items,grain,True)
dew=material('이슬','acd5df',rough=.11)
sh=dew.node_tree.nodes['Principled BSDF']
sh.inputs['Metallic'].default_value=.28
sh.inputs['Coat Weight'].default_value=.75
spark=material('물방울 반사','fff9db',emission=3.4)
for i in range(20):
    row=[v for v in drops if int((v[1]+1.35)/3.75*20)==i]
    if not row:continue
    objects=[]
    for x,y,z,r in row:
        objects.extend([(x,y,z,r,r,r*.76,0),(x-.23*r,y-.53*r,z+.56*r,r*.21,r*.21,r*.2,1)])
    ob=stones('이슬 방울',objects,[dew,spark],True)
    ob.shape_key_add(name='가득한 방울')
    dry=ob.shape_key_add(name='마르는 방울')
    for j,(x,y,z,r) in enumerate(row):
        for v in range(36):
            dry.data[j*36+v].co=(x,y,z-.07)
    key(dry,'value',106+i*3,0.0)
    key(dry,'value',153+i*3,1.0)
# A silver film at ground level, breaking into patches as it clears.
mist=bpy.data.materials.new('흩어지는 물기')
mist.use_nodes=True
nt=mist.node_tree;ns=nt.nodes
bs=ns['Principled BSDF'];bs.inputs['Base Color'].default_value=lin('afcdd6')
bs.inputs['Roughness'].default_value=.39
tex=ns.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=1.4;tex.inputs['Detail'].default_value=4
coord=ns.new('ShaderNodeTexCoord');nt.links.new(coord.outputs['Object'],tex.inputs['Vector'])
edge=ns.new('ShaderNodeMapRange')
edge.inputs['From Min'].default_value=.24;edge.inputs['From Max'].default_value=.82
edge.inputs['To Min'].default_value=.03;edge.inputs["To Max"].default_value=.68
nt.links.new(tex.outputs['Fac'],edge.inputs[0])
mult=ns.new('ShaderNodeMath');mult.operation='MULTIPLY';nt.links.new(edge.outputs[0],mult.inputs[0])
key(mult.inputs[1],'default_value',1,1.);key(mult.inputs[1],'default_value',87,.93)
key(mult.inputs[1],'default_value',201,0.)
nt.links.new(mult.outputs[0],bs.inputs['Alpha'])
ground=bpy.data.objects['사구']
layer=bpy.data.objects.new('서서히 걷히는 이슬',ground.data.copy());scene.collection.objects.link(layer)
layer.data.materials[0]=mist;layer.location.z=.023;layer.visible_shadow=False
# Desert grasses bend around their roots as the air moves.
leaves=[material('풀잎',c) for c in ['a7a64f','8d9247','c8b662','71834a','d6bd77']]
for ix,(x,y,size) in enumerate([(-1.17,-.12,.64),(-1.44,-.28,.44),(-.76,1.43,.47),(1.64,.78,.52),
                                  (-2.68,1.1,.71),(2.32,-.6,.65),(.11,3.12,.34),(-.58,-1.22,.25)]):
    verts=[];faces=[];ids=[];z=height(x,y)-.028
    for i in range(19):
        a=unif(0,TAU);radius=unif(.16,.92);h=size*unif(.65,1.24)*(1.1-radius*.59)
        material_i=random.randrange(5)
        for n in range(9):
            t=n/8;u=.038*(1-t**1.4)*size
            for side in [-1,1]:
                d=size*(.025+radius*t**1.6)
                verts.append((x+d*cos(a)-side*u*sin(a),y+d*sin(a)+side*u*cos(a),z+h*(t+.19*sin(pi*t)-radius*.38*t*t)))
            if n:
                k=len(verts);faces.append((k-4,k-3,k-1,k-2));ids.append(material_i)
    plant=mesh('바람을 받는 풀',verts,faces,leaves,ids,smooth=True)
    plant.shape_key_add(name='서 있는 잎')
    bend=plant.shape_key_add(name='바람')
    for v in bend.data:
        t=(v.co.z-z)/size
        v.co.x+=t*t*.135*size;v.co.z-=t**3*.031*size
    for f in range(1,262,10):
        key(bend,'value',f,.44+.25*sin(.084*f+ix*.45)+.20*sin(.205*f+ix*.23))
camdata=bpy.data.cameras.new('관찰경')
camera=bpy.data.objects.new('아침 광야',camdata);scene.collection.objects.link(camera)
scene.camera=camera;camdata.dof.use_dof=True
def pose(frame,loc,look,lens,focus,fstop):
    camera.location=loc;target(camera,look)
    key(camera,'location',frame,loc)
    key(camera,'rotation_euler',frame,camera.rotation_euler[:])
    key(camdata,'lens',frame,lens)
    key(camdata.dof,'focus_distance',frame,focus)
    key(camdata.dof,'aperture_fstop',frame,fstop)
pose(1,(-.84,-4.95,1.16),(-.06,.94,.81),32,8.15,6.4)
pose(96,(-.27,-3.72,.89),(-.04,.55,.51),35,4.07,5.4)
pose(97,(-.87,-2.02,.68),(.04,.06,.11),43,2.08,4.8)
pose(185,(-.28,-1.70,1.03),(.06,.10,.08),43,1.99,5.6)
pose(240,(.12,-1.88,1.22),(.24,.12,.11),42,2.29,6.0)
for f in range(first,last+1,stride):
    scene.frame_set(f)
    dest=os.path.join(out,'morning-%04d.png'%f)
    if os.path.exists(dest):continue
    scene.render.filepath=dest
    bpy.ops.render.render(write_still=True)
