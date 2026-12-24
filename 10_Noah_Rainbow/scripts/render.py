"""렌더: 끊겨도 이어서 할 수 있다 (이미 있는 프레임은 건너뜀).
  python render.py anim  [--w 1920] [--spp 16] [--frames 1-288] [--step 1] [--out 폴더] [--gpu]
  python render.py still 표지|배경화면|포스터 [--scale 1.0] [--spp 64] [--gpu]
--gpu 를 붙이면 공통 잠금(gpu.lock)을 얻은 뒤 OptiX/CUDA 로 렌더하고, 끝나면 내 잠금만 푼다."""
import argparse, contextlib, os, sys, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import gpulock

ap = argparse.ArgumentParser(); ap.add_argument('mode', choices=['anim', 'still']); ap.add_argument('name', nargs='?'); ap.add_argument('--blend', default=os.path.join(CACHE, 'scene.blend')); ap.add_argument('--w', type=int, default=1920); ap.add_argument('--spp', type=int); ap.add_argument('--frames', default=f'{F0}-{F1}'); ap.add_argument('--step', type=int, default=1); ap.add_argument('--out'); ap.add_argument('--scale', type=float, default=1.0); ap.add_argument('--gpu', action='store_true'); ap.add_argument('--limit', type=float, default=1e9, help='이 시간(초)이 지나면 새 프레임을 시작하지 않는다')
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])


def use_gpu(sc):
    p = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try: p.compute_device_type = t; p.get_devices()
        except TypeError: continue
        d = [x for x in p.devices if x.type == t]
        if d: [setattr(x, 'use', x.type == t) for x in p.devices]; sc.cycles.device = 'GPU'; sc.cycles.denoising_use_gpu = True; print('GPU:', t, [x.name for x in d], flush=True); return
    raise SystemExit('GPU 를 찾지 못했습니다. --gpu 없이 CPU 로 실행하세요.')


def shoot(sc, path):
    t = time.time(); tmp = path[:-4] + '.part.png'; sc.render.filepath = tmp; bpy.ops.render.render(write_still=True); os.replace(tmp, path); print(os.path.basename(path), f'{time.time() - t:.1f}초', flush=True)


def main():
    bpy.ops.wm.open_mainfile(filepath=a.blend); sc = bpy.context.scene; t0 = time.time()
    if a.gpu: use_gpu(sc)
    if a.mode == 'anim':
        out = a.out or os.path.join(RENDERS, 'final_1080p'); os.makedirs(out, exist_ok=True); r = sc.render; r.resolution_x, r.resolution_y = a.w, int(round(a.w * 9 / 32)) * 2; sc.cycles.samples = a.spp or 16; lo, hi = (int(x) for x in a.frames.split('-')) if '-' in a.frames else (int(a.frames),) * 2
        for f in range(lo, hi + 1, a.step):
            p = os.path.join(out, f'{f:04d}.png')
            if os.path.exists(p): continue
            if time.time() - t0 > a.limit: print('시간 제한: 다음 실행에서 이어집니다.'); return
            sc.frame_set(f); shoot(sc, p)
        print('끝: 남은 프레임', sum(not os.path.exists(os.path.join(out, f'{f:04d}.png')) for f in range(lo, hi + 1, a.step)))
    else:
        import stills; w, h = stills.apply(sc, a.name); sc.render.resolution_x, sc.render.resolution_y = int(w * a.scale), int(h * a.scale); sc.cycles.samples = a.spp or 64; os.makedirs(FINAL, exist_ok=True); shoot(sc, a.out or os.path.join(FINAL, stills.FILE[a.name]))


with (gpulock.gpu_lock() if a.gpu else contextlib.nullcontext()): main()
