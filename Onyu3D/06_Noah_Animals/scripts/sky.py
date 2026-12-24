"""뭉게구름 하늘: 3차원 구름 밀도를 광선 추적해 360° 파노라마(EXR)로 굽는다. 블렌더 월드 좌표와 같은 방위."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np; from numba import njit,prange; from species import _h3; from world import SUN
@njit(fastmath=True)
def vn(x,y,z,s):
    i,j,k=int(np.floor(x)),int(np.floor(y)),int(np.floor(z)); fx,fy,fz=x-i,y-j,z-k; fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz)
    a=_h3(i,j,k,s)*(1-fx)+_h3(i+1,j,k,s)*fx; b=_h3(i,j+1,k,s)*(1-fx)+_h3(i+1,j+1,k,s)*fx; c=_h3(i,j,k+1,s)*(1-fx)+_h3(i+1,j,k+1,s)*fx; d=_h3(i,j+1,k+1,s)*(1-fx)+_h3(i+1,j+1,k+1,s)*fx
    return (a*(1-fy)+b*fy)*(1-fz)+(c*(1-fy)+d*fy)*fz
B0,B1=1500.,2900.
@njit(fastmath=True)
def dens(x,y,z,det):
    h=(z-B0)/(B1-B0)
    if h<=0 or h>=1: return 0.
    cov=vn(x/2300.,y/2300.,7.5,11)*.55+vn(x/900.,y/900.,3.5,12)*.45
    prof=min(1.,h/.06)*(1-h)**.55; base=(cov-.590)*3.0+.05-h*.62
    if base<-.42: return 0.
    n=0.;a=.5;f=1/620.
    for o in range(det): v=vn(x*f+o*3.1,y*f,z*f*1.05,20+o); n+=a*(1-abs(2*v-1)*.9 if o>0 else v); a*=.52; f*=2.13
    d=(base+(n-.52)*1.35)*prof
    return max(0.,min(1.,d*3.2))
@njit(parallel=True,fastmath=True)
def render(W,H,e0,e1,S):
    out=np.zeros((H,W,4),np.float32)
    for r in prange(H):
        el=e0+(e1-e0)*(r+.5)/H; ce,se=np.cos(el),np.sin(el)
        for c in range(W):
            az=((c+.5)/W-.5)*2*np.pi; dx,dy,dz=np.cos(az)*ce,np.sin(az)*ce,se; mu=dx*S[0]+dy*S[1]+dz*S[2]
            # 지구 곡률 근사로 지평선 구름까지 거리 유한하게
            R=60000.; b=R*dz; t0=-b+np.sqrt(b*b+2*R*B0); t1=-b+np.sqrt(b*b+2*R*B1); n=int(min(110,56+(t1-t0)/160.)); st=(t1-t0)/n; T=1.; L0=0.;L1=0.;L2=0.; dm=0.;wm=0.
            jit=_h3(r,c,3,5)
            for i in range(n):
                t=t0+(i+jit)*st; x,y=dx*t,dy*t; z=dz*t+t*t/(2*R)*ce*ce; d=dens(x,y,z,6)
                if d>.004:
                    sh=0.
                    for k in range(5): q=60.*(k+.6)*(1+k*.55); sh+=dens(x+S[0]*q,y+S[1]*q,z+S[2]*q,4)*60*(1+k*.55)
                    h=(z-B0)/(B1-B0); sig=.0105; bl=np.exp(-sh*sig)*.75+.25*np.exp(-sh*sig*.22); pw=1-np.exp(-d*9.); ph=.62+.9*max(0.,mu)**6+.55*max(0.,mu)**40; dir_=bl*pw*ph*2.0; am=.46+.40*h
                    a=1-np.exp(-d*sig*st*1.6); L0+=T*a*(1.0*dir_+am*.76); L1+=T*a*(.87*dir_+am*.77); L2+=T*a*(.68*dir_+am*.90); dm+=T*a*t; wm+=T*a; T*=1-a
                    if T<.01: break
            g=max(0.,se); k=np.exp(-g*5.2); k2=np.exp(-g*16.); s0=.105*(1-k)+.40*k; s1=.255*(1-k)+.60*k; s2=.62*(1-k)+.86*k; s0+=k2*.30;s1+=k2*.20;s2+=k2*.02; gl=max(0.,mu)**5*.34+max(0.,mu)**60*.8; s0+=gl*1.0;s1+=gl*.80;s2+=gl*.48
            if wm>0:
                fd=1-np.exp(-(dm/wm)/26000.); fd=fd*.9; L0=L0*(1-fd)+fd*(1-T)*(s0*.55+.46);L1=L1*(1-fd)+fd*(1-T)*(s1*.55+.42);L2=L2*(1-fd)+fd*(1-T)*(s2*.55+.38)
            out[r,c,0]=L0+T*s0;out[r,c,1]=L1+T*s1;out[r,c,2]=L2+T*s2;out[r,c,3]=1-T
    return out
def bake(path,W=6144):
    H=int(W/2*70/180); im=render(W,H,0.,np.radians(70),SUN)[:,:,:3]; full=np.zeros((W//2,W,4),np.float32); full[:,:,3]=1; m=W//4; full[m:m+H,:,:3]=im; full[m+H:,:,:3]=im[-1:]; full[:m,:,:3]=im[0].mean(0)*np.array([.50,.46,.30]); full[m-14:m,:,:3]=im[:1]
    import bpy; i=bpy.data.images.new('SkyBake',W,W//2,float_buffer=True,alpha=False); i.pixels.foreach_set(full.ravel()); i.filepath_raw=path; i.file_format='OPEN_EXR'; i.save(); return full
if __name__=='__main__':
    import time; t=time.time(); f=bake(sys.argv[1],int(sys.argv[2]) if len(sys.argv)>2 else 6144); print('하늘',round(time.time()-t,1),'s'); import cv2
    W=f.shape[1]; v=np.clip(f[W//4-30:W//4+int(W*.12),:,:3][::-1],0,None); v=(v*1.1)/(1+v*.45); cv2.imwrite(sys.argv[1]+'.png',(np.clip(v,0,1)**(1/2.2)*255)[:,:,::-1].astype('u1')[:, W//4:W*7//8])
