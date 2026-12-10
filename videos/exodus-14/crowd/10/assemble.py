"""행렬 01~05의 여섯 초 컷과 06의 최종 믹스를 게임용 30초 MP4로 합친다."""

import argparse
import hashlib
import runpy
import subprocess
import tempfile
from pathlib import Path


CROWD = Path(__file__).resolve().parents[1]
ROOT = CROWD.parents[2]
GAME_FILM = ROOT / "web/assets/film/crossing-crowd.mp4"

# 13장도 같은 수의 컷, 프레임 간격, 트랙 길이와 음향 규격을 사용한다.
pillars = runpy.run_path(str(ROOT / "videos/exodus-13/pillars/10/assemble.py"))
ffmpeg = pillars["ffmpeg"]
tracks = pillars["tracks"]
check_video = pillars["check_video"]
check_audio = pillars["check_audio"]
CUT = 6
COUNT = 5
LENGTH = CUT * COUNT


def assemble(source, output, review):
    shots = [source / f"{number:02}/shot.mp4" for number in range(1, COUNT + 1)]
    mix = source / "06/mix.wav"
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
        film = Path(tmp) / "crossing-crowd.mp4"
        filters = [f"[{i}:v]setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v{i}]"
                   for i in range(COUNT)]
        labels = "".join(f"[v{i}]" for i in range(COUNT))
        filters.append(f"{labels}concat=n={COUNT}:v=1:a=0[film]")
        inputs = [arg for path in [*shots, mix] for arg in ("-i", path)]
        ffmpeg(*inputs, "-filter_complex", ";".join(filters), "-map", "[film]", "-map", f"{COUNT}:a:0",
               "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "fast",
               "-r", "24", "-fps_mode", "cfr", "-video_track_timescale", "24000",
               "-force_key_frames", "6,12,18,24", "-c:a", "aac", "-b:a", "192k",
               "-movflags", "+faststart", film)
        video, audio = tracks(film, "mp4", ["video", "audio"])
        check_video(film, video, LENGTH)
        check_audio(film, audio)
        if audio["codec_name"] != "aac" or video["start_pts"] != 0 or audio["start_pts"] != 0:
            raise ValueError("출력 규격 오류: AAC 음향, 두 트랙 모두 0초 시작")

        # 행마다 한 컷의 첫·중간·끝을 놓아 대상 이동과 다음 행 첫 장의 연결을 본다.
        review.mkdir(parents=True, exist_ok=True)
        ffmpeg("-i", film, "-vf",
               "select='eq(mod(n,144),0)+eq(mod(n,144),72)+eq(mod(n,144),143)',"
               "scale=390:-2,tile=3x5", "-frames:v", "1", review / "five-cuts.png")
        film.replace(output)
    print(f"{output} — H.264 768×512, 24fps, 720프레임 / AAC 48kHz 스테레오, 30.000초")


def self_test():
    colors = ("ff0000", "ffff00", "00ff00", "0000ff", "ff00ff")
    tones = (220, 440, 660, 880, 1100)
    review = ROOT / "dist/crossing-crowd-test"
    output = review / "temporary-cuts.mp4"
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp)
        for number, color in enumerate(colors, 1):
            shot = source / f"{number:02}/shot.mp4"
            shot.parent.mkdir()
            ffmpeg("-f", "lavfi", "-i", f"color=0x{color}:s=768x512:r=24:d={CUT}",
                   "-c:v", "libx264", "-preset", "ultrafast", shot)
        mix = source / "06/mix.wav"
        mix.parent.mkdir()
        inputs = [arg for hz in tones for arg in
                  ("-f", "lavfi", "-i", f"sine=frequency={hz}:duration={CUT}:sample_rate=48000")]
        labels = "".join(f"[{i}:a]" for i in range(COUNT))
        ffmpeg(*inputs, "-filter_complex", f"{labels}concat=n={COUNT}:v=0:a=1", "-ac", "2", mix)
        assemble(source, output, review)
        camp = runpy.run_path(str(ROOT / "videos/exodus-14/camp/10/assemble.py"))
        camp["check_test_boundaries"](output, colors, tones)
        print("다섯 컷의 첫·끝 열 프레임과 각 컷 양 끝 시험음 확인")
        digest = hashlib.sha256(output.read_bytes()).digest()

        def expect_failure(reason):
            try:
                assemble(source, output, review)
            except ValueError as error:
                if reason not in str(error) or hashlib.sha256(output.read_bytes()).digest() != digest:
                    raise
                print(f"오류 감지와 기존 출력 보존 확인 — {reason}")
            else:
                raise ValueError(f"잘못된 입력을 허용했습니다 — {reason}")

        last_shot = source / "05/shot.mp4"
        saved = last_shot.rename(source / "original.mp4")
        expect_failure(str(last_shot))
        ffmpeg("-i", saved, "-frames:v", "143", "-c:v", "libx264", "-preset", "ultrafast", last_shot)
        expect_failure("영상 6초")
        saved.replace(last_shot)
        ffmpeg("-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "29", mix)
        expect_failure("음향 30초")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true", help="dist에서 색상 컷과 시험음으로 검증")
    args = parser.parse_args()
    try:
        if args.self_test:
            self_test()
        else:
            assemble(CROWD, GAME_FILM, ROOT / "dist/crossing-crowd-review")
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")
