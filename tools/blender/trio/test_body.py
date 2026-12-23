import sys, os, numpy as np, cv2, time
from bl import *; import body, head, facetex, hair_styles; from hair import strand_texture; from faces import ART
who = sys.argv[1]; out = os.environ['OUT']; t0 = time.time(); fresh(); studio()
F, info = body.build(who, float(os.environ.get('VOX', .003))); V, T, L = F.mesh(); L = body.tidy(V, T, L); print('body', len(V), len(T), round(time.time() - t0, 1))
C = body.PAL[who]
P = np.zeros((40, 3))
for n, i in body.LAB.items(): k = max((q for q in C if n.startswith(q)), key=len, default=None); P[i] = lin(C[k]) if k else (.5, .5, .5)
o = mesh('body', V, T, col=P[L]); o.data.materials.append(material('b', vcol=True, rough=.75)); S = body.SPEC[who]; H = S['H']
f = head.head_field(who, .002, (0, .020, -.21)); V, T, L = f.mesh(); im = cv2.imread(f'{out}/atlas_{who}.png')[..., ::-1]; uv = np.stack([(V[:, 0] - facetex.X0) / (facetex.X1 - facetex.X0), (V[:, 2] - facetex.Z0) / (facetex.Z1 - facetex.Z0)], 1); uv = np.clip(uv, .004, .996); uv[V[:, 1] > .030] = [.03, .95]
o = mesh('head', V, T, uv); o.data.materials.append(material('skin', image('face', im[:512, :512]), rough=.62)); o.location.z = S['eye']
h = hair_styles.STYLES[who](); V, T, U, t_, N = h.arrays(); o = mesh('hair', V, T, U, (N * (.62 + .38 * np.clip(t_ * 3, 0, 1)))[:, None].repeat(3, 1)); o.data.materials.append(material('hair', image('strand', strand_texture(hair_styles.TONES[who])), vcol=True, rough=.5, spec=.4)); o.location.z = S['eye']
for i, a in enumerate([0, 40, 90, 180]): a = np.radians(a); shoot(f'{out}/b_{who}{i}.png', (np.sin(a) * 5, -np.cos(a) * 5, .85), (0, 0, H * .5), (520, 860), 50, 10, ortho=H * 1.08)
cx = {'choeon': 290, 'hyu': 750, 'onwoo': 1230}[who]; mm = {'choeon': .00165, 'hyu': .001684, 'onwoo': .0017}[who]; hpx = int(H * 1.08 / mm); wpx = int(hpx * 520 / 860); art = cv2.copyMakeBorder(cv2.imread(ART), 200, 200, 300, 300, cv2.BORDER_REPLICATE); y1 = 1003 + 200 + int(.04 * H / mm); crop = cv2.resize(art[y1 - hpx:y1, cx + 300 - wpx // 2:cx + 300 + wpx // 2], (520, 860), interpolation=cv2.INTER_AREA)
cv2.imwrite(f'{out}/body_{who}.png', np.hstack([crop] + [cv2.imread(f'{out}/b_{who}{i}.png') for i in range(4)])); print('total', time.time() - t0)
