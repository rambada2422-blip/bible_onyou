"""귀환 조립대의 맞물리는 세 박과 연구실에서 풀어지는 짧은 주제. 원본 합성 음원."""
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

spec = spec_from_file_location("wilderness", Path(__file__).with_name("wilderness-score.py"))
score = module_from_spec(spec)
spec.loader.exec_module(score)


def clockwork(note, bar):
    for at, pitch, pan in ((0, 0, .28), (.75, 7, .67), (1.5, 12, .42)):
        note("clay", pitch, at, .36, .35, pan)
    note("short_strings", 12, 2.25, .55, .26)
    if bar % 2 == 1:
        note("pluck", 16, 2.55, .6, .29, .6)


def homecoming(note, bar):
    # Keep the workshop's rising fifth, stretching out its pulse at the photo desk.
    note("bow", 0, 0, 3.8, .22, .37)
    note("pluck", 12, .05, 1.8, .42, .43)
    note("pluck", 19, 1.4, 1.6, .29, .67)
    note("flute", (19, 21, 16, 14)[bar], 2.15, 1.7, .22)


if __name__ == "__main__":
    score.record("clockwork", 92, 3, [50, 50, 55, 57], clockwork)
    score.record("homecoming", 72, 4, [50, 55, 47, 50], homecoming)
