// 고침 128 (12-22): 수첩의 '짠 띠' 그림을 눌러 띠를 보고 돌아오면 그 띠 그림이 그대로 골라져 있어야 한다.
// 12-21 선물판에서 순서가 바뀌어 옆의 '천 가장자리 살펴보기' 단추가 골라졌고, 3차 weave-study.js가 찾았다.
// 3차 시험을 고치지 않고 그대로 부른다 (화면 4가지: 390×844, 320×568, 1024×720, 568×320).
// 3차 시험은 끝 표식(no errors)을 찍지 않으므로, 네 화면이 모두 마지막 장까지 가고 종료 값이 0일 때만 여기서 찍는다.
'use strict';
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const env = Object.assign({}, process.env, { SEA_CHROMIUM: process.env.SEA_CHROMIUM || require('playwright').chromium.executablePath() });
delete env.SEA_WIDTH;
const r = spawnSync(process.execPath, [path.join(__dirname, '../third/weave-study.js')], { env, encoding: 'utf8', maxBuffer: 1 << 24 });
process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
const missing = [390, 320, 1024, 568].filter((w) => !(r.stdout || '').split('\n').includes(w + ' 23-다른무늬'));
if (r.status !== 0 || missing.length) {
  console.error('FAIL 종료 값 ' + r.status + ' · 끝까지 못 간 화면: ' + (missing.join(', ') || '없음')); process.exitCode = 1;
} else console.log('no errors');
