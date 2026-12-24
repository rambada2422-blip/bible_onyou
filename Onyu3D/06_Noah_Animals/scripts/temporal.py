"""깜빡임 줄이기: 앞뒤 프레임을 움직임(옵티컬 플로)대로 옮겨 겹친 뒤, 색이 맞는 곳만 섞는다.
   python scripts/temporal.py 폴더 시작 끝 출력폴더 [반경=2]   (폴더 안의 fNNNN.exr → 출력폴더/fNNNN.png)"""
import sys,os,numpy as np,cv2; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import grade
lg=lambda x:np.log2(np.clip(x,0,40)+.04)
def gray(x): return (np.clip((lg(x)@np.array([.3,.55,.15],'f')+4.7)/8.,0,1)*255).astype('u1')
def flow(a,b):
    d=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setFinestScale(0); d.setVariationalRefinementIterations(5); return d.calc(a,b,None)
def fuse(cur,others):
    """cur: 선형 색, others: [(선형 색, 시간 거리)]"""
    h,w=cur.shape[:2]; yy,xx=np.mgrid[0:h,0:w].astype('f'); gc=gray(cur); lc=lg(cur); s=w/1920; lcb=cv2.GaussianBlur(lc,(0,0),1.3*s); num=lc.copy(); den=np.ones((h,w,1),'f')
    for o,dt in others:
        go=gray(o); f=flow(gc,go); b=flow(go,gc); mx,my=xx+f[...,0],yy+f[...,1]; lo=cv2.remap(lg(o),mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); bk=cv2.remap(b,mx,my,cv2.INTER_LINEAR); e=np.hypot(f[...,0]+bk[...,0],f[...,1]+bk[...,1])
        ins=(mx>=0)&(mx<=w-1)&(my>=0)&(my<=h-1); d=np.abs(cv2.GaussianBlur(lo,(0,0),1.3*s)-lcb).max(2); W=np.exp(-(d/.16)**2)*np.exp(-(e/(1.1*s))**2)*ins*(.9 if dt==1 else .6); W=W[...,None].astype('f'); num+=lo*W; den+=W
    return np.clip(np.exp2(num/den)-.04,0,None)
def main():
    src,a,z,out=sys.argv[1:5]; R=int(sys.argv[5]) if len(sys.argv)>5 else 2; a,z=int(a),int(z); os.makedirs(out,exist_ok=True); C={}
    def get(f):
        p=f'{src}/f{f:04d}.exr'
        if f not in C: C[f]=np.nan_to_num(grade.read(p),nan=0,posinf=40) if os.path.exists(p) else None
        return C[f]
    for f in range(a,z+1):
        q=f'{out}/f{f:04d}.png'
        if os.path.exists(q): continue
        for k in [k for k in C if k<f-R]: C.pop(k)
        c=get(f)
        if c is None: print('원본 없음',f); continue
        o=[(get(f+k),abs(k)) for k in range(-R,R+1) if k and 1<=f+k<=288 and get(f+k) is not None]; v=grade.grade(fuse(c,o)); cv2.imwrite(q,(v[:,:,::-1]*255+np.random.default_rng(f).uniform(-.5,.5,v.shape)+.5).clip(0,255).astype('u1')); print('정리',f,flush=True)
if __name__=='__main__': main()
