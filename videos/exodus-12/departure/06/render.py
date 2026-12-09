"""출 12:34–38 행렬 폴리. python3 render.py [--stems 폴더] [--output mix.wav]
Python 3, NumPy, SciPy. 모든 소리는 이 악보에서 합성한다. 위치는 -1(왼쪽)~1(오른쪽).
"""

import argparse
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfilt

RATE = 48_000
SECONDS = 24
FRAMES = SECONDS * RATE
RNG = np.random.default_rng(120834)
TAU = 2 * np.pi

# 천 동작: 시작(초), 길이, 세기, 당기는 힘, 위치. 첫 컷은 감싸기 → 매듭 → 메기.
WRAPS = [
    (0.33, .61, .23, .25, -.37), (.74, .26, .16, .44, -.23),
    (1.02, .54, .33, .92, -.13), (1.57, .28, .25, .82, -.08),
    (1.89, .52, .15, .31, -.13), (2.54, .50, .18, .44, -.18),
    (3.04, .36, .20, .42, -.19), (3.62, .32, .12, .30, -.14),
]
GARMENTS = [
    (6.46, .33, .12, .28, -.32), (7.42, .32, .09, .30, -.18),
    (8.51, .32, .12, .33, -.09), (9.16, .74, .22, .20, .03),
    (10.11, .46, .16, .25, .20), (10.69, .55, .24, .50, .34),
    (11.54, .32, .12, .42, .30),
]
# 물건이 닿은 시각, 기본 공명(Hz), 세기, 울림 길이(초), 위치.
METAL = [
    (6.54, 2010, .25, .14, -.29), (6.64, 2280, .12, .08, -.26),
    (7.80, 1930, .35, .18, -.14), (7.90, 2220, .14, .07, -.12),
    (8.29, 1320, .32, .15, -.11), (8.43, 1575, .17, .09, -.09),
    (8.76, 1390, .19, .11, -.06), (11.12, 1740, .15, .07, .34),
    (11.19, 2010, .07, .045, .33),
]
# 03·04의 어른과 아이가 각각 발을 디디는 프레임에 맞춘 절대 시각(초).
SANDALS = [
    12.54, 13.17, 13.79, 14.42, 15.04, 15.62, 16.25, 16.88, 17.50,
    18.54, 19.08, 19.62, 20.21, 20.75, 21.29, 21.83, 22.38, 22.96, 23.50,
]
CHILD_STEPS = [
    12.17, 12.58, 13.04, 13.46, 13.92, 14.33, 14.75, 15.21, 15.62,
    16.08, 16.50, 16.96, 17.38, 17.83, 18.04, 18.50, 18.96, 19.42,
    19.88, 20.33, 20.79, 21.25, 21.71, 22.17, 22.62, 23.08, 23.54, 23.96,
]
HOOVES = [
    12.42, 12.71, 13.12, 13.38, 13.79, 14.04, 14.46, 14.71, 15.12,
    15.42, 15.79, 16.08, 16.46, 16.75, 17.12, 17.42, 17.79,
]
FAR_STEPS = 18.00
FAR_VOICES = 18.55

def clock(length):
    return np.arange(round(length * RATE)) / RATE

@lru_cache(maxsize=48)
def band_filter(low, high):
    return butter(2, (low, high), btype="bandpass", fs=RATE, output="sos")

def noise(t, low, high):
    grain = sosfilt(band_filter(low, high), RNG.standard_normal(len(t)))
    return grain / max(np.sqrt(np.mean(grain ** 2)), 1e-8)

def uneven(t, spacing, low, high):
    knots = np.arange(0, t[-1] + 2 * spacing, spacing)
    return np.interp(t, knots, RNG.uniform(low, high, len(knots)))

def swell(t):
    return np.sin(np.pi * t / (t[-1] + 1 / RATE)) ** 1.25

def strike(t, attack, decay):
    return -np.expm1(-t / attack) * np.exp(-t / decay)

def put(track, start, wave, gain, pan):
    pos = round(start * RATE)
    count = min(len(wave), FRAMES - pos)
    if count > 0:
        angle = (pan + 1) * np.pi / 4
        track[pos:pos + count] += (wave[:count] * gain)[:, None] * [np.cos(angle), np.sin(angle)]

