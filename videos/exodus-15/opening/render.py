"""Render Moses and the people singing on the shore (Exodus 15:1)."""
from pathlib import Path
import argparse
import subprocess

import numpy as np
from PIL import Image

DIRECTORY = Path(__file__).resolve().parent
WIDTH, HEIGHT, FPS, SECONDS = 768, 512, 24, 6
STEP = 8


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def bell(x, y, cx, cy, rx, ry):
    return np.exp(-((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2)


def shore_mesh(t):
    """Painted figures take separate breaths; the planted staff anchors the shot."""
    xs = np.arange(0, WIDTH + 1, STEP)
    ys = np.arange(0, HEIGHT + 1, STEP)
    px, py = np.meshgrid(xs, ys)
    x, y = px / WIDTH, py / HEIGHT
    # Local units match the artist's framing, so facial motion is independent of export size.
    ax, ay = x * 660, y * 440
    phase = t / SECONDS
    zoom = 1.035 + .018 * smooth(phase)
    sx = (.51 + (x - .51) / zoom) * WIDTH
    sy = (.47 + (y - .47) / zoom) * HEIGHT
    foreground = smooth((y - .15) / .8)
    sx += (3.5 - 7 * phase) * foreground

    # Gentle variations in chest and shoulder height, with no synchronized mass sway.
    rows = [
        (91, 221, 53, 80, .4), (226, 226, 24, 49, 1.7),
        (302, 282, 37, 51, 3.4), (424, 255, 25, 45, 2.7),
        (492, 235, 28, 44, 4.1), (394, 347, 35, 54, 1.1),
        (491, 370, 42, 52, 3.8), (574, 280, 53, 80, 2.4),
    ]
    for cx, cy, rx, ry, offset in rows:
        lift = np.sin(2 * np.pi * t / 3.3 + offset)
        weight = bell(ax, ay, cx, cy, rx, ry)
        sy += weight * lift * 1.9
        sx += weight * lift * .42
    # A painted lower jaw moves below a stationary eye line, a fraction of a brush stroke.
    mouths = [(130, 81, 10, .4), (227, 184, 9, 1.0), (319, 235, 12, 2.3),
              (421, 216, 10, 3.5), (395, 290, 10, 1.7),
              (486, 309, 13, 2.2), (555, 230, 14, 4.3)]
    for cx, cy, scale, offset in mouths:
        note = .48 * np.sin(4.2 * t + offset) + .24 * np.sin(7.1 * t + offset)
        sy -= bell(ax, ay, cx, cy + 3, scale, 6) * note
    # Linen folds along Moses's lower mantle follow a small breeze.
    hem = bell(ax, ay, 56, 342, 46, 98)
    sx += hem * (2 * np.sin(ay * .045 - 1.9 * t) + .65 * np.sin(ay * .10 - 2.4 * t))

    # Only the band between the distant shore and the near crowd is sea.
    surface_bottom = 82 + (ax - 322) * .231
    sea = smooth((ax - 318) / 65) * smooth((ay - 76) / 8) * smooth((surface_bottom - ay) / 8)
    sx += sea * .9 * np.sin(ay * .44 - 1.6 * t)
    sy += sea * .65 * np.sin(ax * .08 - ay * .22 + 1.4 * t)

    # PIL takes source quadrilaterals in top-left, bottom-left, bottom-right, top-right order.
    coords = np.stack((sx, sy), axis=-1)
    quads = np.stack((coords[:-1, :-1], coords[1:, :-1], coords[1:, 1:], coords[:-1, 1:]), axis=2)
    mesh = []
    for i, top in enumerate(ys[:-1]):
        for j, left in enumerate(xs[:-1]):
            mesh.append(((int(left), int(top), int(left + STEP), int(top + STEP)),
                         tuple(quads[i, j].flatten())))
    return mesh


def render(output):
    source = Image.open(DIRECTORY / "morning-song.png").convert("RGB").resize(
        (WIDTH, HEIGHT), Image.Resampling.LANCZOS)
    output.parent.mkdir(parents=True, exist_ok=True)
    command = [
        "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{WIDTH}x{HEIGHT}",
        "-r", str(FPS), "-i", "-", "-an", "-c:v", "libx264", "-preset", "fast",
        "-crf", "20", "-profile:v", "main", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", str(output),
    ]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for n in range(FPS * SECONDS):
            frame = source.transform(source.size, Image.Transform.MESH,
                                     shore_mesh(n / FPS), Image.Resampling.BICUBIC)
            encoder.stdin.write(frame.tobytes())
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("Could not encode the opening shot")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    render(parser.parse_args().output)
