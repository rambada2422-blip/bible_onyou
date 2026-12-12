"""A movable, stitched miniature of the camp, observed from outside the court.
Exodus 40:34–38. An explorer's model, not a claim of archaeological certainty.
Use Python 3.11 with bpy 4.3 and OpenImageDenoise. No imported assets.
python3.11 tools/art/cloud_lift.py -- output 1 144 1
"""
import os,sys,bpy,random
from math import sin,cos,pi,radians,sqrt,exp
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
out,first,last,stride=args[0],int(args[1]),int(args[2]),int(args[3])
preview='--proof' in args
bpy.ops.wm.read_factory_settings(use_empty=True)
from miniature import scene,lin,material,mesh,thread,light,key,target
random.seed(4036)
uniform=random.uniform
choice=random.choice
scene.render.engine='CYCLES'
scene.render.threads_mode='FIXED'
scene.render.threads=2
scene.render.fps=24
scene.cycles.samples=5 if preview else 9
scene.cycles.use_denoising=True
scene.cycles.denoiser='OPENIMAGEDENOISE'
scene.cycles.max_bounces=3
scene.cycles.diffuse_bounces=1
scene.cycles.glossy_bounces=1
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.065
scene.render.use_persistent_data=True
scene.frame_start=1;scene.frame_end=144
scene.render.resolution_x,scene.render.resolution_y=(720,405) if preview else (960,540)
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.compression=12
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=.15
world=bpy.data.worlds.new('맑은 바람');scene.world=world;world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=lin('cedff7')
world.node_tree.nodes['Background'].inputs[1].default_value=.97
sun=light('사막의 볕','SUN',(-4,-6,11),'ffe6b7',3.65,5)
light('사구의 반사광','AREA',(-4,-5,3),'ffcf98',180,5)
light('높은 빛','AREA',(-3,2,9),'fff1d6',640,6)
sky=material('사막 하늘','89b6d3')
nt=sky.node_tree
em=nt.nodes.new('ShaderNodeEmission')
coords=nt.nodes.new('ShaderNodeTexCoord')
xyz=nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(coords.outputs['Generated'],xyz.inputs[0])
ramp=nt.nodes.new('ShaderNodeValToRGB')
cr=ramp.color_ramp
cr.elements.remove(cr.elements[1])
cr.elements[0].color=lin('f6cc93')
for value,color in [(.085,'ffe4bb'),(.155,'dce2d7'),(.32,'83b4ca'),(.75,'466a95'),(1,'364976')]:
    cr.elements.new(value).color=lin(color)
nt.links.new(xyz.outputs[2],ramp.inputs[0]);nt.links.new(ramp.outputs[0],em.inputs[0])
em.inputs[1].default_value=1.5
nt.links.new(em.outputs[0],nt.nodes['Material Output'].inputs[0])
sky_plane=mesh('하늘',[(-130,56,-7),(130,56,-7),(130,56,40),(-130,56,40)],[(0,1,2,3)],[sky])
sky_plane.visible_shadow=False
sand=material('사막 흙','d5a36c',noise=7,bump=.012)
stones=[material('돌',col) for col in ('cb9161','b37a51','e7bb8a','8e6150')]
hemp=material('밧줄','905339')
wood=material('기둥','783f25')
gold=material('구릿빛','d79b55',rough=.36)
silver=material('기둥머리','f5e2bb',rough=.34)
linen=material('뜰의 포장','f5ecce',noise=42,bump=.002)
leather=[material('덮개',c,noise=19,bump=.003) for c in ['a45238','994332','b55440','a74c33','a8583b']]
woven=[material('휘장',c,noise=26,bump=.003) for c in ['303f62','602c4c','9c3a3a','ece0bf','d99e5d']]
camp=[material('장막',c) for c in ['724139','a86742','7a3f31','cf905a','ae6750','845042']]
def hill(x,y):
    return (sin(x*1.7+sin(y*1.2))*cos(y*.8)*.03+sin(x*.43-y*.82)*.16+sin(.47*y)*.22)*min(1,max(0,(abs(x)+abs(y)-5)*.25))-.035
def surface(name,cols,rows,fn,mats,colour=None,smooth=True):
    vs=[];fs=[];ids=[]
    for j in range(rows+1):
        for i in range(cols+1):
            vs.append(fn(i/cols,j/rows))
            if i and j:
                k=j*(cols+1)+i
                fs.append((k-cols-2,k-cols-1,k,k-1))
                ids.append(colour(i-1,j-1) if colour else 0)
    return mesh(name,vs,fs,mats,ids,smooth)
