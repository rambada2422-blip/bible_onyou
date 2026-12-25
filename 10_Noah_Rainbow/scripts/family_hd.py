"""가족 부분만 두 배 해상도로 다시 렌더해 1080p 프레임에 합친다. 작게 잡힌 얼굴의 눈과 수염이 잡음 제거에 뭉개지지 않게 하려는 것이다.
배경은 render.py 가 그린 프레임을 그대로 쓰고, 이음새는 가장자리를 부드럽게 섞는다. 원본 프레임은 고치지 않고 새 폴더에 쓴다. 끊겨도 이어서 한다.
  python family_hd.py [--src 폴더] [--out 폴더] [--frames 84-288] [--spp 10] [--scale 2]      필요: opencv-python-headless"""
import argparse, os, sys, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
from common import *
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
import acting, humans

ap = argparse.ArgumentParser(); ap.add_argument('--blend', default=os.path.join(CACHE, 'scene.blend')); ap.add_argument('--src', default=os.path.join(RENDERS, 'final_1080p')); ap.add_argument('--out', default=os.path.join(RENDERS, 'final_1080p_hd')); ap.add_argument('--frames', default='84-288'); ap.add_argument('--spp', type=int, default=10); ap.add_argument('--scale', type=int, default=2); ap.add_argument('--fade', type=int, default=12, help='첫 몇 장에 걸쳐 서서히 섞는다. 한 번에 바꾸면 가족이 갑자기 또렷해져 보인다'); ap.add_argument('--keep', action='store_true', help='가족 부분 그림도 남긴다')
a = ap.parse_args(); FE = 22                                   # 이음새를 섞는 너비(화소)


def box(sc, w, h):
    """여덟 명이 모두 들어가는 화면 네모 (짝수 화소)."""
    P = [];
    for k, sp in humans.PEOPLE.items():
        m = acting.placement(k); P += [m @ Vector((x, y, z)) for x in (-.55, .55) for y in (-.45, .45) for z in (0, sp['h'] + .10)]
    q = np.array([world_to_camera_view(sc, sc.camera, p)[:2] for p in P]); x0, x1 = q[:, 0].min() * w - FE, q[:, 0].max() * w + FE; y0, y1 = (1 - q[:, 1].max()) * h - FE, (1 - q[:, 1].min()) * h + FE
    return [int(np.clip(v, 0, lim)) // 2 * 2 for v, lim in ((x0, w), (y0, h), (x1, w), (y1, h))]


def main():
    bpy.ops.wm.open_mainfile(filepath=a.blend); sc = bpy.context.scene; r = sc.render; w, h = 1920, 1080; r.resolution_x, r.resolution_y, r.resolution_percentage = w * a.scale, h * a.scale, 100; r.use_border = r.use_crop_to_border = True; sc.cycles.samples = a.spp; os.makedirs(a.out, exist_ok=True); lo, hi = (int(x) for x in a.frames.split('-')) if '-' in a.frames else (int(a.frames),) * 2
    for f in range(lo, hi + 1):
        dst = os.path.join(a.out, f'{f:04d}.png')
        if os.path.exists(dst): continue
        t = time.time(); sc.frame_set(f); x0, y0, x1, y1 = box(sc, w, h); r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0 / w, x1 / w, 1 - y1 / h, 1 - y0 / h; tmp = os.path.join(a.out, f'{f:04d}.hd.part.png'); r.filepath = tmp; bpy.ops.render.render(write_still=True)
        H = cv2.imdecode(np.fromfile(tmp, np.uint8), cv2.IMREAD_COLOR).astype(np.float32); B = cv2.imdecode(np.fromfile(os.path.join(a.src, f'{f:04d}.png'), np.uint8), cv2.IMREAD_COLOR).astype(np.float32); H = cv2.resize(H, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA); C = B[y0:y1, x0:x1]
        yy, xx = np.mgrid[0:y1 - y0, 0:x1 - x0].astype(np.float32); big = 1e6; d = np.minimum.reduce([xx if x0 else xx + big, yy if y0 else yy + big, (x1 - x0 - 1 - xx) if x1 < w else xx + big, (y1 - y0 - 1 - yy) if y1 < h else yy + big]); m = sstep(d, 0, FE)[..., None].astype(np.float32) * (min(1., (f - lo + 1) / (a.fade + 1)) if hi > lo else 1.)
        ring = (d < FE * 2); off = np.median((C - H)[ring], 0); B[y0:y1, x0:x1] = C * (1 - m) + (H + off) * m                          # 화면 전체에 거는 빛 번짐이 부분 렌더에는 빠져 있어 그만큼 더한다
        cv2.imencode('.png', np.clip(B + .5, 0, 255).astype(np.uint8))[1].tofile(dst[:-4] + '.part.png'); os.replace(dst[:-4] + '.part.png', dst)
        if a.keep: os.replace(tmp, dst[:-4] + '.hd.png')
        else: os.remove(tmp)
        print(f, (x0, y0, x1, y1), '밝기 맞춤', off.round(1).tolist(), f'{time.time() - t:.1f}초', flush=True)


main()