def cloth(length, tension):
    t = clock(length)
    weave = noise(t, 270, 1710) * uneven(t, .029, .12, 1.35)
    fibres = noise(t, 1550, 6250) * uneven(t, .010, .08, 1.45)
    pressure = uneven(t, .088, .35, 1.25)
    # 한 가닥씩 걸렸다 풀리는 마찰. 속도가 바뀔 때 결도 촘촘해진다.
    phase = np.cumsum(uneven(t, .055, 31, 87)) / RATE
    ridges = .5 + .5 * np.maximum(0, np.cos(TAU * phase)) ** 2
    return swell(t) * pressure * ((.46 * weave + .28 * fibres) * (1 - tension * .6)
                                  + tension * ridges * (.63 * weave + .52 * fibres))

def bundle():
    t = clock(.42)
    weight = np.sin(TAU * (85 * t + .7 * (1 - np.exp(-33 * t)))) * strike(t, .004, .060)
    lining = noise(t, 160, 970) * strike(t, .008, .095)
    return .86 * weight + .39 * lining

def metal(freq, decay):
    t = clock(decay * 6)
    ring = np.zeros_like(t)
    for ratio, amp, damping in [(1, .76, 1), (1.47, .40, .68), (2.38, .26, .43), (3.71, .11, .26)]:
        mode = freq * ratio * RNG.uniform(.99, 1.01)
        ring += amp * np.sin(TAU * mode * t) * strike(t, .0006, decay * damping)
    return ring + .23 * noise(t, 1350, 8200) * strike(t, .0004, .006)

def foot(light=False):
    t = clock(.32)
    root = RNG.uniform(92, 125) * (1.32 if light else 1)
    heel = np.sin(TAU * (root * t + .7 * (1 - np.exp(-38 * t)))) * strike(t, .003, .032)
    sole = noise(t, 110, 640) * strike(t, .007, .049)
    toes = np.maximum(0, t - RNG.uniform(.060, .095))
    sand = noise(t, 640, 2980) * strike(toes, .020, .047) * uneven(t, .013, .12, 1.8)
    return .71 * heel + .56 * sole + .39 * sand

def hoof():
    t = clock(.24)
    split = np.maximum(0, t - RNG.uniform(.012, .023))
    shell = np.zeros_like(t)
    for hz, level, decay in [(310, .65, .032), (865, .51, .020), (1610, .31, .012)]:
        pitch = hz * RNG.uniform(.84, 1.16)
        shell += level * (np.sin(TAU * pitch * t) * strike(t, .0008, decay)
                          + .52 * np.sin(TAU * pitch * split) * strike(split, .0015, decay))
    ground = noise(t, 180, 1480) * strike(t, .0015, .029)
    grit = noise(t, 720, 3800) * strike(split, .007, .039)
    return shell + .47 * ground + .22 * grit

def distant_foot(middle_distance):
    t = clock(.34)
    toes = np.maximum(0, t - RNG.uniform(.045, .095))
    earth = noise(t, 90, 570) * strike(t, .010, .047)
    drag = noise(t, 450, 1490) * strike(toes, .021, .063)
    contact = .23 * noise(t, 200, 710) * strike(toes, .008, .029)
    if middle_distance:
        drag += .42 * noise(t, 980, 2580) * strike(toes, .011, .051) * uneven(t, .014, .2, 1.6)
    return .70 * earth + .48 * drag + contact

def murmur(length, base):
    """여러 음절의 윤곽만 남긴 낮은 사람 소리. 대사는 없다."""
    t = clock(length)
    pitch = base * uneven(t, .092, .95, 1.07)
    phase = TAU * np.cumsum(pitch) / RATE
    throat = np.zeros_like(t)
    formant = RNG.uniform(350, 610) * uneven(t, .12, .91, 1.09)
    second = RNG.uniform(960, 1450) * uneven(t, .11, .84, 1.15)
    for harmonic in range(1, 13):
        hz = harmonic * pitch
        shape = .22 + 1.5 * np.exp(-.5 * ((hz - formant) / 105) ** 2)
        shape += .87 * np.exp(-.5 * ((hz - second) / 155) ** 2)
        throat += (shape / harmonic) * np.sin(harmonic * phase)
    syllables = np.cumsum(uneven(t, .18, 2.4, 5.1)) / RATE
    envelope = (.3 + .7 * np.sin(np.pi * syllables) ** 2) * swell(t)
    breaths = noise(t, 570, 2130) * (.09 + .42 * np.cos(np.pi * syllables) ** 6)
    return throat * envelope + breaths * swell(t)

