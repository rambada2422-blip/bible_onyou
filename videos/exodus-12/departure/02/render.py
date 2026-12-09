"""Render EX08-02 with Python 3, NumPy, Pillow and ffmpeg (libx264)."""

import argparse
import subprocess
import tempfile
from itertools import pairwise
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ART = HERE / "art"
SIZE = (768, 512)
FPS = 24
FRAMES = 144
PIVOT = np.array([339.0, 297.0])


def ease(u):
    u = np.clip(u, 0.0, 1.0)
    return u * u * (3.0 - 2.0 * u)


def keys(t, poses):
    """Interpolate time-stamped values, holding the first and last poses."""
    for (a, p), (b, q) in pairwise(poses):
        if t < b:
            return np.array(p) + (np.array(q) - p) * ease((t - a) / (b - a))
    return np.array(poses[-1][1])


def rotate(degrees):
    a = np.radians(degrees)
    return np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])


def unit(v):
    return v / np.linalg.norm(v)


def bone_angle(v):
    return np.degrees(np.arctan2(v[1], v[0]))


def elbow_between(shoulder, wrist, upper, lower, side):
    axis = unit(wrist - shoulder)
    length = np.clip(
        np.linalg.norm(wrist - shoulder),
        abs(upper - lower) + 0.01,
        upper + lower - 0.01,
    )
    along = (length**2 + upper**2 - lower**2) / (2.0 * length)
    normal = np.array([-axis[1], axis[0]])
    return (
        shoulder + along * axis + side * np.sqrt(max(0.0, upper**2 - along**2)) * normal
    )


def sprite(name):
    return Image.open(ART / (name + ".png")).convert("RGBA")


class Arm:
    """Skin the painted arm around a shoulder, elbow and wrist. The palm stays rigid."""

    def __init__(self, name, joints, side, thumb=None):
        self.paint = np.asarray(sprite(name))
        self.thumb = np.asarray(sprite(thumb)) if thumb else None
        self.rest = np.array(joints, dtype=float)
        self.forearm = None
        if not thumb:
            self.forearm = self.paint.copy()
            x = np.arange(self.paint.shape[1]) / 2.0
            coverage = 1.0 - ease((x - 578.0) / 25.0)
            self.forearm[:, :, 3] = self.forearm[:, :, 3] * coverage
        self.side = side
        shoulder, elbow, wrist, _ = self.rest
        self.upper = np.linalg.norm(elbow - shoulder)
        self.lower = np.linalg.norm(wrist - elbow)
        bones = np.diff(self.rest, axis=0)
        tangents = [unit(v) for v in bones]
        tangent_at_joint = [
            tangents[0],
            unit(tangents[0] + tangents[1]),
            unit(tangents[1] + tangents[2]),
            tangents[2],
        ]
        rings, weights = [], []
        for bone, vector in enumerate(bones):
            for f in np.linspace(
                -0.34 if bone == 0 else 0.0,
                1.12 if bone == 2 else 1.0,
                15,
                endpoint=(bone == 2),
            ):
                center = self.rest[bone] + vector * f
                tangent = unit(
                    (1 - f) * tangent_at_joint[bone] + f * tangent_at_joint[bone + 1]
                )
                normal = np.array([-tangent[1], tangent[0]])
                rings.append([center + normal * w for w in (-51.0, 0.0, 51.0)])
                distance = f * np.linalg.norm(vector)
                along = sum(np.linalg.norm(b) for b in bones[:bone]) + distance
                at_elbow = ease((along - self.upper + 17.0) / 34.0)
                at_wrist = ease((along - self.upper - self.lower + 11.0) / 22.0)
                weights.extend([[1.0 - at_elbow, at_elbow - at_wrist, at_wrist]] * 3)
        self.uv = np.array(rings).reshape(-1, 2)
        self.weights = np.array(weights)
        self.tris = []
        for n in range(len(rings) - 1):
            for j in (0, 1):
                k = n * 3 + j
                self.tris.extend([(k, k + 3, k + 4), (k, k + 4, k + 1)])

    def pose(self, wrist, tilt, foreshorten):
        shoulder, _, rest_wrist, _ = self.rest
        elbow = elbow_between(
            shoulder, wrist, self.upper, self.lower * foreshorten, self.side
        )
        posed = np.zeros_like(self.uv)
        for i, (start, end, scale) in enumerate(
            [(shoulder, elbow, 1.0), (elbow, wrist, foreshorten)]
        ):
            source_bone = self.rest[i + 1] - self.rest[i]
            basis = rotate(bone_angle(source_bone))
            local = (self.uv - self.rest[i]) @ basis
            local[:, 0] *= scale
            dest = local @ rotate(bone_angle(end - start)).T + start
            posed += self.weights[:, i, None] * dest
        posed += self.weights[:, 2, None] * (
            (self.uv - rest_wrist) @ rotate(tilt).T + wrist
        )
        return posed

    def draw(self, target, posed, thumb=False, forearm=False):
        # Rasterize UVs for both sides of each joint in source drawing order.
        texture = self.forearm if forearm else (self.thumb if thumb else self.paint)
        x0, y0 = np.maximum(np.floor(posed.min(axis=0)).astype(int), 0)
        x1, y1 = np.minimum(np.ceil(posed.max(axis=0)).astype(int) + 1, SIZE)
        out = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
        for tri in self.tris:
            ids = list(tri)
            a, b, c = posed[ids]
            left, top = np.maximum(
                np.ceil(np.min([a, b, c], axis=0)).astype(int), [x0, y0]
            )
            right, bottom = np.minimum(
                np.floor(np.max([a, b, c], axis=0)).astype(int) + 1, [x1, y1]
            )
            if right <= left or bottom <= top:
                continue
            u, v = b - a, c - a
            det = u[0] * v[1] - v[0] * u[1]
            if abs(det) < 1e-6:
                continue
            gy, gx = np.ogrid[top:bottom, left:right]
            px, py = gx - a[0], gy - a[1]
            s = (px * v[1] - py * v[0]) / det
            t = (py * u[0] - px * u[1]) / det
            y, x = np.nonzero((s >= -1e-6) & (t >= -1e-6) & (s + t <= 1.000001))
            if not len(x):
                continue
            A, B, C = self.uv[ids]
            uv = 2.0 * (A + s[y, x, None] * (B - A) + t[y, x, None] * (C - A)) + 0.5
            # Bilinear filtering in the 2x painting.
            uv = np.clip(uv, [0.0, 0.0], [texture.shape[1] - 2, texture.shape[0] - 2])
            ix, iy = uv.astype(int).T
            dx, dy = (uv - np.floor(uv)).T[:, :, None]
            color = (1.0 - dy) * (
                (1.0 - dx) * texture[iy, ix] + dx * texture[iy, ix + 1]
            ) + dy * ((1.0 - dx) * texture[iy + 1, ix] + dx * texture[iy + 1, ix + 1])
            valid = color[:, 3] > 1
            out[top - y0 + y[valid], left - x0 + x[valid]] = color[valid].astype(
                "uint8"
            )
        target.alpha_composite(Image.fromarray(out), (x0, y0))


