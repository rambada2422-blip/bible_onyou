"""출 13:17–22. 다섯 컷의 폴리를 합성한다. 24fps 기준, 첫 프레임은 0."""
import argparse
import importlib.util
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

# 직전 장면과 같은 가족, 가축, 흙길이다. EX08 편집 원본의 마른 단발음을 공유한다.
HERE = Path(__file__).resolve().parent
PREVIOUS = HERE.parents[2] / "exodus-12/departure/06/render.py"
spec = importlib.util.spec_from_file_location("departure_foley", PREVIOUS)
foley = importlib.util.module_from_spec(spec)
spec.loader.exec_module(foley)

RATE = foley.RATE
FPS = 24
DURATION = 30
SIZE = RATE * DURATION
TAU = 2 * np.pi

# 각 줄의 시각은 영상 처음부터 센 프레임. 둘씩 짚는 발굽은 굽이에서 멀어진다.
HOOF_FRAMES = [6, 13, 22, 29, 43, 50, 60, 68, 82, 89, 99, 108, 123, 130]
FIRST_STEPS = [15, 30, 47, 63, 80, 97, 115, 132]
# 천을 들어 올림, 펼침, 주름이 넘어감, 밧줄이 멎을 때 자락이 팽팽해짐.
CANVAS = [(147, .64, .23), (161, .96, .31), (184, .52, .17),
          (216, .43, .13), (260, .46, .18)]
# 시작 프레임, 손이 미끄러지는 시간, 힘
ROPE = [(198, .79, .29), (224, .49, .21), (246, .68, .32)]
DAY_GUST = 288
NIGHT_STEPS = [435, 451, 467, 482, 499, 516, 532, 550, 566,
               582, 598, 615, 632, 648, 666, 683, 701, 716]
FAR_FEET = 576
FAR_VOICES = 588


def place(track, frame, sound, gain, pan):
    start = round(frame * RATE / FPS)
    n = min(len(sound), SIZE - start)
    angle = (pan + 1) * np.pi / 4
    track[start:start+n] += sound[:n, None] * gain * np.array([np.cos(angle), np.sin(angle)])


def wind(track):
    # 기저 바람은 한 테이크. 중앙의 바람과 좌우의 서로 다른 결은 모노에서도 합쳐진다.
    t = foley.clock(DURATION)
    level = np.interp(t, [0, 5.5, 7, 10.5, 14.5, 16.5, 19, 24, 30],
                      [.026, .034, .019, .023, .064, .056, .015, .017, .021])
    for pan, gain in [(0, .72), (-.76, .38), (.72, .41)]:
        breath = foley.uneven(t, .64, .57, 1.23)
        air = .67 * foley.noise(t, 72, 390) + .37 * foley.noise(t, 350, 1650)
        place(track, 0, air * breath * level, gain, pan)

    # 낮에 돌을 지나며 밝아지는 두 번의 돌풍. 두 번째 꼬리는 밤 컷으로 넘어간다.
    for frame, duration, gain, pan in [(DAY_GUST, 4.05, .143, -.26), (362, 3.45, .10, .34)]:
        t = foley.clock(duration)
        crest = foley.swell(t) * foley.uneven(t, .31, .74, 1.16)
        body = .45 * foley.noise(t, 120, 660) + .41 * foley.noise(t, 520, 1850)
        sand = .23 * foley.noise(t, 1680, 4100) * crest
        place(track, frame, (body + sand) * crest, gain, pan)


def tent(tracks):
    for i, (frame, duration, gain) in enumerate(CANVAS):
        t = foley.clock(duration)
        billow = foley.noise(t, 95, 470) * foley.uneven(t, .085, .20, 1.22)
        sheet = .80 * foley.cloth(duration, .22) + .74 * billow * foley.swell(t)
        place(tracks["canvas"], frame, sheet, gain, -.27 + .09 * i)
    for frame, duration, gain in ROPE:
        t = foley.clock(duration)
        # 밧줄의 꼬임이 손에 걸렸다가 풀린다. 당길수록 결이 빨라진 뒤 짧게 멎는다.
        speed = np.interp(t / duration, [0, .32, .76, 1], [19, 62, 47, 16])
        phase = TAU * np.cumsum(speed * foley.uneven(t, .029, .78, 1.20)) / RATE
        ribs = .15 + .85 * np.maximum(0, np.cos(phase)) ** 1.6
        fibre = .82 * foley.noise(t, 430, 2100) + .30 * foley.noise(t, 1700, 4700)
        drag = foley.swell(t) * ribs * fibre
        place(tracks["rope"], frame, drag, gain, .25)
        # 짧게 죄어지는 마지막 마찰과 장력이 실리는 둔탁한 천 울림.
        stop = foley.clock(.18)
        catch = (.65 * foley.noise(stop, 130, 550) + .25 * foley.noise(stop, 500, 2100))
        place(tracks["rope"], frame + duration * FPS, catch * foley.strike(stop, .003, .034),
              gain * .75, .20)


