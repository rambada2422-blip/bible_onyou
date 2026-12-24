"""게임용 동물 모델: 가벼운 메시 + 골격 + 반복 동작 + 구운 색·노멀 텍스처 → models/이름.glb
   python scripts/models.py 이름...   (이름을 안 주면 전부)"""
import sys,os,time,json,warnings; warnings.filterwarnings('ignore'); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np
import mats,rig as R,weights,build as B; from preview import load,mesh_from,ROOT
KO=dict(elephant='코끼리_수컷',elephant_f='코끼리_암컷',giraffe='기린',zebra='얼룩말',sheep='양',goat='염소_흰색',goatb='염소_갈색',deer='사슴_수컷',doe='사슴_암컷',gazelle='가젤',camel='낙타',donkey='나귀',ox='소',rabbit='토끼',crane='학',songbird='작은새')
def cycle(nm,rg,K=24):
    J=rg.J
    if J['kind']=='bird': T=1.04 if nm=='crane' else .30; R.fly(rg,np.arange(K+1)/K,1.,amp=.62 if nm=='crane' else .85); return T,'날갯짓'
    if nm=='rabbit':
        T=.5; l=.62; t=np.arange(K+1)/K*T+T*3; R.hop(rg,t,R.Line(),[(i*T,T*.97,i*l,l) for i in range(8)],seed=.3); rg.pos[:,:,0]-=(t/T*l)[:,None]; return T,'뜀'
    g=R.G[nm]; T=g['L']/g['v']; R.LOOP=T; t=np.arange(K+1)/K*T; R.walk(rg,nm,t,R.Line(),0.); R.LOOP=None; rg.pos[:,:,0]-=(g['v']*t)[:,None]; return T,'걸음'
def make(nm,size=1024,tris=9000):
    t0=time.time(); d=load(nm); wi,ww=weights.get(nm); bpy.ops.wm.read_factory_settings(use_empty=True); mats._c.clear(); sc=bpy.context.scene; q,qi,qw=B.lod(d,wi,ww,tris if d['J']['kind']=='quad' else (6000 if nm=='crane' else 1500)); rg=R.Rig(d['J'],nm); arm=weights.make_arm(rg,KO[nm]+'_골격'); m=mesh_from(q,name=KO[nm]); m.validate(); ob=bpy.data.objects.new(KO[nm],m); sc.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
    sc.render.engine='CYCLES'; sc.cycles.samples=1; sc.cycles.device='CPU'; sc.render.bake.margin=6; im={}
    for key,cs in (('색','sRGB'),('노멀','Non-Color')):
        i=bpy.data.images.new(f'{nm}_{key}',size,size,alpha=False); i.colorspace_settings.name=cs; im[key]=i; seen=set()
        for mt in m.materials:
            if mt.name in seen: continue
            seen.add(mt.name); nt=mt.node_tree; n=nt.nodes; o=next(x for x in n if x.type=='OUTPUT_MATERIAL'); p=next((x for x in n if x.type=='BSDF_PRINCIPLED'),None)
            for x in n: x.select=False
            tx=n.get('굽기') or n.new('ShaderNodeTexImage'); tx.name='굽기'; tx.image=i; tx.select=True; n.active=tx
            if key=='색':
                e=n.new('ShaderNodeEmission'); bc=p.inputs['Base Color']; 
                if bc.is_linked: nt.links.new(bc.links[0].from_socket,e.inputs[0])
                else: e.inputs[0].default_value=bc.default_value
                nt.links.new(e.outputs[0],o.inputs['Surface'])
            else: nt.links.new(p.outputs[0],o.inputs['Surface'])
        if key=='색': sc.view_settings.view_transform='Standard'
        bpy.ops.object.bake(type='EMIT' if key=='색' else 'NORMAL',use_clear=True)
    mt=bpy.data.materials.new(KO[nm]); mt.use_nodes=True; n=mt.node_tree.nodes; L=mt.node_tree.links.new; p=n['Principled BSDF']; a=n.new('ShaderNodeTexImage'); a.image=im['색']; b=n.new('ShaderNodeTexImage'); b.image=im['노멀']; c=n.new('ShaderNodeNormalMap'); L(a.outputs[0],p.inputs['Base Color']); L(b.outputs[0],c.inputs['Color']); L(c.outputs[0],p.inputs['Normal']); p.inputs['Roughness'].default_value=.8; m.materials.clear(); m.materials.append(mt); m.polygons.foreach_set('material_index',np.zeros(len(m.polygons),'i'))
    for k in [x.name for x in m.attributes if x.name in('Col','aux','rest','blk','fur')]: m.attributes.remove(m.attributes[k])
    for i in im.values(): i.pack()
    B.assign(ob,rg,qi,qw); ob.parent=arm; mo=ob.modifiers.new('골격','ARMATURE'); mo.object=arm; T,an=cycle(nm,rg); K=rg.T-1; fr=1+np.arange(K+1)/K*T*24; act=B.bake_pose(arm,rg,fr,an); sc.render.fps=24; sc.frame_start=1; sc.frame_end=int(np.ceil(fr[-1])); act.use_fake_user=True
    os.makedirs(f'{ROOT}/models',exist_ok=True); p_=f'{ROOT}/models/{nm}.glb'; bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=p_,export_format='GLB',use_selection=True,export_image_format='JPEG',export_jpeg_quality=88,export_animations=True,export_force_sampling=True,export_yup=True); print(nm,'삼각형',len(q['F']),'뼈',len(rg.b),'주기',round(T,2),'s',round(os.path.getsize(p_)/1e6,2),'MB',round(time.time()-t0,1),'s',flush=True)
    return dict(이름=KO[nm],파일=f'{nm}.glb',삼각형=int(len(q['F'])),정점=int(len(q['V'])),뼈=len(rg.b),동작=an,주기_초=round(T,3),키_미터=round(float(np.ptp(d['V'][:,2])),2))
if __name__=='__main__':
    for n in (sys.argv[1:] or B.ALL): r=make(n); json.dump(r,open(f'{ROOT}/models/{n}.json','w'),ensure_ascii=False)
