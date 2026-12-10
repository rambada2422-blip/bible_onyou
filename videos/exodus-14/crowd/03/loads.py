"""Paint and pose the two EX12 loads in the coordinates of the original family atlas."""

import itertools
from math import atan2, cos, degrees, radians, sin, tau

import numpy as np
from PIL import Image, ImageChops, ImageDraw


def ease(value):
    u = np.clip(value, 0, 1)
    return u * u * (3 - 2 * u)


def keys(t, poses):
    for (a, first), (b, last) in itertools.pairwise(poses):
        if t <= b:
            return first + (last - first) * ease((t - a) / (b - a))
    return poses[-1][1]


def rot(angle):
    c, s = cos(radians(angle)), sin(radians(angle))
    return np.array([[c, -s], [s, c]])


def bearing(vector):
    return degrees(atan2(vector[1], vector[0]))


def outline(size, points):
    mask = Image.new("L", size)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return mask


def lay(sprite, paint, anchor, pos, angle, scale):
    """Place a textured cel by its painted attachment point in atlas space."""
    A = rot(angle) * (scale * sprite.scale)
    origin = np.array([sprite.ox, sprite.oy]) + np.array(pos) * sprite.scale - A @ anchor
    quad = np.array([(0, 0), (paint.width, 0), paint.size, (0, paint.height)]) @ A.T + origin
    lo = np.floor(quad.min(axis=0)).astype(int) - 1
    hi = np.ceil(quad.max(axis=0)).astype(int) + 1
    inv = np.linalg.inv(A)
    mapping = np.column_stack((inv, inv @ (lo - origin)))
    cel = paint.transform(
        tuple(hi - lo), Image.Transform.AFFINE, mapping.ravel(), Image.Resampling.BICUBIC
    )
    sprite.image.alpha_composite(cel, tuple(lo))


