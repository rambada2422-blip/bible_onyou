"""Small, original mesh, camera and paper-and-fabric shader helpers. Import after resetting the scene."""
import bpy
from mathutils import Vector
from math import radians
scene=bpy.context.scene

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
