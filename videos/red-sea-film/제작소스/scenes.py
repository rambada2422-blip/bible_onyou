import sys; sys.path.insert(0,'/tmp/claude-0/s/617389588676/scratchpad/src')
from look import *
r0=np.random.default_rng(11)
FIRE=np.array([1.,.55,.20],np.float32)
def path(keys,t): # [(t,(pos),(tgt),fov)]
    ts=[k[0] for k in keys]; 
    if t<=ts[0]: k=keys[0]; return Cam(*k[1:])
    if t>=ts[-1]: k=keys[-1]; return Cam(*k[1:])
    i=max(j for j in range(len(ts)) if ts[j]<=t); a,b=keys[i],keys[i+1]; u=float(smooth((t-a[0])/(b[0]-a[0]))); m=lambda p,q:np.array(p,float)*(1-u)+np.array(q,float)*u
    return Cam(m(a[1],b[1]),m(a[2],b[2]),a[3]*(1-u)+b[3]*u)
def splat(x,y,b,res,sig,w=None,asp=1):
    x0,y0,x1,y1=b; w_=int((x1-x0)/res);h_=int((y1-y0)/res/asp); g,_,_=np.histogram2d(y,x,bins=(h_,w_),range=((y0,y1),(x0,x1)),weights=w); g=g.astype(np.float32); return sum(cv2.GaussianBlur(g,(0,0),sigmaX=q/res,sigmaY=q/res/asp)*(2*math.pi*(q/res)**2/asp)*a for q,a in sig)
class PS: # 되풀이되는 입자
    def __init__(s,n,seed): r=np.random.default_rng(seed); s.n=n; s.a=r.random(n); s.b=r.random(n); s.c=r.random(n); s.d=r.random(n); s.e=r.normal(size=n); s.tex=r.integers(0,10,n); s.ang=r.random(n)*6.28; s.rot=r.normal(size=n)*.12
NIGHT=dict(sun=(-.35,.8,.45),sunC=(.42,.52,.62),zen=(.003,.007,.012),hor=(.010,.020,.027),glow=(.03,.045,.055),cloudCov=.40,cloudD=(.004,.007,.011),cloudL=(.032,.042,.050),fogC=(.010,.020,.026),fogD=.0011,fogH=45,fogSun=(.02,.03,.034),amb=.30,ambC=(.028,.045,.055),deep=(.004,.026,.036),scat=(.014,.095,.108),foamC=(.62,.74,.78),sand=(.46,.38,.28),wallGlow=1.5)
def mist(s,t,y0,y1,ps,base=(.07,.10,.115),lm=.35,al=.10,rim=True):
    n=ps.n; sd=np.where(ps.c<.5,-1,1); y=y0+(y1-y0)*ps.a; life=(ps.b+t*.06*(.6+ps.d))%1
    # 바닥 물안개
    x=sd*(s.p.halfW-2-26*life*ps.d); z=-s.p.depthZ+1.5+15*life; rad=4+13*life; dd=np.abs(y-s.cam.ro[1]); a=al*np.sin(np.pi*life)**.8*np.clip(1.2-dd/700,.12,1); c=np.array(base)[None]+s.lmat(x*.8,y)*lm
    s.smoke(np.stack([x,y,z],1),rad,a,c.astype(np.float32),ps.tex,ps.ang+ps.rot*t*3,fogscale=.8)
    if rim: # 꼭대기에서 날리는 물보라
        life=(ps.d+t*.16*(.6+ps.b))%1; x=sd*(s.p.halfW+6-22*life); z=2+3*np.abs(ps.e)-24*life**1.7; rad=2.0+7*life; dd=np.abs(y-s.cam.ro[1]); a=al*1.0*np.sin(np.pi*life)**.7*np.clip(np.sin(y*.045+t*.3)+np.sin(y*.017)*.8+.2,0,1)*np.clip(1.15-dd/420,0,1)
        s.smoke(np.stack([x,y+ps.e*4,z],1),rad,a,np.array(base)*2.0,ps.tex,ps.ang-ps.rot*t*3,fogscale=.8)