def road(tracks):
    for i, frame in enumerate(HOOF_FRAMES):
        distance = frame / 144
        level = (.58 - .31 * distance) * (1 if i % 2 == 0 else .75)
        place(tracks["hooves"], frame, foley.hoof(), level, -.46 + .77 * distance)
    for i, frame in enumerate(FIRST_STEPS):
        place(tracks["near_steps"], frame, foley.foot(), .23 - i * .010, -.22 + i * .04)
    # 화폭 뒤의 도착 행렬, 낮바람 아래 이어지는 일행.
    for frame in [151, 173, 193, 216, 239, 263, 306, 323, 339, 356, 374, 393, 410, 428]:
        place(tracks["middle_steps"], frame, foley.distant_foot(True), .087, .34)
    for i, frame in enumerate(NIGHT_STEPS):
        # 밤에는 샌들의 뒤꿈치와 흙을 미는 앞꿈치가 드러난다. 마지막 컷에서도 보폭을 잇는다.
        level = np.interp(frame, [435, 550, 582, 716], [.40, .46, .48, .34])
        place(tracks["near_steps"], frame, foley.foot(), level * (1 - .12 * (i % 2)),
              -.29 + .10 * (i % 2))
    for frame in [459, 471, 484, 515, 528, 541, 588, 602, 617, 651, 665, 680, 694]:
        place(tracks["near_steps"], frame, foley.foot(light=True), .14, .28)


def procession(tracks, rng):
    # 서로 다른 보폭과 출발 시각을 가진 먼 줄. 선두의 걷는 윤곽을 남기고 겹 수를 늘린다.
    for row in range(15):
        frame = FAR_FEET + (0 if row == 0 else rng.uniform(1, 42))
        cadence = rng.uniform(11.5, 18.5)
        pan = rng.uniform(-.61, .60)
        while frame < FPS * DURATION:
            level = (.077 if row < 4 else .048) * rng.uniform(.77, 1.13)
            place(tracks["far_steps"], frame, foley.distant_foot(False), level, pan)
            frame += cadence * rng.uniform(.91, 1.08)

    # 말의 뜻은 들리지 않을 거리. 서로 다른 음역과 호흡 사이에 틈을 둔다.
    soften = butter(2, 1280, fs=RATE, output="sos")
    for person in range(11):
        frame = FAR_VOICES + (0 if person == 0 else rng.uniform(2, 39))
        pitch, pan = rng.uniform(105, 213), rng.uniform(-.54, .56)
        while frame < FPS * DURATION:
            length = rng.uniform(.55, 1.20)
            voice = sosfilt(soften, foley.murmur(length, pitch))
            place(tracks["far_voices"], frame, voice, rng.uniform(.046, .083), pan)
            frame += (length + rng.uniform(.22, .78)) * FPS


def render():
    foley.RNG = np.random.default_rng(131722)
    names = ("wind", "hooves", "canvas", "rope", "near_steps", "middle_steps", "far_steps", "far_voices")
    tracks = {name: np.zeros((SIZE, 2), dtype=np.float32) for name in names}
    wind(tracks["wind"])
    tent(tracks)
    road(tracks)
    procession(tracks, foley.RNG)
    for name, track in tracks.items():
        if name.startswith("far_"):
            # 짧은 반사음을 더해 뒤로 물린다. 직접음의 위상은 그대로 둔다.
            dry = track.copy()
            for delay, gain in [(.033, .18), (.071, .12), (.116, .069)]:
                n = round(RATE * delay)
                track[n:] += dry[:-n, ::-1] * gain
        track[:2400] *= np.linspace(0, 1, 2400)[:, None]
        track[-5760:] *= np.linspace(1, 0, 5760)[:, None]
    return tracks


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=HERE / "mix.wav")
    parser.add_argument("--stems", type=Path, help="모든 트랙을 0초부터 같은 게인으로 내보낼 폴더")
    args = parser.parse_args()
    tracks = render()
    mix = sum(tracks.values())
    # 피크가 겹치는 순간만 부드럽게 누른다. 같은 게인을 적용해 트랙 합이 마스터와 맞는다.
    gain = foley.master_gain(mix)

    def write(path, samples):
        wavfile.write(path, RATE, np.rint(samples * gain * 32767).astype("<i2"))

    write(args.output, mix)
    if args.stems:
        args.stems.mkdir(parents=True, exist_ok=True)
        for name, track in tracks.items():
            write(args.stems / (name + ".wav"), track)


if __name__ == "__main__":
    main()
