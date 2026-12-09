"""Offline renderer for the Exodus 14 game film. See README.md for shot ownership."""
import argparse
from bisect import bisect_right
import ctypes as ct
import math
import os
from pathlib import Path
import subprocess as sp
import tempfile

import numpy as np
from PIL import Image
from scipy.io.wavfile import write
from scipy.ndimage import gaussian_filter
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parent
W, H = 768, 512
FPS = 24
order = ["chase", "cloud", "wind", "crossing", "army", "hand", "surge", "shore"]
dates = [0, 6, 11, 17, 26, 31, 35, 43, 48]

def read_art(name):
    with Image.open(ROOT / "art" / (name + ".png")) as source:
        if source.size != (W, H):
            raise ValueError(f"{name} must be {W}x{H}, got {source.size}")
        return np.asarray(source.convert("RGB")).copy()

art = {key: read_art(key) for key in order}
opened = read_art("wind-open")
y, x = np.mgrid[0:1:129j, 0:1:193j].astype("float32")
yv, xv = np.mgrid[0:1:512j, 0:1:768j].astype("float32")


sin, cos, pi = (np.sin, np.cos, np.pi)

def ease(z):
    z = np.clip(z, 0, 1)
    return z * z * (3 - 2 * z)

def box(x, y, cx, cy, wx, wy):
    return np.exp(-((x - cx) / wx) ** 4 - ((y - cy) / wy) ** 4)

def sample(im, xx, yy):
    gx = np.ascontiguousarray(xx * (W - 1), np.float32)
    gy = np.ascontiguousarray(yy * (H - 1), np.float32)
    out = np.empty_like(im)
    remap(im.ctypes.data, out.ctypes.data, gx.ctypes.data, gy.ctypes.data, W, H, xx.shape[1], xx.shape[0])
    return out
rng = np.random.default_rng(1407)

def tile(n, s):
    a = gaussian_filter(rng.normal(size=(n, n)).astype('float32'), s, mode='wrap')
    return (a - a.min()) / (a.max() - a.min())
dust = tile(250, 7)
froth = tile(256, 4)
texture = tile(256, 1.2)