# ---------- 장면들: 각각 (길이, 준비, 그리기)
class S1: # 바닷가 진영, 해질녘
    dur=12
    def __init__(s):
        s.sh=load(['woman','bundle','staff','jar','plain'],[('b35',38),('f35',38)]); s.sh.add('tent','v',8,1.0,24); s.sh.add('stand','b25',2.6,1.12,22); s.sh.done()
        s.sc=Scene(mode=0,shoreY=0,sun=(-.45,-1,.10),sunC=(.55,.27,.14),zen=(.022,.040,.090),hor=(.20,.115,.125),glow=(.1,.05,.04),cloudCov=.43,cloudD=(.045,.042,.075),cloudL=(.36,.16,.13),cloudScale=.13,fogC=(.115,.075,.090),fogD=.0006,fogH=55,fogSun=(.1,.05,.03),amb=.45,ambC=(.085,.095,.150),deep=(.006,.030,.045),scat=(.012,.075,.085),foamC=(.55,.55,.58),sand=(.50,.36,.24),waveAmp=1.0)
        r=np.random.default_rng(4)
        nt=1500; s.tx=r.uniform(-900,900,nt); s.ty=-55-np.abs(r.normal(0,1,nt))*150-r.random(nt)*60; s.tf=r.integers(0,6,nt); s.ts=r.uniform(.85,1.25,nt)
        s.tc=np.array([[.13,.09,.07],[.22,.16,.11],[.30,.24,.18],[.17,.13,.11]])[r.integers(0,4,nt)]
        s.cr=Crowd(70000,(-900,900),(-1,1),6); n=s.cr.n; k=r.integers(0,nt,n); near=r.random(n)<.6
        s.cr.x=np.where(near,s.tx[k]+r.normal(0,8,n),r.uniform(-900,900,n)); s.cr.y=np.where(near,s.ty[k]+r.normal(0,8,n),-14-np.abs(r.normal(0,1,n))*95); s.walk=r.random(n)<.45; s.dirx=np.where(r.random(n)<.5,1,-1)
        nf=520; k=r.integers(0,nt,nf); s.fx=s.tx[k]+r.normal(0,6,nf); s.fy=s.ty[k]-5+r.normal(0,3,nf); s.fp=r.random(nf)*6.28
        b=(-950,-700,950,60); s.lm=(splat(s.fx,s.fy,b,1.6,((3,.9),(9,.12)))[...,None]*FIRE*.55); s.b=b; s.ps=PS(1600,2)
    def cam(s,t): return path([(0,(-70,-235,24),(20,40,2),50),(12,(-150,-400,98),(50,20,-10),52)],t)
    def draw(s,t):
        c=s.sc; c.lightmap(s.lm,*s.b); c.env(s.cam(t),t); cr=s.cr; sd=np.array([.45,1,0])*1.0*5
        y=cr.y+0; x=cr.x+np.where(s.walk,s.dirx*.7*t*cr.v,0); pos=np.stack([x,y,np.zeros(cr.n)],1); m=(y<-6)
        l=c.lmat(x,y); ks=np.array([.40,.21,.13])+l*.9; ka=np.array([.075,.080,.125])+l*.4; kb=np.array([.07,.07,.10])+l
        c.shadow(np.stack([s.tx,s.ty,np.zeros(len(s.tx))],1),np.array([2.2,4.5,0]),2.6*s.ts,.55,.4); c.shadow(pos[m],sd*cr.size[m][:,None],.30*cr.size[m],.5,.5)
        fr=np.where(s.walk,cr.frames(s.sh,'b35',t),s.sh.ix[('stand','b25')][0]+((cr.ph*12+t*4).astype(int)%12)); f2=cr.frames(s.sh,'f35',t); fr=np.where(s.walk&(cr.sw>3.6),f2,fr)
        c.people(np.stack([s.tx,s.ty,np.zeros(len(s.tx))],1),s.sh.ix[('tent','v')][0]+s.tf,s.ts,(s.tc,s.tc,s.tc,np.full(3,.12)),kb=np.array([.08,.07,.10]),ks=np.array([.42,.23,.14]),ka=np.array([.085,.09,.14]),bias=1)
        c.people(pos[m],fr[m],cr.size[m],(cr.c1[m],cr.c2[m],cr.c3[m],cr.c4[m]),kb=kb[m],ks=ks[m],ka=ka[m],flip=cr.flip[m])
        fl=1+.25*np.sin(t*13+s.fp*7)+.15*np.sin(t*23+s.fp*3); fp=np.stack([s.fx,s.fy,np.full(len(s.fx),.5)],1); c.smoke(fp,np.full(len(s.fx),.55),1.6*fl,FIRE*1.3,add=True,hz=4); c.smoke(fp,np.full(len(s.fx),4.),.10*fl,FIRE,add=True,hz=6)
        p=s.ps; k=(p.a*len(s.fx)).astype(int); life=(p.b+t*.05*(.7+p.c))%1; q=np.stack([s.fx[k]+life*26*.7+p.e*life*3,s.fy[k]+life*10,1+life*34],1); c.smoke(q,1+7*life,.16*(1-life)*np.clip(life*8,0,1),np.array([.34,.25,.24]),p.tex,p.ang+p.rot*t)
        c.draw(s.sh); return post(c.out,1.75,bloom=.13,th=.70,sat=1.0)
