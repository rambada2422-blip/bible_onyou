"""종별 조각 정의. 각 함수는 build 결과 dict를 돌려준다."""
import numpy as np
from sculpt import *

def rgb(h): 
    h=h.lstrip('#'); c=np.array([int(h[i:i+2],16)/255 for i in (0,2,4)]); return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def sstep(a,b,x): t=np.clip((x-a)/(b-a+1e-12),0,1); return t*t*(3-2*t)
def mix(a,b,t): return a*(1-t[:,None])+b*t[:,None]

@njit(cache=False)
def _h3(i,j,k,s):
    n=(i*374761393+j*668265263+k*1274126177+s*69069)&0xffffffff
    n=((n^(n>>13))*1274126177)&0xffffffff
    return ((n^(n>>16))&0xffff)/65535.
@njit(parallel=True)
def vnoise(P,s=0):
    out=np.empty(len(P))
    for q in prange(len(P)):
        x,y,z=P[q]; i,j,k=int(np.floor(x)),int(np.floor(y)),int(np.floor(z)); fx,fy,fz=x-i,y-j,z-k
        fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz); v=0.
        for a in range(2):
            for b in range(2):
                for c in range(2):
                    v+=_h3(i+a,j+b,k+c,s)*(fx if a else 1-fx)*(fy if b else 1-fy)*(fz if c else 1-fz)
        out[q]=v*2-1
    return out
def fbm(P,oct=4,s=0): return sum(vnoise(P*2**o+o*17.3,s+o)*.5**o for o in range(oct))
@njit(parallel=True)
def worley(P,s=0):
    out=np.empty((len(P),3))
    for q in prange(len(P)):
        x,y,z=P[q]; i,j,k=int(np.floor(x)),int(np.floor(y)),int(np.floor(z)); d1=9.;d2=9.;idd=0.
        for a in range(-1,2):
            for b in range(-1,2):
                for c in range(-1,2):
                    u,v,w=i+a,j+b,k+c; X=u+_h3(u,v,w,s)-x;Y=v+_h3(u,v,w,s+1)-y;Z=w+_h3(u,v,w,s+2)-z; d=np.sqrt(X*X+Y*Y+Z*Z)
                    if d<d1: d2=d1;d1=d;idd=_h3(u,v,w,s+3)
                    elif d<d2: d2=d
        out[q,0]=d1;out[q,1]=d2;out[q,2]=idd
    return out

class Animal:
    """부품을 모아 한 메시로. mat: 0 가죽/털 1 눈 2 뿔·상아·발굽 3 갈기털 4 귀 5 깃"""
    def __init__(s,name): s.name=name; s.V=[];s.F=[];s.C=[];s.M=[];s.A=[];s.n=0; s.J={}; s.eyes=[]; s.extra={}
    def add(s,V,F,col,mat,aux=0.,tag=None):
        V=np.asarray(V,float); col=np.broadcast_to(np.asarray(col,float),(len(V),3)); s.V.append(V); s.F.append(np.asarray(F)+s.n)
        s.C.append(col); s.M.append(np.full(len(F),mat)); s.A.append(np.broadcast_to(np.asarray(aux,float),(len(V),)))
        if tag: s.extra[tag]=(s.n,s.n+len(V))
        s.n+=len(V)
    def done(s):
        return dict(name=s.name,V=np.vstack(s.V),F=np.vstack(s.F),C=np.vstack(s.C),M=np.concatenate(s.M),A=np.concatenate(s.A),J=s.J,tags=s.extra)
    def eye(s,c,r,axis,iris='#3a2414',pupil=.42,horiz=False):
        V,F,P=sphere(c,r,axis=axis); a=np.asarray(axis,float); a/=np.linalg.norm(a); ir=rgb(iris)
        col=np.tile(rgb('#e8dfd0')*.55,(len(V),1)); q=(P<.98); col[q]=ir*(1.0+.5*sstep(.4,.9,P[q]))[:,None]; col[(P>.88)&(P<1.02)]=ir*.25
        d=(V-np.asarray(c))/r; h=np.cross([0,0,1.],a); h/=np.linalg.norm(h); e=(np.hypot(d@h/1.55,d[:,2]) if horiz else np.hypot(d@h,(d-(d@a)[:,None]*a)@np.array([0,0,1.])))
        col[(e<np.sin(pupil))&(P<1.4)]=[.004,.003,.003]
        s.add(V,F,col,1)

def socket(s,name,c,r,axis,open_=(1.0,.60),tilt=0.,bul=1.3,k=.6,grp='head'):
    a=np.asarray(axis,float); a/=np.linalg.norm(a); c=np.asarray(c,float)
    up=np.array([tilt,0,1.])
    s.both(s.ell,name+'_lid',c,(r*bul,r*bul*1.12,r*bul*1.02),k=r*k,grp=grp,d=a,up=up)
    s.both(s.ell,name+'_open',c+a*r*1.05,(r*1.0,r*open_[0],r*open_[1]),k=r*.18,d=a,up=up,cut=True)

def leg_pair(s,name,pts,rad,k=.05,gk=.12,**kw):
    for sg,sf in ((1,'.L'),(-1,'.R')):
        s.group(name+sf,gk)
        P=np.asarray(pts,float)*np.array([1,sg,1]); s.tube(name+sf,P,rad,k=k,grp=name+sf,up=(1,0,0),**kw)

# ───────────────────────── 코끼리
def cKDTree_smooth(X,D,k=24):
    from scipy.spatial import cKDTree; d,i=cKDTree(X).query(X,k=k); w=np.exp(-(d/(d[:,-1:]*.7))**2); return (D[i]*w[...,None]).sum(1)/w.sum(1)[:,None]
