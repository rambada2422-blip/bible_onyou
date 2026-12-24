"""장면 조립 → .blend 저장.  python scripts/build.py [출력.blend] [--draft]"""
import sys,os,time,math,warnings; warnings.filterwarnings('ignore'); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np
import mats,rig as R,weights,env,gn,world as W
from preview import load,mesh_from,ROOT
from species import sstep,rgb
from sculpt import simplify
from scipy.spatial import cKDTree
FPS=24;NF=288;PAD=6
T0=time.time(); log=lambda *a:print(f'[{time.time()-T0:5.1f}s]',*a,flush=True)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True); mats._c.clear()

# ───────── 행렬용 가벼운 자세 메시(걸음 한 주기를 K개로)
KW=24
def lod(d,WI,WW,tris):
    V,F,M=d['V'],d['F'],d['M']; out=dict(V=[],F=[],M=[],ix=[]); n=0; a,b=d['tags']['body']; big=len(F)
    parts=[]; body=(F<b).all(1); parts.append((F[body],0,tris))
    rest=F[~body]
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e=np.vstack([rest[:,[0,1]],rest[:,[1,2]]]); _,lab=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(V),)*2),directed=False)
    keys=lab[rest[:,0]]; small=[]
    for k in np.unique(keys):
        f=rest[keys==k]
        if len(f)<40: small.append(f)
        else: parts.append((f,int(M[~body][keys==k][0]),min(len(f),max(90,int(len(f)*.22)))))
    for f,m,t in parts:
        u,inv=np.unique(f,return_inverse=True); v,ff=simplify(V[u],inv.reshape(-1,3),t); q=u[cKDTree(V[u]).query(v)[1]]; out['V'].append(v);out['F'].append(ff+n);out['M'].append(np.full(len(ff),m));out['ix'].append(q);n+=len(v)
    if small:
        f=np.vstack(small[::2]); u,inv=np.unique(f,return_inverse=True); out['V'].append(V[u]);out['F'].append(inv.reshape(-1,3)+n);out['M'].append(np.full(len(f),3));out['ix'].append(u)
    ix=np.concatenate(out['ix']); q=dict(name=d['name'],V=np.vstack(out['V']),F=np.vstack(out['F']),M=np.concatenate(out['M']),C=d['C'][ix],A=d['A'][ix],J=d['J']); q['attrs']={k:v[ix] for k,v in d.get('attrs',{}).items()}; return q,WI[ix],WW[ix]
def snapshots(names,c,tris):
    base={}; n=0
    for i,(nm,t,K) in enumerate(names):
        d=load(nm); wi,ww=weights.get(nm); q,qi,qw=lod(d,wi,ww,t); rg=R.Rig(d['J'],nm); base[nm]=n
        if d['J']['kind']=='bird': R.fly(rg,np.arange(K)/K,1.,amp=.62 if nm=='crane' else .85); X=R.skin_np(rg,q['V'],qi,qw)
        else:
            g=R.G[nm]; T=g['L']/g['v']; R.LOOP=T; R.walk(rg,nm,np.arange(K)/K*T,R.Line(),0.,seed=i*1.7); R.LOOP=None; X=R.skin_np(rg,q['V'],qi,qw); X[:,:,0]-=(g['v']*np.arange(K)/K*T)[:,None]
        for k in range(K): m=mesh_from(dict(q,V=X[k],rest=q['V']),name=f'pose_{i:02d}_{nm}_{k:02d}'); o=bpy.data.objects.new(f'pose_{i:02d}_{nm}_{k:02d}',m); c.objects.link(o)
        n+=K
    return base

# ───────── 주연 동물: 아마추어 + 정점 그룹 + 키프레임
def action_curves(ob,act):
    from bpy_extras import anim_utils
    slot=act.slots.new(id_type='OBJECT',name=ob.name); ob.animation_data_create(); ob.animation_data.action=act; ob.animation_data.action_slot=slot; return anim_utils.action_ensure_channelbag_for_slot(act,slot).fcurves
def keys(fc,path,i,fr,val,group=None):
    f=fc.new(path,index=i); f.keyframe_points.add(len(fr)); f.keyframe_points.foreach_set('co',np.c_[fr,val].astype('f').ravel()); f.keyframe_points.foreach_set('interpolation',np.full(len(fr),1,'i')); f.update()
def bake_pose(arm,rg,frames,name):
    n=len(rg.b); T=rg.T; RM=np.zeros((n,4,4)); PM=np.zeros((T,n,4,4)); PM[:,:,3,3]=1; RM[:,3,3]=1
    for i,b in enumerate(rg.b): RM[i]=np.array(arm.data.bones[b['n']].matrix_local); PM[:,i,:3,:3]=rg.D[:,i]@RM[i,:3,:3]; PM[:,i,:3,3]=rg.pos[:,i]/rg.scale
    act=bpy.data.actions.new(name); fc=action_curves(arm,act); inv=np.linalg.inv
    for i,b in enumerate(rg.b):
        B=(inv(RM[i])@PM[:,i]) if b['p']<0 else inv(inv(RM[b['p']])@RM[i])@inv(PM[:,b['p']])@PM[:,i]
        m=B[:,:3,:3]; q=np.empty((T,4)); K=np.empty((T,4,4)); a,b_,c=m[:,0,0],m[:,1,1],m[:,2,2]; K[:,0,0]=a+b_+c;K[:,1,1]=a-b_-c;K[:,2,2]=b_-a-c;K[:,3,3]=c-a-b_;K[:,0,1]=K[:,1,0]=m[:,2,1]-m[:,1,2];K[:,0,2]=K[:,2,0]=m[:,0,2]-m[:,2,0];K[:,0,3]=K[:,3,0]=m[:,1,0]-m[:,0,1];K[:,1,2]=K[:,2,1]=m[:,1,0]+m[:,0,1];K[:,1,3]=K[:,3,1]=m[:,0,2]+m[:,2,0];K[:,2,3]=K[:,3,2]=m[:,2,1]+m[:,1,2]
        q=np.linalg.eigh(K)[1][:,:,3]; s=np.ones(T); d=(q[1:]*q[:-1]).sum(1); s[1:]=np.cumprod(np.where(d<0,-1,1)); q=q*s[:,None]; q=q*np.sign(q[0,0]+1e-9); pb=arm.pose.bones[b['n']]; pb.rotation_mode='QUATERNION'; dp=f'pose.bones["{b["n"]}"].'
        for k in range(4): keys(fc,dp+'rotation_quaternion',k,frames,q[:,k])
        L=B[:,:3,3]
        if np.abs(L).max()>1e-5:
            for k in range(3): keys(fc,dp+'location',k,frames,L[:,k])
    return act
