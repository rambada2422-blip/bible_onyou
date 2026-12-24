"""골격과 걸음걸이. 모든 계산은 (T,3)/(T,3,3) 배열. 회전은 기준 자세로부터의 변화량 D로 다룬다.
피부 변환: x' = pos_b + D_b (x - h0_b)"""
import numpy as np
A=np.asarray
def nz(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def Rx(a): c,s=np.cos(a),np.sin(a); o,z=np.ones_like(c),np.zeros_like(c); return np.stack([np.stack([o,z,z],-1),np.stack([z,c,-s],-1),np.stack([z,s,c],-1)],-2)
def Ry(a): c,s=np.cos(a),np.sin(a); o,z=np.ones_like(c),np.zeros_like(c); return np.stack([np.stack([c,z,s],-1),np.stack([z,o,z],-1),np.stack([-s,z,c],-1)],-2)
def Rz(a): c,s=np.cos(a),np.sin(a); o,z=np.ones_like(c),np.zeros_like(c); return np.stack([np.stack([c,-s,z],-1),np.stack([s,c,z],-1),np.stack([z,z,o],-1)],-2)
def mv(M,v): return np.einsum('...ij,...j->...i',M,v)
def frame(d,side): y=nz(d); x=nz(side-(side*y).sum(-1,keepdims=True)*y); return np.stack([x,y,np.cross(x,y)],-1)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
LOOP=None
def wob(t,s,f=.4):
    if LOOP: x=2*np.pi*np.asarray(t)/LOOP; return (np.sin(x+s*1.7)+.5*np.sin(2*x+s*3.1))/1.6
    return (np.sin(2*np.pi*f*t+s*1.7)+.6*np.sin(2*np.pi*f*1.73*t+s*3.1)+.35*np.sin(2*np.pi*f*2.9*t+s*5.3))/1.95

class Rig:
    def __init__(s,J,name):
        s.J=J; s.name=name; s.b=[]; s.ix={}
        if J['kind']=='quad':
            q=lambda n,h,t,p:s.add(n,h,t,p)
            q('root',(0,0,0),(.3*abs(A(J['chest'])[0])+.05,0,0),None); q('pelvis',J['pelvis'],J['spine1'],'root'); q('spine1',J['spine1'],J['spine2'],'pelvis'); q('spine2',J['spine2'],J['chest'],'spine1'); q('chest',J['chest'],J['neck'][0],'spine2')
            p='chest'; N=[*J['neck']]
            for i in range(len(N)-1): q(f'neck{i+1}',N[i],N[i+1],p); p=f'neck{i+1}'
            s.nn=len(N)-1; q('head',J['head'],J['nose'],p)
            for i in range(len(J['tail'])-1): q(f'tail{i+1}',J['tail'][i],J['tail'][i+1],f'tail{i}' if i else 'pelvis')
            s.nt=len(J['tail'])-1; s.nk=0
            if 'trunk' in J:
                for i in range(len(J['trunk'])-1): q(f'trunk{i+1}',J['trunk'][i],J['trunk'][i+1],f'trunk{i}' if i else 'head')
                s.nk=len(J['trunk'])-1
            for sg,f in ((1,'.L'),(-1,'.R')):
                m=A([1,sg,1]); e=[A(x)*m for x in J['ear']]; q('ear1'+f,e[0],e[1],'head'); q('ear2'+f,e[1],e[2],'ear1'+f)
                F=[A(x)*m for x in J['fore']]; pr='chest'
                for i,n in enumerate(('scapula','humerus','radius','cannon_f','hoof_f')): q(n+f,F[i],F[i+1],pr); pr=n+f
                H=[A(x)*m for x in J['hind'][1:]]; pr='pelvis'
                for i,n in enumerate(('femur','tibia','cannon_h','hoof_h')): q(n+f,H[i],H[i+1],pr); pr=n+f
        else:
            S=J['S']; q=s.add; q('root',(0,0,-.3*S),(.2*S,0,-.3*S),None); q('body',J['body'],J['chest'],'root'); q('chest',J['chest'],J['neckp'],'body'); np0=A(J['neckp']); hd=A(J['head']); q('neck1',np0,(np0+hd)/2,'chest'); q('neck2',(np0+hd)/2,hd,'neck1'); q('head',hd,J['nose'],'neck2'); q('tail1',A(J['body'])-[.1*S,0,0],A(J['body'])-[.35*S,0,0],'body')
            for sg,f in ((1,'.L'),(-1,'.R')):
                a=[A(x)*A([1,sg,1]) for x in J['arm']]; q('wing1'+f,a[0],a[1],'chest'); q('wing2'+f,a[1],a[2],'wing1'+f); q('wing3'+f,a[2],a[3],'wing2'+f)
                if J.get('legs') is not None: l=[A(x)*[1,sg,1] for x in J['legs']]; q('leg1'+f,l[0],l[2],'body'); q('leg2'+f,l[2],l[4],'leg1'+f)
    def add(s,n,h,t,p):
        h,t=A(h,float),A(t,float); d=nz(t-h); side=A([0,1.,0]) if abs(d[1])<.8 else A([1.,0,0]); s.ix[n]=len(s.b); s.b.append(dict(n=n,h=h,t=t,p=s.ix[p] if p is not None else -1,F=frame(d,side),L=np.linalg.norm(t-h)))
    def start(s,T): s.T=T; n=len(s.b); s.pos=np.zeros((T,n,3)); s.D=np.tile(np.eye(3),(T,n,1,1))
    def fk(s,n,R=None):
        i=s.ix[n]; b=s.b[i]; p=b['p']; s.pos[:,i]=s.pos[:,p]+mv(s.D[:,p],b['h']-s.b[p]['h']); s.D[:,i]=s.D[:,p] if R is None else s.D[:,p]@R
    def pt(s,n,x): i=s.ix[n]; return s.pos[:,i]+mv(s.D[:,i],A(x)-s.b[i]['h'])
    def aim(s,n,h,t,side,side0=A([0,1.,0])): i=s.ix[n]; b=s.b[i]; s.pos[:,i]=h; s.D[:,i]=frame(t-h,side)@frame(b['t']-b['h'],side0).T

    def leg(s,f,fore,toe,pitch,sw,yawR,cfg):
        """toe:(T,3) 발끝, pitch: 발굽 숙임, sw: 흔듦 단계(-1이면 디딤)"""
        nm=['humerus','radius','cannon_f','hoof_f'] if fore else ['femur','tibia','cannon_h','hoof_h']; B=[s.b[s.ix[n+f]] for n in nm]; side=yawR[:,:,1]; fw=yawR[:,:,0]
        fet=toe+mv(yawR@Ry(pitch),B[3]['h']-B[3]['t'])
        hip=s.pt('scapula'+f,B[0]['h']) if fore else s.pt('pelvis',B[0]['h'])
        r0=B[0]['h']-B[3]['h']; a0=np.arctan2(r0[0],r0[2]); v=hip-fet; la=np.arctan2((v*fw).sum(-1),v[:,2])-a0
        bump=np.where(sw>=0,np.sin(np.pi*np.clip(sw,0,1)**.62)**1.3,0)
        k=cfg['kf'] if fore else cfg['kh']; Af=cfg['Af'] if fore else cfg['Ah']; ca=la*k+Af*bump+(0 if fore else -.12*ss(.55,.95,sw)*(sw>=0))
        kn=fet+mv(yawR@Ry(ca),B[2]['h']-B[2]['t'])
        L1,L2=B[0]['L'],B[1]['L']; d=kn-hip; D=np.linalg.norm(d,axis=-1); mx=(L1+L2)*.997; over=np.maximum(D-mx,0); s.over=max(getattr(s,'over',0),float(over.max()/mx))
        pull=-nz(d)*over[:,None]; m_=(ss(0,.12,sw)*(1-ss(.90,1.,sw))*(sw>=0))[:,None]; kn=kn+pull; fet=fet+pull*m_; toe=toe+pull*m_; D=np.minimum(D,mx); D=np.maximum(D,abs(L1-L2)*1.05+1e-4); a=nz(d); n=nz(side-(side*a).sum(-1,keepdims=True)*a); f_=np.cross(a,n); x=(L1**2-L2**2+D**2)/(2*D); h=np.sqrt(np.maximum(L1**2-x**2,0)); mid=hip+a*x[:,None]+f_*(h*(-1 if fore else 1))[:,None]
        if not fore and cfg.get('flim'):   # 허벅지가 뒤·앞으로 지나치게 돌지 않게 부드럽게 멈춘다(발이 떠 있을 때만)
            lo,hi=np.radians(cfg['flim']); up=np.broadcast_to(A([0,0,1.]),fw.shape); b0=mv(s.D[:,s.ix['pelvis']],B[0]['t']-B[0]['h']); an=lambda q:np.arctan2(-(q*up).sum(-1),(q*fw).sum(-1)); q=mid-hip; ph=(an(q)-an(b0)+np.pi)%(2*np.pi)-np.pi; w_=.22
            sft=np.where(ph>hi-w_,hi-w_+w_*np.tanh((ph-hi+w_)/w_),np.where(ph<lo+w_,lo+w_+w_*np.tanh((ph-lo-w_)/w_),ph)); da=(sft-ph)*(ss(0,.16,sw)*(1-ss(.86,1.,sw))*(sw>=0)); mid=hip+mv(yawR@Ry(da)@np.swapaxes(yawR,-1,-2),q); k2=mid+nz(kn-mid)*np.linalg.norm(kn-mid,axis=-1,keepdims=True).clip(L2,L2); sh=k2-kn; kn=k2; fet=fet+sh; toe=toe+sh; low=np.maximum(.010-toe[:,2]+hip[:,2]*0,0)*0; toe=toe+low[:,None]*A([0,0,1]); s.fl=(float(np.degrees(ph.min())),float(np.degrees(ph.max())),float(np.degrees((ph+da).min())),float(np.degrees((ph+da).max())))
        for q,(p0,p1) in zip(nm,((hip,mid),(mid,kn),(kn,fet),(fet,toe))): s.aim(q+f,p0,p1,side)

G={ # 종별 걸음: v 속력, L 보폭(m), beta 디딤 비율, off 앞다리 지연, lift 발 높이, bob, sway
 'elephant':dict(v=1.18,L=1.85,beta=.67,off=.22,lift=.19,liftf=.25,bob=.014,sway=.035,drop=.055,Af=.75,Ah=.50,kf=.55,kh=.55,scap=.16,neck=.025,heel=.45),
 'giraffe':dict(v=1.18,L=2.30,beta=.65,off=.10,lift=.16,liftf=.20,bob=.018,sway=.020,drop=.075,Af=.95,Ah=.55,kf=.75,kh=.75,scap=.22,neck=.050,heel=.55),
 'zebra':dict(v=1.18,L=1.55,beta=.63,off=.20,lift=.10,liftf=.13,bob=.013,sway=.014,drop=.040,Af=1.05,Ah=.60,kf=.75,kh=.70,scap=.24,neck=.045,heel=.6),
 'deer':dict(v=1.18,L=1.26,beta=.61,off=.22,lift=.10,liftf=.14,bob=.012,sway=.009,drop=.026,Af=1.20,Ah=.70,kf=.75,kh=.70,scap=.24,neck=.050,heel=.6),
 'sheep':dict(v=1.18,L=.86,beta=.60,off=.24,lift=.055,liftf=.070,bob=.009,sway=.010,drop=.018,Af=1.05,Ah=.65,kf=.75,kh=.70,scap=.24,neck=.035,heel=.6),
 'goat':dict(v=1.18,L=.90,beta=.60,off=.23,lift=.060,liftf=.080,bob=.010,sway=.009,drop=.018,Af=1.15,Ah=.65,kf=.75,kh=.70,scap=.24,neck=.045,heel=.6),
 'ox':dict(v=1.18,L=1.50,beta=.66,off=.22,lift=.09,liftf=.12,bob=.012,sway=.020,drop=.035,Af=.95,Ah=.55,kf=.7,kh=.7,scap=.22,neck=.035,heel=.5),
 'camel':dict(v=1.18,L=2.15,beta=.66,off=.08,lift=.14,liftf=.17,bob=.020,sway=.030,drop=.040,Af=.90,Ah=.55,kf=.75,kh=.70,scap=.22,neck=.055,heel=.5)}
class Line:
    """곧은 길(순환 동작 추출용)"""
    def at(s,q,lat=0.): q=np.asarray(q,float); return np.stack([q,np.zeros_like(q)+lat,np.zeros_like(q)],-1),np.zeros_like(q)
def smin_ang(a): return np.unwrap(a)

EARB=.17   # 귀를 어깨에서 띄우는 기본 각(라디안)
def walk(rig,sp,t,path,s0,lat=0.,ph0=0.,scale=1.,seed=0.,look=None,trunk=None,neckadd=0.,g=None):
    """순환 보행. scale: 개체 크기. 결과는 축척 1 공간에서 계산한 뒤 위치만 scale배."""
    g=dict(G[sp],**(g or {})); J=rig.J; T=len(t); rig.start(T); k=1/scale; L=g['L']; v=g['v']*k; f=v/L; s=s0*k+v*t; ph=ph0+f*t
    P=lambda q,l=0.: (lambda r:(r[0]*k,r[1]))(path.at(np.asarray(q)*scale,l*scale+lat))
    hx,cx=J['hind'][1][0],J['fore'][1][0]; ph_,yh=P(s+hx); pc,yc=P(s+cx); fw=nz(pc-ph_); yaw=np.unwrap(np.arctan2(fw[:,1],fw[:,0])); gp=np.arcsin(fw[:,2]); base=ph_-mv(Rz(yaw),A([hx,0,0]))*A([1,1,0])-A([0,0,1])*(np.sin(gp)*hx)[:,None]
    w=2*np.pi*ph; yR=Rz(yaw); i=rig.ix
    rig.pos[:,0]=base; rig.D[:,0]=yR
    bob=g['bob']*np.cos(2*w+.6); sway=g['sway']*np.sin(w+.3); lat3=yR[:,:,1]
    # 골반·가슴의 상하는 서로 엇갈린다
    pr=rig.pt('root',J['pelvis'])+lat3*sway[:,None]+A([0,0,1])*(bob-g['drop'])[:,None]; pit=gp+.010*np.sin(2*w-.5)*(1 if not sp.startswith('elephant') else .6)
    j=i['pelvis']; rig.pos[:,j]=pr; rig.D[:,j]=yR@Ry(-pit)@Rx(.030*np.sin(w+.2))@Rz(.035*np.sin(w-.4))
    rig.fk('spine1',Rz(-.022*np.sin(w-.4))@Rx(-.02*np.sin(w))); rig.fk('spine2',Rz(-.022*np.sin(w-.4))@Rx(-.02*np.sin(w))@Ry(.006*np.sin(2*w))); rig.fk('chest',Rz(-.02*np.sin(w-.6))@Rx(-.012*np.sin(w)))
    ly,lp=(look if look is not None else (np.zeros(T),np.zeros(T))); ly=ly+.05*wob(t,seed+2,.13); lp=lp+.03*wob(t,seed+4,.17); n=rig.nn; na=g['neck']
    for q in range(n): rig.fk(f'neck{q+1}',Rz(ly*.75/n-.01*np.sin(w-.4))@Ry(na*np.sin(2*w-1.1-.35*q)*(1.6/n)-lp*.55/n+np.asarray(neckadd)/n))
    rig.fk('head',Rz(ly*.25)@Ry(-na*1.1*np.sin(2*w-1.6)-lp*.45-np.asarray(neckadd)*.75)@Rx(.02*wob(t,seed+7,.2)))
    for q in range(rig.nt): rig.fk(f'tail{q+1}',Rz((.10+.10*q/max(rig.nt,1))*np.sin(w*1.0-.75*q+seed)+.10*wob(t-.12*q,seed+9,.35))@Ry(.03*np.sin(2*w-.6*q)))
    for q in range(rig.nk):
        u=q/rig.nk; a=(.012+.040*u)*np.sin(w-1.9*u-.4+seed)+.02*u*wob(t-.25*u,seed+3,.22); y=(.010+.035*u)*np.sin(w-2.2*u+.6); add=trunk(t,u) if trunk else (0.,0.); rig.fk(f'trunk{q+1}',Ry(a+add[0])@Rz(y+add[1]))
    for sg,e in ((1,'.L'),(-1,'.R')):
        if sp.startswith('elephant'): fl=.11*np.sin(2*np.pi*.42*t+seed+.35*sg)+.06*wob(t,seed+sg,.3)+EARB; rig.fk('ear1'+e,Rz(-sg*(fl-.05))); rig.fk('ear2'+e,Rz(-sg*(.22*np.sin(2*np.pi*.42*t+seed+.35*sg-1.1)+.05)))
        else: tw=ss(.55,.9,wob(t,seed*2.3+sg*1.9,.45)); rig.fk('ear1'+e,Rz(-sg*.35*tw)@Ry(-.05*np.sin(2*w-1.8))@Rx(sg*.10*np.sin(2*w-1.4))); rig.fk('ear2'+e,Ry(-.07*np.sin(2*w-2.3))@Rx(sg*.08*np.sin(2*w-1.9)))
        for fore in (0,1):
            o=(0 if sg>0 else .5)+(g['off'] if fore else 0); toe0=A(J['fore' if fore else 'hind'][-1])*[1,sg,1]; be=g['beta']; c=ph-o; kf=np.floor(c); u=c-kf
            # 디딤 발자국: 디딤 중간에 몸 기준 위치와 일치
            def fall(m): sm=s0*k+v*((m+o+be/2-ph0)/f); q=P(sm+toe0[0]+g.get('fx',0.),toe0[1]*g.get('nar',.86)); return q[0],q[1]
            p0,y0=fall(kf); p1,y1=fall(kf+1); st=u<be; sw=np.where(st,-1.,(u-be)/(1-be)); us=np.clip(sw,0,1); e_=us+ -.0*us; mvx=e_*e_*(3-2*e_)*.75+.25*e_; pp=p0+(p1-p0)*mvx[:,None]
            lift=(g['liftf'] if fore else g['lift'])*(np.sin(np.pi*us**.80)**1.15); hs=st*ss(be*.80,be,u); he=g['heel']
            pitch=np.where(st,he*hs*.75,he*.75+(he*.65)*np.sin(np.pi*np.clip(us/.5,0,1))*(us<.5)); pitch=np.where(~st&(us>=.25),(he*.75+he*.65*np.sin(np.pi*np.clip(us/.5,0,1))*(us<.5))*(1-ss(.25,.72,us))-.16*np.sin(np.pi*np.clip((us-.6)/.4,0,1)),pitch)
            toe=pp+A([0,0,1])*(toe0[2]+lift)[:,None]
            if fore: la=((s+cx)-(p0*0).sum(-1)); rel=((toe-rig.pt('chest',J['fore'][1]*A([1,sg,1])))*yR[:,:,0]).sum(-1)/(J['fore'][1][2]); rig.fk('scapula'+e,Ry(-g['scap']*np.clip(rel,-1,1)))
            rig.leg(e,fore,toe,pitch,sw,yR,g)
    rig.pos*=scale; rig.scale=scale; return rig

def hop(rig,t,path,hops,lat=0.,scale=1.,seed=0.,sit=None,look=None):
    """토끼 뜀: hops=[(시작시각, 걸리는 시간, 시작 s, 뛰는 길이)]. 뒷발이 함께 밀고 앞발이 차례로 딛는다."""
    J=rig.J; T=len(t); rig.start(T); k=1/scale; s=np.zeros(T); air=np.zeros(T); pit=np.zeros(T); flex=np.zeros(T); earw=np.zeros(T); s[:]=hops[0][2]; act=np.zeros(T)
    sched={(fo,sg):[] for fo in (0,1) for sg in (1,-1)}
    prog=lambda uu: uu-.055*np.sin(2*np.pi*uu)
    from scipy.interpolate import PchipInterpolator as PI
    kn=[0,.12,.25,.40,.55,.68,.80,.90,1]; Kp=PI(kn,[.000,.012,.036,.046,.041,.033,.022,.008,0]); Kc=PI(kn,[.020,.046,.070,.058,.020,.002,.010,.018,.020]); Kf=PI(kn,[.10,-.18,-.38,-.20,.10,.42,.52,.34,.10]); cdz=np.zeros(T)
    for hi,(t0,d,a,l) in enumerate(hops):
        u=(t-t0)/d; uu=np.clip(u,0,1); s=np.where(u>=0,a+l*prog(uu),s); q=(u>=0)&(u<1); z_=(l/.6)**.7
        f0=hi==0 or t0-(hops[hi-1][0]+hops[hi-1][1])>.08; l0=hi==len(hops)-1 or hops[hi+1][0]-(t0+d)>.08; m_=(ss(0,.18,uu) if f0 else 1.)*(1-ss(.78,1.,uu) if l0 else 1.)
        air+=q*Kp(uu)*z_; cdz+=q*Kc(uu)*z_*m_; flex+=q*Kf(uu)*m_; earw+=q*np.sin(2*np.pi*uu-.9); act=np.maximum(act,q*ss(0,.1,uu)*(1-ss(.9,1.,uu)))
        first=hi==0 or t0-(hops[hi-1][0]+hops[hi-1][1])>.08; last=hi==len(hops)-1 or hops[hi+1][0]-(t0+d)>.08
        for sg in (1,-1):
            j=.018*sg; sched[(0,sg)].append((t0+d*(.065+j*.6),t0+d*(.80+j),a+l)); lf=t0-d*.02+d*j if first else t0-d*.27+d*j
            sched[(1,sg)].append((lf,t0+d*(.55+1.8*j),a+l*prog(.55+1.8*j)+.045))
            if last: sched[(1,sg)].append((t0+d*(.82+1.5*j),t0+d*(1.02+1.5*j),a+l))
    P=lambda q,l=0.: (lambda r:(r[0]*k,r[1]))(path.at(np.asarray(q)*scale,l*scale+lat))
    from scipy.ndimage import gaussian_filter1d; pad=np.linspace(0,1,1); s=s*k; v0,v1=s[1]-s[0],s[-1]-s[-2]; n_=12; e_=np.r_[s[0]-v0*np.arange(n_,0,-1),s,s[-1]+v1*np.arange(1,n_+1)]; s=gaussian_filter1d(e_,.040/max(t[1]-t[0],1e-3))[n_:-n_]; p,yaw=P(s); yaw=np.unwrap(yaw); yR=Rz(yaw); sitv=np.zeros(T) if sit is None else sit; rig.pos[:,0]=p; rig.D[:,0]=yR
    br=.0012*np.sin(2*np.pi*2.6*t+seed); i=rig.ix; j=i['pelvis']; body=rig.pt('root',J['pelvis'])
    for hi in range(len(hops)-1):   # 뜀과 뜀 사이의 틈: 끝값 유지
        e0=hops[hi][0]+hops[hi][1]; e1=hops[hi+1][0]
        if e1-e0<=.08: g_=(t>=e0)&(t<e1); cdz=np.where(g_,.020*(hops[hi][3]/.6)**.7,cdz); flex=np.where(g_,.10,flex)
    sg_=.036/max(t[1]-t[0],1e-3); air,cdz,flex=[gaussian_filter1d(q,sg_,mode='nearest') for q in (air,cdz,flex)]   # 도약 순간의 튐을 없앤다
    rig.pos[:,j]=body+A([0,0,1])*(air+br-.030*sitv)[:,None]+yR[:,:,0]*(-.012*sitv)[:,None]; tot=.50*sitv; cz=None
    for it in range(6):
        rig.D[:,j]=yR@Ry(-tot)
        for n,a in (('spine1',.36),('spine2',.36),('chest',.28)): rig.fk(n,Ry(flex*(0 if it==0 else 1)*a-.10*sitv*a))
        z=rig.pos[:,i['chest'],2]-p[:,2]
        if it==0: cz=z-(air+br)+cdz
        else: tot=tot+np.clip((cz-z)/.165,-.5,.5)
    ly,lp=(look if look is not None else (np.zeros(T),np.zeros(T))); comp=-(tot-flex+.10*sitv)*.86
    for n in range(rig.nn): rig.fk(f'neck{n+1}',Rz(ly*.6/rig.nn)@Ry(-(comp*.6+lp*.5)/rig.nn))
    rig.fk('head',Rz(ly*.4)@Ry(-(comp*.4+lp*.5))@Rx(.05*wob(t,seed,.3)))
    lag=lambda dt:np.interp(t-dt,t,earw)
    for sg,e in ((1,'.L'),(-1,'.R')):
        rig.fk('ear1'+e,Ry(-.42*act*.55-.30*lag(.03)+.10*sitv+.07*wob(t,seed+sg,.5))@Rx(-sg*.10*wob(t,seed+3*sg,.4))); rig.fk('ear2'+e,Ry(-.36*lag(.075)+.06*wob(t-.1,seed+sg,.5)))
        for fore in (0,1):
            toe0=A(J['fore' if fore else 'hind'][-1])*[1,sg,1]; ev=sorted(sched[(fore,sg)]); cur=ev[0][2]-hops[0][3]; ps=np.full(T,cur*k); lift=np.zeros(T); sw=np.full(T,-1.); pitch=np.zeros(T)
            for (a,b,ns) in ev:
                u=np.clip((t-a)/(b-a),0,1); m=(t>=a); e_=u*u*(3-2*u); prev=cur; q=(t>=a)&(t<b); ps=np.where(m,(prev+(ns-prev)*e_)*k,ps); lift=np.where(q,((.075 if b-a>.15 else .018) if fore else .066)*np.sin(np.pi*u**.85),lift); sw=np.where(q,u,sw); pitch=np.where(q,((1.0 if b-a>.15 else .4) if fore else 1.15)*np.sin(np.pi*np.clip(u/.62,0,1))*(u<.62)-.25*np.sin(np.pi*np.clip((u-.62)/.38,0,1))*(u>=.62),pitch); cur=ns
                pre=(t>=a-.05)&(t<a); pitch=np.where(pre&(sw<0),.35*ss(a-.05,a,t),pitch)
            fp,_=P(ps+toe0[0],toe0[1]); toe=fp+A([0,0,1])*(toe0[2]+lift)[:,None]
            if fore:
                rig.fk('scapula'+e,Ry(.12*act*np.sin(2*np.pi*ss(0,1,sw))*(sw>=0))); tuck=rig.pt('chest',A([.115,sg*.020,.062])); toe=toe*(1-sitv[:,None])+tuck*sitv[:,None]; pitch=pitch*(1-sitv)+1.25*sitv
            rig.leg(e,fore,toe,pitch,sw,yR,dict(kf=.6,kh=.5,Af=.7,Ah=.25,flim=(-24,30)))
    rig.fk('tail1',Ry(-.25*act+.12*wob(t,seed,.8)));
    for n in range(1,rig.nt): rig.fk(f'tail{n+1}')
    rig.pos*=scale; rig.scale=scale; return rig

def fly(rig,t,T0,phase=0.,amp=.62,glide=None,scale=1.):
    """날갯짓: 내려칠 때 펴고, 올릴 때 팔꿈치·손목을 접는다. 제자리 순환(몸 상하 포함)."""
    J=rig.J; n=len(t); rig.start(n); S=J['S']; w=2*np.pi*(t/T0+phase); gl=np.zeros(n) if glide is None else glide; a=amp*(1-gl); up=np.clip(-np.cos(w+.35),0,1) # 올림 구간
    c=np.sin(w); rig.pos[:,0]=A(rig.b[0]['h'])+A([0,0,1])*(-.055*S*np.sin(w-.5)*(1-gl))[:,None]; i=rig.ix; rig.fk('body',Ry(-.05-.03*np.sin(w))); rig.fk('chest'); rig.fk('neck1',Ry(.035*np.sin(w-.6))); rig.fk('neck2',Ry(-.02*np.sin(w-.9))); rig.fk('head',Ry(-.03*np.sin(w-.8)+.05)); rig.fk('tail1',Ry(.08*np.sin(w-1.)))
    for sg,e in ((1,'.L'),(-1,'.R')):
        rig.fk('wing1'+e,Rx(sg*(a*c+.12+.05*gl))@Ry(.10*np.cos(w)*(1-gl))); rig.fk('wing2'+e,Rx(sg*(-.10-.55*up*(1-gl)*amp/.62+.25*a*np.sin(w-.5)-.02*gl))@Rz(-sg*.18*up*(1-gl))); rig.fk('wing3'+e,Rx(sg*(.45*a*np.sin(w-1.05)-.30*up*(1-gl)*amp/.62+.03*gl))@Rz(-sg*.38*up*(1-gl))@Ry(-.18*np.cos(w-.3)*(1-gl)))
        if 'leg1'+e in i: rig.fk('leg1'+e,Ry(.03*np.sin(w-1.2))); rig.fk('leg2'+e,Ry(.04*np.sin(w-1.7)))
    rig.pos*=scale; rig.scale=scale; return rig

def skin_np(rig,V,WI,WW,frames=None):
    """선형 혼합 스키닝 (T,N,3)"""
    out=[]; h0=np.stack([b['h'] for b in rig.b])
    for f in (range(rig.T) if frames is None else frames):
        D=rig.D[f]*rig.scale; p=rig.pos[f]; o=p-np.einsum('bij,bj->bi',D,h0); M=np.concatenate([D,o[:,:,None]],2); Mv=np.einsum('nk,nkij->nij',WW,M[WI]); out.append(np.einsum('nij,nj->ni',Mv[:,:,:3],V)+Mv[:,:,3])
    return np.stack(out)

G['donkey']=dict(G['zebra'],L=1.42); G['gazelle']=dict(G['deer'],L=1.20); G['doe']=dict(G['deer']); G['goatb']=G['goat']; G['elephant_f']=G['elephant']
