"""Two original listening-station loops for Exodus 9:18–35.

Run with PYTHONDONTWRITEBYTECODE=1 python tools/art-src/palace-hail-score.py.
Ice, thunder and wind use filtered noise; the instruments come from the
project's Red Sea score synthesizer. No samples or instrument banks are used.
"""
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import numpy as np
from scipy import signal

spec = spec_from_file_location("onyou_score", Path(__file__).with_name("red-sea-score.py"))
score = module_from_spec(spec)
spec.loader.exec_module(score)

MOTIF = (62, 65, 64)


def gust(seconds, band, rng):
    time = np.arange(round(seconds * score.RATE)) / score.RATE
    filt = signal.butter(2, band, btype="bandpass", fs=score.RATE, output="sos")
    air = signal.sosfilt(filt, rng.normal(size=len(time)))
    air /= np.sqrt(np.mean(air * air))
    return air * np.sin(np.pi * time / seconds) ** 2


def ice(rng):
    length = rng.uniform(.052, .104)
    time = np.arange(round(length * score.RATE)) / score.RATE
    phase = 2 * np.pi * rng.uniform(610, 900) * time
    ring = np.sin(phase) + .42 * np.sin(2.43 * phase) + .21 * np.sin(3.57 * phase)
    return ring * np.exp(-60 * time) * np.minimum(time / .002, 1) * np.minimum((length - time) / .009, 1)


def storm():
    beat = .64
    roots = (38, 38, 41, 36, 38, 43, 41, 36)
    mix = np.zeros((round(4 * beat * len(roots) * score.RATE), 2))
    rng = np.random.default_rng(918)
    for bar, root in enumerate(roots):
        start = bar * 4 * beat
        for offset, gain in ((.012, .44), (1.52, .22), (2.02, .34)):
            drum = score.voice("low_drum", root, .37, rng)
            score.place(mix, gain * drum, start + offset * beat, .46)
        for offset, note in zip((.05, .81, 2.18), MOTIF):
            clipped = score.voice("short_strings", note - 12, .22, rng)
            score.place(mix, clipped * .25, start + offset * beat, .36)
        # Distinct near and far ice contacts. A quieter bar leaves air around
        # the distant thunder so a phone speaker can separate it from the drum.
        offsets = (.06, .80, 1.16, 1.83, 2.34, 2.69, 3.36) if bar % 4 != 3 else (.09, 1.26, 2.78)
        for offset in offsets:
            when = start + (offset + rng.uniform(-.045, .045)) * beat
            score.place(mix, ice(rng) * rng.uniform(.09, .20), when, rng.uniform(.25, .76))
        if bar in (1, 5):
            roll = gust(2.02, (83, 254), rng)
            score.place(mix, .084 * roll, start + .81, .46)
        score.place(mix, .024 * gust(2.19, (310, 1300), rng), start + .07, .63)
    mix += .10 * np.roll(mix[:, ::-1], round(.061 * score.RATE), axis=0)
    score.encode("palace-hail-storm", mix, .48)


def goshen():
    beat = 1.12
    roots = (50, 46, 48, 50, 55, 50)
    mix = np.zeros((round(4 * beat * len(roots) * score.RATE), 2))
    rng = np.random.default_rng(926)
    for bar, root in enumerate(roots):
        start = bar * 4 * beat
        wind = gust(3.42, (260, 1220), rng)
        score.place(mix, wind * .035, start + .17, .37 if bar % 2 else .67)
        drone = score.voice("bow", root, 3.1 * beat, rng)
        score.place(mix, drone * .105, start + .14, .42)
        # Spread the same D–F–E phrase over two bars, separated by breaths.
        notes = ((.12, MOTIF[0], 1.10), (2.31, MOTIF[1], .73)) if bar % 2 == 0 else ((.54, MOTIF[2], 1.30),)
        for offset, pitch, duration in notes:
            reed = score.voice("reed", pitch, duration * beat, rng)
            score.place(mix, reed * .19, start + offset * beat, .57)
    mix += .08 * np.roll(mix[:, ::-1], round(.122 * score.RATE), axis=0)
    score.encode("palace-hail-goshen", mix, .34)


if __name__ == "__main__":
    storm()
    goshen()
