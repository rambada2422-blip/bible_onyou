"""Original paired loops for Exodus 12. Render with Python, NumPy, SciPy and ffmpeg.

The three notes F–G–E are first heard through the quiet of a room and then
picked up by the families' walking rhythm. All instruments are synthesized.
"""
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import numpy as np
from scipy import signal

spec = spec_from_file_location("onyou_score", Path(__file__).with_name("red-sea-score.py"))
score = module_from_spec(spec)
spec.loader.exec_module(score)


def instrument(mix, rng, kind, pitch, start, length, level, pan):
    score.place(mix, level * score.voice(kind, pitch, length, rng), start, pan)


def encode_loop(name, mix, peak):
    # Taper the partial ringing across the MP3 encoder boundary by 10 ms.
    ramp = np.sin(np.linspace(0, np.pi / 2, round(.010 * score.RATE))) ** 2
    mix[:len(ramp)] *= ramp[:, None]
    mix[-len(ramp):] *= ramp[::-1, None]
    score.encode(name, mix, peak)


def house():
    beat = .88
    # Eight slow bars of three. Let the bowed fifth and breath decay into the rests.
    roots = [45, 45, 41, 48, 43, 41, 40, 45]
    phrases = [
        [(0, 65, 1.25), (1.75, 67, .73)], [(.2, 64, 1.65)],
        [(1, 60, 1.25)], [(0, 64, 1.05), (1.5, 62, .9)],
        [(.3, 62, 1.6)], [(1, 65, 1.05)], [(0, 64, 1.55)],
        [(1.1, 60, 1.32)],
    ]
    mix = np.zeros((round(len(roots) * 3 * beat * score.RATE), 2))
    rng = np.random.default_rng(1207)
    for i, root in enumerate(roots):
        at = i * 3 * beat
        instrument(mix, rng, "bow", root, at - .08, beat * 2.82, .135, .40)
        instrument(mix, rng, "pluck", root + 12, at, 1.38, .205, .57)
        if i in (1, 3, 6):
            instrument(mix, rng, "pluck", root + 7, at + 2.4 * beat, .65, .14, .30)
        for offset, pitch, length in phrases[i]:
            instrument(mix, rng, "reed", pitch, at + beat * offset + .08, beat * length, .12, .55)
    # Short indoor reflections. Circular mixing preserves the last note's tail.
    mix += .10 * np.roll(mix[:, ::-1], round(.091 * score.RATE), axis=0)
    encode_loop("palace-midnight-house", mix, .33)


def footstep(rng, firm):
    t = np.arange(round(.19 * score.RATE)) / score.RATE
    grain = signal.sosfilt(
        signal.butter(2, [420, 1900], fs=score.RATE, btype="bandpass", output="sos"),
        rng.normal(size=len(t)),
    )
    heel = np.sin(2 * np.pi * (92 * t + .6 * (1 - np.exp(-25 * t)))) * np.exp(-28 * t)
    dust = .34 * grain * np.exp(-42 * t)
    contour = np.minimum(1, t / .008) * np.minimum(1, (.19 - t) / .04)
    return contour * (dust + (1 if firm else .64) * heel)


def road():
    beat = .59
    chords = [(48, 55, 64), (45, 52, 60), (41, 53, 60), (43, 50, 62),
              (48, 55, 64), (41, 53, 60), (43, 55, 62), (48, 55, 60)]
    phrases = [
        [(0, 65, .95), (1.5, 67, .83), (2.6, 64, 1.12)],
        [(1.3, 60, 1.52)], [(0, 62, .8), (1.1, 65, 1.65)],
        [(1.1, 62, 1.9)], [(0, 64, .95), (1.5, 67, .83), (2.6, 65, 1.12)],
        [(.6, 65, 1.25), (2.4, 64, .9)], [(1, 62, 1.45)], [(1.4, 60, 1.9)],
    ]
    mix = np.zeros((round(len(chords) * 4 * beat * score.RATE), 2))
    rng = np.random.default_rng(1237)
    for i, (bass, fifth, high) in enumerate(chords):
        at = i * 4 * beat
        for step in range(4):
            firm = step % 2 == 0
            score.place(mix, footstep(rng, firm) * .15, at + step * beat, .43 if firm else .55)
        for offset, pitch, level, pan in [(0, bass, .47, .45), (.53, fifth, .27, .36),
                                          (1.5, high, .33, .64), (2, bass, .34, .44),
                                          (2.55, fifth, .31, .36), (3.55, high, .27, .62)]:
            instrument(mix, rng, "pluck", pitch, at + offset * beat + .015, .87, level, pan)
        for offset, pitch, length in phrases[i]:
            instrument(mix, rng, "reed", pitch, at + offset * beat + .04, length * beat, .15, .54)
    mix += .065 * np.roll(mix[:, ::-1], round(.128 * score.RATE), axis=0)
    encode_loop("palace-midnight-road", mix, .41)


if __name__ == "__main__":
    house()
    road()
