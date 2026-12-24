"""코드로 조각하기: 타원 단면 사슬(스플라인)을 매끄럽게 합쳐 동물 몸을 만든다.
좌표: +X 앞, +Y 왼쪽, +Z 위. 단위 m."""
import numpy as np
from numba import njit, prange
from skimage import measure

def catmull(P, sub):
    P = np.asarray(P, float)
    if len(P) == 2:
        t = np.linspace(0, 1, sub + 1)[:, None]
        return P[0] * (1 - t) + P[1] * t
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(Q) - 2):
        p0, p1, p2, p3 = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]
        for t in np.linspace(0, 1, sub, endpoint=False):
            m1 = (p2 - p0) * .5; m2 = (p3 - p1) * .5
            h = t * t * (3 - 2 * t); 
            out.append((2*t**3-3*t*t+1)*p1 + (t**3-2*t*t+t)*m1 + h*p2 + (t**3-t*t)*m2)
    out.append(Q[-2])
    return np.array(out)

@njit(fastmath=True)
def _seg(px, py, pz, s):
    ax, ay, az = s[0], s[1], s[2]
    dx, dy, dz = s[3], s[4], s[5]           # b-a
    L2 = s[6]
    qx, qy, qz = px - ax, py - ay, pz - az
    t = (qx*dx + qy*dy + qz*dz) / L2
    tc = 0. if t < 0 else (1. if t > 1 else t)
    L = np.sqrt(L2)
    w = (t - tc) * L
    cx, cy, cz = qx - t*dx, qy - t*dy, qz - t*dz
    u = cx*s[7] + cy*s[8] + cz*s[9]
    v = cx*s[10] + cy*s[11] + cz*s[12]
    rs = s[13] + (s[16]-s[13])*tc
    rv = (s[14] + (s[17]-s[14])*tc) if v > 0 else (s[15] + (s[18]-s[15])*tc)
    rw = s[19] if t < 0 else s[20]
    n = s[21]
    a = abs(u)/rs; b = abs(v)/rv; c = abs(w)/rw
    if n == 2.:
        k = np.sqrt(a*a + b*b)
    else:
        k = (a**n + b**n)**(1./n)
    k0 = np.sqrt(k*k + c*c)
    if k0 < 1e-6: return -min(rs, rv), tc
    g = np.sqrt((a/rs)**2 + (b/rv)**2 + (c/rw)**2)
    if n != 2.:
        e = np.sqrt(a*a+b*b)
        g = np.sqrt(((a/rs)**2 + (b/rv)**2) * (k/max(e,1e-6))**2 + (c/rw)**2)
    return k0*(k0-1.)/max(g, 1e-9), tc

@njit(fastmath=True)
def _smin(a, b, k):
    if k <= 0: return min(a, b)
    h = max(k - abs(a-b), 0.)/k
    return min(a, b) - h*h*k*.25

@njit(fastmath=True)
def _eval(px, py, pz, S, C, G, tmp):
    ng = G.shape[0]
    for g in range(ng): tmp[g] = 1e3
    for c in range(C.shape[0]):
        if C[c, 10] < 0: continue
        # 경계상자 거리로 건너뛰기
        ex = max(C[c,4]-px, px-C[c,7], 0.); ey = max(C[c,5]-py, py-C[c,8], 0.); ez = max(C[c,6]-pz, pz-C[c,9], 0.)
        lb = np.sqrt(ex*ex+ey*ey+ez*ez); g = int(C[c,2])
        if lb > tmp[g] + C[c,3] + .02: continue
        d = 1e3
        for i in range(int(C[c,0]), int(C[c,1])):
            e, _ = _seg(px, py, pz, S[i])
            if e < d: d = e
        tmp[g] = _smin(tmp[g], d, C[c,3])
    d = tmp[0]
    for g in range(1, ng): d = _smin(d, tmp[g], G[g])
    for c in range(C.shape[0]):
        if C[c, 10] > 0: continue
        e = 1e3
        for i in range(int(C[c,0]), int(C[c,1])):
            q, _ = _seg(px, py, pz, S[i])
            if q < e: e = q
        d = -_smin(-d, e, C[c,3])
    return d

