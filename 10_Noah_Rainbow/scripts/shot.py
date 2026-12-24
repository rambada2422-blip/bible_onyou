"""저장된 .blend 에서 원하는 프레임을 뽑는다: python shot.py scene.blend 출력폴더 가로 샘플 프레임,프레임,..."""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
b, out, w, spp, fr = sys.argv[1:6]; bpy.ops.wm.open_mainfile(filepath=b); sc = bpy.context.scene; w = int(w); os.makedirs(out, exist_ok=True); sc.render.resolution_x = w; sc.render.resolution_y = int(round(w * 9 / 16 / 2) * 2); sc.cycles.samples = int(spp)
if len(sys.argv) > 6: exec(sys.argv[6])
for f in fr.split(','):
    t = time.time(); sc.frame_set(int(f)); sc.render.filepath = os.path.join(out, f'f{int(f):04d}.png'); bpy.ops.render.render(write_still=True); print(f'프레임 {f}: {time.time() - t:.1f}초', flush=True)
