"""Compose original pixels and browser captures from verify-portraits and verify-field."""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

IDS = [('choeon','최온',(205,98,493,386),268,1000),
       ('hyu','휴',(587,21,843,277),745,1000),
       ('onwoo','온우',(1050,-10,1306,246),1234,1006)]
FONT_ROOT = Path('/usr/share/fonts/opentype/noto')
PAPER = '#f7f4ed'


def label(canvas, x, y, text, size=18, bold=False, color='#21363d'):
    file = FONT_ROOT / ('NotoSansCJK-Bold.ttc' if bold else 'NotoSansCJK-Regular.ttc')
    font = ImageFont.truetype(str(file), size, index=1)
    ImageDraw.Draw(canvas).text((x,y),text,font=font,fill=color)


def place(canvas, pic, x, y, w, h):
    pic = ImageOps.contain(pic.convert('RGB'), (w,h), method=Image.Resampling.LANCZOS)
    canvas.paste(pic,(x+(w-pic.width)//2,y+(h-pic.height)//2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ['portraits','field','out']:
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    source = Image.open(Path(__file__).with_name('Onyou-Trio-1213.webp')).convert('RGB')
    sheet = Image.new('RGB',(1440,866),PAPER)
    label(sheet,28,15,'세 친구의 원화와 실제 2D · 3D 비교',36,True)
    label(sheet,28,70,'390 × 844 게임에서 선택과 이동을 조작했습니다. 3D 확대는 그 마을의 실제 모델과 조명을 검수용 카메라로 본 모습입니다.',18)
    for j,title in enumerate(['대표 확정 원화','선택창 얼굴','대화 얼굴','3D 정면','3D 45°','이동 중 전신']):
        label(sheet,90+j*222,133,title,21,True,'#824825')
    scene = Image.new('RGB',(1260,1035),PAPER)
    label(scene,24,16,'고센 마을에서 조이스틱을 밀었을 때',32,True)
    label(scene,24,68,'세 친구를 각각 선택한 390 × 844 화면 · 실제 플레이 카메라',19)
    for i,(person,name,box,center,floor) in enumerate(IDS):
        left,top,right,bottom = box
        original = Image.new('RGB',(right-left,bottom-top),'#fbece0')
        original.paste(source.crop((left,max(top,0),right,bottom)),(0,max(0,-top)))
        pick = Image.open(args.portraits / f'{person}-pick.png')
        # Same original facial region inside the on-screen full-figure image.
        x = lambda original_x: round((225+(original_x-center)*.72)*pick.width/450)
        y = lambda original_y: round((750+(original_y-floor)*.72)*pick.height/780)
        picks = [original, pick.crop((x(left),y(top),x(right),y(bottom))),
                 Image.open(args.portraits / f'{person}-face.png')]
        picks.extend(Image.open(args.field / f'{person}-{suffix}.png') for suffix in ['front','angled','step'])
        row_y = 182+i*219
        label(sheet,18,row_y+72,name,25,True)
        for j,pic in enumerate(picks):
            place(sheet,pic,88+j*222,row_y,196,196)
        label(scene,22+410*i,104,name,22,True,'#824825')
        place(scene,Image.open(args.field/f'{person}-moving.jpg'),21+410*i,145,390,844)
    sheet.save(args.out/'원화-실제2D-3D.jpg',quality=93)
    scene.save(args.out/'3D-고센-실제이동.jpg',quality=90)


if __name__ == '__main__':
    main()
