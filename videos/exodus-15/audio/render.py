"""출애굽기 15장의 18초 게임 음향. 선율과 장단은 이 장면을 위한 창작이다.

python3 render.py /tmp/onyou-song/song.wav
필요 패키지: numpy, scipy
"""
import argparse
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

RATE = 48000
DURATION = 18
rng = np.random.default_rng(15021)
mix = np.zeros((RATE * DURATION, 2), dtype=np.float64)


def bandpass(samples, low, high):
    sos = butter(3, (low, high), btype='bandpass', fs=RATE, output='sos')
    return sosfilt(sos, samples)


def ramp(value):
    value = np.clip(value, 0, 1)
    return value * value * (3 - 2 * value)


def place(samples, seconds, pan):
    start = round(seconds * RATE)
    count = min(len(samples), len(mix) - start)
    angle = (pan + 1) * np.pi / 4
    mix[start:start + count] += samples[:count, None] * [np.cos(angle), np.sin(angle)]


def shore():
    for pan, offset in ((-.72, 0), (.71, 1.1)):
        t = np.arange(len(mix)) / RATE
        motion = (0.51 + 0.22 * np.sin(2 * np.pi * t / 5.3 + offset)
                  + 0.12 * np.sin(2 * np.pi * t / 3.7 + offset))
        foam = bandpass(rng.normal(size=len(t)), 550, 4100)
        water = bandpass(rng.normal(size=len(t)), 170, 770)
        quiet_verses = 1 - .25 * ramp((t - 1) / 2) * ramp((16 - t) / 2)
        place((foam * .040 + water * .054) * motion * quiet_verses, 0, pan)


def humming(start, length, fundamental, level, pan, cents, vowel):
    t = np.arange(round(RATE * length)) / RATE
    tremble = 0.0013 * np.sin(2 * np.pi * rng.uniform(4.3, 5.2) * t + rng.uniform(0, 6))
    drift = -.008 * np.exp(-t / .075) + .0015 * np.sin(t * 3 + rng.uniform(0, 6))
    freq = fundamental * 2 ** (cents / 1200)
    phase = 2 * np.pi * np.cumsum(freq * (1 + tremble + drift)) / RATE
    # Muted vowel: a soft fundamental and breathy formants without any lyrics.
    voice = np.zeros_like(t)
    for n in range(1, 14):
        hz = freq * n
        weight = (0.7 / n ** 1.65
                  + .24 * np.exp(-.5 * ((hz - vowel) / 140) ** 2) / n ** .58
                  + .12 * np.exp(-.5 * ((hz - 1090) / 200) ** 2) / n ** .65)
        voice += weight * np.sin(n * phase + .18 * n)
    breath = bandpass(rng.normal(size=len(t)), 800, 2500)
    env = ramp(t / min(.16, length / 3)) * ramp((length - t) / min(.25, length / 2))
    place((voice + .042 * breath) * env * level, start, pan)


def sing_phrase(start, notes, dynamics):
    # Three singers with independent onsets, register, position and vibrato.
    for pan, delay, ratio, gain, cents, vowel in [
        (-.19, .00, 1., 1., -3, 490),
        (.22, .074, 1., .54, 8, 620),
        (.04, .12, .5, .67, -6, 400),
    ]:
        for offset, duration, pitch, accent in notes:
            humming(start + delay + offset, duration, pitch * ratio,
                    dynamics * gain * accent, pan, cents, vowel)


def drum(start, strength, pan, pitch, edge):
    t = np.arange(round(.63 * RATE)) / RATE
    body = np.zeros_like(t)
    for multiple, volume, decay in [(1., .83, .126), (1.53, .42, .100),
                                    (2.13, .24, .065), (3.01, .12, .046)]:
        phase = 2 * np.pi * pitch * multiple * (t + .0043 * (1 - np.exp(-t / .034)))
        body += volume * np.sin(phase) * np.exp(-t / decay)
    skin = bandpass(rng.normal(size=len(t)), 700 if edge else 480, 4900)
    tap = (.52 if edge else .31) * skin * np.exp(-t / (.042 if edge else .033))
    strike = strength * (body * (.74 if edge else 1) + tap)
    place(strike * ramp(t / .0025) * ramp((.63 - t) / .08), start, pan)


def render(output):
    shore()
    sing_phrase(.45, [(0, 1.19, 246.94, .85), (1.14, .94, 293.66, .94),
                      (2.02, 1.38, 329.63, 1.), (3.38, 1.63, 293.66, .90)], .104)
    # The first drum is close; the responses spread out across the shore.
    for offset, strength, edge in [(0, .35, False), (.82, .17, True),
                                   (1.22, .27, False), (1.65, .13, True)]:
        for start in (6.14, 8.14, 10.14):
            drum(start + offset, strength, -.15, 154 if edge else 132, edge)
    for pan, delay, pitch, gain in [(-.15, .00, 132, 1.), (.49, .13, 160, .60),
                                    (-.53, .23, 183, .43)]:
        for t, accent, edge in [(0,.29,False), (.63,.13,True), (1.06,.23,False),
                                (1.66,.14,True), (2.10,.25,False), (2.80,.14,True),
                                (3.17,.25,False), (3.82,.13,True), (4.58,.28,False)]:
            drum(12.05 + delay + t, accent * gain, pan, pitch * (1.08 if edge else 1), edge)
    sing_phrase(12.38, [(0, 1.08, 293.66, .86), (1.06, 1.10, 329.63, .90),
                       (2.10, .88, 293.66, 1.), (2.95, 1.36, 246.94, .80)], .069)
    dry = mix.copy()
    for ms, gain in [(39, .080), (73, .045), (121, .027)]:
        shift = round(ms * RATE / 1000)
        mix[shift:] += dry[:-shift, ::-1] * gain
    # Leave headroom for AAC and avoid bass rumble on phone speakers.
    filtered = sosfilt(butter(3, 85, btype='highpass', fs=RATE, output='sos'), mix, axis=0)
    t = np.arange(len(filtered)) / RATE
    filtered *= (ramp(t / .32) * ramp((DURATION - t) / .95))[:, None]
    filtered *= .68 / np.max(np.abs(filtered))
    wavfile.write(output, RATE, np.round(filtered * 32767).astype(np.int16))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    render(parser.parse_args().output)
