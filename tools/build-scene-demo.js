#!/usr/bin/env node
/* 세 장면 휴대폰 시연 작업본: 첫째 재앙 강기슭, 넷째 재앙 고센 담길(두 장 사진첩), 유월절 떠날 차림(시연 시작 화면)을
   한 링크에서 차례로 열도록 dist/scene-demo/에 모은다. 전체 원정(3D 부두·가마 등)은 한 파일이 40~70MB라 담지 않는다.
   쓰는 법: node tools/build.js && node tools/build-goshen.js && node tools/build-scene-demo.js */
'use strict';
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const out = path.join(dist, 'scene-demo');
const goshen = path.join(dist, 'goshen.html');
const sian = path.join(dist, 'passover-sian.html');
if (!fs.existsSync(goshen)) execFileSync(process.execPath, [path.join(root, 'tools', 'build-goshen.js')], {stdio:'inherit'});
execFileSync(process.execPath, [path.join(root, 'tools', 'build-passover-sian.js')], {stdio:'inherit'});

fs.rmSync(out, {recursive:true, force:true});
fs.mkdirSync(out, {recursive:true});
const page = fs.readFileSync(goshen, 'utf8');
const pick = "new URLSearchParams(location.search).get('mission') === 'riverbank'";
if (page.split(pick).length !== 2) throw new Error('goshen.html에서 강기슭 선택 줄을 하나만 찾아야 합니다.');
// 링크 주소에 ?mission=이 붙지 않아도 강기슭이 열리게 한 사본
fs.writeFileSync(path.join(out, 'riverbank.html'), page.replace(pick, 'true'));
fs.copyFileSync(goshen, path.join(out, 'goshen.html'));
fs.copyFileSync(sian, path.join(out, 'passover.html'));
fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>바이블 온유 · 세 장면 휴대폰 시연</title>
<style>
body { margin:0; background:#1d2a28; color:#f6eedc; font:16px/1.5 system-ui, sans-serif; word-break:keep-all; overflow-wrap:anywhere; }
main { box-sizing:border-box; max-width:30rem; margin:0 auto; padding:1.2rem 1rem 2rem; display:grid; gap:.7rem; }
.tag { margin:0; font-size:.85rem; color:#e9c97f; }
h1 { margin:0; font-size:1.35rem; line-height:1.3; }
p { margin:0; }
a.scene { display:block; padding:.7rem .9rem; border-radius:.8rem; background:#faf2e1; color:#20312e; text-decoration:none; font-weight:700; min-height:48px; }
a.scene small { display:block; font-weight:400; color:#4c5a57; font-size:.88rem; margin-top:.15rem; }
button { min-height:44px; border-radius:.7rem; border:1px solid #c9b68d; background:transparent; color:#f6eedc; font:600 .95rem system-ui, sans-serif; }
</style></head><body><main>
<p class="tag">작업본 · '떠날 차림' 그림 대표 승인 (2026-12-08) · 본편 전체 원정이 아님</p>
<h1>세 장면 휴대폰 시연</h1>
<p>아이가 만나는 순서대로 놓았습니다. 각 장면에서 8~10세를 고르고, 소리를 끄고 시작하면 됩니다.</p>
<a class="scene" href="riverbank.html">1 · 첫째 재앙 강기슭 사진<small>빈 모래를 한 번 짚은 뒤, 봐 둔 구덩이를 그대로 다시 짚기</small></a>
<a class="scene" href="goshen.html">2 · 넷째 재앙 고센 담길 · 휴의 두 장 사진첩<small>두 번째 장소에서 다른 물건을 짚어도 첫 사진은 남고, 그 자리에서 다시 고르기</small></a>
<a class="scene" href="passover.html">3 · 유월절 방 · 떠날 차림<small>'무음으로 열기' → 관찰경 → 떠날 차림 → 신 한 짝 짚기</small></a>
<p>장면이 끝난 뒤 '둘째 재앙으로', '다섯째 재앙으로'처럼 다음 원정으로 가는 단추는 이 작업본에 없는 화면이라 열리지 않습니다. 이 화면으로 돌아오려면 뒤로 가기를 누르세요.</p>
<button type="button" id="reset">세 장면 기록 지우기</button>
<p id="said" role="status"></p>
</main>
<script>
(function () {
  var reset = document.getElementById('reset'), said = document.getElementById('said'), armed = false;
  reset.addEventListener('click', function () {
    if (!armed) { armed = true; reset.textContent = '한 번 더 누르면 지워요'; return; }
    try { ['bo_riverbank_v1', 'bo_goshen_v1', 'bo_demo_v1', 'onyou.campaign.v1'].forEach(function (k) { localStorage.removeItem(k); }); said.textContent = '지웠어요. 처음부터 시작합니다.'; }
    catch (_) { said.textContent = '이 화면에서는 기록을 지울 수 없어요.'; }
    armed = false; reset.textContent = '세 장면 기록 지우기';
  });
})();
</script></body></html>
`);
for (const f of fs.readdirSync(out)) console.log(f, (fs.statSync(path.join(out, f)).size / 1048576).toFixed(1) + ' MB');
