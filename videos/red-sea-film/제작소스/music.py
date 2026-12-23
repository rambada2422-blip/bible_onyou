import numpy as np,pretty_midi as pm,subprocess,sys,os
from scipy.io import wavfile; from scipy.signal import fftconvolve,butter,sosfilt
from concurrent.futures import ThreadPoolExecutor
S='/tmp/claude-0/s/617389588676/scratchpad/mus/'; SR=48000; TOT=186.0
N={n:i for i,n in enumerate(['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'])}; N['Bb']=10; N['Eb']=3; N['Ab']=8
def m(s): return N[s[:-1]]+12*(int(s[-1])+1)
TR={}
def tr(name,prog,gain,pan=0,wet=.3,drum=False): TR[name]=dict(prog=prog,gain=gain,pan=pan,wet=wet,drum=drum,notes=[],env=[])
def n(t,name,p,d,v): # t 초, d 초
    p=m(p) if isinstance(p,str) else p; TR[name]['notes'].append((t,p,d,int(np.clip(v,1,127))))
for a in [('vln',48,.95,-.35,.38),('vln2',49,.8,-.1,.4),('vla',48,.7,.2,.38),('vc',42,.8,.35,.3),('cb',43,.95,.4,.25),('low',48,.8,.2,.3),('trem',44,.75,0,.35),('choir',52,1.1,0,.6),('ooh',53,.8,0,.6),('horn',60,.95,-.3,.45),('brass',61,.7,.25,.4),('tbn',57,.75,.35,.4),('tuba',58,.7,.3,.3),('timp',47,1.2,.05,.4),('taiko',116,1.25,0,.35),('harp',46,.8,-.5,.45),('eng',69,.95,.1,.5),('flute',73,.7,-.2,.5),('pno',0,.75,0,.5),('bell',14,.5,.2,.6),('pad',89,.5,0,.5)]: tr(*a)
tr('kit',0,.8,0,.4,True)
CH={'D':'D A D F#','Dm':'D A D F','A/C#':'C# A C# E','Bm':'B F# B D','G':'G D G B','D/F#':'F# A D F#','Asus':'A E A D','A':'A E A C#','Bb':'Bb F Bb D','C':'C G C E','Gm':'G D G Bb','F':'F C F A','Em':'E B E G','A7':'A E G C#'}
def voic(c,base=3):
    q=CH[c].split(); r=m(q[0]+'2'); out=[r]; 
    for x in q[1:]:
        k=N[x]+12*(base+1); 
        while k<=out[-1]: k+=12
        out.append(k)
    return out
def chord(t,c,d,v,parts=('vln2','vla','vc','cb'),up=0):
    q=voic(c); 
    if 'cb' in parts: n(t,'cb',q[0]-12 if q[0]>=40 else q[0],d,v)
    if 'vc' in parts: n(t,'vc',q[0],d,v*.95); n(t,'vc',q[1]-12 if q[1]>57 else q[1],d,v*.7)
    if 'vla' in parts: [n(t,'vla',x,d,v*.85) for x in q[1:3]]
    if 'vln2' in parts: [n(t,'vln2',x+12,d,v*.8) for x in q[2:]]
    if 'choir' in parts: [n(t,'choir',x+up,d,v) for x in q[1:]]; n(t,'choir',q[2]+12+up,d,v*.8)
    if 'ooh' in parts: [n(t,'ooh',x+12,d,v) for x in q[1:]]
    if 'horn' in parts: [n(t,'horn',x,d,v*.9) for x in q[1:3]]
    if 'brass' in parts: [n(t,'brass',x,d,v*.9) for x in q[1:]]
    if 'tbn' in parts: n(t,'tbn',q[0]+12,d,v); n(t,'tbn',q[1],d,v*.9)
    if 'tuba' in parts: n(t,'tuba',q[0],d,v)
    if 'low' in parts: n(t,'low',q[0],d,v); n(t,'low',q[0]+7,d,v*.8)
