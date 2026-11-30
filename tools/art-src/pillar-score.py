"""Synthesize the original day and night walking loops for Exodus 13. No samples.

Run with python3 -B tools/art-src/pillar-score.py (NumPy, SciPy and ffmpeg).
"""
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import numpy as np
from scipy import signal

spec = spec_from_file_location('red_sea_score', Path(__file__).with_name('red-sea-score.py'))
score = module_from_spec(spec)
spec.loader.exec_module(score)
RATE = score.RATE


def sand_step(rng, weight):
    """A heel compresses the sand, followed by a quieter scrape from the toe."""
    t = np.arange(round(.30 * RATE)) / RATE
    ground = np.sin(2 * np.pi * (83 * t + .49 * (1 - np.exp(-45 * t))))
    grain_filter = signal.butter(2, [530, 4400], btype='bandpass', fs=RATE, output='sos')
    grain = signal.sosfilt(grain_filter, rng.standard_normal(len(t)))
    heel = (ground + .48 * grain) * (1 - np.exp(-190 * t)) * np.exp(-33 * t)
    toe_time = np.maximum(t - rng.uniform(.066, .090), 0)
    toe = grain * (1 - np.exp(-53 * toe_time)) * np.exp(-27 * toe_time)
    return (weight * heel + .69 * toe) * np.minimum((.30 - t) / .025, 1)


def breeze(mix, rng):
    # Periodic padding preserves filter history where the loop closes.
    size = len(mix)
    phase = np.arange(size) * (2 * np.pi / size)
    band = signal.butter(2, [220, 1550], btype='bandpass', fs=RATE, output='sos')
    for channel in range(2):
        noise = rng.standard_normal(size)
        air = signal.sosfilt(band, np.r_[noise[-2048:], noise])[2048:]
        swell = .5 + .5 * np.cos(3 * phase + .34 * np.sin(phase) + .25 * channel)
        mix[:, channel] += (.015 + .055 * swell ** 2) * air


def mallet(note, duration, bright=False):
    """Damped wooden bass bars and a small struck metal melody."""
    t = np.arange(round(duration * RATE)) / RATE
    phase = 2 * np.pi * 440 * 2 ** ((note - 69) / 12) * t
    partials = ((1, 1, .48), (2.71, .26, .23), (4.14, .14, .13)) if bright else (
        (1, .83, .25), (2, .36, .15), (3.93, .30, .065))
    wave = sum(gain * np.sin(ratio * phase) * np.exp(-t / decay)
               for ratio, gain, decay in partials)
    return wave * np.minimum(t / .006, 1) * np.minimum((duration - t) / .06, 1)


def finish(name, mix):
    # The last notes and their reflections are already wrapped around to the first bar.
    dry = mix.copy()
    for delay, level in ((.061, .085), (.117, .046), (.211, .025)):
        mix += level * np.roll(dry[:, ::-1], round(delay * RATE), axis=0)
    # Ease just the first and last 5 ms so a player can also switch loops mid-scene.
    taper = np.sin(np.linspace(0, np.pi / 2, round(.005 * RATE))) ** 2
    mix[:len(taper)] *= taper[:, None]
    mix[-len(taper):] *= taper[::-1, None]
    score.encode(name, mix, peak=.41)


def day():
    beat = 60 / 96
    # A four-square walk in D. The reed lifts from D to E to A above the plucked strings.
    bars = [
        ((50, 57, 62), [(1.5, 74, .65), (2.5, 76, .46), (3, 81, .81)]),
        ((43, 55, 59), [(1, 79, 1.2)]),
        ((47, 54, 62), [(1.5, 78, .63), (2.5, 74, 1.15)]),
        ((45, 57, 64), [(2, 76, .82)]),
        ((50, 57, 62), [(1, 74, .54), (1.75, 76, .65), (2.75, 81, 1.08)]),
        ((43, 55, 59), [(1.5, 83, .62), (2.5, 79, .9)]),
        ((40, 55, 64), [(0, 78, .85), (1.5, 76, .60), (2.5, 74, .88)]),
        ((45, 57, 64), [(1, 73, 1.43)]),
    ]
    mix = np.zeros((round(len(bars) * 4 * beat * RATE), 2))
    rng = np.random.default_rng(130921)
    breeze(mix, rng)
    for bar, (chord, melody) in enumerate(bars):
        start = bar * 4 * beat
        for step, weight in enumerate((1.0, .77, .92, .73)):
            side = (.38, .59)[step % 2]
            score.place(mix, .28 * sand_step(rng, weight), start + step * beat, side)
        for offset, index, level in ((0, 0, .39), (.5, 1, .33), (.77, 2, .24),
                                     (1.5, 1, .24), (2, 0, .35), (2.75, 2, .31), (3.5, 1, .27)):
            string = score.voice('pluck', chord[index], 1.03, rng)
            score.place(mix, level * string, start + offset * beat + .016, .33 + .12 * index)
        for offset, pitch, duration in melody:
            reed = score.voice('reed', pitch, duration * beat + .09, rng)
            score.place(mix, .19 * reed, start + offset * beat, .64)
    finish('pillar-day', mix)


def night():
    eighth = 60 / 74 / 3
    # Two footsteps every six eighths. A low wooden bar walks under the struck-metal tune.
    # The opening has the same D–E–A shape as the day, one octave lower.
    bars = [
        (38, 57, [(0, 62), (2, 64), (4, 69)]), (43, 55, [(3, 67)]),
        (46, 53, [(1, 65), (4, 62)]), (45, 52, [(2, 64)]),
        (38, 57, [(0, 62), (2, 64), (4, 69)]), (41, 60, [(1, 72), (4, 69)]),
        (43, 58, [(2, 67), (5, 65)]), (45, 52, [(3, 64)]),
        (46, 57, [(0, 65), (4, 69)]), (43, 55, [(2, 67), (4, 62)]),
        (40, 55, [(1, 64), (4, 67)]), (45, 52, [(2, 64), (5, 57)]),
    ]
    mix = np.zeros((round(len(bars) * 6 * eighth * RATE), 2))
    rng = np.random.default_rng(130922)
    for bar, (root, middle, melody) in enumerate(bars):
        start = bar * 6 * eighth
        drone = score.voice('bow', middle, 6 * eighth + .28, rng)
        score.place(mix, .091 * drone, start - .09, .54)
        for offset, pitch, level, side in ((0, root + 12, .37, .40), (3, root + 7, .30, .56)):
            at = start + offset * eighth
            score.place(mix, level * mallet(pitch, .74), at, side)
            step = score.voice('low_drum', 40 if offset == 0 else 45, .255, rng)
            score.place(mix, .17 * step, at + .014, side)
        pickup = mallet(middle + (7 if bar % 2 else 0), .38)
        score.place(mix, .13 * pickup, start + 5 * eighth, .44)
        for offset, pitch in melody:
            bell = mallet(pitch, 1.21, bright=True)
            score.place(mix, .245 * bell, start + offset * eighth + .012, .62)
    finish('pillar-night', mix)


if __name__ == '__main__':
    day()
    night()