def moving(k, t, d):
    u = t / d
    a = art[k]
    time = 2 * pi * t
    # Animate the horses and rotate the spokes within the rim.
    if k == 'chase':
        xx = 0.48 + (x - 0.48) * (0.93 + 0.04 * u) - 0.016 * u
        yy = 0.54 + (y - 0.54) * (0.93 + 0.04 * u)
        horse = box(xx, yy, 0.72, 0.6, 0.3, 0.34)
        legs = horse * ease((yy - 0.58) / 0.29)
        w = 11.0 * t
        dx = 0.009 * horse * sin(w) + 0.02 * legs * sin(w + xx * 30 + yy * 5)
        dy = 0.012 * horse * cos(w) + 0.019 * legs * cos(w + xx * 26 + yy * 4)
        dx += 0.006 * (1 - horse) * sin(3 * t) * ease((yy - 0.17) / 0.2)
        xx = xx + dx
        yy = yy + dy
        cx, cy = (0.166, 0.756)
        ux = (xx - cx) / 0.116
        uy = (yy - cy) / 0.163
        radius = np.hypot(ux, uy)
        mask = 1 - ease((radius - 0.76) / 0.18)
        ang = -3.0 * t
        xx = xx + mask * 0.116 * ((cos(ang) - 1) * ux - sin(ang) * uy)
        yy = yy + mask * 0.163 * (sin(ang) * ux + (cos(ang) - 1) * uy)
    # Separate rows move toward the far shore with staggered strides.
    elif k == 'crossing':
        vp = 0.13
        depth = ease((y - vp) / 0.79)
        half = 0.025 + 0.63 * depth
        crowd = 1 - ease((abs(x - 0.52) - half) / 0.07)
        scale = 1.07 - 0.045 * u
        xx = 0.52 + (x - 0.52) / scale
        yy = vp + (y - vp) / scale
        walk = crowd * (0.045 * u + 0.008 * sin(1.0 * t))
        xx += (x - 0.52) * walk
        yy += (y - vp) * walk
        stride = time * 0.91 + np.floor(xx * (15 + 18 * (1 - depth))) * 2.4 + 4.2 * yy
        xx += 0.0031 * depth * crowd * sin(stride)
        yy += 0.0053 * depth * crowd * abs(cos(stride))
        banks = (1 - crowd) * ease((y - 0.09) / 0.2)
        xx += banks * 0.005 * sin(yy * 28 + 2.2 * t)
        yy += banks * 0.007 * sin(xx * 38 + 3 * t)
    elif k == 'army':
        scale = 1 + 0.095 * u
        xx = 0.5 + (x - 0.5) / scale
        yy = 0.26 + (y - 0.26) / scale
        road = 1 - ease((abs(x - 0.5) - (0.027 + 0.47 * ease((y - 0.18) / 0.8))) / 0.06)
        depth = ease((y - 0.19) / 0.6)
        yy += road * depth * 0.009 * sin(11 * t + 19 * x)
        xx += road * depth * 0.003 * sin(7 * t)
        xx += (1 - road) * 0.005 * sin(26 * y - 1.8 * t)
        yy += (1 - road) * 0.006 * cos(35 * x + 2 * t)
    else:
        zoom = {'cloud': 1.02 + 0.025 * u, 'wind': 1.075 - 0.055 * u, 'hand': 1.04 + 0.025 * u, 'surge': 1.04 + 0.027 * u, 'shore': 1.08 - 0.067 * u}[k]
        xx = 0.5 + (x - 0.5) / zoom
        yy = 0.5 + (y - 0.5) / zoom
        if k == 'cloud':
            m = box(x, y, 0.45, 0.23, 0.19, 0.32)
            yy += m * (0.019 * u + 0.011 * sin(16 * x + 1.2 * t))
            xx += m * 0.013 * sin(15 * y - 1.2 * t)
        if k == 'wind':
            m = ease((x - 0.31) / 0.16) * ease((y - 0.37) / 0.18)
            xx += m * (0.012 * sin(14 * y - 2.1 * t) - 0.015 * u)
            yy += m * 0.008 * cos(44 * x - 2.6 * t)
            cloth = box(x, y, 0.18, 0.62, 0.15, 0.25)
            xx += cloth * 0.005 * sin(30 * y - 4 * t)
        if k in ('surge', 'shore', 'hand'):
            m = ease((y - (0.17 if k == 'surge' else 0.24)) / 0.15)
            if k == 'shore':
                m *= 1 - ease((y - (0.91 - 0.54 * x)) / 0.09)
            if k == 'hand':
                m *= box(x, y, 0.83, 0.45, 0.17, 0.24)
            xx += m * (0.004 if k == 'shore' else 0.009) * sin(y * 28 - 1.7 * t + x * 4)
            yy += m * (0.003 if k == 'shore' else 0.01) * cos(x * 27 + 2.3 * t + y * 12)
    image = sample(a, xx, yy)
    # Reveal the dry seabed from the center out while retaining Moses and the sky.
    if k == 'wind':
        end = sample(opened, xx, yy)
        depth = np.clip((yv - 0.402) / 0.6, 0, 1)
        mid = 0.78 - 0.14 * depth
        lateral = abs(xv - mid) / (0.025 + 0.65 * depth)
        u = ease((t - 0.35) / 4.85)
        uneven = 0.07 * sin(yv * 48 + 1.4 * t) + 0.025 * cos(62 * yv - 1.9 * t)
        retreat = u * 2.9 - 0.38 - lateral - 0.3 * (1 - depth) + uneven
        mask = ease(retreat / 0.26) * ease((yv - 0.31) / 0.06) * ease((xv - 0.255) / 0.07)
        if u > 0.84:
            mask = np.maximum(mask, ease((u - 0.84) / 0.16) * ease((yv - 0.29) / 0.08) * ease((xv - 0.255) / 0.07))
        image = (image + (end.astype('float32') - image) * mask[:, :, None]).astype('uint8')
    return image

def frame(k, t, d):
    im = moving(k, t, d)
    if k == 'chase':
        alpha = 0.19 * ease((yv - 0.67) / 0.28) * dust[((yv * 280 + 8 * t) % 250).astype(int), ((xv * 320 + 38 * t) % 250).astype(int)]
        im = (im + (np.array([226, 189, 141]) - im) * alpha[:, :, None]).astype('uint8')
    # Two banks of foam advance over the moving army. Keep the advancing edges irregular.
    if k == 'surge' and t < 5.6:
        before = moving('army', 4.8 + min(t, 3) * 0.4, 6.3)
        u = ease((t - 0.18) / 5.2)
        relief = froth[((yv * 256 + 7 * t) % 256).astype(int), ((xv * 400 + 11 * t) % 256).astype(int)]
        grit = texture[((yv * 390 + 8 * t) % 256).astype(int), ((xv * 550 - 6 * t) % 256).astype(int)]
        travel = np.abs(xv - 0.5) * 1.73 + 0.14 * (1 - yv) - 0.035 * cos(yv * 18) + 0.085 * (relief - 0.5)
        edge = travel - (1.22 - 1.47 * u)
        blend = ease((edge + 0.033) / 0.068)
        im = (before * (1 - blend[:, :, None]) + im * blend[:, :, None]).astype(np.float32)
        lip = np.exp(-(edge / 0.032) ** 2) * ease(u * 9) * ease((1 - u) * 8) * ease((yv - 0.18) / 0.16) * (0.06 + 0.15 * grit)
        im = (im + (np.array([228, 241, 238]) - im) * lip[:, :, None]).astype('uint8')
    return im

