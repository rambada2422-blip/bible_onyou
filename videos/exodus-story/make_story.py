"""열 재앙 10편(videos/exodus-palace)과 홍해 편(videos/red-sea-film)을 이어 한 편으로 만든다.

  python make_story.py <작업폴더> [--red 홍해영상] [--red-audio 홍해소리] [--only 이름,이름]

원본 영상은 읽기만 한다. 토막마다 같은 설정으로 인코딩한 뒤 다시 인코딩하지 않고 잇는다.
"""
import argparse, importlib.util, json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

sys.dont_write_bytecode = True   # 원본 폴더에 임시 파일을 남기지 않는다
HERE = Path(__file__).resolve().parent
PALACE = HERE.parent / 'exodus-palace'
STILLS = PALACE / 'endings' / 'stills'
FPS, W, H, SR = 24, 1920, 1080, 48000
CARD, JOIN = 84, 16            # 제목 화면 3.5초, 본편과 겹치는 0.67초
ORD = '첫째 둘째 셋째 넷째 다섯째 여섯째 일곱째 여덟째 아홉째 열째'.split()
X264 = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-maxrate', '5000k', '-bufsize', '10000k',
        '-pix_fmt', 'yuv420p', '-g', '48', '-keyint_min', '24', '-flags', '+cgop', '-threads', '1',
        '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
        '-video_track_timescale', '12288']
CREAM, GOLD = (240, 234, 220, 255), (205, 190, 156, 255)

spec = importlib.util.spec_from_file_location('palace_render', PALACE / 'endings' / 'render.py')
palace = importlib.util.module_from_spec(spec); spec.loader.exec_module(palace)
ROWS = json.loads((PALACE / 'endings' / 'scenes.json').read_text(encoding='utf-8'))


def ff(*args, cwd=None):
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-filter_complex_threads', '1', *map(str, args)], check=True, cwd=cwd)


def font(weight, size):
    return ImageFont.truetype(f'/usr/share/fonts/truetype/nanum/NanumMyeongjo{weight}.ttf', size)


def words(lines, path):
    """lines: (글, 굵기, 크기, 가운데 세로 위치, 색)"""
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for layer in (glow, im):
        d = ImageDraw.Draw(layer)
        for text, weight, size, y, colour in lines:
            d.text((W / 2, y), text, font=font(weight, size), fill=(0, 0, 0, 230) if layer is glow else colour, anchor='mm')
    Image.alpha_composite(glow.filter(ImageFilter.GaussianBlur(14)), im).save(path)


def backdrop(source, path, dim=.38, blur=16):
    im = Image.open(source).convert('RGB').resize((W, H), Image.LANCZOS)
    ImageEnhance.Brightness(im.filter(ImageFilter.GaussianBlur(blur))).enhance(dim).save(path)


def card_filter(bg, txt, frames, out, fade_out):
    """어둡게 흐린 배경 위에 글이 떠오르는 화면"""
    end = frames / FPS
    tail = f',fade=t=out:st={end-.7:.3f}:d=0.7' if fade_out else ''
    text_out = end - (1.5 if fade_out else JOIN / FPS + .5)
    return (f"[{bg}:v]scale=2560:1440,zoompan=z='1+0.03*on/{frames}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={frames}:s={W}x{H}:fps={FPS},setsar=1,format=yuv420p[{out}b];"
            f"[{txt}:v]format=rgba,fps={FPS},fade=t=in:st=0.35:d=0.6:alpha=1,fade=t=out:st={text_out:.3f}:d=0.5:alpha=1[{out}t];"
            f"[{out}b][{out}t]overlay=shortest=1,fade=t=in:st=0:d=0.4{tail},trim=end_frame={frames},settb=1/{FPS},setpts=N,format=yuv420p[{out}]")


def still_card(work, name, image, lines, frames, chime=True, black=False):
    bg, txt = work / f'{name}_bg.png', work / f'{name}_tx.png'
    if black: Image.new('RGB', (W, H)).save(bg)
    else: backdrop(image, bg, dim=.5, blur=5)
    words(lines, txt)
    dur = frames / FPS
    sound = (f'[2:a]aresample={SR},aformat=channel_layouts=stereo,apad,atrim=duration={dur:.6f}[a]' if chime
             else f'anullsrc=r={SR}:cl=stereo,atrim=duration={dur:.6f}[a]')
    ff('-i', bg, '-loop', '1', '-framerate', FPS, '-t', dur, '-i', txt, *(['-i', HERE / 'page.wav'] if chime else []),
       '-filter_complex', card_filter(0, 1, frames, 'v', True) + ';' + sound,
       '-map', '[v]', '-frames:v', frames, *X264, work / f'{name}.mp4', '-map', '[a]', '-c:a', 'pcm_s16le', work / f'{name}.wav')


