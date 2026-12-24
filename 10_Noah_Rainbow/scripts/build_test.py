import sys, time, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *; from atmos import *; import terrain, landmat
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def setup(w=960,h=540,spp=16):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=spp
    sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.03
    sc.cycles.max_bounces=5; sc.cycles.diffuse_bounces=2; sc.cycles.glossy_bounces=3; sc.cycles.transparent_max_bounces=8
    sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.resolution_percentage=100
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
    sc.render.fps=24; sc.frame_start=F0; sc.frame_end=F1; sc.render.use_persistent_data=True
    return sc
def cam(loc,az,el,lens):
    c=bpy.data.cameras.new('cam'); o=bpy.data.objects.new('cam',c); bpy.context.scene.collection.objects.link(o); c.lens=lens; c.clip_start=.004; c.clip_end=30000
    o.location=loc; o.rotation_euler=(rad(90+el),0,rad(-az)); bpy.context.scene.camera=o; return o
def sun(az,el,e,col,ang=1.2):
    l=bpy.data.lights.new('해','SUN'); l.energy=e; l.color=col; l.angle=rad(ang); o=bpy.data.objects.new('해',l); bpy.context.scene.collection.objects.link(o)
    o.rotation_euler=(rad(90-el),0,rad(180-az)); return o
if __name__=='__main__':
    t=time.time(); reset(); sc=setup(); c=coll('지형'); world()
    terrain.build(landmat.near_land(), landmat.far_land(), c, .7)
    w=mesh('강',[(-3000,20,terrain.WATER_Z),(3000,20,terrain.WATER_Z),(3000,12000,terrain.WATER_Z),(-3000,12000,terrain.WATER_Z)],np.array([[0,1,2,3]]),c,mats=[landmat.water()])
    sun(48,20,4.2,(1,.80,.55)); cam((0,-10,3.6),0,-2.0,24)
    print('build',time.time()-t); sc.frame_set(270); sc.render.filepath=sys.argv[-1]; t=time.time(); bpy.ops.render.render(write_still=True); print('render',time.time()-t)
