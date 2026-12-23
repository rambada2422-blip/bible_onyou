import bpy,math,random
from mathutils import Vector
S='/tmp/claude-0/s/617389588676/scratchpad/'
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='cycles'); sc=bpy.context.scene; D=bpy.data
def mat(n):
    m=D.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.8,.8,.8,1); b.inputs['Roughness'].default_value=1; return m
M={'robe':mat('robe'),'prop':mat('prop')}; IDC={'robe':(0,1,0),'prop':(1,1,0)}
random.seed(3)
sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=True; sc.cycles.max_bounces=3; sc.render.film_transparent=True; sc.render.image_settings.color_mode='RGBA'; sc.view_settings.view_transform='Raw'
cam=D.objects.new('cam',D.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=8; sc.render.resolution_x=256; sc.render.resolution_y=160
w=D.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0,0,.55,1)
def sun(c):
    l=D.objects.new('l',D.lights.new('l','SUN')); sc.collection.objects.link(l); l.data.color=c; l.data.energy=3.2; l.data.angle=.1; return l
Lb=sun((1,0,0)); Ls=sun((0,1,0))
idm=[]
for k,c in IDC.items():
    m=D.materials.new('id'+k); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); em=nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(*c,1); ou=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0],ou.inputs[0]); idm.append((M[k],m))
for v in range(6):
    for o in [o for o in D.objects if o.type=='MESH']: D.objects.remove(o)
    lx=random.uniform(2.2,3.2); ly=random.uniform(1.5,2.1); h=random.uniform(1.7,2.2); n=36; vs=[];fs=[]; np_=3
    for j in range(n):
        for i in range(n):
            u=i/(n-1)*2-1; q=j/(n-1)*2-1; r=abs(q); ridge=h*(1-.14*(math.cos(u*math.pi*np_)*-.5+.5)); z=ridge*(1-r)**.8+.28*(r)*.9; 
            if r>.93 or abs(u)>.95: z=min(z,z*.35)
            z-=.10*math.sin(r*math.pi)*(.6+.4*math.sin(u*9+v)); vs.append((u*lx,q*ly*(1+.05*math.sin(u*11+v)),max(.02,z+.015*math.sin(u*40+q*9))))
    for j in range(n-1):
        for i in range(n-1): fs.append((j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i))
    me=D.meshes.new('t'); me.from_pydata(vs,[],fs); o=D.objects.new('t',me); sc.collection.objects.link(o); me.materials.append(M['robe'])
    for p in me.polygons:p.use_smooth=True
    for x in(-lx*.95,0,lx*.95): bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=.035,depth=h+.25,location=(x,0,(h+.25)/2)); bpy.context.object.data.materials.append(M['prop'])
    az=math.radians(random.uniform(20,70)*(1 if v%2 else -1)); e_=math.radians(24); d=Vector((math.sin(az)*math.cos(e_),-math.cos(az)*math.cos(e_),math.sin(e_))); cam.location=Vector((0,0,1))+d*12; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); bpy.context.view_layer.update()
    r=cam.matrix_world.to_3x3()@Vector((1,0,0)); bd=-d; bd.z=0; bd.normalize(); Lb.rotation_euler=(bd+Vector((0,0,.4))+r*.2).to_track_quat('Z','Y').to_euler(); Ls.rotation_euler=(-bd*.55-r*.8+Vector((0,0,.45))).to_track_quat('Z','Y').to_euler()
    Lb.hide_render=Ls.hide_render=False; sc.render.filepath=f'{S}spr/tent_v_{v:02d}_L.png'; bpy.ops.render.render(write_still=True)
    ob=[o for o in D.objects if o.type=='MESH']
    for o in ob:
        for s in o.material_slots:
            for x,y in idm:
                if s.material==x: s.material=y
    Lb.hide_render=Ls.hide_render=True; sc.render.filepath=f'{S}spr/tent_v_{v:02d}_I.png'; bpy.ops.render.render(write_still=True)
