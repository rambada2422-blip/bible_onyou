import numpy as np,subprocess
from scipy.io import wavfile; from scipy.signal import butter,sosfilt,fftconvolve,resample_poly
S='/tmp/claude-0/s/617389588676/scratchpad/mus/'; SR=48000; T=186; M=T*SR; r=np.random.default_rng(3)
mu=np.load(S+'music.npy'); mu=np.pad(mu,((0,max(0,M-len(mu))),(0,0)))[:M]; fx=np.zeros((M,2),np.float32)
def bp(x,lo,hi,o=2): return sosfilt(butter(o,[lo,hi],'band',fs=SR,output='sos'),x,axis=0)
def lp(x,f,o=2): return sosfilt(butter(o,f,fs=SR,output='sos'),x,axis=0)
def env(L,a,b): t=np.arange(L)/SR; return (np.clip(t/a,0,1)*np.clip((L/SR-t)/b,0,1))[:,None]
def add(x,t,g,a=.4,b=.6): i=int(t*SR); x=x[:M-i]; fx[i:i+len(x)]+=(x*env(len(x),a,b)*g).astype(np.float32)
def nz(d): return r.normal(size=(int(d*SR),2)).astype(np.float32)
def slow(L,f,seed): # 천천히 변하는 크기
    q=np.random.default_rng(seed); k=int(L/SR*f)+4; return np.interp(np.arange(L)/SR*f,np.arange(k),q.random(k))[:,None]
def nm(x): return x/np.sqrt((x**2).mean()+1e-12)*.1
def st(f,a,b,rate): # AI 컷에 들어 있던 바람·물소리를 느리게
    o=S+f'{f}_{a}.wav'; ch=[]; q=rate
    while q<.5: ch.append('atempo=0.5'); q/=.5
    ch.append(f'atempo={q:.4f}'); subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-to',str(b),'-i',S+f'{f}.wav','-af',','.join(ch),o],check=True); return wavfile.read(o)[1].astype(np.float32)/32768
# 바람
for t,d,g in((0,20.5,.25),(34.5,17.5,.35),(51.5,15.5,.6),(148,38,.10)): x=nz(d); add(nm(bp(x,160,700)*(.3+slow(len(x),.6,int(t)))**2),t,g,1.5,1.5)
# 잔잔한 파도
for t,d,g in((7.5,13,.45),(147,14.5,.6)): x=nz(d); L=len(x); w=(.5+.5*np.sin(np.arange(L)/SR*2*np.pi/4.6-1))[:,None]**2; add(nm(bp(x,250,3800,1)*(.15+w)),t,g,1.2,1.5)
# 말발굽과 바퀴
def hoof(d,n,rate,g,t0,dens=1):
    L=int(d*SR); o=np.zeros((L+SR,2),np.float32); k=int(.14*SR); tt=np.arange(k)/SR
    for h in range(n):
        f=r.uniform(58,105); ph=r.random(); rr=rate*r.uniform(.94,1.06); pan=r.uniform(.15,.85); lv=r.uniform(.25,1); th=np.sin(2*np.pi*f*tt*(1-tt*1.6))*np.exp(-tt/.030)+lp(r.normal(size=k),1300)*np.exp(-tt/.012)*.9
        for c in range(int(d*rr)+1):
            for q in(0,.13,.24,.50):
                i=int((c+ph+q)/rr*SR); 
                if 0<=i<L: a=lv*r.uniform(.6,1.1); o[i:i+k,0]+=th*a*(1-pan); o[i:i+k,1]+=th*a*pan
    x=nm(o[:L])+nm(lp(nz(d)[:L],140))*.45+nm(bp(nz(d)[:L],300,1500)*(.5+slow(L,5,9)))*.13; add(x,t0,g,1.2,.5)
hoof(15,26,1.75,1.05,19.7); hoof(8.7,22,1.1,.75,125)
# 불기둥
x=nz(12.4); L=len(x); cr=np.zeros(L); i=r.integers(0,L-900,420); 
for a in i: cr[a:a+700]+=np.exp(-np.arange(700)/90)*r.normal(size=700)*r.uniform(.2,1)
add(nm(lp(x,260)*(.6+slow(L,3,5)))*.9+nm(bp(np.stack([cr,cr[::-1]],1),900,6000))*.22,39.4,.75,.8,1.2)
# 바다가 갈라짐 / 물벽 / 되돌아옴
add(st('c06',0,8.65,8.65/15),51.5,1.25,.8,.3); add(st('c06',8.75,15.05,6.3/11),66.4,1.7,.1,1.0)
for t,d,g in((55,22.5,.9),(133.4,13.5,1.25)): x=nz(d); add(nm(lp(x,95))*np.linspace(.4,1,len(x))[:,None]**1.2,t,g,1.5,1.6)
a=st('c08',0,5.7,.52); b=st('c08',5.8,10.9,.51); c=st('c08',11,15,.47)
add(a,77.3,2.3,.6,.6); add(a,88.3,2.0,.5,.6); add(b,97.4,2.3,.5,.6); add(a[:int(9.3*SR)],107.4,2.0,.5,.6); add(c,116.4,2.2,.4,.6)
x=nz(48.5); add(nm(bp(x,220,2600,1)*(.55+.5*slow(len(x),.5,8))),77.2,.36,.8,1); x=nz(9); add(nm(bp(x,180,2400,1)),125,.5,.4,.3)
add(st('c06',8.75,15.05,.95),133.3,2.0,.15,.4); add(st('c06',1.5,8.6,.86),139.7,1.8,.4,1.4); x=nz(8.5); add(nm(bp(x,200,5000,1))*np.exp(-np.arange(len(x))/SR/4)[:,None],135.5,1.2,.25,2.5)
fx=np.tanh(fx*1.4)/1.4; mix=mu*.80+fx*.95
# 끝맺음
t=np.arange(M)/SR; mix*=np.clip((185.2-t)/2.6,0,1)[:,None]*np.clip(t/.3,0,1)[:,None]; mix=np.tanh(mix*1.05); wavfile.write(S+'mix0.wav',SR,(np.clip(mix,-1,1)*32000).astype(np.int16))
subprocess.run(['ffmpeg','-v','error','-y','-i',S+'mix0.wav','-af','alimiter=limit=0.8:level=disabled,loudnorm=I=-16:TP=-1.5:LRA=14','-ar','48000',S+'mix.wav'],check=True)
db=lambda q:[int(20*np.log10(np.sqrt((q[int(i*SR):int((i+6)*SR)]**2).mean())+1e-6)) for i in range(0,180,6)]; print('음악',db(mu*.8)); print('효과',db(fx*.95))
