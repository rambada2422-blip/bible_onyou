"""주연 동물이 바위·덤불·나무와 겹치는지 잰다: python scripts/check_plants.py 장면.blend"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np; from scipy.spatial import cKDTree
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(sys.argv[1])); s=bpy.context.scene; arms=[o for o in s.objects if o.type=='ARMATURE']; mesh={a.name:next(c for c in a.children if c.type=='MESH') for a in arms}
s.frame_set(1); dg=bpy.context.evaluated_depsgraph_get(); P=[];N=[];cache={}; box=lambda p:-45<p[0]<45 and -110<p[1]<-60
from collections import Counter; seen=Counter()
for i in dg.object_instances:
    n=i.object.name; src=(i.parent.name if i.is_instance and i.parent else n); M=np.array(i.matrix_world)
    if not any(k in n+src for k in('바위','덤불','나무','rock','bush','tree','Rock','Bush','Tree')): continue
    if not box(M[:3,3]) and i.is_instance: continue
    seen[src+'/'+n]+=1; me=i.object.data; key=me.name
    if key not in cache: V=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co',V); cache[key]=V.reshape(-1,3)[::max(1,len(me.vertices)//6000)]
    v=cache[key]@M[:3,:3].T+M[:3,3]; P.append(v); N+=[src+'/'+n]*len(v)
print('종류',dict(seen.most_common(20)))
P=np.concatenate(P); N=np.array(N); k=(abs(P[:,0])<45)&(P[:,1]>-110)&(P[:,1]<-60); P=P[k];N=N[k]; T=cKDTree(P)
keep={o.name for o in arms}|{o.name for o in mesh.values()}
for o in list(s.objects):
    if o.name not in keep: bpy.data.objects.remove(o)
B={}
for f in range(1,289,6):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get()
    for n,o in mesh.items():
        e=o.evaluated_get(dg); m=e.to_mesh(); V=np.zeros(len(m.vertices)*3); m.vertices.foreach_get('co',V); M=np.array(e.matrix_world); e.to_mesh_clear(); V=(V.reshape(-1,3)@M[:3,:3].T+M[:3,3])[::4]; d,i=T.query(V); j=d.argmin()
        if d[j]<B.get(n,(9,))[0]: B[n]=(d[j],f,N[i[j]],P[i[j]].round(1).tolist())
for n,b in B.items(): print(f'{n}: 가장 가까운 거리 {b[0]*100:.0f} cm (프레임 {b[1]}, {b[2]}, {b[3]})')
