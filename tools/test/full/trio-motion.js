// 새 세 친구(trio-kids.js)의 동작 검사: 대기 → 걷기 → 달리기 → 멈춤 → 제자리 돌기(게임 상한 8rad/s) → 굽은 길 걷기 → 상호작용 네 가지.
// 매 프레임: 숫자 오류(NaN) 없음, 발이 땅 밑으로 꺼지지 않음, 손·소품이 몸통·머리 속심을 뚫지 않음.
// 디딘 발의 미끄럼은 village-sole.js가 잰다. 여기서는 돌기 중 디딘 발이 도는 거리(축 돌기)를 수치로 남긴다.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const T = require('../../../web3d/vendor/three.min.js');
const scope = { THREE: T, window: { THREE: T } };
for (const file of ['models.js', 'models-kids.js', 'trio-kids.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../../web3d/js', file), 'utf8'), scope);
}
const out = process.argv[2];

// 한 물체 아래 메시 꼭짓점 중 몇 개만 골라 둔다 (관통 검사용)
function samples(root, every) {
  const list = [];
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += every) list.push({ mesh, v: new T.Vector3().fromBufferAttribute(pos, i) });
  });
  return list;
}
// 속심 타원체 안쪽 깊이 (0 = 밖, 1 = 가운데)
function depthIn(core, p) {
  const [a, b, c] = core.r;
  const x = (p.x - core.c[0]) / a;
  const y = (p.y - core.c[1]) / (b * (core.low && p.y < core.c[1] ? core.low : 1));
  const z = (p.z - core.c[2]) / (c * (core.front && p.z > core.c[2] ? core.front : 1));
  const r = Math.sqrt(x * x + y * y + z * z);
  return r < 1 ? 1 - r : 0;
}
const plan = [
  ['대기', 3, () => ({ speed: 0, yawRate: 0 })],
  ['걷기', 3, () => ({ speed: 1.2, yawRate: 0 })],
  ['달리기', 3, () => ({ speed: 2.9, yawRate: 0 })],
  ['멈춤', 1.5, () => ({ speed: 0, yawRate: 0 })],
  ['제자리 돌기', 1.2, t => ({ speed: 0, yawRate: t < 0.39 ? 8 : t > 0.7 && t < 1.09 ? -8 : 0 })],
  ['굽은 길', 3, () => ({ speed: 1.2, yawRate: 1.4 })],
  ['손 뻗기', 1.5, t => ({ speed: 0, yawRate: 0, act: t === 0 ? 'reach' : null })],
  ['누르기', 1.5, t => ({ speed: 0, yawRate: 0, act: t === 0 ? 'press' : null })],
  ['밀기', 1.5, t => ({ speed: 0, yawRate: 0, act: t === 0 ? 'push' : null })],
  ['손 흔들기', 1.8, t => ({ speed: 0, yawRate: 0, act: t === 0 ? 'wave' : null })]
];
const report = {};
for (const name of ['choeon', 'hyu', 'onwoo']) for (const fps of [30, 60]) {
  const kid = scope.window.BO3D.models.kid(name, {}), dt = 1 / fps, P = kid.parts;
  const handPts = P.hands.flatMap(h => samples(h, 7));
  const propPts = Object.values(P.props).flatMap(g => samples(g, 5));
  const torso = P.core.torso, head = P.core.head;
  const inv = new T.Matrix4(), w = new T.Vector3(), q = new T.Vector3();
  const res = {};
  let yaw = 0;
  for (const [label, seconds, ctl] of plan) {
    const r = { torso: 0, head: 0, leg: 0, below: 0, pivot: 0 };
    let prevFeet = null;
    for (let i = 0, n = Math.round(seconds * fps); i < n; i++) {
      const c = ctl(i * dt);
      if (c.act) kid.act(c.act);
      yaw += c.yawRate * dt; kid.group.rotation.y = yaw;
      kid.group.position.x += Math.sin(yaw) * c.speed * dt; kid.group.position.z += Math.cos(yaw) * c.speed * dt;
      kid.update(dt, c.speed);
      kid.group.updateMatrixWorld(true);
      kid.group.traverse(o => { for (const v of o.matrixWorld.elements) assert(Number.isFinite(v), name + ' ' + label + ' 숫자 오류'); });
      // 손·소품 → 몸통·머리 속심
      for (const [core, key] of [[torso, 'torso'], [head, 'head']]) {
        inv.copy(core.frame.matrixWorld).invert();
        for (const s of handPts) {
          w.copy(s.v).applyMatrix4(s.mesh.matrixWorld); q.copy(w).applyMatrix4(inv);
          r[key] = Math.max(r[key], depthIn(core, q));
        }
      }
      // 소품 → 허벅지·정강이 (관절을 잇는 막대, 반지름 = 다리 굵기의 0.8)
      const joints = P.legs.map(l => [l.hip, l.knee, l.foot].map(j => new T.Vector3().setFromMatrixPosition(j.matrixWorld)));
      const seg = new T.Line3(), close = new T.Vector3();
      for (const s of propPts) {
        w.copy(s.v).applyMatrix4(s.mesh.matrixWorld);
        for (const [a, b, c] of joints) for (const [u, v] of [[a, b], [b, c]]) {
          seg.set(u, v); seg.closestPointToPoint(w, true, close);
          const d = close.distanceTo(w);
          if (d < P.core.limb) r.leg = Math.max(r.leg, 1 - d / P.core.limb);
        }
      }
      // 발이 땅 밑으로
      const feet = P.feet.map(f => { f.updateMatrixWorld(true); return new T.Vector3().setFromMatrixPosition(f.matrixWorld); });
      for (const f of P.feet) {
        const box = new T.Box3().setFromObject(f);
        r.below = Math.max(r.below, -box.min.y);
      }
      // 돌기 중 디딘 발(발목)이 바닥에서 움직인 속도
      if (prevFeet && c.speed === 0) P.legs.forEach((leg, k) => {
        if (!leg.swing) r.pivot = Math.max(r.pivot, Math.hypot(feet[k].x - prevFeet[k].x, feet[k].z - prevFeet[k].z) / dt);
      });
      prevFeet = feet;
    }
    res[label] = { torso: +r.torso.toFixed(3), head: +r.head.toFixed(3), leg: +r.leg.toFixed(3), below_m: +r.below.toFixed(4), pivot_m_s: +r.pivot.toFixed(3) };
    assert(r.torso < 0.02, `${name} ${fps}fps ${label}: 손·소품이 몸통 속심 ${r.torso.toFixed(3)} 깊이로 들어감`);
    assert(r.head < 0.02, `${name} ${fps}fps ${label}: 손·소품이 머리 속심 ${r.head.toFixed(3)} 깊이로 들어감`);
    assert(r.leg < 0.02, `${name} ${fps}fps ${label}: 소품이 다리 속심 ${r.leg.toFixed(3)} 깊이로 들어감`);
    assert(r.below < 0.004, `${name} ${fps}fps ${label}: 신발이 땅 밑으로 ${r.below.toFixed(4)}m`);
  }
  report[name + '@' + fps] = res;
  console.log(name, fps + 'fps', JSON.stringify(res));
}
if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'trio-motion.json'), JSON.stringify(report, null, 1)); }
console.log('세 친구 동작 · 대기·걷기·달리기·멈춤·돌기·굽은 길·상호작용 4가지 · 30/60fps · no errors');