THEME=[('A4',1.5),('D5',.5),('F#5',2), ('E5',1.5),('D5',.5),('C#5',1),('A4',1), ('D5',1.5),('F#5',.5),('B5',2), ('A5',1),('G5',1),('F#5',.5),('E5',.5),('D5',1), ('A5',3),('F#5',1), ('B5',1.5),('A5',.5),('G5',1),('E5',1), ('F#5',1),('E5',3), ('D5',4)]
HARM=['D','A/C#','Bm','G','D/F#','G','Asus','D']
def melody(t,seq,beat,insts,v,stop=1e9,tr_=0):
    for p,b in seq:
        if t>=stop: break
        for i,o,g in insts: n(t,i,m(p)+o+tr_,b*beat*1.03,v*g)
        t+=b*beat
    return t
# 0-8 어둠
for t,c,d in((0,'Dm',8.4),): n(t,'cb','D1',d,55); n(t,'low','D2',d,45); n(t+1.5,'ooh','D4',6.5,42); n(t+4,'ooh','A3',4.2,40)
n(1,'timp','D2',1,45); n(4.4,'timp','D2',1,40)
# 8-20 바닷가: 단조 노래 (쓸쓸한 목관)
b=1.0; t0=8
for i,c in enumerate(['Dm','Bb','Gm','A']): chord(t0+i*3,c,3.15,50 if i<3 else 58,('vln2','vla','vc','cb'))
mel=[('A4',1.5),('D5',1),('F5',.5),('E5',.75),('D5',.25+1),('Bb4',1),('D5',1.5),('C5',.5),('Bb4',1),('A4',3)]
melody(t0+.0,mel,b,[('eng',0,1)],78)
for i in range(4): [n(t0+i*3+j*.5,'harp',voic(['Dm','Bb','Gm','A'][i])[j%4]+(12 if j>3 else 0),1.5,46) for j in range(6)]
# 20-34.5 추격
bt=60/138; t0=20
prog=['Dm','Dm','Bb','C','Dm','Dm','Gm','A']; bars=8; barl=14.5/8
for k in range(bars):
    c=prog[k]; r=voic(c)[0]; e=barl/8; T=t0+k*barl; v=70+k*5
    for j in range(8):
        n(T+j*e,'vc',r+(12 if j in(3,6) else 0),e*.8,v+(18 if j%4==0 else 0)); n(T+j*e,'cb',r,e*.8,v+(14 if j%4==0 else 0)); n(T+j*e,'low',r+12,e*.7,v*.8)
        if j in(0,3,6): n(T+j*e,'taiko',45 if j else 41,.5,v+25)
        else: n(T+j*e,'taiko',50,.3,v-18)
    n(T,'timp','D2',.8,v+15); 
    if k>=1: chord(T,c,barl*.95,v*.85,('tbn','horn','trem')); q=voic(c); [n(T,'trem',x+12,barl,v*.75) for x in q[1:]]
    if k%2==1: n(T+e*6,'brass',voic(c)[2],e*1.8,v+10); n(T+e*6,'brass',voic(c)[3],e*1.8,v+6)