def elephant(h=.016,tris=90000,female=False):
    s=Sculpt(); A=Animal('elephant')
    s.group('head',.30)
    s.tube('torso',[(-1.52,0,1.98),(-1.28,0,2.02),(-.85,0,1.98),(-.25,0,1.90),(.35,0,1.95),(.85,0,2.06),(1.22,0,2.22)],
        [(.30,.34,.40),(.56,.62,.60),(.74,.74,.68),(.82,.72,.72),(.80,.76,.68),(.62,.74,.60),(.44,.58,.48)],k=.1,n=2.15,sub=8)
    s.both(s.ell,'shoulder',(.78,.40,1.95),(.36,.28,.62),k=.25,d=(1,0,.0))
    s.both(s.ell,'haunch',(-.98,.38,1.75),(.50,.32,.62),k=.25,d=(1,0,.15))
    s.tube('spine',[(-1.45,0,2.32),(-.9,0,2.70),(-.2,0,2.60),(.5,0,2.72),(1.0,0,2.78)],[.05,.10,.08,.10,.12],k=.28)
    # 머리: 둥근 이마 두 봉우리, 관자 오목
    s.tube('skull',[(1.22,0,2.38),(1.55,0,2.50),(1.86,0,2.44),(2.06,0,2.20)],[(.36,.44,.46),(.43,.50,.52),(.36,.42,.50),(.25,.26,.34)],k=.1,grp='head',sub=8)
    s.both(s.ell,'dome',(1.54,.15,2.80),(.27,.19,.15),k=.20,grp='head',d=(1,0,-.3),up=(.3,0,1))
    s.both(s.ell,'cheek',(1.60,.27,2.12),(.30,.17,.26),k=.18,grp='head')
    s.both(s.ell,'brow',(1.90,.27,2.52),(.15,.09,.07),k=.12,grp='head',d=(1,0,-.5),up=(.5,0,1))
    s.both(s.tube,'tuskroot',[(1.86,.20,2.12),(2.06,.235,1.92),(2.16,.25,1.78)],[.15,.125,.10],k=.10,grp='head')
    s.tube('jaw',[(1.55,0,1.98),(1.85,0,1.78),(2.06,0,1.66)],[(.20,.16,.16),(.13,.12,.11),(.05,.05,.05)],k=.10,grp='head')
    tr=[(2.00,0,2.18),(2.20,0,1.95),(2.31,0,1.62),(2.36,0,1.25),(2.36,0,.90),(2.40,0,.58),(2.50,0,.34),(2.64,0,.24)]
    s.tube('trunk',tr,[(.24,.25,.27),(.205,.20,.22),(.165,.16,.17),(.135,.13,.14),(.115,.11,.115),(.095,.09,.095),(.078,.075,.075),(.062,.055,.055)],k=.12,grp='head',up=(1,0,.2),sub=9)
    s.tube('mouth',[(1.66,.22,1.93),(1.92,.13,1.86),(2.05,0,1.83),(1.92,-.13,1.86),(1.66,-.22,1.93)],[.018]*5,k=.05,cut=True)
    s.ell('nostril',(2.70,0,.235),(.05,.035,.03),k=.02,cut=True)
    ec=(1.965,.330,2.37); er=.054; ax=(.42,.88,.02)
    socket(s,'eye',ec,er,ax,open_=(1.12,.44),tilt=-.22,bul=1.5,k=1.3)
    # 다리: 기둥형, 발바닥이 넓다
    leg_pair(s,'fore',[(.80,.40,2.0),(.70,.45,1.50),(.62,.46,1.16),(.72,.45,.66),(.71,.45,.30),(.74,.45,.05)],
        [(.24,.34,.34),(.25,.30,.30),(.215,.235,.24),(.185,.19,.20),(.175,.175,.19),(.215,.235,.23)],k=.1,gk=.28,cap=(1,.35))
    leg_pair(s,'hind',[(-.98,.36,1.80),(-.86,.43,1.36),(-.74,.44,1.04),(-.92,.43,.58),(-.93,.43,.28),(-.88,.43,.05)],
        [(.26,.42,.42),(.27,.36,.36),(.215,.25,.24),(.165,.175,.18),(.165,.17,.175),(.20,.22,.215)],k=.1,gk=.30,cap=(1,.35))
    s.tube('tail',[(-1.50,0,2.22),(-1.72,0,2.02),(-1.80,0,1.60),(-1.80,0,1.16),(-1.78,0,.92)],[.085,.062,.045,.032,.026],k=.12,sub=8)
    # 발톱
    for nm,(cx,cy),R in (('fore',(.745,.45),.232),('hind',(-.875,.43),.216)):
        for j,a in enumerate(np.radians([-58,-28,0,28,58])):
            s.both(s.ell,f'{nm}nail{j}',(cx+R*.97*np.cos(a),cy+R*.93*np.sin(a),.07),(.028,.043,.052),k=.012,grp=nm+'*',d=(np.cos(a),np.sin(a),.25),up=(0,0,1))
    V,F=s.mesh(h,f=6); V[:,2]=np.maximum(V[:,2],-.0); V,F=simplify(V,F,tris); V=smooth(V,F,3); N=vnormals(V,F)
    D,T=s.info(V); ix={n:i for i,n in enumerate(s.names)}
    trd=D[:,ix['trunk']]; trt=T[:,ix['trunk']]
    # 큰 주름을 형태에 새긴다
    onT=sstep(.05,-.0,trd)*sstep(.05,.2,trt); rg=np.sin(trt*150+fbm(V*6,2)*1.6); V=V+N*(onT*rg*.0055*(1-.45*trt))[:,None]
    leg=np.minimum.reduce([D[:,ix[q]] for q in ('fore.L','fore.R','hind.L','hind.R')]); lw=sstep(.03,0,leg)*sstep(1.5,.9,V[:,2])*sstep(.12,.3,V[:,2])
    V=V+N*(lw*(.006*np.sin(V[:,2]*52+fbm(V*5,2)*3.)))[:,None]
    n1=fbm(V*np.array([3.,3,5]),4,3); V=V+N*(.010*n1*(1-onT))[:,None]
    base=mix(rgb('#8a7565')[None],rgb('#a08a76')[None],sstep(-.5,.6,n1+.4*N[:,2]))
    base=mix(base,rgb('#5e4d42')[None],.33*sstep(.9,.1,V[:,2])); base=mix(base,rgb('#b08c78')[None],.35*sstep(.55,1,trt)*onT)
    dust=sstep(.3,.95,N[:,2])*sstep(1.6,2.4,V[:,2]); base=mix(base,rgb('#b79f80')[None],.45*dust)
    nail=np.minimum.reduce([D[:,i] for n,i in ix.items() if 'nail' in n]); base=mix(base,rgb('#c9b293')[None],sstep(.006,-.002,nail))
    for sg in (1,-1):
        e=np.linalg.norm(V-np.array(ec)*[1,sg,1],axis=1); base=mix(base,rgb('#3d3029')[None],.75*sstep(er*2.0,er*1.05,e))
    mo=-D[:,ix['mouth']]; base=mix(base,rgb('#5a3f38')[None],.7*sstep(-.035,0.,mo))
    A.add(V,F,base,0,onT,tag='body')
    for sg in (1,-1):
        A.eye(np.array(ec)*[1,sg,1],er,np.array(ax)*[1,sg,1],'#4a2c14',.46)
        # 아프리카코끼리 귀: 뒤로 넓게
        Ve,Fe,uv,fr=leaf((1.50,sg*.38,2.46),(.74,sg*1.20,2.12),.62,(.62,sg*.52,.10),[.62,.90,1.08,1.14,1.06,.84,.40],cup=.07,thick=.04,nu=34,nv=34)
        # 귀 윤곽: 아래로 뾰족하게 늘어뜨림
        dn=np.clip(-(Ve[:,2]-2.35)/.7,0,1); Ve[:,2]-=.20*dn**2; Ve[:,0]+=.05*dn; w=vnoise(Ve*3.2,5); Ve[:,1]+=sg*(.05*w*uv[:,0]+.05*np.sin(uv[:,1]*4.2+uv[:,0]*2.)*uv[:,0]**1.5)
        tb=__import__('scipy.spatial',fromlist=['x']).cKDTree(V)
        for _ in range(6):   # 귀가 어깨에 파묻히지 않게 표면 밖으로 밀어낸다
            q=tb.query(Ve)[1]; g_=((Ve-V[q])*N[q]).sum(1); ps=np.maximum(0,.10*sstep(.06,.35,uv[:,0])-g_)*sstep(.03,.16,uv[:,0]); D_=np.zeros_like(Ve); D_[:,1]=sg*ps*1.15; D_[:,2]=ps*.10; ct=cKDTree_smooth(Ve,D_); Ve=Ve+ct
        NN=vnormals(Ve,Fe); ce=mix(rgb('#8d7868')[None],rgb('#b28c7a')[None],.34*fr*sstep(.1,.7,uv[:,0])); ce=ce*(1+.12*vnoise(Ve*9,8))[:,None]
        A.add(Ve,Fe,ce,4,uv[:,0],tag='ear'+('L' if sg>0 else 'R'))
        L=.36 if female else .60; R=.58 if female else .86
        p0=np.array([2.10,sg*.24,1.88]); Vt,Ft,tt=horn([p0,p0+[.16*L,sg*.05,-.24*L],p0+[.44*L,sg*.10,-.46*L],p0+[.80*L,sg*.09,-.50*L],p0+[1.10*L,sg*.02,-.38*L]],np.array([.075,.074,.066,.048,.010])*R)
        A.add(Vt,Ft,mix(rgb('#d9c08f')[None],rgb('#f3e7c8')[None],sstep(0,.45,tt)),2)
    A.J=dict(kind='quad',scale=1.,pelvis=(-1.0,0,2.05),spine1=(-.45,0,2.15),spine2=(.15,0,2.18),chest=(.72,0,2.2),neck=[(1.15,0,2.3),(1.45,0,2.42)],head=(1.45,0,2.42),nose=(2.05,0,2.2),
        fore=[(.85,.36,2.25),(.80,.43,1.72),(.62,.46,1.18),(.72,.45,.62),(.71,.45,.20),(.84,.45,.04)],hind=[None,(-1.0,.36,1.78),(-.74,.44,1.06),(-.92,.43,.56),(-.93,.43,.20),(-.76,.43,.04)],
        tail=[(-1.50,0,2.22),(-1.72,0,2.02),(-1.80,0,1.60),(-1.80,0,1.16),(-1.78,0,.88)],trunk=[tuple(p) for p in catmull(tr,2)[1:]],ear=[(1.44,.44,2.44),(1.12,.80,2.30),(.76,1.18,2.06)],eye=ec)
    return A.done()

# ───────────────────────── 기린
def giraffe(h=.013,tris=80000):
    s=Sculpt(); A=Animal('giraffe'); s.group('neck',.22); s.group('head',.07)
    s.tube('torso',[(-.92,0,2.18),(-.72,0,2.22),(-.38,0,2.24),(.10,0,2.30),(.48,0,2.40),(.74,0,2.52)],
        [(.15,.20,.24),(.27,.34,.36),(.35,.38,.42),(.37,.42,.52),(.32,.46,.60),(.22,.40,.46)],k=.1,sub=8)
    s.both(s.ell,'haunch',(-.68,.17,2.10),(.27,.16,.40),k=.16,d=(1,0,.2)); s.both(s.ell,'shoulder',(.50,.20,2.22),(.21,.13,.44),k=.16,d=(1,0,0))
    s.ell('withers',(.42,0,2.80),(.30,.10,.13),k=.25)
    nk=[(.62,0,2.56),(.88,0,2.92),(1.08,0,3.40),(1.22,0,3.92),(1.31,0,4.32),(1.40,0,4.50)]
    s.tube('neck',nk,[(.20,.34,.34),(.165,.26,.28),(.130,.185,.20),(.110,.145,.155),(.098,.120,.13),(.09,.105,.11)],k=.05,grp='neck',up=(-1,0,.3),sub=9)
    s.tube('skull',[(1.33,0,4.50),(1.45,0,4.54),(1.59,0,4.49),(1.74,0,4.385),(1.86,0,4.285),(1.925,0,4.225)],[(.088,.09,.11),(.118,.10,.14),(.108,.088,.13),(.078,.064,.088),(.074,.060,.070),(.056,.044,.050)],k=.04,grp='head',sub=8)
    s.ell('fore',(1.58,0,4.585),(.08,.05,.04),k=.05,grp='head',d=(1,0,-.5),up=(.5,0,1))
    s.both(s.ell,'jaw',(1.50,.05,4.42),(.10,.035,.07),k=.05,grp='head'); s.tube('lowlip',[(1.64,0,4.33),(1.78,0,4.235),(1.862,0,4.182)],[.044,.042,.036],k=.03,grp='head')
    s.both(s.ell,'nlid',(1.895,.044,4.295),(.036,.020,.022),k=.02,grp='head',d=(1,.2,-.6),up=(.6,0,1)); s.both(s.ell,'nostril',(1.912,.058,4.295),(.022,.012,.008),k=.008,d=(1,.3,-.8),up=(.8,0,1),cut=True)
    s.tube('mouth',[(1.72,.090,4.300),(1.85,.070,4.222),(1.955,0,4.176),(1.85,-.070,4.222),(1.72,-.090,4.300)],[.0045]*5,k=.012,cut=True)
    ec=(1.545,.102,4.520); er=.031; ax=(.40,.91,.05); socket(s,'eye',ec,er,ax,open_=(1.12,.66),tilt=.35,bul=1.42,k=.8)
    leg_pair(s,'fore',[(.52,.17,2.28),(.42,.19,1.92),(.40,.185,1.62),(.45,.175,1.22),(.46,.17,.98),(.45,.17,.62),(.45,.17,.24),(.475,.17,.135),(.50,.17,.05)],
        [(.11,.22,.22),(.12,.16,.16),(.092,.105,.11),(.066,.076,.076),(.070,.082,.074),(.044,.050,.050),(.050,.058,.056),(.044,.048,.048),(.062,.080,.070)],k=.05,gk=.16,cap=(1,.4))
    leg_pair(s,'hind',[(-.70,.16,2.18),(-.62,.185,1.82),(-.58,.18,1.52),(-.74,.17,1.10),(-.76,.17,.92),(-.70,.17,.56),(-.68,.17,.24),(-.65,.17,.135),(-.625,.17,.05)],
        [(.13,.28,.28),(.135,.21,.22),(.092,.115,.12),(.052,.068,.070),(.054,.074,.066),(.043,.050,.050),(.050,.058,.056),(.044,.048,.048),(.060,.078,.068)],k=.05,gk=.17,cap=(1,.4))
    s.tube('tail',[(-.95,0,2.36),(-1.06,0,2.18),(-1.09,0,1.86),(-1.08,0,1.56)],[.05,.032,.022,.016],k=.06,sub=8)
    for nm,cx in (('fore',.52),('hind',-.605)): s.both(s.tube,nm+'cleft',[(cx-.0,.17,.10),(cx+.10,.17,.0)],[.006,.007],k=.008,cut=True)
    V,F=s.mesh(h); V[:,2]=np.maximum(V[:,2],0); V,F=simplify(V,F,tris); V=smooth(V,F,3); N=vnormals(V,F); D,T=s.info(V); ix={n:i for i,n in enumerate(s.names)}
    V=V+N*(.004*fbm(V*5,3))[:,None]
    cream=mix(rgb('#d9b888')[None],rgb('#e6cda2')[None],sstep(-.5,.5,fbm(V*2,3))); leg=np.minimum.reduce([D[:,ix[q]] for q in ('fore.L','fore.R','hind.L','hind.R')])
    # 무늬 세기: 다리 아래, 얼굴, 배에서는 옅어진다 → 재질에서 보로노이 무늬에 곱한다
    pat=np.ones(len(V)); pat*=1-.92*sstep(1.25,.75,V[:,2]); hd=sstep(.10,.0,D[:,ix['skull']])*sstep(1.40,1.52,V[:,0]); pat*=1-.97*hd; pat*=1-.75*sstep(-.55,-.9,N[:,2])*sstep(3,2.6,V[:,2])
    col=mix(cream,rgb('#c79a63')[None],.5*hd); col=mix(col,rgb('#8d6d55')[None],.65*hd*sstep(1.74,1.90,V[:,0])); col=mix(col,rgb('#efe0c2')[None],.6*sstep(1.1,.5,V[:,2]))
    col=mix(col,rgb('#4a3a2c')[None],sstep(.108,.095,V[:,2]))
    for sg in (1,-1):
        e=np.linalg.norm(V-np.array(ec)*[1,sg,1],axis=1); col=mix(col,rgb('#2b1c12')[None],.9*sstep(er*1.7,er*1.1,e))
        ns=np.linalg.norm(V-np.array([1.912,sg*.058,4.295]),axis=1); col=mix(col,rgb('#2b1c16')[None],.85*sstep(.03,.012,ns))
    col=mix(col,rgb('#5b4334')[None],.7*sstep(.01,.0,D[:,ix['mouth']])*hd)
    A.add(V,F,col,0,pat,tag='body')
    for sg in (1,-1):
        A.eye(np.array(ec)*[1,sg,1],er,np.array(ax)*[1,sg,1],'#2c1a0e',.6)
        Ve,Fe,uv,fr=leaf((1.37,sg*.085,4.555),(1.27,sg*.285,4.64),.052,(.85,sg*.35,-.1),[.45,.85,1.05,1.0,.78,.45,.08],cup=.30,thick=.010)
        A.add(Ve,Fe,mix(rgb('#c08f5c')[None],rgb('#ecd9bd')[None],fr*.8),4,uv[:,0],tag='ear'+('L' if sg>0 else 'R'))
        Vo,Fo,tt=horn([(1.455,sg*.045,4.60),(1.432,sg*.056,4.70),(1.420,sg*.060,4.765),(1.415,sg*.060,4.79)],[.027,.019,.023,.012])
        A.add(Vo,Fo,mix(rgb('#b98a57')[None],rgb('#2a1a12')[None],sstep(.55,.75,tt)),3)
    # 갈기: 목 뒤로 짧고 빳빳한 털 띠
    M=catmull([(1.38,0,4.585),(1.19,0,4.30),(1.085,0,3.92),(.905,0,3.42),(.655,0,2.98),(.36,0,2.84)],10); mane_strip(A,M,.075,.014,step=.004,c0='#7a4726',c1='#4c2a17')
    tuft(A,(-1.08,0,1.60),(-1.07,0,1.08),.045,'#241812')
    A.J=dict(kind='quad',pelvis=(-.70,0,2.30),spine1=(-.38,0,2.38),spine2=(0,0,2.42),chest=(.38,0,2.5),neck=[(.60,0,2.60),(.90,0,2.98),(1.08,0,3.42),(1.20,0,3.88),(1.30,0,4.25),(1.38,0,4.48)],head=(1.38,0,4.48),nose=(1.92,0,4.25),
        fore=[(.46,.13,2.62),(.58,.17,2.18),(.40,.185,1.66),(.46,.17,.96),(.45,.17,.24),(.53,.17,.03)],hind=[None,(-.70,.15,2.16),(-.56,.18,1.55),(-.77,.17,.94),(-.68,.17,.24),(-.59,.17,.03)],
        tail=[(-.95,0,2.36),(-1.06,0,2.18),(-1.09,0,1.86),(-1.08,0,1.56),(-1.07,0,1.08)],ear=[(1.37,.085,4.555),(1.32,.185,4.60),(1.27,.285,4.64)],eye=ec)
    return A.done()