surface('사구',168,105,lambda u,v:(u*76-46,v*44-13,hill(u*76-46,v*44-13)),[sand])
for index,(y,h,low,colors) in enumerate([(39,8.6,4.7,['dba99a','ebb9a3','d3a09a','da9e94']),
                                         (27,4.8,2.6,['a97871','cd8864','e4a579','c57963']),
                                         (18,3.3,1.5,['9d604e','a86b55','b86b4a','d58358'])]):
    mats=[material('사막의 언덕',c,emission=.38) for c in colors]
    vs=[];fs=[];ids=[]
    for i in range(94):
        x=(i-62)*y/31
        z=(low+(h-low)*(.2+.83*abs(sin(.23*x+index*2.35)))*uniform(.6,1.1))*(.91-.17*exp(-(x+y*.51)**2*.02))
        vs.extend([(x,y,z),(x+uniform(-1,1),y-1.5,z*uniform(.3,.74)),(x+uniform(-1,1),y-3,-.7)])
        if i:
            k=i*3
            fs.extend([(k-3,k-2,k),(k-2,k+1,k),(k-2,k-1,k+1),(k-1,k+2,k+1)])
            ids.extend([random.randrange(4) for _ in range(4)])
    mesh('산등성이',vs,fs,mats,ids).visible_shadow=False
def box(name,loc,dims,mat,bevel=0):
    x,y,z=(v/2 for v in dims)
    vs=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    ob=mesh(name,vs,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],[mat])
    ob.location=loc
    if bevel:
        b=ob.modifiers.new('둥글게','BEVEL');b.width=bevel;b.segments=2
    return ob
