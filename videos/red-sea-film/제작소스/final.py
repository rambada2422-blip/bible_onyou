import cv2,numpy as np,subprocess,sys,os
from PIL import Image,ImageDraw,ImageFont
S='/tmp/claude-0/s/617389588676/scratchpad/'; cv2.setNumThreads(1); FPS=24; TOT=185.0; OW,OH,PH=1920,1080,804; BAR=(OH-PH)//2
F=lambda w,s:ImageFont.truetype(f'/usr/share/fonts/truetype/nanum/NanumMyeongjo{w}.ttf',s)
# (클립, 시작, 끝, 클립 안 시작, 들어올 때 겹침 초)
EDL=[('S1',8,20,0,0),('S2a',20,27,0,0),('S2b',27,34.5,0,0),('A3',34.5,39.5,0,0),('S3',39.5,51.5,0,0),('A5a',51.5,66.5,0,0),('A5b',66.5,77.5,0,0),('A7a',77.5,88.5,0,0),('K1',88.5,93,0,0),('K2',93,97.5,0,0),('A7b',97.5,107.5,0,0),('S4a',107.5,116.5,0,0),('A7c',116.5,125,0,0),('S6',125,133.5,0,0),('A13b',133.5,140,0,0),('A13a',140,148,0,0),('S7a',147,155.3,0,1.0),('A14b',155,161,0,.3),('S7c',161,176,0,0)]
CAP=[(9.4,14.6,'그들 앞을 바다가 가로막았습니다.','출애굽기 14:2'),(20.8,26.6,'그때 애굽 왕이 병거와 군대를 이끌고','출애굽기 14:6–7'),(27.4,33.9,'이스라엘을 잡으러 쫓아왔습니다.','출애굽기 14:8–9'),
(34.7,39.4,'앞은 바다, 뒤는 군대. 백성은 두려워 하나님께 부르짖었습니다.','출애굽기 14:10'),(40.5,45.6,'앞서가던 구름 기둥이 백성의 뒤로 옮겨 가','출애굽기 14:19'),(46.0,51.1,'밤새 두 진영 사이를 막고, 백성 쪽을 밝혀 주었습니다.','출애굽기 14:20, 24'),
(52.6,57.6,'하나님의 말씀대로 모세가 바다를 향해 손을 뻗자','출애굽기 14:16, 21'),(58.4,65.4,'하나님이 밤새 큰 동풍을 보내셨고, 바다가 갈라졌습니다.','출애굽기 14:21'),
(78.6,83.0,'양쪽에는 물이 벽처럼 서 있었고','출애굽기 14:22'),(83.4,88.1,'백성은 그 사이, 마른땅을 걸었습니다.','출애굽기 14:22'),(98.6,104.6,'아이도, 노인도, 양 떼와 소 떼도.','출애굽기 10:9, 12:37–38'),(108.6,115.4,'그 많은 백성이 모두 그 길로 건너갔습니다.','출애굽기 14:22, 29'),
(125.5,128.7,'애굽 군대도 바다 사이로 뒤따라왔지만','출애굽기 14:23'),(128.9,133.3,'하나님이 혼란에 빠뜨리시니, 바퀴가 빠져 달리기 어려웠습니다.','출애굽기 14:24–25'),(134.4,139.6,'날이 밝아 올 때, 하나님의 말씀대로 모세가 다시 손을 뻗자','출애굽기 14:26–27'),(140.6,146.6,'바다가 제자리로 돌아와, 뒤쫓던 군대를 덮었습니다.','출애굽기 14:27–28'),
(148.6,154.4,'이스라엘 백성은 마른땅을 지나, 바다 건너편에 섰습니다.','출애굽기 14:29–30'),(155.2,160.9,'그 큰일을 본 백성은 하나님을 경외하고, 하나님과 모세를 믿었습니다.','출애굽기 14:31'),(162.4,167.6,'모세와 온 백성이 노래했고, 여인들은 소고를 들고 춤추었습니다.','출애굽기 15:1, 20'),(168.4,175.2,'우리를 구원하신 하나님이 우리의 힘이라고, 목소리 높여 찬양했습니다.','출애굽기 15:2')]
CARD=[(.7,4.7,[('애굽을 떠나온 이스라엘 백성,','Bold',58,-70),('아이들을 빼고도 장정만 육십만 명쯤이었습니다.','Bold',58,14),('출애굽기 12:37','',30,110)]),(5.2,8.0,[('홍 해','ExtraBold',150,-60),('출애굽기 14–15장','',34,95)]),
(177.2,184.4,[('그날, 하나님이 이스라엘을 구원하셨습니다.','Bold',64,-40),('출애굽기 14:30','',34,62)]),(180.2,184.4,[('AI로 만든 영상(Canva)과 컴퓨터그래픽으로 꾸민 장면입니다   ·   음악: 창작곡','',22,420)])]
def text(img_lines,h):
    im=Image.new('RGBA',(OW,h),(0,0,0,0)); d=ImageDraw.Draw(im)
    for t,w,s,y,c in img_lines: f=F(w,s); b=d.textbbox((0,0),t,font=f); d.text(((OW-(b[2]-b[0]))/2-b[0],y),t,font=f,fill=c)
    a=np.asarray(im).astype(np.float32)/255; return a[...,2::-1]*a[...,3:],a[...,3:]
