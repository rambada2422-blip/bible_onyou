"""납품물 만들기와 검증: 프레임 -> 무음 MP4, 주요 6컷, 규격 실측.   python deliver.py [프레임 폴더]"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); FINAL = os.path.join(ROOT, 'final'); SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'renders', 'final_1080p_steady')
MP4 = os.path.join(FINAL, '노아_무지개_1080p24.mp4'); CUTS = [(1, '0.0초'), (48, '2.0초'), (84, '3.5초'), (132, '5.5초'), (200, '8.3초'), (288, '12.0초')]
run = lambda *a: subprocess.run(a, check=True, capture_output=True, text=True).stdout


def main():
    miss = [f for f in range(1, 289) if not os.path.exists(os.path.join(SRC, f'{f:04d}.png'))]
    if miss: raise SystemExit(f'빠진 프레임 {len(miss)}장: {miss[:10]}')
    os.makedirs(FINAL, exist_ok=True)
    run('ffmpeg', '-y', '-v', 'error', '-framerate', '24', '-start_number', '1', '-i', os.path.join(SRC, '%04d.png'), '-frames:v', '288', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', MP4)
    w = 1280; sheet = Image.new('RGB', (w * 2 + 60, (w * 9 // 16) * 3 + 80), (24, 26, 30))
    for i, (f, t) in enumerate(CUTS): im = Image.open(os.path.join(SRC, f'{f:04d}.png')).convert('RGB').resize((w, w * 9 // 16), Image.LANCZOS); sheet.paste(im, (20 + (i % 2) * (w + 20), 20 + (i // 2) * (w * 9 // 16 + 20))); im.save(os.path.join(FINAL, f'컷{i + 1}_{t}.jpg'), quality=93)
    sheet.save(os.path.join(FINAL, '주요6컷_미리보기.png'))
    j = json.loads(run('ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', MP4)); v = [s for s in j['streams'] if s['codec_type'] == 'video'][0]
    print('영상', v['width'], 'x', v['height'], v['avg_frame_rate'], '길이', j['format']['duration'], '초, 실제 디코딩 프레임', v['nb_read_frames'], '소리 트랙', sum(s['codec_type'] == 'audio' for s in j['streams']), os.path.getsize(MP4) // 1024, 'KB')
    err = subprocess.run(['ffmpeg', '-v', 'error', '-i', MP4, '-f', 'null', '-'], capture_output=True, text=True).stderr; print('처음부터 끝까지 재생(디코딩) 오류:', err or '없음')
    for n in sorted(os.listdir(FINAL)):
        if n.endswith('.png'): print(n, Image.open(os.path.join(FINAL, n)).size)


main()