def billow(ob,nx,ny,wind,seed):
    # Pin both top corners. Blend orthogonal modes in time to carry a wave across the cloth.
    ob.shape_key_add(name='고정')
    for mode in [0,1]:
        shape=ob.shape_key_add(name='바람')
        for k,v in enumerate(shape.data):
            u=(k%(nx+1))/nx
            t=(k//(nx+1))/ny
            v.co+=Vector(wind)*(t**1.25*sin(pi*u)*sin(u*5+t*2.1+seed+mode*pi/2))
        shape.slider_min=-1
        for frame in range(-9,155,7):
            key(shape,'value',frame,.83*sin(seed+frame*.098+mode*pi/2)+.12*cos(frame*.16))
def cloth(name,a,b,top,length,mats,cols=16,pattern=None,wind=.06,animate=False):
    dx=b[0]-a[0];dy=b[1]-a[1];norm=sqrt(dx*dx+dy*dy)
    q=uniform(0,2*pi)
    def point(u,v):
        flutter=(sin(u*9.4+q)*.014+sin(u*25+q)*.008)*(1+v*.4)+sin(pi*u)*(.02+.06*v)
        return (a[0]+dx*u+dy/norm*flutter,a[1]+dy*u-dx/norm*flutter,top-length*v-.036*sin(pi*u)+.018*sin(q+u*10)*v)
    ob=surface(name,cols,7,point,mats,pattern)
    if animate:billow(ob,cols,7,(dy/norm*wind,-dx/norm*wind,.025),q)
    return ob
# A restrained reconstruction. Textile seams, posts and the direction of the road remain fixed as the camera moves.
for j in range(5):
    x=-2.5+(j+.5)
    box('자락',(x,0,1.01),(.99,3.04,2.04),leather[j])
    cloth('앞 휘장',(x-.495,-1.54),(x+.495,-1.54),2,1.94,leather,16,lambda i,r:j,animate=True)
def roof(u,v):
    x=5.4*(u-.5)
    return (x,3.62*(v-.5),2.44-.67*abs(v-.5)-.05*sin(pi*u)+.023*cos(u*10*pi))
surface('다섯 이음',80,16,roof,leather,lambda i,r:i//16)
for k in range(6):
    path=[roof(k/5,j/8) for j in range(9)]
    thread('박음선',[(x,y,z+.008) for x,y,z in path],.017,gold)
    for side in [-1,1]:
        x=5.4*(k/5-.5)
        thread('장막 줄',[(x,side*1.79,2.1),(x*1.1,side*2.36,.01)],.012,hemp)
for j in range(5):
    y=.74*j-1.48
    box('들어가는 기둥',(2.63,y,1.02),(.08,.08,2.05),wood,.015)
    box('기둥 밑',(2.63,y,.05),(.14,.14,.12),gold,.02)
    if j<4:
        cloth('입구 천',(2.62,y),(2.62,y+.74),2.05,2,woven,18,lambda i,k:(3 if i in [1,4,13,16] else 4 if k==1 else [2,1,0,1][j]),animate=True)
for a,b,n in [((-4.7,-2.92),(5.3,-2.92),12),((-4.7,2.92),(5.3,2.92),12),
             ((-4.7,-2.92),(-4.7,2.92),7),((5.3,-2.92),(5.3,2.92),7)]:
    coords=[(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n) for k in range(n+1)]
    gate=a[0]==5.3
    for k,(x,y) in enumerate(coords):
        if a[1]==b[1] or 0<k<n:
            box('뜰의 기둥',(x,y,.46),(.057,.057,.99),wood)
            box('은빛 머리',(x,y,.973),(.1,.1,.074),silver,.012)
            box('받침',(x,y,.026),(.14,.14,.1),gold,.01)
        if k<n:
            stripe=gate and 2<=k<=4
            weave=lambda i,r:4 if r==5 else [1,3,0,3,2,3,0,3][i//2]
            cloth('뜰의 포장',(x,y),coords[k+1],.903,.854,woven if stripe else [linen],
                  pattern=weave if stripe else None,wind=.085,animate=y<0 or gate)
# The tents on the edges create parallax. A curved, open route leaves a strip of bare sand on the right.
def shelter(x,y,k):
    z=hill(x,y)
    def point(u,v):
        return x+(u-.5)*2.1*k,y+(v-.5)*1.97*k,z+k*(1.32-2.7*abs(v-.5)+.05*cos(u*6.28))
    a,b=choice(camp),choice(camp)
    surface('가족 장막',10,6,point,[a,b],lambda i,r:1 if i in (1,2,7) else 0,False)
    for sign in [-1,1]:
        xx=x+sign*1.042*k
        mesh('장막 옆',[(xx,y-k,z-.09),(xx,y+k,z-.09),(xx,y,z+1.32*k)],[(0,1,2)],[camp[0]])
        thread('줄',[(xx,y,z+1.33*k),(xx+sign*.55*k,y-.24*k,z-.02)],.014*k,hemp)
for row in range(4):
    for col in range(12):
        x=(col-7)*3.15+(row%2)*1.4+uniform(-.45,.45)
        y=5.25+row*2.83+uniform(-.55,.45)
        if abs(x-5-.23*y)>1.36:shelter(x,y,uniform(.69,.95))
for x in [-8.1,-11.0,-14.2,9.7,13.4]:
    for y in [-4.6,-1.1,2.1]:
        shelter(x+uniform(-.53,.53),y+uniform(-.7,.7),uniform(.78,1.16))
for x,y in [(-3.5,-7.34),(8,-6.72),(-.42,-8.45),(11,-6.6)]:
    shelter(x,y,1.02)
for i in range(190):
    x=uniform(-9,12);y=uniform(-8.4,7)
    if -5<x<5.9 and -3<y<3:continue
    r=.014+.09*random.random()**2
    pebble=box('자갈',(x,y,hill(x,y)),(r*1.4,r*1.9,r),choice(stones),.2*r)
    pebble.rotation_euler=(uniform(.07,.61),uniform(.3,.56),uniform(0,pi))
# A single volume-like fleece sculpture, with animated displacement at the surface.
mist=bpy.data.metaballs.new('양털 구름')
mist.resolution=.074;mist.render_resolution=.052;mist.threshold=.62
bank=bpy.data.objects.new('한 덩이 구름',mist);scene.collection.objects.link(bank)
for x,y,z,r in [(-2.43,0,-.22,1.38),(-1.24,.26,.23,1.8),(.12,.26,.56,1.99),
                (1.74,.17,.08,1.68),(2.62,.38,-.22,1.21),(.12,-.8,-.47,1.51),(1.45,-.8,-.14,1.37),
                (-1.44,-.71,-.26,1.44),(-.36,.88,-.37,1.49),(-.77,-.04,.92,1.43),(1.32,.23,.88,1.09)]:
    cell=mist.elements.new();cell.co=(x,y,z);cell.radius=r
for i in range(27):
    t=2*pi*i/27
    x=cos(t)*uniform(2.05,3.19)
    y=sin(t)*uniform(.82,1.48)
    z=uniform(-.62,.02)+(1-abs(x)/3.4)*uniform(-.11,.9)
    cell=mist.elements.new();cell.co=(x,y,z);cell.radius=uniform(.62,1.14)
for x,y,z,r in [(-2.29,-.24,.42,.94),(-.35,-.52,1.39,.92),(.45,-1,.58,1.12),
                (-1.57,-.51,.87,1.04),(.78,-.88,1.2,1.05),(2.43,-.43,.37,.82)]:
    cell=mist.elements.new();cell.co=(x,y,z);cell.radius=r
bpy.context.view_layer.objects.active=bank
bank.select_set(True)
bpy.ops.object.convert(target='MESH')
bank=bpy.context.object
for face in bank.data.polygons:face.use_smooth=True
wool=material('구름빛','fff7e1',rough=.98,emission=.26,noise=10,bump=.025)
# Fine, backlit fuzz at the edge instead of a hard outline.
wn=wool.node_tree
light_wool=wn.nodes['Principled BSDF']
light_wool.inputs['Sheen Weight'].default_value=.29
light_wool.inputs['Sheen Tint'].default_value=lin('fffceb')
facing=wn.nodes.new('ShaderNodeLayerWeight')
fade=wn.nodes.new('ShaderNodeValToRGB')
fade.color_ramp.elements[0].position=.46;fade.color_ramp.elements[1].position=.98
fade.color_ramp.elements[1].color=(.71,.71,.71,1)
wn.links.new(facing.outputs['Facing'],fade.inputs[0])
soften=wn.nodes.new('ShaderNodeMixShader')
clear=wn.nodes.new('ShaderNodeBsdfTransparent')
wn.links.new(fade.outputs['Color'],soften.inputs[0])
wn.links.new(light_wool.outputs[0],soften.inputs[1])
wn.links.new(clear.outputs[0],soften.inputs[2])
wn.links.new(soften.outputs[0],wn.nodes['Material Output'].inputs['Surface'])
bank.data.materials.append(wool)
clouds=bpy.data.textures.new('구름결','CLOUDS')
clouds.noise_scale=.30;clouds.noise_depth=2
dis=bank.modifiers.new('바람결','DISPLACE');dis.texture=clouds;dis.strength=.195
dis.texture_coords='GLOBAL'
for n,x,y,z,scale,turn in [(1,-.27,.08,3.21,(1.08,1.12,.82),-.11),
       (30,-.23,.07,3.25,(1.11,1.11,.85),-.09),(73,.09,.03,4.16,(1,1.07,.85),-.035),
       (126,.67,.2,5.39,(.98,1.13,.95),.025),(144,.77,.25,5.47,(1,1.15,.95),.044)]:
    key(bank,'location',n,(x,y,z));key(bank,'scale',n,scale);key(bank,'rotation_euler',n,(.012,-.038,turn))
# Only the camera, cloth, sunlight and cloud move. No game control changes the event.
camdata=bpy.data.cameras.new('온우의 관찰경')
camera=bpy.data.objects.new('성막을 바라보기',camdata);scene.collection.objects.link(camera)
scene.camera=camera;camdata.dof.use_dof=True;camdata.dof.aperture_fstop=3.4
for n,loc,look,lens in [(1,(6.1,-14.25,3.85),(-.12,.23,2.56),44),
                          (54,(7.27,-14.1,4.3),(-.02,.23,2.77),44),
                          (114,(9.4,-15.2,5.15),(.6,.21,3.48),43),
                          (144,(9.84,-15.8,5.32),(.78,.18,3.5),43)]:
    camera.location=loc;target(camera,look)
    key(camera,'location',n,loc);key(camera,'rotation_euler',n,camera.rotation_euler[:])
    key(camdata,'lens',n,lens);key(camdata.dof,'focus_distance',n,(Vector(look)-camera.location).length)
os.makedirs(out,exist_ok=True)
for f in range(first,last+1,stride):
    scene.frame_set(f)
    dest=os.path.join(out,'cloud-%04d.png'%f)
    if os.path.exists(dest):continue
    scene.render.filepath=dest
    bpy.ops.render.render(write_still=True)