class S2: # 병거
    BASE=dict(mode=2,sun=(.22,1,.085),sunC=(5.5,2.7,1.0),sunDisc=.018,zen=(.085,.075,.12),hor=(.62,.28,.12),glow=(1.7,.62,.17),cloudCov=.50,cloudD=(.15,.085,.085),cloudL=(1.05,.42,.16),cloudScale=.10,fogC=(.30,.145,.075),fogD=.0022,fogH=14,fogSun=(1.15,.46,.14),amb=1,ambC=(.22,.17,.17),sand=(.46,.32,.20),landRise=.030)
    HC=np.array([[.16,.09,.05],[.22,.12,.06],[.10,.06,.045],[.30,.22,.15],[.07,.05,.04]])
    def common(s,seed,n):
        r=np.random.default_rng(seed); s.ph=r.random(n); s.hc=s.HC[r.integers(0,5,n)]; s.pc=np.array([[.48,.30,.10],[.34,.20,.08],[.42,.14,.07]])[r.integers(0,3,n)]; s.kb=np.array([2.8,1.35,.52]); s.r=r; s.n=n
    def sprite(s,view,t,rate=1.75): return s.sh.ix[('chariot',view)][0]+((s.ph+t*rate)%1*12).astype(int)
class S2a(S2):
    dur=7
    def __init__(s):
        s.sh=Sheet(); s.sh.add('chariot','side',5.8*512/960,1.30,3); s.sh.done(); s.sc=Scene(**s.BASE)
        rows=[13.5,19,25,32,41,52,66,84,108,140]; X=[];Y=[]; r=np.random.default_rng(3)
        for i,y in enumerate(rows):
            wd=y*1.15+20; k=int(wd*2/(8.2+y*.02)); x=np.linspace(-wd,wd,k)+r.normal(0,1.3,k); X.append(x); Y.append(y+r.normal(0,.03*y,k))
        s.x=np.concatenate(X); s.y=np.concatenate(Y); s.common(5,len(s.x)); s.v=11.5; s.dv=s.r.normal(0,.5,s.n); s.ps=PS(s.n*46,8); s.own=np.repeat(np.arange(s.n),46)
    def cam(s,t): cx=s.v*t-1.5+1.2*math.sin(t*.5); z=1.35+.05*math.sin(t*9)+.03*math.sin(t*15.3); return Cam((cx,0,z),(cx+1.2,10,z+.35),52)
    def draw(s,t):
        c=s.sc; c.env(s.cam(t),t); # 지면 흐림
        cam=c.cam; o=c.out; f=cam.F
        for q in(5,9,17,33,65,129):
            bl=cv2.blur(o,(q,1)); w=s.v/48*f/np.maximum(c.dep,1); lo,hi=q*.7,q*1.4; m=((w>=lo)&((w<hi)|(q==129))&(c.dep<9000))[...,None]; o[:]=np.where(m,bl,o)
        x=s.x+s.v*t+s.dv*t; pos=np.stack([x,s.y,np.zeros(s.n)],1); c.shadow(pos+np.array([.8,0,0]),np.array([-1.3,-6,0]),1.2,.55,.22)
        c.people(pos,s.sprite('side',t),1.0,(s.hc,np.array([.50,.45,.36]),np.array([.30,.24,.16]),s.pc),kb=s.kb,ks=np.array([.09,.06,.05]),ka=np.array([.10,.07,.07]),flip=np.ones(s.n))
        p=s.ps; T=2.6; a=((p.a+t/T)%1)*T; k=s.own; bx=s.x[k]+s.dv[k]*t+s.v*(t-a)-1.9+p.c*2.6; q=np.stack([bx+p.e*.25*a,s.y[k]+(p.b-.5)*1.9-a*.25,.15+(.35+p.d*1.0)*a*.75],1)
        d=np.array([1.0,.47,.19])*.80; fr=np.where(s.y[k]<16,.35,.8); c.smoke(q,.30+1.15*a,.30*fr*np.clip(a*5,0,1)*np.exp(-a/1.15),d,p.tex,p.ang+p.rot*t*4,lightdir=(-.2,1))
        c.draw(s.sh); return post(c.out,.72,bloom=.12,th=.95,sat=.95)
