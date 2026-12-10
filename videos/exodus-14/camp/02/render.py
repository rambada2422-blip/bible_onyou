"""Render the six-second silent camp shot (Pillow, NumPy, SciPy, FFmpeg)."""

import math
import subprocess
from functools import cache
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageEnhance
from scipy.ndimage import map_coordinates

from family import ease, put_family

HERE = Path(__file__).resolve().parent
ART = HERE / "art"
SIZE = (768, 512)
FPS, FRAMES = 24, 144
TAU = math.tau


@cache
def coast():
    with Image.open(ART / "coast.jpg") as image:
        return image.resize(SIZE, Image.Resampling.LANCZOS).convert("RGB")


@cache
def running_gear():
    master = Image.open(ART / "team.png").convert("RGBA")
    team = master.resize((444, 222), Image.Resampling.LANCZOS)
    # The bottom of the painted wheel has clear sky between its spokes.
    # Mirror that half around the axle to free the wheel from the cart.
    hub_x, hub_y, r = 61, 165, 50
    wheel = team.crop((hub_x-r, hub_y, hub_x+r+1, hub_y+r+1))
    rotor = Image.new("RGBA", (2*r+1, 2*r+1))
    rotor.paste(wheel.transpose(Image.Transpose.FLIP_TOP_BOTTOM), (0, 0))
    rotor.paste(wheel, (0, r))
    wy, wx = np.mgrid[-r:r+1, -r:r+1]
    disk = np.hypot(wx, wy) < r+.25
    rotor.putalpha(Image.fromarray(np.asarray(rotor.getchannel("A")) * disk))
    # Rebuild the small portion of wicker and tunic behind the moving spokes.
    still = np.array(team)
    for i, j in zip(*np.nonzero(disk)):
        x, y = hub_x-r+j, hub_y-r+i
        if 37 < x < 127 and y < 144 + .17*x:
            still[y, x] = team.getpixel((x, 111))
        else:
            still[y, x] = 0
    return Image.fromarray(still), rotor


@cache
def stride(index):
    body, _ = running_gear()
    # Deform the four hoof groups out of phase, anchored above the knees.
    # The pole and the carriage keep their own, much flatter, trajectory.
    phase = TAU * index / 24
    py, px = np.mgrid[:232, :452].astype("float32")
    leg = ease(139, 207, py) * ease(101, 145, px)
    beat = np.cos(phase + px*.055)
    head = (1-ease(58, 138, py)) * ease(242, 335, px)
    dx = 15 * leg * beat + 1.9*head*math.sin(phase)
    dy = leg*(4.3 + 5.1*np.sin(phase + px*.055)) + 2.6*head*math.cos(phase)
    source = np.asarray(body.convert("RGBa"))
    channels = [map_coordinates(channel, (py-dy, px-dx), order=1,
                                mode="constant", prefilter=False)
                for channel in source.transpose(2, 0, 1)]
    return Image.frombytes("RGBa", (452,232), np.stack(channels, -1).tobytes()).convert("RGBA")


def team_on_road(t, width, phase):
    _, wheel = running_gear()
    sprite = stride(round(24 * (1.65*t + phase)) % 24).copy()
    # Positive screen-x travel rolls the near wheel clockwise.
    angle = -math.degrees(2.05*t + .085*t*t + phase)
    sprite.alpha_composite(wheel.rotate(angle, Image.Resampling.BICUBIC), (11,115))
    return sprite.resize((round(width), round(width*232/452)), Image.Resampling.LANCZOS)