@njit(parallel=True, fastmath=True)
def _grid(o, h, n, S, C, G, coarse, f, band):
    out = np.empty((n[0], n[1], n[2]), np.float32)
    for i in prange(n[0]):
        tmp = np.empty(G.shape[0])
        for j in range(n[1]):
            for k in range(n[2]):
                c = coarse[(i+f//2)//f, (j+f//2)//f, (k+f//2)//f]
                if abs(c) > band: out[i,j,k] = c
                else: out[i,j,k] = _eval(o[0]+i*h, o[1]+j*h, o[2]+k*h, S, C, G, tmp)
    return out

@njit(parallel=True, fastmath=True)
def _pts(P, S, C, G):
    out = np.empty(P.shape[0])
    for i in prange(P.shape[0]):
        out[i] = _eval(P[i,0], P[i,1], P[i,2], S, C, G, np.empty(G.shape[0]))
    return out

@njit(parallel=True, fastmath=True)
def _chains(P, S, C):
    D = np.empty((P.shape[0], C.shape[0]), np.float32); T = np.empty_like(D)
    for i in prange(P.shape[0]):
        for c in range(C.shape[0]):
            d = 1e3; tt = 0.; n0 = int(C[c,0]); n1 = int(C[c,1])
            for s in range(n0, n1):
                e, t = _seg(P[i,0], P[i,1], P[i,2], S[s])
                if e < d: d = e; tt = (s-n0+t)/(n1-n0)
            D[i,c] = d; T[i,c] = tt
    return D, T

class Sculpt:
    def __init__(s): s.segs=[]; s.ch=[]; s.names=[]; s.g=[0.]; s.gn=['body']
    def group(s, name, k): s.g.append(k); s.gn.append(name)
    def tube(s, name, pts, rad, k=.05, grp='body', up=(0,0,1), sub=6, n=2., cut=False, cap=(1.,1.)):
        """pts: Mx3, rad: M개의 (옆, 위, 아래) 또는 (옆, 위) 또는 숫자"""
        R = []
        for r in rad:
            r = np.atleast_1d(np.asarray(r, float))
            R.append([r[0]]*3 if len(r)==1 else ([r[0], r[1], r[1]] if len(r)==2 else r))
        X = catmull(np.hstack([np.asarray(pts, float), np.array(R)]), sub)
        X[:,3:] = np.maximum(X[:,3:], 1e-4)
        i0 = len(s.segs); up = np.asarray(up, float)
        for i in range(len(X)-1):
            a, b = X[i,:3], X[i+1,:3]; d = b-a; L2 = d@d
            if L2 < 1e-12: continue
            t = d/np.sqrt(L2); sd = np.cross(up, t)
            if np.linalg.norm(sd) < 1e-3: sd = np.cross([1,0,0], t)
            sd /= np.linalg.norm(sd); u = np.cross(t, sd)
            ca = X[i,3:].min()*(cap[0] if i==0 else .8); cb = X[i+1,3:].min()*(cap[1] if i==len(X)-2 else .8)
            s.segs.append([*a,*d,L2,*sd,*u,*X[i,3:],*X[i+1,3:],ca,cb,n])
        m = X[:,3:].max(1)[:,None]*1.05
        lo = (X[:,:3]-m).min(0); hi = (X[:,:3]+m).max(0)
        s.ch.append([i0,len(s.segs),s.gn.index(grp),k,*lo,*hi,-1. if cut else 1.]); s.names.append(name)
    def ell(s, name, c, r, k=.05, grp='body', d=(1,0,0), up=(0,0,1), cut=False, n=2.):
        """r=(앞뒤, 옆, 위) 타원체"""
        c = np.asarray(c,float); d = np.asarray(d,float); d/=np.linalg.norm(d); e = 1e-3*r[0]
        i0=len(s.segs); up=np.asarray(up,float); sd=np.cross(up,d); sd/=np.linalg.norm(sd); u=np.cross(d,sd)
        dd = d*2*e
        s.segs.append([*(c-d*e),*dd,dd@dd,*sd,*u,r[1],r[2],r[2],r[1],r[2],r[2],r[0],r[0],n])
        m=max(r)*1.05; s.ch.append([i0,i0+1,s.gn.index(grp),k,*(c-m),*(c+m),-1. if cut else 1.]); s.names.append(name)
    def both(s, fn, name, *a, **kw):
        """좌우 대칭으로 두 번"""
        for sg, sfx in ((1,'.L'),(-1,'.R')):
            q = [np.asarray(a[0],float)*np.array([1,sg,1]), *a[1:]]
            kk = dict(kw)
            for f in ('d','up'):
                if f in kk: kk[f] = np.asarray(kk[f],float)*np.array([1,sg,1])
            if 'grp' in kk and kk['grp'].endswith('*'): kk['grp'] = kk['grp'][:-1]+sfx
            fn(name+sfx, *q, **kk)
    def arrays(s): return np.array(s.segs,float), np.array(s.ch,float), np.array(s.g,float)
    def mesh(s, h, pad=.03, f=6):
        S,C,G = s.arrays(); lo = C[C[:,10]>0,4:7].min(0)-pad; hi = C[C[:,10]>0,7:10].max(0)+pad
        n = np.ceil((hi-lo)/h).astype(int)+1
        nc = (n+f//2)//f+2; H=h*f
        dummy = np.zeros((1,1,1),np.float32)
        gx = _grid(lo,H,nc.astype(np.int64),S,C,G,np.zeros(tuple(nc+1),np.float32),1,1e9)
        vol = _grid(lo,h,n.astype(np.int64),S,C,G,gx,f,H*2.4)
        V,F,_,_ = measure.marching_cubes(vol,0.,spacing=(h,h,h))
        V = V+lo; F=F[:,::-1].copy()
        # 가장 큰 덩어리만
        import trimesh
        cc = trimesh.graph.connected_component_labels(trimesh.Trimesh(V,F,process=False).edges, node_count=len(V))
        big = np.bincount(cc).argmax(); keep = cc==big
        idx = -np.ones(len(V),int); idx[keep]=np.arange(keep.sum()); F = idx[F[keep[F].all(1)]]; V=V[keep]
        a=V[F]; vol6=np.einsum('ij,ij->i',a[:,0],np.cross(a[:,1],a[:,2])).sum()
        if vol6<0: F=F[:,::-1].copy()
        return V, F
    def info(s, P):
        S,C,_ = s.arrays(); return _chains(np.asarray(P,float),S,C)

def simplify(V, F, n):
    import fast_simplification as fs
    if len(F) <= n: return V, F
    v,f = fs.simplify(V.astype(np.float32),F.astype(np.int32),target_count=int(n),agg=4)
    return v.astype(float), f.astype(np.int64)

def vnormals(V,F):
    a=V[F]; fn=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); N=np.zeros_like(V)
    for i in range(3): np.add.at(N,F[:,i],fn)
    return N/np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]

def smooth(V,F,it=4,lam=.5,mu=-.53):
    from scipy.sparse import coo_matrix
    e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); e=np.vstack([e,e[:,::-1]])
    A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(V),)*2).tocsr(); A.data[:]=1
    D=np.asarray(A.sum(1)).ravel(); D[D==0]=1
    for i in range(it):
        for l in (lam,mu): V=V+l*((A@V)/D[:,None]-V)
    return V

