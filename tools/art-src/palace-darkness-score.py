"""Render the two original observation cues for Exodus 10:21–23.

Run with PYTHONDONTWRITEBYTECODE=1 python tools/art-src/palace-darkness-score.py.
The two rooms share a descending A–E–D figure. All sound is synthesized.
"""
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import numpy as np

spec = spec_from_file_location("onyou_score", Path(__file__).with_name("red-sea-score.py"))
score = module_from_spec(spec)
spec.loader.exec_module(score)


def felt_mallet(note, seconds):
    time = np.arange(round(seconds * score.RATE)) / score.RATE
    phase = 2 * np.pi * 440 * 2 ** ((note - 69) / 12) * time
    # A warm wooden fundamental and two quickly dying struck partials.
    sound = (np.sin(phase) * np.exp(-6.5 * time)
             + .29 * np.sin(2.98 * phase) * np.exp(-22 * time)
             + .08 * np.sin(5.53 * phase) * np.exp(-45 * time))
    envelope = np.minimum(1, time / .009) * np.minimum(1, (seconds - time) / .08)
    return sound * envelope


def dark_room():
    beat = .84
    roots = [50, 50, 48, 48, 45, 50]
    taps = [
        [(0, 69), (2.5, 64)], [(1.25, 62)], [(0, 67), (2.5, 62)],
        [(1.25, 60)], [(0, 64), (2.5, 57)], [(1.25, 62)],
    ]
    mix = np.zeros((round(len(roots) * 4 * beat * score.RATE), 2))
    rng = np.random.default_rng(1022)
    for i, root in enumerate(roots):
        start = i * 4 * beat
        bow = score.voice("bow", root, 2.55, rng)
        score.place(mix, .082 * bow, start + .07, .46)
        for at, pitch in taps[i]:
            score.place(mix, .20 * felt_mallet(pitch, .79), start + beat * at, .45)
    # A single small reflection lets the alternating notes recede indoors.
    mix += .085 * np.roll(mix[:, ::-1], round(.071 * score.RATE), axis=0)
    score.encode("palace-darkness-room", mix, .32)


def lit_room():
    # Two groups of three, with strings answering at different heights.
    beat = .51
    voicings = [(50, 57, 62), (47, 54, 62), (43, 55, 62),
                (45, 57, 64), (43, 55, 59), (50, 57, 62)]
    melody = [
        [(0, 69, 1.7), (3, 64, 1.5)], [(0, 62, 3.8)],
        [(1, 67, 1.5), (3.5, 69, 1.6)], [(0, 71, 1.3), (2, 69, 1.4)],
        [(0, 67, 1.9), (3, 64, 1.5)], [(0, 62, 3.7)],
    ]
    mix = np.zeros((round(len(voicings) * 6 * beat * score.RATE), 2))
    rng = np.random.default_rng(1023)
    for i, chord in enumerate(voicings):
        start = i * 6 * beat
        for at, tone, level, pan in [(0, 0, .38, .42), (2, 1, .26, .59),
                                     (3, 2, .31, .64), (4.5, 1, .24, .36)]:
            string = score.voice("pluck", chord[tone], .87, rng)
            score.place(mix, level * string, start + beat * at, pan)
        for at, pitch, duration in melody[i]:
            reed = score.voice("reed", pitch, duration * beat, rng)
            score.place(mix, .125 * reed, start + beat * at + .04, .53)
    mix += .09 * np.roll(mix[:, ::-1], round(.116 * score.RATE), axis=0)
    score.encode("palace-darkness-light", mix, .36)


if __name__ == "__main__":
    dark_room()
    lit_room()
