"""카메라 떨림, 주연끼리의 거리, 카메라와 땅·동물의 거리를 잰다: python scripts/check_scene.py 장면.blend"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np,world as W
from scipy.spatial import cKDTree
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(sys.argv[1])); s=bpy.context.scene; cam=s.camera; arms=[o for o in s.objects if o.type=='ARMATURE']; mesh={a.name:next(c for c in a.children if c.type=='MESH') for a in arms}
keep={o.name for o in arms}|{o.name for o in mesh.values()}|{cam.name}
for o in list(s.objects):
    if o.name not in keep: bpy.data.objects.remove(o)
if cam.data.dof.focus_object: cam.data.dof.focus_object=None
C=[];R=[];L=[];D={};cg=[]
def verts(o,dg):
    e=o.evaluated_get(dg); m=e.to_mesh(); V=np.zeros(len(m.vertices)*3); m.vertices.foreach_get('co',V); M=np.array(e.matrix_world); e.to_mesh_clear(); return V.reshape(-1,3)@M[:3,:3].T+M[:3,3]
for f in range(1,289):
    s.frame_set(f); M=np.array(cam.matrix_world); C.append(M[:3,3]); R.append(-M[:3,2]); L.append(cam.data.lens); cg.append(M[2,3]-float(W.ground(M[0,3],M[1,3])) if hasattr(W,'ground') else 0)
    if f%8==1:
        dg=bpy.context.evaluated_depsgraph_get(); V={n:verts(o,dg)[::3] for n,o in mesh.items()}; T={n:cKDTree(v) for n,v in V.items()}; N=list(V)
        for i,a in enumerate(N):
            d=T[a].query(M[:3,3])[0]; D[(a,'카메라')]=min(D.get((a,'카메라'),(9e9,0)),(d,f))
            for b in N[i+1:]:
                if np.linalg.norm(V[a].mean(0)-V[b].mean(0))<9: d=T[a].query(V[b])[0].min(); D[(a,b)]=min(D.get((a,b),(9e9,0)),(float(d),f))
C=np.array(C);R=np.array(R);L=np.array(L); a=np.linalg.norm(np.diff(C,2,axis=0),axis=1); r=np.degrees(np.linalg.norm(np.diff(R,2,axis=0),axis=1))
print('카메라 가속 최대 %.1f mm/프레임² (프레임 %d) | 회전 가속 최대 %.3f° (프레임 %d) | 렌즈 변화 최대 %.3f mm'%(a.max()*1000,a.argmax()+2,r.max(),r.argmax()+2,abs(np.diff(L)).max()),'| 땅에서 최저 %.2f m'%min(cg))
for k,(d,f) in sorted(D.items(),key=lambda x:x[1][0])[:14]: print(f'{k[0]} ↔ {k[1]}: 최소 {d*100:.0f} cm (프레임 {f})')