def write_audio(path, start_time, end_time):
    sr = 32000
    rng = np.random.default_rng(14)
    tt = np.arange(dates[-1] * sr) / sr
    audio = np.zeros(len(tt))

    def env(start, end, rise=1):
        return ease((tt - start) / rise) * ease((end - tt) / rise)

    def noise(lo, hi):
        raw = rng.normal(size=len(tt))
        z = sosfilt(butter(3, [lo, hi], btype='bandpass', fs=sr, output='sos'), raw)
        return z / np.std(z)
    air = noise(90, 780)
    hiss = noise(650, 3400)
    deep = noise(40, 200)
    audio += 0.021 * air + 0.01 * hiss
    audio += (0.025 * air + 0.036 * hiss) * env(9, 25, 2) * (1 + 0.4 * np.sin(tt * 1.8))
    audio += (0.04 * air + 0.035 * hiss) * env(19, 48, 3) * (0.9 + 0.5 * sin(tt * 1.14))
    audio += (0.13 * deep + 0.083 * hiss) * env(35.6, 43.9, 2.3)

    def impact(at, amp, base, decay):
        start = int(at * sr)
        n = int(0.32 * sr)
        local = np.arange(n) / sr
        wobble = np.sin(2 * pi * (base * local + 1.5 * (1 - np.exp(-local * 35))))
        audio[start:start + n] += amp * wobble * (1 - np.exp(-local * 180)) * np.exp(-local / decay)
    for start, end, level in [(0, 6, 0.24), (26, 31.1, 0.17), (35, 38, 0.12)]:
        for a in np.arange(start, end, 0.56):
            for off, lvl in [(0, 1), (0.105, 0.78), (0.235, 0.95), (0.32, 0.51)]:
                at = a + off
                impact(at, level * lvl * (0.7 + 0.3 * ease((end - at) / 0.6)), 80 + rng.random() * 25, 0.043)
    for at in np.arange(17, 26, 0.24):
        impact(at, 0.042 * (0.6 + 0.4 * rng.random()), 120, 0.028)
    audio *= ease(tt / 0.22) * ease((48 - tt) / 1.25)
    audio = np.tanh(audio * 1.22)
    write(path, sr, (audio[int(start_time * sr):int(end_time * sr)] * 32760).astype(np.int16))

def frames(first, stop):
    previous = None
    for index in range(first, stop):
        key = order[index]
        duration = dates[index + 1] - dates[index]
        if index == first and index > 0 and key not in ("army", "surge"):
            previous_duration = dates[index] - dates[index - 1]
            previous = frame(order[index - 1], previous_duration - 1 / FPS, previous_duration)
        for n in range(duration * FPS):
            current = timeline_frame(key, n, duration, previous)
            yield current
        previous = current

def timeline_frame(key, n, duration, previous):
    current = frame(key, n / FPS, duration)
    if previous is not None and key not in ("chase", "army", "surge") and n < 7:
        blend = ease(n / 7)
        current = (previous * (1 - blend) + current * blend).astype("uint8")
    return current

def render_still(seconds, target):
    number = int(seconds * FPS)
    current = bisect_right(dates, number / FPS) - 1
    duration = dates[current + 1] - dates[current]
    offset = number - dates[current] * FPS
    previous = None
    if current > 0 and offset < 7 and order[current] not in ("army", "surge"):
        d = dates[current] - dates[current - 1]
        previous = frame(order[current - 1], d - 1 / FPS, d)
    Image.fromarray(timeline_frame(order[current], offset, duration, previous)).save(target, "PNG")

def render_movie(first, stop, target, directory):
    audio_path = directory / "sound.wav"
    write_audio(audio_path, dates[first], dates[stop])
    command = [
        "ffmpeg", "-nostdin", "-loglevel", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
        "-i", "-", "-i", str(audio_path), "-c:v", "libx264", "-preset", "fast",
        "-crf", "22", "-profile:v", "main", "-pix_fmt", "yuv420p", "-g", "48",
        "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", str(target),
    ]
    with sp.Popen(command, stdin=sp.PIPE) as encoder:
        try:
            for image in frames(first, stop):
                encoder.stdin.write(image.tobytes())
        finally:
            encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("ffmpeg encoding failed")

def main():
    global remap
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="Output MP4 or PNG path")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--shot", choices=order, help="Render one shot")
    mode.add_argument("--frame", type=float, help="Render one frame at this absolute time in seconds")
    args = parser.parse_args()
    if args.frame is not None and (not math.isfinite(args.frame) or not 0 <= args.frame < dates[-1]):
        parser.error("frame time must be in [0, 48)")
    extension = ".png" if args.frame is not None else ".mp4"
    if args.output.suffix.lower() != extension:
        parser.error(f"output must end in {extension}")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.output.parent) as temp:
        directory = Path(temp).resolve()
        library_path = directory / "remap.so"
        sp.run([os.environ.get("CC", "cc"), "-O3", "-shared", "-fPIC", str(ROOT / "remap.c"),
                "-o", str(library_path), "-lm"], check=True)
        library = ct.CDLL(str(library_path))
        remap = library.remap
        remap.argtypes = [ct.c_void_p] * 4 + [ct.c_int] * 4
        remap.restype = None
        target = directory / ("render" + extension)
        if args.frame is not None:
            render_still(args.frame, target)
        else:
            first = order.index(args.shot) if args.shot else 0
            stop = first + 1 if args.shot else len(order)
            render_movie(first, stop, target, directory)
        os.replace(target, args.output)

if __name__ == "__main__":
    main()
