// 게임이 실제로 그리는 세 친구(trio-kids.js, 대표 확정 원화 BO-TRIO-1219)의 신발 바닥이
// 몸이 앞으로 가는 동안 땅에 붙어 있는지 잰다. 고센 마을 축척(1.12)과 호렙 3D 축척(1) 두 가지, 두 속도, 30/60fps.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const T = require('../../../web3d/vendor/three.min.js');
const scope = { THREE: T, window: { THREE: T } };
for (const file of ['models.js', 'models-kids.js', 'trio-kids.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../../web3d/js', file), 'utf8'), scope);
}

function sole(foot) {
  let lowest = Infinity, found;
  foot.updateMatrixWorld(true);
  foot.traverse(mesh => {
    if (!mesh.isMesh) return;
    const points = mesh.geometry.attributes.position;
    const vertex = new T.Vector3();
    for (let i = 0; i < points.count; i++) {
      vertex.fromBufferAttribute(points, i);
      const height = mesh.localToWorld(vertex.clone()).y;
      if (height < lowest) { lowest = height; found = { mesh, vertex: vertex.clone() }; }
    }
  });
  return () => found.mesh.localToWorld(found.vertex.clone());
}

function measure(name, options, scale, fps, speed) {
  const kid = scope.window.BO3D.models.kid(name, options);
  assert.equal(kid.id, name, '인물 ID 유지');
  assert(kid.parts && kid.parts.feet.length === 2, '새 모델의 두 발');
  const dt = 1 / fps;
  kid.group.scale.setScalar(scale);
  kid.update(dt, 0);
  kid.group.updateMatrixWorld(true);
  const soles = kid.parts.feet.map(sole);
  // 모델이 '디뎠다'고 하는 발(parts.legs[i].swing === false)만 잰다. 달리기의 두 발이 뜬 순간은 세지 않는다.
  let previous, samples = 0, displacement = 0, gap = 0;
  for (let i = 0; i < fps * 5; i++) {
    kid.group.position.z += dt * speed;
    kid.update(dt, speed / scale);
    kid.group.updateMatrixWorld(true);
    const feet = soles.map(point => point()), planted = kid.parts.legs.map(leg => !leg.swing);
    if (i > fps && previous) for (const k of [0, 1]) if (planted[k] && previous.planted[k]) {
      displacement += Math.abs(feet[k].z - previous.feet[k].z);
      gap = Math.max(gap, Math.abs(feet[k].y));
      samples++;
    }
    previous = { feet, planted };
  }
  assert(samples > fps * 2);
  return { drift_m_s: +(displacement / (dt * samples)).toFixed(4), gap_m: +gap.toFixed(4) };
}
for (const name of ['hyu', 'choeon', 'onwoo']) for (const fps of [30, 60]) for (const speed of [1.2, 2.7]) {
  const horeb = measure(name, {}, 1, fps, speed);
  const goshen = measure(name, { goshen: true }, 1.12, fps, speed);
  console.log(JSON.stringify({ name, fps, speed, horeb, goshen }));
  assert(horeb.drift_m_s < .015 && horeb.gap_m < .005, name + ' 호렙 축척에서 디딘 발이 미끄러지거나 뜬다');
  assert(goshen.drift_m_s < .015 && goshen.gap_m < .005, name + ' 고센 축척에서 디딘 발이 미끄러지거나 뜬다');
}
console.log('세 친구의 마을 보행 · 새 모델 · 두 축척 · 두 속도와 30/60fps · no errors');