def mane_strip(A,M,hgt,wid,c0,c1,lean=0.,tag='mane',seed=1,step=.012,dens=2):
    """짧은 갈기: 작은 삼각 가닥을 촘촘히"""
    rng=np.random.default_rng(seed); seg=np.linalg.norm(np.diff(M,axis=0),axis=1); L=np.r_[0,np.cumsum(seg)]; n=int(L[-1]/step)*dens*4
    u=np.sort(rng.random(n))*L[-1]; P=np.stack([np.interp(u,L,M[:,i]) for i in range(3)],1); e=.01; Q=np.stack([np.interp(np.clip(u+e,0,L[-1]),L,M[:,i])-np.interp(np.clip(u-e,0,L[-1]),L,M[:,i]) for i in range(3)],1); Q/=np.linalg.norm(Q,axis=1)[:,None]
    up=np.cross(Q,[0,1.,0]); up*=np.sign(up[:,2]+1e-9)[:,None]*1.
    if M[0,2]>M[-1,2]+.3: up=np.cross(Q,[0,1.,0]); up*=-np.sign(up[:,0]+1e-9)[:,None]
    y=rng.normal(0,wid,n); env=np.minimum(1,np.minimum(u/.08,(L[-1]-u)/.15)+.25); hh=hgt*env*rng.uniform(.75,1.15,n)
    a=P+np.c_[np.zeros(n),y,np.zeros(n)]-up*.02; tip=P+up*hh[:,None]+np.c_[np.zeros(n),y*1.6+lean*hh,np.zeros(n)]+Q*(rng.normal(-.1,.15,n)*hh)[:,None]
    w=.0045*rng.uniform(.8,1.6,n)*(1+hgt*3); an=rng.random(n)*np.pi; d=(Q*np.cos(an)[:,None]+np.array([0,1.,0])*np.sin(an)[:,None])*w[:,None]; m=(a*.45+tip*.55)
    V=np.stack([a-d,a+d,m-d*.8,m+d*.8,tip],1).reshape(-1,3); b=np.arange(n)[:,None]*5; F=np.concatenate([b+[0,1,3],b+[0,3,2],b+[2,3,4]])
    t=np.tile([0,0,.55,.55,1.],n); jit=np.repeat(rng.uniform(.75,1.2,n),5); A.add(V,F,mix(rgb(c0)[None],rgb(c1)[None],t)*jit[:,None],3,t,tag=tag)

def tuft(A,a,b,r,c,n=260,seed=3,tag='tuft'):
    rng=np.random.default_rng(seed); a=np.asarray(a,float);b=np.asarray(b,float);ax=b-a
    P=a+ax*(rng.random(n)*.35)[:,None]+rng.normal(0,r*.18,(n,3)); T=a+ax*rng.uniform(.75,1.05,n)[:,None]+rng.normal(0,r*.55,(n,3)); m=(P+T)/2+rng.normal(0,r*.5,(n,3))
    w=rng.normal(0,1,(n,3)); w=np.cross(w,ax); w/=np.linalg.norm(w,axis=1)[:,None]; w*=r*.10
    V=np.stack([P-w,P+w,m-w,m+w,T],1).reshape(-1,3); bb=np.arange(n)[:,None]*5; F=np.concatenate([bb+[0,1,3],bb+[0,3,2],bb+[2,3,4]]); A.add(V,F,rgb(c)*np.repeat(rng.uniform(.7,1.5,n),5)[:,None],3,1.,tag=tag)

