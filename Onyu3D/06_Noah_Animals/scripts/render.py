"""이어 그리기 가능한 렌더: python scripts/render.py 장면.blend 폴더 시작 끝 간격 폭 샘플 [nomb]  (이미 있는 프레임은 건너뜀)"""
import sys,os,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,grade
b,out,a,z,st,w,sp=sys.argv[1:8]; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(b)); s=bpy.context.scene; s.render.resolution_x=int(w); s.render.resolution_y=int(int(w)*9/16); s.render.resolution_percentage=100; s.cycles.samples=int(sp); s.render.use_overwrite=True; s.cycles.denoising_prefilter='ACCURATE'; os.makedirs(out,exist_ok=True)
if 'nomb' in sys.argv: s.render.use_motion_blur=False
for f in range(int(a),int(z)+1,int(st)):
    p=os.path.abspath(f'{out}/f{f:04d}'); 
    if os.path.exists(p+'.png'): continue
    t=time.time(); mb=('nomb' not in sys.argv) and f<=172; s.render.use_motion_blur=mb; s.cycles.samples=int(sp)+(0 if mb else 1)   # 넓은 화면은 번짐이 2픽셀 이하라 끄고 표본을 하나 늘린다
    s.frame_set(f); s.render.filepath=p+'_tmp.exr'; bpy.ops.render.render(write_still=True); os.replace(p+'_tmp.exr',p+'.exr'); grade.run(p+'.exr',p+'.png'); print('프레임',f,round(time.time()-t,1),'s',flush=True)
print('완료',flush=True)
