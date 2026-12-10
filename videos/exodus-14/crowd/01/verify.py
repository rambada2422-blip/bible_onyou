"""Measure the locked camera, entrances and loaded step in the encoded EX11-01 cut."""
import json
import subprocess
from pathlib import Path

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view
from PIL import Image

MOVIE = Path(__file__).with_name("shot.mp4")
W, H, FPS, COUNT = 768, 512, 24, 144


def match(patch, search, center, radius=10, scale=1.0):
    """Locate a painted detail in a small window using normalized correlation."""
    width, height = (round(n*scale) for n in patch.size)
    patch = patch.resize((width, height), Image.Resampling.LANCZOS)
    x, y = center
    left, top = x-width//2-radius, y-height//2-radius
    field = search.crop((left, top, left+width+2*radius, top+height+2*radius))
    sample = np.asarray(patch, dtype=np.float32)
    sample = sample - sample.mean()
    windows = sliding_window_view(np.asarray(field, dtype=np.float32), sample.shape)
    centered = windows - windows.mean(axis=(-2, -1), keepdims=True)
    norm = np.linalg.norm(sample) * np.sqrt(np.square(centered).sum(axis=(-2, -1)))
    score = (centered*sample).sum(axis=(-2, -1)) / np.maximum(norm, 1e-6)
    dy, dx = np.unravel_index(score.argmax(), score.shape)
    if score[dy, dx] < .70:
        raise ValueError(f"Lost detail near {center}: correlation {score[dy, dx]:.3f}")
    return int(x-radius+dx), int(y-radius+dy)


def read_movie():
    report = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries",
        "stream=codec_name,width,height,pix_fmt,r_frame_rate,duration:frame=best_effort_timestamp_time",
        "-of", "json", MOVIE]))
    video, = report["streams"]  # delivering a silent cut forbids an audio track
    assert (video["codec_name"], video["width"], video["height"], video["pix_fmt"],
            video["r_frame_rate"], float(video["duration"])) == ("h264", W, H, "yuv420p", "24/1", 6)
    times = [float(frame["best_effort_timestamp_time"]) for frame in report["frames"]]
    assert len(times) == COUNT and np.allclose(times, np.arange(COUNT)/FPS, rtol=0, atol=.000001)

    frames = {}
    with subprocess.Popen(["ffmpeg", "-v", "error", "-i", MOVIE, "-pix_fmt", "gray",
                           "-f", "rawvideo", "-"], stdout=subprocess.PIPE) as decoder:
        for n in range(COUNT):
            frame = Image.frombytes("L", (W, H), decoder.stdout.read(W*H))
            if n == 0:
                rock = frame.crop((258, 429, 285, 453))
            # Compare the same sunlit ridge and cleft in every decoded frame.
            assert match(rock, frame, (271, 441), radius=4) == (271, 441), n
            if n in (24, 25, 29, 35, 72, 120):
                frames[n] = frame
        assert not decoder.stdout.read(1)
    assert decoder.returncode == 0
    return frames


def main():
    frames = read_movie()
    bowl = frames[24].crop((89, 200, 129, 229))
    bowl_points = [match(bowl, frames[n], center, scale=scale) for n, center, scale in
                   [(24, (109, 214), 1), (72, (216, 217), .79), (120, (287, 222), .657)]]
    print("1/3/5 s, carrier's bowl:", bowl_points)
    assert bowl_points[0][0] < bowl_points[1][0] < 271 < bowl_points[2][0]
    red_child = frames[120].crop((113, 239, 140, 268))
    entry = match(red_child, frames[72], (23, 263), scale=1.20)
    later = match(red_child, frames[120], (126, 253))
    print("3/5 s, following child's head:", entry, later)
    assert entry[0] < 35 and later[0] > entry[0]+75

    # Keep the supporting sandal in terrain coordinates. Independently match
    # the shoulder knot and a lower fold while the carrier advances over it.
    base = frames[25]
    sandal = base.crop((180, 384, 195, 399))
    knot = base.crop((158, 178, 179, 199))
    fold = base.crop((90, 256, 119, 271))
    gaps = []
    for n, shoulder, sling in [(25, (168, 188), (104, 263)), (29, (177, 188), (121, 265)),
                               (35, (191, 187), (141, 251))]:
        assert match(sandal, frames[n], (187, 391), radius=5) == (187, 391), n
        _, shoulder_y = match(knot, frames[n], shoulder)
        _, bag_y = match(fold, frames[n], sling)
        gaps.append(bag_y-shoulder_y)
    print("Frames 25/29/35, planted sandal (187,391), knot-to-fold vertical gaps:", gaps)
    assert gaps[1] >= gaps[0]+2 and gaps[2] <= gaps[1]-7
    print("144 frames, fixed rock, two families and loaded step: OK")


if __name__ == "__main__":
    main()