# The only gift layer travels with the giver, then the receiver, then the basket.
# Window coordinates are in the 768 x 512 shot. The two grip points are independent.
GIFT_PATH = [
    (0.0, (259, 312)),
    (0.45, (262, 311)),
    (1.80, (339, 297)),
    (2.30, (343, 302)),
    (2.76, (350, 296)),
    (3.65, (449, 312)),
    (4.70, (544, 423)),
    (5.12, (546, 452)),
    (5.37, (546, 450)),
    (6.0, (546, 450)),
]
GIVER_REST = [
    (2.29, (0, 0)),
    (2.80, (-29, 5)),
    (3.65, (-94, 28)),
    (4.65, (-104, 42)),
    (6.0, (-101, 41)),
]
RECEIVER_REACH = [(0.0, (556, 331)), (0.45, (549, 324)), (1.8, (469, 297))]
# As the donor opens her grip the father slides the heel of his palm under the center.
GRIP_SHIFT = [
    (1.8, (0, 0)),
    (2.3, (-7, 0)),
    (2.76, (-38, -3)),
    (3.65, (-52, -3)),
    (4.82, (-66, -3)),
    (5.19, (-66, -3)),
    (5.48, (-35, -5)),
    (5.88, (-6, -86)),
]


class Shot:
    def __init__(self):
        self.street = (
            Image.open(ART / "doorway.jpg")
            .convert("RGBA")
            .resize(SIZE, Image.Resampling.LANCZOS)
        )
        self.giver = Arm(
            "neighbor-arm",
            [(65, 261), (111, 354), (242, 301), (353, 300)],
            1,
            thumb="neighbor-thumb",
        )
        self.receiver = Arm(
            "traveler-arm", [(630, 251), (595, 326), (469, 297), (354, 303)], -1
        )
        gifts = sprite("gifts")
        crop = gifts.getbbox()
        self.gift_origin = np.array(crop[:2]) / 2
        self.gifts = gifts.crop(crop)
        self.sleeves = sprite("sleeves").resize(SIZE, Image.Resampling.LANCZOS)
        self.mantle = sprite("mantle").resize(SIZE, Image.Resampling.LANCZOS)
        self.basket = sprite("basket-front").resize(SIZE, Image.Resampling.LANCZOS)

    def frame(self, number):
        t = number / FPS
        pos = keys(t, GIFT_PATH)
        offset = pos - PIVOT
        left_wrist = self.giver.rest[2] + (
            offset
            if t <= 2.29
            else (keys(2.29, GIFT_PATH) - PIVOT) + keys(t, GIVER_REST)
        )
        right_wrist = (
            keys(t, RECEIVER_REACH)
            if t <= 1.8
            else self.receiver.rest[2] + offset + keys(t, GRIP_SHIFT)
        )
        left_angle = keys(
            t,
            [
                (0.0, -3.0),
                (1.80, 0.0),
                (2.30, 0.0),
                (3.45, -12.0),
                (4.75, -20.0),
                (6.0, -18.0),
            ],
        )
        right_angle = keys(
            t,
            [
                (0.0, -15.0),
                (1.80, 0.0),
                (2.76, 0.0),
                (4.70, 1.0),
                (5.18, 1.0),
                (6.0, 5.0),
            ],
        )
        left_pose = self.giver.pose(
            left_wrist,
            left_angle,
            keys(t, [(0.0, 0.85), (1.8, 1.0), (2.3, 1.0), (4.65, 0.68)]),
        )
        right_pose = self.receiver.pose(
            right_wrist, right_angle, keys(t, [(0.0, 0.76), (1.8, 1.0), (6.0, 1.0)])
        )
        scene = self.street.copy()
        self.receiver.draw(scene, right_pose)
        self.giver.draw(scene, left_pose)
        scene.alpha_composite(self.mantle)
        self.receiver.draw(scene, right_pose, forearm=True)
        scene.alpha_composite(self.sleeves)
        # High-resolution translation of the parcel. Lower the exposure as it settles inside.
        gift = self.gifts
        falloff = 1.0 - 0.15 * ease((pos[1] - 415.0) / 35.0)
        if falloff < 1.0:
            alpha = gift.getchannel("A")
            gift = (
                gift.convert("RGB").point(lambda v: round(v * falloff)).convert("RGBA")
            )
            gift.putalpha(alpha)
        gift = gift.resize(
            (gift.width // 2, gift.height // 2), Image.Resampling.LANCZOS
        )
        scene.alpha_composite(
            gift, tuple(np.rint(self.gift_origin + offset).astype(int))
        )
        self.giver.draw(scene, left_pose, thumb=True)
        scene.alpha_composite(self.basket)
        return self.follow_action(scene, t)

    @staticmethod
    def follow_action(scene, t):
        # The neighbor lifts her chin after letting go. The family leans down with the parcel.
        left = keys(t, [(0.0, 0.0), (1.65, 1.0), (2.7, 0.3), (3.6, -0.7), (6.0, 0.0)])
        right = keys(
            t,
            [
                (0.0, 0.0),
                (1.75, 0.4),
                (2.8, 0.1),
                (4.9, 1.0),
                (5.35, 0.96),
                (6.0, 0.55),
            ],
        )

        def sample(x, y):
            weight = lambda cx, cy, rx, ry: np.exp(
                -(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2
            )
            w = weight(93, 107, 80, 103) * left
            r = weight(658, 104, 100, 118) * right
            child = weight(567, 151, 52, 88) * right
            z = 1.0 + 0.026 * ease(t / 5.9)
            return (
                (x - 452) / z + 452 - 2.0 * w + 8 * r + 2 * child,
                (y - 282) / z + 282 - 3.2 * w - 12 * r - 5.5 * child,
            )

        mesh = []
        for y in range(0, SIZE[1], 32):
            for x in range(0, SIZE[0], 32):
                points = [
                    sample(x, y),
                    sample(x, y + 32),
                    sample(x + 32, y + 32),
                    sample(x + 32, y),
                ]
                mesh.append(
                    (
                        (x, y, x + 32, y + 32),
                        tuple(v for point in points for v in point),
                    )
                )
        return scene.convert("RGB").transform(
            SIZE, Image.Transform.MESH, mesh, Image.Resampling.BICUBIC
        )


def render(output):
    shot = Shot()
    with tempfile.TemporaryDirectory(dir=output.parent) as staging:
        movie = Path(staging) / "shot.mp4"
        command = [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            "768x512",
            "-framerate",
            str(FPS),
            "-i",
            "pipe:0",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-crf",
            "16",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(movie),
        ]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as ffmpeg:
            for index in range(FRAMES):
                ffmpeg.stdin.write(shot.frame(index).tobytes())
            ffmpeg.stdin.close()
            if ffmpeg.wait():
                raise SystemExit("ffmpeg did not finish the shot")
        movie.replace(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, nargs="?", default=HERE / "shot.mp4")
    render(parser.parse_args().output)
