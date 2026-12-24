"""무음 MP4 인코딩과 검증: python scripts/encode.py 프레임폴더 출력.mp4"""
import subprocess as sp,sys,json,os,cv2,numpy as np
d,o=sys.argv[1:3]; miss=[f for f in range(1,289) if not os.path.exists(f'{d}/f{f:04d}.png')]
if miss: sys.exit(f'빠진 프레임 {len(miss)}개: {miss[:10]}')
sp.run(['ffmpeg','-y','-loglevel','error','-framerate','24','-start_number','1','-i',f'{d}/f%04d.png','-frames:v','288','-c:v','libx264','-preset','slow','-crf','15','-pix_fmt','yuv420p','-vf','scale=out_color_matrix=bt709:out_range=tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','-an',o],check=True)
j=json.loads(sp.run(['ffprobe','-v','error','-count_frames','-show_streams','-show_format','-of','json',o],capture_output=True,text=True,check=True).stdout); v=[s for s in j['streams'] if s['codec_type']=='video'][0]; r=sp.run(['ffmpeg','-v','error','-i',o,'-f','null','-'],capture_output=True,text=True)
print('해상도',v['width'],'x',v['height'],'| fps',v['r_frame_rate'],'| 프레임',v['nb_read_frames'],'| 길이',j['format']['duration'],'초 | 소리 트랙',sum(s['codec_type']=='audio' for s in j['streams']),'| 크기 %.1f MB'%(int(j['format']['size'])/1e6),'| 재생 오류',r.stderr.strip() or '없음')
c=cv2.VideoCapture(o); L=[];p=None;D=[]
while True:
    k,x=c.read()
    if not k: break
    g=cv2.resize(cv2.cvtColor(x,cv2.COLOR_BGR2GRAY),(480,270),interpolation=cv2.INTER_AREA).astype('f'); L.append(g.mean()); D.append(0 if p is None else abs(g-p).mean()); p=g
L=np.array(L);D=np.array(D); print('밝기 범위 %.1f~%.1f, 한 프레임 최대 변화 %.2f | 똑같은 프레임(멈춤) %d개 | 프레임 차이 최대 %.1f(프레임 %d), 중앙값 %.1f'%(L.min(),L.max(),abs(np.diff(L)).max(),(D[1:]<.02).sum(),D.max(),D.argmax()+1,np.median(D[1:])))