def softened(number, work):
    """5편의 쓰러진 가축, 10편의 덮인 몸을 다른 장면으로 바꾼 그림. 소리와 자막 글은 원본 그대로다."""
    src, out = PALACE / f'{number:02}.mp4', work / f'soft{number:02}.mp4'
    loss = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', '-threads', '1', '-an', out]
    total = ROWS[number - 1]['frames']
    if out.exists() and frames_of(out) == total: return out
    if number == 5:                       # 0~8.08초: 모세와 아론이 바로에게 말씀을 전하는 그림
        cut = 194
        (work / 'fonts').mkdir(exist_ok=True)
        (work / 'fonts' / 'caption.ttf').write_bytes((PALACE / 'endings' / 'caption.ttf').read_bytes())
        palace.subtitles(ROWS[4], work / 'c5.ass')
        n = cut + JOIN
        ff('-i', STILLS / 'audience.jpg', '-i', src, '-filter_complex',
           f"[0:v]scale=2560:1440:flags=lanczos,zoompan=z='1.015+0.045*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={n}:s={W}x{H}:fps={FPS},setsar=1,format=yuv420p[p];"
           f"color=c=black:s=192x108:r={FPS}:d={n/FPS:.6f},format=rgba,geq=r=0:g=0:b=0:a='178*clip((Y-57)/42,0,1)',scale={W}:{H}[s];"
           f"[p][s]overlay=shortest=1,ass=c5.ass:fontsdir=fonts,format=yuv420p,settb=1/{FPS},setpts=N,fps={FPS},settb=1/{FPS}[a];"
           f"[1:v]trim=start_frame={cut},setpts=PTS-STARTPTS,fps={FPS},settb=1/{FPS},setsar=1,format=yuv420p[b];"
           f"[a][b]xfade=transition=fade:duration={JOIN/FPS:.6f}:offset={cut/FPS:.6f}[v]",
           '-map', '[v]', '-frames:v', total, *loss, cwd=work)
    else:                                 # 0~6초: 뒤에 이어지는 달밤의 성읍과 문을 두 배 느리게
        ff('-i', src, '-i', src, '-filter_complex',
           f"[0:v]trim=start_frame=145:end_frame=288,setpts=PTS-STARTPTS,minterpolate=fps={FPS*2}:mi_mode=blend,setpts=2*PTS,fps={FPS},tpad=stop_mode=clone:stop=12,trim=end_frame=288,settb=1/{FPS},setpts=N,setsar=1,format=yuv420p[a];"
           f"[1:v]trim=start_frame=288,setpts=PTS-STARTPTS,settb=1/{FPS},setsar=1,format=yuv420p[b];[a][b]concat=n=2:v=1[v]",
           '-map', '[v]', '-frames:v', total, *loss)
    return out


def chapter(number, work):
    row, src = ROWS[number - 1], PALACE / f'{number:02}.mp4'
    film = softened(number, work) if number in (5, 10) else src
    first, bg, txt = work / f'c{number}_f.png', work / f'c{number}_bg.png', work / f'c{number}_tx.png'
    ff('-i', film, '-frames:v', '1', first)
    if number == 10:                      # 첫 장면에 자막이 이미 있어 제목 뒤로 비치지 않게 가린다
        im = Image.open(first).convert('RGB'); im.paste((4, 7, 12), (0, 700, W, H)); im.save(first)
    backdrop(first, bg)
    words([(f'{ORD[number-1]} 재앙', 'Bold', 44, 420, GOLD), (row['title'], 'ExtraBold', 96, 532, CREAM),
           (row['ref'].replace('출 ', '출애굽기 '), '', 34, 640, GOLD)], txt)
    total, lead = CARD - JOIN + row['frames'], (CARD - JOIN) / FPS
    end = total / FPS
    ff('-i', bg, '-loop', '1', '-framerate', FPS, '-t', CARD / FPS, '-i', txt, '-i', film, '-i', src, '-i', HERE / 'page.wav', '-filter_complex',
       card_filter(0, 1, CARD, 'c', False) + ';'
       f"[2:v]fps={FPS},setsar=1,format=yuv420p,settb=1/{FPS}[f];"
       f"[c][f]xfade=transition=fade:duration={JOIN/FPS:.6f}:offset={lead:.6f},tpad=stop_mode=clone:stop=4,trim=end_frame={total},fade=t=out:st={end-.5:.3f}:d=0.5[v];"
       f"[3:a]aresample={SR},aformat=channel_layouts=stereo,adelay={round(lead*1000)}:all=1[m];[4:a]aresample={SR},aformat=channel_layouts=stereo[p];"
       f"[m][p]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.90:level=false:latency=1,apad,atrim=duration={end:.6f},afade=t=out:st={end-.4:.3f}:d=0.4[a]",
       '-map', '[v]', '-frames:v', total, *X264, work / f'ch{number:02}.mp4', '-map', '[a]', '-c:a', 'pcm_s16le', work / f'ch{number:02}.wav')