class S2b(S2):
    dur=7.5
    def __init__(s):
        s.sh=Sheet(); s.sh.add('chariot','front',3.1*352/320,1.25,14); s.sh.done(); b=dict(s.BASE); b.update(sun=(-.13,1,.10),fogD=.0019,fogH=20); s.sc=Scene(**b)
        r=np.random.default_rng(9); X=[];Y=[]
        for i in range(62):
            y=60+i*9.5+r.normal(0,1); wd=y*.75+24; k=int(wd*2/6.0); X.append(np.linspace(-wd,wd,k)+r.normal(0,1.5,k)); Y.append(y+r.normal(0,3.4,k))
        s.x=np.concatenate(X); s.y=np.concatenate(Y); s.common(6,len(s.x)); s.v=9.2; s.dv=s.r.normal(0,.35,s.n); pn=8; s.ps=PS(s.n*pn,8); s.own=np.repeat(np.arange(s.n),pn); print('병거',s.n)
    def cam(s,t): sh=.04*math.sin(t*13)+.03*math.sin(t*21); return path([(0,(0,0,2.6+sh),(-2,60,4.6),40),(7.5,(0,0,7.5+sh),(-2,60,5.0),42)],t)
    def draw(s,t):
        c=s.sc; c.env(s.cam(t),t); y=s.y-(s.v+s.dv)*t; pos=np.stack([s.x+.4*np.sin(t+s.ph*9),y,.05*np.abs(np.sin(t*11+s.ph*20))],1); ok=y>4
        c.shadow(pos[ok],np.array([.8,-5.5,0]),1.15,.5,.3)
        c.people(pos[ok],s.sprite('front',t)[ok],1.0,(s.hc[ok],np.array([.50,.45,.36]),np.array([.30,.24,.16]),s.pc[ok]),kb=s.kb,ks=np.array([.10,.07,.06]),ka=np.array([.11,.08,.08]),flip=(s.ph[ok]>.5).astype(float))
        p=s.ps; T=3.4; a=((p.a+t/T)%1)*T; k=s.own; q=np.stack([s.x[k]+(p.b-.5)*2.4+p.e*.5*a,s.y[k]-(s.v+s.dv[k])*(t-a)+1.5,.2+(.4+p.d*1.3)*a*.9],1); m=q[:,1]>3; d=np.array([1.0,.47,.19])*.80
        c.smoke(q[m],(.4+1.7*a)[m],(.20*np.clip(a*4,0,1)*np.exp(-a/1.6))[m],d,p.tex[m],(p.ang+p.rot*t*4)[m],lightdir=(.1,1))
        c.draw(s.sh); return post(c.out,.72,bloom=.12,th=.95,sat=.95)
