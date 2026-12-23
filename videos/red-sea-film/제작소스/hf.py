# 힉스필드 컷 가공: hf.py 입력 시작장 끝장 만들장수 출력 [감마 채도 r g b]  (1470x630 -> 1470x616, 필요하면 부드럽게 늘린다)
import sys,cv2,numpy as np,subprocess
S='/tmp/claude-0/s/617389588676/scratchpad/'; cv2.setNumThreads(1); src,a,b,n,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
g,sat,*rgb=[float(x) for x in sys.argv[6:]] or [1,1]; rgb=np.array((rgb or [1,1,1])[::-1],np.float32)
v=cv2.VideoCapture(S+f'hf/{src}.mp4'); v.set(1,a); fr=[]
while len(fr)<b-a:
    ok,f=v.read()
    if not ok: break
    fr.append(f)
H,W=fr[0].shape[:2]; h2,w2=H//2,W//2; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); fc={}
gray=lambda f:cv2.cvtColor(cv2.resize(f,(w2,h2),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
def flow(i):
    if i not in fc: fc.clear(); p,q=gray(fr[i]),gray(fr[i+1]); fc[i]=[cv2.resize(x,(W,H))*2 for x in(dis.calc(p,q,None),dis.calc(q,p,None))]
    return fc[i]
R=lambda f,mx,my:cv2.remap(f,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
def grade(f):
    x=(np.clip(f.astype(np.float32),0,255)/255)**(1/g)*rgb; l=x.mean(2,keepdims=True); return np.clip((l+(x-l)*sat)*255+.5,0,255).astype(np.uint8)
hh=616; y0=(H-hh)//2; p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{hh}','-r','24','-i','-','-c:v','libx264','-crf','8','-preset','veryfast','-pix_fmt','yuv444p',S+f'clips/{out}.mp4'],stdin=subprocess.PIPE); K=len(fr)-1
for j in range(n):
    q=j*K/(n-1); i=min(int(q),K-1); t=q-i
    if t<.02: f=fr[i]
    elif t>.98: f=fr[i+1]
    else: fw,bw=flow(i); f=R(fr[i],xx-fw[...,0]*t,yy-fw[...,1]*t)*(1-t)+R(fr[i+1],xx-bw[...,0]*(1-t),yy-bw[...,1]*(1-t))*t
    p.stdin.write(grade(f)[y0:y0+hh].tobytes())
p.stdin.close(); p.wait(); print('DONE',out,len(fr),'->',n)