# ───────────────────────── 토끼
def rabbit(h=.0016,tris=70000):
    s=Sculpt(); A=Animal('rabbit'); s.group('head',.03)
    s.tube('torso',[(-.150,0,.098),(-.115,0,.112),(-.060,0,.128),(.000,0,.126),(.050,0,.118),(.090,0,.124)],
        [(.032,.034,.038),(.054,.056,.058),(.064,.062,.070),(.056,.050,.064),(.044,.040,.056),(.034,.034,.044)],k=.03,sub=8)
    s.both(s.ell,'haunch',(-.082,.038,.088),(.058,.026,.052),k=.028,d=(1,0,.5),up=(-.5,0,1)); s.both(s.ell,'shoulder',(.060,.026,.098),(.026,.018,.040),k=.022,d=(1,0,.2))
    s.ell('chest',(.092,0,.100),(.030,.034,.038),k=.03)
    s.tube('skull',[(.100,0,.150),(.128,0,.168),(.155,0,.168),(.180,0,.156),(.194,0,.149)],[(.031,.032,.032),(.038,.036,.038),(.036,.032,.036),(.027,.0225,.027),(.0165,.014,.018)],k=.015,grp='head',sub=8)
    s.both(s.ell,'cheek',(.150,.019,.146),(.026,.018,.020),k=.016,grp='head'); s.both(s.ell,'whisk',(.1895,.0105,.1405),(.0145,.0125,.0120),k=.008,grp='head'); s.ell('chin',(.180,0,.1285),(.015,.012,.009),k=.010,grp='head')
    s.ell('nose',(.2060,0,.1515),(.0046,.0062,.0044),k=.004,grp='head')
    s.both(s.ell,'nostril',(.2085,.0042,.1502),(.0035,.0022,.0013),k=.001,d=(1,.6,-.3),cut=True)
    s.tube('phil',[(.2105,0,.1470),(.2045,0,.1350)],[.0011,.0011],k=.002,cut=True); s.tube('mouth',[(.182,.021,.1310),(.198,.011,.1315),(.2045,0,.1350),(.198,-.011,.1315),(.182,-.021,.1310)],[.0010]*5,k=.002,cut=True)
    ec=(.1565,.0300,.1700); er=.0104; ax=(.36,.93,.10); socket(s,'eye',ec,er,ax,open_=(1.02,.80),tilt=.15,bul=1.22,k=.55)
    leg_pair(s,'fore',[(.066,.024,.100),(.050,.027,.070),(.062,.026,.040),(.068,.025,.016),(.082,.025,.009),(.094,.025,.0075)],
        [(.015,.020,.020),(.012,.014,.014),(.0095,.0105,.0105),(.0085,.0090,.0090),(.0095,.0085,.0080),(.0078,.0070,.0065)],k=.015,gk=.025)
    leg_pair(s,'hind',[(-.095,.036,.090),(-.040,.050,.070),(-.050,.050,.050),(-.108,.044,.022),(-.090,.044,.012),(-.030,.044,.0105),(.004,.044,.0095)],
        [(.024,.034,.034),(.020,.024,.024),(.016,.018,.018),(.0110,.012,.012),(.0120,.0105,.0105),(.0125,.0100,.0095),(.0095,.0075,.0075)],k=.015,gk=.030)
    s.ell('tail',(-.176,0,.112),(.021,.018,.021),k=.012)
    V,F=s.mesh(h); V[:,2]=np.maximum(V[:,2],0); V,F=simplify(V,F,tris); V=smooth(V,F,3); N=vnormals(V,F); D,T=s.info(V); ix={n:i for i,n in enumerate(s.names)}
    n=fbm(V*40,3); base=mix(rgb('#96744f')[None],rgb('#b8946a')[None],sstep(-.6,.6,n)); belly=sstep(-.15,-.75,N[:,2]); base=mix(base,rgb('#f0e4cf')[None],.85*belly)
    head=sstep(.02,.0,D[:,ix['skull']]); base=mix(base,rgb('#b58a5c')[None],.5*head); base=mix(base,rgb('#efe1ca')[None],.75*sstep(.006,-.002,np.minimum(D[:,ix['whisk.L']],D[:,ix['whisk.R']]))); base=mix(base,rgb('#efe1ca')[None],.8*sstep(.004,-.002,D[:,ix['chin']]))
    base=mix(base,rgb('#b9834e')[None],.7*sstep(.045,.02,np.linalg.norm(V-[.085,0,.165],axis=1)))
    tl=sstep(.004,-.002,D[:,ix['tail']]); base=mix(base,rgb('#fbf5e8')[None],tl*sstep(.35,-.2,N[:,2]-.8*0)); base=mix(base,rgb('#6b5139')[None],tl*sstep(.35,.9,N[:,2]))
    nose=sstep(.0015,-.0005,D[:,ix['nose']]); base=mix(base,rgb('#d28f86')[None],nose)
    for sg in (1,-1):
        e=np.linalg.norm(V-np.array(ec)*[1,sg,1],axis=1); base=mix(base,rgb('#d9bf98')[None],.30*sstep(er*1.9,er*1.4,e)); base=mix(base,rgb('#2a1b12')[None],.95*sstep(er*1.32,er*1.12,e))
    # 털 길이(m): 얼굴 짧게, 몸통 길게
    fur=.017*np.ones(len(V)); fur*=1-.62*head; fur*=1-.6*sstep(.06,.02,V[:,2]); fur=np.where(nose>.3,0,fur); fur=fur+.010*tl+.006*sstep(.05,.02,np.linalg.norm(V-[.1,0,.105],axis=1))
    for sg in (1,-1): fur*=sstep(er*1.15,er*1.9,np.linalg.norm(V-np.array(ec)*[1,sg,1],axis=1))
    fur*=sstep(.0,.02,np.linalg.norm(V-[.2060,0,.1515],axis=1)); A.add(V,F,base,0,fur,tag='body')
    for sg in (1,-1):
        A.eye(np.array(ec)*[1,sg,1],er,np.array(ax)*[1,sg,1],'#3a2010',.72)
        Ve,Fe,uv,fr=leaf((.112,sg*.013,.186),(.070,sg*.036,.303),.0230,(.80,sg*.55,.15),[.42,.70,.95,1.05,1.0,.80,.42,.05],cup=.36,thick=.0030,nu=34,nv=21,curl=.04)
        ce=mix(rgb('#a07c55')[None],rgb('#e6b09a')[None],fr*sstep(1.0,.55,np.abs(uv[:,1]))*sstep(1,.8,uv[:,0])); ce=mix(ce,rgb('#4a3524')[None],.6*sstep(.90,1.,uv[:,0])); A.add(Ve,Fe,ce,4,np.where(fr>.5,.0015+.004*sstep(.6,1,np.abs(uv[:,1])),.0062)*sstep(1.02,.9,uv[:,0]+.02),tag='ear'+('L' if sg>0 else 'R'))
    A.J=dict(kind='quad',pelvis=(-.125,0,.115),spine1=(-.080,0,.135),spine2=(-.020,0,.140),chest=(.045,0,.130),neck=[(.085,0,.135),(.112,0,.155)],head=(.112,0,.155),nose=(.205,0,.150),
        fore=[(.070,.018,.128),(.076,.024,.092),(.050,.027,.068),(.064,.026,.034),(.074,.025,.012),(.098,.025,.006)],hind=[None,(-.105,.034,.100),(-.040,.050,.068),(-.112,.044,.022),(-.050,.044,.011),(.008,.044,.008)],
        tail=[(-.150,0,.112),(-.195,0,.118)],ear=[(.112,.013,.186),(.102,.021,.222),(.092,.028,.256),(.070,.036,.303)],eye=ec)
    return A.done()

# ───────────────────────── 네발짐승 공통 조립기
def quad(name,sp,h,tris=60000):
    s=Sculpt(); A=Animal(name); s.group('neck',sp.get('kn',.12)); s.group('head',sp.get('kh',.05)); s.tube('torso',*sp['torso'],k=.08,sub=8)
    for nm,c,r,k in sp.get('muscle',[]): (s.both if c[1] else (lambda f,*a,**q:f(*a,**q)))(s.ell,nm,c,r,k=k,d=(1,0,.0))
    s.tube('neck',*sp['neck'],k=.05,grp='neck',up=(-1,0,.4),sub=8); s.tube('skull',*sp['skull'],k=.03,grp='head',sub=8)
    for nm,c,r,k in sp.get('face',[]): (s.both if c[1] else (lambda f,*a,**q:f(*a,**q)))(s.ell,nm,c,r,k=k,grp='head',d=sp.get('fd',(1,0,-.8)),up=(.8,0,1))
    if 'lowlip' in sp: s.tube('lowlip',*sp['lowlip'],k=.025,grp='head')
    m=np.array(sp['mouth'][0]); mm=np.vstack([m,m[-2::-1]*[1,-1,1]]); s.tube('mouth',mm,[sp['mouth'][1]]*len(mm),k=sp['mouth'][1]*2.4,cut=True)
    nc,nr=sp['nostril']; s.both(s.ell,'nostril',nc,nr,k=nr[2],d=(1,.35,-.9),up=(.9,0,1),cut=True)
    ec,er,ax=sp['eye']; socket(s,'eye',ec,er,ax,open_=sp.get('eo',(1.12,.66)),tilt=sp.get('et',.4),bul=1.40,k=.8)
    leg_pair(s,'fore',*sp['fore'],k=.04,gk=sp.get('gf',.10),cap=(1,.4)); leg_pair(s,'hind',*sp['hind'],k=.04,gk=sp.get('gh',.11),cap=(1,.4)); s.tube('tail',*sp['tail'],k=.05,sub=7)
    if sp.get('cleft'):
        for nm,(cx,cy,l) in (('fore',sp['cleft'][0]),('hind',sp['cleft'][1])): s.both(s.tube,nm+'cleft',[(cx,cy,l*.9),(cx+l*1.1,cy,-.005)],[l*.07,l*.08],k=l*.08,cut=True)
    if 'more' in sp: sp['more'](s)
    V,F=s.mesh(h); V[:,2]=np.maximum(V[:,2],0); V,F=simplify(V,F,tris); V=smooth(V,F,3); N=vnormals(V,F); D,T=s.info(V); ix={n:i for i,n in enumerate(s.names)}
    q=dict(V=V,F=F,N=N,D=D,T=T,ix=ix,A=A,sp=sp); q['skull']=D[:,ix['skull']]; q['mouth']=-0+D[:,ix['mouth']]; q['legs']=np.minimum.reduce([D[:,ix[k]] for k in ('fore.L','fore.R','hind.L','hind.R')])
    V2,C,aux,attrs=sp['paint'](q)
    for sg in (1,-1):
        e=np.linalg.norm(V-np.array(ec)*[1,sg,1],axis=1); C=mix(C,rgb(sp.get('lidc','#24170f'))[None],.92*sstep(er*1.65,er*1.12,e)); ns=np.linalg.norm(V-np.array(nc)*[1,sg,1],axis=1); C=mix(C,rgb('#2b1a15')[None],.85*sstep(nr[0]*1.5,nr[0]*.6,ns))
    C=mix(C,rgb('#4b3229')[None],.75*sstep(sp['mouth'][1]*1.2,0,q['mouth'])*sstep(.05,.0,q['skull'])); A.add(V2,F,C,0,aux,tag='body')
    for sg in (1,-1): A.eye(np.array(ec)*[1,sg,1],er,np.array(ax)*[1,sg,1],sp.get('iris','#2c1a0e'),sp.get('pupil',.55),horiz=sp.get('horiz',False))
    for sg in (1,-1):
        e=sp['ear']; Ve,Fe,uv,fr=leaf(np.array(e['a'])*[1,sg,1],np.array(e['b'])*[1,sg,1],e['w'],np.array(e['n'])*[1,sg,1],e.get('p',[.5,.9,1.05,1.0,.78,.45,.08]),cup=e.get('cup',.32),thick=e['w']*.2,nu=26,nv=17,curl=e.get('curl',0))
        A.add(Ve,Fe,mix(rgb(e['c'])[None],rgb(e['ci'])[None],fr*sstep(1.,.5,np.abs(uv[:,1]))),4,uv[:,0],tag='ear'+('L' if sg>0 else 'R'))
    if 'parts' in sp: sp['parts'](A,q)
    J=dict(sp['J']); J['kind']='quad'; J['eye']=ec; J.setdefault('ear',[sp['ear']['a'],tuple((np.array(sp['ear']['a'])+sp['ear']['b'])/2),sp['ear']['b']]); A.J=J; d=A.done()
    if attrs: n=len(d['V']); d['attrs']={k:np.r_[v,np.zeros(n-len(v))] for k,v in attrs.items()}
    if len(V2)!=len(V) or not np.allclose(V2,V): pass
    return d

