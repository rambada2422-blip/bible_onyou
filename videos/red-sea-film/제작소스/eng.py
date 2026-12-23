import numpy as np,ctypes as C,glob,os,math,sys
from PIL import Image
import cv2
S='/tmp/claude-0/s/617389588676/scratchpad/'
W,H=1344,562
L=C.CDLL(S+'src/r.so'); fp=C.POINTER(C.c_float)
def P_(a): return a.ctypes.data_as(fp)
class V(C.Structure): _fields_=[(k,C.c_float) for k in 'xyz']
class P(C.Structure):
    _fields_=[('W',C.c_int),('H',C.c_int),('mode',C.c_int),('spp',C.c_int),('t',C.c_float),('ro',V),('fw',V),('rt',V),('up',V),('tx',C.c_float),('ty',C.c_float),
    ('sun',V),('sunC',V),('sunDisc',C.c_float),('zen',V),('hor',V),('glow',V),('cloudCov',C.c_float),('cloudD',V),('cloudL',V),('cloudScale',C.c_float),
    ('fogC',V),('fogD',C.c_float),('fogH',C.c_float),('fogSun',V),('deep',V),('scat',V),('foamC',V),('sand',V),('amb',C.c_float),('ambC',V),
    ('halfW',C.c_float),('depthZ',C.c_float),('openY0',C.c_float),('openY1',C.c_float),('pillar',V),('pillarC',V),('pillarR',C.c_float),
    ('lmx0',C.c_float),('lmy0',C.c_float),('lmx1',C.c_float),('lmy1',C.c_float),('lmW',C.c_int),('lmH',C.c_int),('shoreY',C.c_float),('landRise',C.c_float),('waveAmp',C.c_float),('rim',C.c_float),('wallGlow',C.c_float),('starAmt',C.c_float),('wet',C.c_float)]
rng=np.random.default_rng(7)
def per2(n,g):
    a=rng.random((g,g)); k=n//g; t=np.arange(n)/k; i=t.astype(int); f=t-i; f=f*f*f*(f*(f*6-15)+10); i1=(i+1)%g
    x=a[:,i]*(1-f)+a[:,i1]*f; return x[i]*(1-f)[:,None]+x[i1]*f[:,None]
def eq(a): # 분포를 고르게
    s=np.argsort(np.argsort(a.ravel())); return .5+(a-a.mean())/(a.std()*5.2)
n2=np.clip(eq(per2(1024,32)*1+.5*per2(1024,64)+.25*per2(1024,128)),0,1).astype(np.float32)
def per3(n,g):
    a=rng.random((g,g,g)); t=np.arange(n)*g/n; i=t.astype(int); f=t-i; f=f*f*(3-2*f); i1=(i+1)%g
    x=a[:,:,i]*(1-f)+a[:,:,i1]*f; y=x[:,i]*(1-f)[None,:,None]+x[:,i1]*f[None,:,None]; return y[i]*(1-f)[:,None,None]+y[i1]*f[:,None,None]
n3=np.clip(eq(per3(96,8)+.45*per3(96,16)+.2*per3(96,32)),0,1).astype(np.float32)
L.init(P_(n2),P_(n3))
# 바다 FFT
class Ocean:
    def __init__(s,size,wind,ang,amp,seed,lo,hi,N=512):
        r=np.random.default_rng(seed); k=np.fft.fftfreq(N,size/N)*2*np.pi; s.kx,s.ky=np.meshgrid(k,k); K=np.hypot(s.kx,s.ky); K[0,0]=1e-6
        Lw=wind*wind/9.81; c=(s.kx*np.cos(ang)+s.ky*np.sin(ang))/K
        ph=np.exp(-1/(K*Lw)**2)/K**4*(np.abs(c)**2*.8+.2)*np.where(c<0,.25,1)*np.exp(-(K*size/N*.7)**2)
        ph*=(K>lo)*(K<hi); ph[0,0]=0
        s.h0=(r.normal(size=(N,N))+1j*r.normal(size=(N,N)))*np.sqrt(ph/2); s.w=np.sqrt(9.81*K); s.K=K; s.N=N
        h=np.fft.ifft2(s.h0+np.conj(np.roll(s.h0[::-1,::-1],1,(0,1)))).real; s.h0*=amp/h.std(); s.size=size; s.fs=None
    def at(s,t,chop=1.1):
        e=np.exp(1j*s.w*t); hk=s.h0*e+np.conj(np.roll(s.h0[::-1,::-1],1,(0,1)))*np.conj(e)
        F=lambda a:np.fft.ifft2(a).real
        h=F(hk); sx=F(1j*s.kx*hk); sy=F(1j*s.ky*hk); jx=F(s.kx**2/s.K*hk); jy=F(s.ky**2/s.K*hk)
        J=-(jx+jy); 
        if s.fs is None: s.fs=J.std()
        f=np.clip(-J/s.fs*.42-.35,0,1.4) if False else np.clip((jx+jy)/s.fs*.42-.35,0,1.4)
        return np.stack([h,sx,sy,f],-1).astype(np.float32).copy()