class S3: # 구름·불 기둥이 두 진 사이에
    dur=12
    def __init__(s):
        s.sh=load(['woman','bundle','staff','plain'],[('b35',38)]); s.sh.add('stand','b25',2.6,1.12,22); s.sh.add('tent','v',8,1.0,24); s.sh.add('chariot','back',3.6*384/320,1.25,26); s.sh.done()
        k=dict(NIGHT); k.update(mode=0,shoreY=0,sun=(-.5,.5,.4),sunC=(.20,.26,.32),fogD=.0007,fogH=60,fogC=(.012,.018,.025),amb=.22,ambC=(.020,.030,.042),cloudCov=.38,cloudL=(.040,.045,.055),pillar=(0,-330,0),pillarC=(1.5,.72,.26),starAmt=.10,wet=1,sand=(.50,.38,.26)); s.sc=Scene(**k)
        r=np.random.default_rng(4); nt=1100; s.tx=r.uniform(-760,900,nt); s.ty=-34-r.random(nt)**1.2*165+14*np.sin(s.tx*.02)+9*np.sin(s.tx*.053); s.tf=r.integers(0,6,nt); s.ts=r.uniform(.85,1.25,nt); s.tc=np.array([[.20,.14,.11],[.30,.22,.16],[.40,.32,.24]])[r.integers(0,3,nt)]
        s.cr=Crowd(46000,(-760,900),(-1,1),6,names=('woman','bundle','staff','plain')); n=s.cr.n; k=r.integers(0,nt,n); far=r.random(n)<.35; s.cr.x=np.where(far,s.cr.x,s.tx[k]+r.normal(0,7,n)); s.cr.y=np.where(far,-14-np.abs(r.normal(0,72,n))%200,s.ty[k]+r.normal(0,7,n)); s.eg=Crowd(15000,(-760,1100),(-1,1),8); s.eg.y=-560+22*np.sin(s.eg.x*.013)+15*np.sin(s.eg.x*.041)-r.random(s.eg.n)**1.3*620; nf=260; k=r.integers(0,nt,nf); s.fx=s.tx[k]+r.normal(0,6,nf); s.fy=s.ty[k]-5; s.fp=r.random(nf)*6.28
        b=(-460,-1100,940,40); yy,xx=np.mgrid[b[1]:b[3]:4,b[0]:b[2]:4].astype(np.float32); d2=(xx)**2+(yy+330)**2+60**2; side=smooth((yy+330+70)/160)
        g=(9000/d2)*side*2.6; lf=cv2.resize(splat(s.fx,s.fy,b,2,((3.5,.9),(10,.12))),(xx.shape[1],xx.shape[0])); s.lm=(g[...,None]*np.array([1.,.56,.24])*.36+lf[...,None]*FIRE*.35).astype(np.float32); s.b=b
        s.ec=np.array([.16,.10,.07])
    def cam(s,t): return path([(0,(-560,-250,34),(0,-290,58),50),(12,(-450,-215,58),(0,-300,62),52)],t)
    def draw(s,t):
        c=s.sc; c.set(pillarC=tuple(np.array([.55,.27,.10])*(1+.06*math.sin(t*5)+.04*math.sin(t*11)))); c.lightmap(s.lm*(1+.06*math.sin(t*5)+.04*math.sin(t*11)),*s.b); c.env(s.cam(t),t); c.pillar(270,34,.070,.95,(.075,.080,.098),(1.25,.62,.22),.35)
        cr=s.cr; pos=np.stack([cr.x,cr.y,np.zeros(cr.n)],1); l=c.lmat(cr.x,cr.y); base=np.array([.012,.018,.026]); f=s.sh.ix[('stand','b25')][0]+((cr.ph*12+t*4).astype(int)%12); w=cr.sw<2; f=np.where(w,cr.frames(s.sh,'b35',t),f); pos[:,0]+=np.where(w,cr.v*t*.6,0)
        c.shadow(pos,np.stack([np.zeros(cr.n),np.full(cr.n,1.8),np.zeros(cr.n)],1),.26*cr.size,.30,.45)
        c.people(np.stack([s.tx,s.ty,np.zeros(len(s.tx))],1),s.sh.ix[('tent','v')][0]+s.tf,s.ts,(s.tc,s.tc,s.tc,np.full(3,.12)),kb=base,ks=base+c.lmat(s.tx,s.ty)*1.3,ka=base+c.lmat(s.tx,s.ty)*.4,bias=1)
        c.people(pos,f,cr.size,(cr.c1,cr.c2,cr.c3,cr.c4),kb=base+l*.5,ks=base+l*.95,ka=base+l*.30,flip=cr.flip)
        e=s.eg; ep=np.stack([e.x,e.y,np.zeros(e.n)],1); c.people(ep,s.sh.ix[('chariot','back')][0]+(e.ph*11).astype(int),1.0,(s.ec*.6,s.ec*2,s.ec*1.5,s.ec*1.6),kb=np.array([.03,.04,.055]),ks=np.array([.03,.03,.035]),ka=np.array([.018,.026,.038]),flip=e.flip)
        fp=np.stack([s.fx,s.fy,np.full(len(s.fx),.5)],1); fl=1+.25*np.sin(t*13+s.fp*7); c.smoke(fp,np.full(len(s.fx),.55),1.3*fl,FIRE*1.3,add=True,hz=4); c.smoke(fp,np.full(len(s.fx),4.),.06*fl,FIRE,add=True,hz=6)
        c.draw(s.sh); return post(c.out,1.75,bloom=.16,th=.6,sat=.95)