EQF=[(.36,.14,1.10),(.40,.155,.86),(.44,.15,.62),(.47,.145,.50),(.46,.145,.32),(.455,.145,.175),(.485,.145,.095),(.51,.145,.03)]; EQFR=[(.09,.17,.17),(.080,.10,.10),(.052,.060,.060),(.047,.056,.050),(.031,.036,.036),(.038,.044,.042),(.032,.036,.036),(.048,.060,.054)]
EQH=[(-.60,.13,1.08),(-.50,.155,.86),(-.60,.15,.68),(-.77,.145,.54),(-.755,.145,.36),(-.74,.145,.175),(-.71,.145,.095),(-.685,.145,.03)]; EQHR=[(.10,.23,.23),(.095,.14,.15),(.062,.080,.082),(.038,.060,.054),(.032,.040,.040),(.038,.044,.042),(.032,.036,.036),(.046,.058,.052)]
def zebra(donkey=False):
    def paint(q):
        V,N,T,D,ix=q['V'],q['N'],q['T'],q['D'],q['ix']; x,y,z=V.T; px,pz=-.26,.60
        ft=-(x-px)*9.2; th=np.arctan2(-(x-px),np.maximum(z-pz,-9)+.0); fr=th*4.3; f=np.where(x<px,fr,ft)
        wl=sstep(.80,.66,z)*(q['legs']<.03); f=f*(1-wl)+wl*(z*17.); tn=T[:,ix['neck']]; wn=sstep(.42,.72,x)*sstep(1.10,1.30,z); f=f*(1-wn)+wn*(-7.6-tn*8.0)
        hd=sstep(.05,-.0,q['skull'])*sstep(1.02,1.10,x); ts=T[:,ix['skull']]; ang=np.abs(np.arctan2(y,(z-1.62)+(x-1.14)*.9)); f=f*(1-hd)+hd*(-15.5-ts*3.2-ang*2.3*(1-ts*.5))
        blk=1-sstep(-.62,-.93,N[:,2])*sstep(.62,.8,z); C=np.tile(rgb('#efe4d0'),(len(V),1)); C=C*(1+.06*fbm(V*7,3))[:,None]; mz=hd*sstep(1.36,1.46,x-.35*(z-1.35)); C=mix(C,rgb('#2a1f1b')[None],mz); C=mix(C,rgb('#241a14')[None],sstep(.092,.080,z)); blk=blk*(1-mz)
        if donkey:
            C=mix(rgb('#7d6d5f')[None],rgb('#9c8a78')[None],sstep(-.5,.5,fbm(V*5,3))); C=mix(C,rgb('#e4d8c6')[None],.85*np.maximum(sstep(-.4,-.85,N[:,2])*sstep(.6,.75,z),mz*(x<1.49)*sstep(1.38,1.42,x-.35*(z-1.35)))); C=mix(C,rgb('#4b3c33')[None],np.maximum(sstep(.95,.99,N[:,2])*(x<.6)*.7,sstep(.09,.08,z))); return V,C,.01*np.ones(len(V)),None
        q['f']=f; return V,C,f,{'blk':blk}
    def parts(A,q):
        M=catmull([(1.10,0,1.79),(.98,0,1.755),(.86,0,1.62),(.72,0,1.46),(.56,0,1.35)],12); n0=A.n; mane_strip(A,M,.095,.013,'#e9dcc6','#4a3426',step=.0035); V=A.V[-1]; tn=(V[:,0]*.75+V[:,2]*.85); s=np.sin(tn*2*np.pi*7.5); A.C[-1]=mix(A.C[-1],rgb('#17100d')[None],sstep(-.1,.15,s))
        tuft(A,(-1.00,0,.80),(-1.01,0,.42),.035,'#1c1410')
    sp=dict(torso=([(-.88,0,1.10),(-.72,0,1.09),(-.36,0,1.04),(.05,0,1.02),(.38,0,1.05),(.60,0,1.12)],[(.11,.15,.17),(.235,.235,.27),(.285,.235,.30),(.30,.245,.32),(.245,.27,.30),(.15,.24,.24)]),
        muscle=[('haunch',(-.62,.13,1.02),(.24,.13,.27),.12),('shoulder',(.40,.14,1.02),(.16,.095,.26),.12),('withers',(.33,0,1.27),(.22,.07,.07),.15),('croup',(-.62,0,1.27),(.18,.12,.06),.15)],
        neck=([(.52,0,1.12),(.72,0,1.33),(.90,0,1.54),(1.04,0,1.68)],[(.15,.24,.25),(.115,.185,.20),(.090,.140,.155),(.078,.105,.115)]),
        skull=([(1.02,0,1.69),(1.12,0,1.68),(1.25,0,1.57),(1.38,0,1.43),(1.475,0,1.325),(1.51,0,1.285)],[(.070,.070,.09),(.096,.078,.135),(.085,.066,.125),(.060,.052,.080),(.060,.052,.064),(.046,.040,.048)]),
        face=[('jaw',(1.16,.045,1.55),(.085,.030,.075),.05),('zyg',(1.24,.060,1.60),(.075,.020,.016),.04),('nl',(1.475,.034,1.355),(.034,.020,.022),.02)],lowlip=([(1.32,0,1.375),(1.42,0,1.285),(1.462,0,1.255)],[.036,.034,.030]),
        mouth=([(1.335,.072,1.375),(1.425,.056,1.290),(1.505,0,1.238)],.0045),nostril=((1.492,.046,1.355),(.020,.010,.009)),eye=((1.195,.086,1.640),.0225,(.32,.94,.08)),et=.75,
        fore=(EQF,EQFR),hind=(EQH,EQHR),tail=([(-.92,0,1.24),(-.985,0,1.12),(-1.0,0,.90),(-1.0,0,.74)],[.045,.030,.022,.016]),
        ear=dict(a=(1.055,.045,1.755),b=(1.045,.085,1.915),w=.036,n=(.75,.65,.1),c='#d9cbb4',ci='#8d7763',p=[.55,.9,1.05,1.05,.9,.6,.1],cup=.40),paint=paint,parts=parts,
        J=dict(pelvis=(-.70,0,1.14),spine1=(-.40,0,1.16),spine2=(-.02,0,1.16),chest=(.32,0,1.18),neck=[(.50,0,1.16),(.72,0,1.36),(.90,0,1.56),(1.05,0,1.70)],head=(1.05,0,1.70),nose=(1.51,0,1.27),
            fore=[(.40,.11,1.22),(.52,.135,1.00),(.40,.155,.84),(.47,.145,.50),(.455,.145,.175),(.53,.145,.02)],hind=[None,(-.66,.125,1.10),(-.48,.155,.84),(-.78,.145,.54),(-.74,.145,.175),(-.665,.145,.02)],tail=[(-.92,0,1.24),(-.985,0,1.12),(-1.0,0,.90),(-1.0,0,.74),(-1.01,0,.42)]))
    if donkey: sp['ear'].update(b=(1.03,.11,1.99),w=.042); return quad('donkey',sp,.0085,40000)
    return quad('zebra',sp,.0085,64000)

def deer(buck=True,gaz=False):
    def paint(q):
        V,N,T,D,ix=q['V'],q['N'],q['T'],q['D'],q['ix']; x,y,z=V.T; n=fbm(V*6,3); C=mix(rgb('#8d5228')[None],rgb('#a86d3c')[None],sstep(-.5,.5,n)); C=mix(C,rgb('#5f351c')[None],.55*sstep(.7,.98,N[:,2])*sstep(.7,.8,z)*(x<.5)); b=sstep(-.35,-.8,N[:,2])*sstep(.45,.6,z); C=mix(C,rgb('#f0dfc3')[None],.9*b)
        # 흰 점: 등에서 옆구리까지 줄지어
        w=worley(np.c_[x*13.5,np.abs(y)*3.+3,z*13.5],4); sp=sstep(.36,.26,w[:,0])*sstep(.55,.68,z)*sstep(-.80,-.70,x)*sstep(.46,.36,x)*(1-b)*(np.abs(y)>.03); C=mix(C,rgb('#fbeed6')[None],.95*sp)
        rp=sstep(-.70,-.78,x)*sstep(.62,.72,z)*sstep(.17,.13,np.abs(y)); C=mix(C,rgb('#fdf4e4')[None],rp); C=mix(C,rgb('#c08a55')[None],.5*sstep(.45,.2,z)); C=mix(C,rgb('#2a1c14')[None],sstep(.062,.052,z)); th=sstep(.05,.0,D[:,ix['neck']])*sstep(.1,.6,N[:,0]-N[:,2]*.6); C=mix(C,rgb('#e9d3b0')[None],.55*th*sstep(1.18,1.05,z-.3*(x-.6)))
        if gaz: C=mix(rgb('#b98a55')[None],rgb('#cfa26c')[None],sstep(-.5,.5,n)); C=mix(C,rgb('#fbf3e4')[None],np.maximum(b,rp)); sb=sstep(.70,.73,z+.05*n)*sstep(.80,.77,z+.05*n)*sstep(-.5,-.42,x)*sstep(.36,.28,x); C=mix(C,rgb('#4a2f1e')[None],.9*sb); C=mix(C,rgb('#2a1c14')[None],sstep(.062,.052,z))
        hd=sstep(.04,0,q['skull'])*sstep(.80,.86,x); mz=hd*sstep(1.085,1.13,x-.3*(z-1.18)); C=mix(C,rgb('#e8d2b2')[None],.7*hd*sstep(-.2,-.8,N[:,2])); C=mix(C,rgb('#241915')[None],mz*sstep(1.115,1.135,x)); return V,C,.012*np.ones(len(V)),None
    def parts(A,q):
        tuft(A,(-.80,0,.93),(-.86,0,.77),.022,'#efe0c8',n=220)
        if gaz:
            for sg in (1,-1):
                b0=np.array([.880,sg*.030,1.345]); Vh,Fh,t=horn([b0+np.array(p)*[1,sg,1] for p in ((0,0,-.02),(-.05,.025,.09),(-.13,.055,.18),(-.15,.045,.28),(-.10,.03,.345))],[.015,.0145,.012,.008,.002],nv=10,sub=12,rings=.09,ringn=18); A.add(Vh,Fh,rgb('#2e2119'),2)
            return
        if not buck: return
        for sg in (1,-1):
            b=np.array([.868,sg*.038,1.335]); g=lambda *P:[b+np.array(p)*[1,sg,1] for p in P]
            for P,R in ((g((0,0,0),(-.06,.07,.12),(-.12,.17,.27),(-.08,.235,.43),(.02,.225,.56)),[.017,.016,.014,.011,.003]),(g((-.02,.03,.05),(.06,.07,.09),(.13,.085,.17)),[.012,.009,.002]),(g((-.11,.155,.25),(-.02,.19,.31),(.05,.20,.40)),[.011,.008,.002]),(g((-.10,.225,.38),(-.17,.26,.47),(-.18,.25,.56)),[.010,.007,.002])):
                V,F,t=horn(P,R,nv=10); A.add(V,F,mix(rgb('#6d4a2c')[None],rgb('#d8bd92')[None],sstep(.5,1,t)),2,tag='antler')
    k=lambda P:[tuple(p) for p in P]
    sp=dict(torso=([(-.70,0,.90),(-.58,0,.89),(-.28,0,.85),(.06,0,.835),(.32,0,.86),(.48,0,.92)],[(.075,.10,.13),(.155,.155,.19),(.180,.155,.205),(.185,.165,.225),(.150,.185,.215),(.095,.155,.165)]),
        muscle=[('haunch',(-.50,.085,.83),(.18,.09,.20),.10),('shoulder',(.33,.085,.84),(.115,.065,.19),.09)],neck=([(.42,0,.94),(.58,0,1.08),(.72,0,1.22),(.83,0,1.31)],[(.095,.165,.17),(.075,.115,.13),(.058,.083,.095),(.050,.064,.074)]),
        skull=([(.815,0,1.315),(.89,0,1.320),(.975,0,1.270),(1.06,0,1.205),(1.12,0,1.158),(1.142,0,1.140)],[(.046,.046,.055),(.064,.052,.078),(.054,.044,.068),(.036,.032,.045),(.033,.029,.035),(.024,.021,.025)]),
        face=[('jaw',(.915,.028,1.238),(.050,.018,.040),.03)],lowlip=([(1.02,0,1.172),(1.085,0,1.125),(1.113,0,1.110)],[.022,.020,.017]),mouth=([(1.02,.046,1.182),(1.085,.032,1.132),(1.136,0,1.106)],.0028),nostril=((1.134,.019,1.170),(.011,.006,.005)),eye=((.940,.058,1.300),.0195,(.34,.93,.08)),et=.6,eo=(1.12,.72),pupil=.62,
        fore=([(.32,.085,.90),(.33,.095,.70),(.36,.092,.52),(.38,.088,.41),(.375,.088,.27),(.37,.088,.135),(.392,.088,.075),(.41,.088,.022)],[(.06,.115,.115),(.052,.070,.070),(.033,.040,.040),(.028,.035,.032),(.018,.022,.022),(.022,.028,.026),(.019,.023,.022),(.026,.036,.030)]),
        hind=([(-.50,.08,.88),(-.40,.095,.70),(-.47,.092,.57),(-.60,.088,.455),(-.585,.088,.29),(-.575,.088,.135),(-.553,.088,.075),(-.535,.088,.022)],[(.07,.165,.165),(.064,.10,.105),(.040,.055,.058),(.024,.040,.036),(.019,.025,.025),(.022,.028,.026),(.019,.023,.022),(.026,.035,.029)]),
        cleft=((.41,.088,.055),(-.535,.088,.055)),tail=([(-.73,0,.98),(-.80,0,.93),(-.83,0,.84)],[.030,.026,.014]),ear=dict(a=(.845,.045,1.352),b=(.795,.175,1.425),w=.036,n=(.85,.30,.0),c='#a5672f',ci='#ecd5bb',cup=.33),paint=paint,parts=parts,
        J=dict(pelvis=(-.55,0,.95),spine1=(-.32,0,.96),spine2=(-.02,0,.96),chest=(.24,0,.98),neck=[(.40,0,.98),(.57,0,1.10),(.71,0,1.235),(.84,0,1.325)],head=(.84,0,1.325),nose=(1.14,0,1.14),fore=[(.32,.07,1.0),(.42,.085,.82),(.33,.095,.69),(.38,.088,.41),(.37,.088,.135),(.43,.088,.015)],hind=[None,(-.53,.08,.90),(-.385,.095,.69),(-.605,.088,.455),(-.575,.088,.135),(-.515,.088,.015)],tail=[(-.73,0,.98),(-.80,0,.93),(-.89,0,.76)]))
    return quad('gazelle' if gaz else ('deer' if buck else 'doe'),sp,.0065,60000)

