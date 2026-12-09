"""EX08의 네 컷과 음향을 합치고 6·12·18초 경계를 검수할 자료를 만든다."""

import argparse
import json
import math
import subprocess
import sys
import tempfile
from array import array
from fractions import Fraction
from pathlib import Path


DEPARTURE = Path(__file__).resolve().parents[1]
REPO = DEPARTURE.parents[2]
FPS = 24
RATE = 48000
CUT_SECONDS = 6
NUM_CUTS = 4
BOUNDARIES = (6, 12, 18)


def ffmpeg(*args, capture=False):
    return subprocess.run(
        ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-xerror", "-y", *args],
        check=True, stdout=subprocess.PIPE if capture else None,
    ).stdout


def probe(path, *options):
    data = subprocess.check_output(["ffprobe", "-v", "error", *options, "-of", "json", path])
    return json.loads(data)


def check(path, condition, expected):
    if not condition:
        raise ValueError(f"{path} — 필요한 규격: {expected}")


def duration(stream):
    return int(stream["duration_ts"]) * Fraction(stream["time_base"])


def check_video(path, stream, seconds):
    expected = ("h264", 768, 512)
    check(path, (stream["codec_name"], stream["width"], stream["height"]) == expected,
          "H.264 768×512")
    check(path, duration(stream) == seconds, f"영상 {seconds}초")
    frames = probe(path, "-select_streams", "v:0", "-show_frames", "-show_entries",
                   "frame=best_effort_timestamp")["frames"]
    check(path, len(frames) == seconds * FPS, f"디코딩된 프레임 {seconds * FPS}장")
    tick = Fraction(stream["time_base"])
    start = int(frames[0]["best_effort_timestamp"])
    for number, frame in enumerate(frames):
        time = (int(frame["best_effort_timestamp"]) - start) * tick
        check(path, abs(time - Fraction(number, FPS)) <= tick / 2,
              f"24fps 고정 간격 (프레임 {number})")


def check_audio(path, stream):
    check(path, stream["sample_rate"] == str(RATE) and stream["channels"] == 2,
          "48kHz 스테레오")
    check(path, duration(stream) == NUM_CUTS * CUT_SECONDS, "음향 24초")


def validate_inputs(shots, mix):
    missing = [str(p) for p in [*shots, mix] if not p.is_file()]
    if missing:
        raise ValueError("아직 없는 입력 파일:\n" + "\n".join(missing))
    for shot in shots:
        info = probe(shot, "-show_format", "-show_streams")
        streams = info["streams"]
        check(shot, "mp4" in info["format"]["format_name"].split(",")
              and [s["codec_type"] for s in streams] == ["video"], "무음 MP4 한 트랙")
        check_video(shot, streams[0], CUT_SECONDS)
    info = probe(mix, "-show_format", "-show_streams")
    check(mix, info["format"]["format_name"] == "wav"
          and [s["codec_type"] for s in info["streams"]] == ["audio"], "WAV 한 트랙")
    check_audio(mix, info["streams"][0])


def dbfs(value):
    return f"{20 * math.log10(value):.2f}" if value else "−∞"


def review_boundaries(film, review_dir):
    review_dir.mkdir(parents=True, exist_ok=True)
    pcm = array("f")
    pcm.frombytes(ffmpeg("-i", film, "-map", "0:a:0", "-f", "f32le", "-", capture=True))
    if sys.byteorder == "big":
        pcm.byteswap()
    lines = ["경계(초)\t구간\t구간 RMS(dBFS)\t구간 피크(dBFS)"]
    for second in BOUNDARIES:
        boundary = second * FPS
        # 위는 이전 컷, 아래는 다음 컷. 각 줄에서 0.5초 동안의 움직임이 보인다.
        frames = [boundary - 13, boundary - 1, boundary, boundary + 12]
        select = "+".join(f"eq(n,{n})" for n in frames)
        ffmpeg("-i", film, "-map", "0:v:0", "-vf", f"select='{select}',tile=2x2",
               "-frames:v", "1", review_dir / f"boundary-{second:02}.png")
        for label, start in [("직전", second - 0.5), ("직후", second)]:
            offset = int(start * RATE) * 2
            samples = pcm[offset:offset + RATE]  # 좌우 합쳐 0.5초의 샘플
            rms = math.sqrt(sum(x * x for x in samples) / len(samples))
            lines.append(f"{second}\t{label}\t{dbfs(rms)}\t{dbfs(max(map(abs, samples)))}")
    levels = "\n".join(lines) + "\n"
    (review_dir / "levels.tsv").write_text(levels, encoding="utf-8")
    print(levels, end="")


