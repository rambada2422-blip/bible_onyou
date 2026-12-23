import cv2,numpy as np,subprocess,sys
S='/tmp/claude-0/s/617389588676/scratchpad/'; W,H=1344,562; cv2.setNumThreads(2)
def load(c,a,b):
    v=cv2.VideoCapture(S+f'clips/{c}.mp4'); fr=[]; i=0
    while True:
        ok,f=v.read()
        if not ok or i>=b: break
        if i>=a: fr.append(f)
        i+=1
    return fr
sm=lambda x:(lambda t:t*t*(3-2*t))(np.clip(x,0,1))
yy,xx=np.mgrid[0:768,0:1344].astype(np.float32)
def unfire(fr): # 길 끝의 불기둥을 새벽빛으로 (불기둥은 뒤쪽에 있었으므로, 출 14:19)
    vp=[]
    for f in fr:
        g=f.astype(np.int16); m=((g[...,2]>170)&(g[...,2]-g[...,0]>80)); m[:, :560]=0; m[:,780:]=0; m[320:]=0; r=np.where(m.sum(1)>3)[0]; vp.append(r.max() if len(r) else np.nan)
    vp=np.array(vp,float); i=np.arange(len(vp)); ok=~np.isnan(vp); vp=np.polyval(np.polyfit(i[ok],vp[ok],3),i); out=[]
    for f,v in zip(fr,vp):
        f=f.astype(np.float32); cx=670.; up=np.clip(v-yy,0,400); w=78+up*.42
        M=sm((w-np.abs(xx-cx))/(w*.55))*sm((v+14-yy)/22)
        s=cv2.resize(f,(336,192),interpolation=cv2.INTER_AREA); L=s@np.array([.11,.59,.30],np.float32); L=np.minimum(L,150); L=cv2.GaussianBlur(L,(0,0),20); L=cv2.resize(L,(1344,768),interpolation=cv2.INTER_CUBIC)
        side=(cv2.blur(f[:max(20,int(v*.45)),470:540],(1,1)).mean((0,1))+f[:max(20,int(v*.45)),800:870].mean((0,1)))/2
        sky=np.array([138,142,140],np.float32)*.62+side*.30
        n=cv2.resize(cv2.GaussianBlur(s,(0,0),7),(1344,768)); n=(n@np.array([.11,.59,.30],np.float32)-L)[...,None]*.12
        fill=sky[None,None]*(.75+.25*(L/ max(L[:200,560:780].mean(),1)))[...,None]+n
        o=f*(1-M[...,None])+fill*M[...,None]
        g=np.exp(-((xx-cx)/210)**2-((yy-v+6)/74)**2)+.55*np.exp(-((xx-cx)/75)**2-((yy-v+2)/30)**2)
        o=o+g[...,None]*np.array([84,112,138],np.float32)*(1-o/330)
        # 길과 물벽에 묻은 주황빛 누그러뜨리기
        out.append(np.clip(o,0,255).astype(np.uint8))
    return out
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
def interp(fr,n): # n장으로 부드럽게 늘리기
    K=len(fr)-1; gc={}; fc={}
    def flow(i):
        if i not in fc:
            fc.clear(); a,b=[cv2.cvtColor(cv2.resize(fr[k],(672,384),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY) for k in(i,i+1)]
            fw=dis.calc(a,b,None); bw=dis.calc(b,a,None); fc[i]=[cv2.resize(x,(1344,768))*2 for x in(fw,bw)]
        return fc[i]
    for j in range(n):
        p=j*K/(n-1); i=min(int(p),K-1); t=p-i
        if t<.02: yield fr[i]; continue
        if t>.98: yield fr[i+1]; continue
        fw,bw=flow(i); a=cv2.remap(fr[i],xx-fw[...,0]*t,yy-fw[...,1]*t,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32); b=cv2.remap(fr[i+1],xx-bw[...,0]*(1-t),yy-bw[...,1]*(1-t),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        yield np.clip(a*(1-t)+b*t,0,255).astype(np.uint8)
def crop(f,cx,cy,z): # 중심(원본 px)과 배율
    w=W/z; h=H/z; cx=np.clip(cx,w/2,1344-w/2); cy=np.clip(cy,h/2,768-h/2); M=np.array([[z,0,W/2-cx*z],[0,z,H/2-cy*z]],np.float32); return cv2.warpAffine(f,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
def tone(x,g=1,c=0,sat=1): x=x**(1/g); x=x*(1-c)+x*x*(3-2*x)*c; l=(x@np.array([.11,.59,.30],np.float32))[...,None]; return l+(x-l)*sat
Y,X=np.mgrid[0:H,0:W].astype(np.float32)
def dawn(x,hz,u): # 밤 화면을 새벽빛으로. hz=수평선 높이(px)
    x=x**(1/1.45); l=(x@np.array([.11,.59,.30],np.float32))[...,None]; cool=np.array([1.06,.97,.92],np.float32); warm=np.array([.70,.95,1.22],np.float32); x=x*.62+l*.38*(cool*(1-l)+warm*l)*1.15; x=x*1.12
    if hz is not None:
        g=np.exp(-((Y-hz)/95)**2)*np.exp(-((X-W*.5)/900)**2); x=x+(g[...,None]*np.array([.16,.27,.44],np.float32))*(.55+.35*u)*(1-x*.6); up=np.clip((hz-Y)/hz,0,1)[...,None]; x=x+up*np.array([.17,.12,.13],np.float32)*(.6+.4*u)*(1-x)
    return x
def gold(x,u):
    x=x**(1/1.18); l=(x@np.array([.11,.59,.30],np.float32))[...,None]; w=l*np.array([.60,.93,1.24],np.float32)*1.06; x=x*.34+w*.66
    g=np.clip(1-np.hypot(X-W*.94,(Y-H*.05)*1.2)/(W*.75),0,1)[...,None]; return x+g**1.6*np.array([.20,.42,.66],np.float32)*(.45+.25*u)*(1-x*.7)
SEG={ # 이름:(컷, 시작, 끝 프레임, 출력 초, 역재생, 불기둥 지우기, 구도, 색)
'A3':('c06',0,21,5.0,0,0,lambda u:(300,392-6*u,2.22+.08*u),lambda x,u:(lambda q,l:np.clip(q*.86+l*np.array([1.02,.80,1.0],np.float32)*.34+np.array([.045,.022,.040],np.float32)*(1-Y/H)[...,None],0,1))(tone(x,1.45,.10,1.05),(x**(1/1.45)).mean(2,keepdims=True))),
'A5a':('c06',0,207,15.0,0,0,lambda u:(672,352,1.0+.03*u),lambda x,u:tone(x,1.24,.12,1.06)),
'A5b':('c06',210,361,11.0,0,0,lambda u:(672,400,1.0+.02*u),lambda x,u:tone(x,1.24,.12,1.06)),
'A7a':('c08',0,137,11.0,0,1,lambda u:(672,281+10*u,1.0),lambda x,u:tone(x,1.02,.12,1.04)),
'K1':('c08',4,66,4.5,0,1,lambda u:(690-10*u,585-95*u,1.72-.06*u),lambda x,u:tone(x,1.22,.14,1.04)),
'K2':('c08',66,137,4.5,0,1,lambda u:(1010,400-215*sm(u*1.1),1.72+.22*u),lambda x,u:tone(x,1.10,.14,1.04)),
'A7b':('c08',139,262,10.0,0,0,lambda u:(672,440-159*sm(u*1.5),1.0),lambda x,u:tone(x,1.20,.10,1.04)),
'A7c':('c08',264,361,8.5,0,0,lambda u:(672+20*u,340+12*u,1.0+.07*u),lambda x,u:tone(x,1.12,.10,1.04)),
'A13a':('c06',0,205,8.0,1,0,lambda u:(672,352,1.03-.03*u),lambda x,u:dawn(x,150-20*u,u)),
'A13b':('c06',210,361,6.5,1,0,lambda u:(672,400,1.02),lambda x,u:(lambda q:q+np.exp(-(Y/230)**2)[...,None]*np.array([.10,.19,.32],np.float32)*(1-q*.6))(dawn(x,None,u))),
'A14b':('c08',290,361,6.0,0,0,lambda u:(690,330+8*u,1.10+.07*u),lambda x,u:gold(x,u)),
}
def run(k,only=None):
    c,a,b,d,rev,uf,cr,gr=SEG[k]; fr=load(c,a,b); n=round(d*24)
    if uf: fr=unfire(fr)
    if rev: fr=fr[::-1]
    if only is not None: 
        return [np.clip(gr(crop(fr[int(q*(len(fr)-1))],*cr(q)).astype(np.float32)/255,q),0,1) for q in only]
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-crf','8','-preset','veryfast','-pix_fmt','yuv444p',S+f'clips/{k}.mp4'],stdin=subprocess.PIPE)
    for j,f in enumerate(interp(fr,n)):
        u=j/(n-1); x=np.clip(gr(crop(f,*cr(u)).astype(np.float32)/255,u),0,1)
        if k in('A14b','K2'): x=x[:,::-1]
        p.stdin.write((x*255+.5).astype(np.uint8).tobytes())
    p.stdin.close(); p.wait(); print('DONE',k,n,flush=True)
if __name__=='__main__':
    if sys.argv[1]=='test':
        r=[np.concatenate([cv2.resize(x,(672,281)) for x in run(k,(.05,.5,.97))],1) for k in sys.argv[2].split(',')]; cv2.imwrite(S+'look/ai.png',np.concatenate(r)*255)
    else: [run(k) for k in sys.argv[1].split(',')]