def _ovine(name,goat,C0,C1,face,wool,horns,beard):
    def paint(q):
        V,N,T,D,ix=q['V'],q['N'],q['T'],q['D'],q['ix']; x,y,z=V.T; hd=sstep(.035,.0,q['skull'])*sstep(.50,.56,x-.25*(z-.80)); lg=sstep(.34,.26,z)
        ey=sstep(.030,.055,np.minimum(np.linalg.norm(V-[.642,.0585,.848],axis=1),np.linalg.norm(V-[.642,-.0585,.848],axis=1))); hd=1-(1-hd)*ey; w=(1-hd)*(1-lg*.92)*(1-goat); w=np.maximum(w,.0); wl=worley(V*np.array([15,15,15.])+.6*fbm(V*9,2)[:,None],7); lump=(1-sstep(.15,.95,wl[:,0])); w2=worley(V*33.,9); V2=V+N*(w*(.016+.034*lump+.010*(1-w2[:,0])))[:,None]
        if goat: g=(1-hd)*(1-lg); st=fbm(np.c_[x*22,y*22,z*4.5],3,5); V2=V+N*(g*(.012+.010*st))[:,None]; V2[:,2]-=g*np.clip(-N[:,2]+.3,0,1)*.02
        n=fbm(V*8,3); C=mix(rgb(C0)[None],rgb(C1)[None],sstep(-.6,.6,n)); C=mix(C,rgb('#b08a5a')[None],w*.45*sstep(.45,.95,wl[:,0])) if not goat else C*(1+.16*fbm(np.c_[x*30,y*30,z*6],3,5))[:,None]; C=mix(C,rgb(face)[None],.9*hd+.5*lg*(1-hd)); C=mix(C,rgb('#d9a08c')[None],.65*hd*sstep(.80,.85,x-.2*(z-.72))); C=mix(C,rgb('#6b5340')[None],sstep(.050,.040,z)); return V2,C,(w if not goat else .02*(1-hd)*(1-lg)),None
    def parts(A,q):
        if horns:
            for sg in (1,-1):
                b=np.array([.585,sg*.030,.925]); P=[b+np.array(p)*[1,sg,1] for p in ((0,0,-.02),(-.035,.02,.085),(-.12,.05,.155),(-.22,.09,.155),(-.285,.12,.09))]; V,F,t=horn(P,[.024,.0225,.018,.012,.003],nv=12,sub=12,rings=.06,ringn=20); A.add(V,F,mix(rgb('#8a7355')[None],rgb('#4d3b29')[None],t),2,tag='antler')
        if beard: tuft(A,(.715,0,.690),(.690,0,.560),.024,C1,n=140,tag='beard')
    up=0. if goat else 0.; b=.88 if goat else 1.0
    sp=dict(torso=([(-.46,0,.57),(-.38,0,.575),(-.18,0,.565),(.06,0,.56),(.26,0,.57),(.37,0,.60)],[(.085*b,.10,.115),(.150*b,.145,.165),(.180*b,.150,.185),(.180*b,.150,.185),(.150*b,.150,.170),(.095*b,.125,.13)]),
        muscle=[('haunch',(-.32,.075,.54),(.13,.075,.14),.08),('shoulder',(.24,.08,.54),(.095,.055,.13),.07)],neck=([(.30,0,.62),(.41,0,.71),(.50,0,.80),(.55,0,.845)],[(.10*b,.13,.14),(.082*b,.105,.115),(.066*b,.080,.092),(.058*b,.062,.074)]),
        skull=([(.545,0,.855),(.60,0,.862),(.665,0,.825),(.735,0,.770),(.785,0,.728),(.802,0,.712)],[(.046,.045,.052),(.062,.052,.070),(.055,.046,.062),(.042,.035,.046),(.036,.030,.034),(.026,.022,.026)]),face=[('jaw',(.625,.028,.785),(.045,.018,.036),.03)],lowlip=([(.70,0,.735),(.755,0,.692),(.778,0,.678)],[.024,.021,.018]),
        mouth=([(.695,.046,.748),(.752,.034,.702),(.800,0,.676)],.0026),nostril=((.796,.018,.738),(.011,.006,.004)),eye=((.642,.0585,.848),.0172,(.36,.92,.10)),et=.6,iris='#8a6a2c' if goat else '#6b4a20',pupil=.36,horiz=True,lidc='#4a3426',eo=(1.22,.80),
        fore=([(.24,.085,.60),(.235,.092,.44),(.255,.090,.33),(.265,.088,.262),(.262,.088,.18),(.258,.088,.095),(.276,.088,.055),(.290,.088,.018)],[(.06,.09,.09),(.046,.058,.058),(.031,.036,.036),(.028,.033,.031),(.019,.022,.022),(.023,.027,.026),(.021,.024,.023),(.027,.034,.030)]),
        hind=([(-.33,.08,.58),(-.26,.092,.44),(-.31,.090,.365),(-.395,.088,.292),(-.385,.088,.20),(-.378,.088,.095),(-.360,.088,.055),(-.346,.088,.018)],[(.065,.125,.125),(.055,.080,.085),(.036,.046,.048),(.024,.035,.032),(.020,.024,.024),(.023,.027,.026),(.021,.024,.023),(.027,.033,.029)]),
        cleft=((.29,.088,.045),(-.346,.088,.045)),tail=([(-.49,0,.63),(-.545,0,.66),(-.58,0,.73)],[.026,.024,.014]) if goat else ([(-.50,0,.63),(-.555,0,.56),(-.565,0,.46)],[.034,.036,.022]),ear=dict(a=(.578,.048,.872),b=(.555,.175,.832),w=.030,n=(.85,.15,-.35),c=face,ci='#e3ab98',cup=.30),paint=paint,parts=parts,gf=.08,gh=.09,
        J=dict(pelvis=(-.36,0,.62),spine1=(-.20,0,.63),spine2=(0,0,.63),chest=(.17,0,.64),neck=[(.29,0,.65),(.41,0,.735),(.50,0,.815),(.565,0,.865)],head=(.565,0,.865),nose=(.80,0,.71),fore=[(.23,.07,.66),(.30,.085,.53),(.235,.092,.43),(.265,.088,.262),(.258,.088,.095),(.305,.088,.012)],hind=[None,(-.35,.08,.58),(-.25,.092,.435),(-.40,.088,.292),(-.378,.088,.095),(-.33,.088,.012)],tail=[(-.49,0,.63),(-.545,0,.66),(-.58,0,.73)] if goat else [(-.50,0,.63),(-.555,0,.56),(-.565,0,.44)]))
    return quad(name,sp,.0036,60000)
def sheep(): return _ovine('sheep',0,'#d9c39c','#ecdcb8','#dcbd9a',1,False,False)
def goat(): return _ovine('goat',1,'#d3bf9b','#eadcc0','#dfc9a6',0,True,True)
def goatb(): d=_ovine('goat',1,'#583a26','#71503a','#4a3224',0,True,True); return d

