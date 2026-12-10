"""출 14:1–14 바다 앞의 진영. Python 3 + NumPy + SciPy로 24초 폴리를 합성한다."""

import argparse
from pathlib import Path
from runpy import run_path
from types import SimpleNamespace

import numpy as np
from scipy.signal import butter, sosfilt


HERE = Path(__file__).resolve().parent
# 같은 가족의 짐, 샌들, 흙길에 앞 장면의 폴리 음색을 쓴다.
foley = SimpleNamespace(**run_path(str(HERE.parents[2] / "exodus-12/departure/06/render.py")))
RATE, FPS, SECONDS = foley.RATE, 24, 24

# 24fps, 전체 영상의 첫 프레임 = 0. 손과 발에 맞출 동작의 시작점.
ADULT_STEPS = (10, 24, 38, 52)
CHILD_STEPS = (3, 14, 25, 36, 46, 57)
BAG_LANDS = 97
DISTANT_HOOVES = 152
FIRST_WHEEL = 144 + 60
CROWD_TURNS = (288 + 19, 288 + 48, 288 + 85)
OPEN_HAND = 432 + 11
FATHER_LISTENS = 432 + 60
MOTHER_LISTENS = 432 + 78
WAVES_ALONE = 432 + 103


def at(track, frame, sound, gain, pan):
    foley.put(track, frame / FPS, sound, gain, pan)