OA=Ocean(260,16,.6,.55,1,0,1.2); OB=Ocean(41,7,1.2,.075,2,.5,40)
# 연기 무늬
PN=128
def puffs(n=10):
    out=[]
    y,x=np.mgrid[-1:1:PN*1j,-1:1:PN*1j]; r=np.hypot(x,y)
    for i in range(n):
        a=np.zeros((PN,PN)); amp=1
        for g in(4,8,16,32): a+=amp*per2(PN,g); amp*=.55
        a=(a-a.mean())/a.std(); out.append(np.clip((1-r**1.6)*1.25+a*.27*(1-r*.3)-.18,0,1)*np.clip((1-r)*3.2,0,1))
    return np.stack(out).astype(np.float32).copy()
PF=puffs()
# 스프라이트 묶음
class Sheet:
    def __init__(s): s.meta=[]; s.data=[]; s.off=0; s.ix={}
    def add(s,name,view,ortho,feetc,el):
        fs=sorted(glob.glob(f'{S}spr/{name}_{view}_*_L.png')); assert fs,(name,view)
        s.ix[(name,view)]=(len(s.meta),len(fs))
        for f in fs:
            a=np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)/255; b=np.asarray(Image.open(f.replace('_L','_I')).convert('RGBA')).astype(np.float32)/255
            al=a[...,3:]; d=np.concatenate([a[...,:3]*al,np.clip(b[...,:3],0,1)*al,al],-1); h,w=al.shape[:2]
            feet=.5+math.cos(math.radians(el))*feetc/(ortho)
            s.meta.append((w,h,ortho,feet,s.off))
            while True:
                s.data.append(d.ravel()); s.off+=d.size
                if w<=4 or h<=4: break
                w//=2;h//=2; d=(d[:h*2:2,:w*2:2]+d[1:h*2:2,:w*2:2]+d[:h*2:2,1:w*2:2]+d[1:h*2:2,1:w*2:2])/4
    def done(s):
        class A(C.Structure): _fields_=[('w',C.c_int),('h',C.c_int),('o',C.c_float),('f',C.c_float),('off',C.c_int)]
        s.A=(A*len(s.meta))(*[A(*m) for m in s.meta]); s.D=np.concatenate(s.data).astype(np.float32); s.data=None; return s
RF=35
class Cam:
    def __init__(s,ro,tgt,fov,roll=0):
        s.ro=np.array(ro,float); f=np.array(tgt,float)-s.ro; f/=np.linalg.norm(f); r=np.cross(f,[0,0,1]); r/=np.linalg.norm(r); u=np.cross(r,f)
        c,q=math.cos(roll),math.sin(roll); s.f=f; s.r=r*c+u*q; s.u=u*c-r*q; s.tx=math.tan(math.radians(fov)/2); s.ty=s.tx*H/W; s.F=W/2/s.tx
    def proj(s,p):
        d=np.asarray(p,float)-s.ro; z=d@s.f; zz=np.where(z>.2,z,.2)
        return W/2+(d@s.r)/zz*s.F, H/2-(d@s.u)/zz*s.F, z, np.linalg.norm(d,axis=-1)
