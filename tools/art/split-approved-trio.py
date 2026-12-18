"""Export the approved illustration without replacing or mirroring its facial features.

Run from any directory with Pillow, NumPy and SciPy. Coordinates are in the
1536 x 1024 original. The sole contours separate touching cast shadows.
"""
from hashlib import sha256
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs/시안/BO-TRIO-1219/Onyou-Trio-1213.webp"
OUTPUT = ROOT / "web/assets/char/nile-1213"
SOURCE_HASH = "b7b3d6e5fb6758ef39821444abdc53f979a3d7084c5fdedd202fbc34b3b4c12b"
# x interval, center between the feet, floor, square head crop, left/right shoe outlines
FIGURES = {
    "choeon": ((65, 490), 268, 1000, (205, 98, 493, 386), [
        [(75,948),(166,948),(173,970),(175,995),(166,998),(117,1000),(90,998),(88,994),(88,991),(77,988)],
        [(318,941),(451,941),(457,951),(461,968),(458,973),(422,979),(394,980),(376,977),(367,974),(354,977),(319,974)],
    ]),
    "hyu": ((552, 947), 745, 1000, (587, 21, 843, 277), [
        [(574,948),(693,948),(699,975),(696,982),(676,985),(657,985),(654,992),(646,995),(586,995),(574,991)],
        [(804,948),(895,948),(908,961),(914,992),(910,998),(882,1000),(850,999),(840,997),(838,990),(821,989),(807,985)],
    ]),
    "onwoo": ((1016, 1465), 1234, 1006, (1050, -10, 1306, 246), [
        [(1044,947),(1177,947),(1177,981),(1172,984),(1133,987),(1118,992),(1101,995),(1064,994),(1046,990),(1043,988)],
        [(1306,948),(1408,948),(1422,972),(1425,994),(1424,1002),(1417,1005),(1371,1008),(1351,1005),(1344,1002),(1341,997),(1310,991)],
    ]),
}


def cutout(rgb, interval, shoes):
    left, right = interval
    pixels = rgb[:, left:right].astype(float)
    # The warm studio backdrop varies slightly with height.
    background = np.median(rgb[:, :50], axis=1)[:, None, :]
    delta = np.linalg.norm(pixels - background, axis=2)
    allowed = Image.new("1", (right-left, rgb.shape[0]))
    draw = ImageDraw.Draw(allowed)
    divide = (shoes[0][1][0]+shoes[1][0][0])//2-left
    for polygon, (x0,x1) in zip(shoes, [(0,divide), (divide,right-left)]):
        top = polygon[0][1]
        draw.polygon([(x-left, y) for x, y in polygon], fill=1)
        # Before the contour, follow the color boundary of both legs.
        draw.rectangle((x0, 0, x1, top-1), fill=1)
    allowed = np.array(allowed, dtype=bool)
    foreground = (delta > 12) & allowed
    labels, count = ndi.label(foreground, np.ones((3,3), dtype=bool))
    sizes = np.bincount(labels.ravel(), minlength=count+1)
    main = labels == (1 + sizes[1:].argmax())
    # Keep separated flyaway hairs only immediately beside this silhouette.
    main |= foreground & ndi.binary_dilation(main, iterations=4)
    interior = ndi.binary_erosion(main, iterations=2)
    strong = (delta > 52) & main
    nearest = ndi.distance_transform_edt(~strong, return_distances=False, return_indices=True)
    ink = pixels[tuple(nearest)] - background
    alpha = np.clip(((pixels-background)*ink).sum(2) / np.maximum(1, (ink*ink).sum(2)), 0, 1)
    alpha[interior] = 1
    alpha *= ndi.binary_dilation(main, iterations=1) & allowed
    alpha[alpha < .07] = 0
    # Remove the original cream from partially covered edge pixels.
    clean = background + (pixels-background)/np.maximum(.07, alpha[:,:,None])
    rgba = np.dstack((np.clip(clean, 0, 255), alpha*255)).round().astype('uint8')
    result = Image.new("RGBA", (rgb.shape[1], rgb.shape[0]))
    result.paste(Image.fromarray(rgba), (left, 0))
    return result


def walk_sheet(full):
    # A front-view paper figure keeps the watch, hair clip and bag on their
    # original sides. A separate ground chevron reads in isometric board space.
    base = Image.new("RGBA", (96,96))
    figure = full.resize((49,85), Image.Resampling.LANCZOS)
    base.paste(figure, (24,6))
    sheet = Image.new("RGBA", (480,384))
    yy, xx = np.indices((96,96), dtype=float)
    legs = np.clip((yy-53)/33, 0, 1)**1.5
    stance = np.tanh((xx-48)/3)
    premul = np.asarray(base.convert("RGBa")).astype(float)
    for row, (dx, dy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
        for col, phase in enumerate((0, .65, 1, -.65, -1)):
            swing = legs * stance * phase
            sx = xx - dx * (2.2*swing + abs(phase)*np.clip((76-yy)/62, 0, 1))
            sy = yy - dy * 1.8*swing + legs*2.5*np.maximum(stance*phase, 0)
            # Resample premultiplied RGBA so transparent edges remain clean.
            channels = [ndi.map_coordinates(channel, (sy,sx), order=1) for channel in premul.transpose(2,0,1)]
            actor = Image.frombytes("RGBa", (96,96), np.stack(channels,axis=2).round().astype("uint8").tobytes()).convert("RGBA")
            tile = Image.new("RGBA", (96,96))
            marker = ImageDraw.Draw(tile)
            x, y = 48+dx*17, 85+dy*4
            marker.polygon([(x+dx*7,y+dy*3),(x-dx*4,y+dy*3),(x+dx,y-dy*4)],fill="#fff1ac",outline="#674722")
            tile.alpha_composite(actor)
            sheet.paste(tile, (col*96,row*96))
    return sheet


def main():
    if sha256(SOURCE.read_bytes()).hexdigest() != SOURCE_HASH:
        raise ValueError("공식 원화 지문을 확인하세요.")
    rgb = np.asarray(Image.open(SOURCE).convert("RGB"))
    for person, (interval, center, floor, head, shoes) in FIGURES.items():
        figure = cutout(rgb, interval, shoes)
        full = Image.new("RGBA", (450,780))
        # All three stand on the same baseline at the same scale.
        scale = .72
        bounds = (center-225/scale, floor-750/scale, center+225/scale, floor+30/scale)
        full = figure.transform(full.size, Image.Transform.EXTENT, bounds, Image.Resampling.BICUBIC)
        avatar = figure.crop(head).resize((384,384), Image.Resampling.LANCZOS)
        # A pencil tip or telescope edge can enter the head crop across a gap.
        face_alpha = np.array(avatar.getchannel("A"))
        labels, _ = ndi.label(face_alpha > 4, np.ones((3,3), dtype=bool))
        keep = labels == (1 + np.bincount(labels.ravel())[1:].argmax())
        avatar.putalpha(Image.fromarray(np.where(ndi.binary_dilation(keep,iterations=2),face_alpha,0)))
        for kind, image in (("avatar",avatar),("full",full),("walk",walk_sheet(full))):
            image.save(OUTPUT / f"{person}-{kind}.webp", quality={"full":88, "avatar":88, "walk":84}[kind], method=5, alpha_quality=100)


if __name__ == "__main__":
    main()
