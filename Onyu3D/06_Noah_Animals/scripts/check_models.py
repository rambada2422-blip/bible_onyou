"""저장한 GLB를 새 장면에 다시 불러와 뼈·동작·텍스처를 확인하고 한 장으로 그린다: python scripts/check_models.py 출력.png"""
import sys,os,glob,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np; from preview import light,shoot,ROOT; from models import KO
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.fps=24; x=0;y=0;row=0; W=11.; ok=[]
for nm in KO:
    p=f'{ROOT}/models/{nm}.glb'; pre=set(bpy.data.objects); pa=set(bpy.data.actions); bpy.ops.import_scene.gltf(filepath=p); new=[o for o in bpy.data.objects if o not in pre]; arm=next(o for o in new if o.type=='ARMATURE'); me=max((o for o in new if o.type=='MESH' and o.vertex_groups),key=lambda o:len(o.data.vertices)); act=[a for a in bpy.data.actions if a not in pa]
    for o in new:
        if o.type=='MESH' and not o.vertex_groups: bpy.data.objects.remove(o)
    f0,f1=act[0].frame_range; sc.frame_set(int(f0+(f1-f0)*.3)); dg=bpy.context.evaluated_depsgraph_get(); e=me.evaluated_get(dg); m=e.to_mesh(); V=np.zeros(len(m.vertices)*3); m.vertices.foreach_get('co',V); V=(np.c_[V.reshape(-1,3),np.ones(len(V)//3)]@np.array(e.matrix_world).T)[:,:3]; sc.frame_set(int(f0+(f1-f0)*.7)); dg.update(); e2=me.evaluated_get(dg); m2=e2.to_mesh(); V2=np.zeros(len(m2.vertices)*3); m2.vertices.foreach_get('co',V2); mv=np.abs(V2.reshape(-1,3)-(np.linalg.inv(np.array(e.matrix_world))@np.c_[V,np.ones(len(V))].T).T[:,:3]).max(); img=[n.image.size[0] for mt in me.data.materials for n in mt.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]
    print(f'{nm:11s} 정점 {len(V):6d} 뼈 {len(arm.data.bones):3d} 동작 {act[0].name} 길이 {(f1-f0)/24:.2f}s 자세변화 {mv:.3f}m 텍스처 {img}',flush=True); ok.append(mv>.01 and len(img)>=2)
    k=2.1/max(np.ptp(V[:,0]),np.ptp(V[:,1])*.9,np.ptp(V[:,2])); root=bpy.data.objects.new('r'+nm,None); sc.collection.objects.link(root); arm.parent=root; root.scale=(k,)*3; root.rotation_euler=(0,0,-.45 if nm not in('crane','songbird') else -1.9); row=len(ok)-1; root.location=(1.4+(row%4)*2.7,0,-(row//4)*2.55)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; light(sc); cam.data.ortho_scale=11.6; cam.location=(5.45,-60,-3.05); cam.rotation_euler=(np.pi/2,0,0); cam.data.clip_end=500; shoot(sc,sys.argv[1],1400,1400,12); print('확인',sum(ok),'/',len(ok))
