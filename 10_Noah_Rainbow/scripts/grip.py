"""맞잡은 손의 손가락 각도를 구한다: 상대의 손 표면에 닿되 파고들지 않을 때까지 손가락마다 굽힘을 찾는다.
실행: python grip.py  ->  assets/손잡기.json"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import humans, acting

F = 250


class Hand:
    def __init__(s, key, sd, J):
        c = coll('손'); body, s.arm, _, s.Jk = humans.make_body(key, c, []); s.key, s.sd, s.J, s.ps = key, sd, J, acting.Poser(s.arm); me = body.data; co = np.array([v.co[:] for v in me.vertices]); w = np.array(s.Jk['wrist.' + sd][0]); keep = (np.linalg.norm(co - w, axis=1) < .26) & (np.sign(co[:, 0]) == np.sign(w[0])); s.idx = np.where(keep)[0]; mp = {i: k for k, i in enumerate(s.idx)}
        s.F = [tuple(mp[v] for v in p.vertices) for p in me.polygons if all(v in mp for v in p.vertices)]; s.co = np.c_[co[s.idx], np.ones(len(s.idx))]; g = {v.index: v.name for v in body.vertex_groups}; s.bones = sorted({g[q.group] for i in s.idx for q in me.vertices[i].groups}); bi = {n: k for k, n in enumerate(s.bones)}
        s.W = np.zeros((len(s.idx), len(s.bones)))
        for k, i in enumerate(s.idx):
            for q in me.vertices[i].groups: s.W[k, bi[g[q.group]]] = q.weight
        s.W /= s.W.sum(1, keepdims=True); s.place = np.array(acting.placement(key)); s.seg = [s.bones[k] for k in s.W.argmax(1)]; s.fin = np.array([n[6] if n.startswith('finger') else '0' for n in s.seg]); s.tipw = np.array([n.startswith('finger') and n[8] in '23' for n in s.seg])

    def verts(s, own):
        acting.GRIPS[s.key] = own; acting.pose_at(s.ps, s.key, F, s.J, 1.0); M = np.stack([np.array(s.ps.pose(n) @ s.ps.rest[n].inverted()) for n in s.bones]); P = np.einsum('vb,bij,vj->vi', s.W, M, s.co)[:, :3]; return P @ s.place[:3, :3].T + s.place[:3, 3]


def depth(P, T): return np.array([(lambda h: (Vector(q) - h[0]).dot(h[1]))(T.find_nearest(Vector(q))) for q in P])


def cost(P, T, H, sel):
    d = depth(P[sel], T); pen = np.minimum(d + .0015, 0); tip = d[H.tipw[sel]]; return 4e5 * (pen**2).mean() * 1e1 + 60 * np.clip(np.sort(tip)[:12].mean() if len(tip) else 0, 0, .04), d.min()


def main():
    import family; bpy.ops.wm.read_factory_settings(use_empty=True); J = family.all_joints(); out = {}
    for a, (b, _) in acting.PAIRS.items():
        H = {a: Hand(a, 'R', J), b: Hand(b, 'L', J)}; own = {k: {q: (35.0, 45.0) for q in '2345'} | {'1': (.45, .1)} for k in H}; P = {k: H[k].verts(own[k]) for k in H}; tree = lambda k: BVHTree.FromPolygons(P[k].tolist(), H[k].F)
        for it in range(4):
            for k, o in ((a, b), (b, a)):
                T = tree(o); h = H[k]
                for q in '23451':
                    sel = np.where(h.fin == q)[0]; best = None; c0 = own[k][q]
                    grid = [(x, y) for x in ((2, 14, 26, 38, 50, 62, 74) if it == 0 else [c0[0] + e for e in (-6, 0, 6)]) for y in ((6, 22, 38, 54, 70, 86) if it == 0 else [c0[1] + e for e in (-8, 0, 8)])] if q != '1' else [(x, y) for x in (.0, .25, .5, .75, 1.0) for y in (-.5, -.2, .1, .4, .7)]
                    for g in grid:
                        if q != '1' and not (-5 <= g[0] <= 80 and 0 <= g[1] <= 95): continue
                        own[k][q] = g; c, dm = cost(h.verts(own[k]), T, h, sel); c += (abs(g[0] - 45) * .0012 + abs(g[1] - 45) * .0008) if q != '1' else 0
                        if best is None or c < best[0]: best = (c, g, dm)
                    own[k][q] = best[1]
                P[k] = h.verts(own[k])
        T = {k: tree(k) for k in H}; da, db = depth(P[a], T[b]), depth(P[b], T[a]); print(a, b, '가장 깊은 겹침 %.1fmm, 5mm 넘게 겹친 점 %d, 2mm 안에 닿은 점 %d' % (-min(da.min(), db.min()) * 1e3, (da < -.005).sum() + (db < -.005).sum(), (abs(da) < .002).sum() + (abs(db) < .002).sum()), {k: {q: tuple(round(float(x), 2) for x in v) for q, v in own[k].items()} for k in H}, flush=True); out |= own
    json.dump(out, open(os.path.join(ASSETS, '손잡기.json'), 'w'), ensure_ascii=False, indent=1)


main()
