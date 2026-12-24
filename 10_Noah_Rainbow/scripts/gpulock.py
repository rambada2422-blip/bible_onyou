"""10개 세션이 함께 쓰는 GPU 잠금 (Windows PC 용).
C:\\workspace\\Onyu3D\\gpu.lock 을 O_CREAT|O_EXCL 로 원자적으로 만들고, 끝나면 내 토큰일 때만 지운다.
다른 세션의 잠금은 절대 지우지 않고 기다린다."""
import json, os, time, uuid
from contextlib import contextmanager

LOCK = os.environ.get('ONYU_GPU_LOCK', r'C:\workspace\Onyu3D\gpu.lock')


@contextmanager
def gpu_lock(session=10, path=LOCK, poll=20, say=print):
    token = uuid.uuid4().hex; body = json.dumps(dict(session=session, pid=os.getpid(), token=token, time=time.strftime('%Y-%m-%d %H:%M:%S')), ensure_ascii=False); told = None
    while True:
        try: fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY); break
        except FileExistsError:
            try: who = open(path, encoding='utf-8').read()
            except OSError: who = '(읽는 중)'
            if who != told: say('다른 세션이 GPU 사용 중, 기다립니다:', who, flush=True); told = who
            time.sleep(poll)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f: f.write(body)
        yield token
    finally:
        try: mine = json.loads(open(path, encoding='utf-8').read()).get('token') == token
        except (OSError, ValueError): mine = False
        if mine: os.remove(path)
        else: say('잠금 파일의 토큰이 내 것이 아니어서 지우지 않았습니다.', flush=True)
