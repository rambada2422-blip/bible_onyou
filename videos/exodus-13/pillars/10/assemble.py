"""출애굽기 13장 다섯 컷과 음향을 합치고 낮·밤 비교 프레임을 추출한다."""

import argparse
import json
import subprocess
import tempfile
from fractions import Fraction
from pathlib import Path


PILLARS = Path(__file__).resolve().parents[1]
REPO = PILLARS.parents[2]
FPS = 24
RATE = 48000
CUT = 6
COUNT = 5
LENGTH = COUNT * CUT


def ffmpeg(*args, capture=False):
    return subprocess.run(
        ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-xerror", "-y", *args],
        check=True, stdout=subprocess.PIPE if capture else None,
    ).stdout


def probe(path, *options):
    return json.loads(subprocess.check_output(
        ["ffprobe", "-v", "error", *options, "-of", "json", path]
    ))


def require(path, condition, expected):
    if not condition:
        raise ValueError(f"{path} — 필요한 규격: {expected}")


def tracks(path, container, kinds):
    info = probe(path, "-show_streams", "-show_format")
    require(path, container in info["format"]["format_name"].split(","), container)
    streams = info["streams"]
    require(path, [s["codec_type"] for s in streams] == kinds, " + ".join(kinds))
    return streams


def check_video(path, stream, seconds):
    require(path, (stream["codec_name"], stream["width"], stream["height"]) == ("h264", 768, 512),
            "H.264 768×512")
    tick = Fraction(stream["time_base"])
    require(path, int(stream["duration_ts"]) * tick == seconds, f"영상 {seconds}초")
    frames = probe(path, "-select_streams", "v:0", "-show_frames", "-show_entries",
                   "frame=best_effort_timestamp")["frames"]
    require(path, len(frames) == FPS * seconds, f"디코딩된 프레임 {FPS * seconds}장")
    first = int(frames[0]["best_effort_timestamp"])
    for index, frame in enumerate(frames):
        pts = (int(frame["best_effort_timestamp"]) - first) * tick
        require(path, abs(pts - Fraction(index, FPS)) <= tick / 2, f"24fps (프레임 {index})")


def check_audio(path, stream):
    require(path, stream["sample_rate"] == str(RATE) and stream["channels"] == 2,
            "48kHz 스테레오")
    duration = int(stream["duration_ts"]) * Fraction(stream["time_base"])
    require(path, duration == LENGTH, f"음향 {LENGTH}초")


def compare_terrain(film, directory):
    directory.mkdir(parents=True, exist_ok=True)
    day, night = directory / "day-15.png", directory / "night-21.png"
    for second, frame in [(15, day), (21, night)]:
        ffmpeg("-i", film, "-vf", f"select='eq(n,{second * FPS})'", "-frames:v", "1", frame)
    ffmpeg("-i", day, "-i", night, "-filter_complex",
           "[0:v][1:v]blend=all_expr='(A+B)/2'", "-frames:v", "1", directory / "overlay.png")


def assemble(source, output, review):
    shots = [source / f"{n:02}" / "shot.mp4" for n in range(1, COUNT + 1)]
    mix = source / "06" / "mix.wav"
    missing = [str(path) for path in [*shots, mix] if not path.is_file()]
    if missing:
        raise ValueError("입력 파일 대기 중:\n" + "\n".join(missing))
    for shot in shots:
        video, = tracks(shot, "mp4", ["video"])
        check_video(shot, video, CUT)
    audio, = tracks(mix, "wav", ["audio"])
    check_audio(mix, audio)

    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        film = Path(tmp) / "pillars.mp4"
        filters = [f"[{i}:v]setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v{i}]" for i in range(COUNT)]
        labels = "".join(f"[v{i}]" for i in range(COUNT))
        filters.append(f"{labels}concat=n={COUNT}:v=1:a=0[film]")
        inputs = [arg for path in [*shots, mix] for arg in ("-i", path)]
        ffmpeg(*inputs, "-filter_complex", ";".join(filters), "-map", "[film]", "-map", f"{COUNT}:a:0",
               "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "fast",
               "-r", str(FPS), "-fps_mode", "cfr", "-video_track_timescale", "24000",
               "-force_key_frames", "6,12,15,18,21,24", "-c:a", "aac", "-b:a", "192k",
               "-movflags", "+faststart", film)
        video, audio = tracks(film, "mp4", ["video", "audio"])
        check_video(film, video, LENGTH)
        check_audio(film, audio)
        require(film, audio["codec_name"] == "aac" and video["pix_fmt"] == "yuv420p", "AAC / yuv420p")
        require(film, video["start_pts"] == audio["start_pts"] == 0, "두 트랙 모두 0초 시작")
        compare_terrain(film, review)
        film.replace(output)
    print(f"{output} — 768×512, 24fps, {FPS * LENGTH}프레임 / 영상·음향 각각 {LENGTH}초")


def self_test():
    directory = REPO / "dist" / "pillars-test"
    output = directory / "temporary-cuts.mp4"
    colors = ("ff0000", "ffff00", "00ff00", "0000ff", "ff00ff")
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp)
        for number, color in enumerate(colors, 1):
            shot = source / f"{number:02}" / "shot.mp4"
            shot.parent.mkdir()
            ffmpeg("-f", "lavfi", "-i", f"color=c=0x{color}:s=768x512:r={FPS}:d={CUT}",
                   "-c:v", "libx264", "-preset", "ultrafast", shot)
        mix = source / "06" / "mix.wav"
        mix.parent.mkdir()
        ffmpeg("-f", "lavfi", "-i", f"sine=frequency=440:sample_rate={RATE}:duration={LENGTH}",
               "-ac", "2", mix)
        assemble(source, output, directory)

    frames = FPS * CUT
    pixels = ffmpeg("-i", output, "-vf",
                    f"select='eq(mod(n,{frames}),0)+eq(mod(n,{frames}),{frames - 1})',scale=1:1",
                    "-fps_mode", "passthrough", "-pix_fmt", "rgb24", "-f", "rawvideo", "-", capture=True)
    expected = b"".join(bytes.fromhex(color) * 2 for color in colors)
    require(output, len(pixels) == len(expected) and all(abs(a - b) <= 5 for a, b in zip(pixels, expected)),
            "임시 다섯 컷의 첫·끝 프레임 색과 순서")
    print("시험 컷 01~05의 첫·끝 프레임 열 장을 확인했습니다.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true", help="dist/pillars-test에서 임시 컷과 시험음 검사")
    args = parser.parse_args()
    try:
        if args.self_test:
            self_test()
        else:
            assemble(PILLARS, REPO / "web/assets/film/pillars.mp4", REPO / "dist/pillars-review")
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")
