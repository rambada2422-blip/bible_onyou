import sys,os,warnings; warnings.filterwarnings('ignore'); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np
from preview import load,mesh_from,light,shoot; import rig as R, weights
out=sys.argv[1]; names=sys.argv[2].split(','); K=8; bpy.ops.wm.read_factory_settings(use_empty=True); W={n:weights.get(n) for n in names}
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; z=0; CW=2.5
for n in names:
    d=load(n); rg=R.Rig(d['J'],n); V=d['V']
    if n=='rabbit': T=.5; t=np.arange(K)/K*T+T*2; hops=[(i*T,T*.96,i*.65,.65) for i in range(5)]; R.hop(rg,t,R.Line(),hops); off=1.3
    elif d['J']['kind']=='bird': t=np.arange(K)/K; R.fly(rg,t,1.)
    else: g=R.G[n if n!='goatb' else 'goat']; T=g['L']/g['v']; t=np.arange(K)/K*T; R.walk(rg,n if n!='goatb' else 'goat',t,R.Line(),0.)
    X=R.skin_np(rg,V,*W[n]); print(n,'최대 과신장',round(getattr(rg,'over',0),4),'최저점',round(float(X[:,:,2].min()),4))
    ex=np.ptp(V,axis=0); k=CW/max(ex[0]*1.08,ex[2]*.62) if d['J']['kind']=='quad' else CW/ex[1]; h=ex[2]*k if d['J']['kind']=='quad' else 1.6
    for i in range(K):
        q=dict(d,V=X[i],rest=V); o=bpy.data.objects.new(n,mesh_from(q)); sc.collection.objects.link(o); c=rg.pos[i,0]
        if d['J']['kind']=='bird': o.rotation_euler=(0,0,-2.2); o.scale=(k,)*3; o.location=(i*CW,0,z+.8)
        else: o.scale=(k,)*3; o.location=(i*CW-c[0]*k,0,z)
    if d['J']['kind']=='quad': bpy.ops.mesh.primitive_plane_add(size=1,location=(3.5*CW,0,z-.004)); bpy.context.object.scale=(CW*8,4,1); 
    z+=h*1.06+.12
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; light(sc); w=CW*8; cam.data.ortho_scale=max(w,z); cam.location=(3.5*CW,-60,z/2-.06); cam.rotation_euler=(np.pi/2,0,0); cam.data.clip_end=500; Wp=1400; shoot(sc,out,Wp,int(Wp*z/w),10)