class S4: # 통로 행렬
    N=95000
    def base(s,extra={},views=('b35',38),y=(-250,1900),wx=46,tor=.012,seed=3):
        s.sh=load(['woman','bundle','staff','jar','plain'],[views]).done(); s.vw=views[0]; k=dict(NIGHT); k.update(mode=1); k.update(extra); s.sc=Scene(**k); s.cr=Crowd(s.N,(-wx,wx),y,seed); s.tor=np.random.default_rng(5).random(s.N)<tor; s.ps=PS(1500,3); s.b=(-80,y[0]-100,80,y[1]+100)
        s.kid=s.cr.size<.8; s.tor&=~s.kid
    def light(s,t,A=.55,y0=-60,ell=520): # 백성 뒤에 선 불기둥의 빛 (출 14:19-20)
        h=int((s.b[3]-s.b[1])/3.2); y=np.linspace(s.b[1],s.b[3],h); f=A*(1+.05*math.sin(t*5)+.035*math.sin(t*11.3))*np.exp(-np.maximum(y-y0,0)/ell); s.A=f; return np.repeat((f[:,None,None]*np.array([1.,.55,.23]))[:, :],100,1).astype(np.float32)
    def crowd(s,t,amb=1,sh=(0,2.4,0)):
        c=s.sc; cr=s.cr; y=cr.y+cr.v*t; pos=np.stack([cr.x+.35*np.sin(t*.7+cr.sw),y,np.full(cr.n,-80.)],1); l=c.lmat(cr.x,y); c.shadow(pos,np.array(sh),.36*cr.size,.42,.45)
        c.people(pos,cr.frames(s.sh,s.vw,t),cr.size,(cr.c1,cr.c2,cr.c3,cr.c4),kb=np.array([.07,.11,.13])*amb,ks=l*1.35+np.array([.012,.018,.022])*amb,ka=l*.22+np.array([.018,.030,.038])*amb,flip=cr.flip)
class S4a(S4):
    dur=9
    def __init__(s): s.base(dict(pillar=(0,-480,0),pillarC=(1.5,.80,.33)))
    def cam(s,t): return path([(0,(-330,-260,235),(30,240,-60),48),(9,(-165,-60,120),(20,330,-75),50)],t)
    def draw(s,t):
        c=s.sc; c.lightmap(s.light(t,.38,-200,520),*s.b); c.env(s.cam(t),t); s.crowd(t); mist(c,t,-200,1300,s.ps,al=.075); c.draw(s.sh); return post(c.out,2.0,bloom=.11,th=.5,sat=.92)
class S4b(S4):
    dur=9
    def __init__(s): s.base(dict(pillar=(0,-420,0),pillarC=(1.7,.90,.36),sun=(.02,1,.05),sunC=(.40,.38,.36),hor=(.026,.036,.044),zen=(.004,.008,.014),glow=(.045,.030,.020),cloudL=(.030,.030,.032),cloudCov=.42,fogC=(.014,.025,.032),fogSun=(.050,.036,.026)),y=(-150,2100))
    def cam(s,t): return path([(0,(-6,-70,-73),(1,60,-64),64),(3,(-6,-52,-68),(1,80,-62),64),(9,(-3,45,-46),(0,240,-62),60)],t)
    def draw(s,t):
        c=s.sc; c.lightmap(s.light(t,.17,-20,230),*s.b); c.env(s.cam(t),t); s.crowd(t); mist(c,t,-60,1500,s.ps,al=.045); c.draw(s.sh); return post(c.out,1.9,bloom=.11,th=.5,sat=.95)
class S6(S2): # 물길에 들어선 병거
    dur=8.5
    def __init__(s):
        s.sh=Sheet(); s.sh.add('chariot','front',3.1*352/320,1.25,14); s.sh.done(); k=dict(NIGHT); k.update(mode=1,sun=(.15,1,.12),sunC=(.42,.46,.50),hor=(.12,.145,.165),zen=(.030,.042,.058),glow=(.10,.085,.07),cloudCov=.33,cloudD=(.035,.045,.055),cloudL=(.12,.14,.15),fogC=(.060,.078,.088),fogD=.0024,fogH=40,fogSun=(.10,.11,.11),amb=.62,ambC=(.10,.13,.15),wallGlow=1.2,sand=(.34,.28,.21),rim=11); s.sc=Scene(**k)
        r=np.random.default_rng(12); n=900; s.x=r.uniform(-42,42,n); s.y=30+np.sort(r.random(n))*760; s.common(6,n); s.v=r.uniform(2.2,4.2,n); s.ps=PS(2600,4); s.sp=PS(n*7,5); s.own=np.repeat(np.arange(n),7)
    def cam(s,t): sh=.05*math.sin(t*11)+.04*math.sin(t*17); return path([(0,(-9,-2,-74.5+sh),(3,60,-72),54),(8.5,(-6,-14,-66+sh),(4,60,-68),58)],t)
    def draw(s,t):
        c=s.sc; tt=t*(1-.030*t); c.env(s.cam(t),t); y=s.y-s.v*tt; wob=np.sin(t*2.2+s.ph*20)*.9*np.clip(t/5,0,1); pos=np.stack([s.x+wob,y,-80-.12*np.abs(np.sin(t*5+s.ph*20))],1); ok=y>3
        c.shadow(pos[ok],np.array([0,-1.5,0]),1.2,.5,.3); c.people(pos[ok],s.sprite('front',t*.62)[ok],1.0,(s.hc[ok]*1.2,np.array([.42,.40,.36]),np.array([.22,.20,.17]),s.pc[ok]*.8),kb=np.array([.42,.47,.50]),ks=np.array([.085,.10,.11]),ka=np.array([.12,.15,.17]),flip=(s.ph[ok]>.5).astype(float))
        p=s.sp; T=1.5; a=((p.a+t/T)%1)*T; k=s.own; q=np.stack([s.x[k]+(p.b-.5)*2.4+p.e*.5*a,y[k]+a*3+.5,-79.8+(.4+p.d*1.1)*a],1); m=q[:,1]>3; c.smoke(q[m],(.3+1.0*a)[m],(.22*np.exp(-a/.6))[m],np.array([.20,.21,.21]),p.tex[m],p.ang[m])
        mist(c,t*1.8,0,620,s.ps,base=(.13,.155,.17),al=.030+.004*t); c.draw(s.sh); return post(c.out,1.35,bloom=.10,th=.7,sat=.85)
