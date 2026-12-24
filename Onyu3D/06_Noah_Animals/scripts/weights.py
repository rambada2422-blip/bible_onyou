"""블렌더 자동 열확산 가중치 + 부품별 고정 가중치 → 정점마다 4개 뼈. 결과 캐시."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np,time
from rig import Rig; from preview import load,ROOT; from scipy.spatial import cKDTree
def make_arm(rig,name):
    ar=bpy.data.armatures.new(name); ob=bpy.data.objects.new(name,ar); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); eb=[]
    for b in rig.b:
        e=ar.edit_bones.new(b['n']); e.head=b['h']; e.tail=b['t']; e.align_roll(b['F'][:,2].tolist()); eb.append(e)
        if b['p']>=0: e.parent=eb[b['p']]
        e.use_connect=False
    ar.edit_bones[0].use_deform=False; bpy.ops.object.mode_set(mode='OBJECT'); return ob
def compute(nm):
    p=f'{ROOT}/cache/{nm}_w.npz'; d=load(nm); rig=Rig(d['J'],nm); V=d['V']; nb=len(rig.b); W=np.zeros((len(V),nb),np.float32); a,b=d['tags']['body']; ix=rig.ix
    from sculpt import simplify,smooth
    bpy.ops.wm.read_factory_settings(use_empty=True); F=d['F']; Fb=F[(F<b).all(1)]; arm=make_arm(rig,nm)
    vs,fs=simplify(V[a:b],Fb,26000); me=bpy.data.meshes.new('b'); me.from_pydata(vs*100/100,[],fs.tolist()); ob=bpy.data.objects.new('b',me); bpy.context.scene.collection.objects.link(ob)
    # 작은 동물은 열확산 수치 안정성을 위해 키워서 계산
    k=1.5/np.ptp(vs[:,0]); ob.scale=(k,)*3; arm.scale=(k,)*3; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active=ob; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); bpy.context.view_layer.objects.active=arm
    skip={'root'}|{n for n in ix if n.startswith('ear') or n.startswith('wing')}
    for n in skip: arm.data.bones[n].use_deform=False
    bpy.ops.object.parent_set(type='ARMATURE_AUTO'); w=np.zeros((len(vs),nb),np.float32); gi=[ix[g.name] for g in ob.vertex_groups]
    for v in me.vertices:
        for g in v.groups: w[v.index,gi[g.group]]=g.weight
    bad=w.sum(1)<.05; print(nm,'열확산 실패 정점',int(bad.sum()),'/',len(vs))
    if bad.any(): w[bad]=w[~bad][cKDTree(vs[~bad]).query(vs[bad])[1]]
    dd,q=cKDTree(vs).query(V[a:b],k=4); iw=1/(dd+1e-5); iw/=iw.sum(1,keepdims=True); W[a:b]=np.einsum('nk,nkb->nb',iw,w[q])
    # 관절 주름이 찢기듯 접히지 않게 가중치를 표면을 따라 고르게 편다
    from scipy.sparse import coo_matrix,diags; n=b-a; e=np.vstack([Fb[:,[0,1]],Fb[:,[1,2]],Fb[:,[2,0]]])-a; A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); A.data[:]=1; A=diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A; w_=W[a:b].astype('f8')
    for _ in range(dict(rabbit=26).get(nm,8)): w_=.35*w_+.65*(A@w_)
    if nm=='rabbit':   # 토끼 허벅지는 몸통 살갗 속에서 움직인다: 엉덩이 쪽 살은 골반이, 무릎 쪽 살은 다리가 끈다
        for f in ('.L','.R'):
            q=rig.b[ix['femur'+f]]; r=q['t']-q['h']; u=((V[a:b]-q['h'])@r)/(r@r); c=.22+.55*(lambda x:x*x*(3-2*x))(np.clip((u-.25)/.95,0,1)); m=w_[:,ix['femur'+f]]*(1-c); w_[:,ix['femur'+f]]-=m; w_[:,ix['pelvis']]+=m
        for _ in range(10): w_=.35*w_+.65*(A@w_)
    W[a:b]=w_
    Wb=W[a:b].copy(); tb=cKDTree(V[a:b]); rest=np.ones(len(V),bool); rest[a:b]=False
    if rig.J['kind']=='quad':
        for e in 'LR':
            i0,i1=d['tags']['ear'+e]; u=d['A'][i0:i1] if nm!='rabbit' else None
            if u is None: h=A0=rig.b[ix['ear1.'+e]]['h']; t=rig.b[ix['ear2.'+e]]['t']; u=np.clip(((V[i0:i1]-h)@(t-h))/((t-h)@(t-h)),0,1)
            k0=np.clip(1-u/.12,0,1)*.6; m=np.clip((u-.35)/.35,0,1); W[i0:i1,ix['head']]=k0; W[i0:i1,ix['ear1.'+e]]=(1-k0)*(1-m); W[i0:i1,ix['ear2.'+e]]=(1-k0)*m; rest[i0:i1]=False
        for tg in ('mane','tuft'):
            if tg in d['tags']:
                i0,i1=d['tags'][tg]; W[i0:i1]=Wb[tb.query(V[i0:i1])[1]] if tg=='mane' else 0; rest[i0:i1]=False
                if tg=='tuft': W[i0:i1,ix[f'tail{rig.nt}']]=1
        W[rest]=0; W[rest,ix['head']]=1
    else:
        for e in 'LR':
            i0,i1=d['tags']['wing'+e]; ww=d['tags']['ww'+e]; W[i0:i1]=0
            for q in range(3): W[i0:i1,ix[f'wing{q+1}.{e}']]=ww[:,q]
            rest[i0:i1]=False
        i0,i1=d['tags']['tailf']; W[i0:i1]=0; W[i0:i1,ix['tail1']]=1; rest[i0:i1]=False; W[rest]=0; W[rest,ix['head']]=1
    W[:,0]=0; WI=np.argsort(-W,1)[:,:4]; WW=np.take_along_axis(W,WI,1); WW/=np.maximum(WW.sum(1,keepdims=True),1e-6); np.savez(p,WI=WI,WW=WW); return WI,WW
def get(nm):
    p=f'{ROOT}/cache/{nm}_w.npz'
    if not os.path.exists(p) or os.path.getmtime(p)<os.path.getmtime(f'{ROOT}/cache/{nm}.npy'): compute(nm)
    z=np.load(p); return z['WI'],z['WW']
if __name__=='__main__':
    for n in sys.argv[1:]: t=time.time(); compute(n); print(n,round(time.time()-t,1),'s',flush=True)