def assign(ob,rg,WI,WW):
    q=np.round(WW*100).astype(int)
    for i,b in enumerate(rg.b):
        r,k=np.where((WI==i)&(q>0))
        if not len(r): continue
        g=ob.vertex_groups.new(name=b['n']); w=q[r,k]
        for v in np.unique(w): g.add(r[w==v].tolist(),v/100.,'REPLACE')
FUR=dict(n=5e5,r=.0003)
def hero(nm,label,c,scale=1.):
    d=load(nm); WI,WW=weights.get(nm); rg=R.Rig(d['J'],nm); arm=weights.make_arm(rg,'골격_'+label); bpy.context.scene.collection.objects.unlink(arm); c.objects.link(arm); arm.scale=(scale,)*3; arm.data.display_type='STICK'
    if nm=='rabbit':
        V=d['V']; N=np.empty((len(V),3)); from sculpt import vnormals; N=vnormals(V,d['F']); b=np.tile([-1,0,-.12],(len(V),1)); lg=sstep(.06,.03,V[:,2])[:,None]; b=b*(1-lg)+lg*np.array([-.35,0,-1]); up=(d['M']==0); fl=b-N*(b*N).sum(1)[:,None]; fl/=np.maximum(np.linalg.norm(fl,axis=1),1e-6)[:,None]; a0,a1=d['tags']['body']; fur=np.zeros(len(V)); fur[a0:a1]=d['A'][a0:a1]
        for e in 'LR': i0,i1=d['tags']['ear'+e]; fur[i0:i1]=d['A'][i0:i1]; ax=np.array(d['J']['ear'][2])-d['J']['ear'][0]; fl[i0:i1]=R.nz(ax)
        d=dict(d); d['attrs']=dict(fur=fur)
    m=mesh_from(d,name=label)
    if nm=='rabbit': a=m.attributes.new('flow','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',fl.astype('f').ravel())
    ob=bpy.data.objects.new(label,m); c.objects.link(ob); ob.parent=arm; assign(ob,rg,WI,WW); shapes(ob,d,nm,WI,WW,rg); mo=ob.modifiers.new('골격','ARMATURE'); mo.object=arm; cs=ob.modifiers.new('주름_보정','CORRECTIVE_SMOOTH'); cs.factor=.5; cs.iterations=(14 if nm=='rabbit' else 6); cs.use_only_smooth=False; cs.rest_source='ORCO'
    if nm=='rabbit':   # 털은 별도 곡선 객체(메시 안의 곡선은 렌더에서 빠진다)
        h=bpy.data.hair_curves.new(label+'_털'); fo=bpy.data.objects.new(label+'_털',h); c.objects.link(fo); fo.parent=arm; h.materials.append(bpy.data.materials['Fur']); f=fo.modifiers.new('털','NODES'); f.node_group=gn.fur(label+'_털결',FUR['n'],ob,rad=FUR['r'],seed=len(label))
        act=bpy.data.actions.new(label+'_털_켜기'); fc=action_curves(fo,act)   # 멀어져 털이 안 보이는 뒤쪽은 끈다
        for dp in ('hide_render','hide_viewport'): k=fc.new(dp); k.keyframe_points.add(2); k.keyframe_points.foreach_set('co',[1,0,150,1]); k.keyframe_points.foreach_set('interpolation',[0,0]); k.update()
    return arm,ob,rg
def shapes(ob,d,nm,WI,WW,rg):
    """숨쉬기·눈 깜빡임·코 벌름 셰이프 키"""
    from sculpt import vnormals
    V=d['V']; N=vnormals(V,d['F']); a,b=d['tags']['body']; ob.shape_key_add(name='기본'); ix=rg.ix; rb=np.zeros(len(V))
    for n,k in (('spine1',.8),('spine2',1.),('chest',.45)): rb+=k*np.where(WI==ix[n],WW,0).sum(1)
    L=np.ptp(V[:,0]); s=ob.shape_key_add(name='숨'); D=V+N*(rb*np.clip(1-N[:,2]*.7,0,1.3)*(.0042*L**.6))[:,None]; D[b:]=V[b:]; s.data.foreach_set('co',D.astype('f').ravel())
    e0=np.array(d['J']['eye']); D=V.copy(); ei=[i for i in range(len(d['F'])) if 0]; eye=V[np.unique(d['F'][d['M']==1])]
    for sg in (1,-1):
        c=e0*[1,sg,1]; E=eye[np.sign(eye[:,1])==sg]; r=np.linalg.norm(E-c,axis=1).max(); out=np.array([.25,.95*sg,0]); q=V[a:b]-c; dist=np.linalg.norm(q,axis=1); near=(dist<r*1.9)&(q@out>-r*.15); el=np.arctan2(q[:,2],np.maximum(np.linalg.norm(q[:,:2],axis=1),1e-6)); m=near&(el>.12); w=sstep(r*1.9,r*1.15,dist)*sstep(1.35,.55,el); ne=el-(el+.25)*w; az=q[:,:2]/np.maximum(np.linalg.norm(q[:,:2],axis=1),1e-9)[:,None]; rr=np.maximum(dist,r*1.06); nq=np.c_[az*(np.cos(ne)*rr)[:,None],np.sin(ne)*rr]; T=D[a:b]; T[m]=(c+nq)[m]; D[a:b]=T
    s=ob.shape_key_add(name='깜빡'); s.data.foreach_set('co',D.astype('f').ravel())
    if nm=='rabbit': w=sstep(.022,.004,np.linalg.norm(V-[.203,0,.150],axis=1)); D=V+np.c_[.0012*w,V[:,1]*w*.10,.0016*w]; D[b:]=V[b:]; s=ob.shape_key_add(name='코'); s.data.foreach_set('co',D.astype('f').ravel())
def shape_keys(ob,fr,t,seed,rate,blinks):
    k=ob.data.shape_keys; act=bpy.data.actions.new(ob.name+'_표정'); from bpy_extras import anim_utils; slot=act.slots.new(id_type='KEY',name=ob.name); k.animation_data_create(); k.animation_data.action=act; k.animation_data.action_slot=slot; fc=anim_utils.action_ensure_channelbag_for_slot(act,slot).fcurves
    keys(fc,'key_blocks["숨"].value',0,fr,.5+.5*np.sin(2*np.pi*rate*t+seed)); b=np.zeros(len(t)); 
    for x in blinks: b=np.maximum(b,np.clip(1-np.abs(t-x)/.13,0,1)**.7)
    keys(fc,'key_blocks["깜빡"].value',0,fr,b)
    if '코' in k.key_blocks: keys(fc,'key_blocks["코"].value',0,fr,np.clip(np.sin(2*np.pi*5.2*t+seed),0,1)*(.6+.4*np.sin(t*2.1)))