class S7a: # 고요해진 바다를 바라보는 백성 (해는 뒤, 동쪽에서)
    dur=8.5
    def __init__(s):
        s.sh=Sheet(); [s.sh.add(n,v,2.6,1.12,e) for n in('stand','raise','raise2','moses') for v,e in(('b05',4),('b25',22))]; s.sh.done()
        s.sc=Scene(mode=0,shoreY=0,sun=(.55,-1,.09),sunC=(.95,.50,.30),zen=(.050,.095,.20),hor=(.42,.27,.27),glow=(.1,.06,.04),cloudCov=.47,cloudD=(.42,.34,.38),cloudL=(1.0,.72,.55),cloudScale=.12,fogC=(.36,.24,.25),fogD=.00035,fogH=60,fogSun=(.1,.06,.03),amb=.85,ambC=(.17,.17,.25),deep=(.010,.055,.075),scat=(.020,.115,.125),foamC=(.62,.60,.60),sand=(.56,.42,.29),waveAmp=.55)
        s.cr=Crowd(110000,(-900,1100),(-1,1),21,names=('stand',)); r=np.random.default_rng(2); n=s.cr.n; s.cr.y=-9-np.abs(r.normal(0,1,n))*78; s.kind=r.random(n); s.t0=r.uniform(1.5,8,n)
        s.mx=np.array([[3.2,-7.2,1.05]]); near=(np.abs(s.cr.x-3.2)<2.0)&(s.cr.y>-12); s.cr.x[near]+=6
    def cam(s,t): return path([(0,(-120,-190,46),(60,60,-6),50),(8.5,(-190,-300,104),(70,60,-24),52)],t)
    def draw(s,t):
        c=s.sc; c.env(s.cam(t),t); cr=s.cr; cam=c.cam; m=(cr.y>-1e9); x,y=cr.x[m],cr.y[m]; pos=np.stack([x,y,np.zeros(m.sum())],1); el='b25'
        up=(s.kind[m]<.30)&(t>s.t0[m]); nm=np.where(s.kind[m]<.12,'raise','raise2'); f=np.where(up,np.array([s.sh.ix[(q,el)][0] for q in('raise','raise2')])[(s.kind[m]>=.12).astype(int)],s.sh.ix[('stand',el)][0])+((cr.ph[m]*12+t*5).astype(int)%12)
        c.shadow(pos,np.array([-1.6,2.9,0])*1.3,.26,.30,.35); c.people(pos,f,cr.size[m],(cr.c1[m],cr.c2[m],cr.c3[m],cr.c4[m]),kb=np.array([.16,.14,.15]),ks=np.array([.72,.40,.26]),ka=np.array([.15,.15,.22]),flip=cr.flip[m])
        c.people(s.mx,np.array([s.sh.ix[('moses',el)][0]+int(t*5)%12]),1.06,(np.array([.42,.27,.18]),np.array([.62,.56,.46]),np.array([.30,.10,.07]),np.array([.30,.2,.12])),kb=np.array([.20,.17,.17]),ks=np.array([1.9,1.2,.72]),ka=np.array([.34,.35,.44]))
        c.draw(s.sh); return post(c.out,1.15,bloom=.10,th=.85,sat=1.05)
