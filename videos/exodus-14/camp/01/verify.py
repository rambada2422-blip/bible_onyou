"""Check the delivered MP4 and optionally save a 390px browser contact sheet."""
import argparse
import base64
import io
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from scipy.ndimage import gaussian_filter

HERE = Path(__file__).resolve().parent
SIZE = (390, 260)
TIMES = (1, 3, 5)


def check_encoding(movie):
    info = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-of', 'json', movie
    ]))
    stream, = info['streams']
    expected = dict(codec_name='h264', width=768, height=512, pix_fmt='yuv420p',
                    r_frame_rate='24/1', avg_frame_rate='24/1', nb_read_frames='144',
                    start_time='0.000000', duration='6.000000')
    for field, value in expected.items():
        assert stream[field] == value, (field, stream[field], value)


def check_motion(movie):
    data = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-xerror', '-i', movie, '-vf', 'scale=390:260:flags=lanczos',
        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'
    ])
    frames = np.frombuffer(data, np.uint8).reshape(144, 260, 390, 3)
    plate = np.asarray(Image.open(HERE/'art/shore.png').convert('RGB').resize(
        SIZE, Image.Resampling.LANCZOS), dtype=np.float32)

    # Compare the light cap of the split rock with its original painted texture.
    x, y, w, h = 93, 132, 7, 5
    chip = plate[y:y+h, x:x+w]
    for second in TIMES:
        frame = frames[24*second]
        error, dx, dy = min(
            (np.abs(chip - frame[y+j:y+j+h, x+i:x+i+w]).mean(), i, j)
            for j in range(-3, 4) for i in range(-3, 4)
        )
        assert (dx, dy) == (0, 0) and error < 12, (second, dx, dy, error)

    # Isolate the far file before its left-hand turn. Correlating two raw frames
    # directly would mostly track the stationary sand and hillside.
    x, y, w, h, pad = 122, 115, 24, 6, 4
    area = np.s_[y-pad:y+h+pad, x-pad:x+w+pad]
    residual = np.linalg.norm(frames[:, area[0], area[1]] - plate[area], axis=3)
    field = gaussian_filter(np.maximum(0, residual-24), sigma=(0, .6, .6))
    offsets = []
    for first in range(0, 144, 12):
        last = min(first+12, 143)
        pattern = field[first, pad:pad+h, pad:pad+w]
        target = pattern - pattern.mean()
        scores = []
        for dy in range(-pad, pad+1):
            for dx in range(-pad, pad+1):
                sample = field[last, pad+dy:pad+dy+h, pad+dx:pad+dx+w]
                sample = sample - sample.mean()
                score = np.sum(sample * target)/(np.linalg.norm(sample)*np.linalg.norm(target)+1e-6)
                scores.append((score, dx, dy))
        score, dx, dy = max(scores)
        assert dx < 0 and score > .65, (first, last, dx, dy, score)
        offsets.append((dx, dy))
    print('Rock at 1/3/5 s: (0, 0) px. Far file at 12-frame intervals:', offsets)


def check_playback(movie, sheet_path, executable):
    source = base64.b64encode(movie.read_bytes()).decode('ascii')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=executable)
        page = browser.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=1,
                                is_mobile=True, has_touch=True)
        page.set_content(f'''<meta name="viewport" content="width=device-width, initial-scale=1">
            <style>*{{margin:0}} video{{display:block;width:100%;height:auto}}</style>
            <video muted playsinline preload="auto" src="data:video/mp4;base64,{source}"></video>''')
        player = page.locator('video')
        page.wait_for_function("document.querySelector('video').readyState >= 3")
        box = player.bounding_box()
        assert (box['width'], box['height']) == SIZE, box
        stats = player.evaluate('''async v => {
            const ended = new Promise((resolve, reject) => {
                const timer = setTimeout(() => reject(Error('Playback did not end')), 15000);
                v.addEventListener('ended', () => { clearTimeout(timer); resolve(); }, {once:true});
            });
            await v.play();
            await ended;
            const q = v.getVideoPlaybackQuality();
            return { ended:v.ended, seconds:v.currentTime, muted:v.muted,
                     total:q.totalVideoFrames, dropped:q.droppedVideoFrames };
        }''')
        assert stats['ended'] and stats['seconds'] == 6 and stats['muted'] and stats['total'] >= 144, stats
        assert stats['total'] - stats['dropped'] >= 132, stats
        print('Chromium', browser.version, '390 × 844, video 390 × 260:', stats)
        if sheet_path:
            sheet = Image.new('RGB', (390, (260+27)*len(TIMES)), '#f4ede1')
            pen = ImageDraw.Draw(sheet)
            for i, second in enumerate(TIMES):
                player.evaluate('''(v, t) => new Promise(resolve => {
                    v.addEventListener('seeked', () => requestAnimationFrame(() =>
                        requestAnimationFrame(resolve)), {once:true});
                    v.currentTime = t;
                })''', second)
                frame = Image.open(io.BytesIO(player.screenshot())).convert('RGB')
                assert frame.size == SIZE
                top = i*(260+27)
                pen.text((11, top+6), f'00:0{second}', fill='#3c3028', font_size=15)
                sheet.paste(frame, (0, top+27))
            sheet.save(sheet_path)
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sheet', type=Path, help='Save 1/3/5 second browser captures as one image')
    parser.add_argument('--chromium', help='Path to a system Chromium executable')
    args = parser.parse_args()
    path = HERE/'shot.mp4'
    check_encoding(path)
    check_motion(path)
    check_playback(path, args.sheet, args.chromium)
