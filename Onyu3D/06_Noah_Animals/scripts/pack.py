"""납품용 포장: python scripts/pack.py 원본.blend 납품.blend  → 하늘은 assets/sky.exr(반정밀도 압축), 먼 행렬 동물의 걸음 자세는 assets/far_animals.blend(연결 파일)로 나눠 담는다"""
import bpy,sys,os,numpy as np,shutil,re; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
src,dst=map(os.path.abspath,sys.argv[1:3]); D=os.path.dirname(dst); os.makedirs(D+'/assets',exist_ok=True); bpy.ops.wm.open_mainfile(filepath=src)
for m in bpy.data.meshes:
    if not m.name.startswith('pose_'): continue
    n=len(m.vertices); a=np.zeros(n*3,'f'); m.vertices.foreach_get('co',a); m.vertices.foreach_set('co',(np.round(a*2048)/2048).astype('f'))
    for q in m.attributes:
        k={'FLOAT_COLOR':('color',4),'FLOAT':('value',1),'FLOAT_VECTOR':('vector',3)}.get(q.data_type)
        if k and q.name!='position': a=np.zeros(len(q.data)*k[1],'f'); q.data.foreach_get(k[0],a); q.data.foreach_set(k[0],(np.round(a*256)/256).astype('f'))
    m.update()
for i in bpy.data.images:
    if i.source=='FILE' and i.filepath and not i.packed_file:
        p=os.path.abspath(bpy.path.abspath(i.filepath)); q=D+'/assets/'+os.path.basename(p)
        if p.endswith('.exr'):
            import OpenEXR,grade; a=grade.read(p); OpenEXR.File({'compression':OpenEXR.DWAA_COMPRESSION,'type':OpenEXR.scanlineimage,'dwaCompressionLevel':25.},{'RGB':np.clip(a,0,60000).astype('f2')}).write(q); b=grade.read(q); print('하늘 압축 오차(최대, 상대 95%)',float(abs(a-b).max()),float(np.percentile(abs(a-b)/(a+.02),95)))
        elif p!=q: shutil.copy2(p,q)
        i.filepath=q
L=D+'/assets/far_animals.blend'; bpy.ops.wm.save_as_mainfile(filepath=dst,compress=True); far=[c for c in bpy.data.collections if c.name.startswith('부품_')and any(o.type=='MESH' and o.data.name.startswith('pose_') for o in c.objects)]; names=[c.name for c in far]; vis={}
def lcs(l):
    yield l
    for c in l.children: yield from lcs(c)
vis={l.name:(l.exclude,l.hide_viewport) for l in lcs(bpy.context.view_layer.layer_collection)}; bpy.data.libraries.write(L,set(far),path_remap='RELATIVE_ALL',fake_user=True,compress=True)
par={n:[c for c in [bpy.context.scene.collection,*bpy.data.collections] if n in c.children] for n in names}
for c in far: c.name=c.name+'_옛'
with bpy.data.libraries.load(L,link=True,relative=True) as (a,b): b.collections=list(names)
for c,n in zip(far,b.collections):
    c.user_remap(n)
    for o in list(c.objects): m=o.data; bpy.data.objects.remove(o); (m.users==0 and bpy.data.meshes.remove(m))
    bpy.data.collections.remove(c)
bpy.context.view_layer.update()
for l in lcs(bpy.context.view_layer.layer_collection):
    if l.name in vis: l.exclude,l.hide_viewport=vis[l.name]
print('연결',names,[len(c.objects) for c in b.collections])
bpy.data.orphans_purge(do_recursive=True); s=bpy.context.scene; s.cycles.samples=48; s.cycles.denoising_prefilter='ACCURATE'; s.render.filepath='//renders/pc/f'; s.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=dst,compress=True,relative_remap=True); [setattr(i,'filepath',bpy.path.relpath(i.filepath)) for i in bpy.data.images if i.source=='FILE' and i.filepath]; bpy.ops.wm.save_mainfile(compress=True)
print('포장',round(os.path.getsize(dst)/1e6,1),'MB',[ (i.name,i.filepath) for i in bpy.data.images if i.source=='FILE'])
