import sys; sys.path.insert(0,'/tmp/claude-0/s/617389588676/scratchpad/src'); import ai,cv2,numpy as np,subprocess
S=ai.S; a,b,n,o=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; fr=ai.load(a,0,b); fr=[cv2.copyMakeBorder(f,103,103,0,0,cv2.BORDER_REPLICATE) for f in fr]
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1344x562','-r','24','-i','-','-c:v','libx264','-crf','8','-preset','veryfast','-pix_fmt','yuv444p',S+f'clips/{o}.mp4'],stdin=subprocess.PIPE)
for f in ai.interp(fr,n): p.stdin.write(f[103:665].tobytes())
p.stdin.close(); p.wait(); print('DONE',o,n)
