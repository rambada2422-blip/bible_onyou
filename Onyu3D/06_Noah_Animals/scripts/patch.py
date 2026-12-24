"""완성 프레임의 일부만 고쳐 그리기.
python scripts/patch.py 장면.blend 고친장면.blend            : 학 한 쌍의 등장 시각과 개울 숨김을 적용해 저장
python scripts/patch.py 고친장면.blend 프레임폴더 시작 끝 x0 y0 x1 y1 : 그 네모(0~1, 왼쪽 위 기준)만 다시 그려 원래 EXR에 부드럽게 끼우고 색 보정까지"""
import sys,os,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import bpy,numpy as np,cv2,grade
a=sys.argv[1:]; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a[0])); s=bpy.context.scene
if len(a)==2:
    import gn
    o=bpy.data.objects['새떼']; t=o.data.attributes.new('on','FLOAT','POINT'); t.data.foreach_set('value',np.where(np.arange(len(o.data.vertices))<2,5.,-1.).astype('f')); m=o.modifiers['GN']; old=m.node_group; c=next(n for n in old.nodes if n.bl_idname=='GeometryNodeCollectionInfo').inputs['Collection'].default_value; m.node_group=gn.flock('새떼_날기',c); bpy.data.node_groups.remove(old); bpy.data.objects['Stream'].hide_render=True
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a[1]),compress=True); print('고친 장면',a[1],len(o.data.vertices)); sys.exit()
d,f0,f1=a[1],int(a[2]),int(a[3]); x0,y0,x1,y1=map(float,a[4:8]); W,H=1920,1080; r=s.render; r.resolution_x=W; r.resolution_y=H; r.resolution_percentage=100; r.use_border=True; r.use_crop_to_border=True; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=x0,x1,1-y1,1-y0; s.cycles.denoising_prefilter='ACCURATE'; os.makedirs(d+'/patch',exist_ok=True)
import OpenEXR
for f in range(f0,f1+1):
    q=f'{d}/patch/f{f:04d}'; 
    if os.path.exists(q+'.done'): continue
    t=time.time()
    if not os.path.exists(q+'.exr'): mb=f<=172; r.use_motion_blur=mb; s.cycles.samples=12; s.frame_set(f); r.filepath=os.path.abspath(q+'.exr'); bpy.ops.render.render(write_still=True)
    n=grade.read(q+'.exr'); b=q+'_원래.npy'; 
    if not os.path.exists(b): np.save(b,grade.read(f'{d}/f{f:04d}.exr'))
    im=np.load(b); h,w=n.shape[:2]; X,Y=round(x0*W),round(y0*H); m=np.zeros((H,W),'f'); m[Y:Y+h,X:X+w]=1; k=14   # 화면 안쪽 가장자리만 서서히 섞는다
    yy,xx=np.mgrid[0:H,0:W]; e=np.full((H,W),1.,'f')
    if X>0: e=np.minimum(e,(xx-X)/k)
    if Y>0: e=np.minimum(e,(yy-Y)/k)
    if X+w<W: e=np.minimum(e,(X+w-1-xx)/k)
    if Y+h<H: e=np.minimum(e,(Y+h-1-yy)/k)
    m=(m*np.clip(e,0,1))[...,None]; P=np.zeros_like(im); P[Y:Y+h,X:X+w]=n; im=im*(1-m)+P*m; OpenEXR.File({'compression':OpenEXR.ZIP_COMPRESSION,'type':OpenEXR.scanlineimage},{'RGB':OpenEXR.Channel(im.astype('float16'))}).write(f'{d}/f{f:04d}.exr')   # temporal.py는 EXR을 읽는다
    v=grade.grade(im); cv2.imwrite(f'{d}/f{f:04d}.png',(v[:,:,::-1]*255+np.random.default_rng(1).uniform(-.5,.5,v.shape)+.5).clip(0,255).astype('u1')); open(q+'.done','w').close(); print('조각',f,round(time.time()-t,1),'s',flush=True)
