"""Local work and independent acceptance checks for the assigned cards."""
import followup
import hashlib
import json
import re
import subprocess
from pathlib import Path

TOOLS = Path(__file__).resolve().parent

FROG_MODULES = {
    'frog-court-witness': ('frog-court', '개구리_궁정_Claude'),
    'frog-landing-effects': ('frog-landing', '개구리_착지_Antigravity'),
}

EXODUS_FILES = {
    **{job: {f'web/expedition/{module}.js', f'web/expedition/{module}-preview.html',
             f'docs/인계/{handoff}.md'} for job, (module, handoff) in FROG_MODULES.items()},
    'darkness-family-reading': {'web/expedition/darkness-family.json', 'docs/인계/흑암_거처_가족카드_Claude.md'},
    'bright-case-inscription': {'web/expedition/bright-case.js', 'web/expedition/bright-case-preview.html',
                                'docs/인계/밝은집_장비함_Antigravity.md'},
    'departure-personal-pack': {'web/expedition/departure-pack.js','web/expedition/departure-pack-preview.html',
                                'docs/인계/출발_세친구의짐_Antigravity.md'},
    'departure-pack-palace': {'web/index.html','web/js/palace-midnight.js','web/js/palace.js','tools/build.js',
                              'docs/인계/유월절_짐_본편연결_Antigravity.md'},
    'hail-lamp-shade': {'web/js/palace-hail.js','web/css/palace-watch.css','docs/인계/우박_작업대_등불가리개_Antigravity.md'},
    'darkness-palace-gear': {'web/js/palace-darkness.js', 'web/index.html', 'tools/build.js',
                            'docs/인계/흑암_장비함_본편연결_Antigravity.md'},
    'sinai-witness': {
        'web/expedition/play.js', 'web/expedition/chapters.js',
        'tools/test/full/exodus-sinai-witness.js', 'docs/인계/시내산_소리_Claude.md'
    },
    'desert-shade': {
        'web/expedition/road.js', 'web/expedition/road-art.js', 'web/expedition/road.css',
        'tools/test/full/exodus-desert-shade.js', 'docs/인계/광야_그늘_Antigravity.md',
        'docs/인계/사진/출애굽기원정/광야_태양전환_전.png', 'docs/인계/사진/출애굽기원정/광야_태양전환_후.png'
    },
}


def run(args, cwd, timeout=300):
    from providers import safe_env
    result = subprocess.run(args, cwd=cwd, capture_output=True, encoding='utf-8',
                            errors='replace', timeout=timeout, check=False,
                            env=None if args[0]=='git' else safe_env())
    if result.returncode:
        raise ValueError((result.stderr or result.stdout)[-2000:] or f'exit {result.returncode}')
    return result.stdout


def finish_layout(job, cwd):
    if job in ('pdf','content'):
        folder = cwd/'docs/창세기/연속'
        if (folder/'C29_인쇄.json').is_file():
            from print_cards import render
            try:
                render(folder)
            except (KeyError, TypeError) as exc:
                raise ValueError('C29 인쇄 자료 형식을 확인하세요') from exc


def scan(cwd):
    folder = cwd / 'docs/창세기/감수'
    index = (folder / '본편_감수항목_회별.md').read_text(encoding='utf-8')
    sections = re.split(r'^## (E\d{2}) · [^\n]+$', index, flags=re.M)
    expected = [f'E{i:02}' for i in range(1, 67)]
    if sections[1::2] != expected:
        raise ValueError('회차 누락, 중복 또는 순서 불일치')
    links = {}
    for episode, body in zip(sections[1::2], sections[2::2]):
        target = re.findall(r'^- 원고: \[.*?\]\(([^)]+)\)', body, re.M)
        actual = cwd / 'docs/창세기/본편' / (episode + '.md')
        if len(target) != 1 or (folder / target[0]).resolve() != actual.resolve():
            raise ValueError(f'{episode} 원고 링크 불일치')
        source = actual.read_bytes()
        if episode not in source.decode('utf-8').splitlines()[0]:
            raise ValueError(f'{episode} 원고 머리말 불일치')
        links[episode] = hashlib.sha256(source).hexdigest()
    return links


