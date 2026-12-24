import sys,os,time,warnings; warnings.filterwarnings('ignore'); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def load(nm,rebuild=False):
    p=f'{ROOT}/cache/{nm}.npy'
    if rebuild or not os.path.exists(p):
        import species; d=species.REG[nm](); np.save(p,d,allow_pickle=True)
    return np.load(p,allow_pickle=True).item()
def mesh_from(d,name=None,mats=True):
    m=bpy.data.meshes.new(name or d['name']); V,F=d['V'],d['F']; m.vertices.add(len(V)); m.vertices.foreach_set('co',V.ravel().astype('f')); m.loops.add(len(F)*3); m.loops.foreach_set('vertex_index',F.ravel().astype('i')); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start',np.arange(0,len(F)*3,3,dtype='i')); m.polygons.foreach_set('material_index',d['M'].astype('i')); m.update(calc_edges=True); m.shade_smooth()
    a=m.attributes.new('Col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[d['C'],np.ones(len(V))].ravel().astype('f'))
    for k,v in dict(aux=d['A'],**d.get('attrs',{})).items(): a=m.attributes.new(k,'FLOAT','POINT'); a.data.foreach_set('value',np.asarray(v).astype('f'))
    a=m.attributes.new('rest','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',d.get('rest',V).ravel().astype('f'))
    if mats:
        import mats as M
        for q in M.animal_mats(d['name']): m.materials.append(q)
    return m
def light(sc):
    l=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); l.data.energy=4.2; l.data.angle=.03; l.data.color=(1,.90,.74); l.rotation_euler=(.85,-.55,0); sc.collection.objects.link(l)
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.50,.66,.92,1); w.node_tree.nodes['Background'].inputs[1].default_value=.75
def shoot(sc,out,W,H,spp=16):
    sc.render.engine='CYCLES'; c=sc.cycles; c.samples=spp; c.use_denoising=True; c.max_bounces=3; c.use_adaptive_sampling=False; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.35
    sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    out=sys.argv[1]; nm=sys.argv[2]; bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; t=time.time(); d=load(nm,'-c' not in sys.argv); print(nm,len(d['V']),len(d['F']),round(time.time()-t,1),flush=True); m=mesh_from(d)
    V=d['V']; bb=V.max(0)-V.min(0); c=(V.max(0)+V.min(0))/2; k=2/max(bb[2],bb[0]*.78)
    sc.view_settings.view_transform='AgX'
    def put(ang,k,c,x,z):
        o=bpy.data.objects.new(nm,m); sc.collection.objects.link(o); r=np.radians(ang); o.rotation_euler=(0,0,r); o.scale=(k,)*3; R=np.array([[np.cos(r),-np.sin(r)],[np.sin(r),np.cos(r)]]); cc=R@c[:2]*k; o.location=(x-cc[0],-cc[1],z-c[2]*k); return o
    x=.1
    for a in (0,-50,-90,140): w=(abs(np.cos(np.radians(a)))*bb[0]+abs(np.sin(np.radians(a)))*bb[1])*k; put(a,k,c,x+w/2,1.05); x+=w+.12
    x0=x; e=np.array(d['J']['nose'],float); hh=np.array(d['J']['head'],float); hc=e*.5+hh*.5; kh=(.95 if d['J'].get('kind')=='quad' else .8)/np.linalg.norm(e-hh); hx=x0+.2
    fr='CROP'; W=1100
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; light(sc)
    cam.data.ortho_scale=x0; cam.location=(x0/2,-60,1.05); cam.rotation_euler=(np.pi/2,0,0); cam.data.clip_end=500; H=int(W*2.2/x0); shoot(sc,out,W,H)
    for o in list(sc.objects):
        if o.type=='MESH': bpy.data.objects.remove(o)
    for i,a in enumerate((0,-48,-90)): o=put(a,kh,hc,1+i*2.0,1)
    # 머리 확대: 몸은 잘라 보이지 않게 카메라 근접 자르기
    cam.data.ortho_scale=6; cam.location=(3,-60,1.); shoot(sc,out.replace('.png','_h.png'),1100,366)
