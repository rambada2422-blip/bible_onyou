"""한 프레임 또는 여러 프레임 그리기: python scripts/shot.py 장면.blend 폴더 "1,60,120" 폭 샘플 [옵션...]"""
import sys,os,time,bpy,numpy as np; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
b,out,fr,w,sp=sys.argv[1:6]; opt=sys.argv[6:]; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(b)); s=bpy.context.scene; s.render.resolution_x=int(w); s.render.resolution_y=int(int(w)*9/16); s.render.resolution_percentage=100; s.cycles.samples=int(sp); os.makedirs(out,exist_ok=True)
if 'nomb' in opt: s.render.use_motion_blur=False
if 'nodof' in opt: s.camera.data.dof.use_dof=False
for f in [int(x) for x in fr.split(',')]:
    t=time.time(); s.frame_set(f); s.render.filepath=os.path.abspath(f'{out}/f{f:04d}.exr'); bpy.ops.render.render(write_still=True); import grade; grade.run(s.render.filepath,s.render.filepath[:-4]+'.png'); print('프레임',f,round(time.time()-t,1),'s',flush=True)