def red_sea(work, video, audio):
    frames = 4440
    ff('-i', video, '-i', audio, '-map', '0:v', '-frames:v', frames, *X264, work / 'red.mp4',
       '-map', '1:a', '-af', f'aresample={SR},aformat=channel_layouts=stereo,apad,atrim=duration={frames/FPS}', '-c:a', 'pcm_s16le', work / 'red.wav')


def frames_of(path):
    return int(subprocess.check_output(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', str(path)]).decode().strip().strip(','))


def join(work, out):
    names = ['open'] + [f'ch{n:02}' for n in range(1, 11)] + ['red', 'credit']
    titles = ['여는 화면'] + [f"{ORD[r['number']-1]} 재앙 · {r['title']}" for r in ROWS] + ['홍해', '만든 이야기']
    for ext in ('mp4', 'wav'):
        (work / f'{ext}.txt').write_text(''.join(f"file '{work}/{n}.{ext}'\n" for n in names))
    meta, at = [';FFMETADATA1', 'title=출애굽기: 열 재앙에서 홍해까지'], 0
    for n, t in zip(names, titles):
        k = frames_of(work / f'{n}.mp4')
        meta += ['[CHAPTER]', f'TIMEBASE=1/{FPS}', f'START={at}', f'END={at+k}', f'title={t}']
        print(f'{at//FPS//60}:{at//FPS%60:02} {t} ({k}장)')
        at += k
    (work / 'meta.txt').write_text('\n'.join(meta) + '\n', encoding='utf-8')
    ff('-f', 'concat', '-safe', '0', '-i', work / 'mp4.txt', '-f', 'concat', '-safe', '0', '-i', work / 'wav.txt', '-i', work / 'meta.txt',
       '-map', '0:v', '-map', '1:a', '-map_metadata', '2', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out)
    print('합계', at, '장', at / FPS, '초')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('work', type=Path); p.add_argument('--red', type=Path, default=HERE.parent / 'red-sea-film' / '홍해_출애굽기14장.mp4')
    p.add_argument('--red-audio', type=Path); p.add_argument('--only', default='')
    o = p.parse_args(); work = o.work.resolve(); work.mkdir(parents=True, exist_ok=True)
    jobs = {'red': lambda: red_sea(work, o.red.resolve(), (o.red_audio or o.red).resolve())}
    jobs |= {f'ch{n:02}': (lambda n=n: chapter(n, work)) for n in range(1, 11)}
    jobs['open'] = lambda: still_card(work, 'open', STILLS / 'road.jpg', [('출애굽기', 'ExtraBold', 150, 480, CREAM), ('열 가지 재앙에서 홍해까지', 'Bold', 54, 640, GOLD)], 168)
    jobs['credit'] = lambda: still_card(work, 'credit', None, [
        ('AI로 만든 이야기 영상입니다', 'Bold', 44, 400, CREAM),
        ('열 재앙: 영상 Higgsfield · 정지 그림 AI 생성 · 목소리 Supertonic 3 (AI 합성음)', '', 32, 510, GOLD),
        ('홍해: 영상 Canva, Higgsfield · 음악 창작곡', '', 32, 570, GOLD),
        ('성경 본문은 쉬운 말로 풀어 썼습니다. 글꼴: 고운돋움, 나눔명조', '', 28, 660, GOLD)], 144, chime=False, black=True)
    pick = o.only.split(',') if o.only else list(jobs)
    with ThreadPoolExecutor(4) as pool:
        for name, r in [(n, pool.submit(jobs[n])) for n in pick]: r.result(); print('끝', name, flush=True)
    if all((work / f'{n}.wav').exists() and (work / f'{n}.mp4').exists() for n in jobs): join(work, work / 'story.mp4')