# Smooth, seeded variations in dust concentration, carried by the wind.
@cache
def turbulence():
    rng = np.random.default_rng(142)
    field = np.zeros((256, 1024), dtype="float32")
    for cells, weight in [(12,.47), (27,.30), (62,.16), (128,.07)]:
        grain = Image.fromarray(rng.integers(0, 256, (cells//3, cells), dtype="uint8"))
        field += weight*np.asarray(grain.resize((1024,256), Image.Resampling.BICUBIC))
    return field / 255


# Only this band of the inland road needs atmospheric compositing.
X, Y = np.meshgrid(np.arange(520, dtype="float32"), np.arange(165, 415, dtype="float32"))
ROAD = (0,165,520,415)


def veil(scene, density, noise, tint):
    alpha = 1 - np.exp(-density)
    rgb = np.array(tint) + (noise[...,None]-.5)*20
    base = np.array(scene.crop(ROAD))
    paint = np.uint8(np.clip(base + (rgb-base)*alpha[...,None], 0, 255))
    scene.paste(Image.fromarray(paint), ROAD[:2])


def puff(cx, cy, rx, ry):
    return np.exp(-((X-cx)/rx)**2 - ((Y-cy)/ry)**2)


def draw_team(scene, t, nose, ground, width, phase, haze):
    team = team_on_road(t, width, phase)
    # Air takes the saturated harness down towards the tone of the road.
    shaded = ImageEnhance.Brightness(team.convert("RGB")).enhance(.78)
    art = Image.blend(shaded,
                      Image.new("RGB", team.size, (189,154,136)), haze)
    art.putalpha(team.getchannel("A"))
    foot = ground + 1.2*math.sin(TAU*(1.65*t+phase))
    pos = (round(nose-width), round(foot-width*216/452))
    scene.paste(art, pos, art)


def frame(t):
    scene = coast().copy()
    nose = 125 + 32*t + 2.45*t*t
    ground = 282 + 8.4*t + .78*t*t
    width = 74 + 13*t + 1.70*t*t
    wheel_x = nose - .865*width
    field = turbulence()
    noise = field[(Y.astype(int) - int(3*t)) % 256,
                  (X.astype(int) + 156 - int(12*t)) % 1024]
    ripple = 1. + .45*np.sin(X*.055 + Y*.079 - .9*t) + 1.3*(noise-.5)
    trail = puff(wheel_x-44, ground-.19*width, 70+.20*width, .21*width+9)
    high = puff(wheel_x-98, ground-.32*width-9, 99, 19+.11*width)
    draw_team(scene, t, 38+13*t, 257+2.5*t, 38+4*t, .41, .76)
    draw_team(scene, t, 69+18*t, 269+4*t, 47+6*t, .76, .66)
    veil(scene, (trail*2.5 + high*1.8)*ripple, noise, (222,183,145))

    shade = puff(nose-.41*width, ground-1, .43*width, 2+.013*width)
    veil(scene, .24*shade, noise, (72,52,55))
    draw_team(scene, t, nose, ground, width, 0, .39-.23*ease(1.5,4.0,t))

    # The head emerges first at the leading edge. The slower-moving bank
    # still covers the axle until the chariot has advanced through it.
    bank = puff(78-7*t, 261+3*t, 77, 37)
    drift = (5.8-4.35*ease(1.60, 3.2, t))*bank
    ground_dust = .46*puff(wheel_x-20, ground-4, .65*width, 5+.044*width)
    veil(scene, (drift + ground_dust + .16*trail)*ripple, noise, (226,190,154))
    put_family(scene, t)
    return scene


def main():
    # Move the MP4 into place only after FFmpeg finishes encoding every frame.
    with TemporaryDirectory(dir=HERE) as tmp:
        output = Path(tmp) / "shot.mp4"
        command = ["ffmpeg", "-v", "error", "-nostdin", "-f", "rawvideo",
                   "-pix_fmt", "rgb24", "-s", "768x512", "-r", str(FPS),
                   "-i", "-", "-an", "-c:v", "libx264", "-preset", "slow",
                   "-crf", "17", "-vf", "scale=out_color_matrix=bt709",
                   "-pix_fmt", "yuv420p", "-colorspace", "bt709",
                   "-color_primaries", "bt709", "-color_trc", "bt709",
                   "-movflags", "+faststart", str(output)]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
            try:
                for n in range(FRAMES):
                    encoder.stdin.write(frame(n/FPS).tobytes())
            finally:
                encoder.stdin.close()
            if encoder.wait():
                raise RuntimeError("FFmpeg could not finish encoding the shot")
        output.replace(HERE / "shot.mp4")


if __name__ == "__main__":
    main()