def fur_mat():
    q=mats.N(mats._mat('Fur')); c=q.attr('Col'); h=q.add('ShaderNodeHairInfo'); c=q.mix(q.ss(h.outputs['Intercept'],.25,1.,0,.55),q.hsv(c,sa=.92,v=1.24),(.94,.81,.62)); r=q.ss(h.outputs['Random'],0,1,.72,1.28); c=q.hsv(c,v=r); q.set(Base_Color=c,Roughness=.62,Specular_IOR_Level=.25); t=q.add('ShaderNodeBsdfTranslucent'); q.l(q.hsv(c,sa=1.1,v=1.25),t.inputs[0]); m=q.add('ShaderNodeMixShader'); m.inputs[0].default_value=.35; q.l(q.b.outputs[0],m.inputs[1]); q.l(t.outputs[0],m.inputs[2]); return mats.finish(q,m.outputs[0],haze=False)

# ───────── 식생
def plants(root,draft):
    rng=np.random.default_rng(7); lib=env.coll('부품_식물',root); gm=env.leaf_mat('Grass',.42); fm=env.leaf_mat('Flower',.35,.85,1.15,.02); lf=env.leaf_mat('Leaf',.42,.8,1.2,.02,.5); bk=env.bark_mat(); rk=env.rock_mat(); pk=env.rock_mat('Pebble',1.75); sub={}
    def L(k): sub[k]=env.coll('부품_'+k,lib); return sub[k]
    def put(k,i,VFC,mt,**a): env.mk(f'{k}_{i:02d}',VFC[0],VFC[1],mt,col=VFC[2],c=sub[k],**a)
    L('fine'); [put('fine',i,env.blades(20,.035,.115+.012*i,.0042,.55,rng,4),gm) for i in range(6)]; [put('fine',6+i,env.blades(11,.030,.22,.0040,.42,rng,5,dry=.5,c1='#c0b355'),gm) for i in range(3)]
    L('mid'); [put('mid',i,env.blades(34,.13,.25+.03*i,.010,.6,rng,3),gm) for i in range(6)]; [put('mid',6+i,env.blades(26,.12,.42,.009,.5,rng,3,c0='#6b6a26',c1='#d3b765',dry=.7),gm) for i in range(3)]
    L('far'); [put('far',i,env.blades(46,.34,.34,.026,.6,rng,2,c0='#566224',c1='#aaa445'),gm) for i in range(5)]; [put('far',5+i,env.blades(40,.32,.50,.024,.5,rng,2,c0='#7b7230',c1='#d6bd6e',dry=.7),gm) for i in range(3)]
    L('flower'); [put('flower',i,env.join([(v+[*rng.normal(0,.05,2),0],f,c) for v,f,c in [env.daisy(rng,.16+.05*rng.random()) for _ in range(4)]]),fm) for i in range(4)]; [put('flower',4+i,env.lavender(rng,.27,c),fm) for i,c in enumerate(('#8a5cc6','#a06fd0','#7a55bd'))]; [put('flower',7+i,env.join([(v+[*rng.normal(0,.05,2),0],f,c) for v,f,c in [env.daisy(rng,.15,p,'#5a3a1a',.014,7) for _ in range(4)]]),fm) for i,p in enumerate(('#f2c14a','#e2573d'))]
    L('bush'); 
    for i in range(5):
        k=rng.integers(5,9); cs=np.c_[rng.normal(0,.55,(k,2)),rng.uniform(.35,1.0,k)]; rs=rng.uniform(.42,.75,k); v,f,c=env.leafcloud(rng,cs,rs,2600,.085,'#3b4f1f',('#7d8c36','#93983f','#6e8636','#8a9a4a','#a09a48')[i]); put('bush',i,(v,f,c),lf)
    L('rock'); 
    for i in range(6): v,f=env.rock(rng,30+i); v=v-[*v[:,:2].mean(0),v[:,2].min()+.35]; env.mk(f'rock_{i:02d}',v,f,rk,attrs=dict(rest=v+i*7.),smooth=False,c=sub['rock'])
    L('pebble'); 
    for i in range(3): v,f=env.rock(rng,60+i); v,f=simplify(v,f,220); v=v*[.030,.030,.024]; env.mk(f'pebble_{i:02d}',v,f,pk,attrs=dict(rest=v*20+i*3.),smooth=True,c=sub['pebble'])
    def scat(k,P,n,sc,wind,ix=None): 
        z=W.ground(P[:,0],P[:,1]); r=np.random.default_rng(len(P)); o=gn.points('심기_'+k+str(len(P)),np.c_[P,z],dict(idx=(r.integers(0,n,len(P)) if ix is None else ix).astype('i'),rot=r.uniform(0,6.283,len(P)),sc=sc),root); m=o.modifiers.new('GN','NODES'); m.node_group=gn.scatter(k+str(len(P)),sub[k],wind); return o
    TR=np.array([[-27,-74],[-50,-66],[-33,-61],[-13.5,-65],[-16,-61.5],[-23,-50],[-30,-55],[-36,-47],[-27,-42],[-43,-53],[-18,-45],[-64,-58],[-78,-72],[-84,-44],[-60,-20],[-74,-10],[86,-34],[68,-48],[104,-40],[56,-24],[112,-66],[80,-80],[-110,-50],[-120,-80],[60,-100],[-62,-96],[46,-38],[62,-66],[-70,-30],[-58,-48],[74,-28],[88,-52],[-86,-62],[-98,-20],[96,-14],[38,-22],[-40,-20]],float)
    def ok(P,pd=2.3,sd=3.3,big=False):
        x,y=P.T; k=(W.pathdist(x,y)>pd)&(W.streamdist(x,y)>sd)&~((np.abs(x)<69)&(y>-.8)&(y<24))&~((np.abs(x)<4.4)&(y>W.RAMP[0]-.5)&(y<1)); 
        k&=cKDTree(TR).query(P)[0]>.9; return k&~((x>-34)&(x<16)&(y>-93)&(W.pathdist(x,y)<9.2)) if big else k
    q=.35 if draft else 1.
    # 카메라가 스치는 앞마당: 가는 풀. 토끼 길 쪽은 짧게
    n=int(74000*q); a=rng.uniform(0,2*np.pi,n); rr=8.6*np.sqrt(rng.random(n)); P=np.c_[-1.5+rr*np.cos(a),-93.6+rr*np.sin(a)*.95]; d=W.pathdist(*P.T); edge=1.55+.75*W.n2(P[:,0],P[:,1],.9,40,2)+.35; k=(d>edge)|((d>edge*.55)&(rng.random(n)<.10)); P=P[k&(P[:,1]<-84)]; d=d[k&True][:len(P)] if 0 else W.pathdist(*P.T); lane=sstep(3.4,2.0,d)*(P[:,1]<-91); dens=.72+.5*W.n2(P[:,0],P[:,1],.5,44,3); sc=np.clip(dens,.35,1.35)*(1-.38*lane)*rng.uniform(.75,1.25,len(P)); cam=np.min([np.hypot(P[:,0]-cx,P[:,1]+cy) for cx,cy in ((-1.5,94.42),(-.9,94.42),(-.3,94.42),(.3,94.45),(.9,94.52),(1.5,94.7),(2.1,95.0))],0); keep=cam>.05; ix=np.where(rng.random(len(P))<.10*(1-lane),rng.integers(6,9,len(P)),rng.integers(0,6,len(P))); scat('fine',P[keep],9,(sc*(.62+.38*sstep(.25,.9,cam)))[keep],.16,np.where(cam<.8,ix%6,ix)[keep])
    n=int(62000*q); P=np.c_[rng.uniform(-52,56,n),rng.uniform(-124,-56,n)]; h=np.hypot(P[:,0]+1.5,(P[:,1]+93.6)); P=P[ok(P,1.9)&(h>7.2)]; nn=W.n2(P[:,0],P[:,1],.12,50,3); P=P[rng.random(len(P))<np.clip(.72+.9*nn,.15,1)*(.35+.65*sstep(1.9,4.5,W.pathdist(*P.T)))]; dry=W.n2(P[:,0],P[:,1],.05,52,2)+rng.normal(0,.25,len(P)); scat('mid',P,9,rng.uniform(.6,1.35,len(P)),.15,np.where(dry>.12,rng.integers(6,9,len(P)),rng.integers(0,6,len(P))))
    n=int(80000*q); P=np.c_[rng.uniform(-128,128,n),rng.uniform(-150,48,n)]; P=P[ok(P,2.6)&~((P[:,0]>-50)&(P[:,0]<54)&(P[:,1]<-58)&(P[:,1]>-122))]; dry=W.n2(P[:,0],P[:,1],.04,52,2)+rng.normal(0,.25,len(P)); scat('far',P,8,rng.uniform(.8,1.8,len(P)),.12,np.where(dry>.05,rng.integers(5,8,len(P)),rng.integers(0,5,len(P))))
    # 꽃: 무리지어
    cl=np.r_[np.c_[rng.uniform(-9,10,30),rng.uniform(-101,-93.8,30)],np.c_[rng.uniform(-60,60,520),rng.uniform(-124,-14,520)]]; sp=rng.integers(0,9,len(cl)); P=np.repeat(cl,13,0)+rng.normal(0,1.05,(len(cl)*13,2)); ix=np.repeat(sp,13); k=ok(P,2.35); near=np.min([np.hypot(P[:,0]-q,P[:,1]+94.7) for q in (-1.5,-.7,.1,.9,1.7)],0)>.85; k&=near; k&=~((P[:,0]>-3.6)&(P[:,0]<3.4)&(P[:,1]>-95.3)&(P[:,1]<-92.4)&(rng.random(len(P))<.93)); scat('flower',P[k],9,rng.uniform(.75,1.3,k.sum())*np.where(P[k][:,1]>-88,1.9,1.),.15,ix[k])
    # 바위·자갈·덤불
    s=rng.uniform(0,W.SS[-1],170); i=np.searchsorted(W.SS,s)-1; P=W.SX[i]+rng.normal(0,1,(170,2))*0; th=rng.choice([-1,1],170)*rng.uniform(2.2,5.2,170); dd=np.gradient(W.SX,axis=0)[i]; dd/=np.linalg.norm(dd,axis=1)[:,None]; P=P+np.c_[-dd[:,1],dd[:,0]]*th[:,None]; P2=np.c_[rng.uniform(-60,60,95),rng.uniform(-125,-14,95)]; P2=P2[ok(P2,3.6,big=True)&(np.hypot(P2[:,0]-2,P2[:,1]+95)>5.5)]; P3=np.array([[-6.4,-95.6],[-7.6,-96.2],[8.8,-95.6],[9.9,-96.4],[-13.5,-95.8],[15.,-93.]]); A=np.r_[P,P2,P3]; scat('rock',A,6,np.r_[rng.uniform(.25,1.05,len(P)),rng.uniform(.3,1.5,len(P2)),[.55,.32,.5,.3,.42,.9]],0.)
    n=int(3000*q); P=np.c_[rng.uniform(-9,12,n),rng.uniform(-96,-88,n)]; P=P[W.pathdist(*P.T)<2.6]; scat('pebble',P,3,rng.uniform(.25,1.5,len(P))**1.5,0.)
    P=np.c_[rng.uniform(-105,105,420),rng.uniform(-130,-4,420)]; nn=W.n2(P[:,0],P[:,1],.035,70,2); P=P[ok(P,5.5,4.5,True)&(rng.random(len(P))<np.clip(.35+1.6*nn,0,1))&(np.hypot(P[:,0]-2,P[:,1]+100)>15)]; P=np.r_[P,np.c_[rng.uniform(-66,66,46),rng.uniform(-5,-2.2,46)][lambda:0 or slice(None)]] if 0 else P; b=np.c_[rng.uniform(-66,66,40),rng.uniform(-6.5,-2.5,40)]; b=b[np.abs(b[:,0])>9]; P=np.r_[P,b]; scat('bush',P,5,rng.uniform(.6,1.7,len(P)),.035)
    # 나무: 큰 참나무 한 그루 + 원경
    L('tree')
    for i,(H,tr,lv,sz) in enumerate(((15,.95,30000 if not draft else 9000,.17),(9,.42,11000 if not draft else 4000,.20),(8,.38,9000 if not draft else 4000,.20))):
        (tv,tf),(v,f,c),_,_=env.tree(np.random.default_rng((21,33,45)[i]),H,tr,lv,(1.6,-.4),1.,sz,*(('#3a4d1c','#a3a93f'),('#44542a','#8f9b52'),('#3d4f22','#9aa148'))[i]); n0=len(tv); me=env.mk(f'tree_{i:02d}',np.vstack([tv,v]),np.vstack([tf,f+n0]),None,col=np.vstack([np.ones((n0,3))*.5,c]),c=sub['tree']); me.data.materials.append(bk); me.data.materials.append(lf); me.data.polygons.foreach_set('material_index',np.r_[np.zeros(len(tf)),np.ones(len(f))].astype('i'))
    scat('tree',TR,3,np.r_[1.05,rng.uniform(.8,1.25,len(TR)-1)],.006,np.r_[0,rng.integers(1,3,len(TR)-1)])
    for l in bpy.context.view_layer.layer_collection.children:
        for m in l.children:
            if m.name.startswith('부품'): m.exclude=True

