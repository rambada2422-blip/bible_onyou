"""합본 점검: python check_story.py <작업폴더>  (전 구간 재생, 장 수, 소리 크기, 원본과의 소리·그림 대조)"""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent; PALACE = HERE.parent / 'exodus-palace'
work = Path(sys.argv[1]).resolve(); film = work / 'story.mp4'
ROWS = json.loads((PALACE / 'endings' / 'scenes.json').read_text(encoding='utf-8'))
LEAD, RATE, bad = 68, 16000, []


def out(*a): return subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', *map(str, a)], capture_output=True)
def ok(name, good, note=''): print('합격' if good else '불합격', name, note); None if good else bad.append(name)
def pcm(path):
    r = out('-v', 'error', '-i', path, '-vn', '-ac', 1, '-ar', RATE, '-f', 's16le', '-').stdout
    return np.frombuffer(r, np.int16).astype(float)
def sound(whole, ref, start):
    """합본의 한 편과 원본을 전체 파형으로 맞춰 본다: 어긋남(ms), 2초마다 잰 닮음의 최저값, 크기 차이의 최대값(dB)"""
    k0 = round(start * RATE); seg = whole[k0:k0 + len(ref)]; m = min(len(seg), len(ref)); n = 1 << int(np.ceil(np.log2(2 * m)))
    c = np.fft.irfft(np.fft.rfft(seg[:m], n) * np.conj(np.fft.rfft(ref[:m], n)), n)
    lag = int(np.argmax(np.r_[c[-RATE // 10:], c[:RATE // 10]])) - RATE // 10; like, size = [], []
    for i in range(0, m - 3 * RATE, 2 * RATE):          # 마지막 1초는 일부러 줄인 소리라 뺀다
        x, y = whole[k0 + lag + i:k0 + lag + i + 2 * RATE], ref[i:i + 2 * RATE]
        if y.std() < 30: continue                       # 거의 무음인 곳
        like.append(np.corrcoef(x, y)[0, 1]); size.append(abs(20 * np.log10(x.std() / y.std())))
    return round(lag / RATE * 1000, 1), round(float(min(like)), 3), round(float(max(size)), 2)
def gray(path, t):
    r = out('-v', 'error', '-ss', t, '-i', path, '-frames:v', 1, '-vf', 'scale=160:90,format=gray', '-f', 'rawvideo', '-').stdout
    return np.frombuffer(r, np.uint8).astype(float)


info = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-show_chapters', '-of', 'json', str(film)]))
v = next(s for s in info['streams'] if s['codec_type'] == 'video'); a = next(s for s in info['streams'] if s['codec_type'] == 'audio')
want = 168 + sum(r['frames'] + LEAD for r in ROWS) + 4440 + 144
ok('장 수', int(v['nb_frames']) == want, f"{v['nb_frames']} / 계획 {want}")
ok('화면 규격', (v['width'], v['height'], v['r_frame_rate'], v.get('color_space')) == (1920, 1080, '24/1', 'bt709'), f"{v['width']}x{v['height']} {v['r_frame_rate']} {v.get('color_space')}")
ok('소리와 그림 길이 차이 0.1초 안', abs(float(v['duration']) - float(a['duration'])) < .1, f"{v['duration']} / {a['duration']}")
ok('장면 목록 13개', len(info['chapters']) == 13)
starts = [float(c['start_time']) for c in info['chapters']]


def part(i):      # 재생 오류 검사는 네 토막으로 나눠 동시에
    d = float(info['format']['duration']) / 4
    r = out('-v', 'error', '-xerror', '-ss', i * d, '-t', d + 1, '-threads', 1, '-i', film, '-f', 'null', '-')
    return r.returncode, r.stderr.decode()[-200:]


def compare(k):   # 편마다 소리는 전체, 그림은 세 곳을 원본과 대조
    src, base, length = PALACE / f'{k:02}.mp4', starts[k] + LEAD / 24, ROWS[k-1]['frames'] / 24
    pics = [round(float(np.abs(gray(film, base + length * q) - gray(src, length * q)).mean()), 1) for q in (.4, .6, .9)]
    return k, sound(whole, pcm(src), base), pics
def same(r): return abs(r[0]) < 5 and r[1] > .85 and r[2] < .5


whole = pcm(film)
with ThreadPoolExecutor(4) as pool:
    r = list(pool.map(part, range(4))); ok('처음부터 끝까지 재생 오류 0', all(c == 0 and not e for c, e in r), str([e for _, e in r if e]))
    for k, res, pics in pool.map(compare, range(1, 11)):
        ok(f'{k}편 원본 대조', same(res) and max(pics) < 4, f'소리 어긋남·닮음·크기차 {res} 그림 차이 {pics}')
    res = sound(whole, pcm(work / 'red.wav'), starts[11]); ok('홍해 편 소리 대조', same(res), str(res))
loud = out('-i', film, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-').stderr.decode().split('Summary:')[-1]
i = float(loud.split('I:')[1].split()[0]); p = float(loud.split('Peak:')[1].split()[0])
ok('소리 크기 -16~-13, 최고 -1 아래', -16 < i < -13 and p < -1, f'{i} LUFS, 최고 {p} dBFS')
print('파일', round(film.stat().st_size / 1e6, 1), 'MB', '길이', round(float(info['format']['duration']), 1), '초')
print('결과:', '모두 합격' if not bad else f'불합격 {bad}'); sys.exit(bool(bad))