mel2=[('D4',2),('F4',1),('E4',1),('D4',2),('A4',2),('Bb4',2),('A4',1),('G4',1),('A4',4)]
melody(t0+barl*2,mel2,barl*6/16,[('horn',0,1),('tbn',-12,.8)],100)
n(34.3,'timp','D2',1.5,115); n(34.3,'taiko',38,1.5,120)
# 34.5-39.5 두려움
for p in('A4','Bb4','E5'): n(34.6,'trem',p,5,62)
n(34.6,'cb','D1',5,62); 
for t in(35.2,35.55,36.7,37.05,38.2,38.55): n(t,'taiko',40,.5,62)
# 39.5-51.5 기둥
t0=39.5
for i,c in enumerate(['Bb','F','C','Dm']):
    chord(t0+i*3,c,3.2,54+i*7,('vln2','vla','cb','vc','choir')); q=voic(c); [n(t0+i*3+j*.25,'harp',q[1+j%3]+12*(1+j//3%3),1.2,48+i*4) for j in range(12)]
melody(t0,[('D5',2),('F5',1),('A5',2),('G5',1),('E5',1.5),('G5',1.5),('F5',1.5),('E5',.5),('D5',1)],1.0,[('vln',0,.9),('flute',0,.6)],66)
n(t0,'timp','Bb1',3,70); n(t0,'bell','D5',4,50)
# 51.5-66.5 손을 내밀다: 쌓아 올림
t0=51.5; prog=['Dm','Dm','Bb','Bb','F','C','Gm','A']; L=15/8
for k,c in enumerate(prog):
    T=t0+k*L; v=46+k*9; q=voic(c); e=L/8
    for j in range(8): n(T+j*e,'vln2',[q[1],q[2],q[3],q[2]][j%4]+12,e*1.1,v*.9); n(T+j*e,'vla',[q[1],q[2],q[3],q[2]][j%4],e*1.1,v*.8)
    n(T,'cb',q[0]-12 if q[0]>=40 else q[0],L*1.05,v); n(T,'low',q[0],L*1.05,v)
    if k>=2: chord(T,c,L*1.05,v*.85,('choir',))
    if k>=4: chord(T,c,L*1.05,v*.85,('horn','tbn'))
    if k>=4: n(T,'taiko',41,1,v+15); n(T+L/2,'taiko',43,1,v)
    if k>=6: [n(T+L/4*j,'taiko',41+j,.5,v+j*3) for j in(1,3)]
melody(t0,[('D5',2),('E5',1),('F5',1),('G5',2),('F5',2),('A5',2),('G5',2),('Bb5',2),('C#6',2)],L/2,[('vln',0,1),('horn',-12,.7)],82)
for j in range(48): n(62.7+j*.08,'timp','A1',.12,30+j*1.9)
n(64.6,'kit',55,1.9,70)
# 66.5-77.5 절정: 바다가 갈라진 길 (D장조)
def tutti(t0,beat,seq,harm,v,stop=1e9,ins=(('vln',0,1),('vln',12,.55),('horn',-12,.95),('brass',0,.55)),parts=('vln2','vla','vc','cb','choir','tbn','tuba','horn'),drum=True):
    melody(t0,seq,beat,ins,v,stop)
    for i,c in enumerate(harm):
        T=t0+i*4*beat
        if T>=stop-.2: break
        d=min(4*beat*1.03,stop-T); chord(T,c,d,v*.82,parts)
        if drum: n(T,'timp',m(CH[c].split()[0]+'2'),1.2,v+4); n(T,'taiko',41,1.2,v+4); n(T+3*beat,'timp',m(CH[c].split()[0]+'2'),.6,v*.7); n(T+3.5*beat,'timp',m(CH[c].split()[0]+'2'),.6,v*.8)
n(66.5,'kit',49,3,118); n(66.5,'kit',57,3,105); n(66.5,'bell','D5',5,80)
bt=11/16; tutti(66.5,bt,THEME[:14],HARM[:4],112)
# 77.5-88.5 물벽 사이 행렬: 넓고 낮게
b2=11/16; t0=77.5; chord(t0,'D/F#',b2*4,70,('vln2','vla','vc','cb','choir')); chord(t0+4*b2,'G',b2*4,72,('vln2','vla','vc','cb','choir')); chord(t0+8*b2,'Asus',b2*4,74,('vln2','vla','vc','cb','choir')); chord(t0+12*b2,'D',b2*4,64,('vln2','vla','vc','cb','choir'))
melody(t0,THEME[14:],b2,[('vln',0,.9),('horn',-12,.75)],84); n(t0,'timp','F#2' if 0 else 'D2',1.5,62)
# 88.5-97.5 / 97.5-107.5 걸음: 부드러운 걸음 맥박
def walk(t0,L,harm,v):
    k=len(harm); d=L/k
    for i,c in enumerate(harm):
        T=t0+i*d; q=voic(c); chord(T,c,d*1.04,v,('vla','vc','cb','ooh')); [n(T+j*d/6,'harp',[q[1],q[2],q[3],q[2]+12,q[3],q[2]][j]+(0),1.2,v*.95) for j in range(6)]; n(T,'taiko',41,1,v*.75); n(T+d/2,'taiko',45,1,v*.5)
walk(88.5,9,['Bm','G','D','A'],58); melody(88.5,[('F#4',1.5),('G4',.5),('A4',1),('B4',3),('A4',1.5),('F#4',1.5),('E4',2)],9/11,[('vc',0,1),('horn',0,.6)],80)
walk(97.5,10,['Bm','G','D/F#','Asus'],54); melody(97.5,[('D5',1.5),('C#5',.5),('B4',1),('G4',2),('B4',1),('A4',2),('D5',1),('E5',3)],10/12,[('eng',0,.8),('flute',12,.6)],78)
# 107.5-116.5 하늘에서 본 행렬: 주제 다시 크게
n(107.5,'kit',49,3,95); b3=9/16; tutti(107.5,b3,THEME[:14],HARM[:4],100)
# 116.5-125 소녀: 피아노 독주
melody(116.5,[('A4',1.5),('D5',.5),('F#5',2),('E5',1.5),('D5',.5),('C#5',1),('B4',1),('A4',2)],.85,[('pno',0,1),('pno',12,.5)],64); 
for i,c in enumerate(['D','A/C#','G']): chord(116.5+i*2.85,c,2.9,40,('vln2','ooh','cb'))
# 125-133.5 병거가 들어옴
t0=125; e=8.5/40
for j in range(40):
    r=[38,38,39,36][j//10]; a=j%5==0; n(t0+j*e,'cb',r-12 if r-12>=24 else r,e*.8,72+j*.7+(18 if a else 0)); n(t0+j*e,'vc',r,e*.8,68+j*.7+(16 if a else 0)); n(t0+j*e,'low',r+12,e*.7,58+j*.6)
    if a or j%5==3: n(t0+j*e,'taiko',41 if a else 46,.6,82+j*.8)
for i,(c,v) in enumerate((('Dm',66),('Dm',76),('Bb',86),('A7',98))): q=voic(c); [n(t0+i*2.125,'trem',x+12,2.2,v*.8) for x in q[1:]]; chord(t0+i*2.125,c,2.1,v*.8,('tbn','tuba'))
melody(t0+2.125,[('D4',1),('Eb4',1),('D4',1),('F4',1),('E4',2)],1.06,[('horn',0,1),('horn',-12,.8)],95)
# 133.5-148 물이 되돌아옴
for j in range(26): n(133.5+j*.08,'timp','D2',.12,60+j*2.2)
n(135.7,'kit',49,3,120); n(135.7,'kit',57,3,115); n(135.7,'taiko',36,2,125); n(135.7,'timp','D2',2,122)
for i,(c,v) in enumerate((('Dm',112),('Bb',108),('Gm',102),('A',92),('Dm',70))):
    T=135.7+i*2.2; chord(T,c,2.3 if i<4 else 3.6,v*.85,('vln2','vla','vc','cb','choir','tbn','tuba','horn')); n(T,'timp',m({'Dm':'D2','Bb':'Bb1','Gm':'G2','A':'A1'}[c]),1.5,v); 
    for j in range(8): n(T+j*.275,'vln',voic(c)[3]+12-[0,1,3,5,7,8,10,12][j]%12,.3,v*.7)
    if i<4: n(T+1.1,'taiko',41,1,v); n(T+1.65,'taiko',43,1,v*.8)
# 148-155 고요
n(147.8,'cb','D2',7.6,46); n(148,'vln','A5',7.2,40); n(148,'vln2','D5',7.2,38); n(148.4,'vla','F#4',6.8,38)
melody(148.8,[('A3',1.5),('D4',.5),('F#4',3),('E4',1.5)],.95,[('horn',0,1)],62); n(148.8,'harp','D3',3,44); n(151.3,'harp','A3',3,42); n(153,'harp','D4',3,44)
# 155-161 벅차오름
for i,c in enumerate(['G','D/F#','Em','A7']): T=155+i*1.5; chord(T,c,1.56,56+i*11,('vln2','vla','vc','cb','choir')+(('horn',) if i>1 else ())); q=voic(c); [n(T+j*.1875,'harp',q[1+j%3]+12*(j//3),.8,50+i*6) for j in range(8)]
melody(155,[('B4',1),('D5',1),('A4',1),('F#5',1),('G5',1),('B5',1),('A5',1),('C#6',1)],.75,[('vln',0,1),('flute',0,.5)],80)
for j in range(24): n(159.1+j*.08,'timp','A1',.12,34+j*3)
# 161-178 감격: 전체 합주
n(161,'kit',49,3,122); n(161,'kit',57,3,112); n(161,'bell','D5',5,90); b4=17/32*1.0
tutti(161,b4,THEME[:14]+THEME[14:],HARM,116,ins=(('vln',0,1),('vln',12,.65),('horn',-12,1),('brass',0,.6),('choir',0,.8)))
for i in range(8): n(161+i*4*b4,'bell',['D5','E5','F#5','G5','A5','B5','E5','D5'][i],3,74)
for j in range(20): n(173.9+j*.08,'timp','A1',.12,50+j*3)
n(175.9,'kit',49,3,112)
# 끝 화음
E0=178; [n(175.9,i,p,8.2,v) for i,p,v in(('vln','D6',80),('vln','A5',78),('vln2','F#5',76),('vla','A4',74),('vc','D3',80),('cb','D2',84),('choir','D4',84),('choir','F#4',80),('choir','A4',80),('choir','D5',76),('horn','D4',76),('horn','A3',76),('tuba','D2',74),('tbn','D3',74),('bell','D5',70))]; n(175.9,'timp','D2',2,112)
# 렌더링
SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'
def ren(k):
    a=TR[k]; q=pm.PrettyMIDI(); ins=pm.Instrument(a['prog'],is_drum=a['drum'])
    r=np.random.default_rng(len(k)*7)
    for t,p,d,v in a['notes']: j=r.normal(0,.007); ins.notes.append(pm.Note(int(np.clip(v+r.normal(0,2),1,127)),int(p),max(0,t+j),max(0.05,t+j+d)))
    q.instruments.append(ins); q.write(S+k+'.mid'); subprocess.run(['fluidsynth','-ni','-q','-g','.55','-R','0','-C','0','-r',str(SR),'-F',S+k+'.wav',SF,S+k+'.mid'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    x=wavfile.read(S+k+'.wav')[1].astype(np.float32)/32768; y=np.zeros((int(TOT*SR),2),np.float32); y[:min(len(x),len(y))]=x[:len(y)]; return k,y
with ThreadPoolExecutor(3) as ex: st=dict(ex.map(ren,[k for k in TR if TR[k]['notes']]))
r=np.random.default_rng(1); L=int(3.6*SR); tt=np.arange(L)/SR
ir=r.normal(size=(L,2))*np.exp(-tt/ .85)[:,None]*np.clip(tt/.03,0,1)[:,None]; ir=sosfilt(butter(2,[180,5200],'band',fs=SR,output='sos'),ir,axis=0); ir/=np.sqrt((ir**2).sum(0)); 
dry=np.zeros((int(TOT*SR),2),np.float32); wet=dry.copy()
for k,y in st.items():
    a=TR[k]; g=np.array([np.cos((a['pan']+1)*np.pi/4),np.sin((a['pan']+1)*np.pi/4)])*1.41*a['gain']; y=y*g; dry+=y*(1-a['wet']*.5); wet+=y*a['wet']
rv=np.stack([fftconvolve(wet[:,i],ir[:,i])[:len(dry)] for i in(0,1)],1); mix=dry+rv*.55; mix=sosfilt(butter(2,28,'high',fs=SR,output='sos'),mix,axis=0)
mix/=np.abs(mix).max(); mix=np.tanh(mix*1.8)/np.tanh(1.8); np.save(S+'music.npy',mix.astype(np.float32)); wavfile.write(S+'music.wav',SR,(mix*30000).astype(np.int16))
e=np.sqrt((mix**2).mean(1)); w=int(SR*4); print('RMS(4초 간격 dB):',[int(20*np.log10(e[i:i+w].mean()+1e-6)) for i in range(0,len(e)-w,w)])