def hexc(*a): return np.array(a,np.float32)
class Scene:
    def __init__(s,**k):
        s.p=P(); s.p.W,s.p.H=W,H; s.p.spp=2; s.k={}; s.lm=None
        d=dict(mode=0,sun=(0,1,.1),sunC=(1,1,1),sunDisc=0,zen=(.1,.2,.4),hor=(.6,.5,.4),glow=(1,.5,.2),cloudCov=.45,cloudD=(.2,.2,.25),cloudL=(1,.8,.6),cloudScale=.16,fogC=(.4,.4,.5),fogD=.0002,fogH=60,fogSun=(.5,.3,.1),
          deep=(.01,.05,.07),scat=(.03,.16,.17),foamC=(.85,.92,.95),sand=(.55,.43,.30),amb=1,ambC=(.4,.45,.55),halfW=60,depthZ=80,openY0=-1e6,openY1=1e6,pillar=(0,0,0),pillarC=(0,0,0),pillarR=20,shoreY=0,landRise=0,waveAmp=1,rim=7,wallGlow=1,starAmt=0)
        d.update(k); s.set(**d)
    def set(s,**k):
        for a,b in k.items():
            if a=='sun': b=np.array(b,float); b=b/np.linalg.norm(b)
            s.k[a]=b; setattr(s.p,a,V(*b) if hasattr(b,'__len__') else b)
    def lightmap(s,arr,x0,y0,x1,y1): s.lm=np.ascontiguousarray(arr,np.float32); s.set(lmx0=x0,lmy0=y0,lmx1=x1,lmy1=y1); s.p.lmH,s.p.lmW=arr.shape[:2]
    def lmat(s,x,y):
        if s.lm is None: return np.zeros((len(x),3),np.float32)
        u=(x-s.p.lmx0)/(s.p.lmx1-s.p.lmx0)*(s.p.lmW-1); v=(y-s.p.lmy0)/(s.p.lmy1-s.p.lmy0)*(s.p.lmH-1); ok=(u>=0)&(v>=0)&(u<s.p.lmW-1)&(v<s.p.lmH-1)
        o=np.zeros((len(x),3),np.float32); o[ok]=s.lm[v[ok].astype(int),u[ok].astype(int)]; return o
    def env(s,cam,t):
        s.cam=cam; s.t=t; p=s.p; p.t=t; p.ro=V(*cam.ro); p.fw=V(*cam.f); p.rt=V(*cam.r); p.up=V(*cam.u); p.tx,p.ty=cam.tx,cam.ty
        s.a=OA.at(t); s.b=OB.at(t); s.out=np.zeros((H,W,3),np.float32); s.dep=np.zeros((H,W),np.float32)
        L.render(C.byref(p),P_(s.a),P_(s.b),P_(s.lm) if s.lm is not None else None,P_(s.out),P_(s.dep)); s.rec=[]; return s
    def pillar(s,H_,R,dens,fire,cc,fc,lean=.35):
        L.pillar.argtypes=[C.c_void_p,fp,fp]+[C.c_float]*4+[fp,fp,C.c_float]; a=hexc(*cc);b=hexc(*fc)
        L.pillar(C.byref(s.p),P_(s.out),P_(s.dep),H_,R,dens,fire,P_(a),P_(b),lean)
    def fog(s,pos,dist):
        d=(pos-s.cam.ro)/np.maximum(dist,1e-3)[:,None]; k=s.k; m=np.clip(d@np.array([s.p.sun.x,s.p.sun.y,s.p.sun.z]),0,1); base=-k['depthZ'] if k['mode']==1 else 0
        c=np.array(k['fogC'])+np.array(k['fogSun'])*(m**4*.5+m**16*.8)[:,None]; avg=.5*(np.exp(-max(s.cam.ro[2]-base,0)/k['fogH'])+np.exp(-np.maximum(pos[:,2]-base,0)/k['fogH']))
        return np.concatenate([c,(1-np.exp(-dist*k['fogD']*avg))[:,None]],1)
    def people(s,pos,frame,size,cols,kb,ks,ka,alpha=1,flip=None,fogscale=1,bias=0):
        pos=np.asarray(pos,float); x,y,z,d=s.cam.proj(pos); px=size*s.cam.F/np.maximum(z,.3); m=(z>.5)&(x>-px*2)&(x<W+px*2)&(y>-px*.5)&(y<H+px*3)&(px>.35)
        n=m.sum(); r=np.zeros((n,RF),np.float32); 
        if n==0: return
        r[:,1]=x[m];r[:,2]=y[m];r[:,3]=d[m]-bias;r[:,4]=px[m];r[:,5]=0 if flip is None else flip[m];r[:,6]=frame[m]; al=np.clip(px[m]/1.2,0,1)*alpha; r[:,7]=al
        for i in range(4): c=np.asarray(cols[i]); r[:,8+3*i:11+3*i]=c[m] if c.ndim==2 else c
        for i,c in enumerate((kb,ks,ka)): c=np.asarray(c); r[:,20+3*i:23+3*i]=c[m] if c.ndim==2 else c
        f=s.fog(pos[m],d[m]); f[:,3]*=fogscale; r[:,29:33]=f; s.rec.append(r)
    def smoke(s,pos,rad,alpha,col,tex=None,ang=None,hz=None,add=False,lightdir=(0,-1),fogscale=1):
        pos=np.asarray(pos,float); x,y,z,d=s.cam.proj(pos); R=rad*s.cam.F/np.maximum(z,.3); m=(z>.6)&(x>-R)&(x<W+R)&(y>-R)&(y<H+R)&(R>.4); n=m.sum()
        if n==0:return
        r=np.zeros((n,RF),np.float32); r[:,0]=3 if add else 1; r[:,1]=x[m];r[:,2]=y[m];r[:,3]=d[m];r[:,4]=R[m];r[:,7]=(alpha[m] if hasattr(alpha,'__len__') else alpha)*np.clip((z[m]-.6)/np.maximum(rad[m] if hasattr(rad,'__len__') else rad,.1),0,1)
        c=np.asarray(col); r[:,8:11]=c[m] if c.ndim==2 else c; r[:,6]=(tex[m]%len(PF)) if tex is not None else 0; r[:,33]=ang[m] if ang is not None else 0; r[:,34]=(rad[m] if hasattr(rad,'__len__') else rad)*.8 if hz is None else hz
        r[:,11]=lightdir[0]; r[:,12]=lightdir[1]; f=s.fog(pos[m],d[m]); f[:,3]*=fogscale; r[:,29:33]=f; s.rec.append(r)
    def shadow(s,pos,vec,wid,alpha,asp):
        pos=np.asarray(pos,float); x,y,z,d=s.cam.proj(pos); x2,y2,z2,_=s.cam.proj(pos+vec); R=wid*s.cam.F/np.maximum(z,.3); m=(z>1)&(z2>1)&(x>-60)&(x<W+60)&(y>-60)&(y<H+60)&(R>.4); n=m.sum()
        if n==0:return
        r=np.zeros((n,RF),np.float32); r[:,0]=2; r[:,1]=x[m];r[:,2]=y[m];r[:,3]=d[m];r[:,4]=R[m];r[:,7]=alpha;r[:,8]=x2[m];r[:,9]=y2[m];r[:,34]=asp; s.rec.insert(0,r); s.nsh=getattr(s,'nsh',0)+n
    def draw(s,sheet):
        if not s.rec: return s.out
        sh=[r for r in s.rec if r[0,0]==2]; ot=[r for r in s.rec if r[0,0]!=2]
        a=[]
        if sh: a.append(np.concatenate(sh))
        if ot: o=np.concatenate(ot); a.append(o[np.argsort(-o[:,3],kind='stable')])
        r=np.ascontiguousarray(np.concatenate(a),np.float32); L.sprites(W,H,P_(s.out),P_(s.dep),P_(r),len(r),sheet.A if sheet else None,P_(sheet.D) if sheet else None,P_(PF),PN); s.rec=[]; return s.out