def procession(feet, voices):
    # 서로 다른 속도의 줄. 중경과 원경은 충격의 모서리가 무디어진다.
    for row in range(15):
        cadence = RNG.uniform(.46, .73)
        time = FAR_STEPS + (0 if row == 0 else RNG.uniform(.02, 1.40))
        level = RNG.uniform(.068, .126)
        origin = RNG.uniform(-.62, .42)
        while time < SECONDS:
            pan = origin + .22 * (time - FAR_STEPS) / 6
            put(feet, time, distant_foot(row < 4), level * RNG.uniform(.68, 1.20), pan)
            time += cadence * RNG.uniform(.92, 1.09)
    for person in range(12):
        time = FAR_VOICES + (0 if person == 0 else RNG.uniform(.1, 1.52))
        pitch = RNG.uniform(101, 214)
        pan = RNG.uniform(-.39, .58)
        while time < SECONDS:
            length = RNG.uniform(.40, 1.03)
            put(voices, time, murmur(length, pitch), RNG.uniform(.037, .067), pan)
            time += length + RNG.uniform(.25, .83)

def render():
    names = ('air', 'wrap_bundle', 'garments', 'metal', 'sandals', 'hooves', 'far_steps', 'far_voices')
    tracks = {name: np.zeros((FRAMES, 2), dtype=np.float32) for name in names}
    t = clock(SECONDS)
    for pan in [-.75, .52]:
        air = .010 * noise(t, 85, 760) + .003 * noise(t, 800, 2400)
        put(tracks['air'], 0, air * uneven(t, .44, .50, 1.10), 1, pan)

    for name, cues in [('wrap_bundle', WRAPS), ('garments', GARMENTS)]:
        for time, length, level, tension, pan in cues:
            put(tracks[name], time, cloth(length, tension), level, pan)
    put(tracks['wrap_bundle'], 3.00, bundle(), .43, -.17)
    for time, level, pan in [(4.63, .22, -.13), (5.46, .29, -.02), (5.96, .16, .08)]:
        put(tracks['sandals'], time, foot(), level, pan)
    for time, freq, level, decay, pan in METAL:
        put(tracks['metal'], time, metal(freq, decay), level, pan)
    for i, time in enumerate(SANDALS):
        progress = (time - 12) / 12
        level = (.39 - .14 * progress) * (1 if i % 2 == 0 else .82)
        put(tracks['sandals'], time, foot(), level, -.52 + progress * .94)
    for i, time in enumerate(CHILD_STEPS):
        put(tracks['sandals'], time, foot(light=True), .21 - .003 * i, -.24 + .023 * i)
    for i, time in enumerate(HOOVES):
        level = .43 * (1 if i % 2 == 0 else .68)
        put(tracks['hooves'], time, hoof(), level, -.38 + .045 * i)
    procession(tracks['far_steps'], tracks['far_voices'])

    # 짧은 초기 반사만 섞어 가까운 발과 원경이 한 공간에 놓이게 한다.
    for name, track in tracks.items():
        direct = track.copy()
        send = .13 if name.startswith('far_') else .065
        for delay, amount in [(941, send), (1675, send * .52)]:
            track[delay:] += amount * direct[:-delay, ::-1]
        track[:1440] *= np.linspace(0, 1, 1440)[:, None]
        track[-2160:] *= np.linspace(1, 0, 2160)[:, None]
    return tracks

def master_gain(mix):
    # 매듭과 발굽의 큰 순간만 10ms 앞서 눌러 작은 옷·발소리를 살린다.
    peaks = np.max(np.abs(mix), axis=1)
    held = maximum_filter1d(peaks, size=961)
    reduction = np.minimum(1, .62 / np.maximum(held, .001))
    envelope = uniform_filter1d(reduction, size=721)[:, None]
    return envelope * (10 ** (-2.4 / 20) / np.max(np.abs(mix) * envelope))

def write_pcm(path, samples, gain):
    wavfile.write(path, RATE, np.rint(samples * (gain * 32767)).astype('<i2'))

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=Path(__file__).with_name('mix.wav'))
    parser.add_argument('--stems', type=Path, help='같은 시작점과 마스터 게인의 편집용 트랙 폴더')
    args = parser.parse_args()
    tracks = render()
    mix = sum(tracks.values())
    gain = master_gain(mix)
    write_pcm(args.output, mix, gain)
    if args.stems:
        args.stems.mkdir(parents=True, exist_ok=True)
        for name, track in tracks.items():
            write_pcm(args.stems / (name + '.wav'), track, gain)