def camel():
    def paint(q):
        V,N=q['V'],q['N']; x,y,z=V.T; n=fbm(V*3.5,4); C=mix(rgb('#b07c46')[None],rgb('#cf9d62')[None],sstep(-.6,.6,n)); sh=np.maximum(sstep(1.80,2.02,z)*(x<.7),0)*.7+sstep(-.1,-.8,N[:,2])*.25; sh=np.maximum(sh,.7*sstep(.05,0,q['D'][:,q['ix']['neck']])*sstep(.2,-.6,N[:,2])*(x>.6)); C=mix(C,rgb('#6e4524')[None],np.clip(sh,0,1)); g=np.clip(sh,0,1); V2=V+N*(g*.03*(.5+fbm(np.c_[x*14,y*14,z*3.5],3)))[:,None]; C=mix(C,rgb('#4b3523')[None],sstep(.05,.035,z)); return V2,C,.02+.02*g,None
    def more(s):
        for nm,x,zz in (('h1',.20,2.02),('h2',-.52,2.0)): s.tube(nm,[(x,0,1.62),(x-.02,0,1.90),(x-.05,0,zz+.10)],[(.16,.26,.26),(.10,.15,.16),(.035,.05,.05)],k=.18,up=(1,0,0))
    f=1.32
    sp=dict(torso=([(-1.0,0,1.42),(-.82,0,1.46),(-.40,0,1.42),(.10,0,1.40),(.50,0,1.40),(.72,0,1.44)],[(.13,.16,.18),(.25,.24,.29),(.33,.26,.33),(.34,.27,.36),(.27,.25,.36),(.17,.21,.26)]),muscle=[('haunch',(-.74,.14,1.32),(.24,.13,.28),.15),('shoulder',(.48,.15,1.34),(.17,.10,.30),.15)],more=more,
        neck=([(.64,0,1.42),(.92,0,1.30),(1.18,0,1.42),(1.34,0,1.74),(1.42,0,1.98)],[(.14,.20,.22),(.115,.155,.17),(.095,.125,.135),(.080,.100,.11),(.075,.085,.095)]),kn=.16,skull=([(1.40,0,2.01),(1.49,0,2.05),(1.62,0,2.02),(1.76,0,1.95),(1.865,0,1.90),(1.90,0,1.875)],[(.07,.07,.08),(.092,.078,.105),(.078,.062,.092),(.058,.050,.070),(.056,.050,.058),(.042,.038,.044)]),fd=(1,0,-.4),
        face=[('jaw',(1.54,.040,1.94),(.07,.026,.05),.04),('nl',(1.865,.030,1.925),(.03,.018,.018),.02)],lowlip=([(1.70,0,1.875),(1.80,0,1.832),(1.845,0,1.815)],[.034,.033,.028]),mouth=([(1.70,.070,1.895),(1.81,.056,1.855),(1.895,0,1.825)],.004),nostril=((1.885,.036,1.925),(.017,.007,.005)),eye=((1.565,.080,2.055),.022,(.34,.92,.10)),et=.3,eo=(1.15,.55),
        fore=([(.48,.14,1.42),(.46,.16,1.12),(.50,.16,.86),(.53,.155,.70),(.525,.155,.45),(.52,.155,.20),(.545,.155,.10),(.575,.155,.035)],[(.10,.19,.19),(.082,.11,.11),(.060,.068,.068),(.062,.074,.066),(.040,.044,.044),(.045,.052,.050),(.046,.052,.050),(.078,.100,.085)]),
        hind=([(-.74,.13,1.36),(-.62,.155,1.10),(-.68,.155,.90),(-.83,.15,.74),(-.815,.15,.50),(-.805,.15,.20),(-.775,.15,.10),(-.745,.15,.035)],[(.10,.21,.21),(.088,.13,.135),(.060,.078,.080),(.044,.062,.058),(.038,.044,.044),(.045,.052,.050),(.046,.052,.050),(.074,.095,.080)]),
        cleft=((.60,.155,.07),(-.72,.15,.07)),tail=([(-1.06,0,1.50),(-1.13,0,1.36),(-1.14,0,1.12)],[.035,.026,.018]),ear=dict(a=(1.465,.062,2.10),b=(1.42,.125,2.165),w=.024,n=(.8,.5,0),c='#a87a48',ci='#c9a077'),paint=paint,parts=lambda A,q:tuft(A,(-1.14,0,1.14),(-1.15,0,.86),.03,'#4a2e18',n=160),gf=.14,gh=.15,
        J=dict(pelvis=(-.80,0,1.55),spine1=(-.45,0,1.60),spine2=(0,0,1.60),chest=(.38,0,1.55),neck=[(.62,0,1.45),(.92,0,1.33),(1.18,0,1.45),(1.34,0,1.76),(1.44,0,2.02)],head=(1.44,0,2.02),nose=(1.90,0,1.87),fore=[(.46,.11,1.62),(.60,.14,1.32),(.46,.16,1.10),(.53,.155,.70),(.52,.155,.20),(.64,.155,.02)],hind=[None,(-.78,.13,1.38),(-.60,.155,1.08),(-.84,.15,.74),(-.805,.15,.20),(-.69,.15,.02)],tail=[(-1.06,0,1.50),(-1.13,0,1.36),(-1.14,0,1.12),(-1.15,0,.86)]))
    return quad('camel',sp,.0115,56000)

def ox():
    def paint(q):
        V,N=q['V'],q['N']; x,y,z=V.T; n=fbm(V*2.2,3,8); C=mix(rgb('#6f4a31')[None],rgb('#8c6644')[None],sstep(-.5,.5,fbm(V*6,3))); C=mix(C,rgb('#f0e2c8')[None],sstep(.10,.16,n)*.0+sstep(-.45,-.85,N[:,2])*.6*sstep(.5,.6,z)); hd=sstep(.05,0,q['skull'])*sstep(1.05,1.12,x); C=mix(C,rgb('#e2c9a4')[None],hd*sstep(1.42,1.47,x-.3*(z-1.1))); C=mix(C,rgb('#2e2018')[None],sstep(.10,.085,z)); return V,C,.01*np.ones(len(V)),None
    def parts(A,q):
        for sg in (1,-1): b=np.array([1.11,sg*.085,1.475]); V,F,t=horn([b+np.array(p)*[1,sg,1] for p in ((0,-.03,0),(.0,.11,.02),(.05,.20,.10),(.07,.21,.22))],[.036,.032,.022,.004],nv=12); A.add(V,F,mix(rgb('#d8c6a0')[None],rgb('#3d3026')[None],sstep(.55,1,t)),2)
        tuft(A,(-1.055,0,.62),(-1.06,0,.36),.03,'#3a2417',n=160)
    f=lambda P,d:[(x+d,y,z) for x,y,z in P]
    sp=dict(torso=([(-.95,0,1.06),(-.78,0,1.05),(-.36,0,.98),(.08,0,.97),(.44,0,1.0),(.68,0,1.06)],[(.13,.19,.18),(.28,.26,.29),(.35,.27,.36),(.35,.28,.37),(.27,.31,.34),(.17,.24,.27)]),muscle=[('haunch',(-.68,.15,.98),(.25,.14,.28),.12),('shoulder',(.44,.16,.96),(.17,.10,.28),.12),('hump',(.42,0,1.30),(.17,.08,.09),.14)],
        neck=([(.60,0,1.06),(.78,0,1.16),(.96,0,1.28),(1.08,0,1.37)],[(.17,.25,.30),(.14,.20,.26),(.115,.155,.19),(.10,.12,.14)]),skull=([(1.07,0,1.40),(1.16,0,1.40),(1.29,0,1.30),(1.43,0,1.16),(1.53,0,1.06),(1.565,0,1.02)],[(.095,.085,.10),(.125,.09,.135),(.108,.078,.13),(.082,.062,.092),(.088,.066,.080),(.068,.050,.056)]),
        face=[('jaw',(1.22,.055,1.26),(.085,.030,.07),.05)],lowlip=([(1.37,0,1.10),(1.47,0,1.015),(1.51,0,.985)],[.046,.044,.038]),mouth=([(1.38,.092,1.11),(1.48,.078,1.02),(1.565,0,.965)],.005),nostril=((1.553,.048,1.085),(.022,.012,.010)),eye=((1.225,.112,1.345),.0235,(.30,.95,.08)),et=.7,eo=(1.15,.60),
        fore=([(.42,.16,1.02),(.43,.175,.78),(.46,.17,.56),(.48,.165,.445),(.475,.165,.30),(.47,.165,.165),(.50,.165,.09),(.53,.165,.03)],[(.10,.19,.19),(.09,.11,.11),(.060,.070,.070),(.056,.064,.058),(.038,.044,.044),(.046,.054,.052),(.042,.046,.045),(.060,.074,.062)]),
        hind=([(-.66,.15,1.02),(-.55,.175,.80),(-.62,.17,.63),(-.77,.165,.50),(-.755,.165,.33),(-.745,.165,.165),(-.715,.165,.09),(-.69,.165,.03)],[(.12,.24,.24),(.105,.15,.16),(.070,.088,.090),(.046,.068,.062),(.039,.048,.047),(.046,.054,.052),(.042,.046,.045),(.058,.071,.060)]),
        cleft=((.53,.165,.07),(-.69,.165,.07)),tail=([(-1.0,0,1.22),(-1.06,0,1.08),(-1.065,0,.82),(-1.06,0,.60)],[.045,.030,.022,.016]),ear=dict(a=(1.125,.095,1.425),b=(1.085,.285,1.40),w=.05,n=(.85,.1,-.2),c='#8f5630',ci='#d9ab8c',cup=.32),paint=paint,parts=parts,gf=.13,gh=.13,
        J=dict(pelvis=(-.76,0,1.14),spine1=(-.42,0,1.14),spine2=(0,0,1.14),chest=(.36,0,1.15),neck=[(.58,0,1.12),(.78,0,1.20),(.96,0,1.31),(1.10,0,1.40)],head=(1.10,0,1.40),nose=(1.56,0,1.03),fore=[(.42,.13,1.24),(.55,.155,.98),(.42,.175,.76),(.48,.165,.445),(.47,.165,.165),(.55,.165,.02)],hind=[None,(-.72,.14,1.06),(-.53,.175,.77),(-.78,.165,.50),(-.745,.165,.165),(-.67,.165,.02)],tail=[(-1.0,0,1.22),(-1.06,0,1.08),(-1.065,0,.82),(-1.06,0,.60),(-1.06,0,.36)]))
    return quad('ox',sp,.0095,44000)