def envelope(points):
    frames, levels = zip(*points)
    return np.interp(np.arange(RATE * SECONDS), np.array(frames) * (RATE // FPS), levels)


def shoreline(track):
    # 먼 물결 한 층, 가까이 와서 부서지고 모래 위로 빠지는 잔물결 두 층.
    t = foley.clock(SECONDS)
    base = .015 * foley.noise(t, 115, 720) + .006 * foley.noise(t, 650, 1900)
    at(track, 0, base * foley.uneven(t, .52, .66, 1.2), 1, .23)
    rng = np.random.default_rng(1401)
    for first, pan, level in [(0, .50, .12), (21, .12, .057)]:
        frame = first
        while frame < SECONDS * FPS:
            length = rng.uniform(1.6, 2.8)
            t = foley.clock(length)
            phase = t / length
            surge = np.interp(phase, [0, .14, .34, .61, 1], [0, .24, 1, .25, 0])
            foam = np.interp(phase, [0, .19, .36, .53, .88, 1], [0, 0, .76, 1, .13, 0])
            shore = foley.noise(t, 150, 920) * surge
            fizz = foley.noise(t, 840, 5400) * foley.uneven(t, .037, .26, 1.3)
            at(track, frame, .78 * shore + .54 * foam * fizz, level * rng.uniform(.78, 1.1), pan)
            # 물이 얕게 찰랑일 때만 짧은 물방울 공명이 부딪힌다.
            for _ in range(rng.integers(6, 12)):
                drop = foley.clock(.05)
                pitch = rng.uniform(560, 1600)
                bubble = np.sin(foley.TAU * pitch * (drop + 4 * drop**2))
                bubble *= foley.strike(drop, .002, rng.uniform(.005, .013))
                at(track, frame + length * FPS * rng.uniform(.24, .68), bubble, level * .25, pan)
            frame += rng.uniform(1.44, 2.48) * FPS
    track *= envelope([(0, 1), (140, .91), (210, .58), (310, .49),
                       (417, .49), (OPEN_HAND, .60), (FATHER_LISTENS, .96),
                       (WAVES_ALONE, 1), (576, 1)])[:, None]


def unloading(baggage, feet):
    for i, frame in enumerate(ADULT_STEPS):
        at(feet, frame, foley.foot(), .18 + .025 * i, -.20 + .10 * i)
    for i, frame in enumerate(CHILD_STEPS):
        at(feet, frame, foley.foot(light=True), .14, .12 + .04 * i)
    for frame in (8, 22, 36, 50, 63, 77, 91, 105, 119, 133):
        at(feet, frame, foley.distant_foot(False), .061, -.32)
    at(baggage, 49, foley.cloth(.68, .48), .20, .10)
    at(baggage, 69, foley.cloth(1.12, .72), .26, .16)
    at(baggage, BAG_LANDS, foley.bundle(), .93, .20)
    t = foley.clock(.24)
    grit = foley.noise(t, 550, 2650) * foley.strike(t, .004, .033)
    at(baggage, BAG_LANDS, grit, .18, .20)
    at(baggage, BAG_LANDS + 1, foley.cloth(.30, .20), .21, .20)


def chariots(hooves, wheels):
    rng = np.random.default_rng(1408)
    # 말의 보폭 안에서 네 번의 접지가 무리를 이룬다. 먼지 속 두 번째 말은 한 박자 늦다.
    for offset, pan, strength in [(0, -.51, 1), (9, -.69, .55)]:
        frame = DISTANT_HOOVES + offset
        while frame < 435:
            for beat, weight in [(0, .83), (2.4, .62), (6.3, 1), (8.7, .78)]:
                at(hooves, frame + beat, foley.hoof(), strength * weight * rng.uniform(.8, 1.2), pan)
            frame += FPS / 1.65
    # 나무 테가 흙길에 구르는 마찰, 돌을 넘는 바퀴와 그 뒤에 흔들리는 차체.
    t = foley.clock((453 - FIRST_WHEEL) / FPS)
    gravel = foley.noise(t, 90, 430) * foley.uneven(t, .039, .15, 1.2)
    at(wheels, FIRST_WHEEL, gravel * foley.strike(t, .10, 20), .23, -.48)
    frame = FIRST_WHEEL
    while frame < 448:
        t = foley.clock(.19)
        wood = np.zeros_like(t)
        for hz, amplitude, decay in [(158, .89, .044), (440, .77, .028), (870, .46, .016)]:
            mode = hz * rng.uniform(.86, 1.14)
            wood += amplitude * np.sin(foley.TAU * mode * t) * foley.strike(t, .001, decay)
        wood += .47 * foley.noise(t, 360, 2120) * foley.strike(t, .002, .017)
        weight = rng.uniform(.72, 1.12)
        at(wheels, frame, wood, weight, -.49)
        at(wheels, frame + 1.5, wood, weight * .38, -.4)
        frame += rng.uniform(6.6, 11.3)
    # 대열이 가까워지면서 고역과 음량이 함께 열린다. 군중이 돌아설 때 뒤로 물린다.
    detail = envelope([(DISTANT_HOOVES, 0), (FIRST_WHEEL, .12), (280, .78), (335, .95)])
    level = envelope([(DISTANT_HOOVES, .036), (FIRST_WHEEL, .115), (268, .23),
                      (295, .25), (337, .13), (418, .061), (453, 0)])
    for track, gain in [(hooves, .86), (wheels, 1.24)]:
        far = sosfilt(butter(2, 690, fs=RATE, output="sos"), track, axis=0)
        track[:] = (far + (track - far) * detail[:, None]) * (level * gain)[:, None]


def listeners(crowd, feet):
    rng = np.random.default_rng(1410)
    # 어깨 너머 컷에서 가족의 마지막 한 걸음. 뒤따르는 두 발은 03의 아이와 머리짐 이웃.
    at(feet, 144 + 17, foley.foot(), .16, .48)
    at(feet, 288 + 58, foley.foot(light=True), .19, .01)
    at(feet, 288 + 95, foley.distant_foot(True), .14, .40)
    # 앞·중간·뒤 무리의 짧은 숨과 웅성거림이 차례로 포개진다.
    for row, (start, pan) in enumerate(zip(CROWD_TURNS, (-.55, -.18, .25))):
        at(feet, start, foley.foot(), .26 - .045 * row, pan)
        at(feet, start + 3, foley.cloth(.27, .5), .14, pan)
        for person in range(4):
            onset = start + person * rng.uniform(2, 4)
            pitch = rng.uniform(115, 245)
            position = pan + rng.uniform(-.18, .18)
            while onset < WAVES_ALONE:
                length = rng.uniform(.38, 1.1)
                at(crowd, onset, foley.murmur(length, pitch), rng.uniform(.08, .13), position)
                onset += FPS * (length + rng.uniform(.16, .72))
    crowd *= envelope([(CROWD_TURNS[0], .64), (CROWD_TURNS[-1], 1.12), (423, 1.06),
                       (OPEN_HAND, .75), (FATHER_LISTENS, .25), (MOTHER_LISTENS, .12),
                       (WAVES_ALONE, 0)])[:, None]
    # 마지막으로 아이가 품에 안은 옷을 풀어 쥐며 모세를 올려다본다.
    at(feet, 432 + 70, foley.cloth((103 - 70) / FPS, .16), .071, -.24)


def render():
    tracks = {name: np.zeros((RATE * SECONDS, 2), dtype=np.float32)
              for name in ("shore", "baggage", "feet", "hooves", "wheels", "crowd")}
    shoreline(tracks["shore"])
    unloading(tracks["baggage"], tracks["feet"])
    chariots(tracks["hooves"], tracks["wheels"])
    listeners(tracks["crowd"], tracks["feet"])
    for track in tracks.values():
        track[:960] *= np.linspace(0, 1, 960)[:, None]
        track[-3840:] *= np.linspace(1, 0, 3840)[:, None]
    return tracks


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=HERE / "mix.wav")
    parser.add_argument("--stems", type=Path, help="0초부터 함께 놓을 24초 편집 트랙 저장 폴더")
    args = parser.parse_args()
    tracks = render()
    mix = sum(tracks.values())
    gain = foley.master_gain(mix)
    foley.write_pcm(args.output, mix, gain)
    if args.stems:
        args.stems.mkdir(parents=True, exist_ok=True)
        for name, track in tracks.items():
            foley.write_pcm(args.stems / (name + ".wav"), track, gain)


if __name__ == "__main__":
    main()