# ───────── 출연 순서. s는 길 위의 자리(카메라 앞마당이 79 부근, 방주 문이 약 209)
def cast(root,draft):
    P=W.Path(); fr=np.arange(1-PAD,NF+PAD+1); t=(fr-1)/FPS; c=env.coll('주연_동물',root); fur_mat(); FUR.update(n=500000 if draft else 900000,r=.00032 if draft else .00025); Z=np.zeros(len(t)); H={}
    sm=lambda a,b:sstep(a,b,t)
    # 토끼 한 쌍: 앞서 뛰다가 코끼리 발소리에 멈춰 올려다보고 다시 뛴다
    h=[(-.42+.5*i,.485,75.2+.62*i,.62) for i in range(6)]; e=h[-1][2]+.62; h+=[(4.55+.5*i,.485,e+.60*i,.60) for i in range(14)]
    a,o,g=hero('rabbit','토끼_1',c); sit=sm(2.62,2.98)*(1-sm(4.05,4.42)); lk=(.95*sm(2.70,3.05)*(1-sm(4.0,4.35))+.05*R.wob(t,1),.22*sm(2.75,3.1)*(1-sm(4.0,4.3))); R.hop(g,t,P,h,lat=-2.05,sit=sit,look=lk,seed=.4); bake_pose(a,g,fr,'토끼_1_뜀'); shape_keys(o,fr,t,.3,2.3,(1.12,3.35)); H['r1']=g
    h=[(-.18+.52*i,.50,76.35+.58*i,.58) for i in range(5)]; e=h[-1][2]+.58; h+=[(4.30+.5*i,.485,e+.62*i,.62) for i in range(14)]
    a,o,g=hero('rabbit','토끼_2',c,.90); sit=.55*sm(2.75,3.1)*(1-sm(3.85,4.2)); lk=(.75*sm(2.55,2.9)*(1-sm(3.8,4.15)),.16*sm(2.6,3.)*(1-sm(3.8,4.1))); R.hop(g,t,P,h,lat=-2.80,scale=.90,sit=sit,look=lk,seed=2.1); bake_pose(a,g,fr,'토끼_2_뜀'); shape_keys(o,fr,t,1.7,2.5,(.7,3.0)); H['r2']=g
    # 코끼리 한 쌍. 코를 들어 반긴다
    def tk(t_,u): r=sstep(4.7,6.2,t_)*(1-sstep(8.2,9.8,t_)); g_=sstep(2.5,3.5,t_)*(1-sstep(4.3,5.2,t_)); return (-r*(.03+.42*u**1.2)+r*.05*np.sin(2.2*t_-3*u)*u-g_*.10*(.3+u), .05*r*np.sin(1.6*t_-2*u)-g_*.07)
    a,o,g=hero('elephant','코끼리_수컷',c); R.walk(g,'elephant',t,P,69.0,lat=.15,ph0=.02,seed=1.,trunk=tk,look=(-.20*sm(1.6,3.0)*(1-sm(4.6,6.2)),-.14*sm(1.6,3.)*(1-sm(3.8,5.))+.16*sm(4.,5.2)*(1-sm(7.8,9.)))); bake_pose(a,g,fr,'코끼리_수컷_걸음'); shape_keys(o,fr,t,0,.30,(1.9,4.6,8.1)); H['e1']=g
    a,o,g=hero('elephant_f','코끼리_암컷',c,.82); R.walk(g,'elephant_f',t,P,63.2,lat=2.0,ph0=.41,scale=.82,seed=4.2,look=(-.10*sm(3,4.5),Z)); bake_pose(a,g,fr,'코끼리_암컷_걸음'); shape_keys(o,fr,t,1.2,.33,(3.2,6.6)); H['e2']=g
    for nm,lb,s0,lat,ph,sc,sd,lo in (('giraffe','기린_1',68.4,5.2,.30,1.,2.2,(-.25*sm(3.,4.6)*(1-sm(6.5,8.)),-.10*sm(3.2,4.8)*(1-sm(6.5,8.)))),('giraffe','기린_2',65.0,6.9,.78,.90,5.1,(-.12*sm(4,5.5),Z)),('zebra','얼룩말_1',57.4,-.75,.1,1.,3.3,None),('zebra','얼룩말_2',56.2,1.05,.55,.95,6.4,None),('sheep','양_1',53.2,-1.0,.2,1.,7.1,None),('sheep','양_2',52.8,.35,.7,.95,8.8,None)):
        a,o,g=hero(nm,lb,c,sc); R.walk(g,nm,t,P,s0,lat=lat,ph0=ph,scale=sc,seed=sd,look=lo); bake_pose(a,g,fr,lb+'_걸음'); shape_keys(o,fr,t,sd,.45,(2.2+sd%2,6.+sd%3)); H[lb]=g
    log('주연',len(H)); np.save(f'{ROOT}/cache/hero_track.npy',{k:dict(pos=g.pos[:,[g.ix['root'],g.ix['head']]],toe=np.stack([g.pt('hoof_f'+e,g.b[g.ix['hoof_f'+e]]['t'])+(g.scale-1)*0 for e in ('.L','.R')],1)) for k,g in H.items()},allow_pickle=True)
    # 행렬(지오메트리 노드)
    lib=env.coll('부품_자세',root); tr=(3500 if draft else 13000); sp=['camel','deer','doe','goat','goatb','sheep','gazelle','donkey','ox']; base=snapshots([(n,tr,KW) for n in sp],lib,tr); log('걸음 자세 메시',len(lib.objects))
    rng=np.random.default_rng(3); rows=[]
    def pairs(a,b,n,s,gap,wd,sc=(1.,.93)):
        for i in range(n):
            for k,(nm,sd) in enumerate(((a,1),(b,-1))): rows.append((nm,s+i*gap+rng.normal(0,.16)+k*.35,sd*wd+rng.normal(0,.10),sc[k]*rng.uniform(.95,1.05)))
        return s+n*gap
    s=pairs('camel','camel',1,81.4,3,1.10); s=pairs('goat','goatb',7,s+1.6,2.5,.70); s=pairs('sheep','sheep',6,s+.9,2.4,.74); s=pairs('gazelle','gazelle',7,s+1.,3.0,.84); s=pairs('donkey','donkey',1,s+1.0,2.9,.90); s=pairs('ox','ox',7,s+1.2,4.0,1.05); s=pairs('deer','doe',5,s+2.2,3.7,.86); log('행렬 앞머리 s=',round(s,1),'/ 길이',round(W.LEN,1))
    s=pairs('deer','doe',2,44.0,3.3,.88)
    # 정결한 짐승은 일곱 쌍씩(창 7:2): 염소 7, 양 6+주연 1, 가젤 7, 소 7, 사슴 5+2. 나머지는 한 쌍씩
    X=np.array([(0,0,0) for _ in rows],float); at=dict(base=np.array([base[r[0]] for r in rows],float),s0=np.array([r[1] for r in rows]),lat=np.array([r[2] for r in rows]),sc=np.array([r[3] for r in rows])); at['stride']=np.array([R.G[r[0]]['L']*r[3] for r in rows]); at['v']=np.full(len(rows),1.18); at['ph']=rng.random(len(rows)); at['half']=np.array([.62 if r[0]!='camel' else .9 for r in rows]); at={k:v.astype(float) for k,v in at.items()}
    cu=bpy.data.curves.new('길_곡선','CURVE'); cu.dimensions='3D'; q=np.arange(0,W.LEN-.3,.5); pz,_=P.at(q); spn=cu.splines.new('POLY'); spn.points.add(len(q)-1); spn.points.foreach_set('co',np.c_[pz,np.ones(len(q))].astype('f').ravel()); co=bpy.data.objects.new('길_곡선',cu); root.objects.link(co)
    o=gn.points('행렬',X,at,root); m=o.modifiers.new('GN','NODES'); m.node_group=gn.march('행렬_걷기',lib,co,KW,1.); from collections import Counter; log('행렬',Counter(r[0] for r in rows))
    # 새: 학 일곱 쌍 + 작은 새 일곱 쌍
    bl=env.coll('부품_새',root); KC=44;KS=16; bb=snapshots([('crane',2600 if draft else 9000,KC),('songbird',1400,KS)],bl,0); rng=np.random.default_rng(12); rows=[]
    for i in range(7):
        for k in (0,1): rows.append((bb['crane'],KC,1.02+.06*rng.random(),-31+3.6*i+1.7*k+rng.normal(0,.4),-94+4.4*i+2.2*k,11.6+1.0*i+rng.normal(0,.5),5.4,5.6,.22,rng.uniform(.92,1.05)*1.15,0.))
    for i in range(7):
        for k in (0,1): rows.append((bb['songbird'],KS,.30+.03*rng.random(),-23.5-1.5*i-.5*k+rng.normal(0,.3),-100.5-1.7*i+k+rng.normal(0,.3),5.0+.28*i+.35*k+rng.normal(0,.25),3.75,4.55,.42,1.5,0.))   # 왼쪽 위에서 들어와 방주 쪽으로 시선을 이끈다
    A=np.array(rows); at=dict(zip(('base','K','T0','vx','vy','vz','sc','bank'),(A[:,0],A[:,1],A[:,2],A[:,6],A[:,7],A[:,8],A[:,9],A[:,10]))); at['ph']=rng.random(len(A)); at['on']=np.where(np.arange(len(A))<2,5.,-1.)   # 맨 뒤 학 한 쌍은 4초 무렵 카메라 바로 위를 지나 날개 끝만 걸린다 → 화면 밖에 있는 5초부터 나타난다
    o=gn.points('새떼',A[:,3:6],at,root); m=o.modifiers.new('GN','NODES'); m.node_group=gn.flock('새떼_날기',bl)
    for l in bpy.context.view_layer.layer_collection.children:
        for m in l.children:
            if m.name.startswith('부품'): m.exclude=True
    return H

