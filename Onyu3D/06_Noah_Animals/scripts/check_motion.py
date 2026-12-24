"""완성 장면을 열어 주연 동물의 발 미끄러짐·땅 관통·떨림을 잰다: python scripts/check_motion.py 장면.blend"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np,world as W
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(sys.argv[1])); s=bpy.context.scene; arms=[o for o in s.objects if o.type=='ARMATURE']
keep={o.name for o in arms}|{o.name for o in s.objects if o.parent in arms and o.type=='MESH'}
for o in list(s.objects):
    if o.name not in keep: bpy.data.objects.remove(o)
F=list(range(1,289)); TR={}; LOW={}
for f in F:
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get()
    for a in arms:
        for b in a.pose.bones:
            if b.name.startswith('hoof') or b.name in('head','pelvis','chest'): TR.setdefault((a.name,b.name),[]).append(tuple(a.matrix_world@(b.tail if b.name.startswith('hoof') else b.head)))
    if f%12==1:
        for a in arms:
            o=next(c for c in a.children if c.type=='MESH'); e=o.evaluated_get(dg); m=e.to_mesh(); V=np.zeros(len(m.vertices)*3); m.vertices.foreach_get('co',V); M=np.array(e.matrix_world); V=V.reshape(-1,3)@M[:3,:3].T+M[:3,3]; i=V[:,2]<np.percentile(V[:,2],3); LOW.setdefault(a.name,[]).append(float((V[i,2]-W.walkz(V[i,0],V[i,1])).min())); e.to_mesh_clear()
for a in arms:
    sl=[];jt=[]
    for (n,b),v in TR.items():
        if n!=a.name: continue
        p=np.array(v)
        if b.startswith('hoof'):
            z=p[:,2]-W.walkz(p[:,0],p[:,1]); lo=np.percentile(z,12); c=(z<lo+.012*a.scale[0]); d=np.linalg.norm(np.diff(p[:,:2],axis=0),axis=1); k=c[1:]&c[:-1]; sl.append(d[k]) if k.any() else 0
        else: acc=np.linalg.norm(np.diff(p,3,axis=0),axis=1); jt.append(acc.max()*1000/max(1,np.median(acc)*1000+1e-6) if 0 else acc.max())
    sl=np.concatenate(sl); print(f'{a.name:14s} 디딘 발 미끄러짐 중앙값 {np.median(sl)*1000:5.1f}mm/프레임, 95% {np.percentile(sl,95)*1000:5.1f} | 최저 정점 {min(LOW[a.name])*1000:6.1f}mm | 몸통 급변 최대 {max(jt)*1000:5.1f}mm')