class Loads:
    def __init__(self, directory, departure, family):
        atlas = Image.open(departure / "03/art/family.png").convert("RGBA")
        gifts = Image.open(departure / "02/art/gifts.png").convert("RGBA")
        self.child_edge(family["child"][0], gifts)
        self.prepare_arm(atlas, family["adult"][0])
        self.basket = Image.open(directory / "art/basket.png").convert("RGBA")
        # Trace the curved base where the metal meets the indigo cloth, keeping
        # both lips of the gold cuff with the vessel through the entire shot.
        metal = gifts.crop((532, 443, 828, 598))
        bottom = [
            (52, 18),
            (60, 45),
            (72, 63),
            (90, 74),
            (110, 79),
            (145, 82),
            (167, 80),
            (178, 85),
            (196, 81),
            (207, 76),
            (214, 68),
            (226, 57),
            (235, 37),
            (242, 16),
        ]
        mask = outline(metal.size, [(45, -2), (244, -2), *reversed(bottom)])
        metal.putalpha(ImageChops.multiply(metal.getchannel("A"), mask))
        self.metal = metal.crop(metal.getbbox()).resize((268, 118), Image.Resampling.LANCZOS)
        self.metal_rgb = np.asarray(self.metal.convert("RGB"), dtype=float)
        self.metal_x = np.arange(self.metal.width)[None, :]

        # Repaint the front lip over the bottom of the bowl. Its top edge is an oval.
        rim = outline(
            self.basket.size,
            [
                (0, 67),
                (24, 74),
                (51, 80),
                (90, 86),
                (121, 91),
                (165, 94),
                (202, 96),
                (243, 96),
                (281, 95),
                (318, 92),
                (331, 86),
                (356, 79),
                (399, 67),
                (480, 58),
                (480, 250),
                (0, 250),
            ],
        )
        self.front = self.basket.copy()
        self.front.putalpha(ImageChops.multiply(rim, self.basket.getchannel("A")))

    @staticmethod
    def child_edge(body, gifts):
        """Bind EX12-02's indigo double selvage to the middle fold in EX12-03."""
        paint = body.pixels.convert("RGBA")
        y, x = np.indices((paint.height, paint.width))
        x, y = body.box[0] + x / 2, body.box[1] + y / 2
        stations = [571, 573.5, 579, 592, 605, 617, 621, 623.5]
        upper = np.interp(x, stations, [100, 97, 94, 89.7, 87.6, 87.8, 89, 92])
        lower = np.interp(x, stations, [104, 108.5, 105.5, 100.7, 98.2, 97.7, 98.3, 96])
        u = np.clip((x - 571) / 52.5, 0, 1)
        v = np.clip((y - upper) / (lower - upper), 0, 1)
        uv = np.array(gifts)
        weave = uv[(2 * (266 + 20 * v)).astype(int), (2 * (284 + 109 * u)).astype(int), :3]
        # Preserve the volume of the child's original rolled fold around the edge.
        old = np.asarray(paint)
        shade = (0.69 + 0.47 * old[:, :, 0] / 255) * (1 - 0.19 * ease((u - 0.86) / 0.14))
        strip = Image.fromarray(np.uint8(np.clip(weave * shade[:, :, None], 0, 255)))
        coverage = ease((y - upper) * 2) * ease((lower - y) * 2) * ease(x - 571) * ease(623.5 - x)
        paint.paste(strip, (0, 0), Image.fromarray(np.uint8(coverage * old[:, :, 3])))
        body.pixels = paint.convert("RGBa")

    def prepare_arm(self, atlas, body):
        # The near hand still holds the yellow shoulder sling. Articulate the
        # originally hanging far arm around the sleeve, elbow and wrist.
        path = [
            (224.7, 98.6),
            (229, 96.8),
            (234.8, 91.9),
            (243, 100),
            (267, 151),
            (264, 166),
            (243, 166),
            (238, 138),
            (230, 126),
            (225, 115),
            (224, 109),
        ]
        arm = outline(atlas.size, [(x * 2, y * 2) for x, y in path])
        arm = ImageChops.multiply(arm, atlas.getchannel("A"))
        body_box = tuple(round(v * 2) for v in body.box)
        paint = body.pixels.convert("RGBA")
        cut = arm.copy()
        ImageDraw.Draw(cut).polygon([(448, 192), (473, 179), (473, 194), (449, 209)], fill=0)
        paint.putalpha(ImageChops.subtract(paint.getchannel("A"), cut.crop(body_box)))
        body.pixels = paint.convert("RGBa")
        self.socket = np.array((229.7, 97.5))
        self.elbow = np.array((238.1, 119.7))
        self.wrist = np.array((249, 142.4))
        self.arm_cels = []
        for top, bottom, joint in [
            (90, 123, self.socket),
            (117, 145, self.elbow),
            (140, 164, self.wrist),
        ]:
            box = (443, 2 * top, 528, 2 * bottom)
            cel = atlas.crop(box)
            cel.putalpha(arm.crop(box))
            anchor = joint * 2 - np.array(box[:2])
            if top == 140:
                # Turn the palm upward so the fingertips wrap the front of the load.
                cel = cel.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
                anchor[0] = cel.width - anchor[0]
            self.arm_cels.append((cel, anchor))

    def adult(self, sprite, bob):
        t, phase = sprite.t, sprite.phase
        # A loaded step dips the leading edge. The palm lifts and rolls it level.
        tilt = keys(
            t, [(0, 1), (0.7, 2), (1.65, 13), (1.94, 12.5), (2.88, -4), (3.38, 0.6), (6, 0)]
        )
        tilt += 1.6 * sin(tau * (phase - 0.17))
        drop = keys(t, [(0, 0), (0.8, 0), (1.72, 5), (1.94, 5), (2.86, -6), (3.42, -3), (6, -3)])
        wrist = np.array((252 + 2.4 * sin(tau * phase) - 0.25 * drop, 131 + bob + drop))
        shoulder = self.socket + (0, bob)
        upper, lower = self.elbow - self.socket, self.wrist - self.elbow
        line = wrist - shoulder
        length = np.linalg.norm(line)
        axis = line / length
        along = (np.dot(upper, upper) - np.dot(lower, lower) + length**2) / (2 * length)
        elbow = (
            shoulder
            + along * axis
            + np.array([-axis[1], axis[0]]) * np.sqrt(max(0, np.dot(upper, upper) - along**2))
        )
        cel, anchor = self.arm_cels[0]
        lay(sprite, cel, anchor, shoulder, bearing(elbow - shoulder) - bearing(upper), 0.5)

        # One parent transform for the woven basket, its front edge and both metals.
        carrier = Image.new("RGBA", (480, 308))
        carrier.alpha_composite(self.basket, (0, 58))
        beam = 76 + 6 * tilt + 9 * sin(tau * phase)
        reflection = np.exp(-(((self.metal_x - beam) / 9) ** 2))
        silver = self.metal.copy()
        bright = self.metal_rgb + (255 - self.metal_rgb) * reflection[:, :, None] * 0.43
        silver.paste(Image.fromarray(np.uint8(bright)), (0, 0), self.metal.getchannel("A"))
        carrier.alpha_composite(silver, (67, 56))
        carrier.alpha_composite(self.front, (0, 58))
        # Anchor the bottom on the base of the fingers, then draw the curled
        # fingers in front so their contact remains visible as the basket tips.
        hand_angle = -102 + 0.60 * tilt
        palm_center = wrist + rot(hand_angle) @ np.array([-1.8, 7.3])
        lay(sprite, carrier, (213, 291), palm_center, tilt, 0.164)
        cel, anchor = self.arm_cels[1]
        lay(sprite, cel, anchor, elbow, bearing(wrist - elbow) - bearing(lower), 0.5)
        cel, anchor = self.arm_cels[-1]
        lay(sprite, cel, anchor, wrist, hand_angle, 0.5)

    @staticmethod
    def child(sprite, body, bob):
        t, phase = sprite.t, sprite.phase
        lift = keys(t, [(0, 0), (2.45, 0), (3.10, -3.7), (3.4, -3), (4.35, 8.8), (4.8, 7), (6, 7)])
        angle = radians(-0.85 * lift + 1.4 * sin(tau * phase))
        c, s = cos(angle), sin(angle)

        def inverse(x, y):
            # The sleeve stays pinned at the shoulder. Increase the share of
            # wrist motion across the forearm; cloth, palm and fingers move as one.
            u, v = x.copy(), y - bob
            for _ in range(5):
                ahead = ease((u - 581) / 12)
                chest = ahead + (1 - ahead) * ease((v - 68) / 19)
                grip = ease((u - 549) / 24) * chest * ease((147 - v) / 14)
                sway = 0.9 * sin(tau * phase) * ease((v - 145) / 36)
                dx = (c - 1) * (u - 565) - s * (v - 117) - 0.47 * lift
                dy = s * (u - 565) + (c - 1) * (v - 117) - lift
                u, v = x - dx * grip - sway, y - bob - dy * grip
            return u, v

        l, t0, r, b = body.box
        sprite.warp(body, (l - 5, t0 - 6, r + 8, b + 5), 48, 65, inverse)