C1=(240,234,220,255); C2=(196,182,150,255)
CAPI=[text([(t,'Bold',45,16,C1),(r,'',25,82,C2)],BAR) for _,_,t,r in CAP]; CARDI=[text([(t,w,s,OH//2+y-s//2,C1 if s>36 else C2) for t,w,s,y in l],OH) for _,_,l in CARD]
fa=lambda t,a,b,q=.5:float(np.clip(min((t-a)/q,(b-t)/q),0,1))
class Clip:
    def __init__(s,n): s.v=cv2.VideoCapture(S+f'clips/{n}.mp4'); s.n=int(s.v.get(7)); s.i=-1; s.f=None; assert s.n>0,n
    def at(s,k):
        k=min(max(k,0),s.n-1)
        if k<s.i or k>s.i+60: s.v.set(1,k); s.i=k-1
        while s.i<k: ok,f=s.v.read(); assert ok; s.f=f; s.i+=1
        return s.f
def pic(t,cl):
    o=None
    for n,a,b,off,x in EDL:
        if a-1e-6<=t<b-1e-6:
            if n not in cl: cl[n]=Clip(n)
            f=cl[n].at(int(round((t-a+off)*FPS))).astype(np.float32); o=f if o is None or x==0 or t>=a+x else o*(1-(t-a)/x)+f*((t-a)/x)
    return o
rg=np.random.default_rng(0); GR=[cv2.GaussianBlur(rg.normal(size=(PH,OW)).astype(np.float32),(0,0),.8)*5.2 for _ in range(6)]
def frame(j,cl):
    t=j/FPS; c=np.zeros((OH,OW,3),np.float32); p=pic(t,cl)
    if p is not None:
        q=cv2.resize(p,(OW,PH),interpolation=cv2.INTER_LANCZOS4); q=q+(q-cv2.GaussianBlur(q,(0,0),1.6))*.45
        l=q.mean(2,keepdims=True)/255; q=q+GR[(j*7)%6][...,None]*(.35+.9*np.clip(l*(1-l)*4,0,1)); k=min(np.clip((t-8)/1.6,0,1),np.clip((176-t)/1.6,0,1)); c[BAR:BAR+PH]=np.clip(q,0,255)*k
    for (a,b,_,_),(rgb,al) in zip(CAP,CAPI):
        if a<=t<b: k=fa(t,a,b); y=BAR+PH; c[y:]=c[y:]*(1-al*k)+rgb*255*k
    for (a,b,_),(rgb,al) in zip(CARD,CARDI):
        if a<=t<b: k=fa(t,a,b,.8); c=c*(1-al*k)+rgb*255*k
    return np.clip(c,0,255).astype(np.uint8)
if __name__=='__main__':
    if sys.argv[1]=='test': 
        cl={}; r=[cv2.resize(frame(int(float(x)*FPS),cl),(960,540),interpolation=cv2.INTER_AREA) for x in sys.argv[2].split(',')]; r+= [np.zeros_like(r[0])]*(len(r)%2); cv2.imwrite(S+'look/fin.png',np.concatenate([np.concatenate(r[i:i+2],1) for i in range(0,len(r),2)])); sys.exit()
    k,K=int(sys.argv[1]),int(sys.argv[2]); N=int(TOT*FPS); a,b=N*k//K,N*(k+1)//K; cl={}
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{OW}x{OH}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','18','-preset','medium','-threads','2','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv',S+f'clips/part{k}.mp4'],stdin=subprocess.PIPE)
    for j in range(a,b): p.stdin.write(frame(j,cl).tobytes())
    p.stdin.close(); print('DONE part',k,p.wait())
