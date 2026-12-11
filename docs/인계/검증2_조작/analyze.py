# 검증 2차 기록 분석: 장면(주소+해시)마다 걸린 시간, 걷기(조이스틱) 초, 손으로 한 일 수, '다음' 류 단추 수,
# 그리고 '걷기나 다음만' 이어진 가장 긴 구간(초)을 센다.  python3 analyze.py log.jsonl
import sys, json, re
NEXT = re.compile(r'다음|계속|다시 걷기|현장으로|거점으로|→|넘기|닫기|돌아|확인|이어 하기|탐험 시작|탐험 기록 받기|가족 카드|건너뛰기|다시 보기|으로»|로»|들어서기|떠나기|올라서기|받기|열기»')
STICK = re.compile(r'조이스틱|stick', re.I)
rows = [json.loads(l) for l in open(sys.argv[1], encoding='utf-8')]
touches = [r for r in rows if r['kind'] == 'touch']
def scene(u):
    u = re.sub(r'[?&](age|sound)=[^&#]*', '', u)
    b = u.split('#'); return b[0].split('?')[0] + ('#' + b[1] if len(b) > 1 else '')
segs = []
for t in touches:
    sc = scene(t['url'])
    if not segs or segs[-1]['scene'] != sc: segs.append({'scene': sc, 'ts': []})
    segs[-1]['ts'].append(t)
for s in segs:
    ts = s['ts']; t0 = ts[0]['s']; t1 = ts[-1]['s'] + ts[-1]['ms'] / 1000
    walk = sum(t['ms'] for t in ts if STICK.search(t['target']) or t['moves'] > 5 and 'stick' in t['target'].lower()) / 1000
    kinds = []
    for t in ts:
        if STICK.search(t['target']): k = 'walk'
        elif NEXT.search(t['target']): k = 'next'
        else: k = 'act'
        kinds.append(k)
    acts = kinds.count('act'); nexts = kinds.count('next')
    # 걷기·다음만 이어진 가장 긴 구간 (act 사이의 시간)
    longest = 0; start = t0; run_n = 0; best_n = 0
    for t, k in zip(ts, kinds):
        if k == 'act':
            longest = max(longest, t['s'] - start); best_n = max(best_n, run_n); start = t['s'] + t['ms'] / 1000; run_n = 0
        else: run_n += 1
    longest = max(longest, t1 - start); best_n = max(best_n, run_n)
    maxtext = max(t['textLen'] for t in ts)
    print(f"{s['scene'][:48]:48} {t1-t0:6.1f}s 걷기{walk:5.1f}s 손{acts:3d} 다음{nexts:3d} 빈구간{longest:5.1f}s/{best_n}번 최대글{maxtext}")
    if '-v' in sys.argv:
        for t, k in zip(ts, kinds): print('   ', f"{t['s']:7.1f}", k, t['ms'], t['target'][:70])
