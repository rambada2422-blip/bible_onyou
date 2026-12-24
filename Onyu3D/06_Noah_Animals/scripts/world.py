"""지형 높이·길·냇물의 수식(배치와 발 접지가 모두 이 함수를 쓴다). 방주 정면은 y=0, 카메라는 -Y 쪽."""
import numpy as np
from species import vnoise,fbm,worley,sstep
CTRL=np.array([(-78,-103),(-46,-96.5),(-20,-92.6),(-6,-91.2),(6,-90.4),(18,-86),(26,-76),(24,-64),(10,-54),(-6,-46),(-11,-35),(-5,-23),(0,-12),(0,-2),(0,14)],float)
STREAM=np.array([(105,-4),(78,-22),(58,-40),(47,-58),(43,-78),(52,-98),(64,-116),(72,-150)],float)
def spline(P,n=60):
    from sculpt import catmull; X=catmull(P,n); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(X,axis=0),axis=1))]; u=np.arange(0,L[-1],.1); return np.stack([np.interp(u,L,X[:,i]) for i in range(X.shape[1])],1),u
PX,PS=spline(CTRL); SX,SS=spline(STREAM); LEN=PS[-1]
from scipy.spatial import cKDTree
_tp=cKDTree(PX); _ts=cKDTree(SX)
def pathdist(x,y): return _tp.query(np.c_[np.ravel(x),np.ravel(y)])[0].reshape(np.shape(x))
def streamdist(x,y): return _ts.query(np.c_[np.ravel(x),np.ravel(y)])[0].reshape(np.shape(x))
def n2(x,y,f,s=0,o=3): x=np.asarray(x,float); P=np.stack([np.ravel(x)*f,np.ravel(y)*f,np.full(x.size,.37+s)],1); return fbm(P,o,s).reshape(x.shape)
RAMP=(-10.5,-.3,1.15) # 경사로 시작 y, 끝 y, 문턱 높이
def ground(x,y):
    x=np.asarray(x,float); y=np.asarray(y,float); d=pathdist(x,y); sd=streamdist(x,y)
    z=1.5*n2(x,y,.017,3,2)+.42*n2(x,y,.055,5,2); far=sstep(110,210,np.hypot(x,y+60)); z=z*(1+1.2*far)
    pm=sstep(9,1.8,d); hp=n2(x,y,.017,3,2)*.75; z=z*(1-pm)+(hp)*pm; z=z-.10*sstep(3.2,1.4,d)
    ark=sstep(24,5,np.maximum(np.abs(x)-68,0)+np.maximum(-y,0)+np.maximum(y-23,0)); z=z*(1-ark)
    z=z-1.35*sstep(6.0,1.2,sd)+.25*sstep(9,6,sd)*sstep(4.5,6,sd); return z
def walkz(x,y):
    z=ground(x,y); r=np.clip((np.asarray(y)-RAMP[0])/(RAMP[1]-RAMP[0]),0,1)*RAMP[2]; on=(np.abs(x)<4)&(np.asarray(y)>RAMP[0]); return np.where(on,np.maximum(z,r),z)
class Path:
    """길 위의 자리: s(호 길이), lat(진행 방향 왼쪽 +)"""
    def at(s,q,lat=0.):
        q=np.asarray(q,float); c=np.clip(q,.2,LEN-.2); g=lambda v:np.stack([np.interp(v,PS,PX[:,i]) for i in (0,1)],-1); a=g(c-.6); b=g(c+.6); d=b-a; yaw=np.arctan2(d[...,1],d[...,0]); p=g(c)+np.stack([-np.sin(yaw),np.cos(yaw)],-1)*np.asarray(lat)[...,None] if np.ndim(lat) else g(c)+np.stack([-np.sin(yaw),np.cos(yaw)],-1)*lat
        return np.concatenate([p,walkz(p[...,0],p[...,1])[...,None]],-1),yaw
def s_near(x,y): return PS[_tp.query([x,y])[1]]
SUN=np.array([-.80,-.40,.47]); SUN=SUN/np.linalg.norm(SUN)
