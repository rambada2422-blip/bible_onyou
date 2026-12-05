"""Render the two close-up cues for the Passover room. All instruments are synthesized."""
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import numpy as np
from scipy import signal

spec = spec_from_file_location("onyou_score", Path(__file__).with_name("red-sea-score.py"))
score = module_from_spec(spec)
spec.loader.exec_module(score)


def knock(frequency, seconds):
    """A small wooden vessel rings briefly after a soft tap on its rim."""
    t = np.arange(round(seconds * score.RATE)) / score.RATE
    wave = sum(level * np.cos(2 * np.pi * frequency * ratio * t) * np.exp(-t / decay)
               for ratio, level, decay in [(1, .75, .105), (2.41, .30, .063), (4.05, .13, .034)])
    return wave * np.minimum(t / .004, 1) * np.minimum((seconds - t) / .035, 1)


def string(mix, rng, pitch, when, length, level, pan):
    score.place(mix, score.voice('pluck', pitch, length, rng) * level, when, pan)


def finish(name, mix, peak):
    # Fold the room reflection across the join, then taper the last few PCM samples.
    mix += .095 * np.roll(mix[:, ::-1], round(.074 * score.RATE), axis=0)
    taper = np.sin(np.linspace(0, np.pi / 2, round(.009 * score.RATE))) ** 2
    mix[:len(taper)] *= taper[:, None]
    mix[-len(taper):] *= taper[::-1, None]
    score.encode(name, mix, peak)


def table():
    # A plucked third opens each question; hollow wood answers from across the table.
    beat = .72
    chords = [(48, 55, 64), (45, 52, 60), (41, 53, 65), (43, 55, 62),
              (48, 55, 64), (41, 53, 60), (43, 55, 62), (48, 55, 60)]
    mix = np.zeros((round(8 * 3 * beat * score.RATE), 2))
    rng = np.random.default_rng(1208)
    for i, (bass, middle, top) in enumerate(chords):
        at = i * 3 * beat
        string(mix, rng, bass, at, 1.27, .35, .43)
        string(mix, rng, middle, at + beat * .54, 1.04, .25, .36)
        string(mix, rng, top, at + beat * (1.04 if i % 2 == 0 else 1.56), .89, .34, .61)
        if i in (1, 3, 5):
            string(mix, rng, top - 2, at + beat * 2.37, .68, .15, .56)
        hit = knock(440 * 2 ** ((middle + 7 - 69) / 12), .38)
        score.place(mix, .14 * hit, at + beat * 1.78, .62)
        if i % 2 == 0:
            score.place(mix, .075 * hit, at + beat * 2.51, .34)
    finish('passover-table', mix, .35)


def leather(rng):
    t = np.arange(round(.19 * score.RATE)) / score.RATE
    grit = signal.sosfilt(signal.butter(2, [620, 2000], fs=score.RATE, btype='bandpass',
                                        output='sos'), rng.normal(size=len(t)))
    return grit * (1 - np.exp(-58 * t)) * np.exp(-22 * t) * np.minimum((.19 - t) / .04, 1)


def ready():
    # Alternating soft heel and strap on two beats, answered by a staff touching earth.
    beat = .67
    roots = [45, 45, 41, 43, 45, 48, 41, 43, 45, 41, 43, 45]
    melody = [64, 60, 65, 62, 64, 67, 65, 62, 60, 65, 62, 64]
    mix = np.zeros((round(12 * 2 * beat * score.RATE), 2))
    rng = np.random.default_rng(1211)
    for i, (root, pitch) in enumerate(zip(roots, melody)):
        at = i * 2 * beat
        score.place(mix, .23 * score.voice('low_drum', 40, .22, rng), at, .45)
        score.place(mix, .15 * leather(rng), at + beat * .68, .39)
        score.place(mix, .17 * knock(218, .23), at + beat, .58)
        string(mix, rng, root + 7, at + .035, .82, .26, .42)
        string(mix, rng, pitch, at + beat * (1.44 if i % 3 else .45), .72, .26, .57)
        if i in (1, 4, 8, 10):
            string(mix, rng, pitch - 2, at + beat * 1.73, .52, .14, .51)
    finish('passover-ready', mix, .37)


if __name__ == '__main__':
    table()
    ready()