def execute(job, cwd, out):
    if job == 'index':
        (out / '66-links.json').write_text(json.dumps(scan(cwd), indent=2), encoding='utf-8')
    elif job == 'bundle':
        run(['node', 'tools/build-david.js'], cwd)
    elif job == 'proof':
        import fitz
        for label,file in pdf_files(cwd):
            with fitz.open(file) as doc:
                for number,page in enumerate(doc,1):
                    page.get_pixmap(matrix=fitz.Matrix(1,1)).save(out/f'{label}-{number}.png')
    elif job == 'masks':
        from print_cards import masks
        masks(cwd,out)
    else:
        raise ValueError('unknown local card')


def pdf_files(cwd):
    folder=cwd/'docs/창세기/연속'
    child=folder/'C29_판.pdf'
    return [('child',child if child.is_file() else folder/'C29.pdf'),('leader',folder/'C29_답지.pdf')]


def verify(job, cwd, out):
    if job in followup.JOBS:
        return followup.verify(job, cwd, run, TOOLS)
    if job == 'darkness-palace-gear':
        if not (cwd / 'docs/인계/흑암_장비함_본편연결_Antigravity.md').is_file():
            raise ValueError('제출 대기 · 흑암 본편 장비함 연결 인계')
        module = (cwd / 'web/expedition/bright-case.js').read_bytes()
        if hashlib.sha256(module).hexdigest() != '8d991f061f3654f0a605a61f5d026146eec927428413d8148f8bbb82e5a9a56f':
            raise ValueError('검증된 장비함 모듈과 다름')
        run(['node', 'tools/build.js'], cwd)
        result = run(['node', str(TOOLS / 'darkness-palace-gear-check.cjs'), str(cwd)], cwd)
        run(['node', 'tools/test/full/palace-darkness.js', str(out / 'darkness-regression')], cwd)
        return result.strip() + ' · 기존 아홉째 재앙 회귀 통과'
    if job=='hail-lamp-shade':
        if not (cwd/'docs/인계/우박_작업대_등불가리개_Antigravity.md').is_file():
            raise ValueError('제출 대기 · 우박 작업대 인계')
        run(['node','tools/build.js'],cwd)
        result=run(['node',str(TOOLS/'hail-shade-check.cjs'),str(cwd)],cwd)
        run(['node','tools/test/full/palace-hail.js',str(out/'hail-regression')],cwd)
        return result.strip()+' · 기존 일곱째 재앙 회귀 통과'
    if job=='departure-pack-palace':
        if not (cwd/'docs/인계/유월절_짐_본편연결_Antigravity.md').is_file():
            raise ValueError('제출 대기 · 왕궁 본편 연결 인계')
        module=(cwd/'web/expedition/departure-pack.js').read_bytes()
        if hashlib.sha256(module).hexdigest()!='2f40a6ef9ceaafa61bd351887eccfb805905eb47feb727f1ac3e02a070250f4e':
            raise ValueError('선행 검증을 마친 짐 모듈과 다름')
        run(['node','tools/build.js'],cwd)
        result=run(['node',str(TOOLS/'departure-palace-check.cjs'),str(cwd)],cwd)
        run(['node','tools/test/full/palace-midnight.js',str(out/'midnight-regression')],cwd)
        return result.strip()+' · 기존 열째 재앙 두 진입 경로 회귀 통과'
    if job in ('darkness-family-reading','bright-case-inscription','departure-personal-pack'):
        for name in sorted(EXODUS_FILES[job]):
            if not (cwd/name).is_file():
                raise ValueError('제출 대기 · '+name)
        if job=='departure-personal-pack':
            return run(['node',str(TOOLS/'departure-check.cjs'),str(cwd)],cwd).strip()
        return run(['node', str(TOOLS/'dwelling-check.cjs'), job, str(cwd)],cwd).strip()
    if job in FROG_MODULES:
        for name in sorted(EXODUS_FILES[job]):
            if not (cwd/name).is_file() or not (cwd/name).stat().st_size:
                raise ValueError('제출 대기 · '+name)
        module, _ = FROG_MODULES[job]
        return run(['node', str(TOOLS/'frog-check.cjs'), module, str(cwd)], cwd).strip()
    if job in EXODUS_FILES:
        for name in EXODUS_FILES[job]:
            if name.startswith(('docs/', 'tools/')) and not (cwd/name).is_file():
                raise ValueError('제출 대기 · '+name)
        if job == 'desert-shade':
            pictures = [(cwd/p).read_bytes() for p in sorted(EXODUS_FILES[job]) if p.endswith('.png')]
            if pictures[0] == pictures[1] or not all(x.startswith(b'\x89PNG\r\n\x1a\n') for x in pictures):
                raise ValueError('광야 지도 전환 전후 PNG를 확인하세요')
        run(['node','tools/build-expedition.js'], cwd)
        run(['node',str(TOOLS/'exodus-check.cjs'),job,str(cwd/'dist/expedition.html')],cwd)
        run(['node','tools/test/full/exodus-'+job+'.js',str(out/'feature'),str(cwd/'dist/expedition.html')],cwd)
        regression = 'exodus-expedition' if job == 'sinai-witness' else 'exodus-road'
        run(['node','tools/test/full/'+regression+'.js',str(out/'regression'),str(cwd/'dist/expedition.html')],cwd)
        return '시내산 추측 두 경로·복원·아홉 현장 검사 통과' if job == 'sinai-witness' else '광야 기다림·열기·되돌리기·일곱 현장 검사 통과'
    if job == 'entry':
        run(['node','tools/build-david.js'],cwd)
        run(['node',str(TOOLS/'dot-check.cjs'),job,str(cwd/'dist/david.html')],cwd)
        verify('journey',cwd,out)
        return '휴대폰 첫 화면 시작·이어하기, 아홉 장면 및 D09 두 입구 조작 통과'
    if job == 'pacing':
        report = (cwd/'docs/인계/E58_조작검토.md').read_text(encoding='utf-8')
        html = 'docs/인계/창세기_E58_플레이검토.html'
        base = (out/'base.txt').read_text().strip()
        run(['git','diff','--exit-code',base,'--',html,'docs/창세기/본편/E58.md'],cwd)
        measured = json.loads(run(['node',str(TOOLS/'dot-check.cjs'),job,str(cwd/html)],cwd))
        for prior, route, count in measured:
            if not re.search(rf'^\|\s*{prior}\s*\|\s*{route}\s*\|\s*{count}\s*\|',report,re.M):
                raise ValueError(f'E58 {prior}·{route} 진행 단추 횟수와 실행 기록 불일치')
        if not all(word in report for word in ('칸','목회자','아동')):
            raise ValueError('구체적 칸과 후속 확인 사항을 적으세요')
        (out/'pacing.json').write_text(json.dumps(measured,ensure_ascii=False),encoding='utf-8')
        return 'E58 네 경로 진행 횟수 실측 일치 · 진행자 제안 수신'
    if job == 'masks':
        from print_cards import verify_masks
        return verify_masks(cwd,out)
    if job == 'routes':
        verify('pdf',cwd,out)
        report=(cwd/'docs/창세기/연속/C29_재검증.md').read_text(encoding='utf-8')
        text=re.sub(r'\s+','',report)
        if not all(word in text for word in ('시므온','안방','실물')) or not all(
                re.search(r'43(?::|장)'+v,text) for v in ('23','30')):
            raise ValueError('수정판 두 우회 경로·근거 절·실물 확인 상태를 대조하세요')
        return '수정판 PDF 재검사 및 두 우회 경로의 근거·관찰 기록 수신'
    if job == 'content':
        verify('pdf',cwd,out)
        doc=(cwd/'docs/창세기/연속/C29.md').read_text(encoding='utf-8')
        section=doc.partition('## 별도 내용 검증')[2].split('\n## ',1)[0]
        if len(section.strip())<70 or not re.search('대조|필수|지적|반영',section) or '검증 뒤에 채운다' in section:
            raise ValueError('C29 별도 검증 결과와 근거 대기')
        return '별도 내용 검증 기록 수신 및 수정본 PDF 기술 검사 통과'
    if job == 'index':
        rows = json.loads((out / '66-links.json').read_text(encoding='utf-8'))
        if len(rows) != 66 or rows != scan(cwd):
            raise ValueError('색인 결과 검증 실패')
        return '66/66 회차·원고 링크와 파일 해시 일치'
    if job == 'pdf':
        # Local PDF rendering and text extraction use the free PyMuPDF package.
        import fitz
        base = cwd / 'docs/창세기/연속'
        md = (base / 'C29.md').read_text(encoding='utf-8')
        for episode in ('E59', 'E60'):
            if episode not in md:
                raise ValueError(f'C29 원고에서 {episode} 누락')
        texts = []
        for label,file in pdf_files(cwd):
            name=file.name
            with fitz.open(file) as doc:
                if not doc.page_count:
                    raise ValueError('빈 PDF')
                text = '\n'.join(page.get_text() for page in doc)
                if len(re.findall('[가-힣]', text)) < 15:
                    raise ValueError(f'{name} 회차 또는 한글 본문 누락')
                for page in doc:
                    pix = page.get_pixmap(matrix=fitz.Matrix(.5, .5))
                    if not pix.width or min(pix.samples) > 240:
                        raise ValueError(f'{name} 빈 페이지')
                texts.append(text)
        if texts[0].strip() == texts[1].strip() or not re.search('정답|해답|답지|진행자', texts[1]):
            raise ValueError('진행자 답지를 확인하세요')
        child, leader = (re.sub(r'\s+','',t) for t in texts)
        if re.search(r'(?:정답|해답)[:：]', child):
            raise ValueError('아이 면에 답 표시가 있습니다')
        for ep in ('E59','E60'):
            manuscript=(cwd/'docs/창세기/본편'/(ep+'.md')).read_text(encoding='utf-8')
            options=re.findall(r'^  - \*\*(.+?)\*\* → 칸 (\d+)',manuscript,re.M)
            if len(options)!=2 or not all(re.sub(r'\s+','',s) in child for s,_ in options):
                raise ValueError(f'{ep} 원고의 보기 두 개를 확인하세요')
            if not any(re.sub(r'\s+','',s) in leader for s,to in options if to=='4'):
                raise ValueError(f'{ep} 진행자 답과 원고 불일치')
        if not re.search(r'44(?:[:：]33|장33절)',leader) or not re.search(r'45(?:[:：]1(?!\d)|장1절)',leader):
            raise ValueError('답지의 창 44:33, 45:1 근거 확인 필요')
        return 'C29 원고·놀이판·별도 진행자 PDF 렌더와 한글 본문 확인'
    if job == 'proof':
        import fitz
        count=0
        for label,file in pdf_files(cwd):
            with fitz.open(file) as doc:
                for number,page in enumerate(doc,1):
                    image=fitz.Pixmap(str(out/f'{label}-{number}.png'))
                    if (image.width,image.height)!=(page.rect.irect.width,page.rect.irect.height) or min(image.samples)>240:
                        raise ValueError('원본 PDF와 미리보기 크기 또는 내용 불일치')
                    count+=1
        return f'C29 아이용·진행자용 {count}면 미리보기 검증 통과'
    if job in ('bundle', 'journey'):
        if job == 'journey':
            run(['node', 'tools/build-david.js'], cwd)
        html = cwd / 'dist/david.html'
        if not html.exists() or 'data:video/mp4;base64,' not in html.read_text(encoding='utf-8'):
            raise ValueError('오프라인 영상 누락')
        if job == 'journey':
            run(['node', str(TOOLS/'journey.cjs'), str(html)], cwd)
            run(['node', 'web/david/tests/verify_nine_journey.js'], cwd, 1200)
        log = run(['node', 'web/david/tests/verify_temple_gifts.js'], cwd, 300)
        (out/'playtest.txt').write_text(log, encoding='utf-8')
        return '오프라인 HTML·D09 실조작 통과' if job == 'bundle' else '첫 연결·아홉 장면 완주 검사·D09 회귀 통과'
    raise ValueError('unknown verifier')
