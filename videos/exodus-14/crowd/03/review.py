"""Make the continuity board directly from the three delivered MP4s."""

import argparse
import subprocess
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
DEPARTURE = ROOT / "videos/exodus-12/departure"
OUTPUT = ROOT / "docs/인계/사진/EX11-행렬-03_연속성.jpg"
INK = "#192c32"
MUTED = "#4e6064"


def frame(path, number):
    data = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(path),
            "-vf",
            f"select=eq(n\\,{number})",
            "-frames:v",
            "1",
            "-f",
            "image2pipe",
            "-vcodec",
            "png",
            "pipe:1",
        ]
    )
    return Image.open(BytesIO(data)).convert("RGB")


def make_board(output, font_dir):
    board = Image.new("RGB", (1296, 1120), "#f6f3ec")
    pen = ImageDraw.Draw(board)

    def label(pos, words, size=20, bold=False, color=INK):
        weight = "Bold" if bold else "Regular"
        font = ImageFont.truetype(str(font_dir / f"NotoSansCJK-{weight}.ttc"), size, index=1)
        pen.text(pos, words, font=font, fill=color, anchor="lt")

    def panel(picture, pos, size, crop=None):
        if crop:
            picture = picture.crop(crop)
        board.paste(picture.resize(size, Image.Resampling.LANCZOS), pos)

    scene = HERE / "shot.mp4"
    low, upright, loose, held = (frame(scene, n) for n in (42, 69, 77, 110))
    label((32, 23), "홍해를 건너는 가족의 짐", 38, True)
    label((898, 41), "출애굽기 12:35–36  ·  14:22", 22, color=MUTED)
    pen.line((32, 83, 1264, 83), fill="#a7aaa0", width=2)
    label((32, 99), "출발  ·  03 마지막 화면", 23, True)
    label((656, 99), "홍해  ·  03 근접 화면", 23, True)
    label((433, 105), "17.958초   F143", 17, color=MUTED)
    label((1057, 105), "16.583초   F110", 17, color=MUTED)
    leaving = frame(DEPARTURE / "03/shot.mp4", 143)
    panel(leaving, (32, 139), (608, 405))
    # The carriers occupy a small part of the departure wide. Magnify the
    # original pixels in the sky margin and outline their source rectangle.
    family_crop = (373, 244, 555, 374)
    box = tuple(round(v * 608 / 768 + offset) for v, offset in zip(family_crop, (32, 139, 32, 139)))
    pen.rectangle(box, outline="#f8f3e6", width=2)
    pen.rectangle((408, 149, 630, 329), fill=INK)
    panel(leaving, (411, 152), (217, 155), family_crop)
    label((417, 311), "같은 화면 확대", 13, color="#ffffff")
    panel(held, (656, 139), (608, 405))
    label((32, 557), "황토색 어깨짐과 머릿수건, 파란 옷을 입은 아이", 19)
    label((656, 557), "같은 어른이 바구니를 받치고 아이가 옷을 안는다", 19)

    label((32, 616), "출발  ·  02 마지막 화면 확대", 23, True)
    label((656, 616), "홍해  ·  짐과 손 확대", 23, True)
    label((433, 622), "11.958초   F143", 17, color=MUTED)
    label((1057, 622), "13.750초   F042", 17, color=MUTED)
    panel(frame(DEPARTURE / "02/shot.mp4", 143), (32, 656), (608, 220), (372, 367, 766, 510))
    panel(low, (656, 656), (608, 220), (292, 211, 582, 316))
    label((32, 889), "은그릇 테두리의 금팔찌 · 남색 천의 밝은 줄 · 황토색 덮개", 18)
    label((656, 889), "금팔찌는 은그릇에 걸려 있고 줄무늬 옷은 아이의 팔에 있다", 18)

    # Each pair uses equally sized crops following the same carrier.
    details = [
        (low, (293, 222, 453, 304), "13.750초   바구니가 기운 순간"),
        (upright, (359, 205, 519, 287), "14.875초   손바닥으로 바로잡은 뒤"),
        (loose, (522, 227, 682, 309), "15.208초   옷을 내려 받는 순간"),
        (held, (577, 214, 737, 296), "16.583초   가슴 쪽으로 당긴 뒤"),
    ]
    for (picture, crop, caption), left in zip(details, (32, 344, 656, 968)):
        panel(picture, (left, 930), (296, 152), crop)
        label((left, 1090), caption, 16, color=MUTED)
    output.parent.mkdir(parents=True, exist_ok=True)
    board.save(output, quality=94, subsampling=0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--font-dir", type=Path, default=Path("/usr/share/fonts/opentype/noto"))
    args = parser.parse_args()
    make_board(args.output, args.font_dir)