def leaf(root, tip, width, normal, prof, cup=.3, thick=.01, nu=26, nv=17, fold=0., curl=0.):
    """귀처럼 얇고 오목한 잎 모양. prof: 길이 방향 폭 비율. 앞면 오목."""
    root=np.asarray(root,float); tip=np.asarray(tip,float); nrm=np.asarray(normal,float)
    L=np.linalg.norm(tip-root); a=(tip-root)/L; nrm=nrm-a*(nrm@a); nrm/=np.linalg.norm(nrm); s=np.cross(nrm,a)
    uu=np.linspace(0,1,nu); w=np.interp(uu,np.linspace(0,1,len(prof)),prof)
    from scipy.interpolate import PchipInterpolator
    w=PchipInterpolator(np.linspace(0,1,len(prof)),prof)(uu)
    vv=np.linspace(-1,1,nv); fr=[]; bk=[]
    for i,u in enumerate(uu):
        for v in vv:
            ang=v*cup*np.pi; R=width/max(cup*np.pi,1e-3)
            x=np.sin(ang)*R*w[i]; y=-(np.cos(ang))*R*w[i]+R*w[i]*np.cos(cup*np.pi)
            c=root+a*u*L - nrm*curl*L*u*u
            p=c+s*x+nrm*(y+fold*width*w[i]*np.sin(v*3)*.2)
            th=thick*(1-.65*abs(v)**3)*(1-.6*u**4)*min(1,w[i]*3)
            nn=nrm*np.cos(ang)-s*np.sin(ang)*-1*0 
            fr.append(p); bk.append(p-nrm*th)
    fr=np.array(fr); bk=np.array(bk); V=np.vstack([fr,bk]); n0=len(fr); F=[]
    I=lambda i,j:i*nv+j
    for i in range(nu-1):
        for j in range(nv-1):
            q=[I(i,j),I(i,j+1),I(i+1,j+1),I(i+1,j)]
            F+=[[q[0],q[2],q[1]],[q[0],q[3],q[2]],[q[0]+n0,q[1]+n0,q[2]+n0],[q[0]+n0,q[2]+n0,q[3]+n0]]
    def rim(a,b): F.extend([[a,b,b+n0],[a,b+n0,a+n0]])
    for j in range(nv-1): rim(I(0,j),I(0,j+1)); rim(I(nu-1,j+1),I(nu-1,j))
    for i in range(nu-1): rim(I(i+1,0),I(i,0)); rim(I(i,nv-1),I(i+1,nv-1))
    F=np.array(F); a=V[F]
    if np.einsum('ij,ij->i',a[:,0]-V.mean(0),np.cross(a[:,1]-V.mean(0),a[:,2]-V.mean(0))).sum()<0: F=F[:,::-1]
    uvq=np.array([(u,v) for u in uu for v in vv]); return V,F,np.vstack([uvq,uvq]),np.r_[np.ones(n0),np.zeros(n0)]

