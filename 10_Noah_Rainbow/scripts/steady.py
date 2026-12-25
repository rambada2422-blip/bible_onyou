"""프레임 사이 결 안정: 표본이 적은 렌더에서 잡음 제거가 프레임마다 다르게 남긴 잔무늬(흰머리 결, 먼 풀)를 줄인다.
앞뒤 두 장씩을 광학 흐름으로 지금 프레임 자리에 맞춘 뒤, 색이 맞는 곳만 겹친다. 움직임이 안 맞는 곳(가려짐, 새, 물방울)은 원래 화소를 그대로 둔다.
원본 렌더는 고치지 않고 새 폴더에 쓴다.   python steady.py [원본 폴더] [결과 폴더] [시작] [끝]      필요: opencv-python-headless"""
import os, sys
import cv2, numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = sys.argv[1:]
SRC = A[0] if len(A) > 0 else os.path.join(ROOT, 'renders', 'final_1080p'); DST = A[1] if len(A) > 1 else os.path.join(ROOT, 'renders', 'final_1080p_steady')
F0, F1 = (int(A[2]), int(A[3])) if len(A) > 3 else (1, 288); SIG = 9.0; SHARP = .45; REACH = (-2, -1, 1, 2)


def load(f):
    p = os.path.join(SRC, f'{f:04d}.png'); return cv2.imdecode(np.fromfile(p, np.uint8), cv2.IMREAD_COLOR) if os.path.exists(p) else None


def main():
    os.makedirs(DST, exist_ok=True); dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); dis.setFinestScale(0); buf = {}
    for f in range(F0, F1 + 1):
        for g in range(f - 2, f + 3):
            if g not in buf: buf[g] = load(g)
        for g in [g for g in buf if g < f - 2]: del buf[g]
        B = buf[f]; h, w = B.shape[:2]; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); gb = cv2.cvtColor(B, cv2.COLOR_BGR2GRAY); Bf = B.astype(np.float32); Bs = cv2.GaussianBlur(Bf, (0, 0), 1.5); acc = Bf.copy(); ws = np.ones((h, w, 1), np.float32)
        for d in REACH:
            G = buf.get(f + d)
            if G is None: continue
            gg = cv2.cvtColor(G, cv2.COLOR_BGR2GRAY); fl = dis.calc(gb, gg, None); bk = dis.calc(gg, gb, None); mx, my = xx + fl[..., 0], yy + fl[..., 1]
            W = cv2.remap(G, mx, my, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); b2 = cv2.remap(bk, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            loop = np.linalg.norm(fl + b2, axis=2); inside = (mx >= 0) & (mx <= w - 1) & (my >= 0) & (my <= h - 1)                          # 갔다 돌아온 자리가 어긋나면 가려진 곳이다
            broad = np.abs(cv2.GaussianBlur(W, (0, 0), 1.5) - Bs).max(2); fine = np.abs(W - Bf).max(2)                                   # 넓게 본 색이 다르면 다른 물체, 화소 하나만 다르면 잡음으로 본다
            k = np.exp(-(broad / SIG) ** 2) * np.exp(-(fine / (SIG * 3)) ** 2) * np.exp(-(loop / .8) ** 2) * inside * (.8 if abs(d) == 1 else .5); acc += W * k[..., None]; ws += k[..., None]
        m = acc / ws; m += SHARP * (m - cv2.GaussianBlur(m, (0, 0), .9)) * (ws - 1) / ws                                                   # 겹친 만큼 부드러워진 결을 되살린다
        out = np.clip(m + .5, 0, 255).astype(np.uint8); cv2.imencode('.png', out)[1].tofile(os.path.join(DST, f'{f:04d}.png'))
        if f % 24 == 0: print(f, '평균 겹침', round(float(ws.mean()), 2), flush=True)


main()
