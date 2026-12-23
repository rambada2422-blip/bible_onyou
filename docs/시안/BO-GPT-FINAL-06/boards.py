"""Render reading-size evidence boards from real, unretouched play captures."""
import argparse
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

PAPER = '#f5f1e7'
INK = '#233936'
FRIENDS = [('choeon', '최온', (202, 93, 493, 392)),
           ('hyu', '휴', (587, 8, 847, 279)),
           ('onwoo', '온우', (1050, 0, 1306, 247))]


def text(im, xy, value, size, bold=False, fill=INK):
    weight = 'Bold' if bold else 'Regular'
    font = ImageFont.truetype(f'/usr/share/fonts/opentype/noto/NotoSansCJK-{weight}.ttc', size, index=1)
    ImageDraw.Draw(im).text(xy, value, font=font, fill=fill)


def put(board, pic, box):
    x, y, w, h = box
    if not isinstance(pic, Image.Image):
        pic = Image.open(pic)
    layer = ImageOps.contain(pic.convert('RGBA'), (w,h), Image.Resampling.LANCZOS)
    board.paste(layer, (x+(w-layer.width)//2,y+(h-layer.height)//2), layer)


def gallery(out, title, subtitle, cells, cols, tile=(295,604)):
    w,h=tile
    row_count=(len(cells)+cols-1)//cols
    board=Image.new('RGB',(40+(w+14)*cols,122+(h+64)*row_count),PAPER)
    text(board,(24,13),title,34,True)
    text(board,(24,70),subtitle,19)
    for i,(caption,pic) in enumerate(cells):
        x=22+(w+14)*(i%cols)
        y=116+(h+64)*(i//cols)
        text(board,(x,y),caption,20,True,'#775133')
        put(board,pic,(x,y+39,w,h))
    board.save(out,quality=91,optimize=True)


def make(root,out):
    out.mkdir(parents=True,exist_ok=True)
    old=root/'before-entry'
    new=root/'final-entry'
    gallery(out/'표지와선택.jpg','어디로 떠나고, 누구와 갈까?',
            '390 × 844에서 같은 순서로 찍은 게임 화면. 두 번째 줄은 320 × 568 화면.',
            [(label,folder/f'{size}-{scene}.jpg') for size in (390,320)
             for scene in ('표지','선택') for label,folder in [('수정 전 · '+scene,old),('수정 후 · '+scene,new)]],4,(270,519))
    maps=root/'maps-3783'
    gallery(out/'저사양네현장.jpg','그림 지도의 세 친구','WebGL 끔 · 390 × 844 · 위는 현장, 아래는 같은 현장에서 연 동료 선택.',
            [(label,maps/f'{id_}-{kind}.jpg') for kind in ('map','picker') for id_,label in
             [('quay','나일강 부두'),('frog','개구리집'),('dust','흙마당'),('pasture','가축 현장')]],4,(242,522))
    gallery(out/'조이스틱이동.jpg','고센 마을에서 직접 걸을 때','실제 게임 카메라 · 각 친구를 선택하고 조이스틱을 움직이는 중. 390 × 844.',
            [(name,root/'final-field'/f'{id_}-moving.jpg') for id_,name,_ in FRIENDS],3)
    gallery(out/'장비선택.jpg','말림터에서 다음 여정을 준비할 때','같은 수레·같은 입력·같은 화면 크기. 말림터에 도착한 뒤 실제로 나타난 선택.',
            [('수정 전',root/'gear/before.jpg'),('수정 후',root/'gear/after.jpg')],2,(390,844))
    gallery(out/'모바일.jpg','회전하고 돌아와도 조작할 수 있을까?','브라우저 모의 화면 · 고센의 실제 기본 카메라와 조작 단추. 실기기 사진은 별도 확인 대상.',
            [(str(w)+' 세로',root/'handset'/f'{w}-세로.jpg') for w in (320,390,412)]
            +[(str(w)+'에서 가로 회전',root/'handset'/f'{w}-가로.jpg') for w in (320,390,412)],3,(340,445))
    gallery(out/'추가화면.jpg','작은 휴대폰에서 PC까지','실제 고센 장면을 네 크기로 열어 조이스틱·가방·수첩과 목표의 위치를 검사했다.',
            [(key,root/'sizes'/f'{key}.jpg') for key in ['360x800','768x1024','1024x768','1366x768']],2,(450,374))


def ending(root,out,film_dir):
    field, portraits=root/'final-field',root/'final-portraits'
    source=Image.open(Path(__file__).parents[1]/'BO-TRIO-1219/Onyou-Trio-1213.webp')
    for i,(id_,name,box) in enumerate(FRIENDS):
        puzzle=Image.open(root/'final-reeds'/f'{id_}-reeds.jpg')
        # All three captures were taken after the same move on the same 390 × 844 board.
        cells=[('대표 확정 원화',source.crop(box)),('첫 화면',root/'final-entry'/f'{id_}-cover.png'),
               ('친구 선택',portraits/f'{id_}-card.png'),('호렙 대화',portraits/f'{id_}-face.png'),
               ('강둑 수첩 · 이동',puzzle.crop((142,286,202,361))),('3D 정면',field/f'{id_}-front.png'),
               ('3D 45도',field/f'{id_}-angled.png'),('3D 이동 자세',field/f'{id_}-step.png'),
               ('엔딩 사진 전달',film_dir/f'ending-{i}.png')]
        gallery(out/f'{name}-아홉화면.jpg',name+' · 원화와 게임 속 여덟 모습',
                '수첩과 엔딩은 작은 실제 표시를 확대. 3D 세 칸은 마을에서 렌더링한 모델을 검수 카메라로 촬영.',cells,3,(296,210))
    baseline=root/'baseline-live/attempt-1'
    gallery(out/'사진전달.jpg','여행을 마치고 사진을 건넸을 때','같은 시내산 사진을 연구실에 전달한 뒤의 기록과 실제 마지막 장면.',
            [('수정 전 · 전달 기록',baseline/'receipt.png'),('수정 후 · 전달 기록',film_dir/'receipt.png'),
             ('수정 전 · 건넨 순간',root/'baseline-story/last-scene.jpg'),('수정 후 · 건넨 순간',root/'normal/last-scene.jpg')],2,(370,360))
    run=root/'normal'
    stages=[('고센 · 두 곳의 단서','two-observed-places.jpg'),('벽돌 마당 · 장비','../gear/after.jpg'),
            ('나일강 · 부두','8~10세-01b-부두가족카드.jpg'),('열 재앙 · 셋째 현장','8~10세-03-셋째가족카드.jpg'),
            ('유월절 · 떠나는 길','8~10세-11-떠나는길.jpg'),('홍해 · 바다 한가운데','8~10세-후반-바다-한가운데.jpg'),
            ('광야 · 선택한 길','desert-map.jpg'),('시내산 · 직접 찍은 사진','8~10세-후반-시내산-찍은-사진.jpg'),
            ('성막 · 두 표식','8~10세-후반-성막-두-표식.jpg'),('연구실 · 건넨 순간','last-scene.jpg')]
    gallery(out/'여정전반.jpg','고센에서 유월절까지','8~10세 경로의 실제 화면 · 장비 선택은 같은 규칙의 WebGL 끔 판에서 같은 지점 촬영.',
            [(name,run/file) for name,file in stages[:5]],5,(226,490))
    gallery(out/'여정후반.jpg','홍해에서 연구실까지','8~10세 · 같은 저장으로 바다와 광야를 건너고 시내산에서 고른 사진을 전달했다.',
            [(name,run/file) for name,file in stages[5:]],5,(226,490))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('capture_directory',type=Path)
    parser.add_argument('output_directory',type=Path)
    parser.add_argument('--film-attempt',type=Path)
    args=parser.parse_args()
    make(args.capture_directory,args.output_directory)
    if args.film_attempt:
        ending(args.capture_directory,args.output_directory,args.film_attempt)
