// Check the sole actually drawn by the game while its root travels at the village scale.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const T = require('../../../web3d/vendor/three.min.js');
const scope = { THREE: T, window: { THREE: T } };
for (const file of ['models.js', 'models-kids.js', 'goshen-kids.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../../web3d/js', file), 'utf8'), scope);
}

function sole(knee) {
  let lowest = Infinity, foot;
  knee.traverse(mesh => {
    if (!mesh.isMesh) return;
    const points = mesh.geometry.attributes.position;
    const vertex = new T.Vector3();
    for (let i = 0; i < points.count; i++) {
      vertex.fromBufferAttribute(points, i);
      const height = mesh.localToWorld(vertex.clone()).y;
      if (height < lowest) { lowest = height; foot = { mesh, vertex: vertex.clone() }; }
    }
  });
  return () => foot.mesh.localToWorld(foot.vertex.clone());
}

function measure(name, options, fps, speed) {
  const kid = scope.window.BO3D.models.kid(name, options);
  const scale = 1.12, dt = 1 / fps;
  kid.group.scale.setScalar(scale);
  kid.group.updateMatrixWorld(true);
  const soles = options.goshen
    ? kid.parts.limbs.map(({l}) => sole(l.foot))
    : kid.group.children[0].children.slice(-2).map(hip => sole(hip.children.find(c => c.isGroup)));
  let previous, samples = 0, displacement = 0, gap = 0;
  for (let i = 0; i < fps * 5; i++) {
    kid.group.position.z += dt * speed;
    kid.update(dt, options.village || options.goshen ? speed / scale : speed);
    kid.group.updateMatrixWorld(true);
    const feet = soles.map(point => point());
    const support = feet[0].y <= feet[1].y ? 0 : 1;
    if (i > fps && previous?.support === support) {
      displacement += Math.abs(feet[support].z - previous.feet[support].z);
      gap = Math.max(gap, Math.abs(feet[support].y));
      samples++;
    }
    previous = { feet, support };
  }
  assert(samples > fps * 2);
  return { drift_m_s: +(displacement / (dt * samples)).toFixed(4), gap_m: +gap.toFixed(4) };
}
for (const name of ['hyu','choeon','onwoo']) for (const fps of [30,60]) for (const speed of [1.2,2.7]) {
  const original = measure(name, {}, fps, speed);
  const village = measure(name, {village:true}, fps, speed);
  const goshen = measure(name, {goshen:true}, fps, speed);
  console.log(JSON.stringify({name, fps, speed, original, village, goshen}));
  assert(goshen.drift_m_s < .015 && goshen.gap_m < .005, 'actual Goshen model planted sole');
  assert(village.drift_m_s < .015 && village.gap_m < .005, 'straight-line planted sole');
}
console.log('세 친구의 마을 보행 · 두 속도와 30/60fps · no errors');
