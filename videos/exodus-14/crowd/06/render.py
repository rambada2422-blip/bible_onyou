"""홍해 대행렬 30초 폴리. Python 3 + NumPy + SciPy. 큐의 프레임은 컷마다 0부터 센다."""

import argparse
import csv
from dataclasses import dataclass
from pathlib import Path
from runpy import run_path
from types import SimpleNamespace

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

HERE = Path(__file__).resolve().parent
F = SimpleNamespace(**run_path(str(HERE.parents[2] / 'exodus-12/departure/06/render.py')))
FPS = 24
RATE = F.RATE
SAMPLES = RATE * 30
BUSES = {
    'sandal': 'sandals', 'child': 'sandals', 'hem': 'cloth',
    'ox': 'hooves', 'sheep': 'hooves', 'lamb': 'hooves', 'basket': 'basket', 'fold': 'cloth',
    'bowl': 'bowls', 'bowl_muted': 'bowls', 'mid_step': 'columns',
}


def place(track, start, mono, gain, pan):
    offset = round(start * RATE)
    size = min(len(mono), len(track) - offset)
    angle = (pan + 1) * np.pi / 4
    track[offset:offset + size] += (gain * mono[:size, None]) * [np.cos(angle), np.sin(angle)]


def lowpass(samples, hz):
    return sosfilt(butter(2, hz, fs=RATE, output='sos'), samples, axis=0)


def gesture(kind, rng):
    if kind in ('sandal', 'child'):
        return F.foot(light=kind == 'child')
    if kind == 'mid_step':
        return F.distant_foot(True)
    if kind in ('ox', 'sheep', 'lamb'):
        # 두 갈래 발굽. 소는 흙을 눌러 딛고 작은 양은 가볍게 튕긴다.
        hoof = F.hoof()
        if kind != 'ox':
            speed = rng.uniform(1.27, 1.45) if kind == 'sheep' else rng.uniform(1.55, 1.75)
            return np.interp(np.arange(0, len(hoof), speed),
                             np.arange(len(hoof)), hoof)
        t = F.clock(len(hoof) / RATE)
        weight = F.noise(t, 85, 380) * F.strike(t, .004, .044)
        return .88 * lowpass(hoof, 2600) + .46 * weight
    if kind == 'basket':
        t = F.clock(.34)
        pressure = np.interp(t, [0, .07, .13, .22, .34], [0, .55, .29, 1, 0])
        wicker = F.noise(t, 530, 2300) * F.uneven(t, .013, .05, 1.3)
        return .47 * pressure * wicker + .25 * F.cloth(.34, .83)
    if kind in ('bowl', 'bowl_muted'):
        base = rng.uniform(1060, 1170)
        return F.metal(base * (1.42 if kind == 'bowl_muted' else 1),
                       .057 if kind == 'bowl_muted' else .125)
    if kind == 'fold':
        return F.cloth(rng.uniform(.35, .59), .47)
    if kind == 'hem':
        return F.cloth(rng.uniform(.15, .28), .22)
    raise ValueError(kind)


