// Follow the same quantised stick mark and per-axis collision checks as the young village.
// Synthetic geometry coverage complements the real touch runs in docs/시안/BO-GPT-FINAL-05.
const assert = require('node:assert/strict');
global.window = {};
require('../../../web/goshen/village-scenery');
const village = window.VillageScenery, yard = village.goalSpots.yard;
const spacing = 1 / 16;
let starts = 0;
for (let initialZ = village.bounds.minZ; initialZ <= village.bounds.maxZ; initialZ += spacing) {
  for (let initialX = village.bounds.minX; initialX <= village.bounds.maxX; initialX += spacing) {
    if (!village.allows(initialX, initialZ)) continue;
    starts++;
    const guide = village.yardGuide();
    let x = initialX, z = initialZ;
    for (let i = 0; i < 380 && Math.hypot(x-yard.x,z-yard.z) >= 1.3; i++) {
      const target = guide(x,z);
      assert(target, '길 표시가 사라진 자리 '+[x,z]);
      const dx = target.x-x, dz = target.z-z;
      const threeDegrees = Math.PI / 60;
      const angle = Math.round(Math.atan2(dx+dz,dx-dz)/threeDegrees)*threeDegrees;
      const nx = x + (Math.cos(angle)+Math.sin(angle))*.07;
      const nz = z + (Math.sin(angle)-Math.cos(angle))*.07;
      if (village.allows(nx,z)) x=nx;
      if (village.allows(x,nz)) z=nz;
    }
    assert(Math.hypot(x-yard.x,z-yard.z)<1.3,'시작 '+[initialX,initialZ]+'에서 마당까지 못 감 · 마지막 '+[x,z]);
  }
}
assert(starts >= 42000, '조밀한 격자로 마을 전체를 확인한다');
console.log('열린 자리 '+starts+'곳에서 보이는 조이스틱 방향으로 마당에 도착 · no errors');
