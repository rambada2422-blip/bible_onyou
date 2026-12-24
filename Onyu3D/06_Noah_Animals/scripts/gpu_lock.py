"""10개 세션 공용 GPU 잠금. 원자적 생성(O_CREAT|O_EXCL) → 작업 → 자기 토큰일 때만 해제. 남의 잠금은 절대 지우지 않는다."""
import os,json,time,uuid,contextlib
DEFAULT=r'C:\workspace\Onyu3D\gpu.lock'
def acquire(path=DEFAULT,session='06',wait=20,timeout=None,log=print):
    token=uuid.uuid4().hex; t0=time.time(); said=False
    while True:
        try: fd=os.open(path,os.O_CREAT|os.O_EXCL|os.O_WRONLY)
        except (FileExistsError,PermissionError) as e:   # Windows는 지워지는 중인 파일에 PermissionError를 낸다
            if isinstance(e,PermissionError) and not os.path.exists(path) and not os.access(os.path.dirname(path) or '.',os.W_OK): raise
            if not said: log('다른 세션이 GPU를 쓰는 중입니다. 차례를 기다립니다:',path); said=True
            if timeout is not None and time.time()-t0>timeout: raise TimeoutError('GPU 잠금 대기 시간 초과')
            time.sleep(wait); continue
        with os.fdopen(fd,'w',encoding='utf-8') as f: json.dump(dict(session=session,pid=os.getpid(),token=token,time=time.strftime('%Y-%m-%d %H:%M:%S')),f)
        return token
def release(token,path=DEFAULT,log=print):
    try:
        with open(path,encoding='utf-8') as f: mine=json.load(f).get('token')==token
    except (FileNotFoundError,ValueError): return False
    if mine: os.remove(path); return True
    log('내 토큰이 아니어서 잠금을 그대로 둡니다.'); return False
@contextlib.contextmanager
def gpu(path=DEFAULT,**k):
    tk=acquire(path,**k)
    try: yield tk
    finally: release(tk,path)
