"""Checks for the Genesis rehearsal sheets and David observation games."""
import re
import tempfile

EPISODES = {f'genesis-rehearsal-{a:02}-{a+1:02}': (a, a+1) for a in (59, 61, 63, 65, 1, 5, 16, 11, 18, 49)}
DAVID = {'david-observe-pasture': ('D01', 'pasture', 'pasture'),
         'david-observe-rubbing': ('D04', 'rubbing', 'rubbing'),
         'david-observe-table': ('D07', 'table', 'table-search'),
         'david-observe-robe': ('D03', 'robe', 'robe'),
         'david-observe-hebron': ('D05', 'hebron', 'hebron-cards'),
         'david-observe-well': ('D08', 'well', 'well-trail'),
         'david-observe-brook': ('D02', 'brook', 'app'),
         'david-observe-film': ('D06', 'film', 'field'),
         'david-observe-light': ('D09', 'light', 'temple-gifts')}
DAVID.update({
    'david-observe-zoom': ('D01', 'zoom', 'pasture'),
    'david-observe-raking-light': ('D04', 'raking-light', 'rubbing'),
    'david-observe-deal': ('D05', 'deal', 'hebron-cards'),
    'david-observe-film-pair': ('D06', 'film-pair', 'field'),
    'david-observe-walk': ('D08', 'walk', 'well-trail'),
    'david-observe-table-map': ('D07', 'table-map', 'table-search'),
    'david-observe-robe-seam': ('D03', 'robe-seam', 'robe'),
    'david-observe-brook-tray': ('D02', 'brook-tray', 'app'),
})

JOBS = set(EPISODES) | set(DAVID)


def handoff_path(job):
    return 'docs/인계/창세기_Claude.md' if job in EPISODES else 'docs/인계/다윗_Antigravity.md'


def claimed(job, handoff):
    # Only the leading ownership notice is live. Historical handoffs further down are retained.
    first = next((s.strip() for s in handoff.splitlines() if s.strip()), '')
    if not re.match(r'^[#*▶\s]*담당 중', first):
        return False
    if job in first:
        return True
    if job in EPISODES:
        a, b = EPISODES[job]
        if f'E{a:02}_E{b:02}' in first:
            return True
        span = re.search(r'genesis-rehearsal-(\d+)-\d+`?\s*[~–]\s*`?(?:genesis-rehearsal-)?(\d+)-\d+', first)
        return bool(span and int(span[1]) <= EPISODES[job][0] <= int(span[2]))
    return False


def files(job):
    if job in EPISODES:
        a, b = EPISODES[job]
        return {f'docs/창세기/진행연습/E{a:02}_E{b:02}.md'}
    scene, key, stem = DAVID[job]
    return {f'web/david/js/{stem}.js', 'web/david/css/david.css',
            f'web/david/tests/observe-{key}.js', f'docs/인계/다윗_{scene}_다시탐사.md'}


def verify(job, cwd, run, tools):
    if job in EPISODES:
        path, = files(job)
        sheet = (cwd/path).read_text(encoding='utf-8')
        parts = re.split(r'^## (?:\d+[.)]\s+)?E(\d{2})\b[^\n]*$', sheet, flags=re.M)
        if parts[1::2] != [f'{e:02}' for e in EPISODES[job]]:
            raise ValueError('두 회차의 진행 경로가 필요합니다')
        for episode, section in zip(parts[1::2], parts[2::2]):
            original = (cwd/f'docs/창세기/본편/E{episode}.md').read_text(encoding='utf-8')
            chapter = re.search(r'창세기 (\d+):', original.splitlines()[0]).group(1)
            if not all(word in section for word in ('직행','우회','칸','일지')) or not re.search(rf'(?:창(?:세기)?\s*)?{chapter}:\d+', section):
                raise ValueError(f'E{episode}의 두 경로와 해당 장절을 확인하세요')
        if EPISODES[job][0] in (11, 18, 49) and not all(word in sheet for word in ('아이 판','진행자 판')):
            raise ValueError('아이 판과 진행자 판이 필요합니다')
        if not all(word in sheet for word in ('별도 검증','목회자')):
            raise ValueError('검증과 감수 상태가 필요합니다')
        return '두 회차의 경로·장절·검증 상태 기재 확인. 내용 판정은 별도 검증 기록 참조'
    scene, key, _ = DAVID[job]
    report = cwd/f'docs/인계/다윗_{scene}_다시탐사.md'
    if not report.is_file() or scene not in report.read_text(encoding='utf-8'):
        raise ValueError(f'{scene} 조작 인계 대기')
    run(['node','tools/build-david.js'], cwd)
    html = str(cwd/'dist/david.html')
    run(['node', f'web/david/tests/observe-{key}.js', html], cwd)
    run(['node', str(tools/'journey.cjs'), html], cwd)
    if scene in ('D02', 'D03', 'D05', 'D06', 'D08', 'D09'):
        with tempfile.TemporaryDirectory() as screenshots:
            run(['node', 'web/david/tests/verify_nine_journey.js', screenshots], cwd)
    return f'{scene} 전용 조작과 아홉 장면 이어하기 검사 통과'
