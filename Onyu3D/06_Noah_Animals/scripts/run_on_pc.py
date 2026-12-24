"""대표님 PC(Windows, RTX 4070)에서 다시 그리기. 일반 파이썬으로 실행한다(블렌더 안에서 실행하지 않는다).
   준비: pip install numpy opencv-python openexr
   실행: python scripts\\run_on_pc.py --blender "C:\\Program Files\\Blender Foundation\\Blender 5.1\\blender.exe"
   옵션: --samples 48  --width 1920  --start 1 --end 288  --still 1(4K 대표 그림만)
   GPU를 쓰기 전에 C:\\workspace\\Onyu3D\\gpu.lock 을 잡고, 자식 작업이 끝나면 자기 잠금만 푼다."""
import argparse,os,sys,subprocess,shutil
H=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(H); sys.path.insert(0,H); import gpu_lock
INNER='''
import bpy,sys,os
a=sys.argv[sys.argv.index('--')+1:]; out,s,e,w,sp=a[0],int(a[1]),int(a[2]),int(a[3]),int(a[4]); sc=bpy.context.scene
p=bpy.context.preferences.addons['cycles'].preferences
for k in ('OPTIX','CUDA'):
    try: p.compute_device_type=k; p.get_devices(); [setattr(d,'use',d.type==k) for d in p.devices]; sc.cycles.device='GPU'; print('GPU 방식',k); break
    except Exception as x: print(k,x)
sc.render.resolution_x=w; sc.render.resolution_y=w*9//16; sc.cycles.samples=sp; os.makedirs(out,exist_ok=True)
for f in range(s,e+1):
    q=os.path.join(out,f'f{f:04d}.exr')
    if os.path.exists(q): continue
    sc.frame_set(f); sc.render.filepath=q[:-4]+'_tmp.exr'; bpy.ops.render.render(write_still=True); os.replace(q[:-4]+'_tmp.exr',q); print('프레임',f,flush=True)
'''
def main():
    p=argparse.ArgumentParser(); p.add_argument('--blender',default=shutil.which('blender') or 'blender'); p.add_argument('--scene',default=os.path.join(ROOT,'noah_animals.blend')); p.add_argument('--out',default=os.path.join(ROOT,'renders','pc')); p.add_argument('--start',type=int,default=1); p.add_argument('--end',type=int,default=288); p.add_argument('--width',type=int,default=1920); p.add_argument('--samples',type=int,default=48); p.add_argument('--still',type=int); p.add_argument('--lock',default=gpu_lock.DEFAULT if os.name=='nt' else os.path.join(ROOT,'cache','gpu.lock')); a=p.parse_args()
    if a.still: a.start=a.end=a.still; a.width=3840; a.out=os.path.join(a.out,'4k')
    os.makedirs(a.out,exist_ok=True); inner=os.path.join(a.out,'_inner.py'); open(inner,'w',encoding='utf-8').write(INNER)
    with gpu_lock.gpu(a.lock): r=subprocess.run([a.blender,'-b',a.scene,'-P',inner,'--',a.out,str(a.start),str(a.end),str(a.width),str(a.samples)]).returncode
    if r: sys.exit(r)
    import grade
    for f in range(a.start,a.end+1): q=os.path.join(a.out,f'f{f:04d}'); grade.run(q+'.exr',q+'.png')
    if not a.still:
        ff=shutil.which('ffmpeg')
        if not ff: sys.exit('ffmpeg이 없어 영상은 만들지 못했습니다. PNG는 모두 저장했습니다.')
        subprocess.run([ff,'-y','-framerate','24','-start_number',str(a.start),'-i',os.path.join(a.out,'f%04d.png'),'-c:v','libx264','-crf','14','-preset','slow','-pix_fmt','yuv420p','-movflags','+faststart','-an',os.path.join(a.out,'noah_animals_pc.mp4')],check=True)
if __name__=='__main__': main()
