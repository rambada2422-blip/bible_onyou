"""Check the encoded cut, including registered patches from the reviewed picture."""
import json
from fractions import Fraction
from pathlib import Path
import subprocess

import numpy as np

SHOT = Path(__file__).with_name('shot.mp4')
# A distinctive patch on the buried stone and one visible loaded sole per actor.
# Coordinates refer to decoded pixels. This check is independent of the rig.
STONE = (347, 461)
STANCE = {
    'adult sandal': (29, 35, 209, 412),
    'child sandal': (15, 21, 366, 424),
    'ox hind hoof': (0, 6, 188, 368),
    'sheep fore hoof': (16, 22, 290, 444),
}


def patch(frame, point, radius):
    x, y = point
    w, h = radius
    return frame[y-h:y+2, x-w:x+w+1]


def displacement(reference, frame, point, radius):
    x, y = point

    def error(offset):
        dx, dy = offset
        candidate = patch(frame, (x+dx, y+dy), radius)
        return np.abs(candidate-reference).mean()
    offsets = [(dx, dy) for dy in range(-4, 5) for dx in range(-4, 5)]
    return min(offsets, key=error)


def main():
    info = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(SHOT)]))
    video, = info['streams']
    assert (video['codec_name'], video['pix_fmt'], video['width'], video['height']) == (
        'h264', 'yuv420p', 768, 512)
    assert Fraction(video['avg_frame_rate']) == Fraction(video['r_frame_rate']) == 24
    assert Fraction(info['format']['duration']) == Fraction(video['duration']) == 6
    refs = {}
    count = 0
    with subprocess.Popen(['ffmpeg', '-v', 'error', '-xerror', '-i', str(SHOT), '-f', 'rawvideo',
                           '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE) as decoder:
        while data := decoder.stdout.read(768*512*3):
            frame = np.frombuffer(data, np.uint8).reshape(512, 768, 3).astype(np.int16)
            if count == 0:
                stone = patch(frame, STONE, (12, 8)).copy()
            assert displacement(stone, frame, STONE, (12, 8)) == (0, 0), ('stone', count)
            for name, (first, last, x, y) in STANCE.items():
                if count == first:
                    refs[name] = patch(frame, (x, y), (5, 4)).copy()
                if first <= count <= last:
                    assert displacement(refs[name], frame, (x, y), (5, 4)) == (0, 0), (name, count)
                if count == 143:
                    # Grass, sand or rock alone would also correlate well while standing.
                    # The foot's patch must have visibly cleared by the end of the walk.
                    assert np.abs(patch(frame, (x, y), (5, 4))-refs[name]).mean() > 14, name
            count += 1
    assert decoder.returncode == 0 and count == 144
    print('H.264 · 768×512 · 24 fps · 144 frames · 6.000 s · video only')
    print('Stone stayed fixed for 144 frames. Each of four sole patches held for 7 frames.')


if __name__ == '__main__':
    main()
