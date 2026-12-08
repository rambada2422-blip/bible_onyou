#!/usr/bin/env node
/* 유월절 방 '떠날 차림' 휴대폰 비교 시안: dist/preview.html에서 유월절 방에 필요한 자료만 남기고
   시작 화면을 더해 dist/passover-sian.html 한 파일로 만든다. 떠날 차림 그림(BO.passoverAttire)은 대표 승인(2026-12-08) 뒤
   본편 묶음(tools/build.js)에 들어 있으므로 그대로 옮긴다. '예전 방식' 단추는 승인 전 관찰경과 견주어 보는 데 쓴다.
   쓰는 법: node tools/build-passover-sian.js  (dist/preview.html이 없으면 tools/build.js를 먼저 돌린다) */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {execFileSync} = require('child_process');

const root = path.join(__dirname, '..');
const source = path.join(root, 'dist', 'preview.html');
const target = path.join(root, 'dist', 'passover-sian.html');

if (!fs.existsSync(source)) execFileSync(process.execPath, [path.join(root, 'tools', 'build.js')], {stdio:'inherit'});
const lines = fs.readFileSync(source, 'utf8').split('\n');
const head = '<script>window.BO = window.BO || {}; BO.palaceAudio = ';
const at = lines.findIndex(line => line.startsWith(head));
if (at < 0) throw new Error('preview.html에서 그림·소리 묶음 줄을 찾지 못했습니다.');

// 큰 묶음 줄을 실행해 표를 읽고, 유월절 방·그 밤·출발에 쓰는 항목만 남긴다.
const box = {};
box.window = box;
vm.runInNewContext(lines[at].slice('<script>'.length, -'</script>'.length), box);
const keep = {
  palaceWatchImages: ['midnight-mourn', 'midnight-family', 'road'],
  sceneAudio: ['passover-ready', 'passover-table', 'palace-midnight-house', 'palace-midnight-road']
};
const parts = ['window.BO = window.BO || {};'];
for (const name of Object.keys(box.BO)) {
  if (typeof box.BO[name] === 'string') { parts.push('BO.' + name + ' = ' + JSON.stringify(box.BO[name]) + ';'); continue; }
  const wanted = keep[name], table = {};
  if (wanted) for (const key of wanted) {
    if (!box.BO[name][key]) throw new Error('BO.' + name + '에 ' + key + '가 없습니다.');
    table[key] = box.BO[name][key];
  }
  parts.push('BO.' + name + ' = ' + JSON.stringify(table) + ';');
}
if (!/^data:image\/jpeg;base64,/.test(box.BO.passoverAttire || '')) throw new Error('preview.html에 떠날 차림 그림(BO.passoverAttire)이 없습니다.');
lines[at] = '<script>' + parts.join(' ') + '</script>';

// 시작 화면: 무음/소리, 처음부터/이어서, 예전 방식, 예전 저장을 고른다. 방에서 '← 시안 메뉴'로 돌아온다.
const launcher = `
<style>
#sian-start { position:fixed; inset:0; z-index:2147483000; overflow:auto; background:#1d2a28; color:#f6eedc; font:16px/1.5 system-ui, sans-serif; word-break:keep-all; overflow-wrap:anywhere; }
#sian-start[hidden] { display:none; }
#sian-start .sian-card { box-sizing:border-box; max-width:30rem; margin:0 auto; padding:1.2rem 1rem 2rem; display:grid; gap:.6rem; }
#sian-start .sian-tag { margin:0; font-size:.85rem; color:#e9c97f; }
#sian-start h1 { margin:0 0 .2rem; font-size:1.35rem; line-height:1.3; }
#sian-start p { margin:0; }
#sian-start h2 { margin:.8rem 0 0; font-size:1rem; color:#e9c97f; }
#sian-start button { min-height:48px; border-radius:.7rem; border:1px solid #c9b68d; background:#faf2e1; color:#20312e; font:600 1rem/1.3 system-ui, sans-serif; padding:.5rem .8rem; text-align:left; }
#sian-start button.sian-main { background:#ffdf96; border-color:#ffdf96; }
#sian-start button[hidden] { display:none; }
#sian-start small { display:block; font-weight:400; font-size:.85rem; color:#4c5a57; }
</style>
<div id="sian-start" role="dialog" aria-modal="true" aria-labelledby="sian-title">
  <div class="sian-card">
    <p class="sian-tag">휴대폰 시연 · 대표 그림 승인 (2026-12-08) · 본편과 같은 방식</p>
    <h1 id="sian-title">유월절 방 → 휴의 관찰경 → 떠날 차림</h1>
    <p>새 방식에서는 ‘떠날 차림’을 누르면 그림이 크게 열립니다. 아이가 그림에서 허리띠·지팡이를 쥔 손·신 가운데 한 곳을 처음 짚을 때 방의 단서 한 칸이 기록됩니다.</p>
    <h2>새 방식</h2>
    <button type="button" class="sian-main" data-mode="new" data-sound="off" data-save="fresh">무음으로 열기<small>유월절 방 처음부터</small></button>
    <button type="button" data-mode="new" data-sound="on" data-save="fresh">소리와 함께 열기<small>유월절 방 처음부터</small></button>
    <button type="button" data-mode="new" data-sound="keep" data-save="keep" id="sian-resume" hidden>이어서 열기<small>지난번 짚은 곳과 단서 그대로</small></button>
    <h2>비교</h2>
    <button type="button" data-mode="old" data-sound="off" data-save="fresh">예전 방식 (무음)<small>승인 전 관찰경: 이름 단추만 눌러도 1/3이 되었다</small></button>
    <button type="button" data-mode="new" data-sound="off" data-save="legacy">예전 저장으로 새 방식 열기 (무음)<small>예전 방식으로 ‘떠날 차림’을 이미 찾은 아이</small></button>
  </div>
</div>
<script>
(function () {
  'use strict';
  var app = BO.app2d, start = document.getElementById('sian-start'), resume = document.getElementById('sian-resume');
  var picture = BO.passoverAttire;
  function room() { var s = app.state.passover; return s && Number.isInteger(s.step) && s.step >= 9 ? s : null; }
  function show(first) {
    resume.hidden = !room(); start.hidden = false; start.scrollTop = 0;
    // 처음 열 때는 사용자 조작 없이 초점을 옮기지 않는다(보기 화면이 막는다). 방에서 돌아올 때만 첫 단추로 옮긴다.
    if (first !== true) start.querySelector('button').focus({preventScroll:true});
  }
  start.addEventListener('click', function (event) {
    var choice = event.target.closest('button');
    if (!choice) return;
    var mode = choice.dataset, saved = room();
    if (mode.mode === 'old') delete BO.passoverAttire; else BO.passoverAttire = picture;
    try {
      if (mode.sound === 'off') localStorage.setItem('bo_scene_music_v1', 'off');
      else if (mode.sound === 'on') localStorage.removeItem('bo_scene_music_v1');
    } catch (_) {}
    if (mode.save === 'fresh' || !saved) app.state.passover = {step:9, seen:0};
    if (mode.save === 'legacy') app.state.passover = {step:9, seen:4, mealLook:2};
    app.save();
    start.hidden = true;
    app.passover.open(show, '시안 메뉴', false, true, false);
  });
  show(true);
})();
</script>
`;
const end = lines.findIndex((line, i) => i > at && line.trim().startsWith('</body>'));
if (end < 0) throw new Error('</body>를 찾지 못했습니다.');
lines.splice(end, 0, launcher);
fs.writeFileSync(target, lines.join('\n'));
console.log('passover-sian.html ' + (fs.statSync(target).size / 1048576).toFixed(1) + ' MB');
