// 2차-09 3D 마무리 묶음 (등록 tools/check.d/2-09_3D마무리.json). 한 등록 칸에 시험 하나라는 규칙에 맞춰 아래를 차례로 돌린다.
// ① watch-find3d.js — 떨기나무 지켜보기·샤론과 돌아보기의 글에서 찾기 (8~10세 검증 고칠 곳 1의 3D 몫)
// ② machine-return3d.js — 마지막 부품에서 타임머신까지 화살표만 따라 1분 안 (고칠 곳 5의 남은 것, 세 나이)
// ③ walkJ.js 8~10세·14~19세 — 요단 끝까지 (11~13세는 tools/check.js '3D 요단 강'이 돈다). 타임머신 다시 맞추기와 done 글 (고칠 곳 7, 1차-08)
// node tools/build3d.js && node tools/test/full/finish3d-2-09.js dist/check/finish3d-2-09
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const out = path.resolve(process.argv[2] || 'dist/check/finish3d-2-09');
const root = path.resolve(__dirname, '../../..');
const runs = [
  ['글에서 찾기', ['tools/test/full/watch-find3d.js', path.join(out, 'watch-find')]],
  ['타임머신 귀환', ['tools/test/full/machine-return3d.js', path.join(out, 'machine-return')]],
  ['요단 8~10세', ['tools/test/walkJ.js', '0', path.join(out, 'jordan-t1')]],
  ['요단 14~19세', ['tools/test/walkJ.js', '2', path.join(out, 'jordan-t3')]]
];
let failed = 0;
for (const [name, args] of runs) {
  const r = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: 15 * 60 * 1000 });
  const text = (r.stdout || '') + (r.stderr || '');
  const ok = r.status === 0 && /no errors/.test(text);
  console.log((ok ? '✅ ' : '❌ ') + name + ' · ' + (text.trim().split('\n').pop() || '(출력 없음)'));
  if (!ok) { failed++; console.log(text.split('\n').slice(-25).join('\n')); }
}
if (failed) process.exit(1);
console.log('2차-09 3D 마무리 ' + runs.length + '가지 · no errors');