def film(x):
    x=np.maximum(x,0); return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)
VG=None
def post(img,exp=1,bloom=.10,th=.8,sat=1,gamma=1,lift=(0,0,0),gain=(1,1,1),con=.38):
    global VG
    if VG is None: y,x=np.mgrid[-1:1:H*1j,-1:1:W*1j]; VG=(1-.30*np.clip((x*x*.75+y*y*.55),0,1.3)**1.3)[...,None].astype(np.float32)
    img=img*VG
    x=img*exp; b=np.maximum(x-th,0); b=np.minimum(b,6); s=cv2.resize(b,(W//4,H//4),interpolation=cv2.INTER_AREA); g=sum(cv2.GaussianBlur(s,(0,0),q)*w for q,w in((2,.5),(7,.35),(22,.3)))
    x=x+cv2.resize(g,(W,H),interpolation=cv2.INTER_LINEAR)*bloom*4; x=film(x); l=x@np.array([.3,.59,.11],np.float32); x=l[...,None]+(x-l[...,None])*sat
    x=np.clip(x*np.array(gain,np.float32)+np.array(lift,np.float32),0,1)**(1/2.2/gamma); c=x*x*(3-2*x); x=x*(1-con)+c*con; return x.astype(np.float32)
def save(x,f): Image.fromarray((np.clip(x,0,1)*255+.5).astype(np.uint8)).save(f)
class Out:
    def __init__(s,f,fps=24):
        import subprocess; s.p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(fps),'-i','-','-c:v','libx264','-crf','8','-preset','veryfast','-pix_fmt','yuv444p',f],stdin=subprocess.PIPE)
    def w(s,x): s.p.stdin.write((np.clip(x,0,1)*255+.5).astype(np.uint8).tobytes())
    def end(s): s.p.stdin.close(); s.p.wait()
def smooth(x): x=np.clip(x,0,1); return x*x*(3-2*x)
