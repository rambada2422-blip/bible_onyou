"""Two original score loops for the wind observations in Exodus 10.

Render with PYTHONDONTWRITEBYTECODE=1 python tools/art-src/palace-locust-score.py.
Wind and wing sounds use filtered noise. Pitched parts reuse the Red Sea synth.
"""
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import numpy as np
from scipy import signal

spec = spec_from_file_location("onyou_score", Path(__file__).with_name("red-sea-score.py"))
score = module_from_spec(spec)
spec.loader.exec_module(score)


def wind(seconds, low, high, rng, flutter=0):
    time = np.arange(round(seconds * score.RATE)) / score.RATE
    band = signal.butter(2, (low, high), btype="bandpass", fs=score.RATE, output="sos")
    breath = signal.sosfilt(band, rng.normal(size=len(time)))
    breath /= np.sqrt(np.mean(breath * breath))
    if flutter:
        # A cluster of wings: two gently drifting pulses, not a continuous whine.
        phase = 2 * np.pi * flutter * time + .56 * np.sin(9 * time)
        breath *= .17 + .83 * (.5 + .5 * np.sin(phase)) ** 2
    return breath * np.sin(np.pi * time / seconds) ** 2


def east():
    beat = .55
    roots = (50, 50, 48, 50, 46, 48, 53, 48)
    mix = np.zeros((round(len(roots) * 4 * beat * score.RATE), 2))
    rng = np.random.default_rng(1013)
    for bar, root in enumerate(roots):
        start = bar * 4 * beat
        for at, interval, gain in ((.02, 0, .35), (.76, 7, .20), (1.02, 3, .23),
                                   (1.52, 7, .14), (2.04, 0, .30), (2.78, 3, .21), (3.46, 7, .17)):
            pulse = score.voice("short_strings", root + interval, beat * .29, rng)
            score.place(mix, gain * pulse, start + at * beat, .54)
        air = wind(1.61, 420, 1520, rng)
        score.place(mix, .036 * air, start + .08, .63)
        for at, length, rate, pan in ((.06, .79, 21., .67), (.66, 1.15, 26., .46)):
            beating = wind(length, 650, 2480, rng, rate)
            score.place(mix, .078 * beating, start + at, pan)
    mix += .065 * np.roll(mix[:, ::-1], round(.054 * score.RATE), axis=0)
    score.encode("palace-locust-east", mix, .40)


def west():
    beat = .94
    roots = (50, 48, 46, 50, 53, 48)
    mix = np.zeros((round(len(roots) * 4 * beat * score.RATE), 2))
    rng = np.random.default_rng(1019)
    for bar, root in enumerate(roots):
        start = bar * 4 * beat
        # The fifth heard in the east cue falls back toward the tonic and hangs.
        for at, interval, duration, gain, pan in ((.04, 7, 1.08, .18, .33),
                                                 (1.37, 3, .91, .14, .48),
                                                 (2.55, 0, 1.34, .16, .63)):
            tone = score.voice("pluck", root + interval, duration * beat, rng)
            score.place(mix, gain * tone, start + at * beat, pan)
        held = score.voice("bow", root - 12, 3.48 * beat, rng)
        score.place(mix, .095 * held, start + .10, .47)
        for at, pan, level in ((0., .24, .043), (.94, .71, .035)):
            air = wind(2.65, 190, 1080, rng)
            score.place(mix, level * air, start + at, pan)
    mix += .09 * np.roll(mix[:, ::-1], round(.147 * score.RATE), axis=0)
    score.encode("palace-locust-west", mix, .35)


if __name__ == "__main__":
    east()
    west()