def sphere(c,r,nu=20,nv=28,axis=(1,0,0)):
    """눈알: 축 방향이 극점 → 동공 좌표를 만들기 쉽다"""
    c=np.asarray(c,float); a=np.asarray(axis,float); a/=np.linalg.norm(a); t=np.array([0,0,1.]) if abs(a[2])<.9 else np.array([1.,0,0])
    s=np.cross(t,a); s/=np.linalg.norm(s); u=np.cross(a,s); V=[c+a*r]; P=[0.]
    for i in range(1,nu):
        th=np.pi*(i/nu)**1.35
        for j in range(nv):
            ph=2*np.pi*j/nv; V.append(c+r*(a*np.cos(th)+np.sin(th)*(s*np.cos(ph)+u*np.sin(ph)))); P.append(th)
    V.append(c-a*r); P.append(np.pi); F=[]
    for j in range(nv): F.append([0,1+j,1+(j+1)%nv])
    for i in range(nu-2):
        for j in range(nv):
            q=[1+i*nv+j,1+i*nv+(j+1)%nv,1+(i+1)*nv+(j+1)%nv,1+(i+1)*nv+j]; F+=[[q[0],q[3],q[2]],[q[0],q[2],q[1]]]
    e=len(V)-1
    for j in range(nv): F.append([e,1+(nu-2)*nv+(j+1)%nv,1+(nu-2)*nv+j])
    V=np.array(V);F=np.array(F);x=V[F]-c
    if np.einsum('ij,ij->i',x[:,0],np.cross(x[:,1],x[:,2])).sum()<0:F=F[:,::-1]
    return V,F,np.array(P)

def horn(pts, rad, nv=14, sub=8, rings=0., ringn=0):
    X=catmull(np.hstack([np.asarray(pts,float),np.asarray(rad,float)[:,None]]),sub); V=[];T=[];up=np.array([.13,.97,.2])
    for i in range(len(X)):
        d=X[min(i+1,len(X)-1),:3]-X[max(i-1,0),:3]; d/=np.linalg.norm(d); s=np.cross(up,d); s/=np.linalg.norm(s); u=np.cross(d,s); up=u
        t=i/(len(X)-1); r=max(X[i,3],1e-4)*(1+rings*np.cos(2*np.pi*ringn*t))
        for j in range(nv):
            a=2*np.pi*j/nv; V.append(X[i,:3]+r*(s*np.cos(a)+u*np.sin(a))); T.append(t)
    F=[]
    for i in range(len(X)-1):
        for j in range(nv):
            q=[i*nv+j,i*nv+(j+1)%nv,(i+1)*nv+(j+1)%nv,(i+1)*nv+j]; F+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]
    n=len(V); V+= [X[0,:3],X[-1,:3]]; T+=[0,1]
    for j in range(nv): F.append([n,(j+1)%nv,j]); b=(len(X)-1)*nv; F.append([n+1,b+j,b+(j+1)%nv])
    return np.array(V),np.array(F),np.array(T)