def donkey(): return zebra(True)
def gazelle(): return deer(True,True)
def doe(): return deer(False)
def elephant_f(): d=elephant(female=True); d['name']='elephant'; return d
# ───────────────────────── 새: 몸(SDF) + 깃털을 한 장씩 얹은 날개
def feather(p0,d,nrm,L,W,nu=6,curve=.10,taper=.5):
    d=d/np.linalg.norm(d); s=np.cross(nrm,d); s/=np.linalg.norm(s); V=[]
    for i in range(nu):
        u=i/(nu-1); w=W*(min(1,u*5+.35))*(1-u**6*.85)*(1-(1-taper)*u*.3); c=p0+d*L*u-nrm*curve*L*u*u
        for v in (-1,0,1): V.append(c+s*w*v*.5+nrm*(.06*W if v==0 else 0))
    F=[]
    for i in range(nu-1):
        for j in range(2): q=[i*3+j,i*3+j+1,(i+1)*3+j+1,(i+1)*3+j]; F+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]
    return np.array(V),np.array(F)
def bird(name,sp,h,tris):
    s=Sculpt(); A=Animal(name); s.group('neck',.05*sp['S']); S=sp['S']
    s.tube('torso',[(-.30*S,0,.01*S),(-.18*S,0,.01*S),(-.02*S,0,0),(.13*S,0,.01*S),(.22*S,0,.03*S)],[(.025*S,.02*S,.02*S),(.07*S,.055*S,.06*S),(.095*S,.075*S,.095*S),(.080*S,.065*S,.085*S),(.045*S,.042*S,.05*S)],k=.05*S,sub=7)
    s.tube('neck',*sp['neck'],k=.03*S,grp='neck',sub=8); s.ell('skull',*sp['skull'],k=.03*S,grp='neck'); s.tube('bill',*sp['bill'],k=.012*S,grp='neck')
    if 'legs' in sp:
        for sg,sf in ((1,'.L'),(-1,'.R')): s.group('leg'+sf,.02*S); s.tube('leg'+sf,np.array(sp['legs'][0])*[1,sg,1],sp['legs'][1],k=.01*S,grp='leg'+sf,sub=6)
    V,F=s.mesh(h,f=5); V,F=simplify(V,F,tris); V=smooth(V,F,2); D,T=s.info(V); ix={n:i for i,n in enumerate(s.names)}; A.add(V,F,sp['paint'](V,D,ix),0,0.,tag='body')
    ec,er=sp['eye']
    for sg in (1,-1): A.eye(np.array(ec)*[1,sg,1],er,(.3,sg*.95,.05),sp.get('iris','#2a1208'),.8)
    rng=np.random.default_rng(5); ws=sp['wing']; c1,c2,c3=[rgb(c) for c in sp['wc'][:3]]
    sh=np.array([.10,.055,.045])*S; el=np.array([.02,.30*ws,.075])*S; wr=np.array([.17,.62*ws,.075])*S; ti=np.array([.02,1.02*ws,.055])*S
    for sg in (1,-1):
        m=np.array([1,sg,1]); up=np.array([0,0,1.]); arm=[p*m for p in (sh,el,wr,ti)]; VV=[];FF=[];CC=[];W=[];n=0
        def put(p,d,L,Wd,c,wt,z=0.,cv=.10):
            nonlocal n
            v,f=feather(p+up*z,d,up,L,Wd,curve=cv); VV.append(v);FF.append(f+n);CC.append(np.tile(c*rng.uniform(.86,1.1),(len(v),1)));W.append(np.tile(wt,(len(v),1)));n+=len(v)
        nP=10;nS=13
        for i in range(nP):
            t=i/(nP-1); p=arm[2]*(1-t)+arm[3]*t; a=np.radians(-168+88*t**.85); d=np.array([np.cos(a)*1.,sg*(-np.sin(a))*1.,0]); put(p,d,S*ws*(.40+.20*np.sin(t*2.3)),.075*S*ws,c2,(0,0,1),z=-.004*S*i/nP,cv=.06)
        for i in range(nS):
            t=(i+.2)/nS; q=t*2; p=(arm[0]*(1-q)+arm[1]*q) if q<1 else (arm[1]*(2-q)+arm[2]*(q-1)); put(p,np.array([-1,sg*.04*(1-t)+sg*.10*t,0]),S*ws*(.36+.03*np.sin(i)),.085*S*ws,c3 if t<.45 else mix(c3[None],c2[None],np.array([.0]))[0],(1-min(1,q),min(1,q),0) if q<1 else (0,1,0),z=.004*S)
        for row,(l,wd,z) in enumerate(((.22,.07,.014),(.14,.055,.022),(.08,.045,.028))):
            for i in range(24):
                t=i/23*2.75; k=min(int(t),2); f=t-k; p=arm[k]*(1-f)+arm[k+1]*f; w3=[0,0,0]; w3[k]=1; put(p+np.array([.012*S,0,0]),np.array([-1,sg*(.05+.22*(k==2)+.5*(k==2)*f),0]),S*ws*l*(1-.25*(k==2)*f),S*ws*wd,c1,w3,z=z*S,cv=.16)
        Va=[];  # 앞날개 뼈대 살
        w0=Sculpt(); w0.tube('a',[arm[0]-[0,sg*.02*S,0],arm[0],arm[1],arm[2],(arm[2]*.4+arm[3]*.6)],[.030*S*ws**.5,(.034*S*ws**.5,.022*S),(.026*S*ws,.017*S),(.020*S*ws,.013*S),(.010*S*ws,.006*S)],sub=6); v,f=w0.mesh(h*1.1,f=4); v,f=simplify(v,f,1500); u=np.abs(v[:,1]); a,b=abs(arm[1][1]),abs(arm[2][1]); k1=sstep(a-.05*S,a+.05*S,u); k2=sstep(b-.05*S,b+.05*S,u); VV.append(v);FF.append(f+n);CC.append(np.tile(c1,(len(v),1)));W.append(np.c_[1-k1,k1*(1-k2),k2]);n+=len(v)
        A.add(np.vstack(VV),np.vstack(FF),np.vstack(CC),4,0.,tag='wing'+('L' if sg>0 else 'R')); A.extra['ww'+('L' if sg>0 else 'R')]=np.vstack(W)
    VV=[];FF=[];n=0
    for i in range(9): a=np.radians((i-4)*7); v,f=feather(np.array([-.24*S,(i-4)*.008*S,.012*S+.003*S*(4-abs(i-4))]),np.array([-np.cos(a),np.sin(a),0]),np.array([0,0,1.]),S*sp.get('tail',.20),.05*S); VV.append(v);FF.append(f+n);n+=len(v)
    A.add(np.vstack(VV),np.vstack(FF),rgb(sp['wc'][3] if len(sp['wc'])>3 else sp['wc'][0]),4,0.,tag='tailf')
    A.J=dict(kind='bird',S=S,body=(-.15*S,0,0),chest=(.12*S,0,.01*S),neckp=sp['neck'][0][0],head=sp['skull'][0],nose=sp['bill'][0][-1],arm=[tuple(p) for p in (sh,el,wr,ti)],legs=sp.get('legs',[None])[0],eye=ec); return A.done()
def crane():
    S=1.0
    def paint(V,D,ix):
        x,y,z=V.T; C=np.tile(rgb('#f4eee2'),(len(V),1)); nk=sstep(.03,.0,D[:,ix['neck']])*sstep(.42,.50,x)*sstep(.82,.76,x)*sstep(.4,-.2,(z-.075)/.05); C=mix(C,rgb('#2c2a2c')[None],.85*nk); hd=sstep(.015,0,D[:,ix['skull']]); C=mix(C,rgb('#c22a1c')[None],hd*sstep(.095,.108,z)); C=mix(C,rgb('#2c2a2c')[None],hd*sstep(.090,.080,z)); C=mix(C,rgb('#8d8468')[None],sstep(.90,.915,x)); lg=np.minimum(D[:,ix['leg.L']],D[:,ix['leg.R']]); return mix(C,rgb('#2b2624')[None],sstep(.01,0,lg)*sstep(-.30,-.38,x))
    return bird('crane',dict(S=S,wing=1.05,wc=('#f6f0e4','#1d1a1b','#f1eadc','#f4ecdf'),tail=.22,neck=([(.18,0,.03),(.34,0,.055),(.52,0,.062),(.70,0,.075),(.83,0,.088)],[(.055,.055),(.034,.036),(.024,.026),(.022,.024),(.026,.027)]),skull=((.868,0,.094),(.050,.027,.028)),bill=([(.895,0,.090),(.97,0,.084),(1.05,0,.078)],[(.015,.016),(.009,.010),(.003,.003)]),eye=((.885,.0225,.099),.0075),legs=([(-.12,.04,-.04),(-.34,.045,-.045),(-.62,.045,-.055),(-.92,.045,-.075),(-1.02,.045,-.09)],[.035,.016,.011,.010,.006]),paint=paint),.0042,16000)
def songbird():
    S=.17
    def paint(V,D,ix):
        x,y,z=V.T; C=mix(rgb('#e39a2e')[None],rgb('#f3c25a')[None],sstep(.0,-.012,z)); C=mix(C,rgb('#c8542a')[None],sstep(.035,.05,x)*sstep(.0,.02,z)); return mix(C,rgb('#4a3a2c')[None],sstep(.0785,.081,x))
    return bird('songbird',dict(S=S,wing=.80,wc=('#6f8fb4','#33405c','#4e6a92','#3e5478'),tail=.42,neck=([(.17*S,0,.03*S),(.28*S,0,.06*S),(.36*S,0,.075*S)],[(.055*S,.06*S),(.058*S,.060*S),(.06*S,.06*S)]),skull=((.38*S,0,.085*S),(.080*S,.062*S,.064*S)),bill=([(.44*S,0,.075*S),(.50*S,0,.068*S),(.56*S,0,.060*S)],[(.022*S,.024*S),(.014*S,.015*S),(.003*S,.003*S)]),eye=((.415*S,.052*S,.100*S),.014*S),paint=paint),.0014,5000)
REG={'elephant':elephant,'giraffe':giraffe,'rabbit':rabbit,'zebra':zebra,'deer':deer,'sheep':sheep,'goat':goat,'goatb':goatb,'camel':camel,'ox':ox,'donkey':donkey,'gazelle':gazelle,'doe':doe,'elephant_f':elephant_f,'crane':crane,'songbird':songbird}