# ───────── 흙먼지·꽃가루·나비
def effects(root,H,draft):
    from sculpt import sphere
    lib=env.coll('부품_효과',root); rng=np.random.default_rng(4); fr=np.arange(1-PAD,NF+PAD+1); t=(fr-1)/FPS
    q=mats.N(mats._mat('Dust')); p=q.add('ShaderNodeNewGeometry'); lw=q.add('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.5; ag=q.add('ShaderNodeAttribute'); ag.attribute_type='INSTANCER'; ag.attribute_name='age'; n=q.noise(p.outputs['Position'],7.,3,.6); f=q.math('POWER',q.math('SUBTRACT',1.,lw.outputs['Facing']),2.2); al=q.math('MULTIPLY',q.math('MULTIPLY',f,q.ss(n,.30,.72)),q.math('MULTIPLY',q.math('POWER',q.math('MAXIMUM',q.math('SUBTRACT',1.,ag.outputs['Fac']),0.),1.6),.24)); m1=q.add('ShaderNodeEmission'); m1.inputs[0].default_value=(.80,.58,.36,1); m1.inputs[1].default_value=.95; tr=q.add('ShaderNodeBsdfTransparent'); mx=q.add('ShaderNodeMixShader'); q.l(al,mx.inputs[0]); q.l(tr.outputs[0],mx.inputs[1]); q.l(m1.outputs[0],mx.inputs[2]); dm=mats.finish(q,mx.outputs[0],haze=False)
    v,f_=sphere((0,0,0),1.,20,14)[:2]
    for i in range(3): k=1+.22*np.stack([W.n2(v[:,0]*1.+i*5,v[:,1]+v[:,2],1.,80+i+j,2) for j in range(1)],1); env.mk(f'dust_{i}',v*k*[1,1,.8],f_,dm,smooth=True,c=lib)
    rows=[]; imp=[]
    for nm,pw in (('e1',1.),('e2',.7)):
        g=H[nm]
        for e in ('_f.L','_f.R','_h.L','_h.R'):
            b=g.b[g.ix['hoof'+e]]; o=g.pos[:,g.ix['hoof'+e]]+R.mv(g.D[:,g.ix['hoof'+e]],(b['t']-b['h'])*g.scale); z=o[:,2]-W.walkz(o[:,0],o[:,1]); dn=np.where((z[1:]<.075*g.scale)&(z[:-1]>=.075*g.scale))[0]+1
            for k in dn:
                if t[k]>9: continue
                imp.append((t[k],*o[k])); c0=o[k]-R.mv(g.D[k,0],np.array([.16,0,0]))
                for _ in range(10 if '_f' in e else 6): a=rng.uniform(0,6.283); s=rng.uniform(.25,.75)*pw; rows.append((c0[0]+.20*np.cos(a),c0[1]+.20*np.sin(a),W.walkz(c0[0],c0[1])+.03,t[k]+rng.uniform(0,.05),np.cos(a)*s,np.sin(a)*s,rng.uniform(.06,.30)*pw,rng.uniform(.8,1.7),rng.uniform(.13,.30)*pw))
    A=np.array(rows); r=dict(zip(('t0','vx','vy','vz','life','r'),A[:,3:].T)); r['idx']=rng.integers(0,3,len(A)).astype('i'); o=gn.points('흙먼지',A[:,:3],r,root); o.modifiers.new('GN','NODES').node_group=gn.dust('흙먼지_퍼짐',lib); log('발 디딤 먼지',len(imp),'회 /',len(A)); np.save(f'{ROOT}/cache/impacts.npy',np.array(imp))
    l2=env.coll('부품_꽃가루',root); q=mats.N(mats._mat('Mote')); q.set(Base_Color=(1,.93,.72,1),Roughness=.6); e=q.add('ShaderNodeBsdfTranslucent'); e.inputs[0].default_value=(1,.9,.62,1); m=q.add('ShaderNodeMixShader'); m.inputs[0].default_value=.6; q.l(q.b.outputs[0],m.inputs[1]); q.l(e.outputs[0],m.inputs[2]); mm=mats.finish(q,m.outputs[0],haze=False); v,f_=sphere((0,0,0),1.,8,6)[:2]; env.mk('mote',v,f_,mm,smooth=True,c=l2)
    n=900; P=np.c_[rng.uniform(-14,9,n),rng.uniform(-97,-84,n),.15+rng.gamma(1.6,.55,n)]; o=gn.points('꽃가루',P,dict(idx=np.zeros(n,'i'),sc=rng.uniform(.0014,.0036,n)),root); o.modifiers.new('GN','NODES').node_group=gn.motes('꽃가루_떠다님',l2)
    # 나비 한 쌍
    c=env.coll('나비',root); 
    for k,(col,tip,x0,y0,z0,ph,sc) in enumerate((('#f0b429','#3a2412',-2.15,-93.75,.46,0.,1.),('#7fa6d8','#22304a',-3.05,-93.2,.60,2.1,.9))):
        wm=env.leaf_mat(f'Butterfly{k}',.5,.95,1.05,.0); em=bpy.data.objects.new(f'나비_{k+1}',None); c.objects.link(em); em.empty_display_size=.03; a=np.linspace(0,2*np.pi,40)[:-1]; C0,C1=rgb(col),rgb(tip)
        for sg in (1,-1):
            VV=[];FF=[];CC=[];n0=0
            for (cx,cy,rx,ry,rt) in ((.012,.020,.017,.022,-.5),(-.010,.014,.013,.016,.5)):
                r=1+.12*np.cos(2*a)+.05*np.cos(5*a); x=cx+rx*r*np.cos(a)*np.cos(rt)-ry*r*np.sin(a)*np.sin(rt); y=cy+rx*r*np.cos(a)*np.sin(rt)+ry*r*np.sin(a)*np.cos(rt); y=np.maximum(y,.001); in_=np.c_[cx+(x-cx)*.72,cy+(y-cy)*.72]; v=np.vstack([[[cx,cy]],in_,np.c_[x,y]]); v=np.c_[v[:,0],v[:,1]*sg,.0015*np.sin(v[:,0]*160)]; m_=39; f=[[0,1+i,1+(i+1)%m_] for i in range(m_)]; f+=[[1+i,1+m_+i,1+m_+(i+1)%m_] for i in range(m_)]+[[1+i,1+m_+(i+1)%m_,1+(i+1)%m_] for i in range(m_)]; VV.append(v);FF.append(np.array(f)+n0);n0+=len(v); cc=np.vstack([[C0],np.tile(C0,(m_,1)),np.tile(C1,(m_,1))]); CC.append(cc)
            w=env.mk(f'나비{k+1}_날개{"L" if sg>0 else "R"}',np.vstack(VV),np.vstack(FF),wm,col=np.vstack(CC),smooth=True,c=c); w.parent=em; act=bpy.data.actions.new(f'날개짓{k}{sg}'); fc=action_curves(w,act); fl=.25+1.0*np.sin(2*np.pi*8.3*t+ph)*(.75+.25*np.sin(1.9*t+ph)); keys(fc,'rotation_euler',0,fr,sg*fl)
        v,f_=sphere((0,0,0),1.,10,8)[:2]; bo=env.mk(f'나비{k+1}_몸',v*[.012,.0022,.0024],f_,wm,col=np.tile(rgb('#2a1c12'),(len(v),1)),smooth=True,c=c); bo.parent=em
        X=x0+1.02*np.minimum(t,2.4)+.35*np.maximum(t-2.4,0)+.10*np.sin(2.7*t+ph)+.05*R.wob(t,30+k,.9); Y=y0+.16*np.sin(1.9*t+ph*2)+.10*np.maximum(t-2.6,0)+.05*R.wob(t,33+k,.8); Z=z0+.09*np.sin(3.9*t+ph)+.035*R.wob(t,36+k,1.4)+.36*np.maximum(t-2.5,0)**1.25; act=bpy.data.actions.new(f'나비길{k}'); fc=action_curves(em,act); [keys(fc,'location',j,fr,q) for j,q in enumerate((X,Y,Z))]; yaw=np.arctan2(np.gradient(Y),np.gradient(X)); keys(fc,'rotation_euler',2,fr,np.unwrap(yaw)*.6); keys(fc,'rotation_euler',1,fr,-.35+.15*np.sin(3.9*t+ph)); em.scale=(sc,)*3
    for l in bpy.context.view_layer.layer_collection.children:
        for m in l.children:
            if m.name.startswith('부품'): m.exclude=True

# ───────── 카메라: 한 번에 이어지는 크레인 숏
def camera(root):
    K=[ # t, 위치, 방향각(+X=0°, 방주 쪽 +Y=90°), 올려본 각, 렌즈(mm)
     (0.0,(-1.55,-94.42,.25),144.8,-2.4,44),(1.2,(-.10,-94.45,.25),144.8,-1.6,44),(2.2,(1.18,-94.60,.26),143.5,.8,43),(2.95,(1.66,-94.86,.31),140.5,5.0,41),(3.5,(2.10,-95.5,.68),140.5,7.6,37),(4.2,(2.95,-97.2,1.75),140.5,5.6,33),(5.0,(3.70,-99.7,3.5),136.5,.4,31),(6.0,(4.05,-103.8,6.6),118.5,-5.8,29.5),(7.0,(3.8,-108.0,9.4),102.0,-7.2,28),(8.2,(3.1,-111.8,12.1),94.5,-8.5,27),(10.0,(1.0,-116.8,15.4),91.4,-10.1,26),(12.0,(-1.7,-120.7,17.7),89.7,-11.1,26)]
    from scipy.interpolate import PchipInterpolator; from scipy.ndimage import gaussian_filter1d as gf
    k=np.array([x[0] for x in K]); fr=np.arange(-23,NF+25); t=(fr-1)/FPS; tc=np.clip(t,0,12); g_=lambda v,sg:gf(PchipInterpolator(k,np.array(v,float))(tc),sg,axis=0,mode='nearest'); pos=np.stack([g_([x[1][j] for x in K],7) for j in range(3)],1); ya=np.radians(g_([x[2] for x in K],8)); pi_=np.radians(g_([x[3] for x in K],8)); ln=g_([x[4] for x in K],7)
    a=1-.6*sstep(3,7,t); pos+=np.stack([.012*R.wob(t,3,.35),.010*R.wob(t,5,.3),.010*R.wob(t,8,.4)],1)*a[:,None]; d=np.stack([np.cos(ya)*np.cos(pi_),np.sin(ya)*np.cos(pi_),np.sin(pi_)],1)
    cd=bpy.data.cameras.new('카메라'); cam=bpy.data.objects.new('카메라',cd); root.objects.link(cam); cd.sensor_width=36; cd.clip_start=.02; cd.clip_end=5000; yaw=np.unwrap(np.arctan2(d[:,1],d[:,0]))-np.pi/2; pit=np.arctan2(d[:,2],np.hypot(d[:,0],d[:,1]))+np.pi/2; act=bpy.data.actions.new('크레인숏'); fc=action_curves(cam,act)
    for j in range(3): keys(fc,'location',j,fr,pos[:,j])
    keys(fc,'rotation_euler',0,fr,pit); keys(fc,'rotation_euler',2,fr,yaw); keys(fc,'rotation_euler',1,fr,.004*R.wob(t,11,.25)*a)
    h=np.load(f'{ROOT}/cache/hero_track.npy',allow_pickle=True).item(); f2=np.arange(1-PAD,NF+PAD+1); fw=d/np.linalg.norm(d,axis=1)[:,None]; r1=np.stack([np.interp(fr,f2,.35*h['r1']['pos'][:,1,j]+.65*h['r2']['pos'][:,1,j]) for j in range(3)],1); e1=np.stack([np.interp(fr,f2,h['e1']['pos'][:,1,j]) for j in range(3)],1); dr=((r1-pos)*fw).sum(1); de=((e1-pos)*fw).sum(1); w1=sstep(3.0,4.1,t); w2=sstep(5.6,7.4,t); fd=dr*(1-w1)+de*w1; fd=fd*(1-w2)+60*w2; fs=4.2+2.6*sstep(2.6,4.4,t)+8*sstep(5.4,7.4,t)
    act=bpy.data.actions.new('렌즈'); from bpy_extras import anim_utils; sl=act.slots.new(id_type='CAMERA',name='렌즈'); cd.animation_data_create(); cd.animation_data.action=act; cd.animation_data.action_slot=sl; fc=anim_utils.action_ensure_channelbag_for_slot(act,sl).fcurves; cd.dof.use_dof=True; keys(fc,'lens',0,fr,ln); keys(fc,'dof.focus_distance',0,fr,gf(fd,3)); keys(fc,'dof.aperture_fstop',0,fr,fs); bpy.context.scene.camera=cam; return cam
def lighting(root,draft):
    l=bpy.data.lights.new('해','SUN'); l.energy=8.2; l.angle=math.radians(1.1); l.color=(1,.835,.60); o=bpy.data.objects.new('해',l); from mathutils import Vector; o.rotation_euler=Vector(W.SUN).to_track_quat('Z','Y').to_euler(); root.objects.link(o)
    p=f'{ROOT}/cache/sky.exr'
    if not os.path.exists(p): import sky; sky.bake(p,6144)
    w=bpy.data.worlds.new('하늘'); sc=bpy.context.scene; sc.world=w; w.use_nodes=True; n=w.node_tree.nodes; L=w.node_tree.links.new; b=n['Background']; e=n.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(p); e.image.colorspace_settings.name='Linear Rec.709'; tc=n.new('ShaderNodeTexCoord'); m=n.new('ShaderNodeMapping'); L(tc.outputs['Generated'],m.inputs[0]); L(m.outputs[0],e.inputs[0]); hs=n.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value=1.38; L(e.outputs[0],hs.inputs['Color']); L(hs.outputs[0],b.inputs[0]); lp=n.new('ShaderNodeLightPath'); mx=n.new('ShaderNodeMapRange'); L(lp.outputs['Is Camera Ray'],mx.inputs[0]); mx.inputs[3].default_value=1.02; mx.inputs[4].default_value=.92; L(mx.outputs[0],b.inputs[1]); d=m.inputs['Rotation'].driver_add('default_value',2); d.driver.expression='frame*0.00007+0.35'; w.cycles.sampling_method='MANUAL'; w.cycles.sample_map_resolution=512
def settings(draft):
    sc=bpy.context.scene; sc.frame_start=1; sc.frame_end=NF; sc.render.fps=FPS; sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=16; c.use_adaptive_sampling=False; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_prefilter='ACCURATE'; c.use_animated_seed=True; c.max_bounces=3; c.diffuse_bounces=1; c.glossy_bounces=1; c.transmission_bounces=1; c.use_fast_gi=True; c.fast_gi_method='REPLACE'; c.ao_bounces_render=1; c.ao_bounces=1; sc.world.light_settings.ao_factor=1.0; sc.world.light_settings.distance=6; c.transparent_max_bounces=64; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4; c.sample_clamp_direct=20; c.blur_glossy=1.; c.use_light_tree=False
    sc.render.use_persistent_data=True; sc.render.resolution_x=1920; sc.render.resolution_y=1080; sc.render.use_motion_blur=True; sc.render.motion_blur_shutter=.26; sc.view_settings.view_transform='AgX'; sc.render.image_settings.media_type='IMAGE'; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='16'; sc.render.image_settings.exr_codec='DWAA'; sc.cycles_curves.shape='THICK' if 0 else 'RIBBONS'
ALL=('rabbit elephant elephant_f giraffe zebra sheep camel deer doe goat goatb gazelle donkey ox crane songbird').split()
def build(out,draft=False,only=None):
    for n in ALL: load(n); weights.get(n)   # 가중치 계산은 장면을 비우므로 먼저 끝낸다
    reset(); root=env.coll('노아_동물행렬'); env.terrain(root); env.stream(root); bpy.data.objects['Stream'].hide_render=True; env.ark(env.coll('방주',root)); log('무대'); plants(root,draft); log('식생'); H=cast(root,draft); log('출연'); effects(root,H,draft); camera(root); lighting(root,draft); settings(draft); bpy.ops.wm.save_as_mainfile(filepath=out,compress=True); log('저장',out,round(os.path.getsize(out)/1e6,1),'MB')
if __name__=='__main__': build(os.path.abspath(sys.argv[1] if len(sys.argv)>1 else f'{ROOT}/noah_animals.blend'),'--draft' in sys.argv)
