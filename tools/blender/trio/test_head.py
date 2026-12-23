import sys, os, numpy as np, cv2, bpy, time
from bl import *; import facetex, head, hair_styles; from hair import strand_texture
who = sys.argv[1]; out = os.environ['OUT']; t0 = time.time(); fresh(); studio()
f = head.head_field(who, .002); V, F, L = f.mesh(); print('head', len(V), len(F), time.time() - t0)
V, F = decimate(V, F, 9000); print(len(F))
p = f'{out}/atlas_{who}.png'
if not os.path.exists(p) or '-f' in sys.argv: cv2.imwrite(p, facetex.atlas(who, 512)[..., ::-1])
im = cv2.imread(p)[..., ::-1]; tile = im[:512, :512]
uv = np.stack([(V[:, 0] - facetex.X0) / (facetex.X1 - facetex.X0), (V[:, 2] - facetex.Z0) / (facetex.Z1 - facetex.Z0)], 1); uv = np.clip(uv, .004, .996); b = V[:, 1] > .030; uv[b] = [.03, .95]
o = mesh('head', V, F, uv); o.data.materials.append(material('skin', image('face', tile), rough=.62))
h = hair_styles.STYLES[who](); V, F, U, T, N = h.arrays(); c = (N * (.62 + .38 * np.clip(T * 3, 0, 1)))[:, None].repeat(3, 1)
o = mesh('hair', V, F, U, c); o.data.materials.append(material('hair', image('strand', strand_texture(hair_styles.TONES[who])), vcol=True, rough=.5, spec=.4)); print('hair tris', len(F))
for o in bpy.data.objects:
    if o.type == 'MESH': o.location.z = 1.0
from faces import MARKS, ART
from mathutils import Matrix, Euler
c = (0, 0, .99); R = 1.7; views = [0, 40, 90, 180]
for i, a in enumerate(views): a = np.radians(a); shoot(f'{out}/h{i}.png', (np.sin(a) * R, -np.cos(a) * R, 1.03), c, (520, 560), 112, 14)
# 원화와 같은 각도로 고개를 돌려 같은 크기로 견준다
ang = {'choeon': (-8, 6, 12.2), 'hyu': (-14, 22, 10), 'onwoo': (-10, 16, 15)}[who]
e = bpy.data.objects.new('e', None); bpy.context.scene.collection.objects.link(e); e.location = (0, 0, 1)
for o in list(bpy.data.objects):
    if o.type == 'MESH': o.parent = e; o.location = (0, 0, 0)
e.rotation_euler = (Matrix.Rotation(np.radians(-ang[2]), 4, 'Y') @ Matrix.Rotation(np.radians(ang[1]), 4, 'Z') @ Matrix.Rotation(np.radians(ang[0]), 4, 'X')).to_euler()
M = MARKS[who]; mm = M['mm'] * M['k'] / 1000; w = .46; n = int(w / mm); shoot(f'{out}/h4.png', (0, -3, 1), (0, 0, 1), (560, 560), 50, 20, ortho=w)
p_ = {k: np.array(q) / M['k'] + M['o'] for k, q in M['p'].items()}; mid = (p_['eoL'] + p_['eiL'] + p_['eoR'] + p_['eiR']) / 4; art = cv2.copyMakeBorder(cv2.imread(ART), 200, 200, 200, 200, cv2.BORDER_REPLICATE); x, y = (mid + 200 - n / 2).astype(int); crop = cv2.resize(art[y:y + n, x:x + n], (560, 560), interpolation=cv2.INTER_CUBIC)
cv2.imwrite(f'{out}/head_{who}.png', np.hstack([crop, cv2.imread(f'{out}/h4.png')] + [cv2.imread(f'{out}/h{i}.png') for i in range(4)])); print('total', time.time() - t0)