def assemble(source, output, review_dir):
    shots = [source / f"{n:02}" / "shot.mp4" for n in range(1, NUM_CUTS + 1)]
    mix = source / "06" / "mix.wav"
    validate_inputs(shots, mix)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        film = Path(tmp) / "departure.mp4"
        filters = [f"[{n}:v:0]setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v{n}]"
                   for n in range(NUM_CUTS)]
        filters.append("[v0][v1][v2][v3]concat=n=4:v=1:a=0[film]")
        inputs = [arg for path in [*shots, mix] for arg in ("-i", path)]
        ffmpeg(*inputs, "-filter_complex", ";".join(filters), "-map", "[film]", "-map", "4:a:0",
               "-c:v", "libx264", "-crf", "18", "-preset", "fast", "-pix_fmt", "yuv420p",
               "-r", str(FPS), "-fps_mode", "cfr", "-video_track_timescale", "24000",
               "-force_key_frames", "6,12,18", "-c:a", "aac", "-b:a", "192k",
               "-movflags", "+faststart", film)
        streams = probe(film, "-show_streams")["streams"]
        check(film, [s["codec_name"] for s in streams] == ["h264", "aac"], "H.264 + AAC")
        check(film, all(Fraction(s["start_time"]) == 0 for s in streams), "두 트랙 모두 0초 시작")
        check_video(film, streams[0], NUM_CUTS * CUT_SECONDS)
        check_audio(film, streams[1])
        review_boundaries(film, review_dir)
        film.replace(output)
    print(f"{output} — H.264 768×512, 24fps, 576프레임 / AAC 48kHz 스테레오, 24초")


def self_test():
    test_dir = REPO / "dist" / "departure-test"
    output = test_dir / "temporary-cuts.mp4"
    colors = ("ff0000", "ffff00", "00ff00", "0000ff")
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp)
        for n, color in enumerate(colors, 1):
            cut = source / f"{n:02}"
            cut.mkdir()
            ffmpeg("-f", "lavfi", "-i", f"color=c=0x{color}:s=768x512:r=24:d=6",
                   "-c:v", "libx264", "-preset", "ultrafast", cut / "shot.mp4")
        (source / "06").mkdir()
        ffmpeg("-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000:duration=24",
               "-ac", "2", source / "06" / "mix.wav")
        assemble(source, output, test_dir)
    # 각 컷의 첫·끝 픽셀로 번호 순서와 경계의 한 프레임 오차를 확인한다.
    pixels = ffmpeg("-i", output, "-vf",
                    "select='eq(mod(n,144),0)+eq(mod(n,144),143)',scale=1:1",
                    "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
                    capture=True)
    expected = b"".join(bytes.fromhex(color) * 2 for color in colors)
    check(output, len(pixels) == len(expected) and
          all(abs(a - b) <= 5 for a, b in zip(pixels, expected)), "네 임시 컷의 첫·끝 색상 순서")
    print("임시 컷 4개의 첫·끝 프레임 순서 확인")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true", help="임시 컷으로 합성하고 경계를 검사")
    args = parser.parse_args()
    try:
        if args.self_test:
            self_test()
        else:
            assemble(DEPARTURE, REPO / "web/assets/film/departure.mp4", REPO / "dist/departure-review")
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")