@dataclass(frozen=True)
class Cue:
    shot: int
    frame: int
    kind: str
    gain: float
    pan: float

    @property
    def sample(self):
        return ((self.shot - 1) * 144 + self.frame) * (RATE // FPS)


def read_cues(score):
    cues = []
    with score.open(encoding='utf-8', newline='') as source:
        for row in csv.DictReader(source):
            shot, kind = int(row['shot']), row['sound']
            frames = list(map(int, row['frames'].split()))
            if not (1 <= shot <= 5 and frames and all(0 <= f < 144 for f in frames)):
                raise ValueError(row)
            for i, frame in enumerate(frames):
                pan = np.interp(frame, [0, 143], [float(row['pan_start']), float(row['pan_end'])])
                weight = .9 if i % 2 else 1
                cues.append(Cue(shot, frame, kind, float(row['gain']) * weight, pan))
    return cues


def foreground(tracks, cues):
    rng = np.random.default_rng(140611)
    for cue in cues:
        weight = rng.uniform(.91, 1.08)
        sound = gesture(cue.kind, rng)
        if cue.shot >= 4:
            sound = lowpass(sound, 2300 if cue.shot == 4 else 1500)
        place(tracks[BUSES[cue.kind]], cue.sample / RATE, sound, cue.gain * weight, cue.pan)


def write_sync_report(path, cues, mix_path):
    rate, pcm = wavfile.read(mix_path)
    with path.open('w', newline='', encoding='utf-8') as output:
        writer = csv.writer(output, lineterminator='\n')
        writer.writerow(('shot', 'frame_0based', 'sound', 'video_time_s', 'cue_sample',
                         'cue_time_s', 'mix_frame_peak_dbfs'))
        for cue in sorted(cues, key=lambda c: c.sample):
            block = pcm[cue.sample:cue.sample + rate // FPS].astype(float) / 32768
            peak = 20 * np.log10(max(np.max(np.abs(block)), 1e-12))
            time = f'{cue.sample / rate:.6f}'
            writer.writerow((f'{cue.shot:02}', cue.frame, cue.kind, time, cue.sample,
                             time, f'{peak:.2f}'))


def marching_column(track, start, stop, period, pan, level, distance, rng):
    # 한 사람의 보폭은 유지하되 줄마다 위상·보폭이 다르다. 멀수록 마찰 고역이 감쇠한다.
    second = start
    while second < min(stop, SAMPLES / RATE):
        progress = (second - start) / (stop - start)
        edge = min(1, (second - start + .35) / 1.3, (stop - second) / .85)
        foot = F.distant_foot(distance < 2)
        foot = lowpass(foot, (3100, 1450, 760)[distance])
        place(track, second, foot, level * edge * rng.uniform(.76, 1.16), pan + .32 * progress)
        second += period * rng.uniform(.92, 1.09)


def crowds(tracks):
    rng = np.random.default_rng(140612)
    # 처음부터 길에 있던 뒤쪽 가족. 샷 경계를 통과해 다음 장면으로 이어진다.
    for line in [(.46, 7.49, .64, -.34, .093, 1), (4.78, 13.10, .51, -.52, .060, 1),
                 (10.64, 19.22, .58, -.28, .080, 1)]:
        marching_column(tracks['columns'], *line, rng)
    # 합류하는 세 줄. 원경에서도 가까운 한 줄의 마찰과 발굽이 조금씩 들린다.
    for start, pan, period in [(16.75, -.70, .63), (17.57, .06, .49), (18.67, .55, .72)]:
        for i in range(3):
            marching_column(tracks['columns'], start + i * rng.uniform(.22, .54), 30.7,
                            period * rng.uniform(.91, 1.07), pan - i * .07,
                            [.140, .099, .080][i], min(i, 1), rng)
    # 굽이 너머의 발은 폭넓게, 충격은 둥글게. 마지막까지 서로 다른 박으로 흐른다.
    for i in range(17):
        marching_column(tracks['far_steps'], 21.95 + .21 * i, 30.8,
                        rng.uniform(.47, .73), rng.uniform(-.88, .57),
                        rng.uniform(.062, .093), 2, rng)
    for i in range(14):
        second = 17.15 + i * .59
        pitch, pan = rng.uniform(106, 213), rng.uniform(-.67, .72)
        while second < 30:
            duration = rng.uniform(.52, 1.25)
            level = np.interp(second, [17, 21, 25, 30], [.007, .024, .047, .051])
            place(tracks['voices'], second, lowpass(F.murmur(duration, pitch), 1100), level, pan)
            second += duration + rng.uniform(.27, 1.03)


def render(cues):
    tracks = {key: np.zeros((SAMPLES, 2), np.float32)
              for key in ('sandals', 'hooves', 'basket', 'cloth', 'bowls', 'columns',
                          'far_steps', 'voices', 'water')}
    foreground(tracks, cues)
    crowds(tracks)
    t = F.clock(30)
    for pan in (-.76, .70):
        water = .014 * F.noise(t, 125, 740) + .0038 * F.noise(t, 710, 2420)
        place(tracks['water'], 0, water * F.uneven(t, .72, .50, 1.1), 1, pan)
    for name, track in tracks.items():
        # 앞줄은 높은 시야에서 뒤로 물러난다. 모든 층을 같은 물벽의 짧은 반사로 연결한다.
        if name in ('columns', 'hooves'):
            level = np.interp(t, [0, 22.5, 25.35, 30], [1, 1, .57, .53])
            track *= level[:, None]
        send = .16 if name in ('far_steps', 'voices') else .073
        reflection = lowpass(track, 1280)
        for delay, amplitude in [(1103, send), (2089, send * .6), (3413, send * .32)]:
            track[delay:] += reflection[:-delay, ::-1] * amplitude
        track[:960] *= np.linspace(0, 1, 960)[:, None]
        track[-7200:] *= np.linspace(1, 0, 7200)[:, None]
    return tracks


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--score', type=Path, default=HERE / 'cues.csv')
    parser.add_argument('--output', type=Path, default=HERE / 'mix.wav')
    parser.add_argument('--sync-report', type=Path, help='동작별 전체 시각·샘플과 WAV 프레임 피크 CSV')
    parser.add_argument('--stems', type=Path, help='같은 시작 시각·마스터 게인의 편집용 트랙')
    args = parser.parse_args()
    cues = read_cues(args.score)
    tracks = render(cues)
    mix = sum(tracks.values())
    gain = F.master_gain(mix)
    F.write_pcm(args.output, mix, gain)
    if args.sync_report:
        write_sync_report(args.sync_report, cues, args.output)
    if args.stems:
        args.stems.mkdir(parents=True, exist_ok=True)
        for name, track in tracks.items():
            F.write_pcm(args.stems / (name + '.wav'), track, gain)