class S7b: # 해 뜨는 쪽을 등진 백성: 감격
    dur=15
    def __init__(s):
        s.sh=Sheet(); [s.sh.add(n,v,2.6,1.12,e) for n in('stand','raise','raise2','moses') for v,e in(('b05',4),('b25',22))]; [s.sh.add('drum',v,2.6,1.12,e) for v,e in(('f05',4),('f20',18))]; s.sh.ix[('drum','b05')]=s.sh.ix[('drum','f05')]; s.sh.ix[('drum','b25')]=s.sh.ix[('drum','f20')]; s.sh.done()
        s.sc=Scene(mode=2,sun=(.12,1,.105),sunC=(6.0,3.0,1.25),sunDisc=.017,zen=(.060,.105,.215),hor=(.66,.33,.19),glow=(1.7,.70,.25),cloudCov=.45,cloudD=(.17,.12,.15),cloudL=(1.25,.60,.32),cloudScale=.11,fogC=(.24,.135,.095),fogD=.0017,fogH=22,fogSun=(1.1,.48,.19),amb=1,ambC=(.12,.10,.13),sand=(.56,.41,.27),landRise=.055)
        s.cr=Crowd(75000,(-1,1),(12,900),31,names=('stand',)); r=np.random.default_rng(2); n=s.cr.n; y=11+900*r.random(n)**1.7; s.cr.y=y; s.cr.x=r.uniform(-1,1,n)*(y*.95+16); s.kind=r.random(n); s.t0=r.uniform(-5,7,n); s.dr=(s.kind>.982)&(y<60)&(y>16); s.ps=PS(420,4)
        near=(np.abs(s.cr.x)<1.5)&(y<15); s.cr.x[near]+=np.sign(s.cr.x[near])*3
    def cam(s,t): return path([(0,(-1.0,1,1.75),(0.9,30,4.6),46),(5,(-.6,-1,2.5),(0.9,30,4.4),46),(15,(1.2,-7,5.6),(3,120,15.5),52)],t)
    def draw(s,t):
        c=s.sc; c.env(s.cam(t),t); cr=s.cr; k=s.kind; e='b05'; ix=lambda n:s.sh.ix[(n,e)][0]
        up=(k<.62)&(t>s.t0); base=np.where(k<.30,ix('raise'),ix('raise2')); f=np.where(s.dr,ix('drum'),np.where(up,base,ix('stand')))+((cr.ph*12+t*np.where(s.dr,11,5)).astype(int)%12)
        x=cr.x+np.where(s.dr,.35*np.sin(t*3.0+cr.sw),np.where(up,.05*np.sin(t*2.4+cr.sw),0)); z=np.where(s.dr,.10*np.abs(np.sin(t*4.2+cr.sw)),0); pos=np.stack([x,cr.y,z],1)
        c.shadow(np.stack([x,cr.y,x*0],1),np.array([-.6,-7.5,0]),.32*cr.size,.50,.28)
        c.people(pos,f,cr.size,(cr.c1,cr.c2,cr.c3,cr.c4),kb=np.array([3.2,1.65,.70]),ks=np.array([.045,.035,.035]),ka=np.array([.075,.062,.075]),flip=cr.flip)
        c.people(np.array([[.15,12.2,.35]]),np.array([ix('moses')+int(t*5)%12]),1.08,(np.array([.42,.27,.18]),np.array([.30,.26,.20]),np.array([.30,.10,.07]),np.array([.20,.13,.08])),kb=np.array([2.6,1.3,.55]),ks=np.array([.045,.035,.035]),ka=np.array([.075,.062,.075]))
        p=s.ps; life=(p.a+t*.05)%1; q=np.stack([(p.b-.5)*160+6*life,14+p.c*130,.4+3.5*life+p.d*2],1); c.smoke(q,3+5*life,.055*np.sin(np.pi*life),np.array([.9,.46,.20]),p.tex,p.ang+p.rot*t)
        c.draw(s.sh); return post(c.out,.80,bloom=.13,th=.95,sat=1.0)
ALL=dict(S1=S1,S2a=S2a,S2b=S2b,S3=S3,S4a=S4a,S4b=S4b,S6=S6,S7a=S7a,S7b=S7b)
if __name__=='__main__':
    import time
    n=sys.argv[1]; sc=ALL[n]()
    if len(sys.argv)>2 and sys.argv[2]=='test':
        fr=[]
        for u in [float(x) for x in sys.argv[3].split(',')]: t0=time.time(); fr.append(sc.draw(u)); print(n,u,round(time.time()-t0,2))
        save(np.concatenate(fr),S+f'look/{n}.png')
    else:
        o=Out(S+f'clips/{n}.mp4'); N=int(sc.dur*24); t0=time.time()
        for i in range(N):
            o.w(sc.draw(i/24)); 
            if i%48==0: print(n,i,N,round(time.time()-t0),flush=True)
        o.end(); print('DONE',n,round(time.time()-t0))
