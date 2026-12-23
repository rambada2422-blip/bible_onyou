from eng import *
PV=dict(woman=1,bundle=1,staff=1,jar=1,plain=1)
def load(names,views):
    sh=Sheet()
    for n in names:
        for v,el in views: sh.add(n,v,2.6,1.0 if n in PV else 1.12,el)
    return sh
CL=np.array([[.52,.44,.33],[.42,.33,.23],[.30,.22,.16],[.58,.52,.42],[.24,.25,.29],[.33,.17,.12],[.20,.23,.30],[.46,.36,.20],[.28,.27,.22],[.62,.58,.50],[.36,.24,.18]],np.float32)
class Crowd:
    # 통로/길을 따라 걷는 사람들
    def __init__(s,n,xr,yr,seed=1,names=('woman','bundle','staff','jar','plain'),jit=1):
        r=np.random.default_rng(seed); s.n=n; s.x=r.uniform(*xr,n); s.y=r.uniform(*yr,n); s.v=r.normal(1.25,.10,n); s.ph=r.random(n); s.var=r.integers(0,len(names),n); s.names=names
        s.size=np.clip(r.normal(1,.05,n),.86,1.12); kid=r.random(n)<.20; s.size[kid]*=r.uniform(.55,.8,kid.sum()); s.flip=(r.random(n)<.5).astype(float)
        s.c2=CL[r.integers(0,len(CL),n)]*r.uniform(.7,1.15,(n,1)); s.c3=CL[r.integers(0,len(CL),n)]*r.uniform(.7,1.2,(n,1)); s.c4=np.array([.40,.28,.17])*r.uniform(.6,1.2,(n,1)); s.c1=np.array([.42,.27,.18])*r.uniform(.8,1.1,(n,1)); s.sw=r.random(n)*6.28; s.r=r
    def frames(s,sh,view,t,rate=1.03):
        b=np.array([sh.ix[(n,view)][0] for n in s.names]); k=((s.ph+t*rate/np.sqrt(s.size))%1*12).astype(int); return b[s.var]+k
