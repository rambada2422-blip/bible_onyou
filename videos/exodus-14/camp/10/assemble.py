"""바다 앞의 진영 01~04의 무음 컷과 06의 믹스를 게임용 MP4로 합친다."""

import argparse
import hashlib
import runpy
import subprocess
import sys
import tempfile
from array import array
from pathlib import Path


CAMP = Path(__file__).resolve().parents[1]
ROOT = CAMP.parents[2]
BASE = "c3a2bd53a46d34a781163fb901be4e5a8ec1ba47"
RED_SEA = "web/assets/film/red-sea.mp4"
GAME_FILM = ROOT / "web/assets/film/sea-camp.mp4"

# 12장과 같은 납품 규격이다. 네 컷·WAV 검사, 원자적 교체, 경계 사진·음량 측정을 공유한다.
departure = runpy.run_path(str(ROOT / "videos/exodus-12/departure/10/assemble.py"))
assemble = departure["assemble"]
ffmpeg = departure["ffmpeg"]


def check_red_sea():
    original = subprocess.check_output(["git", "show", f"{BASE}:{RED_SEA}"], cwd=ROOT)
    digest = hashlib.sha256(original).hexdigest()
    if hashlib.sha256((ROOT / RED_SEA).read_bytes()).hexdigest() != digest:
        raise ValueError(f"기존 홍해 영상이 기준 커밋 {BASE}과 다릅니다.")
    print(f"기존 홍해 SHA-256 {digest}", flush=True)


def check_test_boundaries(film, colors, tones):
    # 0/143, 144/287, 288/431, 432/575번 프레임을 디코딩한다.
    pixels = ffmpeg("-i", film, "-vf",
                    "select='eq(mod(n,144),0)+eq(mod(n,144),143)',scale=1:1",
                    "-fps_mode", "passthrough", "-pix_fmt", "rgb24", "-f", "rawvideo", "-",
                    capture=True)
    expected = b"".join(bytes.fromhex(color) * 2 for color in colors)
    if len(pixels) != len(expected) or any(abs(a - b) > 5 for a, b in zip(pixels, expected)):
        raise ValueError("컷 첫·끝 프레임의 색 또는 순서가 다릅니다.")

    samples = array("h")
    samples.frombytes(ffmpeg("-i", film, "-map", "0:a:0", "-ac", "1", "-f", "s16le", "-",
                             capture=True))
    if sys.byteorder == "big":
        samples.byteswap()
    for index, tone in enumerate(tones):
        # 각 컷 양 끝 안쪽의 0.1초에서 영점을 위로 통과하는 횟수로 주파수를 확인한다.
        for offset in (480, 6 * 48000 - 5280):
            start = index * 6 * 48000 + offset
            window = samples[start:start + 4800]
            cycles = sum(a <= 0 < b for a, b in zip(window, window[1:]))
            if abs(cycles * 10 - tone) > 10:
                raise ValueError(f"{index + 1:02}번 컷의 시험음 경계가 다릅니다.")


def expect_rejection(source, output, review, expected_message, digest):
    try:
        assemble(source, output, review)
    except ValueError as error:
        if expected_message not in str(error):
            raise
        if hashlib.sha256(output.read_bytes()).digest() != digest:
            raise ValueError("실패 뒤 이전 성공 출력이 바뀌었습니다.") from error
        print(f"거부·기존 출력 보존 확인 — {expected_message}")
    else:
        raise ValueError(f"잘못된 입력을 허용했습니다 — {expected_message}")


def self_test():
    colors = ("ff0000", "ffff00", "00ff00", "0000ff")
    tones = (220, 440, 660, 880)
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp)
        for number, color in enumerate(colors, 1):
            shot = source / f"{number:02}" / "shot.mp4"
            shot.parent.mkdir()
            ffmpeg("-f", "lavfi", "-i", f"color=c=0x{color}:s=768x512:r=24:d=6",
                   "-c:v", "libx264", "-preset", "ultrafast", shot)
        mix = source / "06" / "mix.wav"
        mix.parent.mkdir()
        audio = [arg for hz in tones for arg in
                 ("-f", "lavfi", "-i", f"sine=frequency={hz}:duration=6:sample_rate=48000")]
        ffmpeg(*audio, "-filter_complex", "[0:a][1:a][2:a][3:a]concat=n=4:v=0:a=1",
               "-ac", "2", mix)

        review = ROOT / "dist/sea-camp-test"
        output = review / "temporary-cuts.mp4"
        assemble(source, output, review)
        check_test_boundaries(output, colors, tones)
        print("네 색 컷의 첫·끝 프레임과 네 시험음의 시작·끝 확인")
        digest = hashlib.sha256(output.read_bytes()).digest()
        shot = source / "04/shot.mp4"
        saved = shot.rename(source / "original.mp4")
        expect_rejection(source, output, review, str(shot), digest)
        ffmpeg("-i", saved, "-frames:v", "143", "-c:v", "libx264", "-preset", "ultrafast", shot)
        expect_rejection(source, output, review, "영상 6초", digest)
        saved.replace(shot)
        ffmpeg("-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "23", mix)
        expect_rejection(source, output, review, "음향 24초", digest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true", help="색상 컷·시험음·실패 시 출력 보존 시험")
    args = parser.parse_args()
    try:
        check_red_sea()
        if args.self_test:
            self_test()
        else:
            assemble(CAMP, GAME_FILM, ROOT / "dist/sea-camp-review")
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")
